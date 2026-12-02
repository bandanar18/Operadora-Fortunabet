import { api, el, money } from './api.js';

/**
 * Centro de ayuda de pantalla completa, común a todas las maquinitas.
 * Una barra superior de íconos cambia entre secciones (apuesta, juego automático,
 * tabla de pagos, reglas, historial…). Cada sección se vuelve a dibujar al abrirla,
 * así los importes siempre corresponden a la apuesta vigente.
 */

const svg = (d) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = d;
  return s;
};

export const HELP_ICONS = {
  bet: '<path d="M3 6h9M3 10h9M3 14h9M3 18h13"/><circle cx="18" cy="8" r="3"/><path d="M18 3v2M18 11v2M13 8h2M21 8h2"/>',
  auto: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/><path d="m10 8.5 5.5 3.5-5.5 3.5z"/>',
  pay: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  rules: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 1 1 3.6 2.4c-.8.4-1.1.9-1.1 1.8v.3M12 17.3v.2"/>',
  hist: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
};

export function createHelpCenter({ title, tabs, accent, onOpen }) {
  const body = el('div', { class: 'hc-body', role: 'tabpanel', tabindex: '-1', autofocus: true });
  const buttons = tabs.map((t) => {
    const b = el('button', { type: 'button', class: 'hc-tab', role: 'tab', 'aria-selected': 'false', title: t.label, onclick: () => show(t.id) },
      svg(HELP_ICONS[t.icon || t.id] || HELP_ICONS.rules), el('span', {}, t.label));
    b.dataset.tab = t.id;
    return b;
  });
  const dlg = el('dialog', { class: 'help-center', 'aria-label': `Ayuda de ${title}` },
    el('div', { class: 'hc-bar' },
      el('nav', { class: 'hc-tabs', role: 'tablist', 'aria-label': 'Secciones de ayuda' }, buttons),
      el('button', { type: 'button', class: 'hc-close', 'aria-label': 'Cerrar ayuda', onclick: () => dlg.close() }, svg('<path d="M6 6l12 12M18 6 6 18"/>'))),
    body);
  if (accent) dlg.style.setProperty('--hc-accent', accent);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.body.append(dlg);
  let current = tabs[0].id;

  function show(id) {
    const tab = tabs.find((t) => t.id === id) || tabs[0];
    current = tab.id;
    for (const b of buttons) b.setAttribute('aria-selected', String(b.dataset.tab === tab.id));
    body.replaceChildren(el('h2', { class: 'hc-title' }, tab.heading || tab.label));
    const inner = el('div', { class: 'hc-content' });
    body.append(inner);
    tab.render(inner, api);
    body.scrollTop = 0;
  }

  const api = {
    open(id = current) { onOpen?.(); if (!dlg.open) dlg.showModal(); show(id); },
    close() { if (dlg.open) dlg.close(); },
    refresh() { if (dlg.open) { const y = body.scrollTop; show(current); body.scrollTop = y; } },
    get isOpen() { return dlg.open; },
    dialog: dlg,
  };
  return api;
}

// ───────────────────────────── Piezas de contenido ─────────────────────────────

/** Importe en créditos; los premios menores de 0,10 muestran hasta 4 decimales para no verse como 0,00. */
const fine = new Intl.NumberFormat('es', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
/** Número en formato es con separador de miles siempre (2.500, no 2500). */
export const fmt = (n, d = 0) => new Intl.NumberFormat('es', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }).format(n);
export const amount = (n) => (n > 0 && n < 0.1 ? fine.format(n) : fmt(n, 2));
export const credits = (n) => [el('b', {}, amount(n)), el('small', {}, n === 1 ? ' crédito' : ' créditos')];

/** Tarjeta de símbolo: arte + filas "5 · 100,00 créditos" + nota. */
export function payCard({ art, name, rows = [], note, tag, wide = false, cls = '' }) {
  return el('article', { class: `hc-card ${wide ? 'wide' : ''} ${cls}` },
    art ? el('div', { class: 'hc-art' }, art) : null,
    el('div', { class: 'hc-card-copy' },
      tag ? el('span', { class: 'hc-tag' }, tag) : null,
      name ? el('h3', {}, name) : null,
      rows.length ? el('dl', { class: 'hc-pays' }, rows.flatMap(([label, amount]) => [el('dt', {}, label), el('dd', {}, typeof amount === 'number' ? credits(amount) : amount)])) : null,
      note ? (Array.isArray(note) ? el('ul', {}, note.map((n) => el('li', {}, n))) : el('p', {}, note)) : null));
}

export const section = (heading, ...children) => el('section', { class: 'hc-section' }, el('h3', { class: 'hc-heading' }, heading), ...children);
export const grid = (...cards) => el('div', { class: 'hc-grid' }, ...cards);
export const bullets = (items) => el('ul', { class: 'hc-list' }, items.filter(Boolean).map((t) => el('li', {}, t)));

/** Diagramas de líneas de pago numeradas. */
export function linesGrid(lines, cols, rows) {
  const NS = 'http://www.w3.org/2000/svg';
  return el('div', { class: 'hc-lines' }, lines.map((line, i) => {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', `0 0 ${cols * 12} ${rows * 9}`);
    s.setAttribute('aria-hidden', 'true');
    let html = '';
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) html += `<rect x="${c * 12 + .6}" y="${r * 9 + .6}" width="10.8" height="7.8" rx="1.4" class="${line[c] === r ? 'on' : ''}"/>`;
    html += `<polyline points="${line.map((r, c) => `${c * 12 + 6},${r * 9 + 4.5}`).join(' ')}"/>`;
    s.innerHTML = html;
    return el('figure', {}, s, el('figcaption', {}, `Línea ${i + 1}`));
  }));
}

/** Enlace al manual en PDF del juego (generado por scripts/generate-game-manuals.mjs). */
export function manualLink(gameId, name) {
  return el('a', { class: 'hc-manual', href: `/manuales/juegos/${gameId}.pdf`, target: '_blank', rel: 'noopener' },
    svg('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>'), `Manual y reglamento completo de ${name} (PDF)`);
}

/** Reglamento común, igual al del manual en PDF. */
export function commonRules(maxWin, configHash) {
  return bullets([
    'Cada jugada se resuelve en el servidor con un generador de números aleatorios antes de mostrar la animación. La animación, Turbo, Retener y el juego automático no cambian el resultado.',
    'La apuesta se descuenta al iniciar la jugada. Los premios, incluidos los de funciones y bonus, se acreditan al cerrar la ronda.',
    maxWin ? `El premio máximo de una ronda es ${fmt(maxWin)} veces la apuesta total. Al alcanzarlo, la ronda termina y se paga ese tope.` : null,
    'El saldo se registra en unidades de 1/10.000 de crédito. Los pagos se redondean hacia abajo y la pantalla muestra dos decimales.',
    'Un mal funcionamiento de la terminal o del sistema anula las jugadas y los pagos afectados. Una ronda ya registrada se conserva en el historial aunque se interrumpa la conexión.',
    'En Historial, Verificar reproduce cualquier ronda propia a partir de su semilla y compara el resultado con el registro.',
    configHash ? `Versión matemática: ${configHash.slice(0, 16)}.` : null,
    'Solo para mayores de edad. Créditos de demostración sin valor real.',
  ]);
}

/** Historial de rondas del jugador en este juego, con verificación desde la semilla. */
export async function roundHistory(body, gameId) {
  const detail = el('div', {});
  body.append(detail, el('p', {}, 'Cargando…'));
  try {
    const rows = await api(`/api/history?game=${encodeURIComponent(gameId)}`);
    body.lastChild.remove();
    if (!rows.length) { body.append(el('p', {}, 'Aún no hay jugadas en este juego.')); return; }
    body.append(el('table', { class: 'hc-table' },
      el('thead', {}, el('tr', {}, el('th', {}, 'Hora'), el('th', {}, 'Ronda'), el('th', {}, 'Apuesta'), el('th', {}, 'Pago'), el('th', {}, ''))),
      el('tbody', {}, rows.map((r) => el('tr', {},
        el('td', {}, new Date(r.ts).toLocaleString('es', { dateStyle: 'short', timeStyle: 'medium' })),
        el('td', {}, r.roundId),
        el('td', {}, money(r.bet)),
        el('td', { class: r.win > 0 ? 'w' : '' }, money(r.win)),
        el('td', {}, el('button', { type: 'button', onclick: () => verifyRound(r.roundId, detail) }, 'Verificar')))))));
  } catch (e) { body.lastChild.textContent = e.message; }
}

async function verifyRound(id, box) {
  box.replaceChildren(el('p', { class: 'hc-note' }, 'Reproduciendo la ronda desde su semilla…'));
  try {
    const v = await api(`/api/rounds/${id}/verify`);
    box.replaceChildren(el('div', { class: 'hc-note' },
      el('strong', {}, v.ok ? '✓ ' : '✗ ', v.reason), el('br'),
      `Ronda ${v.round.roundId} · apuesta ${money(v.round.bet)} · pago ${money(v.round.win)}`,
      el('div', { class: 'mono' }, `Semilla: ${v.round.seed}`),
      el('div', { class: 'mono' }, `Hash del resultado: ${v.resultHash}`)));
    box.scrollIntoView({ block: 'nearest' });
  } catch (e) { box.replaceChildren(el('p', { class: 'hc-note' }, e.message)); }
}
