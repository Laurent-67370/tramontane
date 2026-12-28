import { t, pick } from './i18n.js'; import { save } from './save.js';
// Help, told by Gabian: a gull of the harbour ("gabian" is the southern French word for one).
const S = {
  tabs: { fly: ['Piloter', 'Flying', '操縦'], lev: ['Niveaux', 'Levels', '難易度'], modes: ['Modes', 'Modes', 'モード'], words: ['Mots du bord', 'Ship’s words', '用語'] },
  ask: ['Aide de Gabian', 'Gabian’s help', 'ガビアンのヘルプ'], rivals: ['Allure des rivaux', 'Rivals’ pace', '相手の速さ'],
  hello: ['Moi, c’est Gabian ! Un doute sur les niveaux ? Touche le « ? ».', 'I’m Gabian! Not sure about the levels? Tap the “?”.', 'ガビアンだよ！難易度で迷ったら「？」を押してね。'],
  quick: [
    ['Mousse : les rivaux te laissent respirer. Parfait pour apprendre.', 'Deckhand: the rivals give you room. Perfect for learning.', '見習い：相手はゆっくり。練習にぴったり。'],
    ['Skipper : le peloton se resserre. Garde du Souffle !', 'Skipper: the pack closes up. Save some Breath!', '船長：集団が迫ってくる。ブレスを残しておこう！'],
    ['Cap-hornier : aucun cadeau en piste. Bon vent !', 'Cape Horner: no gifts out there. Fair winds!', '達人：容赦なし。幸運を！']],
  levels: [
    [['L’apprenti marin', 'The apprentice sailor', '船乗りの見習い'], ['Les rivaux vont moins vite et freinent tôt. Idéal pour découvrir les circuits.', 'Rivals are slower and brake early. Ideal for discovering the circuits.', '相手は遅めで、早くブレーキをかけます。コースを覚えるのに最適。'], 2],
    [['Le chef de bord', 'The one in charge', '船の責任者'], ['Le peloton est plus rapide et plus serré. L’aspiration et le Souffle font la différence.', 'A faster, tighter pack. Slipstream and Breath make the difference.', '集団はより速く、密集します。スリップストリームとブレスが鍵。'], 4],
    [['Le marin qui a passé le cap Horn', 'The sailor who rounded Cape Horn', 'ホーン岬を越えた船乗り'], ['Les rivaux freinent tard et lâchent souvent leur Souffle. La moindre faute se paie.', 'Rivals brake late and use their Breath often. Every mistake costs you.', '相手はブレーキが遅く、ブレスも多用。ミスは命取り。'], 5]],
  say: {
    fly: ['Cinq gestes, et tu voles ! Le plus important : colle-toi derrière les autres.', 'Five moves and you’re flying! The big one: stay right behind the others.', '5つ覚えれば飛べるよ！一番大事なのは、相手の後ろにつくこと。'],
    modes: ['Pour débuter, une Course libre. Pour frimer, une coupe. Pour rire, un salon entre amis !', 'To begin, a Single race. To show off, a cup. For a laugh, a room with friends!', '最初はフリーレース、腕試しはカップ、楽しむなら友だちと！'],
    words: ['On parle un peu marin, par ici. Voilà de quoi suivre la conversation.', 'We talk a bit of sailor around here. This will help you follow.', 'ここでは船乗り言葉を使うんだ。これで分かるよ。'],
    lev: [
      ['Première traversée ? Commence en Mousse, et monte d’un cran dès que tu gagnes une coupe.', 'First crossing? Start as a Deckhand, and move up as soon as you win a cup.', '初めての航海？「見習い」から始めて、カップで優勝したら次へ。'],
      ['Une coupe gagnée en Mousse ! Tu es prêt pour Skipper, foi de goéland.', 'A cup won as a Deckhand! You’re ready for Skipper, gull’s honour.', '「見習い」で優勝したね！「船長」に挑戦だ。'],
      ['Skipper, c’est dans la poche. Le cap Horn t’attend !', 'Skipper is in the bag. Cape Horn awaits!', '「船長」は制覇！次はホーン岬だ！'],
      ['Vainqueur chez les cap-horniers ? Chapeau bas. Moi, je reste au port.', 'A winner among Cape Horners? Hats off. I’m staying in the harbour.', '「達人」で優勝！？脱帽だよ。ぼくは港に残るね。']] },
  same: ['Seuls les rivaux changent : ta machine garde les mêmes performances.', 'Only the rivals change: your craft performs the same.', '変わるのは相手だけ。自分の機体の性能は同じです。'],
  modes: { cup: ['4 circuits, 20 pilotes, des points à chaque arrivée. Le meilleur total gagne la coupe.', '4 circuits, 20 pilots, points at every finish. The best total wins the cup.', '4コース、20人。着順ポイントの合計で優勝を争います。'], net: ['Crée un salon, donne le code à tes amis, et courez jusqu’à 8, en rivaux ou en équipe.', 'Open a room, give the code to your friends, and race up to 8, as rivals or as a team.', '部屋を作ってコードを友だちに。最大8人で、対戦もチーム戦も。'], daily: ['Un circuit et une machine imposés, les mêmes pour tous. Ça change chaque jour.', 'A set circuit and craft, the same for everyone. New every day.', 'コースも機体も全員同じ。毎日変わります。'], free: ['Une course simple contre 19 pilotes, sur le circuit de ton choix.', 'One race against 19 pilots, on the circuit you like.', '好きなコースで19人と1レース。'], elim: ['À chaque tour, le dernier sort de la piste. Tiens jusqu’au bout !', 'Every lap, the last one is out. Hold on to the end!', '毎周、最下位が脱落。最後まで残ろう！'], trial: ['Seul en piste, contre le fantôme de ton meilleur temps.', 'Alone on track, against the ghost of your best time.', '一人で、自己ベストのゴーストに挑戦。'] },
  words: [
    [['Aérolame', 'Windblade', 'エアロブレード'], ['Ta machine : une coque née du voilier de course, qui file au ras de la piste.', 'Your craft: a hull born from racing sailboats, skimming the track.', 'あなたの機体。レース用ヨットから生まれ、地面すれすれを飛びます。']],
    [['Souffle', 'Breath', 'ブレス'], ['Ta réserve d’accélération, en trois barres. Elle se remplit derrière un rival.', 'Your store of speed, in three bars. It fills behind a rival.', '3本のゲージの加速力。相手の後ろで溜まります。']],
    [['Coque', 'Hull', '船体'], ['Ta solidité. Les chocs l’usent, les bandes vertes la réparent.', 'How much you can take. Knocks wear it down, green strips mend it.', '機体の耐久力。衝突で減り、緑の帯で回復します。']],
    [['Virer', 'Carve', 'カーブ'], ['Tourner serré, comme un voilier qui change de cap.', 'To turn hard, like a sailboat changing course.', 'ヨットの方向転換のように、鋭く曲がること。']],
    [['Mistral, Sirocco, Zéphyr, Borée, Alizé', 'Mistral, Sirocco, Zephyr, Boreas, Alizé', 'ミストラル、シロッコ、ゼファー、ボレアス、アリゼ'], ['Cinq vents, cinq machines. Chacune a son caractère, et la dernière se gagne.', 'Five winds, five craft. Each has its own temper, and the last one must be won.', '5つの風の名を持つ5機。それぞれ個性があり、最後の1機は勝ち取るもの。']],
    [['À l’envers', 'Reversed', '逆回り'], ['Les 16 circuits se courent dans les deux sens. Touche le bouton « À l’envers » en choisissant ta course.', 'All 16 circuits run both ways. Tap “Reversed” when you pick your race.', '16コースは逆回りでも走れます。コース選びで「逆回り」をタップ。']],
    [['Tramontane', 'Tramontane', 'トラモンターヌ'], ['Un vent froid et violent du Languedoc et du Roussillon. Et le nom du jeu !', 'A cold, fierce wind of southern France. And the name of the game!', '南フランスに吹く冷たく強い風。このゲームの名前！']],
    [['Relais', 'Relay', 'リレー'], ['En équipe, rester derrière un ami remplit le Souffle plus vite. Passez devant chacun votre tour !', 'In a team, staying behind a friend fills your Breath faster. Take turns in front!', 'チーム戦では、仲間の後ろだとブレスが早く溜まります。交代で前へ！']],
    [['Fantôme', 'Ghost', 'ゴースト'], ['Une course enregistrée, que tu revois en transparence. Tu peux envoyer la tienne à un ami.', 'A recorded run you see again as a see-through craft. You can send yours to a friend.', '記録された走りが半透明で現れます。友だちにも送れます。']],
    [['Gabian', 'Gabian', 'ガビアン'], ['Le goéland, dans le parler du Midi. Autrement dit : moi !', 'The word for a gull in the south of France. In other words: me!', '南フランスの言葉で「カモメ」。つまり、ぼく！']]],
};
const p = (d, fill, x = '') => `<path d="${d}" style="fill:${fill};${x}"/>`, line = (d, c, w) => p(d, 'none', `stroke:${c};stroke-width:${w};stroke-linecap:round`);
export const gull = `<svg class="gull" viewBox="0 0 120 120" aria-hidden="true">${p('M14 122C14 90 34 74 58 74s46 16 46 48z', '#f6f3ea')}${line('M25 97Q58 83 94 97M18 111Q58 96 101 111', '#1d3f72', 6)}${p('M104 122c1-19-7-34-20-42 2 16-1 30-8 42z', '#9fb0bf')}${p('M30 54a28 27 0 1 0 56 0a28 27 0 1 0-56 0z', '#fffdf6')}${p('M80 46c14-3 28 3 31 13 1 5-4 7-8 4-8 3-17 4-24 2z', '#ffb52b')}${line('M82 57q12 3 21 5', '#c9780a', 2)}${p('M95 61a3.500 3.500 0 1 0 7 0a3.500 3.500 0 1 0-7 0z', '#e5402a')}${p('M50 62a6 4 0 1 0 12 0a6 4 0 1 0-12 0z', '#ffc7b0')}<g class="eye">${p('M63 48a6 7 0 1 0 12 0a6 7 0 1 0-12 0z', '#14202e')}${p('M69 45a2 2 0 1 0 4 0a2 2 0 1 0-4 0z', '#fff')}</g>${p('M27 35C25 17 40 9 56 10s30 9 28 25z', '#fbf9f2')}${p('M26 30q30-10 60 1l-1 11q-29-10-58 0z', '#1d3f72')}${p('M46 8a9 8 0 1 0 18 0a9 8 0 1 0-18 0z', '#e5402a')}</svg>`;
const best = () => { const w = (l) => Object.keys(save.cups).some((k) => k.endsWith(l) && save.cups[k] === 1); return w(2) ? 3 : w(1) ? 2 : w(0) ? 1 : 0; };
// g: { screen, on, backBtn, store }; choose: tapping a level selects it
export function help(g, tab, back, choose = true) {
  const card = (h, x) => `<li><b>${h}</b><p>${x}</p></li>`, body = {
    fly: () => `<ol class="how">${[1, 2, 3, 4, 5].map((i) => card(t('h' + i), t(`h${i}t`))).join('')}</ol>`,
    lev: () => `<div class="ranks">${S.levels.map(([w, x, n], i) => `<${choose ? 'button' : 'div'} class="rank" data-r="${i}" ${choose ? `aria-pressed="${save.level === i}"` : ''}><span class="galon">${'<i></i>'.repeat(i + 1)}</span><b>${t('l' + i)}</b><em>${pick(w)}</em><p>${pick(x)}</p><small>${pick(S.rivals)}</small><span class="pace">${'<i></i>'.repeat(n)}${'<u></u>'.repeat(5 - n)}</span></${choose ? 'button' : 'div'}>`).join('')}<p class="same">${pick(S.same)}</p></div>`,
    modes: () => `<ul class="how">${Object.entries(S.modes).map(([k, x]) => card(t(k), pick(x))).join('')}</ul>`,
    words: () => `<ul class="how two">${S.words.map(([w, x]) => card(pick(w), pick(x))).join('')}</ul>` };
  g.screen(`<div class="top">${g.backBtn()}<h2>${t('how')}</h2><div class="seg" role="group">${Object.entries(S.tabs).map(([k, n]) => `<button data-h="${k}" aria-pressed="${k === tab}">${pick(n)}</button>`).join('')}</div></div><div class="help"><aside>${gull}<p class="says">${pick(tab === 'lev' ? S.say.lev[best()] : S.say[tab])}</p></aside>${body[tab]()}</div>`, 'sheet', back);
  g.on('[data-back]', back); g.on('[data-h]', (b) => { help(g, b.dataset.h, back, choose); document.querySelector(`[data-h="${b.dataset.h}"]`)?.focus({ preventScroll: true }); });
  g.on('button[data-r]', (b) => { save.level = +b.dataset.r; g.store(); document.querySelectorAll('.rank').forEach((q) => q.setAttribute('aria-pressed', q === b)); });
}
export const askLabel = () => pick(S.ask);
// A word from Gabian over the menus; it never takes a touch and leaves by itself.
let timer = 0; const box = () => document.querySelector('#gab');
export const hush = () => { clearTimeout(timer); box().hidden = true; };
export function word(k) { const e = box(); clearTimeout(timer); e.innerHTML = `${gull}<p class="says">${pick(k === 'hello' ? S.hello : S.quick[k])}</p>`; e.hidden = true; void e.offsetWidth; e.hidden = false; timer = setTimeout(hush, k === 'hello' ? 7000 : 4500); }
