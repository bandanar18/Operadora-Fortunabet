import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createVltHandler, VLT_MOUNT } from './index.js';
import { Ledger } from './ledger.js';
import { CATALOG } from './games/catalog.js';

test('los 55 juegos VLT abren, liquidan y reproducen una ronda demo', async (t) => {
  const dataDir = await mkdtemp(path.join(tmpdir(), 'fortunabet-vlt-test-'));
  const handler = createVltHandler({ dataDir });
  const server = createServer((request, response) => {
    request.url = request.url.slice(VLT_MOUNT.length);
    return handler(request, response);
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}${VLT_MOUNT}`;
  let cookie;

  async function json(route, body, authenticated = true) {
    const response = await fetch(base + route, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        ...(cookie && authenticated ? { cookie } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const result = await response.json();
    assert.equal(response.status, 200, `${route}: ${JSON.stringify(result)}`);
    if (response.headers.has('set-cookie')) {
      const session = response.headers.get('set-cookie');
      assert.match(session, /Path=\/api\/v1\/vlt; HttpOnly; SameSite=Lax/);
      cookie = session.split(';')[0];
    }
    return result;
  }

  try {
    const games = await json('/games');
    assert.equal(games.length, 55);
    assert.deepEqual(games.map(({ id }) => id), CATALOG.map(({ id }) => id));
    assert.deepEqual(Object.fromEntries(['tragamonedas', 'zoo', 'ruleta', 'carreras'].map((category) =>
      [category, games.filter((game) => game.category === category).length])), { tragamonedas: 51, zoo: 1, ruleta: 1, carreras: 2 });
    assert.equal(await json('/me'), null);
    const session = await json('/auth/demo', {});
    assert.equal(session.balance, 2000);
    assert.equal(session.demo, true);
    assert.deepEqual(await json('/auth/demo', {}), session);
    const zoo = await json('/games/fortunazoo');
    // Cubrir todos los animales con fichas iguales cuesta 40 y devuelve 38,40.
    const zooRound = await json('/spin', {
      gameId: 'fortunazoo',
      requestId: randomUUID(),
      bets: zoo.zoo.animals.map(({ id }) => ({ id: `animal:${id}`, amount: 1 })),
    });
    assert.equal(zooRound.balance, 1998.4);
    assert.equal((await json('/auth/demo', {})).balance, zooRound.balance);
    assert.deepEqual(await json('/auth/demo', { refill: true }), session);
    assert.deepEqual(await json('/auth/demo', { refill: true }), session);
    assert.equal((await json('/history'))[0].roundId, zooRound.roundId);
    let balance = session.balance;
    let lastRound;

    for (const game of games) {
      const config = await json('/games/' + game.id);
      const page = await fetch(base + '/play/' + game.id);
      assert.equal(page.status, 200, game.id);
      assert.match(await page.text(), /src="\/api\/v1\/vlt\/js\//, game.id);
      const coverUrl = new URL(game.image, base);
      assert.match(coverUrl.pathname, /^\/api\/v1\/vlt\/assets\//);
      assert.equal((await fetch(coverUrl, { method: 'HEAD' })).status, 200, game.id);

      let round;
      if (game.id === 'recta-final') {
        let now = (Math.floor(Date.now() / 100_000) + 1) * 100_000;
        const clock = t.mock.method(Date, 'now', () => now);
        try {
          const current = await json('/recta-final/program');
          assert.equal(config.quotes.length, 64);
          const ticket = { program: current.program, revision: current.revision, tickets: [{ first: 1, second: 2, units: 10000 }] };
          const pending = await json('/recta-final/ticket', ticket);
          assert.equal(pending.tickets.length, 1);
          assert.equal((await json('/me')).balance, Math.round((balance - 1) * 10000) / 10000);
          now = current.closesAt + 99_000;
          [round] = await json('/recta-final/history');
          assert.equal(round.program, current.program);
          assert.equal((await json('/recta-final/history')).length, 1);
        } finally {
          clock.mock.restore();
        }
      } else if (game.category === 'carreras') {
        const card = await json('/racing/card');
        const selection = { token: card.token, bet: card.bets[0], horseId: card.horses[0].id, betType: 'place' };
        round = await json('/racing/bet', selection);
        assert.equal((await json('/racing/bet', selection)).roundId, round.roundId);
      } else if (game.category === 'zoo' || game.category === 'ruleta') {
        const selection = {
          gameId: game.id, requestId: randomUUID(),
          bets: [{ id: game.category === 'zoo' ? 'animal:1' : Object.keys(config.roulette.bets)[0], amount: 1 }],
        };
        round = await json('/spin', selection);
        assert.equal((await json('/spin', selection)).roundId, round.roundId);
      } else {
        round = await json('/spin', { gameId: game.id, bet: config.bets[0] });
      }
      assert.equal(round.configHash, config.configHash, game.id);
      balance = Math.round((balance - round.bet + round.win) * 10000) / 10000;
      assert.equal(round.balance, balance, game.id);
      const replay = await json(`/rounds/${round.roundId}/verify`);
      assert.equal(replay.ok, true, game.id);
      lastRound = round;
    }
    // El historial devuelve como máximo las 50 rondas más recientes.
    assert.equal((await json('/history')).length, Math.min(50, games.length + 1));
    assert.equal((await json('/me')).balance, balance);
    assert.match(await (await fetch(base + '/play/koi-dorado?gabinete=clasico')).text(), /id="menuBtn"/);
    assert.match(await (await fetch(base + '/play/koi-dorado')).text(), /slot-arcade\.js/);
    assert.equal((await fetch(base + `/rounds/${lastRound.roundId}/verify`)).status, 401);
    for (const route of ['/play/desconocido', '/admin', '/auth/login', '/auth/register']) {
      assert.equal((await fetch(base + route)).status, 404);
    }
    assert.equal(new Ledger(path.join(dataDir, 'ledger.jsonl')).verify().ok, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(dataDir, { recursive: true, force: true });
  }
});
