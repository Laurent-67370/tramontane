import { TRACKS } from './tracks.js'; import { rng } from './race.js';
// Daily challenge: circuit and machine follow from the date alone, so everybody gets the same without a server.
const N = TRACKS.length;
const order = (b) => { const r = rng(b * 7919 + 13), l = [...Array(N).keys()]; for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
export const dayOf = (d = new Date()) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; // the player's own calendar
// Every circuit comes once in twelve days, never twice in a row.
export function daily(day) {
  const b = Math.floor(day / N), l = order(b), p = order(b - 1); if (l[0] === p[N - 1]) [l[0], l[1]] = [l[1], l[0]];
  return { day, track: l[day - b * N], craft: Math.floor(rng(day * 104729 + 5)() * 4) };
}
