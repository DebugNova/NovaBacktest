// When a session starts and ends. New York hours come from the time zone rules, never from a fixed number of hours.
import { NY, mod } from '../../time.js';
const D = 86400;
export const SESSIONS = { cash: 'New York 9:30 to 16:00', utc: 'UTC day', futures: 'Futures day from 18:00 New York' };
const nyDay = t => Math.floor(NY.local(t / 1000) / D), ny = (d, h) => NY.toUtc(d * D + h * 3600) * 1000;
export const nyTime = (t, h) => ny(nyDay(t), h);
export const weekend = d => { const w = mod(d + 4, 7); return w === 0 || w === 6; };
// The session that contains t, or null (for example at night for the cash session). Weekends count for crypto when `all` is set.
export function sessionAt(kind, t, all = true) {
  if (kind === 'utc') { const a = Math.floor(t / 864e5) * 864e5; return { from: a, to: a + 864e5, day: a / 864e5 }; }
  let d = nyDay(t); if (kind === 'cash') { const a = ny(d, 9.5), b = ny(d, 16); return t >= a && t < b && (all || !weekend(d)) ? { from: a, to: b, day: d } : null; }
  if (t >= ny(d, 18)) d++; return { from: ny(d - 1, 18), to: ny(d, 18), day: d };
}
// The last session that has started at or before t, also when it is over.
export function lastSession(kind, t, all = true) { const s = sessionAt(kind, t, all); if (s) return s; for (let k = 0; k < 8; k++) { const d = nyDay(t) - k, a = ny(d, 9.5); if (a <= t && (all || !weekend(d))) return { from: a, to: ny(d, 16), day: d }; } return null; }
// The same, but days on which the real market is closed are left out. closed(day) says which.
export function openSession(kind, t, closed) { let s = lastSession(kind, t); for (let k = 0; s && closed(s.day) && k < 12; k++) s = lastSession(kind, s.from - 1); return s; }
// The trading week from Sunday 18:00 New York. Weekend trades of crypto belong to the week before.
export function weekAt(t) { const d = sessionAt('futures', t).day, m = d - (mod(d + 4, 7) + 6) % 7; return { from: ny(m - 1, 18), to: ny(m + 6, 18) }; }
export const label = s => new Date(s.day * 864e5).toISOString().slice(0, 10);
