// Hotel CRM v2 - Cloudflare Pages Function
// Database: Cloudflare D1 (binding: DB)

// ---------- constants ----------
const E = {
  resStatus: ['enquiry', 'confirmed', 'checked_in', 'checked_out', 'cancelled', 'no_show'],
  roomStatus: ['clean', 'dirty', 'occupied', 'maintenance'],
  taskStatus: ['open', 'in_progress', 'done'],
  priority: ['low', 'normal', 'high', 'urgent'],
  taskCategory: ['housekeeping', 'maintenance', 'front_desk', 'kitchen', 'other'],
  department: ['Management', 'Front Desk', 'Housekeeping', 'Maintenance', 'Kitchen', 'Sales', 'Accounts', 'Security'],
  shift: ['morning', 'evening', 'night', 'off'],
  leaveType: ['casual', 'sick', 'earned', 'unpaid'],
  leaveStatus: ['pending', 'approved', 'rejected'],
  payMethod: ['cash', 'card', 'upi', 'bank'],
  source: ['direct', 'website', 'ota', 'phone', 'walk-in', 'agent'],
  expCategory: ['rent', 'utilities', 'supplies', 'repairs', 'salary', 'food', 'marketing', 'other'],
  invCategory: ['linen', 'toiletries', 'food', 'beverage', 'cleaning', 'stationery', 'other'],
};
const BOOKED = ['confirmed', 'checked_in', 'checked_out']; // counts toward occupancy
const ACTIVE_RES = ['enquiry', 'confirmed', 'checked_in']; // blocks a room
const COLLS = ['rooms', 'channels', 'guests', 'reservations', 'employees', 'attendance', 'leaves', 'shifts', 'tasks', 'inventory', 'priceHistory', 'activity', 'expenses', 'notices'];
const DEFAULT_HOTEL = {
  name: 'Hotel CRM', currency: 'INR', address: '', checkInTime: '14:00', checkOutTime: '11:00',
  leavePolicy: { casual: 12, sick: 6, earned: 15 },
};

// ---------- utilities ----------
class HttpError extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}
const id = () => crypto.randomUUID();
const nowISO = () => new Date().toISOString();
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const addDays = (ds, n) => { const d = new Date(ds + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const nightsOf = (a, b) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 86400000));
function datesBetween(a, b) { const out = []; if (a > b) return out; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; }
const empName = (eid) => (db.employees.find((e) => e.id === eid) || {}).name || 'Unknown';


const DATA_ID = 1;
let db;
let responseForRequest = null;
let requestQueue = Promise.resolve();

function ensure(d) {
  d.hotel = { ...DEFAULT_HOTEL, ...(d.hotel || {}) };
  d.hotel.leavePolicy = { ...DEFAULT_HOTEL.leavePolicy, ...(d.hotel.leavePolicy || {}) };
  for (const c of COLLS) if (!Array.isArray(d[c])) d[c] = [];
  for (const r of d.reservations) { r.charges = r.charges || []; r.payments = r.payments || []; }
  return d;
}

function seed() {
  const mkRoom = (number, type, floor, baseRate, status = 'clean') => ({ id: crypto.randomUUID(), number, type, floor, baseRate, status, amenities: '' });
  const mkEmp = (name, department, designation, hourlyRate) => ({ id: crypto.randomUUID(), name, department, designation, phone: '', email: '', hourlyRate, joined: today(), active: true, address: '', emergencyContact: '', notes: '', createdAt: nowISO() });
  const employees = [
    mkEmp('Admin Manager', 'Management', 'General Manager', 1000),
    mkEmp('Ravi Kumar', 'Front Desk', 'Receptionist', 250),
    mkEmp('Priya Shah', 'Housekeeping', 'Supervisor', 200),
    mkEmp('Arjun Mehta', 'Maintenance', 'Technician', 220),
    mkEmp('Sunita Devi', 'Kitchen', 'Chef', 300),
  ];
  return ensure({
    hotel: { ...DEFAULT_HOTEL },
    rooms: [
      mkRoom('101', 'Standard', 1, 2500), mkRoom('102', 'Standard', 1, 2500), mkRoom('103', 'Standard', 1, 2500),
      mkRoom('201', 'Deluxe', 2, 4000), mkRoom('202', 'Deluxe', 2, 4000, 'dirty'), mkRoom('203', 'Deluxe', 2, 4000, 'maintenance'),
      mkRoom('301', 'Suite', 3, 7500), mkRoom('302', 'Suite', 3, 7500),
    ],
    channels: [{ id: crypto.randomUUID(), name: 'Hotel website', type: 'manual', endpoint: '', enabled: true }],
    employees,
    inventory: [
      { id: crypto.randomUUID(), name: 'Bath towels', category: 'linen', unit: 'pcs', qty: 40, reorderAt: 20, cost: 350, createdAt: nowISO() },
      { id: crypto.randomUUID(), name: 'Shampoo sachets', category: 'toiletries', unit: 'pcs', qty: 12, reorderAt: 30, cost: 8, createdAt: nowISO() },
      { id: crypto.randomUUID(), name: 'Bottled water', category: 'beverage', unit: 'bottles', qty: 96, reorderAt: 48, cost: 20, createdAt: nowISO() },
    ],
    tasks: [
      { id: crypto.randomUUID(), title: 'Fix AC in room 203', category: 'maintenance', priority: 'high', roomNumber: '203', assigneeId: employees[3].id, due: today(), status: 'open', notes: '', createdAt: nowISO() },
      { id: crypto.randomUUID(), title: 'Deep clean room 202', category: 'housekeeping', priority: 'normal', roomNumber: '202', assigneeId: employees[2].id, due: today(), status: 'in_progress', notes: '', createdAt: nowISO() },
    ],
  });
}

async function loadFromD1(DB) {
  const row = await DB.prepare('SELECT data FROM crm_state WHERE id = ?').bind(DATA_ID).first();
  if (row && row.data) return ensure(JSON.parse(row.data));
  const initial = seed();
  await DB.prepare('INSERT INTO crm_state (id, data) VALUES (?, ?)').bind(DATA_ID, JSON.stringify(initial)).run();
  return initial;
}
async function persistToD1(DB) {
  await DB.prepare('UPDATE crm_state SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
    .bind(JSON.stringify(db), DATA_ID).run();
}

// Existing route handlers call save(); persistence happens once after each request.
function save() {}

function log(action, detail) {
  db.activity.unshift({ id: id(), at: nowISO(), action, detail });
  db.activity = db.activity.slice(0, 500);
}


// ---------- Fetch API helpers ----------
function send(res, status, body, type = 'application/json', extra = {}) {
  const payload = type === 'application/json' ? JSON.stringify(body) : body;
  responseForRequest = new Response(payload, {
    status,
    headers: { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra },
  });
  return responseForRequest;
}
const ok = (res, body) => send(res, 200, body);
const find = (name, recId) => {
  const r = db[name].find((x) => x.id === recId);
  if (!r) throw new HttpError(404, 'Record not found');
  return r;
};
async function readBody(req) {
  try {
    const raw = await req.text();
    if (!raw) return {};
    if (raw.length > 2e6) throw new HttpError(413, 'Body too large');
    return JSON.parse(raw);
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, 'Invalid JSON');
  }
}

// ---------- validation ----------
const SPEC = {
  rooms: { fields: { number: 'str', type: 'str', floor: 'num', baseRate: 'num', status: E.roomStatus, amenities: 'str' }, required: ['number'] },
  guests: { fields: { name: 'str', phone: 'str', email: 'str', nationality: 'str', idType: 'str', idNumber: 'str', address: 'str', vip: 'bool', notes: 'str' }, required: ['name'] },
  employees: { fields: { name: 'str', department: E.department, designation: 'str', phone: 'str', email: 'str', hourlyRate: 'num', joined: 'date', active: 'bool', address: 'str', emergencyContact: 'str', notes: 'str' }, required: ['name'] },
  tasks: { fields: { title: 'str', category: E.taskCategory, priority: E.priority, roomNumber: 'str', assigneeId: 'str', due: 'date', status: E.taskStatus, notes: 'str' }, required: ['title'] },
  inventory: { fields: { name: 'str', category: E.invCategory, unit: 'str', qty: 'num', reorderAt: 'num', cost: 'num' }, required: ['name'] },
  expenses: { fields: { date: 'date', category: E.expCategory, description: 'str', vendor: 'str', amount: 'num' }, required: ['date', 'amount'] },
  notices: { fields: { title: 'str', body: 'str', priority: E.priority, pinned: 'bool' }, required: ['title'] },
  leaves: { fields: { employeeId: 'str', type: E.leaveType, from: 'date', to: 'date', reason: 'str', status: E.leaveStatus }, required: ['employeeId', 'from', 'to'] },
};
const DEFAULTS_NEW = {
  guests: { vip: false }, employees: { active: true }, tasks: { status: 'open', priority: 'normal', category: 'other' },
  inventory: { qty: 0, reorderAt: 0 }, leaves: { status: 'pending' }, expenses: { category: 'other' }, notices: { priority: 'normal', pinned: false },
};

function clean(spec, b, isNew) {
  const out = {};
  for (const [k, t] of Object.entries(spec.fields)) {
    const v = b[k];
    if (v === undefined) continue;
    if (Array.isArray(t)) { if (!t.includes(v)) throw new HttpError(400, `Invalid ${k}`); out[k] = v; continue; }
    if (t === 'num') {
      if (v === '' || v === null) continue;
      const n = Number(v);
      if (!isFinite(n) || n < 0) throw new HttpError(400, `${k} must be a number, 0 or more`);
      out[k] = n; continue;
    }
    if (t === 'bool') { out[k] = !!v; continue; }
    if (t === 'date') {
      if (!v) { out[k] = null; continue; }
      if (!isDate(v)) throw new HttpError(400, `${k} must be a date (YYYY-MM-DD)`);
      out[k] = v; continue;
    }
    out[k] = String(v).trim().slice(0, 500);
  }
  if (isNew) for (const r of spec.required || []) if (!out[r]) throw new HttpError(400, `${r} is required`);
  return out;
}
function validDates(ci, co) {
  if (!isDate(ci) || !isDate(co)) throw new HttpError(400, 'Check-in and check-out dates are required');
  if (co <= ci) throw new HttpError(400, 'Check-out must be after check-in');
}
function clashes(roomId, ci, co, exceptId) {
  return db.reservations.some((r) => r.roomId === roomId && r.id !== exceptId && ACTIVE_RES.includes(r.status) && r.checkIn < co && ci < r.checkOut);
}
function enrich(r) {
  const nights = nightsOf(r.checkIn, r.checkOut);
  const roomCharges = (r.rate || 0) * nights;
  const extras = (r.charges || []).reduce((s, c) => s + c.amount, 0);
  const paid = (r.payments || []).reduce((s, p) => s + p.amount, 0);
  return { ...r, nights, roomCharges, extras, paid, balance: roomCharges + extras - paid };
}
function dayStats(d) {
  const booked = db.reservations.filter((r) => BOOKED.includes(r.status) && r.checkIn <= d && d < r.checkOut);
  return {
    date: d,
    rooms: booked.length,
    occupancy: db.rooms.length ? Math.round((booked.length / db.rooms.length) * 100) : 0,
    revenue: booked.reduce((s, r) => s + (r.rate || 0), 0),
  };
}

// ---------- router ----------
const routes = [];
function route(method, pattern, handler) {
  const keys = [];
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '$');
  routes.push({ method, re, keys, handler });
}

// Generic CRUD for simple collections. Soft delete keeps history (employees).
function crud(name, soft = false) {
  const spec = SPEC[name];
  const labelOf = (r) => r.name || r.title || r.number || r.id;
  route('GET', `/api/${name}`, (req, res) => ok(res, db[name]));
  route('POST', `/api/${name}`, async (req, res) => {
    const b = await readBody(req);
    const rec = { id: id(), ...(DEFAULTS_NEW[name] || {}), ...clean(spec, b, true), createdAt: nowISO() };
    db[name].push(rec);
    log(`${name}.add`, labelOf(rec));
    save();
    ok(res, rec);
  });
  route('PATCH', `/api/${name}/:id`, async (req, res, p) => {
    const rec = find(name, p.id);
    const b = await readBody(req);
    Object.assign(rec, clean(spec, b, false));
    log(`${name}.update`, labelOf(rec));
    save();
    ok(res, rec);
  });
  route('DELETE', `/api/${name}/:id`, (req, res, p) => {
    const rec = find(name, p.id);
    if (soft) rec.active = false;
    else db[name] = db[name].filter((x) => x !== rec);
    log(`${name}.delete`, labelOf(rec));
    save();
    ok(res, soft ? rec : { ok: true });
  });
}

// ---------- meta / hotel ----------
route('GET', '/api/meta', (req, res) => ok(res, { enums: E, hotel: db.hotel, today: today() }));
route('GET', '/api/hotel', (req, res) => ok(res, db.hotel));
route('PATCH', '/api/hotel', async (req, res) => {
  const b = await readBody(req);
  const h = db.hotel;
  if (b.name !== undefined) h.name = String(b.name).trim().slice(0, 100) || h.name;
  if (b.currency !== undefined) h.currency = String(b.currency).trim().slice(0, 5) || h.currency;
  if (b.address !== undefined) h.address = String(b.address).trim().slice(0, 300);
  if (b.checkInTime !== undefined) h.checkInTime = String(b.checkInTime);
  if (b.checkOutTime !== undefined) h.checkOutTime = String(b.checkOutTime);
  if (b.leavePolicy) for (const k of ['casual', 'sick', 'earned']) if (b.leavePolicy[k] !== undefined) h.leavePolicy[k] = Math.max(0, Number(b.leavePolicy[k]) || 0);
  log('hotel.update', 'Hotel settings changed');
  save();
  ok(res, h);
});
route('GET', '/api/activity', (req, res) => ok(res, db.activity.slice(0, 500)));
route('GET', '/api/export', (req, res) => send(res, 200, JSON.stringify(db, null, 2), 'application/json', { 'Content-Disposition': 'attachment; filename="hotel-crm-backup.json"' }));

// ---------- dashboard & search ----------
route('GET', '/api/dashboard', (req, res) => {
  const t = today();
  const inHouse = db.reservations.filter((r) => r.status === 'checked_in').map(enrich);
  const arrivals = db.reservations.filter((r) => r.checkIn === t && ['enquiry', 'confirmed'].includes(r.status)).map(enrich);
  const departures = db.reservations.filter((r) => r.checkOut === t && r.status === 'checked_in').map(enrich);
  const tonight = dayStats(t);
  const series = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map((i) => dayStats(addDays(t, i)));
  ok(res, {
    date: t,
    roomsTotal: db.rooms.length,
    inHouseCount: inHouse.length,
    occupancyPct: tonight.occupancy,
    revenueTonight: tonight.revenue,
    arrivals, departures, series,
    onDuty: db.attendance.filter((a) => a.date === t && !a.out).map((a) => ({ ...a, name: empName(a.employeeId) })),
    overdueTasks: db.tasks.filter((x) => x.status !== 'done' && x.due && x.due < t).length,
    urgentTasks: db.tasks.filter((x) => x.status !== 'done' && (x.priority === 'urgent' || x.priority === 'high')).slice(0, 8),
    lowStock: db.inventory.filter((i) => i.qty <= i.reorderAt),
    pendingLeaves: db.leaves.filter((l) => l.status === 'pending').length,
    outstanding: inHouse.reduce((s, r) => s + Math.max(0, r.balance), 0),
    openTasks: db.tasks.filter((x) => x.status !== 'done').length,
    activeEmployees: db.employees.filter((e) => e.active).length,
    recentActivity: db.activity.slice(0, 12),
  });
});

route('GET', '/api/search', (req, res, p, url) => {
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  if (!q) return ok(res, { guests: [], reservations: [], employees: [] });
  const hit = (s) => String(s || '').toLowerCase().includes(q);
  ok(res, {
    guests: db.guests.filter((g) => hit(g.name) || hit(g.phone) || hit(g.email)).slice(0, 10),
    reservations: db.reservations.filter((r) => hit(r.guestName) || hit(r.roomNumber) || hit(r.checkIn)).slice(0, 10).map(enrich),
    employees: db.employees.filter((e) => hit(e.name) || hit(e.department)).slice(0, 10),
  });
});

// ---------- rooms ----------
const pushed = [];
async function pushRate(room, oldRate, newRate) {
  const results = [];
  for (const ch of db.channels.filter((c) => c.enabled)) {
    const entry = { channel: ch.name, type: ch.type, at: nowISO(), ok: true, message: '' };
    if (ch.type === 'webhook') {
      try {
        const r = await fetch(ch.endpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomNumber: room.number, roomType: room.type, oldRate, newRate, changedAt: entry.at }),
          signal: AbortSignal.timeout(8000),
        });
        entry.ok = r.ok; entry.message = `HTTP ${r.status}`;
      } catch (e) { entry.ok = false; entry.message = e.message; }
    } else entry.message = 'Logged for manual update on the website';
    results.push(entry);
  }
  return results;
}

route('GET', '/api/rooms', (req, res) => ok(res, db.rooms));
route('POST', '/api/rooms', async (req, res) => {
  const b = await readBody(req);
  const data = clean(SPEC.rooms, b, true);
  if (db.rooms.some((r) => r.number === data.number)) throw new HttpError(400, 'Room number already exists');
  const room = { id: id(), status: 'clean', amenities: '', baseRate: 0, ...data };
  db.rooms.push(room);
  log('room.add', `Added room ${room.number}`);
  save();
  ok(res, room);
});
route('PATCH', '/api/rooms/:id', async (req, res, p) => {
  const room = find('rooms', p.id);
  const b = await readBody(req);
  const data = clean(SPEC.rooms, b, false);
  if (data.number && data.number !== room.number && db.rooms.some((r) => r.number === data.number)) throw new HttpError(400, 'Room number already exists');
  let push = [];
  if (data.baseRate !== undefined && data.baseRate !== room.baseRate) {
    const oldRate = room.baseRate;
    room.baseRate = data.baseRate;
    db.priceHistory.unshift({ id: id(), at: nowISO(), roomId: room.id, roomNumber: room.number, oldRate, newRate: data.baseRate, by: String(b.by || 'staff').slice(0, 60) });
    db.priceHistory = db.priceHistory.slice(0, 1000);
    log('rate.change', `Room ${room.number}: ${oldRate} → ${data.baseRate}`);
    push = await pushRate(room, oldRate, data.baseRate);
  }
  delete data.baseRate;
  if (data.status && data.status !== room.status) log('room.status', `Room ${room.number} → ${data.status}`);
  Object.assign(room, data);
  save();
  ok(res, { room, pushed: push });
});
route('DELETE', '/api/rooms/:id', (req, res, p) => {
  const room = find('rooms', p.id);
  if (db.reservations.some((r) => r.roomId === room.id && ACTIVE_RES.includes(r.status))) throw new HttpError(400, 'Room has active bookings');
  db.rooms = db.rooms.filter((r) => r !== room);
  log('room.delete', `Removed room ${room.number}`);
  save();
  ok(res, { ok: true });
});
route('GET', '/api/price-history', (req, res) => ok(res, db.priceHistory.slice(0, 200)));

// ---------- channels ----------
route('GET', '/api/channels', (req, res) => ok(res, db.channels));
route('POST', '/api/channels', async (req, res) => {
  const b = await readBody(req);
  const name = String(b.name || '').trim().slice(0, 60);
  if (!name) throw new HttpError(400, 'Name required');
  const type = b.type === 'webhook' ? 'webhook' : 'manual';
  const endpoint = String(b.endpoint || '').trim().slice(0, 300);
  if (type === 'webhook' && !/^https?:\/\//.test(endpoint)) throw new HttpError(400, 'Webhook needs an http(s) URL');
  const ch = { id: id(), name, type, endpoint, enabled: true };
  db.channels.push(ch);
  log('channel.add', `Added channel ${name}`);
  save();
  ok(res, ch);
});
route('PATCH', '/api/channels/:id', async (req, res, p) => {
  const ch = find('channels', p.id);
  const b = await readBody(req);
  if (typeof b.enabled === 'boolean') ch.enabled = b.enabled;
  save();
  ok(res, ch);
});
route('DELETE', '/api/channels/:id', (req, res, p) => {
  db.channels = db.channels.filter((c) => c.id !== p.id);
  log('channel.delete', 'Removed channel');
  save();
  ok(res, { ok: true });
});

// ---------- guests ----------
crud('guests');
route('GET', '/api/guests/:id/stays', (req, res, p) => {
  find('guests', p.id);
  ok(res, db.reservations.filter((r) => r.guestId === p.id).map(enrich).reverse());
});

// ---------- reservations ----------
route('GET', '/api/reservations', (req, res) => ok(res, db.reservations.map(enrich)));
route('GET', '/api/reservations/:id', (req, res, p) => ok(res, enrich(find('reservations', p.id))));
route('POST', '/api/reservations', async (req, res) => {
  const b = await readBody(req);
  const room = find('rooms', b.roomId);
  validDates(b.checkIn, b.checkOut);
  if (clashes(room.id, b.checkIn, b.checkOut)) throw new HttpError(400, `Room ${room.number} is already booked for those dates`);
  const guest = b.guestId ? find('guests', b.guestId) : null;
  const rate = b.rate !== undefined && b.rate !== '' ? Number(b.rate) : room.baseRate;
  if (!(rate >= 0)) throw new HttpError(400, 'Invalid rate');
  const r = {
    id: id(), roomId: room.id, roomNumber: room.number, roomType: room.type,
    guestId: guest ? guest.id : null,
    guestName: guest ? guest.name : (String(b.guestName || '').trim().slice(0, 100) || 'Walk-in'),
    checkIn: b.checkIn, checkOut: b.checkOut, rate,
    source: E.source.includes(b.source) ? b.source : 'direct',
    status: b.status === 'enquiry' ? 'enquiry' : 'confirmed',
    adults: Math.max(1, Number(b.adults) || 1),
    notes: String(b.notes || '').slice(0, 500),
    charges: [], payments: [], createdAt: nowISO(),
  };
  db.reservations.push(r);
  log('reservation.add', `${r.guestName} · room ${room.number} · ${b.checkIn} to ${b.checkOut}`);
  save();
  ok(res, enrich(r));
});
route('PATCH', '/api/reservations/:id', async (req, res, p) => {
  const r = find('reservations', p.id);
  const b = await readBody(req);
  const room = db.rooms.find((x) => x.id === r.roomId);
  const ci = b.checkIn ?? r.checkIn;
  const co = b.checkOut ?? r.checkOut;
  if (b.checkIn !== undefined || b.checkOut !== undefined) {
    validDates(ci, co);
    if (ACTIVE_RES.includes(r.status) && clashes(r.roomId, ci, co, r.id)) throw new HttpError(400, 'Room is already booked for the new dates');
    r.checkIn = ci; r.checkOut = co;
  }
  if (b.rate !== undefined && b.rate !== '') {
    const v = Number(b.rate);
    if (!(v >= 0)) throw new HttpError(400, 'Invalid rate');
    r.rate = v;
  }
  if (b.notes !== undefined) r.notes = String(b.notes).slice(0, 500);
  if (b.status !== undefined && b.status !== r.status) {
    if (!E.resStatus.includes(b.status)) throw new HttpError(400, 'Invalid status');
    if (b.status === 'checked_in') {
      if (!['enquiry', 'confirmed'].includes(r.status)) throw new HttpError(400, 'Only enquiries and confirmed bookings can be checked in');
      if (room && room.status === 'maintenance') throw new HttpError(400, `Room ${room.number} is under maintenance`);
      if (room) room.status = 'occupied';
    }
    if (b.status === 'checked_out') {
      const bal = enrich(r).balance;
      if (bal > 0 && !b.force) throw new HttpError(400, `Balance of ${bal} is still due. Collect payment first.`);
      if (room) room.status = 'dirty';
    }
    if (['cancelled', 'no_show'].includes(b.status) && r.status === 'checked_in') throw new HttpError(400, 'Check the guest out instead');
    r.status = b.status;
    log('reservation.status', `${r.guestName}: ${b.status}`);
  }
  save();
  ok(res, enrich(r));
});
route('POST', '/api/reservations/:id/charges', async (req, res, p) => {
  const r = find('reservations', p.id);
  const b = await readBody(req);
  const amount = Number(b.amount);
  if (!(amount > 0)) throw new HttpError(400, 'Amount must be more than 0');
  const description = String(b.description || '').trim().slice(0, 120);
  if (!description) throw new HttpError(400, 'Description required');
  r.charges.push({ id: id(), description, amount, at: nowISO() });
  log('charge.add', `${r.guestName}: ${description} (${amount})`);
  save();
  ok(res, enrich(r));
});
route('DELETE', '/api/reservations/:id/charges/:cid', (req, res, p) => {
  const r = find('reservations', p.id);
  r.charges = r.charges.filter((c) => c.id !== p.cid);
  save();
  ok(res, enrich(r));
});
route('POST', '/api/reservations/:id/payments', async (req, res, p) => {
  const r = find('reservations', p.id);
  const b = await readBody(req);
  const amount = Number(b.amount);
  if (!(amount > 0)) throw new HttpError(400, 'Amount must be more than 0');
  const method = E.payMethod.includes(b.method) ? b.method : 'cash';
  r.payments.push({ id: id(), amount, method, at: nowISO() });
  log('payment.add', `${r.guestName}: received ${amount} by ${method}`);
  save();
  ok(res, enrich(r));
});

// ---------- employees ----------
crud('employees', true);

// ---------- attendance ----------
route('GET', '/api/attendance', (req, res) => ok(res, db.attendance));
route('POST', '/api/attendance/clock', async (req, res) => {
  const b = await readBody(req);
  const emp = find('employees', b.employeeId);
  const open = db.attendance.find((a) => a.employeeId === emp.id && !a.out);
  if (b.action === 'in') {
    if (open) throw new HttpError(400, `${emp.name} is already clocked in`);
    const rec = { id: id(), employeeId: emp.id, date: today(), in: nowISO(), out: null };
    db.attendance.push(rec);
    log('attendance.in', `${emp.name} clocked in`);
    save();
    return ok(res, rec);
  }
  if (b.action === 'out') {
    if (!open) throw new HttpError(400, `${emp.name} is not clocked in`);
    open.out = nowISO();
    log('attendance.out', `${emp.name} clocked out`);
    save();
    return ok(res, open);
  }
  throw new HttpError(400, 'action must be in or out');
});
route('POST', '/api/attendance', async (req, res) => {
  // manual entry, e.g. a forgotten clock-in
  const b = await readBody(req);
  const emp = find('employees', b.employeeId);
  if (!isDate(b.date)) throw new HttpError(400, 'Date required');
  const inT = Date.parse(b.in), outT = b.out ? Date.parse(b.out) : null;
  if (isNaN(inT)) throw new HttpError(400, 'Clock-in time required');
  if (outT !== null && (isNaN(outT) || outT <= inT)) throw new HttpError(400, 'Clock-out must be after clock-in');
  const rec = { id: id(), employeeId: emp.id, date: b.date, in: new Date(inT).toISOString(), out: outT ? new Date(outT).toISOString() : null, manual: true };
  db.attendance.push(rec);
  log('attendance.manual', `Manual entry for ${emp.name}`);
  save();
  ok(res, rec);
});
route('PATCH', '/api/attendance/:id', async (req, res, p) => {
  const rec = find('attendance', p.id);
  const b = await readBody(req);
  if (b.in !== undefined) { const t = Date.parse(b.in); if (isNaN(t)) throw new HttpError(400, 'Invalid clock-in'); rec.in = new Date(t).toISOString(); }
  if (b.out !== undefined) {
    if (!b.out) rec.out = null;
    else { const t = Date.parse(b.out); if (isNaN(t) || t <= Date.parse(rec.in)) throw new HttpError(400, 'Clock-out must be after clock-in'); rec.out = new Date(t).toISOString(); }
  }
  rec.manual = true;
  log('attendance.edit', `Corrected attendance for ${empName(rec.employeeId)}`);
  save();
  ok(res, rec);
});
route('DELETE', '/api/attendance/:id', (req, res, p) => {
  db.attendance = db.attendance.filter((a) => a.id !== p.id);
  save();
  ok(res, { ok: true });
});

// ---------- shifts ----------
route('GET', '/api/shifts', (req, res) => ok(res, db.shifts));
route('POST', '/api/shifts', async (req, res) => {
  const b = await readBody(req);
  const emp = find('employees', b.employeeId);
  if (!isDate(b.date)) throw new HttpError(400, 'Date required');
  if (!E.shift.includes(b.shift)) throw new HttpError(400, 'Invalid shift');
  const ex = db.shifts.find((s) => s.employeeId === emp.id && s.date === b.date);
  if (ex) ex.shift = b.shift;
  else db.shifts.push({ id: id(), employeeId: emp.id, date: b.date, shift: b.shift });
  save();
  ok(res, { ok: true });
});

// ---------- leave ----------
crud('leaves');
route('GET', '/api/leave-balance', (req, res, p, url) => {
  const year = url.searchParams.get('year') || today().slice(0, 4);
  const policy = db.hotel.leavePolicy;
  ok(res, db.employees.filter((e) => e.active).map((e) => {
    const used = { casual: 0, sick: 0, earned: 0, unpaid: 0 };
    db.leaves.filter((l) => l.employeeId === e.id && l.status === 'approved' && l.from.slice(0, 4) === year)
      .forEach((l) => { used[l.type] += datesBetween(l.from, l.to).length; });
    return { employeeId: e.id, name: e.name, used, policy };
  }));
});

// ---------- inventory ----------
crud('inventory');
route('POST', '/api/inventory/:id/adjust', async (req, res, p) => {
  const item = find('inventory', p.id);
  const b = await readBody(req);
  const delta = Number(b.delta);
  if (!isFinite(delta) || delta === 0) throw new HttpError(400, 'Delta must be a non-zero number');
  item.qty = Math.max(0, item.qty + delta);
  log('inventory.adjust', `${item.name}: ${delta > 0 ? '+' : ''}${delta} (now ${item.qty})`);
  save();
  ok(res, item);
});

// ---------- tasks ----------
crud('tasks');

// ---------- expenses & notices ----------
crud('expenses');
crud('notices');

// ---------- reports & payroll ----------
route('GET', '/api/reports', (req, res, p, url) => {
  const from = url.searchParams.get('from') || addDays(today(), -29);
  const to = url.searchParams.get('to') || today();
  if (!isDate(from) || !isDate(to) || to < from) throw new HttpError(400, 'Invalid date range');
  const dates = datesBetween(from, to);
  if (dates.length > 366) throw new HttpError(400, 'Range is too long (max 366 days)');
  const days = dates.map(dayStats);
  const roomNights = days.reduce((s, x) => s + x.rooms, 0);
  const revenue = days.reduce((s, x) => s + x.revenue, 0);
  const available = db.rooms.length * days.length;
  const inRange = db.reservations.filter((r) => r.checkIn >= from && r.checkIn <= to);
  const extras = inRange.reduce((s, r) => s + (r.charges || []).reduce((a, c) => a + c.amount, 0), 0);
  const sources = {};
  inRange.filter((r) => r.status !== 'cancelled').forEach((r) => { sources[r.source] = (sources[r.source] || 0) + 1; });
  ok(res, {
    from, to, days, sources,
    totals: {
      roomNights, revenue, extras,
      occupancy: available ? Math.round((roomNights / available) * 100) : 0,
      adr: roomNights ? Math.round(revenue / roomNights) : 0,
      revpar: available ? Math.round(revenue / available) : 0,
    },
  });
});

route('GET', '/api/payroll', (req, res, p, url) => {
  const m = url.searchParams.get('month') || today().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(m)) throw new HttpError(400, 'month must be YYYY-MM');
  const [y, mo] = m.split('-').map(Number);
  const from = `${m}-01`;
  const to = `${m}-${String(new Date(Date.UTC(y, mo, 0)).getUTCDate()).padStart(2, '0')}`;
  const rows = db.employees.filter((e) => e.active).map((e) => {
    const att = db.attendance.filter((a) => a.employeeId === e.id && a.date >= from && a.date <= to && a.out);
    const hours = att.reduce((s, a) => s + (Date.parse(a.out) - Date.parse(a.in)) / 3600000, 0);
    let paidDays = 0, unpaidDays = 0;
    db.leaves.filter((l) => l.employeeId === e.id && l.status === 'approved' && l.from <= to && l.to >= from).forEach((l) => {
      const n = datesBetween(l.from > from ? l.from : from, l.to < to ? l.to : to).length;
      if (l.type === 'unpaid') unpaidDays += n; else paidDays += n;
    });
    const rate = e.hourlyRate || 0;
    const workPay = Math.round(hours * rate);
    const paidLeave = Math.round(paidDays * rate * 8);
    const deduction = Math.round(unpaidDays * rate * 8);
    return {
      employeeId: e.id, name: e.name, department: e.department,
      daysPresent: new Set(att.map((a) => a.date)).size,
      hours: Math.round(hours * 10) / 10, hourlyRate: rate,
      paidLeaveDays: paidDays, unpaidLeaveDays: unpaidDays,
      gross: workPay + paidLeave, deduction, net: workPay + paidLeave - deduction,
    };
  });
  ok(res, { month: m, from, to, rows, totals: { gross: rows.reduce((s, r) => s + r.gross, 0), deduction: rows.reduce((s, r) => s + r.deduction, 0), net: rows.reduce((s, r) => s + r.net, 0) } });
});

route('GET', '/api/roomplan', (req, res, p, url) => {
  const from = url.searchParams.get('from') || today();
  const n = Math.min(60, Math.max(1, Number(url.searchParams.get('days')) || 14));
  if (!isDate(from)) throw new HttpError(400, 'Invalid from date');
  const to = addDays(from, n - 1);
  ok(res, {
    from, days: datesBetween(from, to), rooms: db.rooms,
    reservations: db.reservations.filter((r) => r.checkIn <= to && r.checkOut > from && r.status !== 'cancelled' && r.status !== 'no_show')
      .map((r) => ({ id: r.id, roomId: r.roomId, guestName: r.guestName, checkIn: r.checkIn, checkOut: r.checkOut, status: r.status, source: r.source })),
  });
});


// ---------- Cloudflare Pages Function dispatch ----------
export async function onRequest({ request, env }) {
  // Serialize requests in this isolate so the shared state cannot be overwritten
  // by overlapping reads/writes while D1 remains the source of truth.
  const run = async () => {
    responseForRequest = null;
    try {
      if (!env.DB) throw new HttpError(500, 'D1 binding DB is missing');
      db = await loadFromD1(env.DB);
      const url = new URL(request.url);
      if (!url.pathname.startsWith('/api/')) {
        return new Response('Not found', { status: 404 });
      }
      for (const r of routes) {
        if (r.method !== request.method) continue;
        const m = url.pathname.match(r.re);
        if (!m) continue;
        const params = {};
        r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
        await r.handler(request, null, params, url);
        if (!responseForRequest) throw new HttpError(500, 'API handler did not return a response');
        await persistToD1(env.DB);
        return responseForRequest;
      }
      throw new HttpError(404, 'Not found');
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      return Response.json({ error: e.message || 'Request failed' }, { status });
    }
  };
  const pending = requestQueue.then(run, run);
  requestQueue = pending.then(() => undefined, () => undefined);
  return pending;
}
