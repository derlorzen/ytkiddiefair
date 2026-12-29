/* Kinderkino – Knobelspiele ohne Lesen: Muster-Detektiv, Tier-Waage, Spiegelbild. */
'use strict';

/** Titelbild aus SVG-Inhalt (320×180). */
const svgCover = (inner) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="640" height="360">${inner}</svg>`);

/* ================================================================
 * Muster-Detektiv: In einem Bilderfeld fehlt das letzte Bild. Welche Regel steckt dahinter?
 * ================================================================ */
(() => {
  const INK = '#3a3350', COLS = ['#ef5350', '#42a5f5', '#ffca28', '#66bb6a', '#ab47bc'];
  const SHAPES = ['kreis', 'quadrat', 'dreieck', 'stern', 'herz', 'raute'];
  const PATH = { kreis: 'M0 -26 A26 26 0 1 1 0 26 A26 26 0 1 1 0 -26 Z', quadrat: 'M-23 -23 H23 V23 H-23 Z', dreieck: 'M0 -27 L28 23 H-28 Z', stern: 'M0 -29 L8.5 -10 L29 -8 L13.5 6 L18 26 L0 15 L-18 26 L-13.5 6 L-29 -8 L-8.5 -10 Z',
    herz: 'M0 26 C-40 0 -26 -28 -10 -24 C-4 -22 0 -16 0 -12 C0 -16 4 -22 10 -24 C26 -28 40 0 0 26 Z', raute: 'M0 -30 L22 0 L0 30 L-22 0 Z', pfeil: 'M0 -29 L25 0 H10 V27 H-10 V0 H-25 Z' };
  /** Ein Feld: { f: Form, c: Farbe, s: Größe 0–2, n: Anzahl 1–3, d: Drehung 0–3, h: hohl } */
  const draw = (o) => {
    const at = o.n === 3 ? [[-22, 18], [22, 18], [0, -21]] : o.n === 2 ? [[-23, 0], [23, 0]] : [[0, 0]], k = (o.n > 1 ? 0.72 : 1.35) * [0.42, 0.72, 1][o.s];
    return `<svg viewBox="-50 -50 100 100" aria-hidden="true">${at.map(([x, y]) => `<path transform="translate(${x} ${y}) rotate(${o.d * 90}) scale(${k})" d="${PATH[o.f]}" fill="${o.h ? '#fff' : COLS[o.c]}" stroke="${o.h ? COLS[o.c] : INK}" stroke-width="${(o.h ? 9 : 3) / k * 0.9}" stroke-linejoin="round"/>`).join('')}</svg>`;
  };
  const key = (o) => [o.f, o.c, o.s, o.n, o.f === 'pfeil' ? o.d : 0, o.h ? 1 : 0].join('|');

  /** Regeln: Wert hängt ab von Zeile (r), Spalte (c), „jede Reihe hat jeden Wert einmal“ (l) */
  const RULE = { r: (r) => r, c: (r, c) => c, l: (r, c) => (r + c) % 3 };
  /** n = Feldgröße, rules z. B. { f: 'r', c: 'c' } */
  function matrix(n, rules, choices) {
    const f = shuffle(SHAPES), c = shuffle([0, 1, 2, 3, 4]), up = Math.random() < 0.5;
    const val = {
      f: (i) => f[i], c: (i) => c[i], s: (i) => (n === 2 ? (up ? i * 2 : 2 - i * 2) : up ? i : 2 - i), n: (i) => (up ? i + 1 : n - i), d: (i) => i, h: (i) => i % 2 === 1,
    };
    const base = { f: rules.d ? 'pfeil' : f[0], c: c[0], s: 2, n: 1, d: 0, h: false };
    const cell = (r, k) => { const o = { ...base }; for (const [a, w] of Object.entries(rules)) o[a] = val[a](RULE[w](r, k)); return o; };
    const cells = Array.from({ length: n * n }, (_, i) => cell(Math.floor(i / n), i % n));
    const ans = cells[n * n - 1], out = new Map([[key(ans), ans]]);
    // Falsche Antworten unterscheiden sich in genau einem oder zwei Merkmalen, bevorzugt in denen, um die es geht
    const alt = (o, a) => ({ ...o, [a]: val[a](rnd(a === 'h' ? 2 : n)) });
    const attrs = Object.keys(rules);
    for (let t = 0; t < 60 && out.size < choices; t++) { let o = alt(ans, pick(attrs)); if (t > 15) o = alt(o, pick(attrs)); out.set(key(o), o); }
    const more = rules.d ? ['c'] : ['c', 'f'];
    for (let t = 0; t < 80 && out.size < choices; t++) { const a = pick(more), o = { ...ans, [a]: a === 'c' ? rnd(5) : pick(SHAPES) }; out.set(key(o), o); }
    return { n, cells, ans, list: shuffle([...out.values()]) };
  }
  const task = (m, say) => ({
    html: `<div class="mu-grid" style="--n:${m.n}">${m.cells.map((o, i) => `<span class="${i === m.n * m.n - 1 ? 'gap' : ''}">${i === m.n * m.n - 1 ? '?' : draw(o)}</span>`).join('')}</div>`,
    say, choices: m.list.map((o) => ({ label: draw(o), value: key(o) })), answer: key(m.ans),
  });
  // [Feldgröße, Zahl der Antworten, mögliche Regeln]
  const L = [
    [2, 3, [{ f: 'r', c: 'c' }]], [2, 3, [{ c: 'r', s: 'c' }, { f: 'r', c: 'c' }]], [2, 3, [{ f: 'c', n: 'r' }, { c: 'r', n: 'c' }]], [2, 4, [{ f: 'r', h: 'c' }, { c: 'c', h: 'r' }]],
    [2, 4, [{ d: 'c', c: 'r' }]], [2, 4, [{ f: 'r', c: 'c', s: 'c' }]], [2, 4, [{ f: 'r', c: 'c', n: 'r' }, { d: 'r', c: 'c' }]], [2, 4, [{ f: 'c', c: 'r', s: 'c' }, { f: 'r', n: 'c', h: 'r' }]],
    [3, 4, [{ f: 'r' }, { c: 'r' }]], [3, 4, [{ f: 'c', c: 'r' }]], [3, 4, [{ c: 'r', s: 'c' }]], [3, 4, [{ f: 'r', n: 'c' }, { c: 'c', n: 'r' }]],
    [3, 4, [{ f: 'c', s: 'r' }]], [3, 4, [{ d: 'c', c: 'r' }]], [3, 4, [{ f: 'r', c: 'c', s: 'c' }]], [3, 4, [{ f: 'r', c: 'c', n: 'r' }]],
    [3, 4, [{ f: 'l' }, { c: 'l' }]], [3, 4, [{ f: 'l', c: 'r' }]], [3, 4, [{ c: 'l', f: 'r' }]], [3, 4, [{ f: 'l', s: 'c' }, { c: 'l', n: 'r' }]],
    [3, 5, [{ d: 'l', c: 'r' }]], [3, 5, [{ n: 'l', c: 'c' }, { s: 'l', f: 'r' }]], [3, 5, [{ f: 'l', c: 'c', s: 'r' }]], [3, 6, [{ c: 'l', f: 'c', n: 'r' }]],
    [3, 5, [{ f: 'l', c: 'l' }]], [3, 6, [{ f: 'l', n: 'c', c: 'r' }]], [3, 6, [{ d: 'l', c: 'c', n: 'r' }]], [3, 6, [{ f: 'l', c: 'r', s: 'c' }]],
    [3, 6, [{ c: 'l', n: 'l', f: 'r' }]], [3, 6, [{ d: 'l', n: 'c', c: 'l' }]], [3, 6, [{ f: 'l', c: 'c', n: 'r', h: 'r' }]], [3, 6, [{ f: 'l', c: 'r', n: 'l' }, { d: 'l', c: 'l', s: 'r' }]],
  ];
  const levelTasks = (i) => Array.from({ length: 5 }, (_, k) => task(matrix(L[i][0], pick(L[i][2]), L[i][1]), k ? 'Welches Bild fehlt?' : i < 8 ? 'Schau die Reihen genau an, von links nach rechts und von oben nach unten. Welches Bild fehlt?' : i < 16 ? 'Was ändert sich in den Reihen? Welches Bild fehlt?' : 'Jetzt wird es knifflig. Finde die Regel. Welches Bild fehlt?'));

  GameKit.register({
    id: 'muster', host: '🐸', title: 'Muster-Detektiv', emoji: '🧩', color: '#26a0a8', learning: true,
    short: 'Die Regel finden: Welches Bild fehlt?', about: 'Finde heraus, welches Bild in die Lücke passt.',
    cover: svgCover(`<g stroke="#fff" stroke-width="5">${[0, 1, 2, 3].map((k) => `<rect x="${92 + (k % 2) * 72}" y="${18 + (k >> 1) * 74}" width="64" height="66" rx="12" fill="#fffaf0"/>`).join('')}</g><g stroke="${INK}" stroke-width="3"><circle cx="124" cy="51" r="19" fill="#ef5350"/><circle cx="196" cy="51" r="19" fill="#42a5f5"/><rect x="106" y="107" width="36" height="36" fill="#ef5350"/></g><text x="196" y="143" text-anchor="middle" font-family="sans-serif" font-size="50" font-weight="900" fill="#f58634">?</text>`),
    worlds: [
      { name: 'Kleine Muster', emoji: '🔎', levels: 8, desc: 'Vier Felder. Achte auf Form und Farbe.' },
      { name: 'Drei Reihen', emoji: '🧭', levels: 8, desc: 'Neun Felder. Was wird mehr, größer oder dreht sich?' },
      { name: 'Jedes nur einmal', emoji: '🎲', levels: 8, desc: 'In jeder Reihe kommt jedes Bild genau einmal vor.' },
      { name: 'Meister-Muster', emoji: '🏆', levels: 8, desc: 'Mehrere Regeln auf einmal.' },
    ],
    play: (stage, i, api) => { stage.classList.add('quiz-stage'); return runQuiz(stage, api, levelTasks(i)); },
    insights: (a, b, trend) => quizInsight(a, b, trend, 'Muster'),
    _tasks: levelTasks, _count: L.length,
  });
})();

/** Gemeinsame Auswertung: Anteil der Aufgaben, die gleich beim ersten Versuch richtig waren. */
function quizInsight(a, b, trend, what) {
  const r = (x) => (x.m.tasks ? Math.round(100 * (1 - (x.m.errors || 0) / x.m.tasks)) : null);
  return a.m.tasks ? [`${a.m.tasks} ${what}, ${r(a)} % gleich beim ersten Mal richtig ${trend(r(a), r(b), { fmt: (v) => v + ' %' })}`] : [];
}

/* ================================================================
 * Tier-Waage: vergleichen, ausgleichen, einsetzen (erstes Rechnen mit Unbekannten)
 * ================================================================ */
(() => {
  // schwer → leicht
  const T = [['🐘', 'Elefant', 'Elefanten'], ['🐻', 'Bär', 'Bären'], ['🐷', 'Schwein', 'Schweine'], ['🐶', 'Hund', 'Hunde'], ['🐰', 'Hase', 'Hasen'], ['🐤', 'Küken', 'Küken']].map(([e, one, many]) => ({ e, one, many }));
  const R = (a, b) => a + rnd(b - a + 1);
  const cnt = (n, t) => (n === 1 ? `ein ${t.one}` : `${n} ${t.many}`);
  const Cap = (s) => s[0].toUpperCase() + s.slice(1);
  const some = (n) => { const s = new Set(); while (s.size < n) s.add(rnd(T.length)); return [...s].sort((x, y) => x - y).map((k) => T[k]); };
  const rep = (n, t) => Array(n).fill(t);
  const side = (l, q) => `<span class="wg-pan ${l.length > 4 ? 'many' : ''}">${l.map((t) => ani(t.e)).join('')}${q ? `<b class="wg-q">?</b>${ani(q.e)}` : ''}</span>`;
  /** tilt: -1 = links schwerer, 1 = rechts schwerer, 0 = gleich; q = gesuchtes Tier rechts */
  const scale = (l, r, tilt = 0, q = null) => `<div class="wg t${tilt}"><div class="wg-sides">${side(l)}${side(r, q)}</div><div class="wg-beam"></div><div class="wg-foot"></div></div>`;
  const wrap = (...s) => `<div class="wg-row">${s.join('')}</div>`;
  const nums = (n) => numChoices(n, 3, 1, 12, 2);
  const who = (l) => shuffle(l).map((t) => ({ label: ani(t.e), value: t.e }));

  const Q = {
    heavy() { const [a, b] = some(2), sw = Math.random() < 0.5, h = Math.random() < 0.6;
      return { html: wrap(sw ? scale([b], [a], 1) : scale([a], [b], -1)), say: h ? 'Wer ist schwerer?' : 'Wer ist leichter?', choices: who([a, b]), answer: (h ? a : b).e }; },
    three() { const [a, b, c] = some(3), h = Math.random() < 0.5;
      return { html: wrap(...shuffle([scale([a], [b], -1), scale([c], [b], 1)])), say: h ? 'Schau beide Waagen an. Wer ist am schwersten?' : 'Schau beide Waagen an. Wer ist am leichtesten?', choices: who([a, b, c]), answer: (h ? a : c).e }; },
    middle() { const [a, b, c] = some(3);
      return { html: wrap(...shuffle([scale([a], [b], -1), scale([c], [b], 1)])), say: 'Schau beide Waagen an. Wer ist mittelschwer, also nicht am schwersten und nicht am leichtesten?', choices: who([a, b, c]), answer: b.e }; },
    /** 1 A = n B → m A = ? B */
    times(maxN, m) { const [a, b] = some(2), n = R(2, maxN);
      return { html: wrap(scale([a], rep(n, b)), scale(rep(m, a), [], 0, b)), say: `${Cap(cnt(1, a))} wiegt so viel wie ${cnt(n, b)}. Wie viele ${b.many} wiegen so viel wie ${cnt(m, a)}?`, choices: nums(n * m), answer: n * m }; },
    /** m A = mn B → 1 A = ? B */
    share(maxN, m) { const [a, b] = some(2), n = R(2, maxN);
      return { html: wrap(scale(rep(m, a), rep(n * m, b)), scale([a], [], 0, b)), say: `${Cap(cnt(m, a))} wiegen so viel wie ${cnt(n * m, b)}. Wie viele ${b.many} wiegen so viel wie ${cnt(1, a)}?`, choices: nums(n), answer: n }; },
    /** A + B wiegt ? B */
    plus() { const [a, b] = some(2), n = R(2, 4);
      return { html: wrap(scale([a], rep(n, b)), scale([a, b], [], 0, b)), say: `${Cap(cnt(1, a))} wiegt so viel wie ${cnt(n, b)}. Jetzt kommt noch ${cnt(1, b)} dazu. Wie viele ${b.many} braucht die andere Seite?`, choices: nums(n + 1), answer: n + 1 }; },
    /** A + kB = nB → A = ? B */
    minus() { const [a, b] = some(2), k = R(1, 2), n = R(2, 4);
      return { html: wrap(scale([a, ...rep(k, b)], rep(n + k, b)), scale([a], [], 0, b)), say: `Links sitzen ${cnt(1, a)} und ${cnt(k, b)}, rechts ${cnt(n + k, b)}. Wie viele ${b.many} wiegt ${cnt(1, a)} alleine?`, choices: nums(n), answer: n }; },
    /** A = pB, B = qC → A = ? C */
    chain(max = 2) { const [a, b, c] = some(3), p = R(2, max), q = R(2, max);
      return { html: wrap(scale([a], rep(p, b)), scale([b], rep(q, c)), scale([a], [], 0, c)), say: `${Cap(cnt(1, a))} wiegt so viel wie ${cnt(p, b)}. ${Cap(cnt(1, b))} wiegt so viel wie ${cnt(q, c)}. Wie viele ${c.many} wiegen so viel wie ${cnt(1, a)}?`, choices: nums(p * q), answer: p * q }; },
    /** A = pB, B = qC → A + B = ? C */
    chainPlus() { const [a, b, c] = some(3), p = 2, q = R(2, 3);
      return { html: wrap(scale([a], rep(p, b)), scale([b], rep(q, c)), scale([a, b], [], 0, c)), say: `${Cap(cnt(1, a))} wiegt so viel wie ${cnt(p, b)}. ${Cap(cnt(1, b))} wiegt so viel wie ${cnt(q, c)}. Wie viele ${c.many} wiegen so viel wie ${cnt(1, a)} und ${cnt(1, b)} zusammen?`, choices: nums(p * q + q), answer: p * q + q }; },
  };
  const f = (n, ...a) => () => Q[n](...a);
  const L = [
    [f('heavy')], [f('heavy'), f('three')], [f('three')], [f('three'), f('middle')], [f('middle'), f('three')], [f('middle')],
    [f('times', 3, 1), f('times', 2, 2)], [f('times', 3, 2)], [f('times', 2, 3), f('times', 4, 2)], [f('plus')], [f('plus'), f('times', 3, 2)], [f('share', 3, 2)], [f('share', 3, 2), f('minus')], [f('minus'), f('plus')],
    [f('chain')], [f('chain', 3)], [f('chain'), f('minus')], [f('share', 3, 3), f('share', 4, 2)], [f('chainPlus')], [f('chainPlus'), f('chain', 3), f('share', 3, 3), f('minus')],
  ];
  const tasks = (i) => Array.from({ length: 5 }, (_, k) => L[i][k % L[i].length]());

  GameKit.register({
    id: 'waage', host: '🐵', title: 'Tier-Waage', emoji: '⚖️', color: '#e0792f', learning: true,
    short: 'Wer ist schwerer? Und wie viele braucht man?', about: 'Schau dir die Waage an und finde heraus, wer wie viel wiegt.',
    cover: svgCover(`<g stroke="${'#3a3350'}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M160 60 V150 M118 156 H202" stroke-width="12"/><path d="M70 82 L250 46" stroke-width="10"/><path d="M36 92 H104 Q98 118 70 118 Q42 118 36 92 Z" fill="#ffca28"/><path d="M216 56 H284 Q278 82 250 82 Q222 82 216 56 Z" fill="#ffca28"/><circle cx="160" cy="60" r="11" fill="#ef5350"/></g><g font-size="52" text-anchor="middle"><text x="70" y="88">🐻</text><text x="250" y="53" font-size="42">🐰</text></g>`),
    worlds: [
      { name: 'Schwer und leicht', emoji: '🐘', levels: 6, desc: 'Wer ist schwerer, wer ist leichter?' },
      { name: 'Gleich schwer', emoji: '⚖️', levels: 8, desc: 'Wie viele Tiere braucht die andere Seite?' },
      { name: 'Um die Ecke gedacht', emoji: '🧠', levels: 6, desc: 'Zwei Waagen verraten dir die dritte.' },
    ],
    play: (stage, i, api) => { stage.classList.add('quiz-stage'); return runQuiz(stage, api, tasks(i)); },
    insights: (a, b, trend) => quizInsight(a, b, trend, 'Waage-Aufgaben'),
    _tasks: tasks, _count: L.length,
  });
})();

/* ================================================================
 * Spiegelbild: die andere Hälfte ergänzen
 * ================================================================ */
(() => {
  const COL = ['#ef5350', '#42a5f5', '#ffca28'], NAME = ['Rot', 'Blau', 'Gelb'];
  // [Zeilen, Spalten der Vorlage, gefüllte Felder, Farben, Spiegel waagerecht (Wasser)]
  const L = [
    [3, 2, 2, 1], [3, 2, 3, 1], [4, 2, 4, 1], [4, 3, 4, 1], [4, 3, 5, 1], [4, 3, 6, 1], [5, 3, 7, 1], [5, 3, 8, 1],
    [3, 2, 3, 2], [4, 2, 4, 2], [4, 3, 5, 2], [4, 3, 6, 2], [4, 3, 6, 3], [5, 3, 7, 3], [5, 3, 8, 3], [5, 4, 9, 3],
    [2, 3, 3, 1, 1], [2, 4, 4, 1, 1], [3, 4, 5, 1, 1], [3, 4, 5, 2, 1], [3, 4, 6, 2, 1], [3, 4, 7, 3, 1], [3, 5, 8, 3, 1], [3, 5, 9, 3, 1],
  ];
  function task(i, k) {
    const [rows, cols, fill, colors, water] = L[i];
    return {
      say: k ? 'Male das Spiegelbild.' : water ? 'Unten ist Wasser. Darin spiegelt sich das Bild auf dem Kopf. Tippe auf die richtigen Felder.' : 'In der Mitte ist ein Spiegel. Male die andere Seite genauso, nur spiegelverkehrt. Tippe auf die Felder.' + (colors > 1 ? ' Such dir unten die Farbe aus.' : ''),
      custom(box, ctx) {
        // Vorlage: zusammenhängend wachsen lassen, damit eine Figur entsteht
        const src = Array(rows * cols).fill(-1); let filled = 0, at = [rnd(rows * cols)];
        while (filled < fill) {
          const j = at.splice(rnd(at.length), 1)[0]; if (j == null) { at = src.map((v, x) => (v < 0 ? x : -1)).filter((x) => x >= 0); continue; } if (src[j] >= 0) continue;
          src[j] = filled < colors ? filled : rnd(colors); filled++; const r = Math.floor(j / cols), c = j % cols;
          if (r) at.push(j - cols); if (r < rows - 1) at.push(j + cols); if (c) at.push(j - 1); if (c < cols - 1) at.push(j + 1);
        }
        const goal = src.map((_, j) => { const r = Math.floor(j / cols), c = j % cols; return water ? src[(rows - 1 - r) * cols + c] : src[r * cols + cols - 1 - c]; });
        const mine = Array(rows * cols).fill(-1); let col = 0, done = false;
        const half = (cls, l, tag) => `<div class="mi-half ${cls}" style="grid-template-columns:repeat(${cols},1fr)">${l.map((v, j) => `<${tag} class="mi-c" data-j="${j}" ${tag === 'button' ? `aria-label="Feld ${j + 1}"` : ''} ${v >= 0 ? `style="--f:${COL[v]}"` : ''}></${tag}>`).join('')}</div>`;
        box.innerHTML = `<div class="mi ${water ? 'water' : ''}" style="--r:${water ? rows * 2 : rows};--cc:${water ? cols : cols * 2}">${half('orig', src, 'span')}<div class="mi-axis"></div>${half('dst', mine, 'button')}</div>
          <div class="mi-pal">${colors > 1 ? COL.slice(0, colors).map((c, x) => `<button class="mi-col ${x ? '' : 'on'}" data-col="${x}" style="--f:${c}" aria-label="${NAME[x]}"></button>`).join('') : ''}</div>`;
        const dst = box.querySelector('.dst'); dst._goal = goal;
        const cell = (j) => dst.children[j];
        box.querySelector('.mi-pal').onclick = (e) => { const b = e.target.closest('[data-col]'); if (!b) return; col = Number(b.dataset.col); box.querySelectorAll('.mi-col').forEach((x) => x.classList.toggle('on', x === b)); sfx('click'); };
        dst.onclick = (e) => {
          const b = e.target.closest('.mi-c'); if (!b || done) return; const j = Number(b.dataset.j);
          mine[j] = mine[j] === col ? -1 : col; b.style.setProperty('--f', mine[j] < 0 ? '' : COL[mine[j]]); if (mine[j] < 0) b.style.removeProperty('--f'); sfx('click');
          if (mine.every((v, x) => v === goal[x])) { done = true; box.querySelector('.mi').classList.add('ready'); return ctx.ok(); }
          // so viele Felder gefüllt wie nötig, aber noch nicht richtig: die falschen wackeln
          if (mine.filter((v) => v >= 0).length === fill) { ctx.fail(); ctx.say('Fast! Schau, welche Felder wackeln.'); mine.forEach((v, x) => { if (v >= 0 && v !== goal[x]) { const c = cell(x); c.classList.remove('bad'); void c.offsetWidth; c.classList.add('bad'); } }); }
        };
        if (document.documentElement.classList.contains('tv')) setTimeout(() => cell(0) && cell(0).focus(), 50);
        return null;
      },
    };
  }
  GameKit.register({
    id: 'spiegel', host: '🦜', title: 'Spiegelbild', emoji: '🪞', color: '#4a90e2', learning: true,
    short: 'Die andere Hälfte vom Bild ergänzen', about: 'Male die andere Hälfte vom Bild, wie in einem Spiegel.',
    cover: svgCover(`<g stroke="#fff" stroke-width="4">${[[2, 0], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2], [2, 3]].map(([x, y]) => `<rect x="${48 + x * 34}" y="${22 + y * 34}" width="34" height="34" rx="5" fill="${y === 1 ? '#ffca28' : '#ef5350'}"/><rect x="${238 - x * 34}" y="${22 + y * 34}" width="34" height="34" rx="5" fill="${y === 1 ? '#ffca28' : '#ef5350'}" opacity=".6"/>`).join('')}</g><path d="M160 8 V172" stroke="#3a3350" stroke-width="6" stroke-dasharray="12 10" stroke-linecap="round"/>`),
    worlds: [
      { name: 'Eine Farbe', emoji: '🔴', levels: 8, desc: 'Der Spiegel steht in der Mitte.' },
      { name: 'Bunt gespiegelt', emoji: '🌈', levels: 8, desc: 'Jetzt müssen auch die Farben stimmen.' },
      { name: 'Im Wasser', emoji: '🌊', levels: 8, desc: 'Das Spiegelbild steht auf dem Kopf.' },
    ],
    play: (stage, i, api) => { stage.classList.add('quiz-stage'); return runQuiz(stage, api, [0, 1, 2, 3].map((k) => task(i, k))); },
    insights: (a, b, trend) => quizInsight(a, b, trend, 'Spiegelbilder'),
  });
})();
