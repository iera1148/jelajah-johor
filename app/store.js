/** Jelajah Johor v2 — shared state + auth (localStorage-backed, schema jj2). */
const KEY = 'jelajah_v2';

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
function save(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }

export function getDB() {
  let db = load();
  if (!db || db.schema !== 'jj2') {
    db = { schema: 'jj2', saved: {}, collections: [], plans: [], stamps: [], registrations: [], feedOffset: 0 };
    save(db);
  }
  return db;
}
export function updateDB(mut) { const db = getDB(); mut(db); save(db); return db; }

/* ---- session ---- */
import { users as USERS } from './data.js?v=36';

export function getSession() { return load()?.session ?? null; }
export function login(email, password) {
  const u = USERS.find(u => u.email === email && u.password === password);
  if (!u) return { ok: false, error: 'Wrong email or password.' };
  updateDB(db => { db.session = { role: u.role, email: u.email, name: u.name }; });
  return { ok: true, user: u };
}
export function logout() { updateDB(db => { delete db.session; }); }

/* ---- saved places ---- */
export function isSaved(email, opId) {
  const db = getDB();
  return (db.saved[email] ?? []).includes(opId);
}
export function toggleSaved(email, opId) {
  let now;
  updateDB(db => {
    const list = db.saved[email] ?? [];
    if (list.includes(opId)) { db.saved[email] = list.filter(x => x !== opId); now = false; }
    else { list.push(opId); db.saved[email] = list; now = true; }
  });
  return now;
}
export function savedCount(email) { return (getDB().saved[email] ?? []).length; }

/* ---- passport stamps ---- */
export function addStamp(stationId) {
  updateDB(db => { db.stamps = [...new Set([...(db.stamps ?? []), stationId])]; });
  return getDB().stamps.length;
}
export function stampCount() { return (getDB().stamps ?? []).length; }

/* ---- feed activity ---- */
export function pushFeed(item) {
  updateDB(db => { db.feed = [item, ...(db.feed ?? [])].slice(0, 30); });
}
export function getFeed() { return getDB().feed ?? []; }

/* ---- registrations (biz → gov workflow) ---- */
export function addRegistration(reg) {
  const db = updateDB(db => {
    db.registrations.push({ ...reg, status: 'pending', id: 'REG-' + Date.now().toString(36).toUpperCase() });
  });
  return db.registrations[db.registrations.length - 1];
}
export function setRegistrationStatus(id, status) {
  updateDB(db => {
    const r = db.registrations.find(r => r.id === id);
    if (r) r.status = status;
  });
}
export function getRegistrations() { return getDB().registrations; }
