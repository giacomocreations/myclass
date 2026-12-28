// ══════════════════════════════════════════════════════════════════
//  Dialogo di prova dell'Oral test (At home): il robot fa il docente,
//  l'alunno risponde al microfono e riceve subito il feedback.
//  Stessa struttura della chat di identity_cards.html; lo usano
//  guess_who.html e guess_who_jobs.html, che passano le battute:
//    { it, q, hint, model, long, check(t) → righe, reply() }
//  (tutti i testi possono essere funzioni)
// ══════════════════════════════════════════════════════════════════
(function () {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const FATAL = { 'not-allowed': "⚠️ Permetti l'uso del microfono al browser.", 'service-not-allowed': "⚠️ Permetti l'uso del microfono al browser.", 'audio-capture': '⚠️ Non trovo il microfono: controlla che sia collegato.', 'network': '⚠️ Il riconoscimento vocale ha bisogno di internet: controlla la connessione.', 'language-not-supported': "⚠️ Il browser non riconosce l'inglese: prova con Chrome o Edge." };
  const ICON = { ok: '✅', half: '🟡', ko: '❌' };
  const HELP_KEY = 'oralchat_help';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const val = x => typeof x === 'function' ? x() : x;
  const norm = s => (' ' + s.toLowerCase().replace(/[’`]/g, "'").replace(/[.,!?;:"“”]/g, ' ').replace(/\s+/g, ' ') + ' ')
    .replace(/\bgray\b/g, 'grey').replace(/\bblond\b/g, 'blonde').replace(/\bmiddle aged?\b/g, 'middle-aged').replace(/\bmedium length\b/g, 'medium-length')
    .replace(/\b(he|she)s\b/g, "$1's").replace(/ im /g, " i'm ");

  let help = true;
  try { help = localStorage.getItem(HELP_KEY) !== '0'; } catch (e) {}

  const css = `
  .oc-log { display: flex; flex-direction: column; gap: 8px; max-height: 300px; overflow-y: auto; padding: 4px 2px 8px; margin-bottom: 10px; }
  .oc-bub { max-width: 90%; padding: 9px 12px; border-radius: 14px; font-size: 14.5px; line-height: 1.45; }
  .oc-bub.bot { align-self: flex-start; background: var(--card); border-bottom-left-radius: 4px; }
  .oc-bub.bot::before { content: '🤖 '; }
  .oc-bub.me { align-self: flex-end; background: rgba(62,198,255,.16); border-bottom-right-radius: 4px; }
  .oc-bub.me::before { content: '🧑 '; }
  .oc-bub.sys { align-self: center; color: var(--muted); font-size: 12.5px; text-align: center; }
  .oc-bub .fbl { display: block; font-size: 12.5px; margin-top: 4px; }
  .oc-turn { background: rgba(255,255,255,.04); border: 1px solid var(--border); border-radius: 14px; padding: 12px 14px; }
  .oc-turn .ti { font-weight: 800; font-size: 16px; line-height: 1.4; }
  .oc-turn .th { font-size: 14px; color: var(--accent2); margin-top: 4px; }
  .oc-turn .tm { background: rgba(6,214,160,.12); border: 1px solid rgba(6,214,160,.45); border-radius: 10px; padding: 8px 12px; margin-top: 8px; color: #c9f7ea; font-size: 15px; line-height: 1.5; }
  .oc-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; align-items: center; }
  .oc-acts input { flex: 1; min-width: 180px; font: inherit; padding: 9px 12px; border-radius: 10px; border: 1px solid var(--border); background: var(--card); color: var(--text); }
  .btn.oc-mic { background: #ff5d8f; color: #fff; border-color: transparent; font-size: 16px; padding: 11px 18px; }
  .btn.oc-mic.on { background: #e63946; animation: ocpulse 1.2s ease-in-out infinite; }
  @keyframes ocpulse { 50% { box-shadow: 0 0 0 8px rgba(230,57,70,.2); } }
  .oc-fb { list-style: none; padding: 0 !important; margin-top: 10px; }
  .oc-fb li { font-size: 13.5px; line-height: 1.5; }
  .oc-fb li.ko { color: #ffb3bf; } .oc-fb li.half { color: #ffe2a3; }
  .oc-score { font-weight: 800; color: var(--gold); font-size: 14px; margin-top: 4px; }
  .oc-end { text-align: center; } .oc-end .big { font-family: 'Bebas Neue', sans-serif; font-size: 30px; letter-spacing: 1px; color: var(--gold); }
  .oc-end .oc-acts { justify-content: center; }`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ── microfono: il browser chiude da solo alle pause, finché serve lo si riaccende e si accumula il testo ──
  let rec = null, busy = false, wanted = false, stopT = null, silT = null, cancelled = false;
  function listen(o) {
    if (!SpeechRec || busy) return false;
    if (window.speechSynthesis) speechSynthesis.cancel();   // il robot non deve finire nel microfono
    let text = '', fails = 0, fatal = false, heardAny = false;
    wanted = true; cancelled = false;
    const arm = () => { if (!o.silence) return; clearTimeout(silT); silT = setTimeout(stop, heardAny ? o.silence : 9000); };
    const finish = () => {
      busy = false; wanted = false; clearTimeout(stopT); clearTimeout(silT);
      if (cancelled) return;
      o.onEnd();
      if (text.trim()) o.onText(text.trim());
      else if (!fatal) o.note('⚠️ Non ho sentito niente: riprova, parlando vicino al microfono.');
    };
    const start = () => {
      const r = new SpeechRec(); r.lang = 'en-GB'; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
      const t0 = Date.now(); let heard = false;
      r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) text += ' ' + e.results[i][0].transcript; heard = true; heardAny = true; } arm(); };
      r.onerror = e => { if (FATAL[e.error]) { fatal = true; wanted = false; o.note(FATAL[e.error]); } };
      r.onend = () => {
        if (rec !== r) return;
        fails = !heard && Date.now() - t0 < 1000 ? fails + 1 : 0;   // ripartenze a vuoto: il microfono non va
        if (wanted && !cancelled && fails < 5) { try { start(); return; } catch (err) {} }
        rec = null; finish();
      };
      r.start(); rec = r;
    };
    try { start(); } catch (e) { rec = null; wanted = false; return false; }
    busy = true; arm();
    stopT = setTimeout(() => { if (busy) stop(); }, o.max * 1000);
    return true;
  }
  function stop() { wanted = false; clearTimeout(stopT); clearTimeout(silT); if (rec) { try { rec.stop(); } catch (e) {} } }

  // ── la conversazione ──
  let C = null, advT = null;
  function speak(text) {
    if (!window.speechSynthesis || !text) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'en-GB'; u.rate = 0.9; u.pitch = 1.1;
    const vs = speechSynthesis.getVoices(), v = vs.find(v => /en[-_]GB/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  function cancel() {
    clearTimeout(advT);
    if (busy) { cancelled = true; stop(); busy = false; rec = null; }
  }
  // o: { el, turns, hello, audio() → bool, onStep(i), onNew() }
  function start(o, from = 0) {
    cancel();
    C = { o, step: from, log: [], fb: null, tries: 0, first: 0, done: 0, passed: false, model: false, note: '' };
    if (o.hello) C.log.push({ who: 'sys', text: o.hello });
    ask();
    o.onStep && o.onStep(C.step);
    render();
  }
  function ask(prefix) {
    const T = C.o.turns[C.step];
    const q = T ? val(T.q) : '';
    const text = [prefix, q].filter(Boolean).join(' ');
    if (text) C.log.push({ who: 'bot', text });
    return text;
  }
  function render() {
    const el = C.o.el, turns = C.o.turns;
    el.innerHTML = `<div class="seg" role="group" aria-label="Aiuti"><button type="button" data-oc="help1" aria-pressed="${help}">💡 Con aiuti</button><button type="button" data-oc="help0" aria-pressed="${!help}">🙈 Senza aiuti (come in verifica)</button></div>
      <div class="oc-log" aria-live="polite" style="margin-top:10px">${C.log.map(l => `<div class="oc-bub ${l.who}">${esc(l.text)}${l.fb ? `<span class="fbl">${l.fb}</span>` : ''}</div>`).join('')}</div>
      <div class="oc-box">${C.step >= turns.length ? endHTML() : turnHTML()}</div><p class="note oc-note">${esc(C.note)}</p>`;
    const log = el.querySelector('.oc-log'); log.scrollTop = log.scrollHeight;
  }
  function endHTML() {
    return `<div class="oc-turn oc-end"><div class="big">🎉 Interrogazione di prova finita!</div><p>Risposte giuste al primo colpo: <b>${C.first} / ${C.done}</b>${C.done && C.first === C.done ? ' · perfetto! 🏆' : ''}</p>
      <div class="oc-acts"><button type="button" class="btn primary" data-oc="new">🎲 Nuovo personaggio</button><button type="button" class="btn" data-oc="again">↺ Rifai</button></div></div>`;
  }
  function turnHTML() {
    const T = C.o.turns[C.step];
    const n = C.fb ? C.fb.filter(x => x.s === 'ok').length : 0;
    const fb = C.fb ? `<ul class="oc-fb">${C.fb.map(x => `<li class="${x.s}">${ICON[x.s]} ${x.m}</li>`).join('')}</ul><div class="oc-score">${n} / ${C.fb.length}</div>` : '';
    return `<div class="oc-turn"><div class="ti">${C.step + 1}/${C.o.turns.length} · ${val(T.it)}</div>${help && T.hint ? `<div class="th">${esc(val(T.hint))}</div>` : ''}
      <div class="oc-acts">${SpeechRec ? `<button type="button" class="btn oc-mic ${busy ? 'on' : ''}" data-oc="mic">${busy ? '⏹ Ho finito' : '🎤 Parla'}</button>` : `<input class="oc-input" placeholder="Scrivi la tua risposta" autocomplete="off"><button type="button" class="btn primary" data-oc="send">Invia</button>`}
      <button type="button" class="btn" data-oc="say" title="Riascolta il robot">🔊</button>
      <button type="button" class="btn" data-oc="model">${C.model ? '🙈 Nascondi' : '👁 Esempio'}</button>
      ${C.fb ? `<button type="button" class="btn ${C.passed ? 'gold' : ''}" data-oc="next">${C.passed ? '➡️ Avanti' : '➡️ Vai avanti comunque'}</button>` : `<button type="button" class="btn" data-oc="next">⏭ Salta</button>`}
      <button type="button" class="btn" title="Ricomincia" data-oc="again">↺</button></div>${C.model ? `<div class="tm">${esc(val(T.model))}</div>` : ''}${fb}</div>`;
  }
  function answer(raw) {
    if (!C || C.step >= C.o.turns.length) return;
    clearTimeout(advT);
    C.note = '';
    const T = C.o.turns[C.step];
    C.fb = T.check(norm(raw));
    C.tries++;
    C.passed = !C.fb.some(x => x.s === 'ko');
    const last = C.log[C.log.length - 1];
    if (last && last.who === 'me') C.log.pop();
    C.log.push({ who: 'me', text: raw });
    render();
    // le risposte brevi tutte giuste vanno avanti da sole; quelle lunghe no, così si legge il feedback
    if (!T.long && C.fb.every(x => x.s === 'ok')) advT = setTimeout(next, 1400);
  }
  function next() {
    clearTimeout(advT); cancel();
    const T = C.o.turns[C.step], last = C.log[C.log.length - 1];
    if (last && last.who === 'me') {
      last.fb = C.fb.map(x => ICON[x.s]).join('');
      C.done++; if (C.tries === 1 && C.passed) C.first++;
    }
    const reply = last && last.who === 'me' && T.reply ? T.reply() : '';
    C.step++; C.fb = null; C.tries = 0; C.passed = false; C.model = false; C.note = '';
    const said = C.step < C.o.turns.length ? ask(reply) : (reply ? (C.log.push({ who: 'bot', text: reply }), reply) : '');
    C.o.onStep && C.o.onStep(C.step);
    render();
    if (C.o.audio()) speak(said);
  }
  function mic() {
    if (busy) { stop(); return; }
    const long = !!C.o.turns[C.step].long;
    const ok = listen({
      silence: long ? 0 : 3500, max: long ? 180 : 40, onText: answer, onEnd: () => { C.note = ''; render(); },
      note: m => { C.note = m; const n = C.o.el.querySelector('.oc-note'); if (n) n.textContent = m; },
    });
    if (!ok) return;
    C.note = long ? 'Parla adesso… puoi fare pause: ti ascolto finché non premi ⏹.' : 'Parla adesso… mi fermo da solo quando smetti.';
    render();
  }
  function typed() { const i = C.o.el.querySelector('.oc-input'); if (i && i.value.trim()) answer(i.value.trim()); }
  function onClick(e) {
    const b = e.target.closest('[data-oc]'); if (!b || !C || !C.o.el.contains(b)) return;
    const a = b.dataset.oc;
    if (a === 'mic') mic();
    else if (a === 'send') typed();
    else if (a === 'say') { const l = [...C.log].reverse().find(x => x.who === 'bot'); if (l) speak(l.text); }
    else if (a === 'model') { C.model = !C.model; render(); }
    else if (a === 'next') next();
    else if (a === 'again') start(C.o);
    else if (a === 'new') C.o.onNew();
    else { help = a === 'help1'; try { localStorage.setItem(HELP_KEY, help ? '1' : '0'); } catch (er) {} render(); }
  }
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && C && e.target.classList && e.target.classList.contains('oc-input')) typed(); });

  window.OralChat = {
    start,
    stop: cancel,
    jump: i => start(C.o, i),
    OK: m => ({ s: 'ok', m }), HALF: m => ({ s: 'half', m }), KO: m => ({ s: 'ko', m }),
  };
})();
