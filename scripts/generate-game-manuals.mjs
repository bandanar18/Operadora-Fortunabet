#!/usr/bin/env node
/**
 * Genera el manual en PDF de cada maquinita a partir de la matemática del catálogo VLT.
 *
 *   node scripts/generate-game-manuals.mjs              PDF de los 55 juegos
 *   node scripts/generate-game-manuals.mjs --capturas   además, renueva las capturas (API encendida)
 *   node scripts/generate-game-manuals.mjs --capturas-ayuda   renueva solo las capturas de ayuda
 *   node scripts/generate-game-manuals.mjs --solo=koi-dorado,fortunazoo
 *
 * Requiere Node 22+ y Google Chrome o Microsoft Edge (se usan en modo headless para capturar e imprimir).
 * Ruta alternativa del navegador: variable CHROME_PATH. URL de la API: --api=http://localhost:3000.
 *
 * Salida: apps/web/public/manuales/juegos/<id>.pdf. Capturas: apps/web/public/capturas/juegos/.
 * Los datos (tablas de pago, reglas, RTP) se leen de apps/api/vlt; nada se escribe a mano por juego.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VLT = join(ROOT, 'apps/api/vlt');
const ASSETS = join(VLT, 'public/assets');
const OUTPUT = join(ROOT, 'apps/web/public/manuales/juegos');
const CAPTURES = join(ROOT, 'apps/web/public/capturas/juegos');
const BRAND = join(ROOT, 'apps/web/public/marca');
const VERSION = '1.0';

const { CATALOG, BETS } = await import(pathToFileURL(join(VLT, 'server/games/catalog.js')).href);
const { buildGame, publicInfo, readCalibration, readPar } = await import(pathToFileURL(join(VLT, 'server/games/index.js')).href);
const { RACING_PLACES } = await import(pathToFileURL(join(VLT, 'server/games/racing.js')).href);

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? true];
}));
const only = typeof args.solo === 'string' ? new Set(args.solo.split(',')) : null;
const SETTINGS = { enabled: true, minBet: 0.2, maxBet: 100 }; // valores por defecto de la demo (store.js)

// ─────────────────────────────── Formato ───────────────────────────────

const nf = (max = 2, min = 0) => new Intl.NumberFormat('es-VE', { maximumFractionDigits: max, minimumFractionDigits: min, useGrouping: 'always' });
const num = (v, max = 2, min = 0) => nf(max, min).format(v);
/** Múltiplo de la apuesta con 3 cifras significativas, sin ceros sobrantes. */
const mult = (v) => {
  if (!v) return '—';
  const digits = v >= 100 ? 0 : v >= 10 ? 1 : v >= 1 ? 2 : Math.min(4, 2 - Math.floor(Math.log10(v)));
  return num(Number(v.toFixed(digits)), digits);
};
const pct = (v, d = 2) => `${num(v, d, d)} %`;
const credits = (v) => `${num(v, 2, 2)} créditos`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const list = (items) => `<ul>${items.filter(Boolean).map((i) => `<li>${i}</li>`).join('')}</ul>`;
const words = (n) => ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'][n] ?? String(n);
const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : many}`;
const oneIn = (per10k) => `aprox. 1 de cada ${num(Math.round(10000 / per10k))} jugadas (${pct(per10k / 100)})`;
const fileUrl = (p) => pathToFileURL(p).href;
const dataUri = (p) => `data:image/${p.endsWith('.png') ? 'png' : 'jpeg'};base64,${readFileSync(p).toString('base64')}`;

// ─────────────────────────────── Arte de símbolos ───────────────────────────────

const SKINS = {
  'koi-dorado': ['koi/symbols.png', 3, ['W', 'H1', 'H2', 'H3', 'L1', 'L2', 'L3']],
  'panda-zen': ['panda/symbols.png', 3, ['W', 'H1', 'H2', 'H3', 'L1', 'L2', 'L3']],
  'frutas-neon': ['neon/symbols-v2.png', 3, ['W', 'H1', 'H2', 'H3', 'L1', 'L2', 'L3']],
  'dragon-jade': ['dragon/symbols-v2.png', 4, ['W', 'S', 'H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4']],
  'templo-jaguar': ['jaguar/symbols.png', 4, ['W', 'S', 'H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4']],
  'oceano-perlas': ['ocean/symbols.png', 4, ['W', 'S', 'H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4']],
  'noche-catrinas': ['catrina/symbols.png', 4, ['W', 'S', 'H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4']],
  'samurai-viento': ['samurai/symbols.png', 4, ['W', 'S', 'H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4']],
  'faraon-dorado': ['pharaoh/symbols.png', 4, ['S', 'M', 'H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4', 'L5']],
  'fiesta-dulce': ['sweet/symbols.png', 4, ['S', 'M', 'H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4', 'L5']],
};

function symbolArt(id, sym, info) {
  const skin = SKINS[id];
  if (skin && skin[2].includes(sym)) {
    // Celda del atlas (3 filas); se recorta en la página antes de imprimir (ver SHRINK).
    const [file, cols, order] = skin;
    return `<img class="sym" src="${fileUrl(join(ASSETS, file))}" data-cols="${cols}" data-cell="${order.indexOf(sym)}" alt="">`;
  }
  const own = id === 'club-frutal' ? join(ASSETS, id, `${sym}.webp`) : join(ASSETS, 'expansion', id, `${sym}.webp`);
  if (existsSync(own)) return `<img class="sym" src="${fileUrl(own)}" alt="">`;
  return `<span class="sym glyph">${esc(info.symbols?.[sym]?.g || '')}</span>`;
}

// ─────────────────────────────── Contenido por motor ───────────────────────────────

const ENGINE_LABEL = {
  lines: 'Tragamonedas de video por líneas',
  ways: 'Tragamonedas de video por combinaciones con caídas',
  anywhere: 'Tragamonedas de video de pago en cualquier posición',
  roulette: 'Ruleta europea de un cero',
  zoo: 'Ruleta de animales',
  race: 'Carrera virtual de caballos',
};

const symName = (info, s) => info.symbols?.[s]?.n?.replace(/\s*\((comodín|scatter)\)/i, '') || s;

function slotSpecs(def, info, par) {
  const rows = [
    ['Tipo de juego', ENGINE_LABEL[def.engine]],
    ['Rodillos y filas', `${def.cols} rodillos × ${def.rows} filas (${def.cols * def.rows} posiciones)`],
  ];
  if (info.chance?.kind === 'poker') rows.push(['Forma de pago', 'Mano de póquer de cinco cartas en la fila central']);
  else if (def.engine === 'lines') rows.push(['Líneas de pago', `${def.lines.length} líneas fijas, siempre activas`]);
  if (info.chance?.odds) rows.push(['Activación del bono', `${pct(info.chance.odds)} de las jugadas`]);
  if (def.engine === 'ways') rows.push(['Combinaciones', `${num(info.ways)} formas de ganar (ways), siempre activas`]);
  if (def.engine === 'anywhere') rows.push(['Formación de premios', `${def.tiers[0]} o más símbolos iguales en cualquier posición`]);
  rows.push(
    ['Apuesta por jugada', `${credits(info.bets[0])} a ${credits(info.bets.at(-1))}`],
    ['Valores de apuesta', info.bets.map((b) => num(b, 2)).join(' · ')],
    ['Premio máximo por ronda', `${num(def.maxWin)} veces la apuesta total`],
    ['RTP teórico', par ? `${pct(par.rtp)} (simulación de ${par.spins === 1e6 ? 'un millón' : `${num(par.spins / 1e6)} millones`} de jugadas, ±${num(par.ci95, 2, 2)} pp)` : `${pct(def.targetRtp)} (objetivo de diseño)`],
  );
  if (par) {
    rows.push(['Volatilidad', par.volatility]);
    rows.push(['Frecuencia de premio', `${pct(par.hitRate, 1)} de las jugadas`]);
    if (par.featureEvery) rows.push(['Frecuencia de la función', `aprox. 1 de cada ${num(par.featureEvery)} jugadas`]);
  }
  rows.push(['Versión matemática', `<code>${info.configHash.slice(0, 16)}</code>`]);
  return rows;
}

function linesRules(def, info) {
  const f = def.feature;
  const special = [];
  const features = [];
  if (info.chance?.kind === 'poker') {
    return {
      special: [],
      features: [{ title: 'Póquer en la fila central', text: list(info.chance.rules) }],
      formation: [
        'Solo cuenta la fila central: sus cinco cartas forman una mano de póquer.',
        'Se paga únicamente la mano más alta, según la tabla de manos.',
        `La ganancia total de la ronda no supera ${num(def.maxWin)} veces la apuesta total.`,
      ],
    };
  }
  if (info.chance) features.push({ title: def.theme.cue, text: list([...info.chance.rules, info.chance.odds && `Se activa en ${pct(info.chance.odds)} de las jugadas.`]) });
  const wildPay = info.paytable.find((p) => p.sym === 'W');
  if (info.symbols.W) special.push({ sym: 'W', title: `${symName(info, 'W')} · comodín`, text: list([
    'Sustituye a cualquier otro símbolo para completar una línea.',
    wildPay && `Una línea formada solo por comodines paga el premio del comodín (${mult(wildPay.pays[0].x)} veces la apuesta total).`,
    f?.type === 'respinLock' && 'Durante el respin se bloquea en su posición como cualquier otro símbolo.',
  ]) });
  if (info.symbols.X) special.push({ sym: 'X', blank: true, title: 'Casilla vacía', text: list([
    'Aparece solo durante la función de respin.',
    'Corta cualquier línea que pase por ella y no paga.',
  ]) });

  if (f?.type === 'respinLock') {
    const target = Object.keys(f.targets).map((s) => symName(info, s));
    features.push({ title: 'Respin con bloqueo', text: list([
      `Se activa al azar al comenzar una jugada, ${oneIn(f.per10k)}.`,
      `El juego elige un símbolo objetivo entre: ${target.join(', ')}.`,
      'Cada posición muestra el símbolo objetivo, un comodín o una casilla vacía. Los símbolos que caen quedan bloqueados.',
      `Las casillas vacías vuelven a girar. El respin continúa mientras aparezca al menos un símbolo nuevo, hasta un máximo de ${plural(f.maxRespins, 'respin', 'respins')}.`,
      'Al terminar se evalúan las líneas sobre la pantalla final. El respin no cobra una apuesta adicional.',
    ]) });
  }
  if (f?.type === 'wildReels') {
    const counts = Object.keys(f.counts).map(Number);
    features.push({ title: 'Rodillos comodín', text: list([
      `Se activa al azar después de detenerse los rodillos, ${oneIn(f.per10k)}.`,
      `Entre ${words(Math.min(...counts))} y ${words(Math.max(...counts))} rodillos elegidos al azar se convierten por completo en comodín.`,
      'Las líneas se evalúan después de la transformación.',
    ]) });
  }
  if (def.fullScreenMult > 1) {
    features.push({ title: `Pantalla llena ×${def.fullScreenMult}`, text: list([
      `Si todas las posiciones muestran el mismo símbolo, con o sin comodines, la ganancia total de la jugada se multiplica por ${def.fullScreenMult}.`,
      'No cuenta si la pantalla contiene casillas vacías.',
    ]) });
  }

  const formation = [
    def.minMatch
      ? `Una línea paga desde ${words(def.minMatch)} símbolos iguales consecutivos, empezando por el primer rodillo.`
      : `Una línea paga cuando sus ${words(def.cols)} posiciones muestran el mismo símbolo o un comodín. No hay premios por combinaciones parciales.`,
    'Cada línea se evalúa de forma independiente y se suman las ganancias de todas las líneas.',
    'Las ganancias se expresan como múltiplo de la apuesta total de la jugada.',
    def.fullScreenMult > 1 && `El multiplicador de pantalla llena se aplica después de sumar las líneas.`,
    `La ganancia total de la ronda no supera ${num(def.maxWin)} veces la apuesta total.`,
  ];
  return { special, features, formation };
}

function waysRules(def, info) {
  const sc = def.scatter;
  const ladderText = (l) => l.map((x) => `×${x}`).join(' → ');
  const special = [];
  if (info.symbols.W) special.push({ sym: 'W', title: `${symName(info, 'W')} · comodín`, text: list([
    'Sustituye a todos los símbolos excepto al scatter.',
    'No aparece en el primer rodillo.',
  ]) });
  if (info.symbols.S) special.push({ sym: 'S', title: `${symName(info, 'S')} · scatter`, text: list([
    'Puede aparecer en cualquier posición y no forma combinaciones de pago.',
    `${words(sc.min)[0].toUpperCase()}${words(sc.min).slice(1)} o más en la pantalla final, después de las caídas, activan los giros gratis.`,
  ]) });
  const features = [
    { title: 'Caídas y escalera de multiplicadores', text: list([
      'Después de cada premio, los símbolos ganadores desaparecen, los demás bajan y entran símbolos nuevos desde arriba.',
      'Las caídas continúan mientras haya combinaciones ganadoras y no cuestan apuesta adicional.',
      `Juego base: el premio inicial y cada caída usan el escalón correspondiente: ${ladderText(def.ladder.base)}. Desde el último escalón, las caídas siguientes mantienen ese valor.`,
      'La escalera vuelve al primer escalón en cada jugada nueva.',
    ]) },
    { title: 'Giros gratis', text: list([
      `${words(sc.min)[0].toUpperCase()}${words(sc.min).slice(1)} o más scatters conceden ${sc.spins} giros gratis${sc.extra ? `, más ${sc.extra} por cada scatter adicional` : ''}.`,
      'Los giros gratis se juegan con la apuesta de la jugada que los activó y usan rodillos propios.',
      `Escalera durante los giros gratis: ${ladderText(def.ladder.free)}. Vuelve al primer escalón en cada giro gratis.`,
      `${words(sc.reMin)[0].toUpperCase()}${words(sc.reMin).slice(1)} o más scatters durante el bonus añaden ${sc.reSpins} giros${sc.extra ? `, más ${sc.extra} por scatter adicional` : ''}.`,
      `Límite: ${sc.maxSpins} giros gratis por ronda. El bonus termina antes si se alcanza el premio máximo.`,
    ]) },
  ];
  const formation = [
    `Se paga por símbolos iguales en rodillos consecutivos, empezando por el rodillo de la izquierda. Se necesitan al menos ${words(3)} rodillos.`,
    'Varias apariciones del mismo símbolo en un rodillo multiplican las combinaciones. La ganancia es el valor de la tabla por el número de combinaciones.',
    'Se paga la combinación más larga de cada símbolo, y pueden pagar varios símbolos en la misma caída.',
    'La suma de cada caída se multiplica por el escalón de la escalera vigente.',
    `La ganancia total de la ronda, incluidos los giros gratis, no supera ${num(def.maxWin)} veces la apuesta total.`,
  ];
  return { special, features, formation };
}

function anywhereRules(def, info) {
  const sc = def.scatter;
  const m = info.multValues;
  const xs = (a) => a.map((x) => `×${x}`).join(', ');
  const special = [];
  if (info.symbols.S) special.push({ sym: 'S', title: `${symName(info, 'S')} · scatter`, text: list([
    'Puede aparecer en cualquier posición y no paga por sí mismo.',
    `${words(sc.min)[0].toUpperCase()}${words(sc.min).slice(1)} o más en la pantalla final activan los giros gratis.`,
  ]) });
  if (info.symbols.M) special.push({ sym: 'M', title: `${symName(info, 'M')} · multiplicador`, text: list([
    m.baseEnabled ? `Juego base: aparece con un valor de ${xs(m.base)}.` : 'Aparece solo durante los giros gratis.',
    `Giros gratis: valores de ${xs(m.free)}.`,
    'Al terminar las caídas de una jugada con premio, los multiplicadores visibles se suman y multiplican la ganancia de esa jugada.',
  ]) });
  const features = [
    { title: 'Caídas', text: list([
      'Los símbolos ganadores desaparecen y caen nuevos desde arriba. Las caídas se repiten mientras haya premio y no cuestan apuesta adicional.',
      'Los multiplicadores permanecen en pantalla durante las caídas.',
    ]) },
    { title: 'Giros gratis con multiplicador acumulado', text: list([
      `${words(sc.min)[0].toUpperCase()}${words(sc.min).slice(1)} o más scatters conceden ${sc.spins} giros gratis con la apuesta de la jugada que los activó.`,
      'Durante el bonus, los multiplicadores de cada giro con premio se suman a un multiplicador acumulado. El acumulado se aplica a cada giro gratis con premio.',
      `${words(sc.reMin)[0].toUpperCase()}${words(sc.reMin).slice(1)} o más scatters durante el bonus añaden ${sc.reSpins} giros.`,
      `Límite: ${sc.maxSpins} giros gratis por ronda. El bonus termina antes si se alcanza el premio máximo.`,
    ]) },
  ];
  const tiers = def.tiers.map((t, i) => (i + 1 < def.tiers.length ? `${t} a ${def.tiers[i + 1] - 1}` : `${t} o más`));
  const formation = [
    `Un símbolo paga cuando aparece ${def.tiers[0]} o más veces en cualquier lugar de la pantalla, sin importar líneas ni rodillos.`,
    `El premio depende de la cantidad: ${tiers.join(', ')} símbolos.`,
    'Pueden pagar varios símbolos a la vez. La ganancia de la jugada es la suma de todas sus caídas.',
    `La ganancia total de la ronda, incluidos los giros gratis, no supera ${num(def.maxWin)} veces la apuesta total.`,
  ];
  return { special, features, formation };
}

// ─────────────────────────────── Bloques HTML ───────────────────────────────

const table = (head, body, cls = '') => `<table class="${cls}"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const section = (title, body, cls = '') => `<section class="${cls}"><h2>${title}</h2>${body}</section>`;
const specsTable = (rows) => `<table class="specs"><tbody>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;

function cards(def, info, items) {
  return `<div class="cards">${items.map((it) => `<article class="card">${it.sym ? (it.blank ? '<span class="sym blank"></span>' : symbolArt(def.id, it.sym, info)) : ''}<div><h3>${it.title}</h3>${it.text}</div></article>`).join('')}</div>`;
}

function paytable(def, info) {
  const chance = info.chance?.paytable?.length
    ? `<h3>${info.chance.kind === 'poker' ? 'Manos de póquer' : `Premios del bono · ${esc(def.theme.cue)}`}</h3>${table([info.chance.kind === 'poker' ? 'Mano' : 'Premio', 'Pago'], [...info.chance.paytable].sort((a, b) => b.x - a.x).map((r) => [`<strong>${esc(r.label)}</strong>`, `${mult(r.x)} × apuesta`]), 'pay')}`
    : '';
  if (!info.paytable.length) return chance + '<p class="small">Valores en veces la apuesta total.</p>';
  return symbolPaytable(def, info) + chance;
}

function symbolPaytable(def, info) {
  const head = def.engine === 'lines'
    ? ['Símbolo', '', ...info.paytable[0].pays.map((p) => p.label)]
    : ['Símbolo', '', ...info.paytable[0].pays.map((p) => (def.engine === 'ways' ? `${p.label} rodillos` : `${p.label.replace('-', ' a ').replace('+', ' o más')}`))];
  const rows = info.paytable.map(({ sym, pays }) => [symbolArt(def.id, sym, info), `<strong>${esc(symName(info, sym))}</strong>`, ...pays.map((p) => mult(p.x))]);
  const unit = def.engine === 'ways' ? 'veces la apuesta total por cada combinación' : 'veces la apuesta total';
  return `${table(head, rows, 'pay')}<p class="small">Valores en ${unit}. Ejemplo: con una apuesta de 1 crédito, un valor de ${mult(info.paytable[0].pays.at(-1).x)} paga ${mult(info.paytable[0].pays.at(-1).x)} créditos.</p>`;
}

function linesDiagram(def) {
  const cw = 13, ch = 9;
  const items = def.lines.map((line, i) => {
    const w = def.cols * cw, h = def.rows * ch;
    let cells = '';
    for (let c = 0; c < def.cols; c++) for (let r = 0; r < def.rows; r++) {
      cells += `<rect x="${c * cw + 0.5}" y="${r * ch + 0.5}" width="${cw - 1}" height="${ch - 1}" rx="1.5" class="${line[c] === r ? 'on' : ''}"/>`;
    }
    const pts = line.map((r, c) => `${c * cw + cw / 2},${r * ch + ch / 2}`).join(' ');
    return `<figure><svg viewBox="0 0 ${w} ${h}" width="${w * 1.6}" height="${h * 1.6}">${cells}<polyline points="${pts}"/></svg><figcaption>Línea ${i + 1}</figcaption></figure>`;
  });
  return `<div class="lines">${items.join('')}</div>`;
}

/** "0x", "0–1x", "2–5x", "1000x+" → texto legible. */
function distLabel(label) {
  const m = /^(\d+)(?:–(\d+))?x(\+)?$/.exec(label);
  if (!m) return label;
  const [, a, b, plus] = m;
  if (plus) return `${num(Number(a))} veces la apuesta o más`;
  if (!b) return 'Sin premio';
  if (a === '0') return `Menos de ${num(Number(b))} vez la apuesta`;
  return `De ${num(Number(a))} a ${num(Number(b))} veces la apuesta`;
}

function parSection(par) {
  if (!par) return '';
  const rows = par.distribution.map((d) => [distLabel(d.label), pct(d.pct, 3)]);
  const facts = [
    ['Jugadas simuladas', num(par.spins)],
    ['RTP medido', `${pct(par.rtp)} (intervalo de confianza 95 %: ±${num(par.ci95, 2, 2)} pp)`],
    par.baseRtp != null && ['Aporte del juego base', pct(par.baseRtp)],
    par.featureRtp != null && ['Aporte de la función', pct(par.featureRtp)],
    ['Mayor premio observado', `${num(par.maxWinX)} veces la apuesta`],
  ].filter(Boolean);
  return section('Datos de la simulación', `${specsTable(facts)}<h3>Distribución de resultados por jugada</h3>${table(['Ganancia de la jugada', 'Frecuencia'], rows, 'dist')}<p class="small">La simulación describe el comportamiento esperado a largo plazo. No predice el resultado de una sesión ni de una jugada concreta.</p>`);
}

function controlsSection(def) {
  const slot = ['lines', 'ways', 'anywhere'].includes(def.engine);
  const items = slot ? [
    '<strong>Apuesta en créditos, − y +</strong>: eligen la apuesta total entre los valores permitidos. Se cobra al iniciar cada jugada.',
    '<strong>Girar</strong> (o barra espaciadora): inicia la jugada. Durante el modo automático, el mismo botón lo detiene.',
    '<strong>Auto</strong>: juega 10, 25, 50, 100, 250 o 500 jugadas seguidas. Se detiene con Parar, si falta saldo o, si así se indica, al activarse una función.',
    '<strong>Turbo</strong>: acorta las animaciones. No cambia los resultados.',
    def.id !== 'club-frutal' && '<strong>Retener</strong>: disponible en el gabinete clásico. Mantiene a la vista los símbolos marcados durante el siguiente giro manual, hasta que se revela el resultado. Se deshabilita en modo Auto.',
    '<strong>Menú</strong>: abre la tabla de pagos, las reglas y el historial. El ícono del altavoz activa o silencia el sonido.',
  ] : def.recordedRace ? [
    '<strong>Fichas</strong>: elige el importe y toca una cuota del tablero.',
    '<strong>Deshacer o limpiar</strong>: retira fichas antes de que cierre la ronda.',
    '<strong>Ver llegada e historial</strong>: consulta los resultados, los pagos y la foto de llegada.',
  ] : def.engine === 'race' ? [
    '<strong>Caballos</strong>: lista los ocho participantes con su cuota. El botón <em>i</em> abre las cualidades de cada caballo. El botón de actualizar pide un programa nuevo sin cobrar.',
    '<strong>Ganador, Place y Show</strong>: eligen la modalidad. La cuota mostrada corresponde a la modalidad elegida.',
    '<strong>− / +</strong>: ajustan el importe del boleto. El panel muestra la cuota, el retorno y la ganancia potencial.',
    '<strong>Iniciar carrera</strong>: registra y liquida la carrera en el servidor antes de reproducirla. La animación puede omitirse sin cambiar el resultado.',
    '<strong>Auto, Lateral, Frontal y Meta</strong>: cambian la cámara de la retransmisión.',
    '<strong>Reglas e Historial</strong>: abren el reglamento y las carreras anteriores con su verificación.',
  ] : def.zoo ? [
    '<strong>Valor de ficha</strong>: elige el importe de cada ficha.',
    '<strong>Animales</strong>: cada toque sobre un animal añade una ficha a ese animal. Puede apostar a varios animales en el mismo giro.',
    '<strong>Limpiar mesa</strong>: retira todas las fichas antes de girar.',
    '<strong>Girar ruleta</strong>: el botón del boleto cobra el total apostado e inicia el giro. El resultado se registra en el servidor antes de la animación.',
    '<strong>Historial y Reglas y premios</strong>: muestran los giros anteriores, su verificación y este reglamento resumido.',
  ] : [
    '<strong>Fichas</strong>: elige el valor de la ficha. Cada toque sobre una casilla del tablero añade una ficha.',
    '<strong>Mesa, Combinadas y Pista</strong>: Mesa muestra plenos y apuestas exteriores. Combinadas cubre varios números con una ficha. Pista coloca las apuestas anunciadas.',
    '<strong>Deshacer, Doblar, Repetir y Limpiar</strong>: retiran la última ficha, duplican las fichas en mesa, repiten la jugada anterior o vacían el tablero.',
    '<strong>Girar</strong>: cobra el total apostado y lanza la bola. El resultado se registra en el servidor antes de la animación.',
    '<strong>Menú</strong>: abre las reglas, la tabla de pagos y el historial con su verificación.',
  ];
  return section('Controles de la terminal', list(items));
}

function rulesSection(def, info) {
  const items = [
    'Cada jugada se resuelve en el servidor con un generador de números aleatorios antes de mostrar la animación. Ni la animación ni los controles de presentación cambian el resultado.',
    def.recordedRace
      ? 'El importe del boleto queda reservado mientras la ronda está abierta. Al cierre se liquida el boleto y se acreditan los pagos.'
      : 'La apuesta se descuenta al iniciar la jugada. Los premios, incluidos los de funciones y bonus, se acreditan al cerrar la ronda.',
    def.recordedRace
      ? `El retorno máximo de una ficha ganadora, incluido un bono triple, es ${num(info.maxWin)} veces su importe.`
      : `El premio máximo de una ronda es ${num(def.maxWin)} veces la apuesta total. Al alcanzarlo, la ronda termina y se paga ese tope.`,
    'El saldo se registra en unidades de 1/10.000 de crédito. Los pagos se redondean hacia abajo a esa unidad y la pantalla muestra dos decimales.',
    'Un mal funcionamiento de la terminal o del sistema anula las jugadas y los pagos afectados. Una ronda ya registrada se conserva en el historial aunque se interrumpa la conexión.',
    def.recordedRace
      ? 'En Historial se conservan los boletos propios con la llegada, las fichas y el pago registrado.'
      : 'Desde Historial, la opción Verificar reproduce cualquier ronda propia a partir de su semilla y su configuración, y compara el resultado con el registro.',
    `Este manual corresponde a la versión matemática ${info.configHash.slice(0, 16)}. Si la configuración cambia, se publica un manual nuevo.`,
    'Solo pueden jugar personas mayores de edad. Fije un límite de tiempo y de gasto antes de empezar. Puede solicitar la autoexclusión desde su cuenta.',
  ];
  return section('Reglamento del juego', `<ol class="rules">${items.map((i) => `<li>${i}</li>`).join('')}</ol>`);
}

// ─────────────────────────────── Juegos de mesa ───────────────────────────────

function rouletteBody(def, info) {
  const r = info.roulette;
  const KIND = {
    straight: ['Pleno', 'Un número'], split: ['Caballo', 'Dos números contiguos'], street: ['Transversal', 'Fila de tres números'],
    trio: ['Trío con cero', 'El cero y dos números contiguos'], corner: ['Cuadro', 'Cuatro números'], six: ['Seisena', 'Dos filas, seis números'],
    dozen: ['Docena', '1–12, 13–24 o 25–36'], column: ['Columna', 'Doce números de una columna'], outside: ['Apuestas sencillas', 'Rojo/negro, par/impar, 1–18/19–36'],
  };
  const seen = new Map();
  for (const b of Object.values(r.bets)) if (!seen.has(b.kind)) seen.set(b.kind, b);
  const p = info.par ?? null;
  const rows = [...seen.values()].map((b) => {
    const [name, cover] = KIND[b.kind] ?? [b.kind, ''];
    const boosted = b.kind === 'straight' ? `<br><span class="small">Número potenciado: ${r.boost.values.map((v) => `×${v}`).join(', ')}</span>` : '';
    return [`<strong>${name}</strong>`, cover, num(b.numbers.length), `${num(b.payout)} veces la apuesta${boosted}`, pct((b.numbers.length / 37) * 100)];
  });
  const specs = [
    ['Tipo de juego', ENGINE_LABEL.roulette],
    ['Rueda', '37 casillas: del 1 al 36, rojo y negro, y el cero verde'],
    ['Valores de ficha', info.chips.map((c) => num(c, 2)).join(' · ') + ' créditos'],
    ['Apuesta mínima por giro', credits(info.minBet)],
    ['Números potenciados', `${r.boost.count} por giro, con ${r.boost.values.map((v) => `×${v}`).join(', ')}`],
    ['Premio máximo', `${num(info.maxWin)} veces la ficha en un pleno potenciado`],
    ['RTP teórico', `${pct(info.rtp)} en todas las apuestas (cálculo exacto)`],
    ['Versión matemática', `<code>${info.configHash.slice(0, 16)}</code>`],
  ];
  const calls = r.calls.map((c) => [`<strong>${c.label}</strong>`, num(Object.values(c.stakes).reduce((a, b) => a + b, 0)), Object.entries(c.stakes).map(([k, v]) => `${k.split(':')[1].replaceAll('-', '–')}${v > 1 ? ` (${v})` : ''}`).join(' · ')]);
  return {
    specs,
    pages: [
      section('Cómo se juega', list([
        'Coloque una o varias fichas en el tablero y pulse Girar. La bola cae en una de las 37 casillas con la misma probabilidad.',
        `En cada giro el juego marca ${words(r.boost.count)} números distintos con un multiplicador de ${r.boost.values.map((v) => `×${v}`).join(', ')}.`,
        'Si la bola cae en un número potenciado, los plenos a ese número pagan el multiplicador indicado en lugar del pago normal. Las demás apuestas no cambian.',
        'Los pagos de la tabla incluyen la apuesta. Con el cero pierden todas las apuestas que no lo cubren.',
      ])) + section('Tabla de pagos', `${table(['Apuesta', 'Cubre', 'Números', 'Pago', 'Probabilidad'], rows, 'pay')}<p class="small">Pago total devuelto por cada crédito apostado, incluida la apuesta.</p>`),
      section('Apuestas anunciadas', `<p>Colocan de una vez un grupo de fichas sobre un sector de la rueda. La cifra indica cuántas fichas usa cada anuncio; entre paréntesis, las posiciones que reciben dos fichas.</p>${table(['Anuncio', 'Fichas', 'Posiciones'], calls, 'calls')}`),
    ],
  };
}

function zooBody(def, info) {
  const z = info.zoo;
  const specs = [
    ['Tipo de juego', ENGINE_LABEL.zoo],
    ['Rueda', `${z.animals.length} animales, uno por casilla`],
    ['Valores de ficha', info.chips.map((c) => num(c, 2)).join(' · ') + ' créditos'],
    ['Apuesta por giro', `${credits(info.minBet)} a ${credits(info.maxBet)} por animal`],
    ['Pago por acierto', `${num(z.payout, 2)} veces la apuesta al animal ganador`],
    ['Probabilidad por animal', `1 de ${z.animals.length} (${pct(z.probability * 100)})`],
    ['RTP teórico', `${pct(info.rtp)} (cálculo exacto)`],
    ['Versión matemática', `<code>${info.configHash.slice(0, 16)}</code>`],
  ];
  const half = Math.ceil(z.animals.length / 2);
  const rows = Array.from({ length: half }, (_, i) => {
    const a = z.animals[i], b = z.animals[i + half];
    return [String(a.id).padStart(2, '0'), a.name, b ? String(b.id).padStart(2, '0') : '', b?.name ?? ''];
  });
  return {
    specs,
    pages: [
      section('Cómo se juega', list([
        'Elija uno o varios animales, coloque fichas sobre ellos y pulse Girar ruleta.',
        `La rueda se detiene en uno de los ${z.animals.length} animales, todos con la misma probabilidad.`,
        `Cada ficha sobre el animal ganador paga ${num(z.payout, 2)} veces su valor, incluida la apuesta. Las fichas sobre otros animales se pierden.`,
        'Puede repartir fichas entre varios animales en el mismo giro. Cada apuesta se liquida por separado.',
      ])) + section('Animales del tablero', table(['N.º', 'Animal', 'N.º', 'Animal'], rows, 'animals')),
    ],
  };
}

function recordedRaceBody(def, info) {
  const specs = [
    ['Tipo de juego', 'Carreras grabadas con rondas compartidas'],
    ['Participantes', '8 caballos'],
    ['Cierre de ronda', 'Cada 100 segundos'],
    ['Modalidades', 'Ganador y Exacta'],
    ['Valor por ficha', `${credits(info.bets[0])} a ${credits(info.bets.at(-1))}`],
    ['Retorno teórico', `${pct(info.rtp)} a ${pct(info.maxRtp)} según la selección`],
    ['Versión matemática', `<code>${info.configHash.slice(0, 16)}</code>`],
  ];
  const pages = [section('Cómo se juega', list([
    'La diagonal paga cuando el caballo elegido llega primero.',
    'Para Exacta, la fila indica el primer caballo y la columna, el segundo. Ambos deben llegar en ese orden.',
    `El servidor selecciona el resultado entre ${def.recordedRace.races.length} carreras grabadas, con la misma probabilidad para cada carrera.`,
    'La cuota indicada incluye la ficha ganadora. Un bono puede duplicar o triplicar ese pago.',
    'La foto de llegada se muestra cuando se publica el resultado.',
  ]))];
  return { specs, pages };
}

function raceBody(def, info) {
  if (def.recordedRace) return recordedRaceBody(def, info);
  const m = def.model;
  const specs = [
    ['Tipo de juego', ENGINE_LABEL.race],
    ['Participantes', `${m.horses.length} caballos por carrera`],
    ['Distancias', m.distances.map((d) => `${num(d)} m`).join(' · ')],
    ['Estado de la pista', m.surfaces.join(' · ')],
    ['Modalidades', 'Ganador, Place y Show'],
    ['Apuesta por boleto', `${credits(info.bets[0])} a ${credits(info.bets.at(-1))}`],
    ['Retorno teórico', `${pct(m.returnBps / 100)} o menos en cada elección (modelo exacto)`],
    ['Premio máximo', `${num(def.maxWin)} veces la apuesta`],
    ['Versión matemática', `<code>${info.configHash.slice(0, 16)}</code>`],
  ];
  const horses = m.horses.map((h) => [String(h.id), `<strong>${h.name}</strong>`, h.speed, h.stamina, h.start, h.jockey, m.surfaces[h.ground], `${num(h.distance)} m`]);
  const w = m.weights;
  return {
    specs,
    pages: [
      section('Cómo se juega', list([
        'Cada boleto genera su propia carrera. El programa sortea la distancia, el estado de la pista y la forma del día de cada caballo.',
        `<strong>Ganador</strong> acierta si el caballo llega primero. <strong>Place</strong>, si llega entre los ${words(RACING_PLACES.place)} primeros. <strong>Show</strong>, si llega entre los ${words(RACING_PLACES.show)} primeros.`,
        'La cuota queda fijada en el programa al confirmar. Un boleto ganador cobra el importe por la cuota, incluida la apuesta.',
        'El servidor sortea el orden de llegada según las probabilidades publicadas. La animación reproduce ese orden y no lo decide.',
      ])) + section('Caballos del programa', `${table(['N.º', 'Caballo', 'Velocidad', 'Resistencia', 'Salida', 'Jinete', 'Pista preferida', 'Distancia preferida'], horses, 'horses')}<p class="small">La forma del día varía entre 65 y 95 en cada programa.</p>`),
      section('Cálculo de probabilidades y cuotas', list([
        `Adaptación = 100 − ${w.surfacePenalty} por cada paso de diferencia con la pista preferida − ${w.distancePenalty} por cada 400 m de diferencia con la distancia preferida.`,
        `Valoración en 1.200 y 1.600 m: velocidad ${w.speedShort} %, resistencia ${w.staminaShort} %, salida ${w.start} %, jinete ${w.jockey} % y forma ${w.form} %, más la adaptación − 100.`,
        `Valoración en 2.000 m: velocidad ${w.speedLong} %, resistencia ${w.staminaLong} %, salida ${w.start} %, jinete ${w.jockey} % y forma ${w.form} %, más la adaptación − 100.`,
        `Peso = máx(1, valoración − ${w.baseline})². La probabilidad de ganar es el peso del caballo entre la suma de pesos.`,
        'Place y Show suman las probabilidades de cada orden de llegada posible según los pesos restantes.',
        `Cuota = redondeo hacia abajo de ${num(m.returnBps / 10000, 2)} ÷ probabilidad, con dos decimales.`,
      ])),
    ],
  };
}

// ─────────────────────────────── Documento ───────────────────────────────

const CSS = `
@page { size: A4; margin: 30mm 17mm 20mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font: 9.6pt/1.45 "Segoe UI", Arial, sans-serif; color: #1a1918; }
h1 { font-size: 27pt; line-height: 1.05; margin: 2mm 0 2mm; color: #090909; letter-spacing: -.01em; }
h2 { font-size: 13pt; color: #111111; margin: 6mm 0 2.5mm; padding-bottom: 1.2mm; border-bottom: .8pt solid #d9aa4b; break-after: avoid; }
h3 { font-size: 10pt; margin: 0 0 1mm; color: #090909; break-after: avoid; }
p { margin: 0 0 2mm; }
ul, ol { margin: 0 0 2mm; padding-left: 4.5mm; }
li { margin: 0 0 1.1mm; }
code { font: 8.6pt Consolas, monospace; }
.kicker { font-size: 8pt; font-weight: 700; color: #656159; letter-spacing: .08em; }
.tag { display: inline-block; font-size: 8.5pt; font-weight: 700; padding: .8mm 2.6mm; border-radius: 10mm; background: #fbf2db; color: #656159; margin-bottom: 2.5mm; }
.lead { font-size: 11pt; color: #444341; margin-bottom: 4mm; }
.shot { width: 146mm; margin: 0 auto; aspect-ratio: 16/10; object-fit: cover; border-radius: 2.5mm; display: block; border: .6pt solid #cda861; }
.shot-caption { font-size: 7.8pt; color: #655d4e; margin: 1.2mm 0 0; text-align: center; }
.specs th, .specs td { padding: 1.1mm 2mm; }
table { width: 100%; border-collapse: collapse; margin: 0 0 2mm; break-inside: auto; }
tr { break-inside: avoid; }
th, td { text-align: left; vertical-align: middle; padding: 1.4mm 2mm; border-bottom: .5pt solid #e9dcbd; }
thead th { font-size: 8pt; text-transform: uppercase; letter-spacing: .04em; color: #656159; background: #fbf2db; border-bottom: .8pt solid #d9aa4b; }
.specs th { width: 34%; font-weight: 600; color: #444341; background: #fffbf1; }
.pay td:nth-child(n+3), .pay th:nth-child(n+3) { text-align: right; font-variant-numeric: tabular-nums; }
.pay td:first-child { width: 14mm; }
.dist td:last-child, .dist th:last-child { text-align: right; }
.dist { width: 70%; }
.dist td, .dist th { padding: .9mm 2mm; }
.small { font-size: 8pt; color: #655d4e; }
.sym { width: 11mm; height: 11mm; display: inline-block; object-fit: contain; vertical-align: middle; }
.glyph { font: 22pt/11mm "Segoe UI Emoji", "Apple Color Emoji", sans-serif; text-align: center; }
.blank { border: .8pt dashed #c2c0bb; border-radius: 1.5mm; }
.cards { display: grid; gap: 2.5mm; }
.card { display: grid; grid-template-columns: 15mm 1fr; gap: 3mm; align-items: start; padding: 2.5mm 3mm; border: .6pt solid #e9dcbd; border-radius: 2mm; break-inside: avoid; }
.card .sym { width: 14mm; height: 14mm; }
.card:not(:has(.sym)) { grid-template-columns: 1fr; }
.card ul { margin: 0; }
.lines { display: flex; flex-wrap: wrap; gap: 3mm 4mm; }
.lines figure { margin: 0; text-align: center; }
.lines rect { fill: #fbf2db; stroke: #e7d2a3; stroke-width: .5; }
.lines rect.on { fill: #d9aa4b; }
.lines polyline { fill: none; stroke: #656159; stroke-width: 1.4; stroke-linejoin: round; }
.lines figcaption { font-size: 7.4pt; color: #655d4e; }
.rules li { margin-bottom: 1.6mm; }
.note { margin-top: 5mm; padding: 3mm 4mm; border-radius: 2mm; background: #fbf2db; font-weight: 700; font-size: 9pt; color: #090909; break-inside: avoid; }
.page-break { break-before: page; }
.keep { break-inside: avoid; }
.animals td:nth-child(odd) { width: 10mm; color: #656159; font-weight: 700; }
.horses td:nth-child(n+3) { text-align: center; }
`;

function headerTemplate() {
  const logo = dataUri(join(BRAND, 'fortunabet-logo.png'));
  const institute = dataUri(join(BRAND, 'instituto-loteria-merida.jpg'));
  return `<style>#header{padding:0!important;margin:0!important}</style><div style="width:100%;margin:0;-webkit-print-color-adjust:exact;font-family:'Segoe UI',Arial,sans-serif">
  <div style="background:#090909;height:21mm;display:flex;align-items:center;justify-content:space-between;padding:0 17mm;border-bottom:1.4mm solid #d9aa4b">
    <div style="display:flex;align-items:center;gap:4mm">
      <img src="${logo}" style="height:13mm;width:auto">
      <div style="font-size:6.5pt;font-weight:700;color:#d9aa4b;letter-spacing:.12em;border-left:.4mm solid #d9aa4b;padding-left:3mm">OPERADORA VLT<br>MANUAL DE JUEGO</div>
    </div>
    <img src="${institute}" style="width:12mm;height:12mm;border-radius:1mm">
  </div></div>`;
}

const footerTemplate = (name, code) => `<div style="width:100%;margin:0 17mm;padding-top:2mm;border-top:.5pt solid #d9aa4b;font:7pt 'Segoe UI',Arial,sans-serif;color:#656159;display:flex;justify-content:space-between">
  <span>Fortuna.Bet / ${esc(code)} / ${esc(name)} / Versión ${VERSION}</span><span><span class="pageNumber"></span> de <span class="totalPages"></span></span></div>`;

function documentHtml(def, info, code, capture) {
  const slot = ['lines', 'ways', 'anywhere'].includes(def.engine);
  const par = slot && info.rtpSource === 'par' ? readPar(def.id) : null;
  let specs, pages;
  if (slot) {
    const r = def.engine === 'lines' ? linesRules(def, info) : def.engine === 'ways' ? waysRules(def, info) : anywhereRules(def, info);
    specs = slotSpecs(def, info, par);
    pages = [
      (r.special.length ? section('Símbolos especiales', cards(def, info, r.special)) : '')
        + section('Características del juego', cards(def, info, r.features))
        + section('Formación de ganancias', list(r.formation)),
      section('Tabla de pagos', paytable(def, info)) + (def.engine === 'lines' && info.chance?.kind !== 'poker' ? section('Líneas de pago', linesDiagram(def)) : ''),
    ];
    if (par) pages[1] += parSection(par);
  } else {
    ({ specs, pages } = def.zoo ? zooBody(def, info) : def.engine === 'race' ? raceBody(def, info) : rouletteBody(def, info));
  }
  const shot = capture
    ? `<img class="shot" src="${fileUrl(capture)}" alt=""><p class="shot-caption">Pantalla principal del juego en la terminal de demostración.</p>`
    : '';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Manual de ${esc(def.name)} | Fortuna.Bet</title><style>${CSS}</style></head><body>
  <div class="kicker">${code} / MANUAL Y REGLAMENTO DEL JUEGO</div>
  <h1>${esc(def.name)}</h1>
  <span class="tag">${esc(def.tag)}</span>
  <p class="lead">${esc(def.blurb)}</p>
  ${shot}
  ${section('Ficha técnica', specsTable(specs))}
  ${(slot ? pages : [pages.join('')]).map((p) => `<div class="page-break">${p}</div>`).join('')}
  <div class="page-break">${controlsSection(def)}${rulesSection(def, info)}
  <p class="note">Aplicación DEMO. Los créditos, jugadas y premios son ficticios y no tienen valor real. Las terminales VLT de Fortuna.Bet se presentan como una propuesta en evaluación.</p></div>
  </body></html>`;
}

// ─────────────────────────────── Navegador (CDP) ───────────────────────────────

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
  ].filter(Boolean);
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error('No se encontró Chrome ni Edge. Indique la ruta en CHROME_PATH.');
  return found;
}

async function launchBrowser() {
  const profile = mkdtempSync(join(tmpdir(), 'fortunabet-manuales-'));
  const proc = spawn(findBrowser(), [
    '--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
    '--remote-debugging-port=0', '--allow-file-access-from-files', `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: 'ignore' });
  let endpoint;
  for (let i = 0; i < 150 && !endpoint; i++) {
    try {
      const [port, path] = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').trim().split('\n');
      endpoint = `ws://127.0.0.1:${port}${path}`;
    } catch { await delay(100); }
  }
  if (!endpoint) throw new Error('El navegador no abrió el puerto de depuración.');
  const ws = new WebSocket(endpoint);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let seq = 0;
  const pending = new Map();
  const waiters = new Set();
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    } else for (const w of waiters) w(msg);
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const waitFor = (method, sessionId, ms = 30000) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { waiters.delete(fn); reject(new Error(`Tiempo agotado esperando ${method}`)); }, ms);
    const fn = (msg) => { if (msg.method === method && msg.sessionId === sessionId) { clearTimeout(timer); waiters.delete(fn); resolve(msg.params); } };
    waiters.add(fn);
  });

  async function page(width = 1280, height = 800) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (method, params) => send(method, params, sessionId);
    await s('Page.enable');
    await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    const evaluate = async (expression) => (await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
    return {
      async goto(url) { const loaded = waitFor('Page.loadEventFired', sessionId); await s('Page.navigate', { url }); await loaded; },
      evaluate,
      screenshot: async () => Buffer.from((await s('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).data, 'base64'),
      pdf: async (opts) => Buffer.from((await s('Page.printToPDF', opts)).data, 'base64'),
      close: () => send('Target.closeTarget', { targetId }),
    };
  }
  return {
    page,
    async close() {
      ws.close();
      proc.kill();
      await delay(300);
      try { rmSync(profile, { recursive: true, force: true }); } catch {}
    },
  };
}

function apiBase() {
  if (typeof args.api === 'string') return args.api.replace(/\/$/, '');
  let port = 3000;
  try { port = Number(/^PORT=(\d+)/m.exec(readFileSync(join(ROOT, 'apps/api/.env'), 'utf8'))?.[1] ?? 3000); } catch {}
  return `http://localhost:${port}`;
}

async function capture(browser, id, { gameScreen, helpScreen }) {
  const p = await browser.page();
  const url = `${apiBase()}/api/v1/vlt/play/${id}`;
  async function waitFor(expression, label) {
    for (let i = 0; i < 100; i++) {
      if (await p.evaluate(expression)) return;
      await delay(180);
    }
    const status = await p.evaluate('document.querySelector("#loading, #message")?.textContent');
    throw new Error(`No se pudo capturar ${label} de ${id}: ${status ?? 'sin estado'}`);
  }
  try {
    await p.goto(`${apiBase()}/api/v1/vlt/me`);
    const active = await p.evaluate(`fetch('/api/v1/vlt/auth/demo', {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'
    }).then(r => r.ok)`);
    if (!active) throw new Error('No se pudo abrir el saldo de la sesión de capturas.');
    await p.goto(url);
    const updated = await p.evaluate('Boolean(document.querySelector("#arcade[data-game], #cabinet, #wheelMount"))');
    if (updated) {
      await waitFor('Boolean(document.querySelector("#arcade[data-view=game], #cabinet[data-phase=open], #wheelMount canvas"))', 'el gabinete');
    } else {
      await delay(1400);
    }
    await p.evaluate('document.fonts.ready.then(() => true)');
    if (gameScreen) writeFileSync(join(CAPTURES, `${id}.jpg`), await p.screenshot());
    if (helpScreen) {
      if (updated) {
        await p.goto(`${url}?vista=ayuda`);
        await waitFor('Boolean(document.querySelector("#arcade[data-view=pay], #cabinet[data-page=help], #rules[open]"))', 'la ayuda');
      } else {
        await waitFor(`(() => {
          if (!document.querySelector('.help-center[open]')) document.querySelector('#menuBtn, #rulesBtn')?.click();
          return !!document.querySelector('.help-center[open] .hc-content');
        })()`, 'la ayuda');
      }
      await p.evaluate('Promise.all([...document.querySelectorAll(".help-center img")].map((img) => img.decode().catch(() => {}))).then(() => true)');
      writeFileSync(join(CAPTURES, `${id}-ayuda.jpg`), await p.screenshot());
    }
  } finally { await p.close(); }
}

/**
 * Chrome incrusta las imágenes a su resolución original. Antes de imprimir se recortan los atlas y
 * se reducen símbolos (JPEG de 160 px sobre fondo blanco) y capturas (JPEG de 1200 px) para que cada PDF pese poco.
 */
const SHRINK = `(async () => {
  await document.fonts.ready;
  for (const img of document.images) {
    await img.decode().catch(() => {});
    if (!img.naturalWidth) continue;
    const shot = img.classList.contains('shot');
    const cols = Number(img.dataset.cols || 0), cell = Number(img.dataset.cell || 0);
    const sw = cols ? img.naturalWidth / cols : img.naturalWidth, sh = cols ? img.naturalHeight / 3 : img.naturalHeight;
    const sx = cols ? (cell % cols) * sw : 0, sy = cols ? Math.floor(cell / cols) * sh : 0;
    const w = Math.min(sw, shot ? 1200 : 160), h = Math.round(w * sh / sw);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    img.removeAttribute('data-cols');
    img.src = c.toDataURL('image/jpeg', shot ? 0.8 : 0.88);
    await img.decode();
  }
  return true;
})()`;

// ─────────────────────────────── Principal ───────────────────────────────

const cal = readCalibration();
const games = CATALOG.map((def, i) => ({ def, code: `FB-VLT-${String(i + 1).padStart(2, '0')}` })).filter(({ def }) => !only || only.has(def.id));
if (!games.length) throw new Error('Ningún juego coincide con --solo.');
mkdirSync(OUTPUT, { recursive: true });
mkdirSync(CAPTURES, { recursive: true });

const browser = await launchBrowser();
const work = mkdtempSync(join(tmpdir(), 'fortunabet-html-'));
try {
  if (args.capturas || args['capturas-ayuda']) {
    const api = apiBase();
    const ok = await fetch(`${api}/api/v1/vlt/games`).then((r) => r.ok).catch(() => false);
    if (!ok) throw new Error(`La API no responde en ${api}. Enciéndala con npm run dev o indique --api=URL.`);
    for (const { def } of games) {
      await capture(browser, def.id, { gameScreen: Boolean(args.capturas), helpScreen: true });
      console.log(`captura  ${def.id}`);
    }
  }
  if (!args['capturas-ayuda'] || args.capturas) {
    const page = await browser.page(794, 1123);
    for (const { def, code } of games) {
      const game = buildGame(def, cal[def.id]?.scale ?? 1);
      const info = publicInfo(game, SETTINGS);
      const shot = join(CAPTURES, `${def.id}.jpg`);
      const html = join(work, `${def.id}.html`);
      writeFileSync(html, documentHtml(def, info, code, existsSync(shot) ? shot : null));
      await page.goto(fileUrl(html));
      await page.evaluate(SHRINK);
      const pdf = await page.pdf({
        printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
        headerTemplate: headerTemplate(), footerTemplate: footerTemplate(def.name, code),
        generateDocumentOutline: true, generateTaggedPDF: true,
      });
      writeFileSync(join(OUTPUT, `${def.id}.pdf`), pdf);
      console.log(`manual   ${code}  ${def.id}.pdf  (${num(pdf.length / 1024, 0)} KB)`);
    }
    await page.close();
  }
} finally {
  await browser.close();
  rmSync(work, { recursive: true, force: true });
}
console.log(args['capturas-ayuda'] && !args.capturas
  ? `Listo: ${games.length} capturas de ayuda en ${CAPTURES}`
  : `Listo: ${games.length} manuales en ${OUTPUT}`);
