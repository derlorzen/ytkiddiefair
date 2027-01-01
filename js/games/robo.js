/* Robo-Pfad – Programmieren lernen.
 * Das Kind legt Befehle hintereinander und startet das Programm; Robo führt es Schritt für Schritt aus.
 * Welt 1: Pfeile · Welt 2: Edelsteine einsammeln · Welt 3: Schleifen (begrenzter Platz)
 * Welt 4: Drehen (aus Robos Sicht) · Welt 5: Zaubersprüche (eigene Befehle = Funktionen)
 * Alle Level werden aus einer festen Zahl erzeugt (immer gleich) und sind garantiert lösbar. */
'use strict';

(() => {
  const DIRS = { U: [0, -1], R: [1, 0], D: [0, 1], L: [-1, 0] };
  const DIR_ORDER = ['U', 'R', 'D', 'L'];
  const ic = (inner) => `<svg class="ri" viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;
  const arrow = (deg) => ic(`<path transform="rotate(${deg} 24 24)" d="M24 6 L41 24 H31 V41 H17 V24 H7 Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>`);
  const turn = (flip) => ic(`<g ${flip ? 'transform="matrix(-1 0 0 1 48 0)"' : ''} fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round"><path d="M37 41 V27 C37 13 17 13 15 25" stroke-width="7"/><path d="M6 21 L15 32 L25 22 Z" fill="#fff" stroke-width="4"/></g>`);
  const ICON = { U: arrow(0), D: arrow(180), L: arrow(270), R: arrow(90), F: arrow(0), TL: turn(false), TR: turn(true),
    FN: ic('<path d="M24 5 L29.6 17.4 L43 19 L33 28.2 L35.8 41.5 L24 34.8 L12.2 41.5 L15 28.2 L5 19 L18.4 17.4 Z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>'),
    LOOP: ic('<g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 23 C9 11 27 7 36 16"/><path d="M39 25 C39 37 21 41 12 32"/><path d="M37 6 V17 H26"/><path d="M11 42 V31 H22"/></g>') };
  // Eigene kleine Landschaftsbilder (Boden bei y = 92)
  const sprite = (inner) => `<svg class="rt-sp" viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="90" rx="33" ry="6" fill="#2f5d24" opacity=".28"/>${inner}</svg>`;
  const BLOCKS = [
    sprite('<rect x="43" y="62" width="14" height="28" rx="5" fill="#9a6238"/><path d="M50 62 V90 H57 V62Z" fill="#7d4c29"/><circle cx="50" cy="36" r="27" fill="#3f9d4b"/><circle cx="29" cy="50" r="17" fill="#3f9d4b"/><circle cx="71" cy="50" r="17" fill="#358a41"/><circle cx="43" cy="29" r="14" fill="#62bd62"/><g fill="#f4574d"><circle cx="35" cy="48" r="5"/><circle cx="62" cy="34" r="5"/><circle cx="66" cy="55" r="5"/></g>'),
    sprite('<path d="M15 88 C11 66 24 45 43 43 C61 36 85 54 86 86 C80 93 22 94 15 88Z" fill="#8e98a8"/><path d="M24 74 C25 60 35 51 46 51 C53 51 52 58 45 61 C36 64 31 69 30 75 C29 80 24 80 24 74Z" fill="#bcc5d1"/><path d="M62 90 C76 84 76 66 69 55 C83 62 88 76 86 86 C80 91 70 91 62 90Z" fill="#747e8f"/><path d="M52 90 C49 82 41 82 38 88Z" fill="#6fbf58"/>'),
    sprite('<circle cx="29" cy="70" r="20" fill="#2f8f57"/><circle cx="71" cy="70" r="20" fill="#28804c"/><circle cx="50" cy="59" r="25" fill="#38a166"/><circle cx="42" cy="51" r="11" fill="#5cc084"/><g fill="#ff8fc0"><circle cx="30" cy="66" r="6"/><circle cx="62" cy="56" r="6"/><circle cx="70" cy="77" r="6"/><circle cx="46" cy="76" r="6"/></g><g fill="#ffe27a"><circle cx="30" cy="66" r="2.4"/><circle cx="62" cy="56" r="2.4"/><circle cx="70" cy="77" r="2.4"/><circle cx="46" cy="76" r="2.4"/></g>'),
  ];
  const WATER = '<svg class="rt-sp" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="#c9f1ff" stroke-width="5" stroke-linecap="round" opacity=".85"><path d="M18 27 q8 -8 16 0 t16 0"/><path d="M54 78 q8 -8 16 0 t16 0"/></g><path d="M36 58 L58 46 A19 13 0 1 1 36 58Z" fill="#5cbf62"/><circle cx="47" cy="59" r="6" fill="#ff9fc9"/><circle cx="47" cy="59" r="2.6" fill="#ffe27a"/></svg>';
  const FLAG = '<svg class="rt-sp" viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="78" rx="38" ry="15" fill="#fff" opacity=".9"/><ellipse cx="50" cy="78" rx="28" ry="10.500" fill="#ff7a59"/><ellipse cx="50" cy="78" rx="16" ry="6" fill="#fff"/><rect x="46" y="8" width="7" height="71" rx="3.500" fill="#f7f3ea" stroke="#c7bca8" stroke-width="1.500"/><g class="rf-cloth"><path d="M53 12 C66 4 76 20 93 12 V43 C76 51 66 35 53 43Z" fill="#ef4444"/><path d="M53 12 C66 4 76 20 93 12 V20 C76 28 66 12 53 20Z" fill="#ff7b74"/><path d="M72 20 l2.900 6 6.500 .8 -4.800 4.500 1.300 6.500 -5.900 -3.200 -5.900 3.200 1.300 -6.500 -4.800 -4.500 6.500 -.8Z" fill="#fff"/></g><circle cx="49.500" cy="8" r="5.500" fill="#ffd23f"/></svg>';
  const RA = 'assets/games/robo/';
  const GEMS = ['gemBlue', 'gemRed', 'gemYellow'];   // Grün ginge auf dem Gras unter
  // Blickrichtung 0 hoch, 1 rechts, 2 runter, 3 links → Bild
  const FACE = ['back', 'side', 'idle', 'side'];
  const SAY = { U: 'hoch', D: 'runter', L: 'links', R: 'rechts', F: 'vorwärts', TL: 'links drehen', TR: 'rechts drehen', FN: 'Zauberspruch' };

  const WORLDS = [
    { name: 'Erste Schritte', emoji: '👣', levels: 12, desc: 'Lege Pfeile hintereinander und bring Robo zur Flagge.' },
    { name: 'Edelsteine', emoji: '💎', levels: 12, desc: 'Sammle alle Edelsteine ein – dann zur Flagge.' },
    { name: 'Wiederholen', emoji: '🔁', levels: 12, desc: 'Wenig Platz! Mit einer Schleife macht Robo etwas mehrmals.' },
    { name: 'Drehen', emoji: '🔄', levels: 12, desc: 'Jetzt denkst du wie Robo: vorwärts gehen, links oder rechts drehen.' },
    { name: 'Zaubersprüche', emoji: '⭐', levels: 12, desc: 'Bau dir einen eigenen Befehl und benutze ihn immer wieder.' },
  ];

  /* ---------------- Level erzeugen ---------------- */
  function selfAvoidingFrom(moves, maxW = 8, maxH = 7) {
    let x = 0, y = 0; const seen = new Set(['0,0']); const cells = [[0, 0]];
    for (const m of moves) {
      x += DIRS[m][0]; y += DIRS[m][1];
      const k = x + ',' + y; if (seen.has(k)) return null;
      seen.add(k); cells.push([x, y]);
    }
    const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    const w = Math.max(...xs) - minX + 1, h = Math.max(...ys) - minY + 1;
    if (w > maxW || h > maxH) return null;
    return { cells: cells.map(([a, b]) => [a - minX, b - minY]), w, h };
  }

  function randomWalk(r, len, opts = {}) {
    for (let tries = 0; tries < 400; tries++) {
      const moves = []; let last = null; let straight = 0;
      for (let i = 0; i < len; i++) {
        let cand = DIR_ORDER.filter((d) => !last || d !== { U: 'D', D: 'U', L: 'R', R: 'L' }[last]);
        if (opts.turny && last && straight >= 1) cand = cand.filter((d) => d !== last).concat(cand.filter((d) => d !== last));
        const m = cand[Math.floor(r() * cand.length)];
        straight = m === last ? straight + 1 : 0; last = m; moves.push(m);
      }
      const p = selfAvoidingFrom(moves, opts.maxW || 7, opts.maxH || 6);
      if (p) return { moves, ...p };
    }
    return null;
  }

  /** Spielfeld aus einem Weg bauen: Ränder, Felsen abseits des Wegs. */
  function buildMap(r, path, { pad = 1, rocks = 0.25, gems = 0, minW = 4, minH = 4 } = {}) {
    const W = Math.max(minW, path.w + pad * 2), H = Math.max(minH, path.h + pad * 2);
    const ox = Math.floor(r() * (W - path.w + 1)), oy = Math.floor(r() * (H - path.h + 1));
    const cells = path.cells.map(([x, y]) => [x + ox, y + oy]);
    const grid = Array.from({ length: H }, () => Array(W).fill('.'));
    const onPath = new Set(cells.map((c) => c.join(',')));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!onPath.has(x + ',' + y) && r() < rocks) grid[y][x] = r() < 0.2 ? '~' : '#';
    }
    const [sx, sy] = cells[0]; const [fx, fy] = cells[cells.length - 1];
    grid[fy][fx] = 'F';
    const mids = cells.slice(1, -1);
    const gemCells = [];
    for (let g = 0; g < gems && mids.length; g++) {
      const i = Math.floor(r() * mids.length); const [gx, gy] = mids.splice(i, 1)[0];
      grid[gy][gx] = 'G'; gemCells.push([gx, gy]);
    }
    return { W, H, grid, start: [sx, sy], flag: [fx, fy] };
  }

  /** Kürzester Weg (Anzahl Befehle) – absolut oder mit Drehen. */
  function optimum(map, relative, dir0) {
    const gems = []; map.grid.forEach((row, y) => row.forEach((c, x) => { if (c === 'G') gems.push(x + ',' + y); }));
    const all = (1 << gems.length) - 1;
    const free = (x, y) => x >= 0 && y >= 0 && x < map.W && y < map.H && !'#~'.includes(map.grid[y][x]);
    const key = (s) => s.join('|');
    const start = [map.start[0], map.start[1], relative ? dir0 : 0, 0];
    const q = [[start, 0]]; const seen = new Set([key(start)]);
    while (q.length) {
      const [[x, y, d, m], n] = q.shift();
      if (x === map.flag[0] && y === map.flag[1] && m === all) return n;
      const next = [];
      if (relative) {
        const [dx, dy] = DIRS[DIR_ORDER[d]]; next.push([x + dx, y + dy, d]);
        next.push([x, y, (d + 3) % 4]); next.push([x, y, (d + 1) % 4]);
      } else for (const k of DIR_ORDER) next.push([x + DIRS[k][0], y + DIRS[k][1], d]);
      for (const [nx, ny, nd] of next) {
        if (!free(nx, ny)) continue;
        const gi = gems.indexOf(nx + ',' + ny); const nm = gi >= 0 ? m | (1 << gi) : m;
        const s = [nx, ny, nd, nm]; if (seen.has(key(s))) continue;
        seen.add(key(s)); q.push([s, n + 1]);
      }
    }
    return Infinity;
  }

  /** Relative Befehlsfolge für einen absoluten Weg. */
  function relativeTokens(moves, dir0) {
    const out = []; let d = dir0;
    for (const m of moves) {
      const t = DIR_ORDER.indexOf(m);
      const diff = (t - d + 4) % 4;
      if (diff === 1) out.push('TR'); else if (diff === 3) out.push('TL'); else if (diff === 2) out.push('TR', 'TR');
      out.push('F'); d = t;
    }
    return out;
  }

  function makeLevel(i) {
    const w = Math.floor(i / 12), k = i % 12;
    const r = seeded(7919 * (i + 1));
    const t = k / 11; // 0..1 innerhalb der Welt
    if (w === 0 || w === 1) {
      const len = w === 0 ? 2 + Math.round(t * 8) : 4 + Math.round(t * 8);
      let map, opt;
      for (let tries = 0; tries < 60; tries++) { // Ziel darf nicht zu nah am Start liegen
        const path = randomWalk(r, len, { maxW: w === 0 ? 6 : 7, maxH: 6 });
        map = buildMap(r, path, { rocks: 0.12 + t * 0.25, gems: w === 1 ? 1 + Math.floor(t * 3) : 0, pad: w === 0 && k < 3 ? 0 : 1 });
        opt = optimum(map, false);
        if (Number.isFinite(opt) && opt >= Math.max(2, Math.round(len * 0.7))) break;
      }
      return { map, mode: 'abs', loops: false, fn: false, opt: optimum(map, false), slots: Infinity, dir0: 1,
        say: w === 0 ? (k === 0 ? 'Hilf Robo zur Flagge! Tippe auf die Pfeile, dann auf Los.' : 'Bring Robo zur Flagge.') : 'Sammle alle Edelsteine ein und lauf dann zur Flagge.' };
    }
    if (w === 2) {
      // Muster wiederholen: Kopf + Muster × n + Ende
      for (let tries = 0; tries < 400; tries++) {
        const pl = k < 6 ? 1 : k < 9 ? 2 : 3;
        const pw = randomWalk(r, pl, { maxW: 9, maxH: 9 }); if (!pw) continue;
        const pat = pw.moves;
        const reps = pl === 1 ? 3 + Math.floor(r() * 3) + (k >= 3 ? 1 : 0) : pl === 2 ? 3 + Math.floor(r() * 2) : 2 + Math.floor(r() * 2);
        const head = k >= 9 && r() < 0.6 ? [pick2(r, DIR_ORDER)] : [];
        const tail = k >= 3 ? Array.from({ length: k >= 6 ? 1 : 1 + Math.floor(r() * 2) }, () => pick2(r, DIR_ORDER)) : [];
        const moves = [...head, ...Array(reps).fill(pat).flat(), ...tail];
        const p = selfAvoidingFrom(moves, 8, 7); if (!p) continue;
        const map = buildMap(r, { cells: p.cells, w: p.w, h: p.h }, { rocks: 0.3, pad: 0, minW: 5, minH: 4 });
        const par = head.length + 1 + pat.length + tail.length;
        return { map, mode: 'abs', loops: true, fn: false, par, slots: par + 1, opt: optimum(map, false), dir0: 1,
          say: k === 0 ? 'Hier ist wenig Platz! Nimm die Schleife: Tippe auf Wiederholen und dann auf einen Pfeil. Robo macht das dann mehrmals.' : 'Wenig Platz! Benutze eine Schleife.' };
      }
    }
    if (w === 3) {
      const len = 2 + Math.round(t * 6);
      let map, dir0, opt;
      for (let tries = 0; tries < 60; tries++) {
        const path = randomWalk(r, len, { maxW: 6, maxH: 6, turny: k > 2 });
        dir0 = Math.floor(r() * 4);
        map = buildMap(r, path, { rocks: 0.15 + t * 0.2, gems: k >= 8 ? 1 + (k >= 10 ? 1 : 0) : 0 });
        opt = optimum(map, true, dir0);
        if (Number.isFinite(opt) && optimum(map, false) >= Math.max(2, Math.round(len * 0.7))) break;
      }
      return { map, mode: 'rel', loops: k >= 6, fn: false, opt, slots: Infinity, dir0,
        say: k === 0 ? 'Robo schaut in eine Richtung. Vorwärts geht er dahin, wo er hinschaut. Mit den Drehpfeilen dreht er sich.' : 'Denk wie Robo: Wohin schaut er gerade?' };
    }
    // w === 4: Zaubersprüche
    for (let tries = 0; tries < 3000; tries++) {
      const pl = k < 4 ? 2 : k < 8 ? 3 : 4;
      // Zwei Richtungen (z. B. rechts + runter): so kreuzt sich der Weg nie
      const hDir = r() < 0.5 ? 'R' : 'L', vDir = r() < 0.5 ? 'U' : 'D';
      const two = [hDir, vDir];
      const pat = Array.from({ length: pl }, (_, j) => (j === 0 ? hDir : two[Math.floor(r() * 2)]));
      if (pat.every((m) => m === pat[0]) && pl > 1) pat[pl - 1] = vDir;
      const shapes = k < 4 ? [['P', 'a', 'P'], ['P', 'P', 'a', 'P']] : k < 8 ? [['P', 'a', 'P', 'b', 'P'], ['a', 'P', 'b', 'P']] : [['P', 'a', 'P', 'P'], ['P', 'P', 'a', 'P'], ['a', 'P', 'P', 'b', 'P']];
      const shape = shapes[Math.floor(r() * shapes.length)];
      const moves = []; const tokens = [];
      for (const s of shape) {
        if (s === 'P') { moves.push(...pat); tokens.push('FN'); }
        else { const m = pick2(r, two); moves.push(m); tokens.push(m); }
      }
      const p = selfAvoidingFrom(moves, 9, 7); if (!p) continue;
      const map = buildMap(r, { cells: p.cells, w: p.w, h: p.h }, { rocks: 0.3, pad: 0, minW: 5, minH: 4 });
      return { map, mode: 'abs', loops: k >= 4, fn: true, par: tokens.length, slots: tokens.length + 1, fnSlots: pl + 1, fnPar: pl, opt: optimum(map, false), dir0: 1,
        say: k === 0 ? 'Ein Zauberspruch ist ein eigener Befehl. Leg oben im Zauberspruch Pfeile hinein. Dann benutzt du den Stern im Programm.' : 'Finde das Muster und pack es in den Zauberspruch.' };
    }
    return makeLevel(0);
  }
  function pick2(r, arr) { return arr[Math.floor(r() * arr.length)]; }

  /* ---------------- Programm ---------------- */
  const countTokens = (list) => list.reduce((a, t) => a + (t.type === 'loop' ? 1 + t.body.length : 1), 0);
  function expand(list, fnBody, path = [], out = [], depth = 0) {
    list.forEach((t, i) => {
      const p = path.concat(i);
      if (t.type === 'loop') { for (let n = 0; n < t.n; n++) expand(t.body, fnBody, p.concat('b'), out, depth); }
      else if (t.cmd === 'FN') { if (depth < 2) expand(fnBody, fnBody, ['fn'], out, depth + 1); }
      else out.push({ cmd: t.cmd, path: p });
    });
    return out;
  }

  /* ---------------- Spiel ---------------- */
  function play(stage, i, api) {
    const L = makeLevel(i);
    const { map } = L;
    const rel = L.mode === 'rel';
    const state = { main: [], fn: [], target: 'main', loopOpen: null, running: false, timer: null };

    stage.innerHTML = `
      <div class="robo ${L.fn ? 'has-fn' : ''}">
        <div class="robo-board-wrap"><div class="robo-board" style="--w:${map.W};--h:${map.H}"></div></div>
        <div class="robo-side">
          ${L.fn ? `<div class="robo-prog fnrow" data-target="fn"><div class="rp-label">⭐ Zauberspruch <small class="rp-slots" data-s="fn"></small></div><div class="rp-chips" data-chips="fn"></div></div>` : ''}
          <div class="robo-prog" data-target="main"><div class="rp-label"><img class="rp-bot" src="${RA}robot_idle.webp" alt=""> Programm <small class="rp-slots" data-s="main"></small></div><div class="rp-chips" data-chips="main"></div></div>
          <div class="robo-ctrl">
            <div class="robo-palette">
              ${(rel ? ['F', 'TL', 'TR'] : ['U', 'L', 'D', 'R']).map((c) => `<button class="rcmd c-${c}" data-cmd="${c}" aria-label="${SAY[c]}">${ICON[c]}</button>`).join('')}
              ${L.loops ? `<button class="rcmd c-LOOP" data-cmd="LOOP" aria-label="Wiederholen">${ICON.LOOP}</button>` : ''}
              ${L.fn ? `<button class="rcmd c-FN" data-cmd="FN" aria-label="Zauberspruch">${ICON.FN}</button>` : ''}
            </div>
            <div class="robo-run">
              <button class="robo-go" data-act="run" aria-label="Los"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 9 L39 24 L15 39 Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/></svg><b>Los!</b></button>
              <button class="robo-clear" data-act="clear" aria-label="Alles löschen">🗑️</button>
            </div>
          </div>
        </div>
      </div>`;
    const board = stage.querySelector('.robo-board');

    // Spielfeld zeichnen
    const tiles = [];
    for (let y = 0; y < map.H; y++) for (let x = 0; x < map.W; x++) {
      const c = map.grid[y][x];
      const img = (n, cls = '') => `<img class="rt-img ${cls}" src="${RA}${n}.webp" alt="" draggable="false">`;
      const d = el('div', 'rt ' + ({ '#': 'rock', '~': 'water', F: 'flag', G: 'gem' }[c] || '') + ((x + y) % 2 ? ' alt' : ''),
        ({ '#': BLOCKS[(x * 5 + y * 3 + i) % BLOCKS.length], '~': WATER, F: FLAG, G: img(GEMS[(x * 3 + y) % GEMS.length], 'gemimg') }[c] || ''));
      d.style.gridColumn = x + 1; d.style.gridRow = y + 1;
      board.appendChild(d); tiles.push(d);
    }
    const robot = el('div', 'robo-bot', `<span class="bot-dir"></span><span class="bot-sh"></span><img class="bot" src="${RA}robot_idle.webp" alt="Robo" draggable="false">`);
    const botImg = robot.querySelector('.bot');
    ['back', 'side', 'idle', 'walk0', 'walk1', 'cheer0', 'cheer1', 'hurt'].forEach((n) => { const im = new Image(); im.src = RA + 'robot_' + n + '.webp'; });
    let walkK = 0;
    function face(pose) {
      const f = pose || FACE[sim.face];
      const src = RA + 'robot_' + (f === 'side' && pose == null && walkK ? 'walk' + (walkK % 2) : f) + '.webp';
      if (botImg.getAttribute('src') !== src) botImg.setAttribute('src', src);
      botImg.classList.toggle('flip', sim.face === 3 && !pose);
    }
    board.appendChild(robot);
    const tileAt = (x, y) => tiles[y * map.W + x];

    const sim = { x: 0, y: 0, d: 0, face: 2, gems: new Set() };
    function placeRobot(anim = true) {
      if (rel) sim.face = sim.d;
      face();
      robot.style.transition = anim ? '' : 'none';
      robot.style.transform = `translate(${sim.x * 100}%, ${sim.y * 100}%)`;
      robot.querySelector('.bot-dir').style.transform = `rotate(${sim.d * 90}deg)`;
      robot.classList.toggle('show-dir', rel);
      if (!anim) { void robot.offsetWidth; robot.style.transition = ''; }
    }
    function resetSim() {
      sim.x = map.start[0]; sim.y = map.start[1]; sim.d = L.dir0; sim.face = rel ? L.dir0 : 2; walkK = 0; sim.gems.clear();
      robot.classList.remove('cheer');
      tiles.forEach((t) => t.classList.remove('taken', 'trail')); tileAt(sim.x, sim.y).classList.add('trail');
      placeRobot(false);
    }
    resetSim();

    // Programm anzeigen
    const list = (target) => (target === 'fn' ? state.fn : state.main);
    function chipHtml(t, path) {
      if (t.type === 'loop') {
        const open = state.loopOpen && state.loopOpen.t === t;
        return `<span class="rchip-loop ${open ? 'open' : ''}" data-path="${path}">
          <button class="rchip lhead" data-path="${path}" data-loop="1">${ICON.LOOP}<b>${t.n}×</b></button>
          ${t.body.map((b, j) => chipHtml(b, path + '.' + j)).join('')}
          ${open ? '<span class="rchip-ph">＋</span>' : ''}
          <button class="rchip lend" data-path="${path}" data-del="1" aria-label="Schleife löschen">✕</button></span>`;
      }
      return `<button class="rchip c-${t.cmd}" data-path="${path}" aria-label="${SAY[t.cmd]} löschen">${ICON[t.cmd]}</button>`;
    }
    function renderProg() {
      for (const target of L.fn ? ['fn', 'main'] : ['main']) {
        const box = stage.querySelector(`[data-chips="${target}"]`);
        const l = list(target);
        box.innerHTML = l.map((t, j) => chipHtml(t, target + ':' + j)).join('') + (state.target === target && !state.loopOpen ? '<span class="rchip-ph">＋</span>' : '');
        stage.querySelector(`[data-target="${target}"]`).classList.toggle('active', state.target === target);
        const ph = box.querySelector('.rchip-ph'); if (ph) box.scrollTop = Math.max(0, ph.offsetTop + ph.offsetHeight - box.clientHeight);
        const lim = target === 'fn' ? L.fnSlots : L.slots;
        const used = countTokens(l);
        const s = stage.querySelector(`[data-s="${target}"]`);
        s.textContent = Number.isFinite(lim) ? `Platz: ${used} von ${lim}` : '';
        s.classList.toggle('full', Number.isFinite(lim) && used >= lim);
      }
    }
    function resolve(pathStr) {
      const [target, rest] = pathStr.split(':');
      const idx = rest.split('.').map(Number);
      let arr = list(target), t = null, parent = arr, pos = 0;
      for (let n = 0; n < idx.length; n++) { pos = idx[n]; t = arr[pos]; parent = arr; if (n < idx.length - 1) arr = t.body; }
      return { target, t, parent, pos };
    }

    function add(cmd) {
      if (state.running) return;
      const target = state.target;
      const lim = target === 'fn' ? L.fnSlots : L.slots;
      if (countTokens(list(target)) >= lim) {
        sfx('bump'); api.say(L.loops ? 'Kein Platz mehr. Probier eine Schleife!' : 'Kein Platz mehr.');
        flash(stage.querySelector(`[data-s="${target}"]`)); return;
      }
      if (cmd === 'FN' && target === 'fn') { sfx('bump'); api.say('Ein Zauberspruch kann sich nicht selbst benutzen.'); return; }
      sfx('click');
      if (cmd === 'LOOP') {
        if (state.loopOpen) { state.loopOpen = null; }
        const t = { type: 'loop', n: 2, body: [] };
        list(target).push(t); state.loopOpen = { t, target };
        api.say('Was soll Robo wiederholen?');
      } else if (state.loopOpen && state.loopOpen.target === target) {
        state.loopOpen.t.body.push({ cmd });
        if (state.loopOpen.t.body.length >= 4) state.loopOpen = null;
      } else {
        list(target).push({ cmd });
      }
      api.say(SAY[cmd] || '');
      renderProg();
    }

    stage.addEventListener('click', onClick);
    function onClick(e) {
      const b = e.target.closest('button, [data-target]'); if (!b || state.running) return;
      if (b.dataset.cmd) return add(b.dataset.cmd);
      if (b.dataset.act === 'run') return run();
      if (b.dataset.act === 'clear') { state.main = []; state.fn = []; state.loopOpen = null; sfx('click'); resetSim(); return renderProg(); }
      if (b.dataset.loop) {
        const { t, target } = resolve(b.dataset.path);
        if (state.loopOpen && state.loopOpen.t === t) { t.n = t.n >= 5 ? 2 : t.n + 1; api.say(t.n + ' mal'); }
        else { state.loopOpen = { t, target }; state.target = target; }
        sfx('click'); return renderProg();
      }
      if (b.dataset.del || b.classList.contains('rchip')) {
        const { parent, pos, t } = resolve(b.dataset.path);
        parent.splice(pos, 1);
        if (state.loopOpen && (state.loopOpen.t === t)) state.loopOpen = null;
        sfx('click'); resetSim(); return renderProg();
      }
      if (b.dataset.target) {
        state.target = b.dataset.target; state.loopOpen = null; return renderProg();
      }
    }

    function flash(node) { if (!node) return; node.classList.remove('flash'); void node.offsetWidth; node.classList.add('flash'); }

    /** Nur eine leere Schleife oder ein leerer Zauberspruch: zeigen, wo noch Pfeile fehlen, und gleich dort weitermachen. */
    function missing() {
      const usesFn = (l) => l.some((t) => (t.type === 'loop' ? usesFn(t.body) : t.cmd === 'FN'));
      const needFn = usesFn(state.main), l = needFn ? state.fn : state.main, t = l.find((x) => x.type === 'loop' && !x.body.length);
      state.target = needFn ? 'fn' : 'main';
      state.loopOpen = t ? { t, target: state.target } : null;
      renderProg(); sfx('bump'); face('think');
      flash(stage.querySelector(t ? '.rchip-loop.open' : `[data-target="${state.target}"]`));
      api.say(t ? 'Die Schleife ist noch leer. Tippe auf einen Pfeil, den Robo wiederholen soll.' : 'Der Zauberspruch ist noch leer. Tippe auf die Pfeile, die hinein sollen. Dann auf Los.');
      setTimeout(() => { if (!state.running) face(); }, 1300);
    }

    function run() {
      if (!state.main.length) { api.say('Leg zuerst ein paar Befehle hin.'); return; }
      state.loopOpen = null; renderProg();
      resetSim();
      const steps = expand(state.main, state.fn);
      if (!steps.length) return missing();
      state.running = true; stage.classList.add('running');
      let n = 0;
      const tick = () => {
        if (n >= steps.length) return finish(false);
        const s = steps[n++];
        stage.querySelectorAll('.rchip.now').forEach((c) => c.classList.remove('now'));
        const tgt = s.path[0] === 'fn' ? 'fn' : 'main';
        const rest = (tgt === 'fn' ? s.path.slice(1) : s.path).filter((x) => x !== 'b').join('.');
        const chip = stage.querySelector(`[data-chips="${tgt}"] [data-path="${tgt}:${rest}"]`);
        if (chip) { chip.classList.add('now'); const bx = chip.closest('.rp-chips'); bx.scrollTop = chip.offsetTop - bx.clientHeight / 2 + chip.offsetHeight / 2; }
        let nx = sim.x, ny = sim.y;
        if (s.cmd === 'TL') { sim.d = (sim.d + 3) % 4; placeRobot(); sfx('step'); state.timer = setTimeout(tick, 380); return; }
        if (s.cmd === 'TR') { sim.d = (sim.d + 1) % 4; placeRobot(); sfx('step'); state.timer = setTimeout(tick, 380); return; }
        const dir = s.cmd === 'F' ? DIR_ORDER[sim.d] : s.cmd;
        nx += DIRS[dir][0]; ny += DIRS[dir][1];
        if (nx < 0 || ny < 0 || nx >= map.W || ny >= map.H || '#~'.includes(map.grid[ny][nx])) {
          if (!rel) sim.face = DIR_ORDER.indexOf(dir);
          robot.style.setProperty('--bx', DIRS[dir][0]); robot.style.setProperty('--by', DIRS[dir][1]);   // sichtbar loslaufen und anstoßen
          robot.classList.add('bump'); sfx('bump'); face(); setTimeout(() => { if (robot.classList.contains('bump')) face('hurt'); }, 220);
          setTimeout(() => robot.classList.remove('bump'), 600);
          api.say(nx < 0 || ny < 0 || nx >= map.W || ny >= map.H ? 'Hoppla, da ist der Rand!' : 'Aua, da ist ein Hindernis!');
          return finish(false, true);
        }
        tileAt(nx, ny).classList.add('trail');
        if (!rel) sim.face = DIR_ORDER.indexOf(dir);
        walkK++;
        sim.x = nx; sim.y = ny; placeRobot(); sfx('step');
        botImg.classList.remove('hop'); void botImg.offsetWidth; botImg.classList.add('hop');
        if (map.grid[ny][nx] === 'G' && !sim.gems.has(nx + ',' + ny)) {
          sim.gems.add(nx + ',' + ny); tileAt(nx, ny).classList.add('taken'); sfx('gem');
          const r = tileAt(nx, ny).getBoundingClientRect(); setTimeout(() => Fx.burst(r.left + r.width / 2, r.top + r.height / 2, 10), 250);
        }
        const gemsLeft = tiles.filter((t, j) => map.grid[Math.floor(j / map.W)][j % map.W] === 'G').length - sim.gems.size;
        if (nx === map.flag[0] && ny === map.flag[1] && gemsLeft === 0) { state.timer = setTimeout(() => finish(true), 400); return; }
        state.timer = setTimeout(tick, 420);
      };
      state.timer = setTimeout(tick, 250);
    }

    function finish(won, bumped) {
      state.running = false; stage.classList.remove('running');
      stage.querySelectorAll('.rchip.now').forEach((c) => c.classList.remove('now'));
      if (won) {
        walkK = 0; robot.classList.add('cheer'); face('cheer0');
        let ck = 0; const cheerT = setInterval(() => { if (!robot.isConnected) return clearInterval(cheerT); face('cheer' + (++ck % 2)); if (ck > 6) clearInterval(cheerT); }, 220);
        const fr = tileAt(map.flag[0], map.flag[1]).getBoundingClientRect(); Fx.burst(fr.left + fr.width / 2, fr.top + fr.height / 2, 16);
        const used = countTokens(state.main) + (L.fn ? countTokens(state.fn) : 0);
        let stars;
        if (Number.isFinite(L.slots)) stars = countTokens(state.main) <= L.par && (!L.fn || countTokens(state.fn) <= L.fnPar) ? 3 : 2;
        else stars = used <= L.opt ? 3 : used <= L.opt + 2 ? 2 : 1;
        state.timer = setTimeout(() => api.win(stars), 900);
        return;
      }
      if (!bumped) {
        const gemsTotal = map.grid.flat().filter((c) => c === 'G').length;
        api.say(sim.gems.size < gemsTotal ? 'Es fehlen noch Edelsteine.' : 'Robo ist noch nicht an der Flagge. Was fehlt noch?');
      }
      if (!bumped) face('think');
      setTimeout(() => { if (!state.running) resetSim(); }, 1300);
    }

    // Tastatur / Fernbedienung: Pfeile = Befehle hinzufügen (nur wenn nicht auf einem Knopf navigiert wird)
    renderProg();
    api.setHint(Number.isFinite(L.slots) ? `Nur ${L.slots} Plätze – findest du das Muster?` : '');
    if (api.indexInWorld === 0 || i === 0) setTimeout(() => api.say(L.say), 300); else setTimeout(() => api.say(L.say), 300);

    return {
      destroy() { clearTimeout(state.timer); stage.removeEventListener('click', onClick); },
      repeat() { api.say(L.say); },
    };
  }

  GameKit.register({
    id: 'robo', title: 'Robo-Pfad', emoji: '🤖', color: '#5b8def', learning: true,
    short: 'Programmieren: Befehle, Schleifen, Zaubersprüche',
    about: 'Gib Robo Befehle und bring ihn zur Flagge. Je weiter du kommst, desto schlauer wird dein Programm.',
    worlds: WORLDS, play,
    _makeLevel: makeLevel, _optimum: optimum, _relativeTokens: relativeTokens,
  });
})();
