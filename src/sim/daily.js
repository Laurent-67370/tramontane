import { TRACKS } from './tracks.js'; import { rng } from './race.js';
// Daily challenge: circuit and machine follow from the date alone, so everybody gets the same without a server.
// Rotation: twelve circuits until day 20819, all sixteen from 2 January 2027. A new cup must open a new
// period on a future day, so that nobody's challenge changes under way.
const SINCE = 20820; if (TRACKS.length !== 16) throw Error('daily: new circuits need a new period');
const order = (b, N) => { const r = rng(b * 7919 + 13), l = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
export const dayOf = (d = new Date()) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; // the player's own calendar
// Every circuit comes once per round, never twice in a row.
export function daily(day) {
  const N = day < SINCE ? 12 : 16, from = day < SINCE ? 0 : SINCE, b = Math.floor((day - from) / N), l = order(from + b, N), last = b || !from ? order(from + b - 1, N)[N - 1] : daily(from - 1).track; if (l[0] === last) [l[0], l[1]] = [l[1], l[0]];
  return { day, track: l[day - from - b * N], craft: Math.floor(rng(day * 104729 + 5)() * 4) };
}
