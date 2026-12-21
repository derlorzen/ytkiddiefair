/* Eulen-Wache – Impulse bremsen, aufmerksam bleiben, Regeln wechseln (Go/No-Go).
 * Ganz ohne Lesen: Die Regel steht als Bildkarte da und die Eule sagt sie an.
 * Welten: ein Tier · Eigenschaften · „nur dieses nicht“ · Regelwechsel · Ampel (warten können). */
'use strict';

(() => {
  const ITEMS = [
    { e: '🐦', n: 'der Vogel', t: ['fly'] }, { e: '🦋', n: 'der Schmetterling', t: ['fly'] }, { e: '🐝', n: 'die Biene', t: ['fly'] },
    { e: '🦆', n: 'die Ente', t: ['fly', 'swim'] }, { e: '🦉', n: 'die Eule', t: ['fly'] }, { e: '🐞', n: 'der Marienkäfer', t: ['fly', 'red'] },
    { e: '🦅', n: 'der Adler', t: ['fly'] }, { e: '🐟', n: 'der Fisch', t: ['swim'] }, { e: '🐳', n: 'der Wal', t: ['swim'] },
    { e: '🐙', n: 'der Krake', t: ['swim'] }, { e: '🦀', n: 'der Krebs', t: ['swim', 'red'] }, { e: '🐠', n: 'der Fisch', t: ['swim'] },
    { e: '🐬', n: 'der Delfin', t: ['swim'] }, { e: '🐢', n: 'die Schildkröte', t: ['swim'] }, { e: '🐶', n: 'der Hund', t: [] },
    { e: '🐱', n: 'die Katze', t: [] }, { e: '🐭', n: 'die Maus', t: [] }, { e: '🐮', n: 'die Kuh', t: [] }, { e: '🐷', n: 'das Schwein', t: [] },
    { e: '🐸', n: 'der Frosch', t: ['swim'] }, { e: '🐌', n: 'die Schnecke', t: [] }, { e: '🦊', n: 'der Fuchs', t: [] },
    { e: '🐘', n: 'der Elefant', t: [] }, { e: '🦒', n: 'die Giraffe', t: [] }, { e: '🍎', n: 'der Apfel', t: ['red'] },
    { e: '🍓', n: 'die Erdbeere', t: ['red'] }, { e: '🚒', n: 'das Feuerwehrauto', t: ['red'] }, { e: '🌹', n: 'die Rose', t: ['red'] },
    { e: '🍒', n: 'die Kirschen', t: ['red'] }, { e: '🐧', n: 'der Pinguin', t: ['swim'] }, { e: '🐼', n: 'der Panda', t: [] },
  ];
  const ANIMALS = ITEMS.filter((x) => !['🍎', '🍓', '🚒', '🌹', '🍒'].includes(x.e));
  const TAG = {
    fly: { icon: '🪽', ex: ['🐦', '🦋', '🐝'], say: 'Tiere, die fliegen können', short: 'fliegen' },
    swim: { icon: '💧', ex: ['🐟', '🐳', '🦆'], say: 'Tiere, die schwimmen können', short: 'schwimmen' },
    red: { icon: '🟥', ex: ['🍎', '🦀', '🚒'], say: 'alles, was rot ist', short: 'rot' },
  };
  const ONE = ['🐸', '🐶', '🐷', '🦒', '🐘', '🐧', '🐼', '🐮'];

  /* ---------- Level ---------- */
  // rule: { k: 'one'|'tag'|'notone'|'nottag', v }   wait: Ampel-Modus
  const LV = [];
  for (let k = 0; k < 6; k++) LV.push({ w: 0, rules: [{ k: 'one', v: ONE[k] }], n: 12, win: 2300 - k * 140, go: 0.4 });
  ['fly', 'swim', 'red', 'fly', 'swim', 'red'].forEach((t, k) => LV.push({ w: 1, rules: [{ k: 'tag', v: t }], n: 14, win: 2100 - k * 120, go: 0.45 }));
  [['notone', '🐶'], ['notone', '🐱'], ['nottag', 'fly'], ['notone', '🐸'], ['nottag', 'swim'], ['nottag', 'red']]
    .forEach(([r, v], k) => LV.push({ w: 2, rules: [{ k: r, v }], n: 16, win: 1900 - k * 110, go: 0.75, pool: r === 'notone' ? ANIMALS : ITEMS }));
  [
    [{ k: 'one', v: '🐸' }, { k: 'one', v: '🐶' }], [{ k: 'tag', v: 'fly' }, { k: 'tag', v: 'swim' }],
    [{ k: 'one', v: '🐱' }, { k: 'notone', v: '🐱' }], [{ k: 'tag', v: 'red' }, { k: 'nottag', v: 'red' }],
    [{ k: 'tag', v: 'swim' }, { k: 'nottag', v: 'fly' }, { k: 'one', v: '🐌' }], [{ k: 'nottag', v: 'swim' }, { k: 'tag', v: 'fly' }, { k: 'notone', v: '🦊' }],
  ].forEach((rules, k) => LV.push({ w: 3, rules, n: 18, win: 1900 - k * 90, go: 0.5 }));
  [[null], [{ k: 'one', v: '🐸' }], [{ k: 'tag', v: 'fly' }], [{ k: 'tag', v: 'red' }], [{ k: 'notone', v: '🐶' }], [{ k: 'tag', v: 'swim' }]]
    .forEach(([r], k) => LV.push({ w: 4, wait: true, rules: [r || { k: 'all' }], n: 12 + Math.min(4, k), win: 1500 - k * 60, go: r ? 0.6 : 1 }));

  const isGo = (rule, it) => ({
    all: () => true,
    one: () => it.e === rule.v,
    tag: () => it.t.includes(rule.v),
    notone: () => it.e !== rule.v,
    nottag: () => !it.t.includes(rule.v),
  }[rule.k])();
  const itemByE = (e) => ITEMS.find((x) => x.e === e);
  function ruleSay(rule) {
    if (rule.k === 'all') return 'Tippe bei jedem Tier – aber erst, wenn die Ampel grün ist!';
    if (rule.k === 'one') return `Tippe nur, wenn ${itemByE(rule.v).n} kommt!`;
    if (rule.k === 'tag') return `Tippe nur bei ${TAG[rule.v].say}!`;
    if (rule.k === 'notone') return `Tippe bei allen Tieren – nur bei ${dat(itemByE(rule.v).n)} nicht!`;
    return `Tippe bei allem – nur nicht bei ${TAG[rule.v].say.replace('alles, was', 'dem, was')}!`;
  }
  const dat = (n) => n.replace(/^der /, 'dem ').replace(/^die /, 'der ').replace(/^das /, 'dem ');
  function ruleCard(rule) {
    const ok = (x) => `<span class="er-ok">${x}</span>`, no = (x) => `<span class="er-no">${x}</span>`;
    if (rule.k === 'all') return ok('👆 alle');
    if (rule.k === 'one') return ok(ani(rule.v));
    if (rule.k === 'tag') return ok(`${TAG[rule.v].icon}<small>${TAG[rule.v].ex.map((e) => ani(e)).join('')}</small>`);
    if (rule.k === 'notone') return ok('👆 alle') + no(ani(rule.v));
    return ok('👆 alle') + no(`${TAG[rule.v].icon}<small>${TAG[rule.v].ex.map((e) => ani(e)).join('')}</small>`);
  }

  /* ---------- Spiel ---------- */
  function play(stage, li, api) {
    const L = LV[li];
    const first = api.indexInWorld === 0;           // erstes Level einer Welt: langsamer, mit Erklärungen
    const slow = first ? 1.35 : 1;
    const pool = L.pool || (L.rules.some((r) => r.k === 'tag' || r.k === 'nottag') ? ITEMS : ANIMALS);
    stage.innerHTML = `<div class="eule">
      <div class="eule-top"><span class="eule-owl">${ani('🦉')}</span><div class="eule-rule"></div></div>
      <div class="g-progress"></div>
      <button class="eule-field" aria-label="Tippen"><span class="eule-light" hidden></span><span class="eule-item"></span><span class="eule-fb"></span></button>
      <div class="eule-start"><button class="btn big primary">▶ Los geht's</button></div>
    </div>`;
    const ruleEl = stage.querySelector('.eule-rule'), field = stage.querySelector('.eule-field');
    const itemEl = stage.querySelector('.eule-item'), fbEl = stage.querySelector('.eule-fb'), light = stage.querySelector('.eule-light');
    const owl = stage.querySelector('.eule-owl'), prog = stage.querySelector('.g-progress'), startEl = stage.querySelector('.eule-start');

    // Ablaufplan: pro Durchgang Regel, Tier, Tippen erwünscht?
    const per = Math.ceil(L.n / L.rules.length);
    const trials = [];
    L.rules.forEach((rule, ri) => {
      const goN = Math.round(per * L.go);
      const flags = shuffle([...Array(goN).fill(true), ...Array(per - goN).fill(false)]);
      for (const go of flags) {
        const cands = pool.filter((it) => isGo(rule, it) === go);
        trials.push({ rule, ri, go, it: pick(cands.length ? cands : pool) });
      }
    });
    // Ampel-Modus ohne Regel: einige Durchgänge mit „gelb bleibt“ – nur warten
    const marks = [];
    let i = -1, timer = null, dead = false, phase = 'idle', shownAt = 0, tapped = false, ruleIdx = -1;
    let errors = 0, hits = 0;

    const drawProg = () => { prog.innerHTML = trials.map((_, k) => `<i class="${marks[k] || ''} ${k === i ? 'now' : ''}"></i>`).join(''); };
    const setRule = (r) => { ruleEl.innerHTML = ruleCard(r); ruleEl.classList.remove('pop'); void ruleEl.offsetWidth; ruleEl.classList.add('pop'); };
    const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(() => { if (!dead) fn(); }, ms); };
    const feedback = (cls, txt) => { field.classList.remove('ok', 'bad', 'miss'); if (cls) { void field.offsetWidth; field.classList.add(cls); } fbEl.textContent = txt || ''; };

    function intro() {
      setRule(L.rules[0]); ruleIdx = 0;
      const how = L.wait
        ? 'Hier gibt es eine Ampel. Am Anfang ist sie rot. Warte! Erst wenn sie grün wird, tippst du ganz schnell. '
        : 'Gleich kommen nacheinander viele Bilder. ';
      const rule = ruleSay(L.rules[0]);
      const rest = L.rules.length > 1 ? ' Pass gut auf: Mitten im Spiel ruft die Eule eine neue Regel!' : '';
      const tapHow = ' Tippen kannst du überall auf das große Feld.';
      api.say((first ? how : '') + rule + rest + (first ? tapHow : '') + ' Tippe auf Los, wenn du bereit bist.');
      api.setHint('🦉 ' + (L.wait ? '🔴 warten · 🟢 tippen' : 'Schau auf die Karte oben'));
      drawProg();
    }
    function next() {
      i++;
      if (i >= trials.length) return finish();
      const t = trials[i];
      if (t.ri !== ruleIdx) {           // Regelwechsel
        ruleIdx = t.ri; phase = 'switch'; itemEl.textContent = ''; light.hidden = true;
        sfx('up'); owl.classList.add('call'); setRule(t.rule);
        api.say('Achtung, neue Regel! ' + ruleSay(t.rule));
        return later(() => { owl.classList.remove('call'); show(t); }, 4800);
      }
      later(() => show(t), 350 + Math.random() * 600);
    }
    function show(t) {
      drawProg(); tapped = false; feedback('', '');
      itemEl.innerHTML = ani(t.it.e); itemEl.classList.remove('in'); void itemEl.offsetWidth; itemEl.classList.add('in');
      if (L.wait) {
        phase = 'red'; light.hidden = false; light.className = 'eule-light red';
        later(() => { phase = 'go'; light.className = 'eule-light green'; shownAt = performance.now(); later(() => end(t), L.win * slow); }, 700 + Math.random() * 1800);
      } else {
        phase = 'go'; shownAt = performance.now();
        later(() => end(t), L.win * slow);
      }
    }
    function tap() {
      if (dead) return;
      if (phase === 'red') {               // zu früh
        phase = 'done'; errors++; api.track('early', 1); marks[i] = 'miss';
        feedback('bad', 'zu früh'); sfx('bump'); owl.classList.add('shake');
        if (first) api.say('Zu früh! Warte auf Grün.');
        return later(() => { owl.classList.remove('shake'); light.hidden = true; next(); }, 900);
      }
      if (phase !== 'go' || tapped) return;
      tapped = true; const t = trials[i];
      if (t.go) {
        const rt = performance.now() - shownAt;
        hits++; api.track('rtSum', Math.round(rt)); api.track('rtN', 1);
        feedback('ok', ''); sfx('coin'); marks[i] = 'ok';
      } else {
        errors++; api.track('falseTaps', 1); feedback('bad', ''); sfx('bump'); marks[i] = 'miss';
        owl.classList.add('shake'); setTimeout(() => owl.classList.remove('shake'), 500);
        if (first) api.say(`Halt! ${t.it.n.replace(/^./, (c) => c.toUpperCase())} – da nicht tippen.`);
      }
      phase = 'done'; drawProg();
      later(() => { itemEl.textContent = ''; light.hidden = true; next(); }, 600);
    }
    function end(t) {
      if (phase === 'done') return;
      phase = 'done';
      if (!t.go) { marks[i] = 'ok'; feedback('ok', ''); }                  // richtig gewartet
      else { errors++; api.track('misses', 1); marks[i] = 'miss'; feedback('miss', ''); if (first) api.say('Da hättest du tippen dürfen.'); }
      if (!t.go || L.wait) api.track('nogo', t.go ? 0 : 1);
      if (L.wait) api.track('waits', 1);
      api.track('trials', 1);
      drawProg();
      later(() => { itemEl.textContent = ''; light.hidden = true; next(); }, 450);
    }
    function finish() {
      phase = 'idle'; itemEl.innerHTML = ani('🦉'); light.hidden = true;
      const n = trials.length;
      if (errors > n / 3) {
        api.say('Das war noch knifflig. Wir üben das gleich nochmal – du schaffst das!');
        startEl.hidden = false; startEl.querySelector('button').textContent = '🔁 Nochmal';
        startEl.querySelector('button').onclick = () => api.restart();
        return;
      }
      api.win(errors <= 1 ? 3 : errors <= 3 ? 2 : 1);
    }

    field.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(); });
    const onKey = (e) => {
      if (screen !== 'game' || !$('#game-win').hidden || !startEl.hidden) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); if (e.type === 'keydown' && !e.repeat) tap(); }
    };
    window.addEventListener('keydown', onKey, true);
    startEl.querySelector('button').addEventListener('click', () => {
      startEl.hidden = true; Speech.stop(); sfx('click'); drawProg();
      api.say(L.wait ? 'Los!' : 'Los!'); later(next, 900);
    });
    setTimeout(() => startEl.querySelector('button').focus(), 50);
    intro();

    return {
      destroy() { dead = true; clearTimeout(timer); window.removeEventListener('keydown', onKey, true); },
      repeat() { api.say(ruleSay(L.rules[Math.max(0, ruleIdx)])); },
    };
  }

  GameKit.register({
    id: 'eule', title: 'Eulen-Wache', emoji: '🦉', color: '#8d6e63', learning: true,
    short: 'Genau hinschauen, nur im richtigen Moment tippen',
    about: 'Die Eule sagt dir eine Regel. Tippe nur, wenn das richtige Bild kommt – und warte, wenn es das falsche ist.',
    worlds: [
      { name: 'Ein Tier', emoji: '🐸', levels: 6, desc: 'Tippe nur bei einem bestimmten Tier.' },
      { name: 'Fliegen, schwimmen, rot', emoji: '🪽', levels: 6, desc: 'Tippe bei allem, was fliegt – oder schwimmt – oder rot ist.' },
      { name: 'Nur dieses nicht!', emoji: '🚫', levels: 6, desc: 'Tippe fast immer – nur bei einem nicht. Das ist schwer!' },
      { name: 'Neue Regel!', emoji: '🔔', levels: 6, desc: 'Mitten im Spiel ändert die Eule die Regel.' },
      { name: 'Ampel', emoji: '🚦', levels: 6, desc: 'Warte auf Grün – dann ganz schnell tippen.' },
    ],
    play,
    insights(a, b, trend) {
      const out = [];
      const rate = (x) => { const n = (x.m.nogo || 0) + (x.m.waits || 0); return n ? Math.round(100 * ((x.m.falseTaps || 0) + (x.m.early || 0)) / n) : null; };
      const rt = (x) => (x.m.rtN ? Math.round(x.m.rtSum / x.m.rtN) : null);
      if (rate(a) != null) out.push(`Vorschnell getippt: ${rate(a)} % der Momente, in denen er warten sollte ${trend(rate(a), rate(b), { higherIsBetter: false, fmt: (v) => v + ' %' })}`);
      if (rt(a) != null) out.push(`Reaktionszeit: ${(rt(a) / 1000).toFixed(2)} s ${trend(rt(a), rt(b), { higherIsBetter: false, fmt: (v) => (v / 1000).toFixed(2) + ' s' })}`);
      if (a.m.trials) out.push(`Verpasst: ${Math.round(100 * (a.m.misses || 0) / a.m.trials)} % der Bilder`);
      return out;
    },
    _levels: LV,
  });
})();
