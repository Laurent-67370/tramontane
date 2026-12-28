const K = 'tramontane1'; const nav = (typeof navigator !== 'undefined' && navigator.language || 'fr').slice(0, 2);
const D = { opt: { lang: ['fr', 'en', 'ja'].includes(nav) ? nav : 'en', quality: 'mid', steer: 'slide', sens: 1, assist: 1, camera: 0, crt: false, blur: true, music: 0.7, sfx: 0.8, vib: true, fps: false, replay: true }, craft: 0, level: 0, name: '', rec: {}, ghost: {}, cups: {}, daily: null, streak: null, rival: null, foes: {}, foe: true, paint: {}, colors: [], fresh: [], alize: 0, uid: '', net: {}, mates: {} };
let raw = {}; try { raw = JSON.parse(localStorage.getItem(K)) || {}; } catch { /* first run, or storage refused */ }
export const save = { ...D, ...raw, opt: { ...D.opt, ...raw.opt } };
export const store = () => { try { localStorage.setItem(K, JSON.stringify(save)); } catch { /* keep playing without saves */ } };
export const time = (s) => { if (!(s > 0)) return '–'; const c = Math.floor(s * 100 + 1e-6); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
