import { api, el } from './api.js';
import { Sound } from './sound.js';
import { soundButton } from './skin-common.js';
import { createWheel } from './roulette-wheel.js';
import { bullets, commonRules, createHelpCenter, credits, fmt, grid, manualLink, payCard, section } from './help-center.js';

const $ = (selector) => document.querySelector(selector);
const UNIT = 10000;
const units = (amount) => Math.round(amount * UNIT);
const totalOf = (bets) => [...bets.values()].reduce((sum, value) => sum + value, 0);
const formatter = new Intl.NumberFormat('es', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const money = (value) => formatter.format(value / UNIT);
const chipFormatter = new Intl.NumberFormat('es', { maximumFractionDigits: 4 });
const rtp = (value) => new Intl.NumberFormat('es', { maximumFractionDigits: 4 }).format(value) + ' %';
const COLORS = { red: 'rojo', black: 'negro', green: 'verde' };
const INSIDE = { split: 'Caballo', street: 'Transversal', trio: 'Trío con cero', corner: 'Cuadro', six: 'Seisena' };
const INSIDE_PAGE_SIZE = 24;
const gameId = location.pathname.split('/').filter(Boolean).at(-1);
const dlg = $('#dialog');
let info, rules, wheel, user, storageKey;
let selectedChip = 0;
let stakes = new Map();
let previous = new Map();
let undoStack = [];
let history = [];
let lastResult = null;
let pending = null;
let busy = false;
let mode = 'table';
let insidePage = 0;

function setMessage(message = '') { $('#message').textContent = message; }

function validateTotal(bets) {
  const total = totalOf(bets);
  if (total > units(user.balance)) return 'Saldo insuficiente.';
  return '';
}

function edit(next) {
  if (busy || pending) return;
  const error = validateTotal(next);
  if (error) { setMessage(error); return; }
  undoStack.push(stakes);
  stakes = next;
  setMessage();
  Sound.init();
  Sound.pluck(587.33, 0, .018);
  sync();
}

function addStakes(positions, chip = selectedChip) {
  const next = new Map(stakes);
  for (const [id, count] of Object.entries(positions)) {
    next.set(id, (next.get(id) || 0) + chip * count);
  }
  edit(next);
}

function bindChipDrag() {
  const board = $('.board-surface');
  const panel = $('#board');
  let drag;
  let suppressClick = false;

  function destination(event) {
    const target = document.elementFromPoint(event.clientX, event.clientY);
    return { bet: target?.closest('.bet:not(:disabled)'), outside: !board.contains(target) };
  }

  function finish(event, dropped) {
    if (drag?.pointer !== event.pointerId) return;
    const { source, id, value, ghost, highlighted } = drag;
    drag = null;
    if (source.hasPointerCapture(event.pointerId)) source.releasePointerCapture(event.pointerId);
    if (!ghost) return;
    suppressClick = true;
    ghost.remove();
    highlighted?.classList.remove('drop-target');
    if (!dropped || busy || pending) return;

    const { bet, outside } = destination(event);
    const target = bet?.dataset.bet;
    if (!id) {
      if (target) addStakes({ [target]: 1 }, value);
      return;
    }
    if (id === target || (!target && !outside)) return;
    const next = new Map(stakes);
    next.delete(id);
    if (target) next.set(target, (next.get(target) || 0) + value);
    edit(next);
  }

  panel.addEventListener('pointerdown', (event) => {
    suppressClick = false;
    if (drag || busy || pending || !event.isPrimary || event.button !== 0) return;
    const source = event.target.closest('#chips button, .bet.has-stake');
    if (!source || source.disabled) return;
    const id = source.dataset.bet;
    const value = id ? stakes.get(id) : Number(source.dataset.units);
    drag = { source, id, value, pointer: event.pointerId, x: event.clientX, y: event.clientY };
    source.setPointerCapture(event.pointerId);
  });
  panel.addEventListener('pointermove', (event) => {
    if (drag?.pointer !== event.pointerId) return;
    if (!drag.ghost) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
      drag.ghost = el('span', { class: 'stake-chip dragged-chip', 'data-units': drag.value, 'aria-hidden': 'true' },
        chipFormatter.format(drag.value / UNIT));
      document.body.append(drag.ghost);
    }
    drag.ghost.style.left = `${event.clientX}px`;
    drag.ghost.style.top = `${event.clientY}px`;
    const { bet } = destination(event);
    if (bet !== drag.highlighted) {
      drag.highlighted?.classList.remove('drop-target');
      bet?.classList.add('drop-target');
      drag.highlighted = bet;
    }
  });
  panel.addEventListener('pointerup', (event) => finish(event, true));
  panel.addEventListener('pointercancel', (event) => finish(event, false));
  panel.addEventListener('lostpointercapture', (event) => finish(event, false));
  panel.addEventListener('click', (event) => {
    if (!suppressClick || !event.detail) return;
    suppressClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  panel.addEventListener('keydown', (event) => {
    if (event.key !== 'Delete' || busy || pending) return;
    const id = event.target.closest('.bet.has-stake')?.dataset.bet;
    if (!id) return;
    const next = new Map(stakes);
    next.delete(id);
    edit(next);
  });
}

function sync() {
  const locked = busy || Boolean(pending);
  for (const b of document.querySelectorAll('.bet')) {
    const { bet: id } = b.dataset;
    const value = stakes.get(id);
    const def = rules.bets[id];
    const boost = def.kind === 'straight' && lastResult?.boosts.find((x) => x.number === def.numbers[0]);
    b.disabled = locked;
    b.classList.toggle('has-stake', Boolean(value));
    b.classList.toggle('is-winner', Boolean(lastResult && def.numbers.includes(lastResult.number) && (value || def.kind === 'straight')));
    if (boost) b.dataset.mult = `×${boost.mult}`;
    else delete b.dataset.mult;
    b.lastElementChild.hidden = !value;
    b.lastElementChild.textContent = value ? chipFormatter.format(value / UNIT) : '';
    b.lastElementChild.dataset.units = value || '';
    const label = def.kind === 'straight' ? `${def.label}, ${COLORS[rules.colors[def.numbers[0]]]}` : def.label;
    b.setAttribute('aria-label', `${label}${value ? `, apostado ${money(value)}` : ''}${boost ? `, multiplicador ${boost.mult}` : ''}`);
  }
  document.querySelectorAll('#chips button').forEach((b) => {
    b.disabled = locked;
    b.setAttribute('aria-pressed', String(Number(b.dataset.units) === selectedChip));
  });
  document.querySelectorAll('#calls button').forEach((b) => { b.disabled = locked; });
  const total = totalOf(stakes);
  $('#total').textContent = money(total);
  $('#balance').textContent = money(units(user.balance));
  $('#undo').disabled = locked || !undoStack.length;
  $('#double').disabled = locked || !stakes.size || total * 2 > units(user.balance);
  $('#repeat').disabled = locked || !previous.size;
  $('#clear').disabled = locked || !stakes.size;
  $('#spin').disabled = busy || (!pending && (!total || total < units(info.minBet) || Boolean(validateTotal(stakes))));
  $('#spin span').textContent = busy ? 'Girando…' : pending ? 'Recuperar giro' : 'Girar';
  $('#spin').classList.toggle('is-spinning', busy);
}

function betButton(id, text, style = {}) {
  const b = rules.bets[id];
  const color = b.kind === 'straight' ? rules.colors[b.numbers[0]] : id === 'red' || id === 'black' ? id : '';
  const label = id === 'red' || id === 'black' ? el('span', { class: 'diamond', 'aria-hidden': 'true' }) : el('span', {}, text);
  return el('button', {
    class: `bet ${b.kind} ${color} ${id === 'straight:0' ? 'zero' : ''}`,
    type: 'button', 'data-bet': id, title: `${b.label} · paga ×${b.payout}`,
    style, onclick: () => addStakes({ [id]: 1 }),
  }, label, el('span', { class: 'stake-chip', hidden: true, 'aria-hidden': 'true' }));
}

function position(col, row, smallCol, smallRow) {
  return { cssText: `--col:${col};--row:${row};--small-col:${smallCol};--small-row:${smallRow}` };
}

function buildTable() {
  const numbers = $('#numbers');
  numbers.append(betButton('straight:0', '0'));
  for (let col = 0; col < 12; col++) {
    for (let row = 0; row < 3; row++) {
      const n = col * 3 + 3 - row;
      numbers.append(betButton(`straight:${n}`, String(n), position(col + 2, row + 1, col % 6 + 1, row + (col < 6 ? 2 : 5))));
    }
  }
  for (let i = 1; i <= 3; i++) {
    const column = betButton(`column:${i}`, '2:1', position(14, 4 - i, i + 3, 1));
    column.firstElementChild.replaceChildren(el('span', { class: 'wide-column' }, '2:1'), el('span', { class: 'small-column' }, `Col. ${i}`));
    numbers.append(column);
    $('#dozens').append(betButton(`dozen:${i}`, `${i}.ª docena`));
  }
  for (const id of ['low', 'even', 'red', 'black', 'odd', 'high']) $('#outsides').append(betButton(id, rules.bets[id].label));
  for (const [kind, name] of Object.entries(INSIDE)) $('#insideType').append(el('option', { value: kind }, name));
  for (const n of rules.wheel) $('#trackPockets').append(betButton(`straight:${n}`, String(n)));
  for (const call of rules.calls) {
    const count = Object.values(call.stakes).reduce((sum, n) => sum + n, 0);
    $('#calls').append(el('button', {
      type: 'button', onclick: () => addStakes(call.stakes),
      title: Object.entries(call.stakes).map(([id, qty]) => `${qty} × ${rules.bets[id].label}`).join(', '),
    }, call.label, el('small', {}, `${count} fichas`)));
  }
  for (const value of info.chips) $('#chips').append(el('button', {
    type: 'button', 'data-units': units(value), 'aria-label': `Ficha de ${value} créditos`,
    onclick: () => { selectedChip = units(value); sync(); },
  }, String(value).replace('.', ',')));
  $('#chips').style.setProperty('--chip-count', info.chips.length);
  $('#limits').textContent = `Mín. ${money(units(info.minBet))}`;
  renderInside();
}

function renderInside() {
  const kind = $('#insideType').value;
  const bets = Object.entries(rules.bets).filter(([, b]) => b.kind === kind);
  const pageCount = Math.ceil(bets.length / INSIDE_PAGE_SIZE);
  const first = insidePage * INSIDE_PAGE_SIZE;
  $('#groups').replaceChildren(...bets.slice(first, first + INSIDE_PAGE_SIZE).map(([id, b]) => betButton(id, b.numbers.join('–'))));
  $('#insidePayout').textContent = `Pago ×${bets[0][1].payout}`;
  $('#insidePages').hidden = pageCount === 1;
  $('#insidePage').textContent = `${insidePage + 1} de ${pageCount}`;
  $('#insidePrev').disabled = insidePage === 0;
  $('#insideNext').disabled = insidePage + 1 >= pageCount;
}

function changeInsidePage(page) {
  insidePage = page;
  renderInside();
  sync();
}

function switchMode(next) {
  mode = next;
  $('#classic').hidden = mode !== 'table';
  $('#inside').hidden = mode !== 'inside';
  $('#track').hidden = mode !== 'track';
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
}

function refreshRecent() {
  $('#recentNumbers').replaceChildren(...history.slice(0, 9).map(({ number }) =>
    el('span', { class: `pocket ${rules.colors[number]}`, 'aria-label': `${number}, ${COLORS[rules.colors[number]]}` }, number)));
  $('#recent').hidden = !history.length;
}

let resultFlashTimer;

function hideResultFlash() {
  clearTimeout(resultFlashTimer);
  $('#resultFlash').hidden = true;
}

function presentation(round) {
  const { result } = round;
  const pocket = $('#resultNumber');
  pocket.hidden = false;
  pocket.className = `pocket ${result.color}`;
  pocket.textContent = result.number;
  pocket.setAttribute('aria-label', `${result.number}, ${COLORS[result.color]}`);
  const net = units(round.win) - units(round.bet);
  const outcome = net > 0 ? 'win' : net < 0 ? 'loss' : 'even';
  const title = { win: '¡Ganaste!', loss: 'Perdiste', even: 'Apuesta recuperada' }[outcome];
  const amount = `${net > 0 ? '+' : net < 0 ? '−' : ''}${money(Math.abs(net))} créditos`;
  $('#resultTitle').textContent = net ? `${title} ${amount} netos` : title;
  $('#resultDetail').textContent = `${result.number} · ${COLORS[result.color]} · Pago ${money(units(round.win))}`;
  $('.result-band').dataset.outcome = outcome;
  const flash = $('#resultFlash');
  flash.dataset.outcome = outcome;
  flash.firstElementChild.textContent = title;
  flash.lastElementChild.textContent = net ? amount : `Pago ${money(units(round.win))}`;
  flash.hidden = false;
  resultFlashTimer = setTimeout(hideResultFlash, 2200);
  const boosts = $('#boosts');
  boosts.hidden = !result.boosts.length;
  boosts.replaceChildren(...result.boosts.map(({ number, mult }) =>
    el('span', { class: number === result.number ? 'landed' : '' }, `${number} · ×${mult}`)));
}

function savePending(value) {
  pending = value;
  try {
    if (pending) sessionStorage.setItem(storageKey, JSON.stringify(pending));
    else sessionStorage.removeItem(storageKey);
  } catch { /* La mesa conserva el giro en memoria si el navegador bloquea almacenamiento. */ }
}

function newRequestId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('');
}

async function spin() {
  if (busy || $('#spin').disabled) return;
  const recovering = Boolean(pending);
  if (!pending) savePending({
    gameId, requestId: newRequestId(),
    bets: [...stakes.entries()].map(([id, value]) => ({ id, amount: value / UNIT })),
  });
  busy = true;
  const request = pending;
  setMessage();
  sync();
  Sound.init();
  let round;
  try {
    round = await api('/api/spin', { method: 'POST', body: request });
  } catch (err) {
    if (err.status && err.status < 500 && err.status !== 401) savePending(null);
    setMessage(err.status === 401 ? 'La sesión venció. Entra de nuevo para recuperar el giro.' :
      pending ? 'No se pudo confirmar el giro. Usa «Recuperar giro» para consultar la misma ronda.' : err.message);
  }
  if (round) {
    previous = new Map(request.bets.map(({ id, amount }) => [id, units(amount)]));
    stakes = new Map();
    undoStack = [];
    lastResult = round.result;
    user.balance = round.balance;
    if (recovering) {
      const current = await api('/api/me').catch(() => null);
      if (current?.id === user.id) user.balance = current.balance;
    }
    savePending(null);
    hideResultFlash();
    delete $('.result-band').dataset.outcome;
    $('#resultTitle').textContent = 'La rueda está girando';
    $('#resultDetail').textContent = '';
    $('#resultNumber').hidden = true;
    $('#boosts').hidden = true;
    Sound.tone(110, .32, { type: 'triangle', vol: .032, slide: 100 });
    try { await wheel.spin(round.result); }
    finally {
      presentation(round);
      history = [{ roundId: round.roundId, ts: round.ts, number: round.result.number, bet: round.bet, win: round.win },
        ...history.filter((h) => h.roundId !== round.roundId)].slice(0, 50);
      refreshRecent();
      if (round.win > round.bet) [329.63, 440, 587.33].forEach((f, i) => Sound.pluck(f, .11 * i, .028));
    }
  }
  busy = false;
  sync();
}

function showDialog(title, ...content) {
  $('#dialogTitle').textContent = title;
  $('#dialogBody').replaceChildren(...content);
  if (!dlg.open) dlg.showModal();
}

function showStats() { showDialog('Estadísticas', ...statsContent()); }
function statsContent() {
  const count = Math.min(50, history.length);
  if (!count) return [el('p', {}, 'Todavía no tienes resultados en esta mesa.')];
  const content = el('div');
  const range = el('select', { id: 'statRange', onchange: render }, [...new Set([Math.min(10, count), Math.min(25, count), count])]
    .map((n) => el('option', { value: n, selected: n === count }, `${n} giros`)));
  function render() {
    const frequency = Array(37).fill(0);
    history.slice(0, Number(range.value)).forEach(({ number }) => { frequency[number]++; });
    const max = Math.max(...frequency);
    const order = rules.wheel.map((number) => ({ number, hits: frequency[number] })).sort((a, b) => b.hits - a.hits);
    content.replaceChildren(el('div', { class: 'frequency' }, order.map(({ number, hits }) =>
      el('div', {}, el('b', { class: `pocket ${rules.colors[number]}` }, number),
        el('meter', { min: 0, max, value: hits, 'aria-label': `Frecuencia del ${number}` }), el('small', {}, `${hits} ${hits === 1 ? 'salida' : 'salidas'}`)))));
  }
  render();
  return [el('p', {}, el('label', { for: 'statRange' }, 'Tus últimos '), range), content];
}

function showHistory() { showDialog('Historial', historyContent()); }
function historyContent() {
  return el('div', { class: 'history-list' }, history.length ? history.map((r) => el('button', {
    type: 'button', onclick: () => verify(r.roundId),
  }, el('b', { class: `pocket ${rules.colors[r.number]}` }, r.number),
  el('span', {}, new Date(r.ts).toLocaleString('es'), el('br'), `Apuesta ${money(units(r.bet))} · Pago ${money(units(r.win))}`), el('span', {}, 'Verificar ›')))
    : el('p', {}, 'Aún no hay rondas en esta mesa.'));
}

async function verify(roundId) {
  const out = el('div', {}, 'Reproduciendo ronda…');
  showDialog('Verificación', el('button', { type: 'button', onclick: showHistory }, '‹ Historial'), out);
  try {
    const { round, ok, reason, result } = await api(`/api/rounds/${roundId}/verify`);
    out.replaceChildren(
      el('p', {}, el('strong', {}, ok ? `✓ ${reason}` : reason)),
      result ? el('p', {}, `${result.number} · ${COLORS[result.color]} · Pago ${money(result.paid)}`) : null,
      result ? el('ul', {}, result.bets.map((b) => el('li', {}, `${b.label} · Fichas ${money(b.units)} · Pago ${money(b.win)}`))) : null,
      el('dl', { class: 'verify-meta' },
        el('dt', {}, 'Ronda'), el('dd', {}, round.roundId),
        el('dt', {}, 'Semilla'), el('dd', {}, round.seed),
        el('dt', {}, 'Versión de matemática'), el('dd', {}, round.cfg),
        el('dt', {}, 'Hash del resultado'), el('dd', {}, round.rh)),
    );
  } catch (err) { out.textContent = err.message; }
}

// ───────────────────────────── Centro de ayuda ─────────────────────────────
let help;
const KIND_INFO = {
  straight: ['Pleno', 'Un número, incluido el 0'], split: ['Caballo', 'Dos números contiguos'], street: ['Transversal', 'Una fila de tres números'],
  trio: ['Trío con cero', 'El 0 y dos números contiguos'], corner: ['Cuadro', 'Cuatro números'], six: ['Seisena', 'Dos filas, seis números'],
  column: ['Columna', 'Doce números de una columna'], dozen: ['Docena', '1–12, 13–24 o 25–36'], outside: ['Suertes sencillas', 'Rojo/negro, par/impar, 1–18/19–36'],
};
function setupHelp() {
  help = createHelpCenter({
    title: info.name,
    accent: getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || undefined,
    tabs: [
      { id: 'bet', label: 'Fichas', heading: 'Valor de la ficha', render: helpChips },
      { id: 'pay', label: 'Pagos', heading: 'Tabla de pagos', render: helpPay },
      { id: 'rules', label: 'Reglas', heading: 'Reglas de la mesa', render: helpRules },
      { id: 'stats', label: 'Estadísticas', render: (body) => body.append(...statsContent()) },
      { id: 'hist', label: 'Historial', render: (body) => body.append(historyContent()) },
    ],
  });
}
function helpChips(body) {
  body.append(
    el('div', { class: 'hc-summary' },
      el('div', {}, el('span', {}, 'Ficha elegida'), el('strong', {}, `${money(selectedChip)} créditos`)),
      el('div', {}, el('span', {}, 'Apostado en la mesa'), el('strong', {}, `${money(totalOf(stakes))} créditos`)),
      el('div', {}, el('span', {}, 'Apuesta mínima por giro'), el('strong', {}, `${fmt(info.minBet, 2)} créditos`)),
      el('div', {}, el('span', {}, 'Premio máximo'), el('strong', {}, `×${fmt(info.maxWin)} la ficha`))),
    section('Fichas disponibles', el('div', { class: 'hc-options', role: 'group', 'aria-label': 'Valor de la ficha' }, info.chips.map((c) => el('button', {
      type: 'button', class: 'hc-option', 'aria-pressed': String(units(c) === selectedChip), disabled: busy,
      onclick: () => { selectedChip = units(c); sync(); help.refresh(); },
    }, el('small', {}, '1 ficha ='), el('strong', {}, fmt(c, c < 1 ? 2 : 0)), el('small', {}, 'créditos'))))),
    section('Cómo se apuesta', bullets([
      'Toca una casilla del tablero para colocar una ficha del valor elegido. Cada toque añade otra ficha.',
      'Mesa muestra plenos y apuestas exteriores; Combinadas cubre varios números con una ficha; Pista coloca las apuestas anunciadas.',
      'Deshacer retira la última ficha, Doblar duplica la mesa, Repetir vuelve a colocar la jugada anterior y Limpiar vacía el tablero.',
      'Girar cobra el total apostado y lanza la bola.',
    ])));
}
function helpPay(body) {
  const chip = selectedChip / UNIT;
  const seen = new Map();
  for (const b of Object.values(rules.bets)) if (!seen.has(b.kind)) seen.set(b.kind, b);
  body.append(el('p', {}, `Pagos para una ficha de ${fmt(chip, 2)} créditos. Los pagos incluyen la ficha ganadora.`));
  if (rules.boost) {
    const top = Math.max(...rules.boost.values);
    body.append(section('Números potenciados', grid(payCard({
      wide: true, cls: 'special', tag: 'Eclipse', name: `${rules.boost.count} números potenciados en cada giro`,
      rows: rules.boost.values.map((v) => [`×${v}`, chip * v]),
      note: `Si la bola cae en un número potenciado, el pleno a ese número paga el multiplicador en lugar de ×${seen.get('straight')?.payout}. Las demás apuestas no cambian. Máximo: ${fmt(chip * top, 2)} créditos con esta ficha.`,
    }))));
  }
  body.append(section('Apuestas', grid(...[...seen.values()].map((b) => {
    const [name, cover] = KIND_INFO[b.kind] || [b.kind, ''];
    return payCard({ name, rows: [[`×${b.payout}`, chip * b.payout]], note: `${cover} · ${b.numbers.length} ${b.numbers.length === 1 ? 'número' : 'números'} · probabilidad ${fmt((b.numbers.length / 37) * 100, 2)} %` });
  }))));
  body.append(section('Apuestas anunciadas', grid(...rules.calls.map((c) => {
    const n = Object.values(c.stakes).reduce((a, v) => a + v, 0);
    return payCard({ name: c.label, rows: [['Fichas', `${n} · ${fmt(n * chip, 2)} créditos`]], note: Object.entries(c.stakes).map(([id, q]) => `${q > 1 ? `${q} × ` : ''}${rules.bets[id]?.label ?? id}`).join(' · ') });
  }))));
}
function helpRules(body) {
  body.append(
    section('Cómo se juega', bullets([
      'Coloca fichas en el tablero y pulsa Girar. La bola cae en una de las 37 casillas (0 a 36) con la misma probabilidad.',
      rules.boost ? `En cada giro se marcan ${rules.boost.count} números con multiplicadores de ${rules.boost.values.map((x) => `×${x}`).join(', ')}. Solo afectan a los plenos.` : null,
      'Los pagos incluyen la ficha ganadora. El 0 pierde en rojo, negro, par, impar, bajo y alto.',
      'Para retirar fichas de una casilla, arrástralas fuera del tablero o selecciona la casilla con el teclado y pulsa Supr.',
    ])),
    section('Datos de la mesa', bullets([
      `RTP teórico: ${rtp(info.rtp)} en todas las apuestas (cálculo exacto).`,
      'Rueda europea de un solo cero.',
    ])),
    section('Reglamento', commonRules(null, info.configHash)),
    manualLink(info.id, info.name));
}

async function init() {
  [info, user] = await Promise.all([api(`/api/games/${encodeURIComponent(gameId)}`), api('/api/me')]);
  if (!user) user = await api('/api/auth/demo', { method: 'POST', body: {} });
  if (info.engine !== 'roulette') throw new Error('Mesa no disponible');
  rules = info.roulette;
  storageKey = `roulette:${gameId}:${user.id}:pending`;
  try { pending = JSON.parse(sessionStorage.getItem(storageKey)); } catch { pending = null; }
  if (pending) stakes = new Map(pending.bets.map(({ id, amount }) => [id, units(amount)]));
  $('#title').textContent = info.name;
  document.title = `${info.name} · Fortuna.Bet VLT`;
  const varies = info.maxRtp - info.rtp > 1e-9;
  $('#rtp').textContent = `RTP ${rtp(info.rtp)}${varies ? `–${rtp(info.maxRtp)}` : ''}`;
  $('#maxWin').textContent = `Hasta ×${info.maxWin}`;
  $('#creditLabel').textContent = user.demo ? 'Créditos demo' : 'Créditos';
  const root = document.documentElement.style;
  for (const [key, property] of Object.entries({ bg1: '--deep', bg2: '--felt', accent: '--gold', ink: '--ink' })) {
    if (info.theme[key]) root.setProperty(property, info.theme[key]);
  }
  if (info.theme.art) root.setProperty('--art', `url("${info.theme.art}")`);
  wheel = createWheel($('#wheel'), rules);
  selectedChip = units(info.defaultChip);
  buildTable();
  bindChipDrag();
  if (pending) setMessage('Hay un giro pendiente de confirmar.');
  history = await api(`/api/history?game=${encodeURIComponent(gameId)}`).catch(() => []);
  if (history[0]?.stakes) previous = new Map(history[0].stakes.map(({ id, units: value }) => [id, value]));
  refreshRecent();
  sync();
  $('#menuBtn').disabled = false;
  setupHelp();
  $('#menuBtn').onclick = () => help.open('pay');
  $('#insideType').onchange = () => changeInsidePage(0);
  $('#insidePrev').onclick = () => changeInsidePage(insidePage - 1);
  $('#insideNext').onclick = () => changeInsidePage(insidePage + 1);
  document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => switchMode(b.dataset.mode); });
  $('#undo').onclick = () => { stakes = undoStack.pop(); setMessage(); sync(); };
  $('#double').onclick = () => edit(new Map([...stakes].map(([id, value]) => [id, value * 2])));
  $('#repeat').onclick = () => edit(new Map(previous));
  $('#clear').onclick = () => edit(new Map());
  $('#spin').onclick = () => spin().catch((err) => { busy = false; setMessage(err.message); sync(); });
}

try { Sound.on = localStorage.getItem('roulette-sound') !== 'off'; } catch { /* Valor de la sesión. */ }
soundButton(Sound.on);
$('#soundBtn').onclick = () => {
  Sound.on = !Sound.on;
  try { localStorage.setItem('roulette-sound', Sound.on ? 'on' : 'off'); } catch { /* Valor de la sesión. */ }
  soundButton(Sound.on);
  if (Sound.on) { Sound.init(); Sound.pluck(440); }
};
init().catch((err) => {
  $('#resultTitle').textContent = 'Mesa no disponible';
  $('#resultDetail').textContent = err.message;
});
