// Genera attivita/family_clash_torneo.json (LiveLearn, torneo con controllo docente)
// dai dati di vocabduel_family_tournament.html (blocco DATA START … DATA END).
//   node attivita/strumenti/genera_family_clash_torneo.js
// Versioni dsa e pei: stesse domande allo stesso posto dell'originale (il torneo pesca
// per posizione), ma senza scrivere: DSA sceglie tra 3 parole, PEI tra 2 con la traduzione.
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..', '..');
const html = fs.readFileSync(path.join(root, 'vocabduel_family_tournament.html'), 'utf8');
const code = html.slice(html.indexOf('// ── DATA START'), html.indexOf('// ── DATA END ──'));
const ctx = {}; vm.createContext(ctx);
vm.runInContext(code + ';this.R={A,PAIR,PACK1,PACK2,DEF1,DEF2,FINAL,treeSVG};', ctx);
const { A, PACK1, PACK2, DEF1, DEF2, FINAL, treeSVG } = ctx.R;

let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const initials = ph => ph.split(' ').map(w => w.replace(/[a-z]/gi, (ch, i) => i === 0 || w[i - 1] === '-' ? ch : '_')).join('  ');
// LiveLearn toglie i trattini ma non gli spazi: "step dad" accanto a "step-dad"
const alts = list => { const out = []; list.forEach(v => { out.push(v); if (v.includes('-')) out.push(v.replace(/-/g, ' ')); }); return [...new Set(out)].join('|'); };
const img = c => c.t ? { image: 'data:image/svg+xml;base64,' + Buffer.from(treeSVG(c)).toString('base64') } : {};
const intro = c => (c.me ? '👀 Look at the family tree.\n' : '') + c.q.replace(/ {2}💡/, '\n💡');
const MF = ['male', 'female', 'both'];
const TAGS = { 1: 'Turno 1 · Who is it?', 2: 'Turno 2 · Family words', 3: 'Turno 3 · Write the word · Level 1', 4: 'Turno 4 · Write the word · Level 2', 5: 'Finale · ⭐ Family Tree Challenge' };

// Le carte, nell'ordine delle domande: [turno, carta, risposta giusta]
const cards = [];
PACK1.forEach(c => cards.push([1, c, c.ok[0]]));
PACK2.forEach(c => cards.push([2, c, c.ok[0]]));
DEF1.forEach(c => cards.push([3, c, c.a[0]]));
DEF2.forEach(c => cards.push([4, c, c.a[0]]));
FINAL.forEach(c => cards.push([5, c, c.a[0]]));

// DSA: la parola giusta, il maschile / femminile e una terza parola vicina
const DSA3 = { mum: ['dad', 'aunt'], dad: ['mum', 'uncle'], brother: ['sister', 'cousin'], sister: ['brother', 'cousin'], son: ['daughter', 'brother'],
  daughter: ['son', 'sister'], grandma: ['grandad', 'aunt'], grandad: ['grandma', 'uncle'], grandson: ['granddaughter', 'nephew'],
  granddaughter: ['grandson', 'niece'], aunt: ['uncle', 'grandma'], uncle: ['aunt', 'grandad'], cousin: ['sister', 'niece'], nephew: ['niece', 'grandson'],
  niece: ['nephew', 'granddaughter'], husband: ['wife', 'brother'], wife: ['husband', 'sister'], stepdad: ['step-mum', 'uncle'], stepmum: ['step-dad', 'aunt'],
  twins: ['cousins', 'parents'] };
// PEI: la parola giusta e una molto diversa (altro genere e altra generazione)
const PEI2 = { mum: 'uncle', dad: 'aunt', brother: 'grandma', sister: 'grandad', son: 'aunt', daughter: 'uncle', grandma: 'brother', grandad: 'sister',
  grandson: 'aunt', granddaughter: 'uncle', aunt: 'grandad', uncle: 'grandma', cousin: 'grandad', nephew: 'grandma', niece: 'grandad', husband: 'daughter',
  wife: 'son', stepdad: 'sister', stepmum: 'brother', twins: 'grandparents', grandchildren: 'parents', relatives: 'twins', parents: 'cousins',
  stepbrother: 'aunt', stepsister: 'uncle', grandparents: 'cousins', fatherinlaw: 'sister-in-law', motherinlaw: 'brother-in-law',
  brotherinlaw: 'mother-in-law', sisterinlaw: 'father-in-law', soninlaw: 'mother-in-law', daughterinlaw: 'father-in-law' };
const IT = { mum: 'mamma', dad: 'papà', brother: 'fratello', sister: 'sorella', son: 'figlio', daughter: 'figlia', grandma: 'nonna', grandad: 'nonno',
  grandson: 'nipote dei nonni', granddaughter: 'nipote dei nonni', aunt: 'zia', uncle: 'zio', cousin: 'cugino / cugina',
  nephew: 'nipote degli zii', niece: 'nipote degli zii', husband: 'marito', wife: 'moglie', 'step-dad': 'patrigno', 'step-mum': 'matrigna',
  'step-brother': 'fratellastro', 'step-sister': 'sorellastra', twins: 'gemelli', cousins: 'cugini', parents: 'genitori', grandparents: 'nonni',
  grandchildren: 'nipoti dei nonni', relatives: 'parenti', 'father-in-law': 'suocero', 'mother-in-law': 'suocera', 'brother-in-law': 'cognato',
  'sister-in-law': 'cognata', 'son-in-law': 'genero', 'daughter-in-law': 'nuora', male: 'maschio', female: 'femmina', both: 'tutti e due' };
const gloss = (w, on) => on && IT[w] ? `${w} (${IT[w]})` : w;
const mc = (round, c, text, opts, right, extra) => Object.assign({ type: 'multiple-choice', round, roundPick: round === 5 ? 5 : 4, pickKey: c.k, tag: TAGS[round], points: 1,
  text, options: opts, correct: opts.indexOf(right) }, img(c), extra || {});
const gapText = c => `${intro(c)}\n\n**${c.g}**`;

// ORIGINALE: scelta multipla nei primi due turni, poi da scrivere
const original = cards.map(([r, c, right]) => {
  if (r <= 2) return mc(r, c, gapText(c), c.d.length === 2 ? MF : shuffle([right, ...c.d]), right);
  const q = { type: 'cloze', round: r, roundPick: r === 5 ? 5 : 4, pickKey: c.k, tag: TAGS[r], points: 1, hideInstruction: true,
    text: `${intro(c)}\n\n✏️ **Write the family word:**\n${c.g}`, answers: [alts(c.a)] };
  Object.assign(q, img(c));
  q[r === 3 ? 'hint' : 'lockedHint'] = initials(c.a[0]);
  return q;
});

// DSA: niente da scrivere. Turni 1-2: 3 opzioni invece di 4; turni 3-5: si sceglie la parola dentro la frase
const dsa = cards.map(([r, c, right]) => {
  if (r <= 2) return mc(r, c, gapText(c), c.d.length === 2 ? MF : shuffle([right, ...c.d.slice(0, 2)]), right);
  const opts = shuffle([right, ...DSA3[c.k]]);
  return Object.assign({ type: 'cloze', round: r, roundPick: r === 5 ? 5 : 4, pickKey: c.k, tag: TAGS[r], points: 1, hideInstruction: true,
    text: `${intro(c)}\n\n👆 **Choose the right word:**\n${c.g.replace('___', '[[' + opts.join('|') + ']]')}`, answers: [right] }, img(c));
});

// PEI: sempre due opzioni, con la traduzione italiana (tranne quando la domanda è proprio tradurre)
const pei = cards.map(([r, c, right]) => {
  const trans = /^In English:/.test(c.q);
  if (c.d && c.d.length === 2) {   // male, female or both?
    const opts = shuffle([right, c.d[0]]).map(w => gloss(w, true));
    return mc(r, c, gapText(c), opts, gloss(right, true));
  }
  const opts = shuffle([right, PEI2[c.k]]).map(w => gloss(w, !trans));
  return mc(r, c, gapText(c), opts, gloss(right, !trans));
});

const check = (name, qs) => qs.forEach((q, i) => {
  const o = original[i];
  if (q.round !== o.round || q.pickKey !== o.pickKey) throw new Error(`${name} ${i}: turno o parola diversi dall'originale`);
  if (q.type === 'multiple-choice' && (q.correct < 0 || new Set(q.options).size !== q.options.length)) throw new Error(`${name} ${i}: opzioni sbagliate`);
  if (q.type === 'cloze' && (q.text.match(/___|\[\[/g) || []).length !== 1) throw new Error(`${name} ${i}: spazi`);
});
check('dsa', dsa); check('pei', pei);
const out = { title: 'Family Clash Tournament', topicTag: 'Family · Unit 2', questions: original, versions: { dsa, pei } };
fs.writeFileSync(path.join(root, 'attivita', 'family_clash_torneo.json'), JSON.stringify(out, null, 1) + '\n');
console.log(original.length + ' domande, versioni dsa ' + dsa.length + ' e pei ' + pei.length);
