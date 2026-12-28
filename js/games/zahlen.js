/* Zahlenzauber – Zählen, Rechnen, Knobeln. 40 Level, je 8 Aufgaben, alles wird vorgelesen. */
'use strict';

(() => {
  const THINGS = [
    { e: '🍎', one: 'Apfel', many: 'Äpfel' }, { e: '🐞', one: 'Marienkäfer', many: 'Marienkäfer' },
    { e: '⭐', one: 'Stern', many: 'Sterne' }, { e: '🐟', one: 'Fisch', many: 'Fische' },
    { e: '🚗', one: 'Auto', many: 'Autos' }, { e: '🌸', one: 'Blume', many: 'Blumen' },
    { e: '🐣', one: 'Küken', many: 'Küken' }, { e: '🍓', one: 'Erdbeere', many: 'Erdbeeren' },
    { e: '⚽', one: 'Ball', many: 'Bälle' }, { e: '🦋', one: 'Schmetterling', many: 'Schmetterlinge' },
    { e: '🎈', one: 'Luftballon', many: 'Luftballons' }, { e: '🍪', one: 'Keks', many: 'Kekse' },
  ];
  const thing = () => pick(THINGS);
  const word = (t, n) => (n === 1 ? t.one : t.many);
  const R = (a, b) => a + rnd(b - a + 1);

  /** Gegenstände in Fünfergruppen anzeigen (wie ein Rechenrahmen). */
  function group(n, e, { crossed = 0, small = false } = {}) {
    const items = [];
    for (let k = 0; k < n; k++) items.push(`<span class="${k >= n - crossed ? 'x' : ''}">${e}</span>`);
    const rows = [];
    for (let k = 0; k < items.length; k += 5) rows.push(`<span class="g5">${items.slice(k, k + 5).join('')}</span>`);
    return `<div class="grp ${small ? 'small' : ''}">${rows.join('')}</div>`;
  }
  const q = (text) => `<div class="g-big-q">${text}</div>`;
  const mc = (ans, opts = {}) => numChoices(ans, opts.n || (ans > 10 ? 4 : 3), opts.min ?? 0, opts.max ?? 100, opts.spread || 3);

  /* ---------- Aufgabentypen ---------- */
  const T = {
    count(max) {
      const n = R(1, max), t = thing();
      return { html: group(n, t.e) + q('Wie viele?'), say: `Wie viele ${t.many} siehst du?`, choices: mc(n, { min: 1, max: 20 }), answer: n };
    },
    bigger(max) {
      let a = R(1, max), b = R(1, max); while (b === a) b = R(1, max);
      return { html: q('Welche Zahl ist größer?'), say: `Welche Zahl ist größer: ${a} oder ${b}?`, choices: [{ label: a, value: a }, { label: b, value: b }], answer: Math.max(a, b) };
    },
    more() {
      const t1 = thing(); let t2 = thing(); while (t2 === t1) t2 = thing();
      let a = R(2, 9), b = R(2, 9); while (b === a) b = R(2, 9);
      return { html: `<div class="cmp">${group(a, t1.e, { small: true })}${group(b, t2.e, { small: true })}</div>` + q('Wovon gibt es mehr?'),
        say: `Gibt es mehr ${t1.many} oder mehr ${t2.many}?`, choices: [{ label: t1.e, value: 'a' }, { label: t2.e, value: 'b' }], answer: a > b ? 'a' : 'b' };
    },
    seqMissing(max, step = 1, down = false) {
      const len = 5; const start = down ? R(step * (len - 1) + 1, max) : R(step === 1 ? 1 : 0, Math.max(1, max - step * (len - 1)));
      const nums = Array.from({ length: len }, (_, k) => start + (down ? -1 : 1) * k * step);
      const gap = R(1, len - 2); const ans = nums[gap];
      const shown = nums.map((v, k) => (k === gap ? '<b class="gap">?</b>' : `<span>${v}</span>`)).join('');
      return { html: `<div class="seq">${shown}</div>` + q('Welche Zahl fehlt?'), say: `Welche Zahl fehlt? ${nums.map((v, k) => (k === gap ? 'Lücke' : v)).join(', ')}`, choices: mc(ans, { min: 0, max: 100, spread: step * 2 }), answer: ans };
    },
    neighbor(max) {
      const n = R(2, max - 1); const after = Math.random() < 0.5;
      const ans = after ? n + 1 : n - 1;
      return { html: q(after ? `Was kommt nach <b>${n}</b>?` : `Was kommt vor <b>${n}</b>?`), say: after ? `Welche Zahl kommt nach ${n}?` : `Welche Zahl kommt vor ${n}?`, choices: mc(ans, { min: 0, max: max + 1, spread: 2 }), answer: ans };
    },
    pattern() {
      const sets = [['🔴', '🔵'], ['🟡', '🟢', '🟢'], ['🐱', '🐶', '🐭'], ['⭐', '⭐', '🌙'], ['🔺', '🟦', '🔺', '🟦', '🟦']];
      const p = pick(sets); const len = p.length * 2 + 1 + rnd(2);
      const row = Array.from({ length: len }, (_, k) => p[k % p.length]);
      const ans = p[len % p.length];
      const opts = shuffle([...new Set([...p, '🟣', '🐸'])]).slice(0, 3);
      if (!opts.includes(ans)) opts[0] = ans;
      return { html: `<div class="seq emo">${row.map((x) => `<span>${x}</span>`).join('')}<b class="gap">?</b></div>` + q('Was kommt als Nächstes?'),
        say: 'Schau dir das Muster an. Was kommt als Nächstes?', choices: shuffle(opts).map((x) => ({ label: x, value: x })), answer: ans };
    },
    plusPic(max) {
      const a = R(1, max - 1), b = R(1, max - a), t = thing();
      return { html: `<div class="cmp">${group(a, t.e, { small: true })}<b class="op">+</b>${group(b, t.e, { small: true })}</div>` + q(`${a} + ${b} = ?`),
        say: `${a} ${word(t, a)} und ${b} ${word(t, b)}. Wie viele sind das zusammen?`, choices: mc(a + b, { min: 1 }), answer: a + b };
    },
    minusPic(max) {
      const a = R(2, max), b = R(1, a - 1), t = thing();
      return { html: group(a, t.e, { crossed: b }) + q(`${a} − ${b} = ?`), say: `Da sind ${a} ${word(t, a)}. ${b} sind weg. Wie viele bleiben übrig?`, choices: mc(a - b), answer: a - b };
    },
    plus(max, minSum = 2, cross = null) {
      let a, b, guard = 0;
      do { a = R(1, max - 1); b = R(1, max - a); guard++; } while (guard < 100 && (a + b < minSum || (cross === true && (a % 10) + (b % 10) < 10) || (cross === false && (a % 10) + (b % 10) >= 10 && a + b > 10)));
      return { html: q(`${a} + ${b} = ?`), say: `Wie viel ist ${a} plus ${b}?`, choices: mc(a + b, { min: 0 }), answer: a + b };
    },
    minus(max, minA = 2, cross = null) {
      let a, b, guard = 0;
      do { a = R(minA, max); b = R(1, a - 1); guard++; } while (guard < 100 && ((cross === true && (a % 10) >= b) || (cross === false && a > 10 && (a % 10) < b)));
      return { html: q(`${a} − ${b} = ?`), say: `Wie viel ist ${a} minus ${b}?`, choices: mc(a - b), answer: a - b };
    },
    house(max) {
      const total = R(3, max), a = R(0, total);
      return { html: `<div class="house"><div class="roof">${total}</div><div class="floor"><span>${a}</span><span class="gap">?</span></div></div>` + q(`${total} = ${a} + ?`),
        say: `Im Zahlenhaus wohnt die ${total}. Unten wohnen die ${a} und wer noch?`, choices: mc(total - a), answer: total - a };
    },
    toTen() {
      const a = R(1, 9);
      return { html: group(a, '🔵') + q(`${a} + ? = 10`), say: `Wie viele fehlen von ${a} bis 10?`, choices: mc(10 - a), answer: 10 - a };
    },
    placeholder(max) {
      const a = R(1, max - 1), b = R(1, max - a); const first = Math.random() < 0.5;
      return { html: q(first ? `? + ${b} = ${a + b}` : `${a} + ? = ${a + b}`), say: first ? `Welche Zahl plus ${b} gibt ${a + b}?` : `${a} plus welche Zahl gibt ${a + b}?`, choices: mc(first ? a : b), answer: first ? a : b };
    },
    story(max) {
      const kinds = [
        () => { const t = pick(THINGS.slice(0, 1).concat(THINGS.slice(10))); const a = R(1, max - 2), b = R(1, max - a); return { s: `Du hast ${a} ${word(t, a)}. Oma schenkt dir ${b} dazu. Wie viele hast du jetzt?`, e: t.e, a, b, op: '+', ans: a + b }; },
        () => { const a = R(3, max), b = R(1, a - 1); return { s: `Auf dem Baum sitzen ${a} Vögel. ${b} fliegen weg. Wie viele sitzen noch da?`, e: '🐦', a, b, op: '−', ans: a - b }; },
        () => { const a = R(1, max - 2), b = R(1, max - a); return { s: `${a} Kinder spielen im Sand. ${b} Kinder kommen dazu. Wie viele Kinder sind es jetzt?`, e: '🧒', a, b, op: '+', ans: a + b }; },
        () => { const a = R(3, max), b = R(1, a - 1); return { s: `Im Glas sind ${a} Bonbons. Du isst ${b}. Wie viele sind noch im Glas?`, e: '🍬', a, b, op: '−', ans: a - b }; },
      ];
      const k = pick(kinds)();
      return { html: `<div class="story">${k.s}</div>` + q(`${k.a} ${k.op} ${k.b} = ?`), say: k.s, choices: mc(k.ans), answer: k.ans };
    },
    double(max) { const a = R(1, max); return { html: q(`${a} + ${a} = ?`), say: `Verdopple die ${a}. Wie viel ist ${a} plus ${a}?`, choices: mc(2 * a, { spread: 4 }), answer: 2 * a }; },
    half(max) { const a = R(1, max / 2); return { html: group(2 * a, '🍪') + q(`Die Hälfte von ${2 * a}?`), say: `Teile ${2 * a} Kekse gerecht auf zwei Kinder. Wie viele bekommt jedes Kind?`, choices: mc(a), answer: a }; },
    balance() {
      const a = R(1, 9), b = R(1, 9), c = R(1, Math.min(9, a + b - 1)); const ans = a + b - c;
      return { html: `<div class="balance"><span>${a} + ${b}</span><b>⚖️</b><span>${c} + ?</span></div>` + q('Was fehlt, damit die Waage gerade ist?'),
        say: `Links liegen ${a} und ${b}. Rechts liegen ${c} und wie viel noch, damit beide Seiten gleich schwer sind?`, choices: mc(ans), answer: ans };
    },
    pyramid(askBottom) {
      const a = R(1, 6), b = R(1, 6), c = R(1, 6); const m1 = a + b, m2 = b + c, top = m1 + m2;
      const cells = { a, b, c, m1, m2, top }; let hide;
      hide = askBottom ? pick(['a', 'c']) : pick(['top', 'm1', 'm2']);
      const v = (k) => (k === hide ? '<b class="gap">?</b>' : cells[k]);
      return { html: `<div class="pyr"><div><span>${v('top')}</span></div><div><span>${v('m1')}</span><span>${v('m2')}</span></div><div><span>${v('a')}</span><span>${v('b')}</span><span>${v('c')}</span></div></div>` + q('Rechenpyramide: Welche Zahl fehlt?'),
        say: 'Rechenpyramide! Zwei Steine nebeneinander ergeben zusammen den Stein darüber. Welche Zahl fehlt?', choices: mc(cells[hide], { spread: 4 }), answer: cells[hide] };
    },
    riddle() {
      const x = R(2, 12), y = R(2, 8); const plus = Math.random() < 0.6;
      const res = plus ? x + y : x - y > 0 ? x - y : x + y;
      const op = plus || x - y <= 0 ? 'dazu tue' : 'wegnehme';
      return { html: `<div class="story">🧙 Ich denke mir eine Zahl. Wenn ich ${y} ${op}, kommt ${res} heraus.</div>` + q('Welche Zahl denke ich mir?'),
        say: `Ich denke mir eine Zahl. Wenn ich ${y} ${op}, kommt ${res} heraus. Welche Zahl denke ich mir?`, choices: mc(x), answer: x };
    },
    growing() {
      const s = R(1, 5); const d0 = R(1, 2); const nums = [s]; for (let k = 0; k < 4; k++) nums.push(nums[k] + d0 + k);
      const ans = nums[4];
      return { html: `<div class="seq">${nums.slice(0, 4).map((v) => `<span>${v}</span>`).join('')}<b class="gap">?</b></div>` + q('Wie geht es weiter?'),
        say: `Knobelaufgabe! ${nums.slice(0, 4).join(', ')}. Wie geht es weiter? Schau, wie viel jedes Mal dazukommt.`, choices: mc(ans, { spread: 3 }), answer: ans };
    },
    tens() {
      const a = R(1, 8) * 10, b = R(1, (100 - a) / 10) * 10, ans = a + b;
      const opts = [...new Set([ans, ans + 10 <= 100 ? ans + 10 : ans - 20, ans - 10 >= 10 ? ans - 10 : ans + 20])];
      return { html: q(`${a} + ${b} = ?`), say: `Wie viel ist ${a} plus ${b}?`, choices: shuffle(opts).map((v) => ({ label: v, value: v })), answer: ans };
    },
    groups() {
      const g = R(2, 4), k = R(2, 5), t = thing();
      const html = `<div class="cmp">${Array.from({ length: g }, () => group(k, t.e, { small: true })).join('')}</div>`;
      return { html: html + q(`${g} mal ${k} = ?`), say: `Da sind ${g} Gruppen mit je ${k} ${word(t, k)}. Wie viele sind es zusammen?`, choices: mc(g * k, { spread: 4 }), answer: g * k };
    },
    share() {
      const kids = R(2, 4), each = R(1, 4), n = kids * each;
      return { html: group(n, '🍓') + `<div class="kids">${'🧒'.repeat(kids)}</div>` + q(`${n} : ${kids} = ?`), say: `${n} Erdbeeren werden gerecht auf ${kids} Kinder verteilt. Wie viele bekommt jedes Kind?`, choices: mc(each), answer: each };
    },
    coins() {
      const vals = [1, 2, 5]; const cs = Array.from({ length: R(2, 4) }, () => pick(vals)); const sum = cs.reduce((a, b) => a + b, 0);
      return { html: `<div class="coins">${cs.map((v) => `<span class="coin c${v}">${v}</span>`).join('')}</div>` + q('Wie viel Geld ist das?'),
        say: 'Wie viel Geld ist das zusammen? Zähle die Münzen.', choices: mc(sum), answer: sum };
    },
    three() { const a = R(1, 6), b = R(1, 6), s = R(a + b + 1, a + b + 6); return { html: q(`${a} + ${b} + ? = ${s}`), say: `${a} plus ${b} plus wie viel gibt ${s}?`, choices: mc(s - a - b), answer: s - a - b }; },
  };

  /* ---------- Level ---------- */
  const L = (gens) => () => Array.from({ length: 8 }, (_, k) => gens[k % gens.length]());
  const mix = (...gens) => () => shuffle(Array.from({ length: 8 }, (_, k) => gens[k % gens.length]()));
  const LEVELS = [
    // Welt 1: Zählen & Zahlen
    L([() => T.count(5)]), L([() => T.count(10)]), L([() => T.bigger(10)]), L([() => T.more()]),
    L([() => T.seqMissing(10)]), L([() => T.count(20)]), L([() => T.neighbor(20)]), L([() => T.seqMissing(10, 1, true)]),
    L([() => T.pattern()]), mix(() => T.count(20), () => T.neighbor(20), () => T.seqMissing(20), () => T.pattern()),
    // Welt 2: Plus & Minus bis 10
    L([() => T.plusPic(5)]), L([() => T.plusPic(10)]), L([() => T.plus(10)]), L([() => T.minusPic(5)]),
    L([() => T.minus(10)]), L([() => T.house(10)]), L([() => T.toTen()]), L([() => T.placeholder(10)]),
    L([() => T.story(10)]), mix(() => T.plus(10), () => T.minus(10), () => T.house(10), () => T.story(10)),
    // Welt 3: Bis 20
    L([() => T.plus(20, 11, false)]), L([() => T.minus(20, 11, false)]), L([() => T.double(10)]), L([() => T.half(20)]),
    L([() => T.plus(18, 11, true)]), L([() => T.minus(18, 11, true)]), L([() => T.seqMissing(20, 2)]), L([() => T.seqMissing(50, 5)]),
    L([() => T.balance()]), mix(() => T.story(20), () => T.plus(20, 11, true), () => T.minus(20, 11, true), () => T.double(10)),
    // Welt 4: Knobeln
    L([() => T.pyramid(false)]), L([() => T.pyramid(true)]), L([() => T.riddle()]), L([() => T.growing()]),
    L([() => T.tens()]), L([() => T.groups()]), L([() => T.share()]), L([() => T.coins()]),
    L([() => T.three()]), mix(() => T.pyramid(true), () => T.riddle(), () => T.growing(), () => T.groups(), () => T.share(), () => T.balance()),
  ];

  GameKit.register({
    id: 'zahlen', host: '🦒', title: 'Zahlenzauber', emoji: '🔢', color: '#ff9f43', learning: true,
    short: 'Zählen, rechnen bis 20 und knobeln',
    about: 'Zähle, rechne und knoble. Jede Aufgabe wird vorgelesen.',
    worlds: [
      { name: 'Zählen & Zahlen', emoji: '🔢', levels: 10, desc: 'Zählen bis 20, größer und kleiner, Zahlenreihen und Muster.' },
      { name: 'Plus & Minus bis 10', emoji: '➕', levels: 10, desc: 'Mit Bildern, Zahlenhäusern und kleinen Geschichten.' },
      { name: 'Bis 20 und weiter', emoji: '🚀', levels: 10, desc: 'Verdoppeln, Halbieren, Zehnerübergang und die Waage.' },
      { name: 'Knobeln', emoji: '🧙', levels: 10, desc: 'Rechenpyramiden, Zahlenrätsel, Malnehmen, Teilen und Geld.' },
    ],
    play(stage, i, api) {
      stage.classList.add('quiz-stage');
      return runQuiz(stage, api, LEVELS[i]());
    },
    _levels: LEVELS,
  });
})();
