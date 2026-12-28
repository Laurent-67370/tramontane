import { TRACKS, CUPS, ONEWAY } from '../sim/tracks.js'; import { save, store } from './save.js'; import { CUP_NAMES } from './i18n.js'; import { PLAYER_LIVERY } from '../view/crafts3d.js';
// Colours to win. The number of a colour travels between players: add new ones at the end, never reorder.
// need(s) gives [done so far, target]. paint: [main, accent, metal 0-1, shift towards the accent at grazing angles 0-1].
const place = (s, c, l) => Math.min(s.cups[c + l] || 99, s.cups[`${c}-r${l}`] || 99), won = (s, c) => [0, 1, 2].some((l) => place(s, c, l) === 1), ids = CUPS.slice(0, CUPS.length / 2).map((c) => c.id), yes = (b) => [b ? 1 : 0, 1], days = (n) => (s) => [Math.max(s.streak?.n || 0, s.bestStreak || 0), n];
const timed = (s) => TRACKS.slice(0, ONEWAY).filter((t) => s.rec[t.id]?.total || s.rec[t.id + '-r']?.total).length, cup = (id) => { const [f, e, j] = CUP_NAMES[id]; return [`Gagnez la ${f}.`, `Win the ${e}.`, `${j}で優勝する。`]; };
export const COLORS = [
  { name: ['Origine', 'Original', 'オリジナル'], how: ['La couleur de départ de cette aérolame.', 'The first colour of this windblade.', 'この機体の最初の色。'], need: () => [1, 1] },
  { name: ['Écume', 'Foam', '泡'], paint: ['#d9f5ec', '#12907c'], how: ['Montez sur le podium d’une coupe.', 'Finish a cup on the podium.', 'カップで表彰台に上がる。'], need: (s) => yes(ids.some((c) => [0, 1, 2].some((l) => place(s, c, l) <= 3))) },
  { name: ['Azur', 'Azure', 'アズール'], paint: ['#58b7f2', '#ffffff'], how: cup('brise'), need: (s) => yes(won(s, 'brise')) },
  { name: ['Safran', 'Saffron', 'サフラン'], paint: ['#ff9410', '#3a1d5c'], how: cup('rafale'), need: (s) => yes(won(s, 'rafale')) },
  { name: ['Orage', 'Thunder', '雷雲'], paint: ['#36465f', '#ffe14a'], how: cup('tempete'), need: (s) => yes(won(s, 'tempete')) },
  { name: ['Lave', 'Lava', '溶岩'], paint: ['#17110f', '#ff4310'], how: cup('ouragan'), need: (s) => yes(won(s, 'ouragan')) },
  { name: ['Chrome', 'Chrome', 'クローム'], paint: ['#e6edf2', '#d6202b', 1], how: ['Gagnez les quatre coupes, au niveau de votre choix.', 'Win all four cups, at any level.', '4つのカップすべてで優勝する（難易度は自由）。'], need: (s) => [ids.filter((c) => won(s, c)).length, 4] },
  { name: ['Grand large', 'High seas', '外洋'], paint: ['#0b3a33', '#e9c25e'], how: ['Gagnez une coupe au niveau Cap-hornier.', 'Win a cup at Cape Horner level.', '難易度「達人」でカップに優勝する。'], need: (s) => yes(ids.some((c) => place(s, c, 2) === 1)) },
  { name: ['Or', 'Gold', 'ゴールド'], paint: ['#ffd777', '#15171c', 1], how: ['Gagnez les quatre coupes au niveau Cap-hornier.', 'Win all four cups at Cape Horner level.', '難易度「達人」で4つのカップすべてに優勝する。'], need: (s) => [ids.filter((c) => place(s, c, 2) === 1).length, 4] },
  { name: ['Sable', 'Sand', '砂'], paint: ['#e2c48d', '#8a3a1c'], how: ['Enregistrez un temps sur 4 circuits.', 'Set a time on 4 circuits.', '4コースで記録を残す。'], need: (s) => [timed(s), 4] },
  { name: ['Tour du monde', 'Round the world', '世界一周'], paint: ['#1c49cf', '#74f0c0'], how: ['Enregistrez un temps sur les 16 circuits.', 'Set a time on all 16 circuits.', '全16コースで記録を残す。'], need: (s) => [timed(s), 16] },
  { name: ['Aube', 'Dawn', '夜明け'], paint: ['#ff9d8a', '#54276b'], how: ['Terminez un Défi du jour.', 'Finish a Daily challenge.', '「今日の挑戦」を完走する。'], need: days(1) },
  { name: ['Zénith', 'Zenith', '天頂'], paint: ['#f7e62c', '#dd2f86'], how: ['Terminez le Défi du jour 3 jours de suite.', 'Finish the Daily challenge 3 days in a row.', '「今日の挑戦」を3日連続で完走する。'], need: days(3) },
  { name: ['Aurore', 'Aurora', 'オーロラ'], paint: ['#0fdca4', '#7a2cff', 0.7, 1], how: ['Terminez le Défi du jour 7 jours de suite.', 'Finish the Daily challenge 7 days in a row.', '「今日の挑戦」を7日連続で完走する。'], need: days(7) },
  { name: ['Spectre', 'Spectre', 'ファントム'], paint: ['#b9efff', '#253a52'], how: ['Battez le fantôme envoyé par un ami.', 'Beat a ghost sent by a friend.', '友だちのゴーストに勝つ。'], need: (s) => yes(s.beat || Object.keys(s.foes).some((k) => s.ghost[k] && s.ghost[k].total < s.foes[k].total)) },
  { name: ['Braise', 'Ember', '残り火'], paint: ['#8e1230', '#121318'], how: ['Gagnez une course en Élimination.', 'Win an Elimination race.', 'エリミネーションで優勝する。'], need: (s) => yes(s.elimWon) },
  { name: ['Rose des vents', 'Compass rose', '羅針盤'], paint: ['#ff5c9e', '#18213a'], how: ['Terminez 10 courses en ligne.', 'Finish 10 online races.', 'オンラインで10レース完走する。'], need: (s) => [s.net.n || 0, 10] },
  { name: ['Abordage', 'Boarding', '接舷'], paint: ['#cf1030', '#f6eeda'], how: ['En ligne, finissez 5 courses devant un ami.', 'Online, finish 5 races ahead of a friend.', 'オンラインで友だちより先に5回ゴールする。'], need: (s) => [s.net.w || 0, 5] },
  { name: ['Équipage', 'Crew', 'クルー'], paint: ['#35c24c', '#fff3c4'], how: ['Gagnez 3 courses par équipes.', 'Win 3 team races.', 'チーム戦で3回優勝する。'], need: (s) => [s.net.t || 0, 3] },
  { name: ['Pavillon', 'Ensign', '旗艦'], paint: ['#6330d6', '#ffc93a'], how: ['Gagnez un championnat en ligne, seul ou en équipe.', 'Win an online championship, alone or as a team.', 'オンラインの大会で優勝する（個人・チーム）。'], need: (s) => yes(s.net.c) },
];
// The fifth windblade, won with the fourth cup; once won it stays won.
export const LOCKED = 4;
export const canFly = (i) => i !== LOCKED || !!save.alize;
export function winCraft() { if (save.alize || !(won(save, 'ouragan') || save.net.o)) return false; save.alize = 1; store(); return true; }
export const has = (i) => i === 0 || save.colors.includes(i);
export const colorOf = (id) => (has(save.paint[id]) ? save.paint[id] : 0);
export const paintOf = (id, i) => COLORS[i]?.paint || PLAYER_LIVERY[id];
// Colours won since the last call; a colour once won stays won.
export function earn() {
  save.bestStreak = Math.max(save.bestStreak || 0, save.streak?.n || 0); const l = COLORS.map((_, i) => i).filter((i) => { const [a, b] = COLORS[i].need(save); return !has(i) && a >= b; });
  if (l.length) { save.colors = [...save.colors, ...l]; save.fresh = [...save.fresh, ...l]; } store(); return l;
}
export const lock = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M6 11V8a6 6 0 0 1 12 0v3h2v11H4V11zm3 0h6V8a3 3 0 0 0-6 0z"/></svg>';
export const swatch = (id, i) => { const [a, b, m] = paintOf(id, i); return `background:linear-gradient(115deg,${m ? `${a},#fff 24%,${a} 48%` : a} 62%,${b} 62%)`; };
export const swatches = (id) => COLORS.map((c, i) => `<button data-w="${i}" class="${has(i) ? '' : 'off'}" style="${swatch(id, i)}">${has(i) ? '' : lock}</button>`).join('');
