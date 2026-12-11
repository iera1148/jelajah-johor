/** Jelajah Johor v2 — engine: itinerary planning + departures (ported logic). */
import { operators, stations, ets_services } from './data.js?v=36';

export const CATEGORIES = ['Food', 'Nature', 'Culture', 'Family'];

export function railEtas() {
  const jb = stations[0];
  return stations.map(s => {
    if (s.id === jb.id) return { id: s.id, mins: 0, fare: 0 };
    const svc = ets_services.find(e => e.stops.some(st => st.station === s.name));
    if (!svc) return { id: s.id, mins: 0, fare: 0 };
    const stop = svc.stops.find(st => st.station === s.name);
    const [h, m] = stop.time.split(':').map(Number);
    const jbStop = svc.stops.find(st => st.station === jb.name);
    const [jh, jm] = jbStop.time.split(':').map(Number);
    return { id: s.id, mins: (h * 60 + m) - (jh * 60 + jm), fare: svc.fare_full };
  });
}

export function fmtDuration(mins) {
  const h = Math.floor(mins / 60), m = mins % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

export function nextDepartures(stationId, count = 3) {
  const station = stations.find(s => s.id === stationId);
  if (!station) return [];
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const out = [];
  for (const svc of ets_services) {
    const stop = svc.stops.find(st => st.station === station.name);
    if (!stop) continue;
    const [h, m] = stop.time.split(':').map(Number);
    const t = h * 60 + m;
    if (t >= nowMin) out.push({ svc: svc.id, dest: svc.destination, time: stop.time, mins: t - nowMin });
  }
  out.sort((a, b) => a.mins - b.mins);
  return out.slice(0, count);
}

/** Structured trip plan (replaces free-text parsing — wizard feeds it directly). */
export function planTrip({ station, hours, hoursLabel, interests, budget, pax = 2, mobility = 'any', purpose = 'leisure' }) {
  let pool = operators.filter(o => o.status === 'live');
  const near = pool.filter(o => o.station_id === station.id);
  const matched = pool
    .filter(o => interests.includes(o.category) || o.station_id === station.id)
    .sort((a, b) => (a.station_id === station.id ? (a.distance_km ?? 50) : 99) - (b.station_id === station.id ? (b.distance_km ?? 50) : 99));
  let chosen = matched.length ? matched : near;
  if (mobility === 'low') {
    const gentle = chosen.filter(o => o.category !== 'Family');
    if (gentle.length >= 2) chosen = gentle;
  }
  if (budget) {
    const affordable = chosen.filter(o => (o.price_min ?? 0) <= budget);
    if (affordable.length >= 2) chosen = affordable;
  }
  const count = Math.max(1, Math.min(4, Math.floor(hours / 1.5)));
  chosen = chosen.slice(0, count);
  const gap = Math.max(45, Math.floor((hours * 60) / Math.max(1, count + 1)));
  let t = 9 * 60 + 10;
  const stops = chosen.map(o => {
    const hh = String(Math.floor(t / 60)).padStart(2, '0');
    const mm = String(t % 60).padStart(2, '0');
    t += gap;
    return { op: o, time: `${hh}:${mm}`, rm: o.price_min ?? 20, dur: Math.min(gap - 15, 90) };
  });
  const total = stops.reduce((s, x) => s + x.rm, 0);
  return { stops, total, station, hours, hoursLabel, interests, budget, pax, purpose };
}
