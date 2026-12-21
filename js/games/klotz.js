/* Klotzkiste – ein ruhiges Fallklötzchen-Puzzle für Kinder.
 * Ziele je Level: Reihen voll machen, Edelsteine aus einem Stapel befreien, mit wenigen Klötzen auskommen.
 * Bedienung: Tasten / Fernbedienung (◀ ▶ drehen ▲, runter ▼, OK = ganz fallen lassen),
 * Touch-Knöpfe oder Wischen auf dem Spielfeld (tippen = drehen). */
'use strict';

(() => {
  // Formen in einem n×n-Kasten, damit Drehen sauber um die Mitte geht
  const SHAPES = {
    I3: { n: 3, c: [[0, 1], [1, 1], [2, 1]], col: '#5b8def', t: 'blue' },
    L3: { n: 2, c: [[0, 0], [0, 1], [1, 1]], col: '#ff7a59', t: 'orange' },
    O: { n: 2, c: [[0, 0], [1, 0], [0, 1], [1, 1]], col: '#ffd23f', t: 'yellow' },
    I: { n: 4, c: [[0, 1], [1, 1], [2, 1], [3, 1]], col: '#4cc9f0', t: 'blue' },
    T: { n: 3, c: [[0, 1], [1, 1], [2, 1], [1, 0]], col: '#a66cff', t: 'pink' },
    L: { n: 3, c: [[0, 1], [1, 1], [2, 1], [2, 0]], col: '#ff9f43', t: 'orange' },
    J: { n: 3, c: [[0, 0], [0, 1], [1, 1], [2, 1]], col: '#3a6fd8', t: 'purple' },
    S: { n: 3, c: [[1, 0], [2, 0], [0, 1], [1, 1]], col: '#2ec4b6', t: 'green' },
    Z: { n: 3, c: [[0, 0], [1, 0], [1, 1], [2, 1]], col: '#ff5d73', t: 'red' },
    D: { n: 1, c: [[0, 0]], col: '#9aa0a6', t: 'grey' },
  };
  const TRI = ['I3', 'L3'];
  const EASY4 = ['O', 'I', 'T', 'L', 'J'];
  const ALL4 = ['O', 'I', 'T', 'L', 'J', 'S', 'Z'];
  const H = 14;
  const GEMCOL = ['blue', 'green', 'pink', 'red', 'yellow', 'orange'];

  /* ---------- Grafik (Kenney Puzzle Pack, CC0) ---------- */
  let ART = null; // { img, f: {name: frame}, tiles: {color: canvas} }
  let artP = null;
  function loadArt() {
    if (ART) return Promise.resolve(ART);
    if (artP) return artP;
    const base = 'assets/games/klotz/';
    artP = fetch(base + 'atlas.json').then((r) => r.json()).then((j) => new Promise((ok, bad) => {
      const img = new Image();
      img.onload = () => {
        const f = {}; Object.entries(j.frames).forEach(([k, v]) => { f[k] = v.frame; });
        ART = { img, f, tiles: {} };
        // Lila Kachel für J: hellgraue Kachel einfärben
        const mk = (name, tint) => {
          const fr = f[name]; const c = document.createElement('canvas'); c.width = fr.w; c.height = fr.h;
          const x = c.getContext('2d'); x.drawImage(img, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h);
          if (tint) { x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, fr.w, fr.h); x.globalCompositeOperation = 'destination-in'; x.drawImage(img, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h); }
          return c;
        };
        ['blue', 'green', 'orange', 'pink', 'red', 'yellow', 'grey', 'black'].forEach((c) => { ART.tiles[c] = mk('b_' + c); });
        ART.tiles.purple = mk('b_grey', '#b07cff');
        ART.tiles.stone = mk('b_grey', '#a7a3b5');
        ok(ART);
      };
      img.onerror = bad; img.src = base + j.meta.image;
    })).catch((e) => { artP = null; throw e; });
    return artP;
  }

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
        for (let x = 0; x < W; x++) if (!holes.has(x)) { grid[y][x] = { col: '#8d8a99', t: 'stone' }; gemCells.push([x, y]); }
      }
      // Edelsteine eher in die unteren Reihen, aber nie alle ganz unten
      const order = gemCells.map((c) => [c, rng() + (H - 1 - c[1]) * 0.15]).sort((a, b) => a[1] - b[1]).map((a) => a[0]);
      const rowsWithGem = new Set();
      for (let k = 0; k < L.gems && k < order.length; k++) { const [x, y] = order[k]; grid[y][x].gem = GEMCOL[k % GEMCOL.length]; rowsWithGem.add(y); }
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
        if (fits(p)) { cur = p; touchLock(); sfx('rotate'); return; }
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
      let n = 0; while (fits({ ...cur, y: cur.y + 1 })) { cur.y++; n++; }
      if (n > 1) { sfx('drop'); shake = Math.min(8, 3 + n * 0.4); }
      lock(true);
    }
    function lock(hard) {
      const cells = cellsOf(cur);
      if (cells.some(([, y]) => y < 0)) { cur = null; return gameOver('Die Kiste ist voll!', 'Macht nichts – probier es gleich nochmal.'); }
      const sh = SHAPES[cur.kind]; const t0 = performance.now();
      cells.forEach(([x, y]) => { grid[y][x] = { col: sh.col, t: sh.t, land: t0 }; });
      cells.forEach(([x, y]) => { if (!cells.some(([a, b]) => a === x && b === y + 1)) puff(x + 0.5, y + 1, 2); });
      cur = null; if (!hard) sfx('bump');
      const full = [];
      for (let y = 0; y < H; y++) if (grid[y].every(Boolean)) full.push(y);
      if (full.length) {
        flash = { rows: full, start: performance.now(), until: performance.now() + 420 }; sfx('line');
        full.forEach((y) => { for (let x = 0; x < W; x++) { const c = grid[y][x]; burst(x + 0.5, y + 0.5, c.gem ? 0 : 2, c.t); if (c.gem) gemFly(x + 0.5, y + 0.5, c.gem); } });
      }
      else afterLock();
    }
    function clearRows(rows) {
      let gems = 0;
      rows.forEach((y) => grid[y].forEach((c) => { if (c && c.gem) gems++; }));
      for (const y of rows.sort((a, b) => a - b)) { grid.splice(y, 1); grid.unshift(Array(W).fill(null)); }
      linesLeft = Math.max(0, linesLeft - rows.length);
      if (gems) { gemsLeft -= gems; sfx('gem'); api.say(gemsLeft ? pick(['Ein Edelstein!', 'Juhu, befreit!', 'Funkel!']) : 'Alle Edelsteine!'); }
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
    let dpr = 1, shake = 0, parts = [], art = ART;
    if (!art) loadArt().then((A) => { art = A; drawNext(); }).catch(() => {});
    const puff = (x, y, n) => { for (let i = 0; i < n; i++) parts.push({ k: 'puff', x: x + (rng() - 0.5) * 0.6, y, vx: (rng() - 0.5) * 2, vy: -0.6 - rng() * 0.8, life: 0, max: 380, r: 0.18 + rng() * 0.12 }); };
    const burst = (x, y, n, t) => { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 5; parts.push({ k: 's_' + (t === 'purple' || t === 'stone' ? 'yellow' : t || 'yellow'), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, g: 14, life: 0, max: 700 + Math.random() * 300, r: 0.35 + Math.random() * 0.2, spin: (Math.random() - 0.5) * 8 }); } };
    const gemFly = (x, y, col) => {
      parts.push({ k: 'g_' + col, x, y, vx: 0, vy: -9, g: 0, life: 0, max: 900, r: 0.75, spin: 0, gem: true });
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; parts.push({ k: 'p_particleYellow_1', x, y, vx: Math.cos(a) * 4, vy: Math.sin(a) * 4, g: 0, life: 0, max: 600, r: 0.4, spin: 3 }); }
    };
    // Fallback ohne Grafik: runde Klötzchen
    function blockFlat(c, x, y, s, col, alpha = 1) {
      c.globalAlpha = alpha;
      c.fillStyle = col; c.beginPath(); c.roundRect(x + 1, y + 1, s - 2, s - 2, s * 0.2); c.fill();
      c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.roundRect(x + s * 0.18, y + s * 0.14, s * 0.5, s * 0.18, s * 0.09); c.fill();
      c.globalAlpha = 1;
    }
    function tile(c, x, y, s, t, col, alpha = 1) {
      if (!art) return blockFlat(c, x, y, s, col, alpha);
      c.globalAlpha = alpha; c.drawImage(art.tiles[t] || art.tiles.grey, x, y, s, s); c.globalAlpha = 1;
    }
    function sprite(c, name, x, y, size, rot = 0, alpha = 1) {
      if (!art || !art.f[name]) return;
      const fr = art.f[name];
      c.save(); c.globalAlpha = alpha; c.translate(x, y); if (rot) c.rotate(rot);
      const sc = size / Math.max(fr.w, fr.h);
      c.drawImage(art.img, fr.x, fr.y, fr.w, fr.h, -fr.w * sc / 2, -fr.h * sc / 2, fr.w * sc, fr.h * sc);
      c.restore();
    }
    let lastDraw = 0;
    function draw(now) {
      const s = cell; const dt = Math.min(50, now - (lastDraw || now)); lastDraw = now;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W * s, H * s);
      // Kiste: weicher Verlauf + Kästchen
      const bgG = g.createLinearGradient(0, 0, 0, H * s); bgG.addColorStop(0, '#3b3f78'); bgG.addColorStop(1, '#2a2c55');
      g.fillStyle = bgG; g.fillRect(0, 0, W * s, H * s);
      g.fillStyle = 'rgba(255,255,255,.045)';
      for (let y = 0; y < H; y++) for (let x = (y % 2); x < W; x += 2) g.fillRect(x * s, y * s, s, s);
      if (shake > 0.2) { g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake * 0.6); shake *= 0.82; } else shake = 0;
      // Schatten-Vorschau
      if (cur) {
        const ghost = { ...cur }; while (fits({ ...ghost, y: ghost.y + 1 })) ghost.y++;
        const sh = SHAPES[cur.kind];
        if (ghost.y !== cur.y) cellsOf(ghost).forEach(([x, y]) => { if (y >= 0) {
          tile(g, x * s, y * s, s, sh.t, sh.col, 0.22);
          g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.setLineDash([s * 0.18, s * 0.12]);
          g.beginPath(); g.roundRect(x * s + 3, y * s + 3, s - 6, s - 6, s * 0.15); g.stroke(); g.setLineDash([]);
        } });
      }
      const fl = flash ? Math.min(1, (now - flash.start) / (flash.until - flash.start)) : 0;
      for (let y = 0; y < H; y++) {
        const clearing = flash && flash.rows.includes(y);
        for (let x = 0; x < W; x++) {
          const c = grid[y][x]; if (!c) continue;
          if (clearing) {
            // Reihe leuchtet auf und schrumpft weg
            const k = 1 - fl; const sz = s * (0.4 + 0.6 * k);
            const ox = x * s + (s - sz) / 2, oy = y * s + (s - sz) / 2;
            tile(g, ox, oy, sz, c.t, c.col, k);
            g.fillStyle = `rgba(255,255,255,${0.75 * (1 - Math.abs(fl - 0.25) * 1.3)})`; g.beginPath(); g.roundRect(ox, oy, sz, sz, sz * 0.18); g.fill();
            continue;
          }
          let sq = 0;
          if (c.land) { const t = (now - c.land) / 180; if (t < 1) sq = Math.sin(t * Math.PI) * 0.08; else c.land = 0; }
          if (sq) { g.save(); g.translate(x * s + s / 2, (y + 1) * s); g.scale(1 + sq, 1 - sq); tile(g, -s / 2, -s, s, c.t, c.col); g.restore(); }
          else tile(g, x * s, y * s, s, c.t, c.col);
          if (c.gem) {
            const wob = Math.sin(now / 380 + x + y * 1.7) * 0.06;
            if (art) sprite(g, 'g_' + c.gem, x * s + s / 2, y * s + s / 2, s * 0.72, wob);
            else { g.font = `${Math.floor(s * 0.6)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💎', x * s + s / 2, y * s + s / 2 + 1); }
            // kleines Funkeln
            const tw = (now / 900 + x * 0.37 + y * 0.61) % 1;
            if (tw < 0.18) sprite(g, 'p_particleWhite_3', x * s + s * 0.72, y * s + s * 0.28, s * 0.35 * Math.sin(tw / 0.18 * Math.PI), 0, 0.9);
          }
        }
      }
      if (cur) { const sh = SHAPES[cur.kind]; cellsOf(cur).forEach(([x, y]) => { if (y >= 0) tile(g, x * s, y * s, s, sh.t, sh.col); }); }
      // Partikel
      parts = parts.filter((p) => (p.life += dt) < p.max);
      for (const p of parts) {
        const t = dt / 1000; p.vy += (p.g || 0) * t; p.x += p.vx * t; p.y += p.vy * t;
        const a = 1 - p.life / p.max;
        if (p.k === 'puff') { g.fillStyle = `rgba(255,255,255,${0.35 * a})`; g.beginPath(); g.arc(p.x * s, p.y * s, p.r * s * (1 + p.life / p.max), 0, 7); g.fill(); continue; }
        const size = p.gem ? s * p.r * (1 + 0.5 * Math.sin(Math.min(1, p.life / 300) * Math.PI)) : s * p.r;
        sprite(g, p.k, p.x * s, p.y * s, size, (p.spin || 0) * p.life / 1000, p.gem ? Math.min(1, a * 2) : a);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    function drawNext() {
      const D = 120 * Math.min(2, window.devicePixelRatio || 1);
      if (nv.width !== D) { nv.width = D; nv.height = D; }
      ng.setTransform(D / 120, 0, 0, D / 120, 0, 0);
      ng.clearRect(0, 0, 120, 120);
      const sh = SHAPES[next]; const xs = sh.c.map((c) => c[0]), ys = sh.c.map((c) => c[1]);
      const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
      const s = Math.min(30, Math.floor(108 / Math.max(w, h))); const ox = (120 - w * s) / 2 - Math.min(...xs) * s, oy = (120 - h * s) / 2 - Math.min(...ys) * s;
      sh.c.forEach(([x, y]) => tile(ng, ox + x * s, oy + y * s, s, sh.t, sh.col));
    }
    function fit() {
      const main = stage.querySelector('.arcade-main');
      root.classList.toggle('portrait', stage.clientWidth < stage.clientHeight * 0.9);
      const bw = main.clientWidth, bh = main.clientHeight;
      cell = Math.max(14, Math.floor(Math.min(bw / W, bh / H)));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * cell * dpr); cv.height = Math.round(H * cell * dpr);
      cv.style.width = W * cell + 'px'; cv.style.height = H * cell + 'px';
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
      _t: { grid, get cur() { return cur; }, set cur(v) { cur = v; } },
    };
  }

  GameKit.register({
    id: 'klotz', title: 'Klotzkiste', emoji: '🧱', color: '#f2b52c', learning: false,
    short: 'Fallende Klötze drehen und Reihen füllen',
    about: 'Drehe die fallenden Klötze und mach Reihen voll. Plane voraus: Der nächste Klotz steht schon daneben.',
    worlds: WORLDS,
    music: 'klotz',
    play,
    _levels: LV,
  });
})();
