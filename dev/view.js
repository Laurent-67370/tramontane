import { Track } from '../src/sim/track.js'; import { TRACKS } from '../src/sim/tracks.js'; import { Race, STEP } from '../src/sim/race.js'; import { View } from '../src/view/view.js';
const c = document.querySelector('canvas'), v = new View(c); let race, T;
window.boot = async (n, q, craft) => { v.setQuality(q); T = new Track(TRACKS[n]); const t0 = performance.now(); await v.load(T); race = new Race(T, { mode: 'demo', craft, seed: 5, level: 1 }); v.setCrafts(race); return performance.now() - t0; };
window.go = (sec, orbit) => { for (let t = 0; t < sec; t += STEP) race.tick(STEP); v.ribbons.forEach((r) => r.reset()); v.render(0.016, { orbit }); v.render(0.016, { orbit }); return [race.player.s / T.length, race.player.v, race.player.rank, v.r.info.render.calls, v.r.info.render.triangles]; };
window.V = v; window.ready = 1;
