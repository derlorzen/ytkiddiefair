/* Logik-Detektiv – Schlussfolgern ohne Lesen: Tiere in Häuser setzen, passend zu Hinweisen.
 * Jeder Hinweis ist eine Bildkarte und wird vorgelesen (antippen = nochmal hören).
 * Die Rätsel werden so erzeugt, dass es genau eine Lösung gibt – und kein Hinweis überflüssig ist. */
'use strict';

(() => {
  // Tiere mit Kenney-Bild (ani() in kit.js); g = Geschlecht für der/die/das
  const ANIMALS = [
    { e: '🐶', n: 'Hund', g: 'm' }, { e: '🐰', n: 'Hase', g: 'm' }, { e: '🐸', n: 'Frosch', g: 'm' }, { e: '🐼', n: 'Panda', g: 'm' },
    { e: '🦆', n: 'Ente', g: 'f' }, { e: '🐧', n: 'Pinguin', g: 'm' }, { e: '🐮', n: 'Kuh', g: 'f' }, { e: '🐷', n: 'Schwein', g: 'n' },
    { e: '🦒', n: 'Giraffe', g: 'f' }, { e: '🐔', n: 'Huhn', g: 'n' }, { e: '🐘', n: 'Elefant', g: 'm' }, { e: '🐵', n: 'Affe', g: 'm' },
  ];
  const ORD = ['ersten', 'zweiten', 'dritten', 'vierten', 'fünften'];
  const HOUSE_COL = ['#ff8a80', '#82b1ff', '#ffe082', '#a5d6a7', '#ce93d8'];
  const nom = (a) => (a.g === 'f' ? 'die ' : 'der ') + a.n;
  const Nom = (a) => (a.g === 'f' ? 'Die ' : a.g === 'n' ? 'Das ' : 'Der ') + a.n;
  const dat = (a) => (a.g === 'f' ? 'der ' : 'dem ') + a.n;

  // Welten: Anzahl Häuser, erlaubte Hinweisarten
  const WORLDS = [
    { n: 3, types: ['at', 'notAt'], levels: 8 },
    { n: 3, types: ['at', 'notAt', 'leftOf', 'nextTo'], levels: 8 },
    { n: 4, types: ['at', 'notAt', 'leftOf', 'nextTo', 'edge'], levels: 8 },
    { n: 4, types: ['notAt', 'leftOf', 'nextTo', 'notNextTo', 'edge', 'between', 'at'], levels: 4 },
    { n: 5, types: ['notAt', 'leftOf', 'nextTo', 'notNextTo', 'edge', 'between', 'at'], levels: 4 },
  ];
  const LV = [];
  WORLDS.forEach((w, wi) => { for (let k = 0; k < w.levels; k++) LV.push({ wi, n: w.n, types: w.types, k }); });

  /* ---------- Hinweise ---------- */
  // pos[a] = Hausnummer (0-basiert) von Tier a
  const TEST = {
    at: (c, pos) => pos[c.a] === c.k,
    notAt: (c, pos) => pos[c.a] !== c.k,
    leftOf: (c, pos) => pos[c.a] + 1 === pos[c.b],
    nextTo: (c, pos) => Math.abs(pos[c.a] - pos[c.b]) === 1,
    notNextTo: (c, pos) => Math.abs(pos[c.a] - pos[c.b]) !== 1,
    edge: (c, pos, n) => pos[c.a] === 0 || pos[c.a] === n - 1,
    between: (c, pos) => (pos[c.b] < pos[c.a] && pos[c.a] < pos[c.c2]) || (pos[c.c2] < pos[c.a] && pos[c.a] < pos[c.b]),
  };
  function perms(n) {
    const out = []; const a = [...Array(n).keys()];
    const go = (k) => { if (k === n) return out.push(a.slice()); for (let i = k; i < n; i++) { [a[k], a[i]] = [a[i], a[k]]; go(k + 1); [a[k], a[i]] = [a[i], a[k]]; } };
    go(0); return out;
  }
  function allTrue(sol, n, types) {
    const c = [];
    for (let a = 0; a < n; a++) {
      if (types.includes('at')) c.push({ t: 'at', a, k: sol[a] });
      if (types.includes('notAt')) for (let k = 0; k < n; k++) if (k !== sol[a]) c.push({ t: 'notAt', a, k });
      if (types.includes('edge') && (sol[a] === 0 || sol[a] === n - 1)) c.push({ t: 'edge', a });
      for (let b = 0; b < n; b++) {
        if (a === b) continue;
        if (types.includes('leftOf') && sol[a] + 1 === sol[b]) c.push({ t: 'leftOf', a, b });
        if (types.includes('nextTo') && a < b && Math.abs(sol[a] - sol[b]) === 1) c.push({ t: 'nextTo', a, b });
        if (types.includes('notNextTo') && a < b && Math.abs(sol[a] - sol[b]) !== 1) c.push({ t: 'notNextTo', a, b });
        if (types.includes('between')) for (let c2 = b + 1; c2 < n; c2++) if (c2 !== a && TEST.between({ a, b, c2 }, sol)) c.push({ t: 'between', a, b, c2 });
      }
    }
    return c;
  }
  function makePuzzle(L) {
    const n = L.n; const P = perms(n);
    for (let tries = 0; tries < 200; tries++) {
      const sol = shuffle([...Array(n).keys()]);           // sol[a] = Haus von Tier a
      // „at“-Hinweise seltener anbieten, je höher die Welt
      let cand = shuffle(allTrue(sol, n, L.types));
      const atW = L.wi === 0 ? 1 : L.wi === 1 ? 0.6 : 0.25;
      cand = cand.filter((c) => c.t !== 'at' || Math.random() < atW);
      const clues = []; let left = P;
      for (const c of cand) {
        const next = left.filter((p) => TEST[c.t](c, p, n));
        if (next.length < left.length) { clues.push(c); left = next; }
        if (left.length === 1) break;
      }
      if (left.length !== 1) continue;
      // überflüssige Hinweise entfernen
      for (const c of shuffle(clues.slice())) {
        const rest = clues.filter((x) => x !== c);
        if (P.filter((p) => rest.every((x) => TEST[x.t](x, p, n))).length === 1) clues.splice(clues.indexOf(c), 1);
      }
      const maxClues = [3, 4, 5, 6, 7][L.wi];
      if (clues.length > maxClues + 1) continue;
      if (L.wi === 0 && clues.length < 2) continue;
      return { sol, clues: shuffle(clues) };
    }
    return null;
  }

  /* ---------- Spiel ---------- */
  function play(stage, li, api) {
    const L = LV[li]; const n = L.n;
    const first = L.k === 0;
    const animals = shuffle(ANIMALS).slice(0, n);
    const pz = makePuzzle(L);
    const speak = (c) => {
      const A = animals[c.a], B = animals[c.b], C = animals[c.c2];
      return {
        at: () => `${Nom(A)} wohnt im ${ORD[c.k]} Haus.`,
        notAt: () => `${Nom(A)} wohnt nicht im ${ORD[c.k]} Haus.`,
        leftOf: () => `${Nom(A)} wohnt direkt links neben ${dat(B)}.`,
        nextTo: () => `${Nom(A)} wohnt neben ${dat(B)}.`,
        notNextTo: () => `${Nom(A)} wohnt nicht neben ${dat(B)}.`,
        edge: () => `${Nom(A)} wohnt ganz am Rand: im ersten oder im letzten Haus.`,
        between: () => `${Nom(A)} wohnt zwischen ${dat(B)} und ${dat(C)}.`,
      }[c.t]();
    };
    const mini = (cells, mark = {}) => `<span class="lg-mini">${cells.map((x, k) => `<i class="${mark[k] || ''}" style="--hc:${HOUSE_COL[k] || '#eee'}">${x || ''}</i>`).join('')}</span>`;
    const pict = (c) => {
      const A = ani(animals[c.a].e), B = c.b != null ? ani(animals[c.b].e) : '', C = c.c2 != null ? ani(animals[c.c2].e) : '';
      const row = (k, x) => Array.from({ length: n }, (_, j) => (j === k ? x : ''));
      return {
        at: () => mini(row(c.k, A), { [c.k]: 'yes' }),
        notAt: () => mini(row(c.k, A), { [c.k]: 'no' }),
        leftOf: () => `<span class="lg-pair">👈 ${A}${B}</span>`,
        nextTo: () => `<span class="lg-pair">${A}↔${B}</span>`,
        notNextTo: () => `<span class="lg-pair no">${A}↔${B}</span>`,
        edge: () => mini(Array.from({ length: n }, (_, j) => (j === 0 || j === n - 1 ? A : '')), { 0: 'maybe', [n - 1]: 'maybe' }),
        between: () => `<span class="lg-pair lg-between">${B}<b>${A}</b>${C}</span>`,
      }[c.t]();
    };
    if (!pz) { stage.innerHTML = '<p class="hint">Rätsel konnte nicht erzeugt werden.</p>'; return {}; }

    stage.innerHTML = `<div class="logik" style="--n:${n}">
      <div class="lg-clues">${pz.clues.map((c, k) => `<button class="lg-clue" data-c="${k}"><span class="lg-ear">🔊</span>${pict(c)}</button>`).join('')}</div>
      <div class="lg-street"><span class="lg-left">👈<small>links</small></span>
        ${Array.from({ length: n }, (_, k) => `<button class="lg-house" data-h="${k}" style="--hc:${HOUSE_COL[k]}"><span class="lg-roof">${k + 1}</span><span class="lg-slot"></span></button>`).join('')}</div>
      <div class="lg-pool g-choices">${animals.map((a, k) => `<button class="g-choice lg-token" data-a="${k}" aria-label="${a.n}">${ani(a.e)}</button>`).join('')}</div>
      <div class="row lg-actions"><button class="btn big" data-x="reset">🧽 Alle zurück</button><button class="btn big primary" data-x="check">✔ Fertig</button></div>
    </div>`;
    const place = Array(n).fill(null);     // Haus → Tier
    let sel = null, errors = 0, done = false;
    const houses = [...stage.querySelectorAll('.lg-house')], tokens = [...stage.querySelectorAll('.lg-token')];
    const draw = () => {
      houses.forEach((h, k) => { h.querySelector('.lg-slot').innerHTML = place[k] != null ? ani(animals[place[k]].e) : ''; h.classList.toggle('filled', place[k] != null); });
      tokens.forEach((t, a) => { const placed = place.includes(a); t.classList.toggle('used', placed); t.classList.toggle('sel', sel === a); });
    };
    stage.querySelector('.logik').addEventListener('click', (e) => {
      if (done) return;
      const c = e.target.closest('[data-c]');
      if (c) { const cl = pz.clues[c.dataset.c]; c.classList.add('talk'); setTimeout(() => c.classList.remove('talk'), 900); return api.say(speak(cl)); }
      const t = e.target.closest('[data-a]');
      if (t) {
        const a = Number(t.dataset.a);
        if (place.includes(a)) { place[place.indexOf(a)] = null; sel = a; } else sel = sel === a ? null : a;
        sfx('click'); draw();
        if (sel != null) api.say(`${Nom(animals[sel])}. In welches Haus?`);
        return;
      }
      const h = e.target.closest('[data-h]');
      if (h) {
        const k = Number(h.dataset.h);
        if (sel == null) { if (place[k] != null) { sel = place[k]; place[k] = null; draw(); } return; }
        const old = place.indexOf(sel); if (old >= 0) place[old] = null;
        place[k] = sel; sel = null; sfx('step'); draw();
        return;
      }
      const x = e.target.closest('[data-x]');
      if (x && x.dataset.x === 'reset') { place.fill(null); sel = null; draw(); return; }
      if (x && x.dataset.x === 'check') check();
    });
    function check() {
      if (place.includes(null)) { api.say('Es wohnen noch nicht alle Tiere in einem Haus.'); sfx('bump'); return; }
      const pos = []; place.forEach((a, k) => { pos[a] = k; });
      api.track('checks', 1);
      const bad = pz.clues.map((c, k) => (TEST[c.t](c, pos, n) ? -1 : k)).filter((k) => k >= 0);
      if (!bad.length) {
        done = true; api.track('puzzles', 1); if (!errors) api.track('clean', 1);
        houses.forEach((h) => h.classList.add('win'));
        api.say('Richtig! Du bist ein echter Detektiv!');
        return setTimeout(() => api.win(errors === 0 ? 3 : errors === 1 ? 2 : 1), 1200);
      }
      errors++; api.track('wrongChecks', 1); sfx('bad');
      bad.forEach((k) => { const el = stage.querySelector(`[data-c="${k}"]`); el.classList.add('broken'); setTimeout(() => el.classList.remove('broken'), 2500); });
      api.say('Fast! Dieser Hinweis passt noch nicht: ' + speak(pz.clues[bad[0]]));
    }
    draw();
    const allClues = pz.clues.map((c, k) => `Hinweis ${k + 1}: ${speak(c)}`).join(' ');
    const how = first
      ? `Detektiv-Zeit! In der Straße stehen ${n} Häuser. Das erste Haus ist ganz links, bei der Hand. Jedes Tier wohnt in einem anderen Haus. Oben sind die Hinweise. Tippe auf einen Hinweis, dann höre ich ihn dir nochmal vor. Tippe ein Tier an und dann sein Haus. Wenn alle wohnen, tippe auf den Haken. `
      : 'Neuer Fall! ';
    api.say(how + allClues);
    api.setHint('🔊 Hinweis antippen = vorlesen · Tier antippen, dann Haus');
    // Viele Hinweise auf kleinem Bildschirm: Pinnwand (notfalls auch Häuser) so weit verkleinern, bis „Fertig“ zu sehen ist
    const clues = stage.querySelector('.lg-clues'), street = stage.querySelector('.lg-street'), last = stage.querySelector('.lg-actions');
    const fit = () => {
      for (const [el, min] of [[clues, 0.68], [street, 0.75]]) {
        let z = 1; el.style.zoom = z; if (el === clues) street.style.zoom = 1;
        while (z > min && last.getBoundingClientRect().bottom > innerHeight - 18) { z -= 0.04; el.style.zoom = z; }
      }
    };
    const ro = new ResizeObserver(fit); ro.observe(stage);
    return { destroy() { done = true; ro.disconnect(); }, repeat() { api.say(allClues); } };
  }

  GameKit.register({
    id: 'logik', title: 'Logik-Detektiv', emoji: '🕵️', color: '#5c6bc0', learning: true,
    short: 'Hinweise anhören und knobeln: Wer wohnt wo?',
    about: 'Hör dir die Hinweise an und finde heraus, welches Tier in welchem Haus wohnt.',
    worlds: [
      { name: 'Drei Häuser', emoji: '🏠', levels: 8, desc: 'Wer wohnt im ersten, zweiten, dritten Haus?' },
      { name: 'Nachbarn', emoji: '🏘️', levels: 8, desc: 'Wer wohnt neben wem?' },
      { name: 'Vier Häuser', emoji: '🏡', levels: 8, desc: 'Mehr Tiere, mehr Hinweise.' },
      { name: 'Meister-Detektiv', emoji: '🔎', levels: 4, desc: 'Zwischen, nicht neben, am Rand – vier Häuser.' },
      { name: 'Großstadt', emoji: '🏙️', levels: 4, desc: 'Fünf Häuser – nur für echte Profis.' },
    ],
    play,
    insights(a, b, trend) {
      const out = [];
      if (a.m.puzzles) {
        const r = (x) => (x.m.puzzles ? Math.round(100 * (x.m.clean || 0) / x.m.puzzles) : null);
        out.push(`${a.m.puzzles} Rätsel gelöst, ${r(a)} % ohne Fehlversuch ${trend(r(a), r(b), { fmt: (v) => v + ' %' })}`);
      }
      return out;
    },
    _levels: LV, _make: makePuzzle, _test: TEST,
  });
})();
