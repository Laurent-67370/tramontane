import { POINTS } from './race.js';
// Team race: all the players of the room are crew 0; bots form crews of the same size.
export const crewSize = (humans, max) => { const n = Math.max(2, humans); return { n, field: n * Math.floor(max / n) }; };
// Bots are numbered from the fastest. Three crews share the best ones evenly, the next three
// the following ones: rivals worth beating together, without one crew holding all the aces.
export function crewOf(c, race) {
  if (c.human) return 0; const n = race.team, all = Math.ceil(race.crafts.length / n) - 1, j = c.id - n, b = Math.floor(j / (3 * n)), k = Math.min(3, all - b * 3), q = j - b * 3 * n, row = Math.floor(q / k), i = q % k;
  return 1 + b * 3 + (row % 2 ? k - 1 - i : i);
}
export const members = (race, k) => race.order.filter((c) => crewOf(c, race) === k);
// Points of each crew: its `team` best places. `final`: a player who did not finish scores nothing.
export function crewScores(race, final) {
  const n = race.team, l = Array.from({ length: Math.ceil(race.crafts.length / n) }, () => []);
  race.order.forEach((c, i) => { const k = crewOf(c, race); if (l[k].length < n) l[k].push(c.state === 'dead' || (final && c.human && !c.done) ? 0 : POINTS[i] || 0); });
  return l.map((p) => p.reduce((a, b) => a + b, 0));
}
export const crewOrder = (s) => s.map((_, i) => i).sort((a, b) => s[b] - s[a] || a - b);
