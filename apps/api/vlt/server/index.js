import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream';
import { Store } from './store.js';
import { Sessions, RateLimit } from './auth.js';
import { loadGames, buildGame, publicInfo, settleRound, ROOT } from './games/index.js';
import { CATALOG, BETS } from './games/catalog.js';
import { normalizeRouletteBets } from './engine/roulette.js';
import { Drbg, newSeed } from './rng.js';
import { toUnits, toCredits, canonical, sha256, randomId } from './util.js';
import { RACING_ID, RACING_PLACES, raceCard } from './games/racing.js';
import { RECTA_FINAL_ID } from './games/recta-final.js';
import { setupRectaFinal } from './recta-final-rounds.js';

// Game math and round settlement come from FORTUNA_BLT's original server.
export const VLT_MOUNT = '/api/v1/vlt';
const PUBLIC_DIR = path.join(ROOT, 'public');
const DEMO_CREDITS = 2000;
const SESSION_SECONDS = 12 * 3600;
const COOKIE_NAME = 'fortuna_vlt_demo';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
};

const SKINS = {
  'koi-dorado': 'koi', 'panda-zen': 'panda', 'frutas-neon': 'neon', 'dragon-jade': 'dragon',
  'templo-jaguar': 'jaguar', 'oceano-perlas': 'ocean', 'noche-catrinas': 'catrina',
  'samurai-viento': 'samurai', 'faraon-dorado': 'pharaoh', 'fiesta-dulce': 'sweet',
  'fortunazoo': 'zoo', 'hipodromo-royale': 'racing', 'ruleta-eclipse': 'roulette',
};

const CLASSIC_COVERS = {
  'koi-dorado': '/assets/koi/scene.png',
  'panda-zen': '/assets/panda/garden.png',
  'frutas-neon': '/assets/neon/arcade.png',
  'dragon-jade': '/assets/dragon/sanctuary.png',
  'templo-jaguar': '/assets/jaguar/temple.png',
  'oceano-perlas': '/assets/ocean/kingdom.png',
  'noche-catrinas': '/assets/catrina/plaza.png',
  'samurai-viento': '/assets/samurai/pass.png',
  'faraon-dorado': '/assets/pharaoh/temple.png',
  'fiesta-dulce': '/assets/sweet/patisserie.png',
  'hipodromo-royale': '/assets/racing/grounds.png',
  'club-frutal': '/assets/club-frutal/cover.webp',
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const fail = (status, message) => { throw new HttpError(status, message); };

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  if (req.method === 'GET') return {};
  if (!(req.headers['content-type'] || '').includes('application/json')) fail(415, 'Se espera JSON');
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 64 * 1024) fail(413, 'Cuerpo demasiado grande');
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { fail(400, 'JSON inválido'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Se espera un objeto JSON');
  return body;
}

const ip = (req) => req.ip || req.socket.remoteAddress || '?';
const demoToken = (req) => req.headers.cookie?.match(/(?:^|;\s*)fortuna_vlt_demo=([A-Za-z0-9_-]{43})(?=;|$)/)?.[1];

function setDemoCookie(req, res, token) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}; Path=${VLT_MOUNT}; HttpOnly; SameSite=Lax; Max-Age=${token ? SESSION_SECONDS : 0}${req.secure ? '; Secure' : ''}`);
}

function themedInfo(game, settings) {
  const info = publicInfo(game, settings);
  const theme = Object.fromEntries(Object.entries(info.theme).map(([key, value]) =>
    [key, typeof value === 'string' ? value.replaceAll('/assets/', VLT_MOUNT + '/assets/') : value],
  ));
  return { ...info, theme };
}

function gameCategory(game) {
  if (game.def.zoo) return 'zoo';
  if (game.def.engine === 'race') return 'carreras';
  if (game.def.engine === 'roulette') return 'ruleta';
  return 'tragamonedas';
}

function streamStatic(req, res, file) {
  const full = path.resolve(PUBLIC_DIR, file);
  if (!full.startsWith(PUBLIC_DIR + path.sep)) fail(404, 'Recurso no encontrado');
  const type = MIME[path.extname(full)];
  if (!type) fail(404, 'Recurso no encontrado');
  fs.stat(full, (error, info) => {
    if (error || !info.isFile()) return send(res, 404, { error: 'Recurso no encontrado' });
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'X-Frame-Options': 'SAMEORIGIN',
    });
    if (req.method === 'HEAD') return res.end();
    pipeline(fs.createReadStream(full), res, () => {});
  });
}

export function createVltHandler({ dataDir }) {
  const store = new Store(dataDir);
  const games = loadGames();
  const sessions = new Sessions(SESSION_SECONDS * 1000);
  const demoLimit = new RateLimit(20, 60 * 60e3);
  const raceCardLimit = new RateLimit(120, 60e3);
  const offerSecret = crypto.randomBytes(32);

  // Preserve the original math version so history can replay rounds after an update.
  for (const game of games.values()) {
    store.state.configs[game.configHash] ??= {
      id: game.def.id, scale: game.scale, def: game.def, since: new Date().toISOString(),
    };
  }
  store.save();

  const routes = [];
  function route(method, pattern, handler) {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, key) => {
      keys.push(key);
      return '([^/]+)';
    }) + '$');
    routes.push({ method, re, keys, handler });
  }

  function currentPlayer(req) {
    const id = sessions.get(demoToken(req));
    const player = id && store.state.players[id];
    return player?.demo === true ? player : null;
  }

  function requirePlayer(req) {
    const player = currentPlayer(req);
    if (!player) fail(401, 'Activa la sesión demo para jugar');
    return player;
  }

  const playerView = (player) => ({
    id: player.id,
    username: player.username,
    demo: true,
    balance: toCredits(store.availableBalance(player.id)),
  });

  const archivedBuilds = new Map();
  function gameForHash(gameId, hash) {
    const cur = games.get(gameId);
    if (cur && cur.configHash === hash) return cur;
    if (archivedBuilds.has(hash)) return archivedBuilds.get(hash);
    const a = store.state.configs[hash];
    if (!a) return null;
    const g = buildGame(a.def, a.scale);
    archivedBuilds.set(hash, g);
    return g;
  }

  /** Reproduce una ronda desde su semilla y comprueba resultado y ganancia. */
  function replay(e) {
    const g = gameForHash(e.gameId, e.cfg);
    if (!g) return { ok: false, reason: 'No se encontró la versión de matemática de esta ronda' };
    let settled;
    try { settled = settleRound(g, new Drbg(e.seed), e.bet, e.stakes ?? e.input); }
    catch { return { ok: false, reason: 'No se pudieron reproducir las apuestas registradas' }; }
    const { result, win } = settled;
    const rh = sha256(canonical(result));
    const ok = rh === e.rh && win === e.win && g.configHash === e.cfg && result.number === e.number;
    return { ok, reason: ok ? 'Resultado idéntico al registrado' : 'El resultado NO coincide', resultHash: rh, recordedHash: e.rh, win, recordedWin: e.win, result };
  }

  const roundView = (e) => ({
    roundId: e.roundId, seq: e.seq, ts: e.ts, playerId: e.playerId, username: store.state.players[e.playerId]?.username,
    demo: !!e.demo, gameId: e.gameId, bet: toCredits(e.bet), win: toCredits(e.win), balance: toCredits(e.bal),
    feat: e.feat || null, cfg: e.cfg, seed: e.seed, rh: e.rh, hash: e.hash, prev: e.prev, number: e.number, stakes: e.stakes,
  });

  const spinView = (e, result) => ({
    roundId: e.roundId, seq: e.seq, hash: e.hash, configHash: e.cfg, seed: e.seed, resultHash: e.rh,
    bet: toCredits(e.bet), win: toCredits(e.win), balance: toCredits(e.available ?? e.bal), result, ts: e.stakes ? e.ts : undefined,
  });

  const recta = setupRectaFinal({
    store, game: (hash) => hash ? gameForHash(RECTA_FINAL_ID, hash) : games.get(RECTA_FINAL_ID),
    route, fail, requirePlayer, replay, spinView, chips: BETS,
  });

  const gallery = CATALOG.flatMap((definition) => {
    const game = games.get(definition.id);
    const settings = store.gameSettings(definition.id);
    if (!settings.enabled) return [];
    const info = themedInfo(game, settings);
    return [{
      id: info.id,
      name: info.name,
      category: gameCategory(game),
      tag: info.tag,
      description: info.blurb,
      image: CLASSIC_COVERS[info.id] ? VLT_MOUNT + CLASSIC_COVERS[info.id] : info.theme.art,
    }];
  });

  route('GET', '/games', () => gallery);

  route('GET', '/games/:id', (_req, { id }) => {
    const game = games.get(id);
    if (!game || !store.gameSettings(id).enabled) fail(404, 'Juego no disponible');
    return themedInfo(game, store.gameSettings(id));
  });

  route('GET', '/me', (req) => {
    const player = currentPlayer(req);
    return player ? playerView(player) : null;
  });

  route('POST', '/auth/demo', (req, _params, body, res) => {
    const active = currentPlayer(req);
    if (active) {
      const missing = toUnits(DEMO_CREDITS) - store.balance(active.id);
      if (body?.refill === true && missing > 0) {
        store.append({ type: 'credit', playerId: active.id, amount: missing, demo: true, by: 'system', note: 'Recarga de saldo demo' });
      }
      return playerView(active);
    }
    if (!demoLimit.allow(ip(req))) fail(429, 'Demasiadas sesiones demo desde esta red');

    const id = 'd_' + randomId(8);
    const player = { id, username: 'demo_' + id.slice(2, 10), demo: true, createdAt: new Date().toISOString() };
    store.state.players[id] = player;
    store.save();
    store.append({ type: 'credit', playerId: id, amount: toUnits(DEMO_CREDITS), demo: true, by: 'system', note: 'Saldo demo inicial' });
    setDemoCookie(req, res, sessions.create(id));
    return playerView(player);
  });

  route('POST', '/spin', async (req, _p, body) => {
    const p = requirePlayer(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Apuesta inválida');
    const g = games.get(String(body.gameId));
    if (!g) fail(404, 'Juego no encontrado');
    if (g.def.engine === 'race') fail(400, 'Elige un caballo desde el hipódromo');
    const s = store.gameSettings(g.def.id);
    let stakes, requestId, bet;
    if (g.def.engine === 'roulette') {
      requestId = body.requestId;
      if (typeof requestId !== 'string' || !/^[a-zA-Z0-9-]{16,80}$/.test(requestId)) fail(400, 'Identificador de giro inválido');
      const previous = store.rouletteRequests.get(`${p.id}:${requestId}`);
      if (previous && previous.gameId !== g.def.id) fail(409, 'El identificador ya corresponde a otro giro');
      const version = previous ? gameForHash(previous.gameId, previous.cfg) : g;
      if (!version) fail(500, 'No se pudo recuperar la versión de la ronda');
      try { stakes = normalizeRouletteBets(version.math, body.bets); }
      catch (err) { fail(400, err.message); }
      if (previous) {
        if (canonical(previous.stakes) !== canonical(stakes)) fail(409, 'El identificador ya corresponde a otra apuesta');
        const r = replay(previous);
        if (!r.ok) fail(500, 'No se pudo recuperar la ronda');
        return spinView(previous, r.result);
      }
      bet = stakes.reduce((total, stake) => total + stake.units, 0);
      if (bet < toUnits(s.minBet)) fail(400, 'El total es menor que la apuesta mínima');
    } else {
      const betC = Number(body.bet);
      if (!BETS.includes(betC) || betC < s.minBet || betC > s.maxBet) fail(400, 'Apuesta no permitida');
      bet = toUnits(betC);
    }
    if (!s.enabled) fail(403, 'Juego deshabilitado');
    const before = store.availableBalance(p.id);
    if (before < bet) fail(402, 'Saldo insuficiente');
    if (stakes && !Number.isSafeInteger(before - bet + bet * g.par.maxWin)) {
      fail(400, 'El importe supera la precisión admitida para liquidar la ronda');
    }

    const seed = newSeed();
    const { result, win } = settleRound(g, new Drbg(seed), bet, stakes);
    const rh = sha256(canonical(result));
    const feat = result.free ? 'free' : result.feature ? result.feature.type : undefined;
    const roundId = 'R' + Date.now().toString(36).toUpperCase() + randomId(3).toUpperCase();
    const e = store.append({
      type: 'round', roundId, playerId: p.id, demo: p.demo ? true : undefined, gameId: g.def.id, cfg: g.configHash,
      bet, win, bal: store.balance(p.id) - bet + win, available: before - bet + win, seed, rh, feat, stakes, requestId, number: result.number,
    });
    return spinView(e, result);
  });

  function raceReceipt(e) {
    const g = gameForHash(e.gameId, e.cfg);
    return { roundId: e.roundId, configHash: e.cfg, seed: e.seed, resultHash: e.rh, bet: toCredits(e.bet), win: toCredits(e.win), balance: toCredits(store.availableBalance(e.playerId)), result: g.play(new Drbg(e.seed), e.input) };
  }

  route('GET', '/racing/card', (req) => {
    if (!raceCardLimit.allow(ip(req))) fail(429, 'Espera un momento antes de pedir otro programa');
    const g = games.get(RACING_ID), s = store.gameSettings(RACING_ID);
    if (!s.enabled) fail(403, 'Hipódromo deshabilitado');
    const payload = { offerSeed: newSeed(), expiresAt: Date.now() + 300000, cfg: g.configHash };
    const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const token = data + '.' + crypto.createHmac('sha256', offerSecret).update(data).digest('hex');
    return { token, expiresAt: payload.expiresAt, configHash: g.configHash, ...raceCard(g.def, payload.offerSeed), bets: BETS.filter(b => b >= s.minBet && b <= s.maxBet) };
  });

  route('POST', '/racing/bet', (req, _params, body) => {
    const p = requirePlayer(req);
    const token = body.token;
    if (typeof token !== 'string' || token.length > 2048) fail(400, 'Programa inválido');
    const offerId = sha256(token);
    const betC = Number(body.bet), horseId = Number(body.horseId);
    const betType = body.betType === undefined ? 'win' : body.betType;
    if (typeof betType !== 'string' || !Object.hasOwn(RACING_PLACES, betType)) fail(400, 'Tipo de apuesta inválido');
    const previous = store.raceOffers.get(`${p.id}|${offerId}`);
    if (previous) {
      if (betC !== toCredits(previous.bet) || horseId !== previous.input.horseId || betType !== (previous.input.betType ?? 'win')) fail(409, 'Este programa ya tiene una apuesta registrada');
      return raceReceipt(previous);
    }
    const [data, signature, extra] = token.split('.');
    const expected = crypto.createHmac('sha256', offerSecret).update(data).digest('hex');
    if (extra || !signature || !/^[a-f0-9]{64}$/.test(signature) || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) fail(409, 'El programa venció. Actualiza la carrera');
    let offer;
    try { offer = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')); } catch { fail(400, 'Programa inválido'); }
    const g = games.get(RACING_ID), s = store.gameSettings(RACING_ID);
    if (offer.expiresAt < Date.now() || offer.cfg !== g.configHash) fail(409, 'El programa venció. Actualiza la carrera');
    if (!s.enabled) fail(403, 'Hipódromo deshabilitado');
    if (typeof body.horseId !== 'number' || !Number.isInteger(horseId) || !g.def.model.horses.some(h => h.id === horseId)) fail(400, 'Caballo inválido');
    if (typeof body.bet !== 'number' || !BETS.includes(betC) || betC < s.minBet || betC > s.maxBet) fail(400, 'Apuesta no permitida');
    const bet = toUnits(betC), before = store.availableBalance(p.id);
    if (before < bet) fail(402, 'Saldo insuficiente');
    const seed = newSeed(), input = { offerSeed: offer.offerSeed, offerId, horseId, betType };
    const result = g.play(new Drbg(seed), input);
    const win = Math.floor(result.win * bet + 1e-6);
    const e = store.append({ type: 'round', roundId: 'H' + Date.now().toString(36).toUpperCase() + randomId(3).toUpperCase(), playerId: p.id, demo: p.demo || undefined, gameId: RACING_ID, cfg: g.configHash, bet, win, bal: store.balance(p.id) - bet + win, seed, input, rh: sha256(canonical(result)) });
    return raceReceipt(e);
  });

  route('GET', '/racing/rounds/:id', (req, { id }) => {
    const p = requirePlayer(req), e = store.rounds.get(id);
    if (!e || e.playerId !== p.id || e.gameId !== RACING_ID) fail(404, 'Carrera no encontrada');
    return raceReceipt(e);
  });

  route('GET', '/history', (req) => {
    const p = requirePlayer(req);
    const url = new URL(req.url, 'http://x');
    const gameId = url.searchParams.get('game');
    const out = [];
    const entries = store.ledger.entries;
    for (let i = entries.length - 1; i >= 0 && out.length < 50; i--) {
      const e = entries[i];
      if (e.type === 'round' && e.playerId === p.id && (!gameId || e.gameId === gameId)) out.push(roundView(e));
    }
    return out;
  });

  route('GET', '/rounds/:id/verify', (req, { id }) => {
    const p = requirePlayer(req);
    const e = store.rounds.get(id);
    if (!e || e.playerId !== p.id) fail(404, 'Ronda no encontrada');
    const r = replay(e);
    return { round: roundView(e), ok: r.ok, reason: r.reason, resultHash: r.resultHash, recordedHash: r.recordedHash, result: r.result };
  });

  return async function handleVlt(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      for (const { method, re, keys, handler } of routes) {
        if (method !== req.method) continue;
        const match = re.exec(pathname);
        if (!match) continue;
        const params = Object.fromEntries(keys.map((key, i) => [key, match[i + 1]]));
        const body = await readJson(req);
        recta.settleDue();
        return send(res, 200, await handler(req, params, body, res));
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') fail(404, 'Ruta no encontrada');
      const gameId = pathname.match(/^\/play\/([\w-]+)\/?$/)?.[1];
      if (gameId) {
        const game = games.get(gameId);
        if (!game || !store.gameSettings(gameId).enabled) fail(404, 'Juego no disponible');
        if (gameId === RECTA_FINAL_ID) return streamStatic(req, res, 'recta-final.html');
        const skin = SKINS[gameId] ?? gameId;
        const arcade = `arcade/${skin}.html`;
        if ((gameId === 'club-frutal' || url.searchParams.get('gabinete') !== 'clasico')
          && fs.existsSync(path.join(PUBLIC_DIR, arcade))) return streamStatic(req, res, arcade);
        return streamStatic(req, res, `${SKINS[gameId] ?? 'play'}.html`);
      }
      if (!/^\/(assets|css|js|vendor)\/[\w./-]+$/.test(pathname)) fail(404, 'Ruta no encontrada');
      return streamStatic(req, res, pathname.slice(1));
    } catch (err) {
      if (err instanceof HttpError || err instanceof URIError) {
        return send(res, err.status ?? 400, { error: err.message });
      }
      console.error(err);
      return send(res, 500, { error: 'No se pudo completar la operación' });
    }
  };
}
