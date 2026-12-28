// Hotel CRM front end. Vanilla JS, no build step. All staff see the same live data.
(() => {
'use strict';

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lab = (s) => String(s ?? '').replace(/_/g, ' ');
const badge = (text, cls = '') => `<span class="badge ${esc(cls)}">${esc(text)}</span>`;
const sbadge = (s) => badge(lab(s), 'b-' + s);
const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
const PALETTE = ['#0f766e', '#b45309', '#4338ca', '#be123c', '#334155', '#047857', '#6d28d9', '#0e7490'];
const colorFor = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length]; };
const money = (n) => {
  const cur = (S.hotel && S.hotel.currency) || 'INR';
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(n || 0); }
  catch { return `${cur} ${Math.round(n || 0)}`; }
};
const fdate = (ds) => ds ? new Date(ds + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const dayNum = (ds) => new Date(ds + 'T00:00:00').getDate();
const dow = (ds) => new Date(ds + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short' });
const isWeekend = (ds) => [0, 6].includes(new Date(ds + 'T00:00:00').getDay());
const ftime = (iso) => iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '—';
const fdt = (iso) => iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
const addDays = (ds, n) => { const d = new Date(ds + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const nights = (a, b) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 86400000));
const localDay = (iso) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const mondayOf = (ds) => addDays(ds, -((new Date(ds + 'T00:00:00Z').getUTCDay() + 6) % 7));
const sum = (arr, f) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''));
const hoursOf = (a, b) => (Date.parse(b) - Date.parse(a)) / 3600000;
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; };
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
function downloadCSV(name, headers, rows) {
  const body = [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- icons (inline SVG, no emoji) ---------- */
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  calendarCheck: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  bed: '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  wallet: '<rect x="2" y="6" width="20" height="14" rx="2"/><path d="M16 13h2M2 10h20"/>',
  clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  roster: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16M15 4v16"/>',
  receipt: '<path d="M4 2v20l3-2 3 2 2-2 2 2 3-2 3 2V2l-3 2-3-2-2 2-2-2-3 2z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  pin: '<path d="M12 17v5"/><path d="M9 10.8V6h6v4.8l2.5 3.2h-11z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  star: '<path d="M12 2l3.1 6.3L22 9.3l-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/>',
  chevL: '<path d="M15 18l-6-6 6-6"/>',
  chevR: '<path d="M9 18l6-6-6-6"/>',
  minus: '<path d="M5 12h14"/>',
  home: '<path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
};
const ic = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/* ---------- state ---------- */
let S = { meta: null, enums: {}, hotel: {}, today: '' };
const R = { rooms: [], guests: [], employees: [] };
const UI = {
  focus: null,
  res: { status: 'all', q: '' }, guests: { q: '' }, rooms: { status: 'all' },
  tasks: { cat: 'all', emp: 'all' }, inv: { q: '', low: false }, emp: { q: '', dept: 'all', inactive: false },
  rp: { from: null, days: 14 }, shift: { week: null }, att: { date: null }, leave: { status: 'all' },
  pay: { month: null }, rep: { from: null, to: null }, exp: { month: null }, notices: {}, rates: {},
};

/* ---------- API ---------- */
async function api(method, url, body) {
  const opt = { method, headers: {} };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  const r = await fetch(url, opt);
  const isJson = (r.headers.get('content-type') || '').includes('json');
  const data = isJson ? await r.json() : await r.text();
  if (!r.ok) throw new Error((data && data.error) || `Request failed (${r.status})`);
  return data;
}
const GET = (u) => api('GET', u);
const POST = (u, b) => api('POST', u, b);
const PATCH = (u, b) => api('PATCH', u, b);
const DEL = (u) => api('DELETE', u);

let toastTimer;
function toast(msg, isErr = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast' + (isErr ? ' error' : '');
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3400);
}
async function run(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg); return r === undefined ? true : r; }
  catch (e) { toast(e.message, true); return null; }
}

async function loadRefs() {
  [R.rooms, R.guests, R.employees] = await Promise.all([GET('/api/rooms'), GET('/api/guests'), GET('/api/employees')]);
}
const roomById = (id) => R.rooms.find((r) => r.id === id);
const empById = (id) => R.employees.find((e) => e.id === id);
const activeEmps = () => R.employees.filter((e) => e.active).sort(byName);
const empOpts = (selected, includeNone = true) => [
  ...(includeNone ? [['', 'Unassigned']] : []),
  ...activeEmps().map((e) => [e.id, `${e.name} · ${e.department}`]),
];

/* ---------- modal & forms ---------- */
const modalRoot = () => $('#modal-root');
function openModal(title, sub, body, wide = false) {
  modalRoot().innerHTML = `<div class="overlay" data-overlay>
    <div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true">
      <div class="modal-head"><div><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}</div>
        <button class="icon-btn" data-close aria-label="Close">${ic('x')}</button></div>
      ${body}
    </div></div>`;
}
const closeModal = () => { modalRoot().innerHTML = ''; };

const F = {
  text: (n, l, v = '', o = {}) => `<label class="field${o.full ? ' full' : ''}">${l}<input name="${n}" type="${o.type || 'text'}" value="${esc(v)}"${o.req ? ' required' : ''}${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.min !== undefined ? ` min="${o.min}"` : ''}${o.step ? ` step="${o.step}"` : ''}></label>`,
  num: (n, l, v = '', o = {}) => F.text(n, l, v, { ...o, type: 'number', step: 'any', min: o.min ?? 0 }),
  date: (n, l, v = '', o = {}) => F.text(n, l, v, { ...o, type: 'date' }),
  time: (n, l, v = '', o = {}) => F.text(n, l, v, { ...o, type: 'datetime-local' }),
  sel: (n, l, opts, v = '', o = {}) => `<label class="field${o.full ? ' full' : ''}">${l}<select name="${n}">${opts.map((x) => {
    const [val, text] = Array.isArray(x) ? x : [x, lab(x)];
    return `<option value="${esc(val)}"${String(val) === String(v ?? '') ? ' selected' : ''}>${esc(text)}</option>`;
  }).join('')}</select></label>`,
  area: (n, l, v = '') => `<label class="field full">${l}<textarea name="${n}" rows="3">${esc(v)}</textarea></label>`,
  check: (n, l, v) => `<label class="check"><input type="checkbox" name="${n}"${v ? ' checked' : ''}> ${l}</label>`,
};
const optsOf = (key) => (S.enums[key] || []).map((x) => [x, lab(x)]);

function readForm(f) {
  const o = {};
  for (const el of f.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else if (el.type === 'number') o[el.name] = el.value === '' ? '' : Number(el.value);
    else o[el.name] = el.value;
  }
  return o;
}
function openForm({ title, sub, fields, submit = 'Save', wide = false, onSubmit, afterSave }) {
  openModal(title, sub, `<form id="mf" class="form-grid" autocomplete="off">${fields}
    <div class="modal-foot"><span class="err" id="ferr"></span>
      <button type="button" class="btn ghost" data-close>Cancel</button>
      <button class="btn primary" type="submit">${submit}</button></div></form>`, wide);
  $('#mf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const btn = f.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      await onSubmit(readForm(f));
      closeModal();
      if (afterSave) await afterSave();
    } catch (err) {
      $('#ferr').textContent = err.message;
      btn.disabled = false;
    }
  });
}

/* ---------- UI building blocks ---------- */
const seg = (opts, cur, scope, key) => `<div class="seg">${opts.map(([v, l]) =>
  `<button class="${v === cur ? 'on' : ''}" data-act="filter" data-scope="${scope}" data-key="${key}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
const empty = (msg, icon = 'box') => `<div class="empty">${ic(icon)}<p>${esc(msg)}</p></div>`;
const avatar = (name, color) => `<span class="avatar" style="background:${color || colorFor(name)}">${esc(initials(name))}</span>`;
const search = (id, scope, key, value, ph) =>
  `<input id="${id}" class="search-sm" data-input data-scope="${scope}" data-key="${key}" value="${esc(value)}" placeholder="${esc(ph)}">`;
function bars(items, fmt) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return `<div class="bar-chart">${items.map((i) => `<div class="bar-col${i.today ? ' today' : ''}" title="${esc(i.title || '')}">
    <div class="bar-val">${esc(fmt(i.value))}</div>
    <div class="bar" style="height:${Math.max(3, Math.round((i.value / max) * 140))}px"></div>
    <div class="bar-lab">${esc(i.label)}</div></div>`).join('')}</div>`;
}
function hbars(entries, total) {
  if (!entries.length) return empty('No data for this period', 'chart');
  return entries.map(([k, v]) => `<div class="hbar"><span>${esc(lab(k))}</span>
    <div class="track"><div class="fill" style="width:${total ? Math.round((v / total) * 100) : 0}%"></div></div>
    <span class="num-cell">${v}</span></div>`).join('');
}

/* ---------- navigation ---------- */
const NAV = [
  ['Overview', [['dashboard', 'Dashboard', 'dashboard']]],
  ['Front desk', [['reservations', 'Reservations', 'calendar'], ['roomplan', 'Room plan', 'grid'], ['guests', 'Guests', 'users'], ['billing', 'Billing', 'wallet']]],
  ['Housekeeping', [['rooms', 'Rooms', 'bed'], ['tasks', 'Tasks', 'clipboard'], ['maintenance', 'Maintenance', 'wrench'], ['inventory', 'Inventory', 'box']]],
  ['Team', [['employees', 'Employees', 'user'], ['attendance', 'Attendance', 'clock'], ['shifts', 'Shift roster', 'roster'], ['leave', 'Leave', 'calendarCheck'], ['payroll', 'Payroll', 'receipt']]],
  ['Finance', [['expenses', 'Expenses', 'receipt'], ['rates', 'Rates & prices', 'tag'], ['channels', 'Channels', 'link'], ['reports', 'Reports', 'chart']]],
  ['Communication', [['notices', 'Staff notices', 'bell']]],
  ['Admin', [['activity', 'Activity log', 'activity'], ['settings', 'Settings', 'settings']]],
];
const PAGES = {};
const page = (name, title, fn) => { PAGES[name] = { title, fn }; };

function renderNav() {
  $('#nav').innerHTML = NAV.map(([group, items]) => `<div class="nav-group">${esc(group)}</div>` +
    items.map(([key, text, icon]) => `<a class="nav-link" href="#/${key}" data-page="${key}">${ic(icon)}<span>${esc(text)}</span></a>`).join('')).join('');
}
function applyBrand() {
  $('#brandName').textContent = S.hotel.name || 'Hotel CRM';
  $('#logo').textContent = initials(S.hotel.name || 'Hotel CRM');
  $('#sideFoot').innerHTML = `<b>${esc(S.hotel.name || 'Hotel CRM')}</b>Shared live workspace for all staff`;
}
function currentRoute() {
  const h = location.hash.replace(/^#\/?/, '') || 'dashboard';
  const [name, ...rest] = h.split('/');
  return { name: PAGES[name] ? name : 'dashboard', arg: rest.join('/') };
}
let renderSeq = 0;
async function render() {
  if (!S.meta) return;
  const { name, arg } = currentRoute();
  const p = PAGES[name];
  $('#crumb').textContent = p.title;
  document.title = `${p.title} · ${S.hotel.name || 'Hotel CRM'}`;
  $$('.nav-link').forEach((a) => a.classList.toggle('active', a.dataset.page === name));
  const seq = ++renderSeq;
  try {
    const html = await p.fn(arg);
    if (seq !== renderSeq) return;
    $('#app').innerHTML = html;
    if (UI.focus) {
      const el = document.getElementById(UI.focus);
      if (el) { el.focus(); const n = el.value.length; el.setSelectionRange(n, n); }
      UI.focus = null;
    }
  } catch (e) {
    if (seq === renderSeq) $('#app').innerHTML = `<div class="card">${empty(e.message, 'alert')}</div>`;
  }
}
function $$(s, r = document) { return [...r.querySelectorAll(s)]; }

/* ---------- Dashboard ---------- */
const resRow = (r, mode) => `<div class="list-item">
  <div class="person">${avatar(r.guestName)}<div>
    <div class="n"><button class="linkbtn" data-act="open-res" data-id="${r.id}">${esc(r.guestName)}</button></div>
    <div class="s">Room ${esc(r.roomNumber)} · ${r.nights} night${r.nights === 1 ? '' : 's'} · ${r.balance > 0 ? `<span class="due">${money(r.balance)} due</span>` : 'paid'}</div>
  </div></div>
  <div class="row-acts">
    ${mode === 'in' && ['enquiry', 'confirmed'].includes(r.status) ? `<button class="btn good sm" data-act="checkin" data-id="${r.id}">${ic('login')}Check in</button>` : ''}
    ${mode === 'out' && r.status === 'checked_in' ? `<button class="btn primary sm" data-act="checkout" data-id="${r.id}">${ic('logout')}Check out</button>` : ''}
  </div></div>`;

page('dashboard', 'Dashboard', async () => {
  const [d, notices] = await Promise.all([GET('/api/dashboard'), GET('/api/notices')]);
  const kpi = (lbl, val, hint, icon, tone) => `<div class="card kpi ${tone}"><div class="kpi-ico">${ic(icon)}</div>
    <div class="lbl">${esc(lbl)}</div><div class="val">${val}</div><div class="hint">${esc(hint)}</div></div>`;
  const chart = bars(d.series.map((s) => ({ label: `${dow(s.date)} ${dayNum(s.date)}`, value: s.occupancy, today: s.date === d.date, title: `${s.rooms} rooms · ${money(s.revenue)}` })), (v) => v + '%');
  const pinned = notices.filter((n) => n.pinned).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 4);
  return `
    <div class="page-head"><div><h2>Good ${greeting()}</h2><p>${fdate(d.date)} · ${esc(S.hotel.name)}</p></div>
      <div class="toolbar"><button class="btn ghost" data-act="go" data-to="roomplan">${ic('grid')}Room plan</button>
        <button class="btn primary" data-act="new-res">${ic('plus')}New booking</button></div></div>
    <div class="grid-kpi">
      ${kpi('Occupancy tonight', d.occupancyPct + '%', `${d.inHouseCount} in-house of ${d.roomsTotal} rooms`, 'bed', 'tone-teal')}
      ${kpi('Arrivals today', d.arrivals.length, 'Expected check-ins', 'calendarCheck', 'tone-info')}
      ${kpi('Departures today', d.departures.length, 'Expected check-outs', 'logout', 'tone-gold')}
      ${kpi('Revenue tonight', money(d.revenueTonight), 'Room revenue booked', 'wallet', 'tone-ok')}
      ${kpi('Outstanding', money(d.outstanding), 'In-house balances due', 'receipt', 'tone-bad')}
      ${kpi('Open tasks', d.openTasks, `${d.overdueTasks} overdue`, 'clipboard', 'tone-warn')}
      ${kpi('Staff on duty', d.onDuty.length, `of ${d.activeEmployees} active`, 'clock', 'tone-info')}
      ${kpi('Leave requests', d.pendingLeaves, 'Waiting for approval', 'calendar', 'tone-warn')}
    </div>
    <div class="cols-2">
      <div class="card"><h3>Occupancy, 6 days back and 6 ahead <span class="sub">%</span></h3>${chart}</div>
      <div class="card"><h3>Arrivals today <span class="sub">${d.arrivals.length}</span></h3>
        ${d.arrivals.map((r) => resRow(r, 'in')).join('') || empty('No arrivals expected today', 'calendarCheck')}</div>
    </div>
    <div class="cols-3">
      <div class="card"><h3>Departures today <span class="sub">${d.departures.length}</span></h3>
        ${d.departures.map((r) => resRow(r, 'out')).join('') || empty('No departures today', 'logout')}</div>
      <div class="card"><h3>Urgent and high tasks</h3>
        ${d.urgentTasks.map((t) => `<div class="list-item"><div><div class="n">${esc(t.title)}</div>
          <div class="s">${t.roomNumber ? `Room ${esc(t.roomNumber)} · ` : ''}${esc(lab(t.category))}</div></div>${badge(lab(t.priority), 'b-' + t.priority)}</div>`).join('')
          || empty('No urgent tasks', 'check')}</div>
      <div class="card"><h3>Low stock <span class="sub">${d.lowStock.length}</span></h3>
        ${d.lowStock.map((i) => `<div class="list-item"><div><div class="n">${esc(i.name)}</div><div class="s">${i.qty} ${esc(i.unit || '')} left · reorder at ${i.reorderAt}</div></div>${badge('Reorder', 'b-low')}</div>`).join('')
          || empty('Stock levels are fine', 'check')}</div>
    </div>
    <div class="cols-2">
      <div class="card"><h3>Pinned notices</h3>
        ${pinned.map((n) => `<div class="list-item"><div><div class="n">${esc(n.title)}</div><div class="s">${esc(n.body).slice(0, 140)}</div></div>${badge(lab(n.priority), 'b-' + n.priority)}</div>`).join('')
          || empty('No pinned notices. Post one from Staff notices.', 'bell')}</div>
      <div class="card"><h3>Recent activity</h3>
        ${d.recentActivity.map((a) => `<div class="list-item"><div><div class="n">${esc(a.detail)}</div><div class="s">${esc(lab(a.action))}</div></div><span class="muted small">${fdt(a.at)}</span></div>`).join('') || empty('No activity yet', 'activity')}</div>
    </div>`;
});

/* ---------- Reservations ---------- */
page('reservations', 'Reservations', async () => {
  const list = await GET('/api/reservations');
  const { status, q } = UI.res;
  const needle = q.trim().toLowerCase();
  const rows = list
    .filter((r) => (status === 'all' || r.status === status) &&
      (!needle || [r.guestName, r.roomNumber, r.source].join(' ').toLowerCase().includes(needle)))
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  const SEG = [['all', 'All'], ['enquiry', 'Enquiry'], ['confirmed', 'Confirmed'], ['checked_in', 'In-house'], ['checked_out', 'Checked out'], ['cancelled', 'Cancelled'], ['no_show', 'No show']];
  return `
    <div class="page-head"><div><h2>Reservations</h2><p>${list.length} bookings · ${rows.length} shown</p></div>
      <div class="toolbar">${search('f-res-q', 'res', 'q', q, 'Search guest, room, source')}
        <button class="btn primary" data-act="new-res">${ic('plus')}New booking</button></div></div>
    <div class="toolbar">${seg(SEG, status, 'res', 'status')}</div>
    <div class="card table-card">${rows.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Guest</th><th>Room</th><th>Check-in</th><th>Check-out</th><th class="num-cell">Nights</th><th>Status</th><th>Source</th><th class="num-cell">Balance</th></tr></thead>
      <tbody>${rows.map((r) => `<tr class="click" data-act="open-res" data-id="${r.id}">
        <td><div class="person">${avatar(r.guestName)}<div><div class="n">${esc(r.guestName)}</div><div class="s">${r.adults} adult${r.adults > 1 ? 's' : ''}</div></div></div></td>
        <td>${esc(r.roomNumber)} <span class="muted small">${esc(r.roomType)}</span></td>
        <td>${fdate(r.checkIn)}</td><td>${fdate(r.checkOut)}</td>
        <td class="num-cell">${r.nights}</td><td>${sbadge(r.status)}</td><td>${esc(lab(r.source))}</td>
        <td class="num-cell ${r.balance > 0 ? 'due' : ''}">${money(r.balance)}</td></tr>`).join('')}</tbody>
      </table></div>` : empty('No bookings match this view', 'calendar')}</div>`;
});

async function openReservation(id) {
  const r = await GET(`/api/reservations/${id}`);
  const canIn = ['enquiry', 'confirmed'].includes(r.status);
  const canOut = r.status === 'checked_in';
  const active = !['checked_out', 'cancelled', 'no_show'].includes(r.status);
  const methods = optsOf('payMethod');
  const body = `
    <div class="kv">
      <div><span>Room</span><b>${esc(r.roomNumber)} · ${esc(r.roomType)}</b></div>
      <div><span>Stay</span><b>${fdate(r.checkIn)} to ${fdate(r.checkOut)}</b></div>
      <div><span>Nights</span><b>${r.nights}</b></div>
      <div><span>Room charges</span><b>${money(r.roomCharges)}</b></div>
      <div><span>Extras</span><b>${money(r.extras)}</b></div>
      <div><span>Paid</span><b>${money(r.paid)}</b></div>
    </div>
    <div class="balance ${r.balance > 0 ? 'due' : 'ok'}"><span>${r.balance > 0 ? 'Balance due' : r.balance < 0 ? 'Credit with hotel' : 'Settled'}</span><span>${money(Math.abs(r.balance))}</span></div>
    <div class="res-actions">
      ${canIn ? `<button class="btn good" data-act="checkin" data-id="${r.id}">${ic('login')}Check in</button>` : ''}
      ${canOut ? `<button class="btn primary" data-act="checkout" data-id="${r.id}">${ic('logout')}Check out</button>` : ''}
      ${canIn ? `<button class="btn danger" data-act="cancel-res" data-id="${r.id}">${ic('x')}Cancel booking</button>` : ''}
      ${canIn ? `<button class="btn ghost" data-act="noshow-res" data-id="${r.id}">Mark no-show</button>` : ''}
      ${active ? `<button class="btn ghost" data-act="edit-res" data-id="${r.id}">${ic('edit')}Edit</button>` : ''}
    </div>
    <div class="section-title">Extra charges</div>
    ${r.charges.length ? `<table class="mini-table"><tbody>${r.charges.map((c) => `<tr><td>${esc(c.description)}</td><td class="muted small">${fdt(c.at)}</td>
      <td class="num-cell">${money(c.amount)}</td><td style="width:40px"><button class="icon-btn danger-ico" title="Remove" data-act="del-charge" data-id="${r.id}" data-cid="${c.id}">${ic('trash')}</button></td></tr>`).join('')}</tbody></table>`
      : '<p class="muted small">No extra charges yet.</p>'}
    <form class="inline-form" data-form="charge" data-id="${r.id}">
      <label>Description<input name="description" required maxlength="120" placeholder="Laundry, minibar, extra bed"></label>
      <label>Amount<input name="amount" type="number" min="1" step="any" required></label>
      <button class="btn ghost sm" type="submit">${ic('plus')}Add charge</button></form>
    <div class="section-title">Payments received</div>
    ${r.payments.length ? `<table class="mini-table"><tbody>${r.payments.map((p) => `<tr><td>${esc(lab(p.method))}</td><td class="muted small">${fdt(p.at)}</td>
      <td class="num-cell">${money(p.amount)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted small">No payments yet.</p>'}
    ${r.balance > 0 ? `<form class="inline-form" data-form="payment" data-id="${r.id}">
      <label>Amount<input name="amount" type="number" min="1" step="any" value="${r.balance}" required></label>
      <label>Method<select name="method">${methods.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label>
      <button class="btn good sm" type="submit">${ic('check')}Record payment</button></form>` : ''}
    ${r.notes ? `<div class="section-title">Notes</div><p>${esc(r.notes)}</p>` : ''}
    <div class="section-title">Booking details</div>
    <p class="muted small">Source: ${esc(lab(r.source))} · Adults: ${r.adults} · Rate: ${money(r.rate)} per night · Status: ${esc(lab(r.status))}</p>`;
  openModal(esc(r.guestName), `Reservation · ${esc(lab(r.status))}`, body, true);
}
async function reopenRes(id) { await openReservation(id); await render(); }

async function openResForm(pre = {}) {
  await loadRefs();
  const r = pre.id ? await GET(`/api/reservations/${pre.id}`) : null;
  const isEdit = !!r;
  const ci = pre.checkIn || S.today;
  const co = pre.checkOut || addDays(ci, 1);
  const guestOpts = [['', 'Walk-in (type a name below)'], ...R.guests.slice().sort(byName).map((g) => [g.id, g.name + (g.phone ? ` · ${g.phone}` : '')])];
  const roomOpts = R.rooms.slice().sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true }))
    .map((rm) => [rm.id, `Room ${rm.number} · ${rm.type} · ${money(rm.baseRate)}`]);
  const fields = isEdit ? `
    ${F.date('checkIn', 'Check-in', r.checkIn, { req: true })}
    ${F.date('checkOut', 'Check-out', r.checkOut, { req: true })}
    ${F.num('rate', 'Rate per night', r.rate)}
    <div class="field"><span>Room</span><input value="${esc(r.roomNumber)} · ${esc(r.roomType)}" disabled></div>
    ${F.area('notes', 'Notes', r.notes)}`
    : `
    ${F.sel('guestId', 'Guest profile', guestOpts, pre.guestId || '', { full: true })}
    ${F.text('guestName', 'Name for walk-in or other guest', '', { full: true })}
    ${F.sel('roomId', 'Room', roomOpts, pre.roomId || (R.rooms[0] && R.rooms[0].id), { full: true })}
    ${F.date('checkIn', 'Check-in', ci, { req: true })}
    ${F.date('checkOut', 'Check-out', co, { req: true })}
    ${F.num('rate', 'Rate per night (blank = room base rate)', '')}
    ${F.num('adults', 'Adults', 1, { min: 1 })}
    ${F.sel('source', 'Booking source', optsOf('source'), 'direct')}
    ${F.sel('status', 'Status', [['confirmed', 'Confirmed'], ['enquiry', 'Enquiry']], 'confirmed')}
    ${F.area('notes', 'Notes')}`;
  openForm({
    title: isEdit ? `Edit booking · ${esc(r.guestName)}` : 'New booking',
    sub: isEdit ? 'Changing dates re-checks room availability' : 'Availability is checked when you save',
    wide: true, fields, submit: isEdit ? 'Save changes' : 'Create booking',
    onSubmit: async (d) => {
      if (isEdit) await PATCH(`/api/reservations/${r.id}`, { checkIn: d.checkIn, checkOut: d.checkOut, rate: d.rate, notes: d.notes });
      else await POST('/api/reservations', d);
    },
    afterSave: async () => { toast(isEdit ? 'Booking updated' : 'Booking created'); await render(); },
  });
}

async function setResStatus(id, status, msg) {
  const ok = await run(() => PATCH(`/api/reservations/${id}`, { status }), msg);
  if (ok) { closeModal(); await render(); }
}
async function doCheckout(id) {
  try {
    await PATCH(`/api/reservations/${id}`, { status: 'checked_out' });
    toast('Guest checked out. Room marked dirty.');
  } catch (e) {
    if (/still due/.test(e.message) && confirm(`${e.message}\n\nCheck out anyway and keep the balance on record?`)) {
      await run(() => PATCH(`/api/reservations/${id}`, { status: 'checked_out', force: true }), 'Checked out with balance outstanding');
    } else { toast(e.message, true); return; }
  }
  closeModal();
  await render();
}

/* ---------- Room plan (timeline) ---------- */
page('roomplan', 'Room plan', async () => {
  const from = UI.rp.from || S.today;
  const n = Number(UI.rp.days) || 14;
  const data = await GET(`/api/roomplan?from=${from}&days=${n}`);
  const days = data.days;
  const head = `<tr><th class="sticky">Room</th>${days.map((d) =>
    `<th class="${d === S.today ? 'is-today' : ''} ${isWeekend(d) ? 'wk' : ''}">${dow(d)}<br><b>${dayNum(d)}</b></th>`).join('')}</tr>`;
  const rows = data.rooms.map((room) => {
    const resv = data.reservations.filter((r) => r.roomId === room.id);
    let cells = '';
    let i = 0;
    while (i < days.length) {
      const d = days[i];
      const r = resv.find((x) => x.checkIn <= d && d < x.checkOut);
      if (r) {
        const span = Math.max(1, Math.min(nights(d, r.checkOut), days.length - i));
        cells += `<td colspan="${span}" class="cell booked"><button class="chip st-${r.status}" data-act="open-res" data-id="${r.id}" title="${esc(r.guestName)} · ${esc(lab(r.status))}">${esc(r.guestName)}</button></td>`;
        i += span;
      } else {
        cells += `<td class="cell empty" data-act="plan-book" data-room="${room.id}" data-date="${d}" title="Book room ${esc(room.number)} for ${fdate(d)}"></td>`;
        i++;
      }
    }
    return `<tr><th class="sticky room-name"><b>${esc(room.number)}</b><small>${esc(room.type)} · ${esc(lab(room.status))}</small></th>${cells}</tr>`;
  }).join('');
  return `
    <div class="page-head"><div><h2>Room plan</h2><p>Click an empty day to book that room. Click a booking to open it.</p></div>
      <div class="toolbar">
        <button class="btn ghost sm" data-act="rp-shift" data-n="-7">${ic('chevL')}Previous</button>
        <button class="btn ghost sm" data-act="rp-today">Today</button>
        <button class="btn ghost sm" data-act="rp-shift" data-n="7">Next${ic('chevR')}</button>
        <input type="date" class="search-sm" style="width:160px" value="${from}" data-change="set" data-scope="rp" data-key="from">
        <select data-change="set" data-scope="rp" data-key="days">${[7, 14, 30].map((x) => `<option value="${x}" ${x === n ? 'selected' : ''}>${x} days</option>`).join('')}</select>
      </div></div>
    <div class="plan-wrap"><table class="plan"><thead>${head}</thead><tbody>${rows || `<tr><td>${empty('No rooms yet. Add rooms first.', 'bed')}</td></tr>`}</tbody></table></div>
    <div class="legend"><span><i style="background:var(--warn)"></i>Enquiry</span><span><i style="background:var(--brand)"></i>Confirmed</span>
      <span><i style="background:var(--info)"></i>In-house</span><span><i style="background:#a8a29e"></i>Checked out</span></div>`;
});

/* ---------- Guests ---------- */
page('guests', 'Guests', async () => {
  const list = await GET('/api/guests');
  const q = UI.guests.q.trim().toLowerCase();
  const rows = list.filter((g) => !q || [g.name, g.phone, g.email, g.nationality, g.idNumber].join(' ').toLowerCase().includes(q)).sort(byName);
  return `
    <div class="page-head"><div><h2>Guests</h2><p>${list.length} profiles · ${list.filter((g) => g.vip).length} VIP</p></div>
      <div class="toolbar">${search('f-guest-q', 'guests', 'q', UI.guests.q, 'Search name, phone, email, ID')}
        <button class="btn primary" data-act="guest-add">${ic('plus')}Add guest</button></div></div>
    <div class="card table-card">${rows.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Guest</th><th>Phone</th><th>Email</th><th>Nationality</th><th>ID</th><th>Notes</th><th></th></tr></thead>
      <tbody>${rows.map((g) => `<tr>
        <td><div class="person">${avatar(g.name)}<div><div class="n">${esc(g.name)} ${g.vip ? badge('VIP', 'b-vip') : ''}</div>
          <div class="s">${esc(g.address || '')}</div></div></div></td>
        <td>${esc(g.phone || '—')}</td><td>${esc(g.email || '—')}</td><td>${esc(g.nationality || '—')}</td>
        <td>${esc(g.idType || '')} ${esc(g.idNumber || '')}</td><td class="muted small">${esc(g.notes || '')}</td>
        <td class="num-cell" style="white-space:nowrap">
          <button class="icon-btn" title="Stay history" data-act="guest-stays" data-id="${g.id}">${ic('calendar')}</button>
          <button class="icon-btn" title="Edit" data-act="guest-edit" data-id="${g.id}">${ic('edit')}</button>
          <button class="icon-btn danger-ico" title="Delete" data-act="guest-del" data-id="${g.id}">${ic('trash')}</button></td></tr>`).join('')}</tbody>
      </table></div>` : empty('No guests found', 'users')}</div>`;
});
function guestForm(g = null) {
  openForm({
    title: g ? `Edit ${esc(g.name)}` : 'Add guest', wide: true, submit: g ? 'Save guest' : 'Add guest',
    fields: `${F.text('name', 'Full name', g?.name || '', { req: true, full: true })}
      ${F.text('phone', 'Phone', g?.phone || '')}${F.text('email', 'Email', g?.email || '', { type: 'email' })}
      ${F.text('nationality', 'Nationality', g?.nationality || '')}
      ${F.sel('idType', 'ID type', ['', 'Aadhaar', 'Passport', 'Driving licence', 'Voter ID', 'Other'], g?.idType || '')}
      ${F.text('idNumber', 'ID number', g?.idNumber || '')}
      ${F.text('address', 'Address', g?.address || '', { full: true })}
      ${F.check('vip', 'VIP guest (priority handling)', g?.vip)}
      ${F.area('notes', 'Preferences and notes (room, diet, allergies)', g?.notes || '')}`,
    onSubmit: (d) => (g ? PATCH(`/api/guests/${g.id}`, d) : POST('/api/guests', d)),
    afterSave: async () => { toast(g ? 'Guest updated' : 'Guest added'); await loadRefs(); await render(); },
  });
}

/* ---------- Rooms ---------- */
page('rooms', 'Rooms', async () => {
  const [rooms, resv] = await Promise.all([GET('/api/rooms'), GET('/api/reservations')]);
  const inhouse = {};
  resv.filter((r) => r.status === 'checked_in').forEach((r) => { inhouse[r.roomId] = r; });
  const counts = {};
  rooms.forEach((r) => { counts[r.status] = (counts[r.status] || 0) + 1; });
  const st = UI.rooms.status;
  const list = rooms.filter((r) => st === 'all' || r.status === st)
    .sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true }));
  const SEG = [['all', `All (${rooms.length})`], ...S.enums.roomStatus.map((s) => [s, `${lab(s)} (${counts[s] || 0})`])];
  return `
    <div class="page-head"><div><h2>Rooms</h2><p>Live room status. Every change shows on all staff screens.</p></div>
      <div class="toolbar"><button class="btn primary" data-act="room-add">${ic('plus')}Add room</button></div></div>
    <div class="toolbar">${seg(SEG, st, 'rooms', 'status')}</div>
    <div class="room-grid">${list.map((room) => {
      const g = inhouse[room.id];
      return `<div class="room-tile s-${room.status}">
        <div class="rt-top"><div><div class="rn">${esc(room.number)}</div><div class="rt">${esc(room.type)} · Floor ${room.floor ?? '—'}</div></div>${sbadge(room.status)}</div>
        <div class="rt-guest">${g ? esc(g.guestName) : '<span class="muted">Vacant</span>'}</div>
        <div class="rt-rate">${money(room.baseRate)}<span> per night</span></div>
        <select class="room-select" data-change="room-status" data-id="${room.id}" aria-label="Room status">
          ${S.enums.roomStatus.map((s) => `<option value="${s}"${s === room.status ? ' selected' : ''}>${lab(s)}</option>`).join('')}</select>
        <div class="rt-acts">
          <button class="icon-btn" title="Change rate" data-act="rate-edit" data-id="${room.id}">${ic('tag')}</button>
          <button class="icon-btn" title="Edit" data-act="room-edit" data-id="${room.id}">${ic('edit')}</button>
          <button class="icon-btn danger-ico" title="Delete" data-act="room-del" data-id="${room.id}">${ic('trash')}</button></div>
      </div>`;
    }).join('') || empty('No rooms in this view', 'bed')}</div>`;
});
function roomForm(room = null) {
  openForm({
    title: room ? `Edit room ${esc(room.number)}` : 'Add room', submit: room ? 'Save room' : 'Add room',
    fields: `${F.text('number', 'Room number', room?.number || '', { req: true })}
      ${F.text('type', 'Room type', room?.type || 'Standard', { req: true })}
      ${F.num('floor', 'Floor', room?.floor ?? 1)}
      ${F.num('baseRate', 'Base rate per night', room?.baseRate ?? 0)}
      ${F.sel('status', 'Status', optsOf('roomStatus'), room?.status || 'clean')}
      ${F.text('amenities', 'Amenities', room?.amenities || '', { full: true, ph: 'Balcony, sea view, bathtub' })}`,
    onSubmit: (d) => (room ? PATCH(`/api/rooms/${room.id}`, d) : POST('/api/rooms', d)),
    afterSave: async () => { toast(room ? 'Room updated' : 'Room added'); await loadRefs(); await render(); },
  });
}
function rateForm(room) {
  openForm({
    title: `Rate for room ${esc(room.number)}`, sub: `Current base rate ${money(room.baseRate)} per night. Every change is logged.`,
    submit: 'Update rate',
    fields: `${F.num('baseRate', 'New base rate per night', room.baseRate)}
      ${F.text('by', 'Changed by (your name)', '', { full: true, req: true, ph: 'So the price history shows who changed it' })}`,
    onSubmit: async (d) => {
      const res = await PATCH(`/api/rooms/${room.id}`, { baseRate: Number(d.baseRate), by: d.by });
      const notified = (res.pushed || []).length;
      toast(`Rate updated${notified ? ` · ${notified} channel(s) notified` : ''}`);
    },
    afterSave: render,
  });
}

/* ---------- Tasks & maintenance ---------- */
function taskPage(forcedCat) {
  return async () => {
    const [tasks] = await Promise.all([GET('/api/tasks'), loadRefs()]);
    const cat = forcedCat || UI.tasks.cat;
    let list = tasks.filter((t) => cat === 'all' || t.category === cat);
    if (!forcedCat && UI.tasks.emp !== 'all') list = list.filter((t) => t.assigneeId === UI.tasks.emp);
    const cols = [['open', 'To do'], ['in_progress', 'In progress'], ['done', 'Done']];
    const order = ['open', 'in_progress', 'done'];
    const card = (t) => {
      const i = order.indexOf(t.status);
      const overdue = t.due && t.due < S.today && t.status !== 'done';
      return `<div class="kcard p-${t.priority}">
        <div class="t">${esc(t.title)}</div>
        <div class="m">${badge(lab(t.category), 'b-' + t.category)} ${badge(lab(t.priority), 'b-' + t.priority)}</div>
        <div class="m">${t.roomNumber ? `<span>Room ${esc(t.roomNumber)}</span>` : ''}
          <span>${esc(empById(t.assigneeId)?.name || 'Unassigned')}</span>
          <span class="${overdue ? 'overdue' : ''}">Due ${fdate(t.due)}${overdue ? ' (overdue)' : ''}</span></div>
        ${t.notes ? `<div class="m">${esc(t.notes)}</div>` : ''}
        <div class="acts">
          ${i > 0 ? `<button class="icon-btn" title="Move back" data-act="task-move" data-id="${t.id}" data-to="${order[i - 1]}">${ic('chevL')}</button>` : ''}
          ${i < order.length - 1 ? `<button class="icon-btn" title="Move forward" data-act="task-move" data-id="${t.id}" data-to="${order[i + 1]}">${ic('chevR')}</button>` : ''}
          <span class="sp"></span>
          <button class="icon-btn" title="Edit" data-act="task-edit" data-id="${t.id}">${ic('edit')}</button>
          <button class="icon-btn danger-ico" title="Delete" data-act="task-del" data-id="${t.id}">${ic('trash')}</button></div>
      </div>`;
    };
    const CATS = [['all', 'All'], ...optsOf('taskCategory')];
    return `
      <div class="page-head"><div><h2>${forcedCat ? 'Maintenance requests' : 'Tasks & housekeeping'}</h2>
        <p>${list.filter((t) => t.status !== 'done').length} open · move cards with the arrows</p></div>
        <div class="toolbar">
          ${forcedCat ? '' : `<select data-change="set" data-scope="tasks" data-key="emp"><option value="all">Everyone</option>${activeEmps().map((e) => `<option value="${e.id}"${UI.tasks.emp === e.id ? ' selected' : ''}>${esc(e.name)}</option>`).join('')}</select>`}
          <button class="btn primary" data-act="task-add" data-cat="${forcedCat || ''}">${ic('plus')}New task</button></div></div>
      ${forcedCat ? '' : `<div class="toolbar">${seg(CATS, cat, 'tasks', 'cat')}</div>`}
      <div class="kanban">${cols.map(([s, title]) => {
        const items = list.filter((t) => t.status === s);
        return `<div class="kcol"><h4>${title}<span class="count">${items.length}</span></h4>${items.map(card).join('') || '<div class="muted small pad">Nothing here</div>'}</div>`;
      }).join('')}</div>`;
  };
}
page('tasks', 'Tasks', taskPage(null));
page('maintenance', 'Maintenance', taskPage('maintenance'));
function taskForm(t = null, presetCat = null) {
  openForm({
    title: t ? 'Edit task' : 'New task', wide: true, submit: t ? 'Save task' : 'Create task',
    fields: `${F.text('title', 'Task', t?.title || '', { req: true, full: true })}
      ${F.sel('category', 'Category', optsOf('taskCategory'), t?.category || presetCat || 'housekeeping')}
      ${F.sel('priority', 'Priority', optsOf('priority'), t?.priority || 'normal')}
      ${F.text('roomNumber', 'Room number (optional)', t?.roomNumber || '')}
      ${F.sel('assigneeId', 'Assign to', empOpts(t?.assigneeId), t?.assigneeId || '')}
      ${F.date('due', 'Due date', t?.due || S.today)}
      ${F.sel('status', 'Status', optsOf('taskStatus'), t?.status || 'open')}
      ${F.area('notes', 'Notes', t?.notes || '')}`,
    onSubmit: (d) => (t ? PATCH(`/api/tasks/${t.id}`, d) : POST('/api/tasks', d)),
    afterSave: async () => { toast(t ? 'Task updated' : 'Task created'); await render(); },
  });
}

/* ---------- Inventory ---------- */
page('inventory', 'Inventory', async () => {
  const list = await GET('/api/inventory');
  const q = UI.inv.q.trim().toLowerCase();
  const rows = list.filter((i) => (!q || i.name.toLowerCase().includes(q)) && (!UI.inv.low || i.qty <= i.reorderAt)).sort((a, b) => a.name.localeCompare(b.name));
  const low = list.filter((i) => i.qty <= i.reorderAt).length;
  return `
    <div class="page-head"><div><h2>Inventory</h2><p>${list.length} items · <span class="${low ? 'due' : ''}">${low} at or below reorder level</span></p></div>
      <div class="toolbar">${search('f-inv-q', 'inv', 'q', UI.inv.q, 'Search item')}
        <button class="btn ghost" data-act="filter" data-scope="inv" data-key="low" data-v="${UI.inv.low ? '' : '1'}">${UI.inv.low ? 'Show all' : 'Low stock only'}</button>
        <button class="btn primary" data-act="inv-add">${ic('plus')}Add item</button></div></div>
    <div class="card table-card">${rows.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Item</th><th>Category</th><th class="num-cell">Stock</th><th>Unit</th><th class="num-cell">Reorder at</th><th class="num-cell">Unit cost</th><th class="num-cell">Stock value</th><th>Status</th><th></th></tr></thead>
      <tbody>${rows.map((i) => `<tr>
        <td class="strong">${esc(i.name)}</td><td>${esc(lab(i.category))}</td>
        <td class="num-cell"><div class="row-acts" style="justify-content:flex-end">
          <button class="icon-btn" data-act="inv-adj" data-id="${i.id}" data-delta="-1" title="Remove one">${ic('minus')}</button>
          <b style="min-width:36px;text-align:center">${i.qty}</b>
          <button class="icon-btn" data-act="inv-adj" data-id="${i.id}" data-delta="1" title="Add one">${ic('plus')}</button></div></td>
        <td>${esc(i.unit)}</td><td class="num-cell">${i.reorderAt}</td><td class="num-cell">${money(i.cost)}</td>
        <td class="num-cell">${money(i.qty * i.cost)}</td>
        <td>${i.qty <= i.reorderAt ? badge('Reorder', 'b-low') : badge('In stock', 'b-ok')}</td>
        <td class="num-cell" style="white-space:nowrap">
          <button class="icon-btn" title="Edit" data-act="inv-edit" data-id="${i.id}">${ic('edit')}</button>
          <button class="icon-btn danger-ico" title="Delete" data-act="inv-del" data-id="${i.id}">${ic('trash')}</button></td></tr>`).join('')}</tbody>
      </table></div>` : empty('No inventory items match', 'box')}</div>`;
});
function inventoryForm(item = null) {
  openForm({
    title: item ? `Edit ${esc(item.name)}` : 'Add inventory item', submit: item ? 'Save item' : 'Add item',
    fields: `${F.text('name', 'Item name', item?.name || '', { req: true, full: true })}
      ${F.sel('category', 'Category', optsOf('invCategory'), item?.category || 'other')}
      ${F.text('unit', 'Unit (pcs, bottles, kg)', item?.unit || 'pcs')}
      ${F.num('qty', 'Current stock', item?.qty ?? 0)}
      ${F.num('reorderAt', 'Reorder when stock is at or below', item?.reorderAt ?? 0)}
      ${F.num('cost', 'Unit cost', item?.cost ?? 0)}`,
    onSubmit: (d) => (item ? PATCH(`/api/inventory/${item.id}`, d) : POST('/api/inventory', d)),
    afterSave: async () => { toast(item ? 'Item updated' : 'Item added'); await render(); },
  });
}

/* ---------- Employees ---------- */
page('employees', 'Employees', async () => {
  const [emps, att] = await Promise.all([GET('/api/employees'), GET('/api/attendance')]);
  const clockedIn = new Set(att.filter((a) => !a.out).map((a) => a.employeeId));
  const { q, dept, inactive } = UI.emp;
  const needle = q.trim().toLowerCase();
  const list = emps.filter((e) => (inactive || e.active) && (dept === 'all' || e.department === dept) &&
    (!needle || [e.name, e.designation, e.phone, e.email].join(' ').toLowerCase().includes(needle))).sort(byName);
  return `
    <div class="page-head"><div><h2>Employees</h2><p>${emps.filter((e) => e.active).length} active staff · everyone on the team can see this directory</p></div>
      <div class="toolbar">${search('f-emp-q', 'emp', 'q', q, 'Search name, role, phone')}
        <select data-change="set" data-scope="emp" data-key="dept"><option value="all">All departments</option>
          ${(S.enums.department || []).map((d) => `<option value="${esc(d)}"${dept === d ? ' selected' : ''}>${esc(d)}</option>`).join('')}</select>
        <label class="check" style="margin:0"><input type="checkbox" data-change="set" data-scope="emp" data-key="inactive"${inactive ? ' checked' : ''}> Show inactive</label>
        <button class="btn primary" data-act="emp-add">${ic('plus')}Add employee</button></div></div>
    <div class="grid-cards">${list.map((e) => {
      const on = clockedIn.has(e.id);
      return `<div class="emp-card${e.active ? '' : ' is-off'}">
        <div class="person">${avatar(e.name, colorFor(e.department)).replace('class="avatar"', 'class="avatar big"')}
          <div><div class="n">${esc(e.name)}</div><div class="s">${esc(e.designation || '—')}</div></div></div>
        <div class="meta">
          <span>${ic('building')}${esc(e.department)}</span>
          <span>${ic('phone')}${esc(e.phone || 'No phone')}</span>
          <span>${ic('mail')}${esc(e.email || 'No email')}</span>
          <span>${ic('receipt')}${money(e.hourlyRate)} per hour</span></div>
        <div class="foot">${!e.active ? badge('Inactive', 'b-inactive') : on ? badge('On duty', 'b-checked_in') : badge('Off duty', 'b-off')}
          <div class="row-acts">
            <button class="icon-btn" title="Edit" data-act="emp-edit" data-id="${e.id}">${ic('edit')}</button>
            <button class="btn ghost sm" data-act="emp-toggle" data-id="${e.id}" data-active="${e.active ? '0' : '1'}">${e.active ? 'Deactivate' : 'Reactivate'}</button></div></div>
      </div>`;
    }).join('') || `<div class="card" style="grid-column:1/-1">${empty('No staff match this view', 'users')}</div>`}</div>`;
});
function employeeForm(e = null) {
  openForm({
    title: e ? `Edit ${esc(e.name)}` : 'Add employee', wide: true, submit: e ? 'Save employee' : 'Add employee',
    fields: `${F.text('name', 'Full name', e?.name || '', { req: true })}
      ${F.sel('department', 'Department', S.enums.department || [], e?.department || 'Front Desk')}
      ${F.text('designation', 'Role or designation', e?.designation || '')}
      ${F.text('phone', 'Phone', e?.phone || '')}
      ${F.text('email', 'Email', e?.email || '', { type: 'email' })}
      ${F.num('hourlyRate', 'Hourly rate (for payroll)', e?.hourlyRate ?? 0)}
      ${F.date('joined', 'Joining date', e?.joined || S.today)}
      ${F.text('emergencyContact', 'Emergency contact', e?.emergencyContact || '')}
      ${F.text('address', 'Address', e?.address || '', { full: true })}
      ${F.area('notes', 'Notes', e?.notes || '')}`,
    onSubmit: (d) => (e ? PATCH(`/api/employees/${e.id}`, d) : POST('/api/employees', d)),
    afterSave: async () => { toast(e ? 'Employee updated' : 'Employee added'); await loadRefs(); await render(); },
  });
}

/* ---------- Attendance ---------- */
page('attendance', 'Attendance', async () => {
  const date = UI.att.date || S.today;
  const [att] = await Promise.all([GET('/api/attendance'), loadRefs()]);
  const isToday = date === S.today;
  const recs = att.filter((a) => a.date === date);
  const rows = activeEmps().map((e) => {
    const mine = recs.filter((a) => a.employeeId === e.id);
    const open = att.find((a) => a.employeeId === e.id && !a.out);
    const firstIn = mine.map((a) => a.in).sort()[0];
    const hrs = mine.filter((a) => a.out).reduce((s, a) => s + hoursOf(a.in, a.out), 0);
    return `<tr>
      <td><div class="person">${avatar(e.name)}<div><div class="n">${esc(e.name)}</div><div class="s">${esc(e.department)}</div></div></div></td>
      <td>${open ? badge('Clocked in', 'b-checked_in') : badge('Not clocked in', 'b-off')}</td>
      <td>${ftime(firstIn)}</td>
      <td>${mine.length && mine[mine.length - 1].out ? ftime(mine[mine.length - 1].out) : '—'}</td>
      <td class="num-cell">${hrs ? hrs.toFixed(1) : '—'}</td>
      <td class="num-cell">${isToday ? (open
        ? `<button class="btn ghost sm" data-act="clock" data-id="${e.id}" data-action="out">${ic('logout')}Clock out</button>`
        : `<button class="btn good sm" data-act="clock" data-id="${e.id}" data-action="in">${ic('login')}Clock in</button>`) : ''}</td>
    </tr>`;
  }).join('');
  return `
    <div class="page-head"><div><h2>Attendance</h2><p>Clock in and out from this page. Manual entries are for forgotten punches.</p></div>
      <div class="toolbar"><input type="date" class="search-sm" style="width:170px" value="${date}" data-change="set" data-scope="att" data-key="date">
        <button class="btn ghost" data-act="att-manual">${ic('plus')}Manual entry</button></div></div>
    <div class="card table-card"><div class="table-wrap"><table>
      <thead><tr><th>Employee</th><th>Status</th><th>First in</th><th>Last out</th><th class="num-cell">Hours</th><th class="num-cell">${isToday ? 'Action' : ''}</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="6">${empty('No active employees', 'users')}</td></tr>`}</tbody></table></div></div>
    <div class="card"><h3>Punches on ${fdate(date)} <span class="sub">${recs.length}</span></h3>
      ${recs.length ? `<table class="mini-table"><tbody>${recs.map((a) => `<tr><td>${esc(empById(a.employeeId)?.name || 'Former staff')}</td>
        <td class="muted small">${ftime(a.in)} to ${a.out ? ftime(a.out) : 'still in'}</td><td>${a.manual ? badge('Manual', 'b-pending') : ''}</td>
        <td class="num-cell" style="width:40px"><button class="icon-btn danger-ico" title="Delete" data-act="att-del" data-id="${a.id}">${ic('trash')}</button></td></tr>`).join('')}</tbody></table>`
        : empty('No punches on this day', 'clock')}</div>`;
});
function attendanceForm() {
  openForm({
    title: 'Manual attendance entry', sub: 'Use this when a punch was forgotten', submit: 'Save entry',
    fields: `${F.sel('employeeId', 'Employee', activeEmps().map((e) => [e.id, e.name]), '', { full: true })}
      ${F.date('date', 'Date', UI.att.date || S.today, { req: true })}
      ${F.time('in', 'Clock in', '', { req: true })}
      ${F.time('out', 'Clock out (optional)', '')}`,
    onSubmit: (d) => POST('/api/attendance', {
      employeeId: d.employeeId, date: d.date,
      in: new Date(d.in).toISOString(), out: d.out ? new Date(d.out).toISOString() : null,
    }),
    afterSave: async () => { toast('Attendance saved'); await render(); },
  });
}

/* ---------- Shift roster ---------- */
page('shifts', 'Shift roster', async () => {
  const start = UI.shift.week || mondayOf(S.today);
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(start, i));
  const [shifts] = await Promise.all([GET('/api/shifts'), loadRefs()]);
  const shiftOf = (eid, d) => (shifts.find((s) => s.employeeId === eid && s.date === d) || {}).shift || '';
  const shiftOpts = ['morning', 'evening', 'night', 'off'];
  return `
    <div class="page-head"><div><h2>Shift roster</h2><p>Week of ${fdate(start)}. Changes save as soon as you pick a shift.</p></div>
      <div class="toolbar">
        <button class="btn ghost sm" data-act="shift-week" data-n="-7">${ic('chevL')}Previous week</button>
        <button class="btn ghost sm" data-act="shift-week" data-n="0">This week</button>
        <button class="btn ghost sm" data-act="shift-week" data-n="7">Next week${ic('chevR')}</button></div></div>
    <div class="card table-card"><div class="table-wrap"><table class="roster">
      <thead><tr><th>Employee</th>${days.map((d) => `<th class="${d === S.today ? 'is-today' : ''}">${dow(d)} ${dayNum(d)}</th>`).join('')}</tr></thead>
      <tbody>${activeEmps().map((e) => `<tr><td><div class="person">${avatar(e.name)}<div><div class="n">${esc(e.name)}</div><div class="s">${esc(e.department)}</div></div></div></td>
        ${days.map((d) => { const cur = shiftOf(e.id, d); return `<td><select data-change="shift" data-emp="${e.id}" data-date="${d}">
          <option value="">Not set</option>${shiftOpts.map((s) => `<option value="${s}"${s === cur ? ' selected' : ''}>${lab(s)}</option>`).join('')}</select></td>`; }).join('')}
      </tr>`).join('') || `<tr><td colspan="8">${empty('No active employees', 'users')}</td></tr>`}</tbody>
    </table></div></div>`;
});

/* ---------- Leave ---------- */
page('leave', 'Leave', async () => {
  const [leaves, bal] = await Promise.all([GET('/api/leaves'), GET(`/api/leave-balance?year=${S.today.slice(0, 4)}`), loadRefs()]);
  const st = UI.leave.status;
  const list = leaves.filter((l) => st === 'all' || l.status === st).sort((a, b) => b.from.localeCompare(a.from));
  const pending = leaves.filter((l) => l.status === 'pending').length;
  const policy = S.hotel.leavePolicy || {};
  return `
    <div class="page-head"><div><h2>Leave</h2><p>${pending} request${pending === 1 ? '' : 's'} waiting for approval</p></div>
      <div class="toolbar"><button class="btn primary" data-act="leave-add">${ic('plus')}New leave request</button></div></div>
    <div class="toolbar">${seg([['all', 'All'], ['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected']], st, 'leave', 'status')}</div>
    <div class="card table-card">${list.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th class="num-cell">Days</th><th>Reason</th><th>Status</th><th></th></tr></thead>
      <tbody>${list.map((l) => `<tr>
        <td class="strong">${esc(empById(l.employeeId)?.name || 'Former staff')}</td><td>${esc(lab(l.type))}</td>
        <td>${fdate(l.from)}</td><td>${fdate(l.to)}</td><td class="num-cell">${daysInclusiveOf(l.from, l.to)}</td>
        <td class="muted small">${esc(l.reason || '')}</td><td>${sbadge(l.status)}</td>
        <td class="num-cell" style="white-space:nowrap">
          ${l.status !== 'approved' ? `<button class="btn good sm" data-act="leave-set" data-id="${l.id}" data-status="approved">Approve</button>` : ''}
          ${l.status !== 'rejected' ? `<button class="btn ghost sm" data-act="leave-set" data-id="${l.id}" data-status="rejected">Reject</button>` : ''}
          <button class="icon-btn danger-ico" title="Delete" data-act="leave-del" data-id="${l.id}">${ic('trash')}</button></td></tr>`).join('')}</tbody>
      </table></div>` : empty('No leave requests here', 'calendarCheck')}</div>
    <div class="card"><h3>Leave balance ${S.today.slice(0, 4)} <span class="sub">Policy: casual ${policy.casual}, sick ${policy.sick}, earned ${policy.earned} days</span></h3>
      <div class="table-wrap"><table class="mini-table"><thead><tr><th>Employee</th><th class="num-cell">Casual used</th><th class="num-cell">Sick used</th><th class="num-cell">Earned used</th><th class="num-cell">Unpaid days</th></tr></thead>
      <tbody>${bal.map((b) => `<tr><td>${esc(b.name)}</td>
        <td class="num-cell">${b.used.casual} / ${b.policy.casual}</td><td class="num-cell">${b.used.sick} / ${b.policy.sick}</td>
        <td class="num-cell">${b.used.earned} / ${b.policy.earned}</td><td class="num-cell">${b.used.unpaid}</td></tr>`).join('')}</tbody></table></div></div>`;
});
function daysInclusiveOf(a, b) { return b >= a ? nights(a, b) + 1 : 0; }
function leaveForm() {
  openForm({
    title: 'New leave request', submit: 'Submit request',
    fields: `${F.sel('employeeId', 'Employee', activeEmps().map((e) => [e.id, e.name]), '', { full: true })}
      ${F.sel('type', 'Leave type', optsOf('leaveType'), 'casual')}
      ${F.sel('status', 'Status', [['pending', 'Pending'], ['approved', 'Approved']], 'pending')}
      ${F.date('from', 'From', S.today, { req: true })}
      ${F.date('to', 'To', S.today, { req: true })}
      ${F.text('reason', 'Reason', '', { full: true })}`,
    onSubmit: (d) => POST('/api/leaves', d),
    afterSave: async () => { toast('Leave request saved'); await render(); },
  });
}

/* ---------- Payroll ---------- */
page('payroll', 'Payroll', async () => {
  const month = UI.pay.month || S.today.slice(0, 7);
  const p = await GET(`/api/payroll?month=${month}`);
  const money2 = (n) => money(Math.round(n));
  return `
    <div class="page-head"><div><h2>Payroll · ${esc(month)}</h2><p>Hours from attendance, paid and unpaid leave from approved requests. Check before paying.</p></div>
      <div class="toolbar"><input type="month" class="search-sm" style="width:170px" value="${month}" data-change="set" data-scope="pay" data-key="month">
        <button class="btn ghost" data-act="pay-csv">${ic('download')}Export CSV</button></div></div>
    <div class="grid-kpi">
      <div class="card kpi tone-teal"><div class="lbl">Gross pay</div><div class="val">${money2(p.totals.gross)}</div></div>
      <div class="card kpi tone-bad"><div class="lbl">Unpaid leave deduction</div><div class="val">${money2(p.totals.deduction)}</div></div>
      <div class="card kpi tone-ok"><div class="lbl">Net payable</div><div class="val">${money2(p.totals.net)}</div></div>
    </div>
    <div class="card table-card"><div class="table-wrap"><table>
      <thead><tr><th>Employee</th><th>Department</th><th class="num-cell">Days present</th><th class="num-cell">Hours</th><th class="num-cell">Rate/hr</th><th class="num-cell">Paid leave</th><th class="num-cell">Unpaid leave</th><th class="num-cell">Gross</th><th class="num-cell">Deduction</th><th class="num-cell">Net</th></tr></thead>
      <tbody>${p.rows.map((r) => `<tr><td class="strong">${esc(r.name)}</td><td>${esc(r.department)}</td>
        <td class="num-cell">${r.daysPresent}</td><td class="num-cell">${r.hours}</td><td class="num-cell">${money(r.hourlyRate)}</td>
        <td class="num-cell">${r.paidLeaveDays}</td><td class="num-cell">${r.unpaidLeaveDays}</td>
        <td class="num-cell">${money2(r.gross)}</td><td class="num-cell due">${money2(r.deduction)}</td><td class="num-cell strong">${money2(r.net)}</td></tr>`).join('')
        || `<tr><td colspan="10">${empty('No active staff', 'users')}</td></tr>`}</tbody></table></div></div>`;
});

/* ---------- Billing ---------- */
page('billing', 'Billing', async () => {
  const list = (await GET('/api/reservations')).filter((r) => !['cancelled', 'no_show'].includes(r.status));
  const due = list.filter((r) => r.balance > 0).sort((a, b) => b.balance - a.balance);
  const payments = list.flatMap((r) => (r.payments || []).map((p) => ({ ...p, guest: r.guestName, room: r.roomNumber, rid: r.id })))
    .sort((a, b) => b.at.localeCompare(a.at));
  const today = payments.filter((p) => localDay(p.at) === S.today);
  const byMethod = {};
  payments.forEach((p) => { byMethod[p.method] = (byMethod[p.method] || 0) + p.amount; });
  return `
    <div class="page-head"><div><h2>Billing & payments</h2><p>Balances owed by guests and payments received.</p></div></div>
    <div class="grid-kpi">
      <div class="card kpi tone-bad"><div class="lbl">Outstanding</div><div class="val">${money(sum(due, (r) => r.balance))}</div><div class="hint">${due.length} booking(s) with a balance</div></div>
      <div class="card kpi tone-ok"><div class="lbl">Collected today</div><div class="val">${money(sum(today, (p) => p.amount))}</div><div class="hint">${today.length} payment(s)</div></div>
      <div class="card kpi tone-teal"><div class="lbl">Collected, all time</div><div class="val">${money(sum(payments, (p) => p.amount))}</div><div class="hint">${Object.entries(byMethod).map(([m, v]) => `${lab(m)} ${money(v)}`).join(' · ') || 'No payments yet'}</div></div>
    </div>
    <div class="cols-2">
      <div class="card table-card"><div style="padding:16px 20px 0"><h3>Balances due</h3></div>${due.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Guest</th><th>Room</th><th>Check-out</th><th>Status</th><th class="num-cell">Billed</th><th class="num-cell">Balance</th><th></th></tr></thead>
        <tbody>${due.map((r) => `<tr><td class="strong">${esc(r.guestName)}</td><td>${esc(r.roomNumber)}</td><td>${fdate(r.checkOut)}</td>
          <td>${sbadge(r.status)}</td><td class="num-cell">${money(r.roomCharges + r.extras)}</td><td class="num-cell due">${money(r.balance)}</td>
          <td><button class="btn ghost sm" data-act="open-res" data-id="${r.id}">Collect</button></td></tr>`).join('')}</tbody></table></div>`
        : empty('No outstanding balances', 'check')}</div>
      <div class="card"><h3>Recent payments</h3>${payments.slice(0, 25).map((p) => `<div class="list-item">
        <div><div class="n">${esc(p.guest)}</div><div class="s">Room ${esc(p.room)} · ${esc(lab(p.method))} · ${fdt(p.at)}</div></div>
        <span class="strong">${money(p.amount)}</span></div>`).join('') || empty('No payments recorded yet', 'wallet')}</div>
    </div>`;
});

/* ---------- Expenses ---------- */
page('expenses', 'Expenses', async () => {
  const list = (await GET('/api/expenses')).sort((a, b) => b.date.localeCompare(a.date));
  const month = UI.exp.month || S.today.slice(0, 7);
  const inMonth = list.filter((e) => e.date.startsWith(month));
  const byCat = {};
  inMonth.forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + e.amount; });
  return `
    <div class="page-head"><div><h2>Expenses</h2><p>Running costs of the hotel. Used in reports for net profit.</p></div>
      <div class="toolbar"><input type="month" class="search-sm" style="width:170px" value="${month}" data-change="set" data-scope="exp" data-key="month">
        <button class="btn primary" data-act="exp-add">${ic('plus')}Add expense</button></div></div>
    <div class="cols-2">
      <div class="card table-card"><div style="padding:16px 20px 0"><h3>Expenses · ${esc(month)}</h3></div>${inMonth.length ? `<div class="table-wrap"><table>
        <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Vendor</th><th class="num-cell">Amount</th><th></th></tr></thead>
        <tbody>${inMonth.map((e) => `<tr><td>${fdate(e.date)}</td><td>${badge(lab(e.category), 'b-other')}</td><td>${esc(e.description || '')}</td>
          <td class="muted small">${esc(e.vendor || '')}</td><td class="num-cell">${money(e.amount)}</td>
          <td class="num-cell" style="white-space:nowrap"><button class="icon-btn" title="Edit" data-act="exp-edit" data-id="${e.id}">${ic('edit')}</button>
          <button class="icon-btn danger-ico" title="Delete" data-act="exp-del" data-id="${e.id}">${ic('trash')}</button></td></tr>`).join('')}</tbody></table></div>`
        : empty('No expenses this month', 'receipt')}</div>
      <div class="card"><h3>By category <span class="sub">${money(sum(inMonth, (e) => e.amount))} total</span></h3>
        ${Object.keys(byCat).length ? Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<div class="hbar">
          <span>${esc(lab(c))}</span><div class="track"><div class="fill" style="width:${Math.round((v / sum(inMonth, (e) => e.amount)) * 100)}%"></div></div>
          <span class="num-cell">${money(v)}</span></div>`).join('') : empty('Nothing to chart yet', 'chart')}</div>
    </div>`;
});
function expenseForm(e = null) {
  openForm({
    title: e ? 'Edit expense' : 'Add expense', submit: e ? 'Save expense' : 'Add expense',
    fields: `${F.date('date', 'Date', e?.date || S.today, { req: true })}
      ${F.sel('category', 'Category', optsOf('expCategory'), e?.category || 'other')}
      ${F.text('description', 'Description', e?.description || '', { full: true })}
      ${F.text('vendor', 'Vendor or payee', e?.vendor || '')}
      ${F.num('amount', 'Amount', e?.amount ?? '', { req: true })}`,
    onSubmit: (d) => (e ? PATCH(`/api/expenses/${e.id}`, d) : POST('/api/expenses', d)),
    afterSave: async () => { toast('Expense saved'); await render(); },
  });
}

/* ---------- Rates & prices ---------- */
page('rates', 'Rates & prices', async () => {
  const [rooms, hist] = await Promise.all([GET('/api/rooms'), GET('/api/price-history')]);
  const sorted = rooms.slice().sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true }));
  return `
    <div class="page-head"><div><h2>Rates & prices</h2><p>Base rate per room. Each change is logged with the person who made it and pushed to enabled channels.</p></div></div>
    <div class="cols-2">
      <div class="card table-card"><div class="table-wrap"><table>
        <thead><tr><th>Room</th><th>Type</th><th class="num-cell">Base rate / night</th><th></th></tr></thead>
        <tbody>${sorted.map((r) => `<tr><td class="strong">${esc(r.number)}</td><td>${esc(r.type)}</td>
          <td class="num-cell">${money(r.baseRate)}</td>
          <td class="num-cell"><button class="btn ghost sm" data-act="rate-edit" data-id="${r.id}">${ic('tag')}Change rate</button></td></tr>`).join('')
          || `<tr><td colspan="4">${empty('No rooms yet', 'bed')}</td></tr>`}</tbody></table></div></div>
      <div class="card"><h3>Price history <span class="sub">latest 200</span></h3>
        ${hist.length ? `<div class="table-wrap"><table class="mini-table"><thead><tr><th>When</th><th>Room</th><th class="num-cell">From</th><th class="num-cell">To</th><th>By</th></tr></thead>
          <tbody>${hist.map((h) => `<tr><td class="muted small">${fdt(h.at)}</td><td>${esc(h.roomNumber)}</td>
          <td class="num-cell">${money(h.oldRate)}</td><td class="num-cell strong">${money(h.newRate)}</td><td>${esc(h.by || '')}</td></tr>`).join('')}</tbody></table></div>`
          : empty('No rate changes yet', 'tag')}</div>
    </div>`;
});

/* ---------- Channels ---------- */
page('channels', 'Channels', async () => {
  const list = await GET('/api/channels');
  return `
    <div class="page-head"><div><h2>Channels</h2><p>Where rates are published. Manual channels are updated by staff on the website or OTA. Webhook channels receive changes automatically.</p></div>
      <div class="toolbar"><button class="btn primary" data-act="ch-add">${ic('plus')}Add channel</button></div></div>
    <div class="card table-card">${list.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Channel</th><th>Type</th><th>Endpoint</th><th>Enabled</th><th></th></tr></thead>
      <tbody>${list.map((c) => `<tr><td class="strong">${esc(c.name)}</td><td>${badge(c.type === 'webhook' ? 'Webhook' : 'Manual', c.type === 'webhook' ? 'b-info' : 'b-off')}</td>
        <td class="muted small">${esc(c.endpoint || '—')}</td>
        <td><button class="btn sm ${c.enabled ? 'good' : 'ghost'}" data-act="ch-toggle" data-id="${c.id}" data-on="${c.enabled ? '0' : '1'}">${c.enabled ? 'On' : 'Off'}</button></td>
        <td class="num-cell"><button class="icon-btn danger-ico" title="Delete" data-act="ch-del" data-id="${c.id}">${ic('trash')}</button></td></tr>`).join('')}</tbody></table></div>`
      : empty('No channels yet', 'link')}</div>`;
});
function channelForm() {
  openForm({
    title: 'Add channel', sub: 'Webhook channels receive a JSON post on every rate change.', submit: 'Add channel',
    fields: `${F.text('name', 'Channel name', '', { req: true, full: true, ph: 'Hotel website, Booking.com' })}
      ${F.sel('type', 'Type', [['manual', 'Manual update'], ['webhook', 'Webhook']], 'manual')}
      ${F.text('endpoint', 'Webhook URL (https://...)', '', { full: true })}`,
    onSubmit: (d) => POST('/api/channels', d),
    afterSave: async () => { toast('Channel added'); await render(); },
  });
}

/* ---------- Reports ---------- */
page('reports', 'Reports', async () => {
  const from = UI.rep.from || addDays(S.today, -29);
  const to = UI.rep.to || S.today;
  const [rep, exps] = await Promise.all([GET(`/api/reports?from=${from}&to=${to}`), GET('/api/expenses')]);
  const t = rep.totals;
  const expTotal = sum(exps.filter((e) => e.date >= from && e.date <= to), (e) => e.amount);
  const net = t.revenue + t.extras - expTotal;
  const chart = bars(rep.days.map((d) => ({ label: `${dayNum(d.date)}`, value: d.revenue, today: d.date === S.today, title: `${fdate(d.date)}: ${d.rooms} rooms, ${money(d.revenue)}` })), (v) => (v >= 1000 ? Math.round(v / 1000) + 'k' : v));
  return `
    <div class="page-head"><div><h2>Reports</h2><p>${fdate(from)} to ${fdate(to)}</p></div>
      <div class="toolbar">
        <button class="btn ghost sm" data-act="rep-preset" data-n="7">Last 7 days</button>
        <button class="btn ghost sm" data-act="rep-preset" data-n="30">Last 30 days</button>
        <button class="btn ghost sm" data-act="rep-preset" data-n="month">This month</button>
        <input type="date" class="search-sm" style="width:160px" value="${from}" data-change="set" data-scope="rep" data-key="from">
        <input type="date" class="search-sm" style="width:160px" value="${to}" data-change="set" data-scope="rep" data-key="to">
        <button class="btn ghost" data-act="rep-csv">${ic('download')}Export CSV</button></div></div>
    <div class="grid-kpi">
      <div class="card kpi tone-teal"><div class="lbl">Occupancy</div><div class="val">${t.occupancy}%</div><div class="hint">${t.roomNights} room nights sold</div></div>
      <div class="card kpi tone-info"><div class="lbl">ADR</div><div class="val">${money(t.adr)}</div><div class="hint">Average daily rate</div></div>
      <div class="card kpi tone-gold"><div class="lbl">RevPAR</div><div class="val">${money(t.revpar)}</div><div class="hint">Revenue per available room</div></div>
      <div class="card kpi tone-ok"><div class="lbl">Room revenue</div><div class="val">${money(t.revenue)}</div><div class="hint">Extras ${money(t.extras)}</div></div>
      <div class="card kpi tone-bad"><div class="lbl">Expenses</div><div class="val">${money(expTotal)}</div><div class="hint">Recorded in this period</div></div>
      <div class="card kpi ${net >= 0 ? 'tone-ok' : 'tone-bad'}"><div class="lbl">Net (revenue + extras - expenses)</div><div class="val">${money(net)}</div><div class="hint">Before salaries unless entered as expenses</div></div>
    </div>
    <div class="cols-2">
      <div class="card"><h3>Room revenue by day</h3>${chart}</div>
      <div class="card"><h3>Booking sources</h3>${hbars(Object.entries(rep.sources).sort((a, b) => b[1] - a[1]), Object.values(rep.sources).reduce((s, v) => s + v, 0))}</div>
    </div>
    <div class="card table-card"><div style="padding:16px 20px 0"><h3>Daily detail</h3></div><div class="table-wrap"><table>
      <thead><tr><th>Date</th><th class="num-cell">Rooms sold</th><th class="num-cell">Occupancy</th><th class="num-cell">Room revenue</th></tr></thead>
      <tbody>${rep.days.map((d) => `<tr><td class="${d.date === S.today ? 'strong' : ''}">${fdate(d.date)}${d.date === S.today ? ' (today)' : ''}</td>
        <td class="num-cell">${d.rooms}</td><td class="num-cell">${d.occupancy}%</td><td class="num-cell">${money(d.revenue)}</td></tr>`).join('')}</tbody></table></div></div>`;
});

/* ---------- Staff notices ---------- */
page('notices', 'Staff notices', async () => {
  const list = (await GET('/api/notices')).sort((a, b) => (b.pinned - a.pinned) || (b.createdAt || '').localeCompare(a.createdAt || ''));
  return `
    <div class="page-head"><div><h2>Staff notices</h2><p>Messages every employee sees. Pin important ones to the dashboard.</p></div>
      <div class="toolbar"><button class="btn primary" data-act="notice-add">${ic('plus')}Post notice</button></div></div>
    <div class="grid-cards">${list.map((n) => `<div class="card" style="margin:0;${n.pinned ? 'border-top:3px solid var(--gold)' : ''}">
      <div class="list-item" style="border:0;padding:0"><div class="n" style="font-size:15px">${n.pinned ? ic('pin') : ''} ${esc(n.title)}</div>${badge(lab(n.priority), 'b-' + n.priority)}</div>
      <p style="margin:10px 0;color:var(--ink-2);white-space:pre-wrap">${esc(n.body || '')}</p>
      <div class="list-item" style="border:0;padding:0"><span class="muted small">${fdt(n.createdAt)}</span>
        <div class="row-acts">
          <button class="btn ghost sm" data-act="notice-pin" data-id="${n.id}" data-on="${n.pinned ? '0' : '1'}">${n.pinned ? 'Unpin' : 'Pin'}</button>
          <button class="icon-btn" title="Edit" data-act="notice-edit" data-id="${n.id}">${ic('edit')}</button>
          <button class="icon-btn danger-ico" title="Delete" data-act="notice-del" data-id="${n.id}">${ic('trash')}</button></div></div></div>`).join('')
      || `<div class="card" style="grid-column:1/-1">${empty('No notices yet', 'bell')}</div>`}</div>`;
});
function noticeForm(n = null) {
  openForm({
    title: n ? 'Edit notice' : 'Post notice', submit: n ? 'Save notice' : 'Post notice',
    fields: `${F.text('title', 'Title', n?.title || '', { req: true, full: true })}
      ${F.area('body', 'Message', n?.body || '')}
      ${F.sel('priority', 'Priority', optsOf('priority'), n?.priority || 'normal')}
      ${F.check('pinned', 'Pin to dashboard', n?.pinned)}`,
    onSubmit: (d) => (n ? PATCH(`/api/notices/${n.id}`, d) : POST('/api/notices', d)),
    afterSave: async () => { toast('Notice saved'); await render(); },
  });
}

/* ---------- Activity & settings ---------- */
page('activity', 'Activity log', async () => {
  const list = await GET('/api/activity');
  return `
    <div class="page-head"><div><h2>Activity log</h2><p>Who changed what, most recent first. Kept for the latest 500 actions.</p></div></div>
    <div class="card table-card"><div class="table-wrap"><table>
      <thead><tr><th>When</th><th>Action</th><th>Detail</th></tr></thead>
      <tbody>${list.map((a) => `<tr><td class="muted small" style="white-space:nowrap">${fdt(a.at)}</td><td>${badge(lab(a.action), 'b-other')}</td><td>${esc(a.detail)}</td></tr>`).join('')
        || `<tr><td colspan="3">${empty('Nothing logged yet', 'activity')}</td></tr>`}</tbody></table></div></div>`;
});
page('settings', 'Settings', async () => {
  const h = await GET('/api/hotel');
  const lp = h.leavePolicy || {};
  return `
    <div class="page-head"><div><h2>Settings</h2><p>Hotel details used across the CRM.</p></div></div>
    <div class="cols-2">
      <form class="card" data-form="settings">
        <h3>Hotel details</h3>
        <div class="form-grid">
          ${F.text('name', 'Hotel name', h.name, { req: true, full: true })}
          ${F.text('currency', 'Currency code', h.currency)}
          ${F.text('address', 'Address', h.address, { full: true })}
          ${F.text('checkInTime', 'Standard check-in time', h.checkInTime, { type: 'time' })}
          ${F.text('checkOutTime', 'Standard check-out time', h.checkOutTime, { type: 'time' })}
        </div>
        <h3 style="margin-top:18px">Leave policy (days per year)</h3>
        <div class="form-grid">
          ${F.num('casual', 'Casual leave', lp.casual)}${F.num('sick', 'Sick leave', lp.sick)}${F.num('earned', 'Earned leave', lp.earned)}
        </div>
        <div class="modal-foot" style="margin-top:14px"><button class="btn primary" type="submit">${ic('check')}Save settings</button></div>
      </form>
      <div class="card">
        <h3>Data and backup</h3>
        <p class="muted">All data is stored in one file on the server. Download a backup regularly and keep a copy off the machine.</p>
        <a class="btn ghost" href="/api/export">${ic('download')}Download backup (JSON)</a>
        <h3 style="margin-top:22px">Access</h3>
        <p class="muted">There is no per-person login yet, so anyone who can open this address can use the CRM. Keep the server on the hotel network until logins are added.</p>
      </div>
    </div>`;
});

/* ---------- generic actions ---------- */
const withEntity = async (list, id) => (await GET(`/api/${list}`)).find((x) => x.id === id);
const reloadAll = async () => { await loadRefs(); await render(); };

const ACT = {
  go: (el) => { location.hash = '#/' + el.dataset.to; },
  filter: async (el) => { const { scope, key, v } = el.dataset; UI[scope][key] = v; await render(); },
  'new-res': () => openResForm(),
  'open-res': (el) => run(() => openReservation(el.dataset.id)),
  'edit-res': (el) => openResForm({ id: el.dataset.id }),
  checkin: (el) => setResStatus(el.dataset.id, 'checked_in', 'Guest checked in. Room marked occupied.'),
  checkout: (el) => doCheckout(el.dataset.id),
  'cancel-res': (el) => confirm('Cancel this booking?') && setResStatus(el.dataset.id, 'cancelled', 'Booking cancelled'),
  'noshow-res': (el) => setResStatus(el.dataset.id, 'no_show', 'Marked as no-show'),
  'del-charge': async (el) => { await run(() => DEL(`/api/reservations/${el.dataset.id}/charges/${el.dataset.cid}`), 'Charge removed'); await reopenRes(el.dataset.id); },
  'plan-book': (el) => openResForm({ roomId: el.dataset.room, checkIn: el.dataset.date }),
  'rp-shift': async (el) => { UI.rp.from = addDays(UI.rp.from || S.today, Number(el.dataset.n)); await render(); },
  'rp-today': async () => { UI.rp.from = null; await render(); },
  'room-add': () => roomForm(),
  'room-edit': async (el) => roomForm(await withEntity('rooms', el.dataset.id)),
  'room-del': async (el) => { if (confirm('Delete this room? This cannot be undone.')) { await run(() => DEL(`/api/rooms/${el.dataset.id}`), 'Room deleted'); await reloadAll(); } },
  'rate-edit': async (el) => rateForm(await withEntity('rooms', el.dataset.id)),
  'guest-add': () => guestForm(),
  'guest-edit': async (el) => guestForm(await withEntity('guests', el.dataset.id)),
  'guest-del': async (el) => { if (confirm('Delete this guest profile? Past bookings keep the guest name.')) { await run(() => DEL(`/api/guests/${el.dataset.id}`), 'Guest deleted'); await reloadAll(); } },
  'guest-stays': async (el) => {
    const [g, stays] = await Promise.all([withEntity('guests', el.dataset.id), GET(`/api/guests/${el.dataset.id}/stays`)]);
    openModal(`${esc(g.name)}: stay history`, `${stays.length} stay(s) on record`, stays.length
      ? `<table class="mini-table"><tbody>${stays.map((s) => `<tr><td>${fdate(s.checkIn)} to ${fdate(s.checkOut)}</td><td>Room ${esc(s.roomNumber)}</td>
          <td>${sbadge(s.status)}</td><td class="num-cell">${money(s.balance > 0 ? s.balance : 0)} due</td>
          <td><button class="btn ghost sm" data-act="open-res" data-id="${s.id}">Open</button></td></tr>`).join('')}</tbody></table>`
      : empty('No stays yet', 'calendar'), true);
  },
  'task-add': (el) => taskForm(null, el.dataset.cat || null),
  'task-edit': async (el) => taskForm(await withEntity('tasks', el.dataset.id)),
  'task-del': async (el) => { if (confirm('Delete this task?')) { await run(() => DEL(`/api/tasks/${el.dataset.id}`), 'Task deleted'); await render(); } },
  'task-move': async (el) => { await run(() => PATCH(`/api/tasks/${el.dataset.id}`, { status: el.dataset.to })); await render(); },
  'inv-add': () => inventoryForm(),
  'inv-edit': async (el) => inventoryForm(await withEntity('inventory', el.dataset.id)),
  'inv-del': async (el) => { if (confirm('Delete this item?')) { await run(() => DEL(`/api/inventory/${el.dataset.id}`), 'Item deleted'); await render(); } },
  'inv-adj': async (el) => { await run(() => POST(`/api/inventory/${el.dataset.id}/adjust`, { delta: Number(el.dataset.delta) })); await render(); },
  'emp-add': () => employeeForm(),
  'emp-edit': async (el) => employeeForm(await withEntity('employees', el.dataset.id)),
  'emp-toggle': async (el) => {
    const on = el.dataset.active === '1';
    if (!on && !confirm('Deactivate this employee? Their history is kept.')) return;
    await run(() => PATCH(`/api/employees/${el.dataset.id}`, { active: on }), on ? 'Employee reactivated' : 'Employee deactivated');
    await reloadAll();
  },
  clock: async (el) => { await run(() => POST('/api/attendance/clock', { employeeId: el.dataset.id, action: el.dataset.action }), el.dataset.action === 'in' ? 'Clocked in' : 'Clocked out'); await render(); },
  'att-manual': () => attendanceForm(),
  'att-del': async (el) => { if (confirm('Delete this punch?')) { await run(() => DEL(`/api/attendance/${el.dataset.id}`), 'Punch deleted'); await render(); } },
  'shift-week': async (el) => {
    const n = Number(el.dataset.n);
    UI.shift.week = n === 0 ? null : addDays(UI.shift.week || mondayOf(S.today), n);
    await render();
  },
  'leave-add': () => leaveForm(),
  'leave-set': async (el) => { await run(() => PATCH(`/api/leaves/${el.dataset.id}`, { status: el.dataset.status }), `Leave ${el.dataset.status}`); await render(); },
  'leave-del': async (el) => { if (confirm('Delete this leave request?')) { await run(() => DEL(`/api/leaves/${el.dataset.id}`), 'Leave deleted'); await render(); } },
  'pay-csv': async () => {
    const month = UI.pay.month || S.today.slice(0, 7);
    const p = await GET(`/api/payroll?month=${month}`);
    downloadCSV(`payroll-${month}.csv`, ['Employee', 'Department', 'Days present', 'Hours', 'Rate per hour', 'Paid leave days', 'Unpaid leave days', 'Gross', 'Deduction', 'Net'],
      p.rows.map((r) => [r.name, r.department, r.daysPresent, r.hours, r.hourlyRate, r.paidLeaveDays, r.unpaidLeaveDays, r.gross, r.deduction, r.net]));
  },
  'exp-add': () => expenseForm(),
  'exp-edit': async (el) => expenseForm(await withEntity('expenses', el.dataset.id)),
  'exp-del': async (el) => { if (confirm('Delete this expense?')) { await run(() => DEL(`/api/expenses/${el.dataset.id}`), 'Expense deleted'); await render(); } },
  'rep-preset': async (el) => {
    const v = el.dataset.n;
    if (v === 'month') { UI.rep.from = S.today.slice(0, 8) + '01'; UI.rep.to = S.today; }
    else { UI.rep.from = addDays(S.today, -(Number(v) - 1)); UI.rep.to = S.today; }
    await render();
  },
  'rep-csv': async () => {
    const from = UI.rep.from || addDays(S.today, -29);
    const to = UI.rep.to || S.today;
    const rep = await GET(`/api/reports?from=${from}&to=${to}`);
    downloadCSV(`report-${from}-to-${to}.csv`, ['Date', 'Rooms sold', 'Occupancy %', 'Room revenue'],
      rep.days.map((d) => [d.date, d.rooms, d.occupancy, d.revenue]));
  },
  'ch-add': () => channelForm(),
  'ch-toggle': async (el) => { await run(() => PATCH(`/api/channels/${el.dataset.id}`, { enabled: el.dataset.on === '1' })); await render(); },
  'ch-del': async (el) => { if (confirm('Remove this channel?')) { await run(() => DEL(`/api/channels/${el.dataset.id}`), 'Channel removed'); await render(); } },
  'notice-add': () => noticeForm(),
  'notice-edit': async (el) => noticeForm(await withEntity('notices', el.dataset.id)),
  'notice-del': async (el) => { if (confirm('Delete this notice?')) { await run(() => DEL(`/api/notices/${el.dataset.id}`), 'Notice deleted'); await render(); } },
  'notice-pin': async (el) => { await run(() => PATCH(`/api/notices/${el.dataset.id}`, { pinned: el.dataset.on === '1' })); await render(); },
  'plan-today': () => ACT['rp-today'](),
};

const CHANGE = {
  set: async (el) => {
    const v = el.type === 'checkbox' ? el.checked : el.value;
    const { scope, key } = el.dataset;
    UI[scope][key] = scope === 'rp' && key === 'days' ? Number(v) : v;
    await render();
  },
  'room-status': async (el) => {
    await run(() => PATCH(`/api/rooms/${el.dataset.id}`, { status: el.value }), `Room set to ${lab(el.value)}`);
    await render();
  },
  shift: async (el) => {
    if (!el.value) return;
    await run(() => POST('/api/shifts', { employeeId: el.dataset.emp, date: el.dataset.date, shift: el.value }), 'Shift saved');
  },
};

const FORMS = {
  async charge(f) {
    const d = readForm(f);
    await run(() => POST(`/api/reservations/${f.dataset.id}/charges`, d), 'Charge added');
    await reopenRes(f.dataset.id);
  },
  async payment(f) {
    const d = readForm(f);
    await run(() => POST(`/api/reservations/${f.dataset.id}/payments`, d), 'Payment recorded');
    await reopenRes(f.dataset.id);
  },
  async settings(f) {
    const d = readForm(f);
    const h = await run(() => PATCH('/api/hotel', {
      name: d.name, currency: d.currency, address: d.address, checkInTime: d.checkInTime, checkOutTime: d.checkOutTime,
      leavePolicy: { casual: d.casual, sick: d.sick, earned: d.earned },
    }), 'Settings saved');
    if (h && typeof h === 'object') { S.hotel = h; applyBrand(); }
    await render();
  },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (el && ACT[el.dataset.act]) { ACT[el.dataset.act](el, e); return; }
  if (e.target.matches('[data-overlay]') || e.target.closest('[data-close]')) closeModal();
});
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (el && CHANGE[el.dataset.change]) CHANGE[el.dataset.change](el, e);
});
document.addEventListener('input', (e) => {
  const el = e.target.closest('[data-input]');
  if (!el) return;
  UI[el.dataset.scope][el.dataset.key] = el.value;
  UI.focus = el.id;
  render();
});
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (!f.dataset.form || !FORMS[f.dataset.form]) return;
  e.preventDefault();
  const btn = f.querySelector('button[type=submit]');
  if (btn) btn.disabled = true;
  FORMS[f.dataset.form](f).catch((err) => toast(err.message, true)).finally(() => { if (btn) btn.disabled = false; });
});

/* global search: Enter in the top bar */
$('#gsearch').addEventListener('keydown', async (e) => {
  if (e.key !== 'Enter') return;
  const q = e.target.value.trim();
  if (!q) return;
  const r = await run(() => GET(`/api/search?q=${encodeURIComponent(q)}`));
  if (!r) return;
  const sec = (title, rows) => rows.length ? `<div class="section-title">${title}</div>${rows.join('')}` : '';
  openModal(`Results for "${esc(q)}"`, `${r.guests.length} guests · ${r.reservations.length} bookings · ${r.employees.length} staff`,
    sec('Guests', r.guests.map((g) => `<div class="list-item"><div class="person">${avatar(g.name)}<div><div class="n">${esc(g.name)}</div><div class="s">${esc(g.phone || g.email || '')}</div></div></div>
      <button class="btn ghost sm" data-act="guest-edit" data-id="${g.id}">Open</button></div>`)) +
    sec('Bookings', r.reservations.map((x) => `<div class="list-item"><div><div class="n">${esc(x.guestName)}</div><div class="s">Room ${esc(x.roomNumber)} · ${fdate(x.checkIn)} · ${esc(lab(x.status))}</div></div>
      <button class="btn ghost sm" data-act="open-res" data-id="${x.id}">Open</button></div>`)) +
    sec('Staff', r.employees.map((x) => `<div class="list-item"><div><div class="n">${esc(x.name)}</div><div class="s">${esc(x.department)}</div></div>
      <button class="btn ghost sm" data-act="emp-edit" data-id="${x.id}">Open</button></div>`)) +
    (!r.guests.length && !r.reservations.length && !r.employees.length ? empty('Nothing matches that search', 'search') : ''), true);
});

/* ---------- boot ---------- */
async function loadMeta() {
  S.meta = await GET('/api/meta');
  S.enums = S.meta.enums;
  S.hotel = S.meta.hotel;
  S.today = S.meta.today;
}
async function boot() {
  try {
    await loadMeta();
    await loadRefs();
  } catch (e) {
    $('#app').innerHTML = `<div class="card">${empty('Could not reach the Hotel CRM server: ' + e.message, 'alert')}</div>`;
    return;
  }
  renderNav();
  applyBrand();
  window.addEventListener('hashchange', render);
  if (!location.hash) location.hash = '#/dashboard';
  else render();
  // Keep every open screen fresh so staff see each other's changes without reloading.
  setInterval(async () => {
    if (document.hidden || modalRoot().innerHTML) return;
    const a = document.activeElement;
    if (a && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) return;
    try { await loadMeta(); applyBrand(); } catch { return; }
    render();
  }, 30000);
}
boot();
})();
