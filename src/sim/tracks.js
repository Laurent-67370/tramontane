// Sixteen original circuits. points: [x, z, altitude] with x/z in hundreds of
// metres. Features use `at` as a fraction of the lap and `len` in metres.
const pad = (at, x = 0) => ({ type: 'pad', at, x });
const repair = (at, len = 170) => ({ type: 'repair', at, len });
const open = (at, len) => ({ type: 'open', at, len });
const gap = (at, len = 44) => ({ type: 'gap', at, len });
const roll = (at, len = 420, dir = 1) => ({ type: 'roll', at, len, dir });
const narrow = (at, len, half = 11) => ({ type: 'narrow', at, len, half });
const rough = (at, len, side) => ({ type: 'rough', at, len, side });

const BASE = [
  { id: 'azur', biome: 'calanque', mood: 'matin', half: 19, points: [[0, 0, 16], [0, -5, 14], [1, -9, 18], [5, -11, 26], [9, -9, 34], [10, -5, 30], [13, -2, 22], [14, 3, 18], [11, 7, 20], [6, 7, 26], [2, 5, 20]],
    features: [repair(0.015), pad(0.12, 0.4), pad(0.33, -0.4), pad(0.56), pad(0.8, -0.3), open(0.5, 160)] },
  { id: 'ocre', biome: 'canyon', mood: 'couchant', half: 18, points: [[0, 0, 20], [-1, -6, 22], [-5, -9, 40], [-9, -7, 58], [-10, -2, 46], [-14, 1, 30], [-14, 6, 26], [-9, 8, 34], [-6, 5, 44], [-3, 7, 34], [0.5, 5, 24]],
    features: [repair(0.02), pad(0.1), gap(0.19), pad(0.42, 0.4), rough(0.52, 180, -1), pad(0.66, -0.4), pad(0.9)] },
  { id: 'ville', biome: 'ville', mood: 'nuit', half: 18, points: [[0, 0, 40], [0, -6, 40], [3, -9, 48], [7, -8, 62], [8, -4, 70], [12, -3, 66], [15, -6, 56], [18, -3, 50], [17, 3, 44], [12, 5, 40], [7, 3, 36], [3, 6, 38]],
    features: [repair(0.02), pad(0.08), pad(0.3, 0.4), roll(0.605, 400), pad(0.52, -0.4), narrow(0.83, 260, 12), pad(0.93)] },
  { id: 'automne', biome: 'foret', mood: 'jour', half: 18, points: [[0, 0, 24], [1, -6, 26], [-2, -10, 38], [-7, -11, 52], [-10, -8, 60], [-8, -4, 52], [-11, 0, 42], [-15, 3, 34], [-12, 8, 28], [-6, 8, 34], [-3, 5, 28]],
    features: [repair(0.015), pad(0.1, 0.4), pad(0.31), gap(0.44), rough(0.6, 200, 1), pad(0.7, -0.4), pad(0.86)] },

  { id: 'banquise', biome: 'banquise', mood: 'jour', half: 18, points: [[0, 0, 18], [0, -7, 18], [4, -10, 24], [6, -6, 34], [10, -6, 42], [12, -11, 36], [17, -10, 26], [18, -4, 20], [14, 0, 26], [13, 5, 30], [8, 7, 24], [3, 5, 20]],
    features: [repair(0.015), pad(0.09), rough(0.2, 180, 1), pad(0.38, 0.4), gap(0.55), rough(0.66, 200, -1), pad(0.75), pad(0.9, -0.4)] },
  { id: 'nuages', biome: 'nuages', mood: 'dore', half: 18, points: [[0, 0, 60], [0, -6, 60], [-3, -10, 80], [-8, -10, 106], [-10, -5, 118], [-6, -1, 104], [-8, 4, 86], [-13, 5, 74], [-15, 9, 64], [-10, 12, 58], [-4, 11, 56], [0, 7, 58]],
    features: [repair(0.015), pad(0.07), roll(0.255, 420, -1), open(0.44, 200), pad(0.5, 0.4), gap(0.62), pad(0.78), narrow(0.86, 240, 12)] },
  { id: 'phares', biome: 'calanque', mood: 'couchant', half: 17, points: [[0, 0, 16], [-1, -5, 18], [2, -9, 30], [0, -13, 44], [-5, -14, 52], [-8, -10, 44], [-6, -6, 32], [-10, -3, 24], [-15, -5, 20], [-18, -1, 18], [-15, 4, 22], [-9, 4, 28], [-4, 6, 20]],
    features: [repair(0.015), pad(0.06), gap(0.25), open(0.33, 160), pad(0.46, -0.4), pad(0.62, 0.4), rough(0.74, 180, 1), pad(0.9)] },
  { id: 'faille', biome: 'canyon', mood: 'jour', half: 17, points: [[0, 0, 24], [1, -6, 28], [5, -8, 44], [8, -5, 62], [12, -6, 74], [15, -10, 66], [19, -8, 48], [18, -2, 34], [14, 1, 40], [15, 6, 34], [10, 9, 26], [6, 5, 32], [2, 5, 26]],
    features: [repair(0.015), pad(0.07), narrow(0.15, 260, 11), pad(0.27, 0.4), roll(0.355, 380), gap(0.56), pad(0.68, -0.4), rough(0.8, 180, 1), pad(0.94)] },

  { id: 'pluies', biome: 'ville', mood: 'pluie', half: 16, points: [[0, 0, 44], [0, -7, 44], [-4, -9, 52], [-6, -5, 66], [-10, -5, 78], [-11, -10, 84], [-16, -11, 74], [-19, -7, 60], [-16, -3, 50], [-18, 2, 42], [-14, 6, 38], [-9, 3, 40], [-4, 6, 42]],
    features: [repair(0.015), pad(0.07), narrow(0.16, 240, 11), pad(0.28, 0.4), open(0.4, 180), roll(0.465, 380, -1), gap(0.62), pad(0.73, -0.4), pad(0.93)] },
  { id: 'cretes', biome: 'foret', mood: 'couchant', half: 16, points: [[0, 0, 30], [-1, -6, 38], [3, -9, 60], [8, -8, 84], [10, -12, 96], [15, -12, 84], [17, -7, 64], [13, -4, 52], [15, 1, 42], [20, 3, 34], [18, 8, 28], [12, 7, 36], [8, 3, 44], [3, 5, 34]],
    features: [repair(0.012), pad(0.06), rough(0.14, 180, -1), pad(0.24, 0.4), gap(0.335), open(0.4, 160), pad(0.55, -0.4), narrow(0.72, 240, 11), gap(0.82), pad(0.94)] },
  { id: 'polaire', biome: 'banquise', mood: 'nuit', half: 16, points: [[0, 0, 20], [1, -6, 22], [-3, -9, 36], [-2, -14, 50], [-7, -16, 58], [-11, -13, 50], [-9, -8, 38], [-13, -5, 28], [-18, -7, 24], [-21, -3, 22], [-18, 2, 30], [-13, 1, 38], [-9, 5, 30], [-4, 5, 22]],
    features: [repair(0.012), pad(0.06), rough(0.13, 200, 1), gap(0.25), pad(0.34, -0.4), open(0.42, 170), rough(0.52, 180, -1), pad(0.63), roll(0.69, 380), pad(0.92, 0.4)] },
  { id: 'cyclone', biome: 'nuages', mood: 'orage', half: 16, points: [[0, 0, 70], [0, -7, 74], [4, -10, 98], [9, -8, 124], [8, -3, 136], [12, 0, 126], [17, -3, 110], [21, 0, 94], [20, 6, 82], [15, 7, 90], [13, 12, 82], [7, 13, 72], [6, 8, 78], [2, 6, 72]],
    features: [repair(0.012), pad(0.06), roll(0.135, 400), open(0.27, 180), pad(0.35, 0.4), gap(0.43), roll(0.555, 380, -1), pad(0.65), gap(0.76), narrow(0.83, 220, 11), pad(0.95)] },

  { id: 'dunes', biome: 'desert', mood: 'jour', half: 17, points: [[0, 0, 20], [0, -7, 22], [3, -12, 34], [8, -13, 46], [11, -9, 36], [10, -4, 28], [14, -1, 34], [19, -3, 46], [22, 1, 38], [20, 6, 28], [15, 8, 22], [11, 5, 26], [7, 8, 32], [2, 6, 24]],
    features: [repair(0.012), pad(0.06), gap(0.15), rough(0.25, 200, 1), pad(0.33, -0.4), open(0.42, 180), pad(0.5, 0.4), gap(0.6), rough(0.7, 180, -1), pad(0.8), narrow(0.87, 220, 11), pad(0.95, -0.4)] },
  { id: 'fournaise', biome: 'volcan', mood: 'braise', half: 16, points: [[0, 0, 30], [-1, -6, 34], [-5, -9, 50], [-10, -8, 70], [-12, -3, 84], [-17, -2, 92], [-20, -7, 80], [-25, -5, 62], [-25, 1, 46], [-20, 4, 36], [-15, 3, 44], [-12, 8, 52], [-6, 9, 40], [-2, 6, 30]],
    features: [repair(0.012), pad(0.06), narrow(0.14, 220, 11), gap(0.24), pad(0.33, 0.4), roll(0.44, 380), rough(0.53, 180, 1), open(0.6, 180), pad(0.68, -0.4), gap(0.78), pad(0.94)] },
  { id: 'mirage', biome: 'desert', mood: 'nuit', half: 16, points: [[0, 0, 22], [1, -7, 24], [6, -9, 40], [7, -14, 56], [12, -16, 64], [16, -12, 54], [14, -7, 42], [18, -3, 32], [23, -4, 26], [25, 1, 22], [21, 5, 30], [15, 3, 42], [11, 7, 34], [5, 6, 24]],
    features: [repair(0.012), pad(0.06, 0.4), rough(0.14, 180, -1), gap(0.23), pad(0.32), open(0.39, 180), roll(0.5, 380, -1), pad(0.6, -0.4), narrow(0.67, 220, 11), gap(0.76), rough(0.84, 180, 1), pad(0.94)] },
  { id: 'caldeira', biome: 'volcan', mood: 'nuit', half: 15, points: [[0, 0, 40], [0, -7, 44], [-4, -11, 64], [-2, -16, 86], [-7, -19, 104], [-12, -17, 118], [-12, -11, 106], [-17, -8, 92], [-22, -10, 78], [-25, -5, 64], [-22, 0, 54], [-17, -1, 66], [-13, 4, 74], [-8, 3, 58], [-4, 6, 44]],
    features: [repair(0.012), pad(0.05), gap(0.13), narrow(0.2, 220, 10), pad(0.29, 0.4), roll(0.36, 380), open(0.45, 180), pad(0.52, -0.4), gap(0.6), rough(0.67, 180, 1), roll(0.75, 380, -1), gap(0.85), pad(0.95)] },
];
// Each circuit also runs the other way round: number + 16, id + '-r'. Same land, same scenery, own records.
// Numbers travel between players: a new circuit must not move these.
export const ONEWAY = BASE.length;
export const TRACKS = [...BASE, ...BASE.map((d) => ({ ...d, id: d.id + '-r', rev: true }))];
const CUPS4 = [
  { id: 'brise', tracks: [0, 1, 2, 3] },
  { id: 'rafale', tracks: [4, 5, 6, 7] },
  { id: 'tempete', tracks: [8, 9, 10, 11] },
  { id: 'ouragan', tracks: [12, 13, 14, 15] },
];
export const CUPS = [...CUPS4, ...CUPS4.map((c) => ({ id: c.id + '-r', tracks: c.tracks.map((i) => i + ONEWAY) }))];
