// Look of each biome, then what each time of day changes.
export const BIOMES = {
  calanque: {
    ground: { low: '#b8a27c', high: '#cdbf9f', steep: '#d8c6a6', veg: '#46562a', vegAmt: 0.72 }, water: { deep: '#02344f', shallow: '#17a2a8' }, road: '#6f7681',
    moods: {
      matin: { zen: '#1d5fb0', hor: '#a9cbe0', sun: '#fff0d8', sunI: 3.6, el: 38, az: 130, cloud: 0.44, cl: '#ffffff', cs: '#8fa6bd', fog: 0.00022, env: 0.85 },
      couchant: { zen: '#2c3f78', hor: '#eda878', sun: '#ffb070', sunI: 3.4, el: 11, az: 200, cloud: 0.5, cl: '#ffc9a0', cs: '#6e5a80', fog: 0.0003, env: 0.9 },
    },
  },
  canyon: {
    ground: { low: '#a88466', high: '#bb9474', steep: '#a87560', veg: '#7d7440', vegAmt: 0.22, strata: 1 }, road: '#75706c',
    moods: {
      couchant: { zen: '#33457c', hor: '#eea070', sun: '#ffa860', sunI: 3.9, el: 14, az: 215, cloud: 0.42, cl: '#ffbd90', cs: '#7a5470', fog: 0.00026, env: 0.8, dust: 1 },
      jour: { zen: '#2465b4', hor: '#d9d3c4', sun: '#fff2dc', sunI: 4.0, el: 48, az: 60, cloud: 0.36, cl: '#ffffff', cs: '#a9a9b4', fog: 0.0002, env: 0.75, dust: 1 },
    },
  },
  ville: {
    ground: { low: '#15181d', high: '#1c2026', steep: '#22262c', veg: '#101418', vegAmt: 0.3 }, road: '#5f6672', wet: 0.6,
    moods: {
      nuit: { zen: '#060b1e', hor: '#3a2a58', sun: '#a9bcff', sunI: 0.8, el: 40, az: 100, cloud: 0.4, cl: '#4b4168', cs: '#12142a', fog: 0.00052, env: 1.25, stars: 1, night: 1 },
      pluie: { zen: '#0b1420', hor: '#2c4a55', sun: '#a8d0e0', sunI: 0.7, el: 55, az: 20, cloud: 0.85, cl: '#3c5560', cs: '#121c26', fog: 0.00085, env: 1.3, night: 1, rain: 1 },
    },
  },
  foret: {
    ground: { low: '#75683a', high: '#94804c', steep: '#77705f', veg: '#5a5a2a', vegAmt: 0.72 }, road: '#666c72', water: { deep: '#12313a', shallow: '#3d6d66' },
    moods: {
      jour: { zen: '#2f6db5', hor: '#c3d3d9', sun: '#fff0d0', sunI: 3.6, el: 32, az: 150, cloud: 0.5, cl: '#ffffff', cs: '#93a3b3', fog: 0.0003, env: 0.8, leaves: 1 },
      couchant: { zen: '#37406f', hor: '#e8a27c', sun: '#ffa765', sunI: 3.6, el: 12, az: 330, cloud: 0.52, cl: '#ffbf98', cs: '#6c5576', fog: 0.00042, env: 0.85, leaves: 1 },
    },
  },
  banquise: {
    ground: { low: '#d6e4ee', high: '#f0f6fa', steep: '#8fb4cc', veg: '#bcd4e2', vegAmt: 0.35, ice: 1 }, water: { deep: '#052a40', shallow: '#3f9db4' }, road: '#5f6c7c',
    moods: {
      jour: { zen: '#2a6cba', hor: '#cfe0ec', sun: '#fff4e4', sunI: 3.0, el: 22, az: 160, cloud: 0.42, cl: '#ffffff', cs: '#9fb4c8', fog: 0.0003, env: 0.7, snow: 0.4 },
      nuit: { zen: '#04101f', hor: '#16384a', sun: '#a8d4ff', sunI: 1.0, el: 35, az: 60, cloud: 0.12, cl: '#1c3a4a', cs: '#081420', fog: 0.0003, env: 1.05, stars: 1, aurora: 1, night: 1, snow: 1 },
    },
  },
  nuages: {
    ground: { low: '#ffffff', high: '#ffffff', steep: '#dfe4ee', veg: '#ffffff', vegAmt: 0, cloud: 1 }, road: '#7b7f8c',
    moods: {
      dore: { zen: '#24509a', hor: '#f0c59a', sun: '#ffd09a', sunI: 3.3, el: 17, az: 205, cloud: 0.4, cl: '#ffe6c8', cs: '#93809c', fog: 0.00026, env: 0.9 },
      orage: { zen: '#141b2c', hor: '#56627a', sun: '#b9c8e8', sunI: 1.3, el: 50, az: 120, cloud: 0.82, cl: '#6d7890', cs: '#1b2232', fog: 0.0005, env: 1.0, rain: 0.6, storm: 1, night: 0.5 },
    },
  },
  desert: {
    ground: { low: '#c99a62', high: '#dcb27a', steep: '#c08a52', veg: '#8f7c48', vegAmt: 0.04, sand: 1 }, water: { deep: '#0a4a55', shallow: '#35b5a4', calm: 1 }, road: '#7a7672',
    moods: {
      jour: { zen: '#1f62b4', hor: '#e6d3b0', sun: '#fff0d2', sunI: 4.1, el: 36, az: 235, cloud: 0.2, cl: '#fff8ec', cs: '#b9ab9c', fog: 0.00026, env: 0.75, dust: 1 },
      nuit: { zen: '#060f2a', hor: '#3a3558', sun: '#b8ccff', sunI: 1.15, el: 34, az: 140, cloud: 0.14, cl: '#4a4668', cs: '#12162c', fog: 0.0003, env: 1.15, stars: 1, night: 1 },
    },
  },
  volcan: {
    ground: { low: '#2b2826', high: '#453c38', steep: '#352d2b', veg: '#5a4238', vegAmt: 0.3, lava: 1 }, lava: 1, road: '#676a72',
    moods: {
      braise: { zen: '#2c2a44', hor: '#b0593a', sun: '#ffa468', sunI: 3.2, el: 16, az: 40, cloud: 0.62, cl: '#d98a62', cs: '#3a2c38', fog: 0.00036, env: 1.5, ember: 1 },
      nuit: { zen: '#0a0b16', hor: '#5e2a20', sun: '#d8b0a8', sunI: 1.5, el: 42, az: 80, cloud: 0.66, cl: '#4a2c30', cs: '#1a1218', fog: 0.0004, env: 2.1, night: 1, ember: 1, storm: 1 },
    },
  },
};
