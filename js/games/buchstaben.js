/* Buchstabenland – Buchstaben kennenlernen, nachspuren, Anlaute hören, Wörter legen und lesen.
 * Reihenfolge wie in einer Fibel. Jeder neue Buchstabe hat ein eigenes Level,
 * dazwischen Wörter-Level, die nur bekannte Buchstaben benutzen. */
'use strict';

(() => {
  const ORDER = ['A', 'M', 'O', 'L', 'I', 'E', 'S', 'U', 'N', 'R', 'T', 'H', 'D', 'B', 'F', 'K', 'P', 'W', 'G', 'Z', 'C', 'J', 'V', 'Q', 'X', 'Y'];
  // Anlaut-Bilder: [Wort, Emoji]
  const ANLAUT = {
    A: [['Affe', '🐒'], ['Apfel', '🍎'], ['Auto', '🚗'], ['Ananas', '🍍'], ['Anker', '⚓'], ['Ameise', '🐜']],
    M: [['Maus', '🐭'], ['Mond', '🌙'], ['Milch', '🥛'], ['Melone', '🍉'], ['Mama', '👩']],
    O: [['Oma', '👵'], ['Opa', '👴'], ['Ohr', '👂'], ['Orange', '🍊'], ['Oktopus', '🐙']],
    L: [['Löwe', '🦁'], ['Lama', '🦙'], ['Lampe', '💡'], ['Löffel', '🥄'], ['Lolli', '🍭']],
    I: [['Igel', '🦔'], ['Insel', '🏝️'], ['Iglu', '🛖']],
    E: [['Ente', '🦆'], ['Eis', '🍦'], ['Elefant', '🐘'], ['Ei', '🥚'], ['Eule', '🦉']],
    S: [['Sonne', '☀️'], ['Sofa', '🛋️'], ['Socke', '🧦'], ['Salat', '🥗']],
    U: [['Uhr', '⌚'], ['Ufo', '🛸'], ['Unterhose', '🩲']],
    N: [['Nase', '👃'], ['Nest', '🪺'], ['Nudeln', '🍝'], ['Nashorn', '🦏']],
    R: [['Rakete', '🚀'], ['Rose', '🌹'], ['Regen', '🌧️'], ['Ring', '💍'], ['Roboter', '🤖']],
    T: [['Tomate', '🍅'], ['Tiger', '🐯'], ['Tasse', '☕'], ['Teddy', '🧸'], ['Trommel', '🥁']],
    H: [['Hund', '🐶'], ['Hase', '🐰'], ['Haus', '🏠'], ['Hut', '🎩'], ['Herz', '❤️']],
    D: [['Dino', '🦕'], ['Drache', '🐉'], ['Delfin', '🐬'], ['Dose', '🥫']],
    B: [['Ball', '⚽'], ['Banane', '🍌'], ['Bus', '🚌'], ['Baum', '🌳'], ['Biene', '🐝']],
    F: [['Fisch', '🐟'], ['Frosch', '🐸'], ['Feuer', '🔥'], ['Fahne', '🚩']],
    K: [['Katze', '🐱'], ['Kuh', '🐮'], ['Krone', '👑'], ['Käse', '🧀'], ['Keks', '🍪']],
    P: [['Pilz', '🍄'], ['Pinguin', '🐧'], ['Pizza', '🍕'], ['Panda', '🐼']],
    W: [['Wal', '🐳'], ['Wolke', '☁️'], ['Wurm', '🪱'], ['Wolf', '🐺']],
    G: [['Gabel', '🍴'], ['Giraffe', '🦒'], ['Geschenk', '🎁'], ['Gurke', '🥒'], ['Geist', '👻']],
    Z: [['Zebra', '🦓'], ['Zahn', '🦷'], ['Zug', '🚂'], ['Zelt', '⛺'], ['Zitrone', '🍋']],
    C: [['Clown', '🤡'], ['Computer', '💻'], ['Cowboy', '🤠']],
    J: [['Jacke', '🧥'], ['Jojo', '🪀'], ['Jeans', '👖']],
    V: [['Vogel', '🐦'], ['Vulkan', '🌋']],
    Q: [['Qualle', '🪼']],
    X: [['Xylofon', '🎼']],
    Y: [['Yoga', '🧘']],
  };
  // Lautgetreue Wörter zum Legen und Lesen
  const WORDS = [
    ['MAMA', '👩'], ['OMA', '👵'], ['OPA', '👴'], ['LAMA', '🦙'], ['EIS', '🍦'], ['AMEISE', '🐜'], ['MAUS', '🐭'],
    ['NASE', '👃'], ['NEST', '🪺'], ['SONNE', '☀️'], ['ROSE', '🌹'], ['TOR', '🥅'], ['TOMATE', '🍅'], ['HUT', '🎩'],
    ['HUND', '🐶'], ['HASE', '🐰'], ['HAUS', '🏠'], ['DOSE', '🥫'], ['BUS', '🚌'], ['BALL', '⚽'], ['BAUM', '🌳'],
    ['BANANE', '🍌'], ['KUH', '🐮'], ['KEKS', '🍪'], ['PILZ', '🍄'], ['PANDA', '🐼'], ['WAL', '🐳'], ['WOLKE', '☁️'],
    ['WURM', '🪱'], ['GABEL', '🍴'], ['ZEBRA', '🦓'], ['ZELT', '⛺'], ['ZUG', '🚂'], ['AUTO', '🚗'], ['UHR', '⌚'],
    ['UFO', '🛸'], ['OHR', '👂'], ['EULE', '🦉'], ['ENTE', '🦆'], ['IGEL', '🦔'], ['LAMPE', '💡'], ['MELONE', '🍉'],
    ['NUDELN', '🍝'], ['RAKETE', '🚀'], ['TIGER', '🐯'], ['ROBOTER', '🤖'], ['SOFA', '🛋️'], ['SALAT', '🥗'],
    ['TASSE', '☕'], ['HERZ', '❤️'], ['KRONE', '👑'], ['DINO', '🦕'], ['ANKER', '⚓'], ['INSEL', '🏝️'], ['RING', '💍'],
    ['MOND', '🌙'], ['TEDDY', '🧸'], ['KATZE', '🐱'], ['GURKE', '🥒'], ['ZITRONE', '🍋'], ['FAHNE', '🚩'], ['WOLF', '🐺'],
    ['JACKE', '🧥'], ['VULKAN', '🌋'], ['DELFIN', '🐬'], ['PIZZA', '🍕'], ['GEIST', '👻'],
  ];
  const sound = (L) => ({ A: 'A', E: 'E', I: 'I', O: 'O', U: 'U' }[L] ? L : L); // Name genügt, Beispiel macht den Laut klar
  const ex = (L) => (ANLAUT[L] || [])[0];
  const sayLetter = (L) => { const e = ex(L); return e ? `${L} wie ${e[0]}` : L; };

  /* ---------- Level-Plan ---------- */
  const PLAN = []; // { type: 'new', letter } | { type: 'words', upto }
  const WORLD_SIZES = [];
  const groups = [ORDER.slice(0, 6), ORDER.slice(6, 12), ORDER.slice(12, 18), ORDER.slice(18, 26)];
  groups.forEach((g, gi) => {
    let n = 0;
    g.forEach((L, k) => {
      PLAN.push({ type: 'new', letter: L }); n++;
      if (k % 2 === 1) { PLAN.push({ type: 'words', upto: ORDER.indexOf(L) + 1, level: gi }); n++; }
    });
    WORLD_SIZES.push(n);
  });
  for (let k = 0; k < 6; k++) PLAN.push({ type: 'read', upto: 26, hard: k }); // Welt 5: Lesen
  WORLD_SIZES.push(6);

  const known = (upto) => new Set(ORDER.slice(0, upto));
  const wordsWith = (set) => WORDS.filter(([w]) => [...w].every((c) => set.has(c)));

  /* ---------- Aufgaben ---------- */
  function taskMeet(L) {
    const e = ex(L);
    return {
      html: `<div class="meet"><div class="meet-big">${L}<small>${L.toLowerCase()}</small></div>${e ? `<div class="meet-pic">${ani(e[1])}<span>${e[0]}</span></div>` : ''}</div>`,
      say: `Das ist das ${L}. ${e ? `${L} wie ${e[0]}.` : ''} Groß sieht es so aus, klein so. Tippe auf das ${L}.`,
      choices: [{ label: L, value: L }], answer: L,
    };
  }
  function taskTrace(L) {
    return { say: `Fahre das ${L} mit dem Finger nach.`, custom: (box, ctx) => traceUI(box, L, ctx) };
  }
  function taskAnlaut(L, set) {
    const pool = ANLAUT[L] || []; if (!pool.length) return taskFind(L, set);
    const [w, e] = pick(pool);
    const others = shuffle([...set].filter((x) => x !== L)).slice(0, 2);
    const opts = shuffle([L, ...others]);
    return { html: `<div class="pic-big">${ani(e)}</div><div class="g-big-q">Womit fängt <b>${w}</b> an?</div>`, say: `${w}. Womit fängt ${w} an?`,
      choices: opts.map((x) => ({ label: x, value: x })), answer: L };
  }
  function taskFind(L, set) {
    const others = [...set].filter((x) => x !== L);
    const pool = others.length ? others : ['B', 'K', 'P'];
    const n = 3 + rnd(2);
    const cells = shuffle([...Array(n).fill(L), ...Array.from({ length: 12 - n }, () => pick(pool))]).map((c) => (Math.random() < 0.35 ? c.toLowerCase() : c));
    return {
      say: `Finde alle ${L}. Große und kleine.`,
      custom: (box, ctx) => {
        box.innerHTML = `<div class="g-big-q">Tippe alle <b>${L}</b> und <b>${L.toLowerCase()}</b> an!</div><div class="find-grid">${cells.map((c, k) => `<button class="g-choice small" data-k="${k}">${c}</button>`).join('')}</div>`;
        let left = cells.filter((c) => c.toUpperCase() === L).length;
        box.querySelector('.find-grid').addEventListener('click', (e) => {
          const b = e.target.closest('[data-k]'); if (!b || b.disabled) return;
          if (cells[b.dataset.k].toUpperCase() === L) { b.classList.add('right'); b.disabled = true; sfx('coin'); if (--left === 0) ctx.ok(); }
          else { b.classList.add('wrong'); ctx.fail(); setTimeout(() => b.classList.remove('wrong'), 400); }
        });
      },
    };
  }
  function taskCase(L, set) {
    const opts = shuffle([L, ...shuffle([...set].filter((x) => x !== L)).slice(0, 2)]);
    return { html: `<div class="meet-big single">${L.toLowerCase()}</div><div class="g-big-q">Welcher große Buchstabe gehört dazu?</div>`, say: 'Welcher große Buchstabe gehört zu diesem kleinen?',
      choices: opts.map((x) => ({ label: x, value: x })), answer: L };
  }
  function taskBuild([w, e], set, extra = 1) {
    return {
      say: `Lege das Wort ${cap(w)}.`,
      custom: (box, ctx) => {
        const distract = shuffle([...set].filter((c) => !w.includes(c))).slice(0, extra);
        const tiles = shuffle([...w, ...distract]);
        let pos = 0;
        box.innerHTML = `<div class="pic-big">${ani(e)}</div>
          <div class="build-slots">${[...w].map(() => '<span></span>').join('')}</div>
          <div class="g-choices build">${tiles.map((c, k) => `<button class="g-choice small" data-k="${k}">${c}</button>`).join('')}</div>
          <div class="row" style="justify-content:center"><button class="btn" data-hear>🔊 Wort hören</button></div>`;
        const slots = box.querySelectorAll('.build-slots span');
        box.addEventListener('click', (ev) => {
          if (ev.target.closest('[data-hear]')) return ctx.say(cap(w) + '. ' + spell(w));
          const b = ev.target.closest('[data-k]'); if (!b || b.disabled) return;
          const c = tiles[b.dataset.k];
          if (c === w[pos]) {
            slots[pos].textContent = c; slots[pos].classList.add('on'); b.disabled = true; b.classList.add('used'); pos++; sfx('click');
            if (pos === w.length) { ctx.say(cap(w)); setTimeout(() => ctx.ok(), 600); }
          } else { b.classList.add('wrong'); ctx.fail(); ctx.say(`Hör genau: ${cap(w)}. Was kommt nach ${pos ? w.slice(0, pos) : 'dem Anfang'}?`); setTimeout(() => b.classList.remove('wrong'), 400); }
        });
      },
    };
  }
  function taskRead([w, e], set) {
    const pool = shuffle(wordsWith(set).filter(([x]) => x !== w));
    const opts = shuffle([[w, e], ...pool.slice(0, 2)]);
    if (opts.length < 2) return taskBuild([w, e], set);
    return { html: `<div class="read-word">${w}</div><div class="g-big-q">Was steht da?</div>`, say: 'Lies das Wort. Welches Bild passt?',
      choices: opts.map(([x, em]) => ({ label: em, value: x })), answer: w };
  }
  const cap = (w) => w[0] + w.slice(1).toLowerCase();
  const spell = (w) => [...w].join(', ');

  function levelTasks(i) {
    const p = PLAN[i];
    if (p.type === 'new') {
      const L = p.letter; const set = known(ORDER.indexOf(L) + 1);
      const t = [taskMeet(L), taskTrace(L), taskAnlaut(L, set), taskFind(L, set), taskCase(L, set), taskTrace(L)];
      const words = wordsWith(set).filter(([w]) => w.includes(L));
      if (words.length) t.push(taskBuild(pick(words), set)); else t.push(taskAnlaut(L, set));
      // Wiederholung eines früheren Buchstabens
      const prev = [...set].filter((x) => x !== L);
      t.push(prev.length ? taskAnlaut(pick(prev), set) : taskFind(L, set));
      return t;
    }
    if (p.type === 'words') {
      const set = known(p.upto); const words = shuffle(wordsWith(set));
      const t = [];
      for (let k = 0; k < 8; k++) {
        const w = words[k % Math.max(1, words.length)];
        if (!w) { t.push(taskAnlaut(pick([...set]), set)); continue; }
        t.push(k % 3 === 2 ? taskRead(w, set) : k % 3 === 1 ? taskBuild(w, set, 1 + p.level) : taskAnlaut(pick([...set].filter((x) => ANLAUT[x] && ANLAUT[x].length)), set));
      }
      return t;
    }
    // Lesen: längere Wörter, mehr Ablenker
    const set = known(26); const words = shuffle(WORDS.filter(([w]) => w.length >= 3 + Math.min(3, p.hard)));
    return Array.from({ length: 8 }, (_, k) => (k % 2 ? taskBuild(words[k], set, 1 + Math.min(3, p.hard)) : taskRead(words[k], set)));
  }

  /* ---------- Nachspuren ---------- */
  function traceUI(box, L, ctx) {
    box.innerHTML = `<div class="trace-wrap"><canvas class="trace" width="600" height="600"></canvas>
      <div class="row trace-row"><button class="btn big" data-t="clear">🧽 Nochmal</button><button class="btn big primary" data-t="done">✔ Fertig</button></div></div>`;
    const cv = box.querySelector('canvas'); const g = cv.getContext('2d');
    const S = 600, FONT = `900 ${S * 0.78}px "Nunito", "Arial Rounded MT Bold", "Segoe UI", Arial, sans-serif`;
    const ink = document.createElement('canvas'); ink.width = ink.height = S; const ig = ink.getContext('2d');
    // Masken: Buchstabe selbst und erlaubter Bereich (etwas breiter)
    const mask = document.createElement('canvas'); mask.width = mask.height = S; const mg = mask.getContext('2d');
    const zone = document.createElement('canvas'); zone.width = zone.height = S; const zg = zone.getContext('2d');
    const drawLetter = (c, fill, stroke, lw) => {
      c.font = FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (fill) { c.fillStyle = fill; c.fillText(L, S / 2, S * 0.54); }
      if (stroke) { c.lineWidth = lw; c.lineJoin = 'round'; c.strokeStyle = stroke; c.strokeText(L, S / 2, S * 0.54); }
    };
    drawLetter(mg, '#000');
    drawLetter(zg, '#000', '#000', 70);
    const paint = () => {
      g.clearRect(0, 0, S, S);
      g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
      drawLetter(g, '#e9e1f5', '#d4c6ea', 6);
      g.drawImage(ink, 0, 0);
    };
    paint();
    let drawing = false, last = null;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * S / r.width, (e.clientY - r.top) * S / r.height]; };
    const down = (e) => { drawing = true; last = pos(e); cv.setPointerCapture(e.pointerId); stroke(last); e.preventDefault(); };
    const move = (e) => { if (!drawing) return; const p = pos(e); stroke(p); last = p; e.preventDefault(); };
    const up = () => { drawing = false; last = null; };
    function stroke(p) {
      ig.strokeStyle = '#ff7a59'; ig.lineWidth = 46; ig.lineCap = 'round'; ig.lineJoin = 'round';
      ig.beginPath(); ig.moveTo(...(last || p)); ig.lineTo(...p); ig.stroke();
      paint();
    }
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-t]'); if (!b) return;
      if (b.dataset.t === 'clear') { ig.clearRect(0, 0, S, S); paint(); return; }
      const m = mg.getImageData(0, 0, S, S).data, z = zg.getImageData(0, 0, S, S).data, d = ig.getImageData(0, 0, S, S).data;
      let letterPx = 0, covered = 0, inkPx = 0, outside = 0;
      for (let k = 3; k < m.length; k += 4 * 3) {
        const inLetter = m[k] > 100, inZone = z[k] > 100, inked = d[k] > 100;
        if (inLetter) { letterPx++; if (inked) covered++; }
        if (inked) { inkPx++; if (!inZone) outside++; }
      }
      const cov = covered / Math.max(1, letterPx), out = outside / Math.max(1, inkPx);
      if (cov >= 0.55 && out <= 0.3) { ctx.ok(); }
      else {
        ctx.fail();
        ctx.say(cov < 0.55 ? `Fahre das ganze ${L} nach. Da fehlt noch etwas.` : 'Bleib ein bisschen näher am Buchstaben.');
        ig.clearRect(0, 0, S, S); paint();
      }
    });
    return () => { cv.replaceWith(cv.cloneNode(false)); };
  }

  /* ---------- Anmeldung ---------- */
  GameKit.register({
    id: 'buchstaben', title: 'Buchstabenland', emoji: '🔤', color: '#a66cff', learning: true,
    short: 'Buchstaben, nachspuren, Wörter legen und lesen',
    about: 'Lerne alle Buchstaben kennen, fahre sie nach und lege erste Wörter.',
    worlds: [
      { name: 'A, M, O, L, I, E', emoji: '🅰️', levels: WORLD_SIZES[0], desc: 'Die ersten Buchstaben – und schon das Wort Mama!' },
      { name: 'S, U, N, R, T, H', emoji: '☀️', levels: WORLD_SIZES[1], desc: 'Jetzt gehen Wörter wie Sonne, Maus und Hut.' },
      { name: 'D, B, F, K, P, W', emoji: '🐳', levels: WORLD_SIZES[2], desc: 'Ball, Bus, Wal und viele mehr.' },
      { name: 'G, Z, C, J, V, Q, X, Y', emoji: '🦓', levels: WORLD_SIZES[3], desc: 'Die letzten Buchstaben des Alphabets.' },
      { name: 'Lesen', emoji: '📖', levels: WORLD_SIZES[4], desc: 'Lange Wörter lesen und legen.' },
    ],
    play(stage, i, api) {
      stage.classList.add('quiz-stage');
      const p = PLAN[i];
      if (p.type === 'new') setTimeout(() => api.setHint(`Heute: ${sayLetter(p.letter)}`), 0);
      return runQuiz(stage, api, levelTasks(i));
    },
    _plan: PLAN, _tasks: levelTasks, _words: WORDS, _known: known, _wordsWith: wordsWith,
  });
})();
