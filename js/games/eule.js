/* Eulen-Wache – Tiere schauen nachts aus ihren Löchern. Die Eule ruft, wen er finden soll:
 * schnell das richtige Tier antippen, die anderen in Ruhe lassen (Aufmerksamkeit + Impulse bremsen).
 * Endlos: Mit der Zeit gibt es mehr Löcher, mehr Tiere gleichzeitig, neue Tiere und neue Regeln.
 * Ganz ohne Lesen: Die Regel steht als Bildkarte da und die Eule sagt sie an. */
'use strict';

(() => {
  // Reihenfolge = Reihenfolge, in der die Tiere ins Spiel kommen (gut unterscheidbare zuerst)
  const ANIMALS = [
    { e: '🐸', n: 'den Frosch', t: ['swim'] }, { e: '🐶', n: 'den Hund', t: [] }, { e: '🐷', n: 'das Schwein', t: [] },
    { e: '🐮', n: 'die Kuh', t: [] }, { e: '🐘', n: 'den Elefanten', t: [] }, { e: '🦒', n: 'die Giraffe', t: [] },
    { e: '🐼', n: 'den Panda', t: [] }, { e: '🐧', n: 'den Pinguin', t: ['swim'] }, { e: '🐵', n: 'den Affen', t: [] },
    { e: '🦓', n: 'das Zebra', t: [] }, { e: '🐰', n: 'den Hasen', t: [] }, { e: '🐻', n: 'den Bären', t: [] },
    { e: '🦆', n: 'die Ente', t: ['fly', 'swim'] }, { e: '🐴', n: 'das Pferd', t: [] }, { e: '🐊', n: 'das Krokodil', t: ['swim'] },
    { e: '🦜', n: 'den Papagei', t: ['fly'] }, { e: '🐔', n: 'das Huhn', t: [] }, { e: '🦛', n: 'das Nilpferd', t: ['swim'] },
    { e: '🐍', n: 'die Schlange', t: [] }, { e: '🐳', n: 'den Wal', t: ['swim'] },
  ];
  const EXTRA = [ // nur für die Regeln „fliegt“/„schwimmt“
    { e: '🐦', n: 'den Vogel', t: ['fly'] }, { e: '🦋', n: 'den Schmetterling', t: ['fly'] }, { e: '🐝', n: 'die Biene', t: ['fly'] },
    { e: '🐟', n: 'den Fisch', t: ['swim'] }, { e: '🐬', n: 'den Delfin', t: ['swim'] },
  ];
  const ALL = [...ANIMALS, ...EXTRA];
  const TAG = {
    fly: { icon: '🪽', ex: ['🦆', '🦜', '🐦'], say: 'jedes Tier, das fliegen kann' },
    swim: { icon: '💧', ex: ['🐸', '🐧', '🐳'], say: 'jedes Tier, das schwimmen kann' },
  };
  const byE = (e) => ALL.find((x) => x.e === e);

  // Stufen: Löcher, Tiere gleichzeitig [min,max], Zeit oben (ms), Zahl der Tierarten
  const STAGES = [null,
    { holes: 3, show: [1, 2], up: 3000, pool: 3 },
    { holes: 4, show: [1, 2], up: 2700, pool: 4, say: 'Ein neues Tier ist dabei!' },
    { holes: 6, show: [2, 2], up: 2500, pool: 5, say: 'Jetzt gibt es mehr Löcher!' },
    { holes: 6, show: [2, 3], up: 2300, pool: 6, switchEvery: 5, say: 'Ab jetzt ruft die Eule manchmal ein anderes Tier. Hör gut zu!' },
    { holes: 8, show: [2, 3], up: 2100, pool: 8, switchEvery: 5, tags: true, say: 'Manchmal sollst du jetzt alle Tiere finden, die fliegen – oder die schwimmen!' },
    { holes: 9, show: [3, 4], up: 1950, pool: 10, switchEvery: 4, tags: true, say: 'Noch mehr Tiere!' },
  ];
  const stageOf = (n) => {
    if (n < STAGES.length) return STAGES[n];
    const k = n - (STAGES.length - 1);
    return { holes: 9, show: [3, Math.min(5, 4 + Math.floor(k / 3))], up: Math.max(1050, Math.round(1950 * Math.pow(0.93, k))), pool: Math.min(ANIMALS.length, 10 + 2 * k), switchEvery: 4, tags: true };
  };
  const MODES = [{ start: 1 }, { start: 4 }];
  const WORLDS = [
    { name: 'Tiere finden', emoji: '🐸', img: 'assets/ui/animals/frog.webp', color: '#3aa76d', desc: 'Tiere schauen aus ihren Löchern. Tippe schnell auf das richtige!', say: 'Mit der Zeit kommen mehr Tiere dazu.' },
    { name: 'Eulen-Profi', emoji: '🦉', img: 'assets/ui/animals/owl.webp', color: '#5b4fbf', desc: 'Gleich mit vielen Löchern, vielen Tieren und neuen Regeln.', say: 'Für Profis!' },
  ];
  const LIVES = 5, PER_STAR = 3, PER_STAGE = 8;
  const NUM = ['null', 'einen', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
  const rint = (n) => Math.floor(Math.random() * n);

  function play(stage, li, api) {
    const M = MODES[li] || MODES[0];
    let stageN = M.start, S = stageOf(stageN);
    let rule = null, wavesSinceSwitch = 0, lives = LIVES, found = 0, foundStage = 0, meter = 0, stars = 0, shown = 0;
    let dead = false, ended = false, running = false, wave = null, taps = 0, wrong = 0;
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!dead) fn(); }, ms); timers.add(t); return t; };

    stage.innerHTML = `<div class="eule eule2">
      <div class="eule-top"><span class="eule-owl">${ani('🦉')}</span><div class="eule-rule"></div></div>
      <div class="e-hud"><span class="e-lives" aria-label="Leben"></span><span class="e-stage"></span>
        <span class="e-stars"><span class="k-meter">${'<i></i>'.repeat(PER_STAR)}</span><span class="e-pile"></span></span></div>
      <div class="e-board"></div>
      <div class="k-banner"></div>
      <div class="arcade-over" hidden><div><h2></h2><p class="k-over-text"></p><div class="k-over-stars"></div><p class="k-rec"></p>
        <div class="row"><button class="btn big primary" data-k="again">↻ Nochmal</button><button class="btn big" data-k="done">✔ Fertig</button></div></div></div>
      <div class="eule-start"><button class="btn big primary">▶ Los geht's</button></div>
    </div>`;
    const $s = (q) => stage.querySelector(q);
    const ruleEl = $s('.eule-rule'), owl = $s('.eule-owl'), board = $s('.e-board'), livesEl = $s('.e-lives'), stageEl = $s('.e-stage');
    const pileEl = $s('.e-pile'), meterEls = [...stage.querySelectorAll('.k-meter i')], banner = $s('.k-banner'), over = $s('.arcade-over'), startEl = $s('.eule-start');
    let holes = [];

    function buildBoard() {
      const n = S.holes;
      const narrow = (board.clientWidth || stage.clientWidth) < 520;
      const cols = narrow ? (n === 9 ? 3 : 2) : n <= 3 ? 3 : n <= 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : 3;
      board.style.setProperty('--cols', cols);
      board.dataset.n = n;
      board.innerHTML = Array.from({ length: n }, (_, k) => `<button class="e-hole" data-h="${k}" aria-label="Loch ${k + 1}">
        <span class="e-win"><span class="e-ani"></span></span><span class="e-mound"></span></button>`).join('');
      holes = [...board.querySelectorAll('.e-hole')].map((el) => ({ el, ani: el.querySelector('.e-ani'), it: null }));
    }
    function hud() {
      livesEl.innerHTML = Array.from({ length: LIVES }, (_, k) => `<i class="${k < lives ? 'on' : ''}">💛</i>`).join('');
      stageEl.textContent = `🌙 ${stageN}`;
      meterEls.forEach((m, k) => m.classList.toggle('on', k < meter));
    }
    const renderPile = () => { pileEl.innerHTML = starPile(shown); };
    let bannerT = 0;
    function showBanner(text, ms = 1600) {
      banner.textContent = text; banner.classList.add('on');
      clearTimeout(bannerT); bannerT = later(() => banner.classList.remove('on'), ms);
    }
    const ruleCard = (r) => r.k === 'one'
      ? `<span class="er-ok">${ani(r.v)}</span>`
      : `<span class="er-ok">${TAG[r.v].icon}<small>${TAG[r.v].ex.map((e) => ani(e)).join('')}</small></span>`;
    const ruleSay = (r) => (r.k === 'one' ? `Finde ${byE(r.v).n}!` : `Tippe auf ${TAG[r.v].say}!`);
    const isTarget = (it) => (rule.k === 'one' ? it.e === rule.v : it.t.includes(rule.v));
    const poolNow = () => ANIMALS.slice(0, S.pool);

    function newRule(announce) {
      const prev = rule;
      if (S.tags && Math.random() < 0.4) {
        const v = Math.random() < 0.5 ? 'fly' : 'swim';
        rule = { k: 'tag', v };
        if (prev && prev.k === 'tag' && prev.v === v) rule = { k: 'tag', v: v === 'fly' ? 'swim' : 'fly' };
      } else {
        const cands = poolNow().filter((a) => !prev || a.e !== prev.v);
        rule = { k: 'one', v: (prev ? pick(cands) : poolNow()[0]).e };
      }
      wavesSinceSwitch = 0;
      ruleEl.innerHTML = ruleCard(rule); ruleEl.classList.remove('pop'); void ruleEl.offsetWidth; ruleEl.classList.add('pop');
      if (announce) { sfx('up'); owl.classList.add('call'); later(() => owl.classList.remove('call'), 1600); api.say((prev ? 'Neue Aufgabe! ' : '') + ruleSay(rule)); }
      api.setHint('🦉 ' + (rule.k === 'one' ? 'Finde das Tier oben' : 'Finde alle Tiere wie oben'));
    }

    /* ---------- Wellen ---------- */
    let nextT = 0;
    const schedule = (ms) => { clearTimeout(nextT); timers.delete(nextT); nextT = later(nextWave, ms); };
    function nextWave() {
      if (ended || dead) return;
      if (!running) return schedule(400);
      if (S.switchEvery && wavesSinceSwitch >= S.switchEvery) { newRule(true); return schedule(2600); }
      wavesSinceSwitch++;
      const k = Math.min(S.holes, S.show[0] + rint(S.show[1] - S.show[0] + 1));
      const spots = shuffle(holes.map((_, i) => i)).slice(0, k);
      const items = [];
      if (rule.k === 'one') {
        const withTarget = Math.random() < 0.8;
        if (withTarget) items.push(byE(rule.v));
        const others = shuffle(poolNow().filter((a) => a.e !== rule.v));
        while (items.length < k) items.push(others[items.length % others.length]);
      } else {
        const yes = shuffle(ALL.filter((a) => a.t.includes(rule.v)));
        const no = shuffle(poolNow().filter((a) => !a.t.includes(rule.v)));
        const nYes = Math.random() < 0.15 ? 0 : Math.min(k, 1 + rint(Math.min(2, k)));
        for (let i = 0; i < nYes; i++) items.push(yes[i % yes.length]);
        while (items.length < k) items.push(no[(items.length - nYes) % no.length]);
      }
      const its = shuffle(items);
      wave = { left: its.filter((it) => isTarget(it)).length, holes: [] , done: false, at: performance.now() };
      spots.forEach((h, i) => {
        const H = holes[h]; H.it = its[i]; H.hit = false;
        H.ani.innerHTML = ani(H.it.e);
        H.el.classList.remove('hit', 'nope', 'up', 'missed'); void H.el.offsetWidth;
        later(() => { if (H.it) H.el.classList.add('up'); sfx('drop', { vol: 0.25 }); }, i * 140);
        wave.holes.push(H);
      });
      wave.timer = later(() => endWave(false), S.up + spots.length * 140);
    }
    function endWave(early) {
      if (!wave || wave.done) return;
      wave.done = true; clearTimeout(wave.timer);
      let missed = 0;
      for (const H of wave.holes) {
        if (H.it && isTarget(H.it) && !H.hit) { missed++; H.el.classList.add('missed'); }
      }
      if (missed) {
        api.track('misses', missed);
        if (stageN > 1 || M.start > 1) loseLife();
        else api.say(rule.k === 'one' ? `Da war ${byE(rule.v).n}! Schnell tippen!` : 'Da war eins! Schnell tippen!');
      }
      later(() => {
        for (const H of wave.holes) { H.el.classList.remove('up'); }
        later(() => { for (const H of wave.holes) { H.it = null; H.el.classList.remove('hit', 'nope', 'missed'); } if (!ended) schedule(300 + rint(400)); }, 320);
      }, early ? 250 : missed ? 650 : 120);
    }
    function tapHole(H) {
      if (!running || ended || !H.it || H.hit || !H.el.classList.contains('up') || !wave || wave.done) return;
      taps++;
      if (isTarget(H.it)) {
        H.hit = true; H.el.classList.add('hit');
        const rt = performance.now() - wave.at;
        api.track('found', 1); api.track('rtSum', Math.round(rt)); api.track('rtN', 1);
        sfx('good'); found++; foundStage++; meter++;
        if (meter >= PER_STAR) { meter = 0; earn(1, H.el); }
        hud();
        if (--wave.left <= 0) endWave(true);
        if (foundStage >= PER_STAGE) later(stageUp, 700);
      } else {
        H.el.classList.add('nope'); wrong++; api.track('falseTaps', 1);
        sfx('bump'); owl.classList.add('shake'); later(() => owl.classList.remove('shake'), 500);
        H.hit = true;
        loseLife();
      }
    }
    function loseLife() {
      if (ended) return;
      lives--; hud();
      livesEl.classList.remove('hurt'); void livesEl.offsetWidth; livesEl.classList.add('hurt');
      if (lives <= 0) gameOver();
    }
    function stageUp() {
      if (ended) return;
      foundStage = 0; stageN++; api.track('maxStage', stageN);
      const oldHoles = S.holes; S = stageOf(stageN);
      sfx('fanfare'); showBanner(`🌙 Stufe ${stageN}!`, 1800);
      earn(1, stageEl);
      if (S.holes !== oldHoles) {
        running = false;
        later(() => {
          if (wave) { wave.done = true; clearTimeout(wave.timer); }
          for (const H of holes) H.el.classList.remove('up');
          later(() => { buildBoard(); running = true; schedule(700); }, 350);
        }, 600);
      }
      if (S.say) api.say(S.say);
      hud();
    }

    /* ---------- Sterne ---------- */
    const flying = new Set();
    function earn(n, fromEl) {
      stars += n; api.bank(n);
      for (let k = 0; k < n; k++) {
        later(() => {
          const r = fromEl.getBoundingClientRect(); const t = pileEl.getBoundingClientRect();
          const sx = r.left + r.width / 2 - 22, sy = r.top + r.height / 2 - 22;
          const last = pileEl.lastElementChild ? pileEl.lastElementChild.getBoundingClientRect() : t;
          const tx = (last.width ? last.right : t.left) + 4 - 22, ty = (last.height ? last.top + last.height / 2 : t.top + 10) - 22;
          const img = document.createElement('img'); img.src = 'assets/ui/star_big.png'; img.className = 'k-fly'; img.alt = '';
          img.style.left = sx + 'px'; img.style.top = sy + 'px';
          document.body.appendChild(img); flying.add(img);
          requestAnimationFrame(() => requestAnimationFrame(() => { img.style.transform = `translate(${tx - sx}px, ${ty - sy}px) scale(.55)`; img.style.opacity = '0'; }));
          later(() => {
            img.remove(); flying.delete(img); shown++; renderPile(); sfx('coin');
            if (shown % 10 === 0) { sfx('fanfare'); showBanner('🌟 Zehn Sterne – ein großer Stern!', 1800); api.say('Zehn Sterne! Daraus wird ein großer Stern.'); }
          }, 780);
        }, k * 220);
      }
    }

    function gameOver() {
      if (ended) return;
      ended = true; running = false; sfx('over');
      if (wave) { wave.done = true; clearTimeout(wave.timer); }
      api.track('rounds', 1); api.track('maxStage', stageN); api.track('maxFound', found);
      const rec = stars > 0 && api.best(stars);
      later(() => {
        over.querySelector('h2').textContent = 'Die Nacht ist vorbei!';
        over.querySelector('.k-over-text').textContent = stars ? 'So viele Sterne hast du gesammelt:' : 'Diesmal kein Stern – probier es gleich nochmal!';
        over.querySelector('.k-over-stars').innerHTML = stars ? starPile(stars) : '';
        over.querySelector('.k-rec').textContent = rec ? '🏅 Neuer Rekord!' : '';
        over.hidden = false;
        if (rec) sfx('fanfare');
        const overLine = 'Die Nacht ist vorbei! ' + (stars ? `Du hast ${stars < NUM.length ? NUM[stars] : stars} ${stars === 1 ? 'Stern' : 'Sterne'} gesammelt.` + (rec ? ' Das ist ein neuer Rekord!' : ' Super gemacht!') : 'Macht nichts, probier es gleich nochmal.');
        if (window.Clips) Clips.play(rec ? 'record' : stars ? 'praise' : 'tryagain', { gap: 0, fallback: rec ? 'praise' : undefined, then: () => api.say(overLine) }); else api.say(overLine);
        setTimeout(() => over.querySelector('button').focus(), 30);
        if (api.roundOver) api.roundOver();
      }, 900);
    }

    /* ---------- Eingabe & Start ---------- */
    board.addEventListener('pointerdown', (e) => { const b = e.target.closest('.e-hole'); if (!b) return; e.preventDefault(); tapHole(holes[+b.dataset.h]); });
    board.addEventListener('click', (e) => { // Fernbedienung / Tastatur (pointerdown kommt dann nicht)
      if (e.detail !== 0) return; const b = e.target.closest('.e-hole'); if (b) tapHole(holes[+b.dataset.h]);
    });
    over.addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      if (b.dataset.k === 'again') api.restart(); else api.exit();
    });

    buildBoard(); hud(); renderPile(); newRule(false);
    const firstTime = !store.get('kk.euleHow', false);
    const intro = (firstTime
      ? 'Es ist Nacht. Gleich schauen Tiere aus ihren Löchern. Die Eule sagt dir, wen du suchst. Tippe ganz schnell darauf – aber die anderen Tiere lässt du in Ruhe! '
      : '') + ruleSay(rule) + ' Tippe auf Los, wenn du bereit bist.';
    api.say(intro);
    startEl.querySelector('button').addEventListener('click', () => {
      store.set('kk.euleHow', true);
      startEl.hidden = true; Speech.stop(); sfx('click'); running = true;
      api.say('Los! ' + ruleSay(rule)); schedule(1400);
    });
    setTimeout(() => startEl.querySelector('button').focus(), 50);

    return {
      destroy() { dead = true; for (const t of timers) clearTimeout(t); timers.clear(); for (const f of flying) f.remove(); },
      repeat() { api.say(ruleSay(rule)); },
      _t: { get st() { return { stageN, lives, found, stars, ended, rule, holes: S.holes }; }, get wave() { return wave; }, holes: () => holes, tapHole: (i) => tapHole(holes[i]), stageUp },
    };
  }

  GameKit.register({
    id: 'eule', title: 'Eulen-Wache', emoji: '🦉', color: '#5b4fbf', learning: true, endless: true,
    short: 'Tiere schauen aus Löchern – schnell das richtige finden',
    about: 'Nachts schauen Tiere aus ihren Löchern. Die Eule sagt, wen du suchst. Tippe schnell auf das richtige Tier und lass die anderen in Ruhe.',
    chooseSay: 'Willst du ganz am Anfang starten oder gleich als Eulen-Profi? Tippe auf ein Bild.',
    worlds: WORLDS,
    play,
    insights(a, b, trend) {
      const out = [];
      const rate = (x) => { const n = (x.m.found || 0) + (x.m.falseTaps || 0); return n ? Math.round(100 * (x.m.falseTaps || 0) / n) : null; };
      const rt = (x) => (x.m.rtN ? Math.round(x.m.rtSum / x.m.rtN) : null);
      if (a.m.found) out.push(`${a.m.found} Tiere gefunden ${trend(a.m.found, b.m.found || null)}`);
      if (rate(a) != null) out.push(`Falsches Tier angetippt: ${rate(a)} % der Tipper ${trend(rate(a), rate(b), { higherIsBetter: false, fmt: (v) => v + ' %' })}`);
      if (rt(a) != null) out.push(`Reaktionszeit: ${(rt(a) / 1000).toFixed(2)} s ${trend(rt(a), rt(b), { higherIsBetter: false, fmt: (v) => (v / 1000).toFixed(2) + ' s' })}`);
      if (a.m.maxStage) out.push(`Höchste Stufe: ${a.m.maxStage} ${trend(a.m.maxStage, b.m.maxStage || null)}`);
      return out;
    },
    _stages: STAGES,
  });
})();
