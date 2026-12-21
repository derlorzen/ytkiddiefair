/* Klotzkiste – ein ruhiges Fallklötzchen-Puzzle für Kinder.
 * Ziele je Level: Reihen voll machen, Edelsteine aus einem Stapel befreien, mit wenigen Klötzen auskommen.
 * Bedienung: Tasten / Fernbedienung (◀ ▶ drehen ▲, runter ▼, OK = ganz fallen lassen),
 * Touch-Knöpfe oder Wischen auf dem Spielfeld (tippen = drehen). */
'use strict';

(() => {
  // Formen in einem n×n-Kasten, damit Drehen sauber um die Mitte geht
  const SHAPES = {
    I3: { n: 3, c: [[0, 1], [1, 1], [2, 1]], col: '#5b8def' },
    L3: { n: 2, c: [[0, 0], [0, 1], [1, 1]], col: '#ff7a59' },
    O: { n: 2, c: [[0, 0], [1, 0], [0, 1], [1, 1]], col: '#ffd23f' },
    I: { n: 4, c: [[0, 1], [1, 1], [2, 1], [3, 1]], col: '#4cc9f0' },
    T: { n: 3, c: [[0, 1], [1, 1], [2, 1], [1, 0]], col: '#a66cff' },
    L: { n: 3, c: [[0, 1], [1, 1], [2, 1], [2, 0]], col: '#ff9f43' },
    J: { n: 3, c: [[0, 0], [0, 1], [1, 1], [2, 1]], col: '#3a6fd8' },
    S: { n: 3, c: [[1, 0], [2, 0], [0, 1], [1, 1]], col: '#2ec4b6' },
    Z: { n: 3, c: [[0, 0], [1, 0], [1, 1], [2, 1]], col: '#ff5d73' },
    D: { n: 1, c: [[0, 0]], col: '#9aa0a6' },
  };
  const TRI = ['I3', 'L3'];
  const EASY4 = ['O', 'I', 'T', 'L', 'J'];
  const ALL4 = ['O', 'I', 'T', 'L', 'J', 'S', 'Z'];
  const H = 14;

  /* ---------- Level ---------- */
  const LV = [];
  [3, 4, 5, 6, 6, 7, 8, 10].forEach((n, k) => LV.push({ w: 7, set: k < 6 ? TRI : [...TRI, 'O'], goal: 'lines', lines: n, speed: 1000 - k * 30 }));
  [4, 5, 6, 8, 8, 10, 12, 14].forEach((n, k) => LV.push({ w: 8, set: k < 3 ? EASY4 : ALL4, goal: 'lines', lines: n, speed: 900 - k * 30 }));
  [[2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [5, 4], [6, 5], [7, 6]].forEach(([rows, gems], k) => LV.push({ w: 8, set: k < 2 ? EASY4 : ALL4, goal: 'gems', rows, gems, speed: 850 - k * 25 }));
  [
    { goal: 'lines', lines: 6, limit: true },
    { goal: 'gems', rows: 5, gems: 4 },
    { goal: 'lines', lines: 10, limit: true },
    { goal: 'gems', rows: 6, gems: 5, limit: true },
    { goal: 'lines', lines: 14 },
    { goal: 'gems', rows: 7, gems: 6, limit: true },
    { goal: 'lines', lines: 16, limit: true },
    { goal: 'gems', rows: 8, gems: 8, limit: true },
  ].forEach((o, k) => LV.push({ w: 10, set: ALL4, speed: 700 - k * 30, ...o }));

  const WORLDS = [
    { name: 'Kleine Klötze', emoji: '🟦', levels: 8, desc: 'Klötze aus drei Steinen. Mach die Reihen voll!' },
    { name: 'Große Klötze', emoji: '🧱', levels: 8, desc: 'Jetzt mit vier Steinen – und alle Formen.' },
    { name: 'Schatzsuche', emoji: '💎', levels: 8, desc: 'Räume Reihen ab, bis alle Edelsteine befreit sind.' },
    { name: 'Profi-Kiste', emoji: '🏆', levels: 8, desc: 'Breite Kiste, schnellere Klötze und nur wenige Teile.' },
  ];

  /* ---------- Spiel ---------- */
  function play(stage, li, api) {
    const L = LV[li];
    const W = L.w;
    const rng = seeded(li * 131 + 7);
    const rint = (n) => Math.floor(rng() * n);
    const size = SHAPES[L.set[0]].c.length;

    // Feld: null oder { col, gem }
    const grid = Array.from({ length: H }, () => Array(W).fill(null));
    let gemsLeft = 0, linesLeft = L.lines || 0, par = 0;
    if (L.goal === 'gems') {
      const gemCells = [];
      for (let r = 0; r < L.rows; r++) {
        const y = H - 1 - r; const holes = new Set([rint(W)]);
        if (rng() < 0.5) holes.add(rint(W));
        for (let x = 0; x < W; x++) if (!holes.has(x)) { grid[y][x] = { col: '#8d8a99' }; gemCells.push([x, y]); }
      }
      // Edelsteine eher in die unteren Reihen, aber nie alle ganz unten
      const order = gemCells.map((c) => [c, rng() + (H - 1 - c[1]) * 0.15]).sort((a, b) => a[1] - b[1]).map((a) => a[0]);
      const rowsWithGem = new Set();
      for (let k = 0; k < L.gems && k < order.length; k++) { const [x, y] = order[k]; grid[y][x].gem = true; rowsWithGem.add(y); }
      gemsLeft = Math.min(L.gems, order.length);
      const lowest = Math.max(...rowsWithGem);
      let need = 0;
      for (let y = H - L.rows; y <= lowest; y++) for (let x = 0; x < W; x++) if (!grid[y][x]) need++;
      par = Math.ceil(((need + (lowest - (H - L.rows) + 1) * 2) / size) * 1.6) + 2;
    } else {
      par = Math.ceil((linesLeft * W) / size * 1.2);
    }
    const limit = L.limit ? Math.ceil(par * 1.45) : 0;

    // Beutel mit reproduzierbarer Reihenfolge
    let bag = [];
    const nextKind = () => { if (!bag.length) { bag = L.set.slice(); for (let i = bag.length - 1; i > 0; i--) { const j = rint(i + 1); [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); };

    stage.innerHTML = `<div class="arcade">
      <div class="arcade-side">
        <div class="g-card k-goal"></div>
        <div class="g-card">Nächster<canvas class="k-next" width="120" height="120"></canvas></div>
        <div class="g-card k-count"></div>
      </div>
      <div class="arcade-main"><canvas class="k-board"></canvas>
        <div class="arcade-over" hidden><div><h2></h2><p></p><button class="btn big primary" data-k="again">↻ Nochmal</button></div></div></div>
      <div class="arcade-pad">
        <button data-p="rot" aria-label="Drehen">⟳</button>
        <button data-p="left" aria-label="Links">◀</button>
        <button data-p="right" aria-label="Rechts">▶</button>
        <button data-p="down" aria-label="Runter">▼</button>
        <button data-p="drop" aria-label="Fallen lassen">⤓</button>
      </div></div>`;
    const root = stage.querySelector('.arcade');
    const cv = stage.querySelector('.k-board'); const g = cv.getContext('2d');
    const nv = stage.querySelector('.k-next'); const ng = nv.getContext('2d');
    const over = stage.querySelector('.arcade-over');
    const goalEl = stage.querySelector('.k-goal'); const countEl = stage.querySelector('.k-count');
    let cell = 30;

    let cur = null, next = nextKind(), used = 0, dead = false, ended = false, paused = false;
    let lastFall = 0, lockAt = 0, lockMoves = 0, flash = null, softDrop = false, raf = 0;

    const cellsOf = (p, rot = p.rot) => {
      const s = SHAPES[p.kind]; let c = s.c;
      for (let r = 0; r < rot; r++) c = c.map(([x, y]) => [s.n - 1 - y, x]);
      return c.map(([x, y]) => [x + p.x, y + p.y]);
    };
    const fits = (p, rot = p.rot) => cellsOf(p, rot).every(([x, y]) => x >= 0 && x < W && y < H && (y < 0 || !grid[y][x]));

    function spawn() {
      const kind = next; next = nextKind();
      const s = SHAPES[kind];
      cur = { kind, rot: 0, x: Math.floor((W - s.n) / 2), y: kind === 'I' ? -1 : 0 };
      used++; lockMoves = 0; lockAt = 0;
      drawNext(); hud();
      if (!fits(cur)) { cur = null; return gameOver('Die Kiste ist voll!', 'Macht nichts – probier es gleich nochmal.'); }
      if (limit && used > limit) { cur = null; return gameOver('Keine Klötze mehr!', `Du hattest ${limit} Klötze. Versuch, die Lücken genauer zu füllen.`); }
    }
    function gameOver(title, text) {
      ended = true; sfx('over');
      over.querySelector('h2').textContent = title; over.querySelector('p').textContent = text;
      over.hidden = false; api.say(title + ' ' + text);
      setTimeout(() => over.querySelector('button').focus(), 30);
    }
    function hud() {
      goalEl.innerHTML = L.goal === 'gems' ? `💎 Edelsteine<b>${gemsLeft}</b>` : `Reihen<b>${linesLeft}</b>`;
      countEl.innerHTML = limit ? `Klötze<b>${Math.max(0, limit - used + (cur ? 1 : 0))}</b>` : `Klötze<b>${used}</b>`;
    }
    function move(dx) {
      if (!cur || flash || ended) return false;
      const p = { ...cur, x: cur.x + dx };
      if (fits(p)) { cur = p; touchLock(); sfx('step'); return true; }
      return false;
    }
    function rotate() {
      if (!cur || flash || ended) return;
      const rot = (cur.rot + 1) % 4;
      for (const k of [0, -1, 1, -2, 2]) {
        const p = { ...cur, x: cur.x + k, rot };
        if (fits(p)) { cur = p; touchLock(); sfx('click'); return; }
      }
      sfx('bump');
    }
    function touchLock() { if (lockAt && lockMoves < 12) { lockAt = performance.now() + 450; lockMoves++; } }
    function stepDown() {
      if (!cur || flash || ended) return false;
      const p = { ...cur, y: cur.y + 1 };
      if (fits(p)) { cur = p; lockAt = 0; return true; }
      if (!lockAt) lockAt = performance.now() + 450;
      return false;
    }
    function hardDrop() {
      if (!cur || flash || ended) return;
      while (fits({ ...cur, y: cur.y + 1 })) cur.y++;
      lock();
    }
    function lock() {
      const cells = cellsOf(cur);
      if (cells.some(([, y]) => y < 0)) { cur = null; return gameOver('Die Kiste ist voll!', 'Macht nichts – probier es gleich nochmal.'); }
      const col = SHAPES[cur.kind].col;
      cells.forEach(([x, y]) => { grid[y][x] = { col }; });
      cur = null; sfx('bump');
      const full = [];
      for (let y = 0; y < H; y++) if (grid[y].every(Boolean)) full.push(y);
      if (full.length) { flash = { rows: full, until: performance.now() + 260 }; sfx('line'); }
      else afterLock();
    }
    function clearRows(rows) {
      let gems = 0;
      rows.forEach((y) => grid[y].forEach((c) => { if (c && c.gem) gems++; }));
      for (const y of rows.sort((a, b) => a - b)) { grid.splice(y, 1); grid.unshift(Array(W).fill(null)); }
      linesLeft = Math.max(0, linesLeft - rows.length);
      if (gems) { gemsLeft -= gems; sfx('coin'); api.say(gemsLeft ? pick(['Ein Edelstein!', 'Juhu, befreit!', 'Funkel!']) : 'Alle Edelsteine!'); }
      else if (rows.length >= 2) api.say(pick(['Super, zwei auf einmal!', 'Wow!', 'Klasse!']));
    }
    function afterLock() {
      hud();
      const done = L.goal === 'gems' ? gemsLeft <= 0 : linesLeft <= 0;
      if (done) {
        ended = true;
        const stars = used <= par ? 3 : used <= par * 1.35 ? 2 : 1;
        setTimeout(() => api.win(stars), 500);
        return;
      }
      spawn();
    }

    /* ---------- Zeichnen ---------- */
    function block(c, x, y, s, col, alpha = 1) {
      c.globalAlpha = alpha;
      c.fillStyle = col; c.beginPath(); c.roundRect(x + 1, y + 1, s - 2, s - 2, s * 0.2); c.fill();
      c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.roundRect(x + s * 0.18, y + s * 0.14, s * 0.5, s * 0.18, s * 0.09); c.fill();
      c.globalAlpha = 1;
    }
    function draw(now) {
      const s = cell;
      g.fillStyle = '#26233a'; g.fillRect(0, 0, cv.width, cv.height);
      g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1;
      for (let x = 1; x < W; x++) { g.beginPath(); g.moveTo(x * s + 0.5, 0); g.lineTo(x * s + 0.5, H * s); g.stroke(); }
      g.font = `${Math.floor(s * 0.68)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const c = grid[y][x]; if (!c) continue;
        const fl = flash && flash.rows.includes(y);
        block(g, x * s, y * s, s, fl ? '#ffffff' : c.col);
        if (c.gem && !fl) g.fillText('💎', x * s + s / 2, y * s + s / 2 + 1);
      }
      if (cur) {
        const ghost = { ...cur }; while (fits({ ...ghost, y: ghost.y + 1 })) ghost.y++;
        const col = SHAPES[cur.kind].col;
        cellsOf(ghost).forEach(([x, y]) => { if (y >= 0) { g.strokeStyle = col; g.lineWidth = 2; g.globalAlpha = 0.55; g.strokeRect(x * s + 3, y * s + 3, s - 6, s - 6); g.globalAlpha = 1; } });
        cellsOf(cur).forEach(([x, y]) => { if (y >= 0) block(g, x * s, y * s, s, col); });
      }
    }
    function drawNext() {
      ng.clearRect(0, 0, 120, 120);
      const sh = SHAPES[next]; const xs = sh.c.map((c) => c[0]), ys = sh.c.map((c) => c[1]);
      const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
      const s = 26; const ox = (120 - w * s) / 2 - Math.min(...xs) * s, oy = (120 - h * s) / 2 - Math.min(...ys) * s;
      sh.c.forEach(([x, y]) => block(ng, ox + x * s, oy + y * s, s, sh.col));
    }
    function fit() {
      const main = stage.querySelector('.arcade-main');
      root.classList.toggle('portrait', stage.clientWidth < stage.clientHeight * 0.9);
      const bw = main.clientWidth, bh = main.clientHeight;
      cell = Math.max(14, Math.floor(Math.min(bw / W, bh / H)));
      cv.width = W * cell; cv.height = H * cell;
    }

    /* ---------- Ablauf ---------- */
    function loop(now) {
      if (dead) return;
      raf = requestAnimationFrame(loop);
      if (paused || document.hidden) { lastFall = now; draw(now); return; }
      if (flash) {
        if (now >= flash.until) { const rows = flash.rows; flash = null; clearRows(rows); afterLock(); }
      } else if (cur && !ended) {
        const interval = softDrop ? 45 : L.speed;
        if (now - lastFall >= interval) { lastFall = now; stepDown(); }
        if (lockAt && now >= lockAt) { if (!fits({ ...cur, y: cur.y + 1 })) lock(); else lockAt = 0; }
      }
      draw(now);
    }

    // Tastatur / Fernbedienung
    const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'rot', ArrowDown: 'down', ' ': 'drop', Enter: 'drop', a: 'left', d: 'right', w: 'rot', s: 'down', x: 'rot' };
    const act = (a) => ({ left: () => move(-1), right: () => move(1), rot: rotate, down: () => { if (stepDown()) lastFall = performance.now(); }, drop: hardDrop }[a] || (() => {}))();
    const onKey = (e) => {
      if (ended || screen !== 'game' || !$('#game-win').hidden) return;
      const a = KEYS[e.key]; if (!a) return;
      e.preventDefault(); e.stopPropagation();
      if (a === 'down') softDrop = e.type === 'keydown';
      if (e.type === 'keydown' && a !== 'down') act(a);
      else if (e.type === 'keydown' && !e.repeat) act('down');
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);

    // Touch-Knöpfe mit Wiederholung beim Festhalten
    const pad = stage.querySelector('.arcade-pad'); let rep = null;
    const stopRep = () => { clearTimeout(rep); clearInterval(rep); rep = null; softDrop = false; pad.querySelectorAll('.down').forEach((b) => b.classList.remove('down')); };
    pad.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-p]'); if (!b) return; e.preventDefault();
      stopRep(); b.classList.add('down');
      const a = b.dataset.p;
      if (a === 'down') { softDrop = true; return; }
      act(a);
      if (a === 'left' || a === 'right') rep = setTimeout(() => { rep = setInterval(() => act(a), 90); }, 260);
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => pad.addEventListener(t, stopRep));

    // Wischen auf dem Feld
    let sw = null;
    cv.addEventListener('pointerdown', (e) => { sw = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, ax: e.clientX }; cv.setPointerCapture(e.pointerId); e.preventDefault(); });
    cv.addEventListener('pointermove', (e) => {
      if (!sw) return;
      const step = cell * 0.9;
      while (e.clientX - sw.ax > step) { move(1); sw.ax += step; sw.moved++; }
      while (sw.ax - e.clientX > step) { move(-1); sw.ax -= step; sw.moved++; }
      softDrop = e.clientY - sw.y > cell * 1.5 && Math.abs(e.clientX - sw.x) < cell * 1.5;
    });
    cv.addEventListener('pointerup', (e) => {
      if (!sw) return;
      const dy = e.clientY - sw.y, dt = performance.now() - sw.t;
      if (!sw.moved && Math.abs(dy) < 12) rotate();
      else if (dy > cell * 3 && dt < 280) hardDrop();
      sw = null; softDrop = false;
    });

    over.querySelector('[data-k="again"]').addEventListener('click', () => api.restart());
    const ro = new ResizeObserver(() => fit());
    ro.observe(stage);
    fit();
    spawn();
    raf = requestAnimationFrame(loop);
    const goalText = L.goal === 'gems' ? `Befreie ${gemsLeft} Edelsteine. Mach die Reihen mit den Edelsteinen voll.` : `Mach ${linesLeft} Reihen voll.`;
    const how = li === 0 ? 'Von oben fallen Klötze in die Kiste. Mit den Pfeilen links und rechts schiebst du den Klotz. Mit dem Kreis-Pfeil drehst du ihn. Mit dem Pfeil nach unten fällt er schneller, mit dem untersten Knopf plumpst er sofort runter. Wenn eine Reihe ganz voll ist, verschwindet sie. ' : '';
    api.say(how + goalText + (limit ? ` Du hast nur ${limit} Klötze.` : '') + (li === 0 ? ' Der graue Schatten zeigt dir, wo der Klotz landet.' : ''));
    api.setHint((L.goal === 'gems' ? `💎 Befreie ${gemsLeft} Edelsteine` : `Mach ${linesLeft} Reihen voll`) + (limit ? ` · nur ${limit} Klötze` : '') + ' · ⭐⭐⭐ mit wenigen Klötzen');

    return {
      destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); stopRep(); window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onKey, true); },
      repeat() { api.say(goalText); },
    };
  }

  GameKit.register({
    id: 'klotz', title: 'Klotzkiste', emoji: '🧱', color: '#f2b52c', learning: false,
    short: 'Fallende Klötze drehen und Reihen füllen',
    about: 'Drehe die fallenden Klötze und mach Reihen voll. Plane voraus: Der nächste Klotz steht schon daneben.',
    worlds: WORLDS,
    play,
    _levels: LV,
  });
})();
