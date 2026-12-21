/* Bruno der Forscher – ein Jump-'n'-Run im Stil der 90er: 3 Leben, Extraleben, Checkpoint, GAME OVER.
 * Die Level entstehen aus festen Bausteinen mit festem Zufallsstartwert (jedes Level sieht immer gleich aus)
 * und sind so gebaut, dass jeder Sprung mit Brunos Sprungkraft machbar ist. */
'use strict';

(() => {
  const H = 14;                       // Kacheln in der Höhe
  const STEP = 1 / 60;
  const G = 0.022, JUMP = 0.43, MAXV = 0.105, FALL = 0.38;
  const SOLID = new Set(['#', '=', '?', 'B']);
  const PER_LIFE = 25;                // so viele Knochen geben ein Extraleben

  const THEMES = [
    { name: 'Dino-Wiese', emoji: '🌼', sky: ['#8fd3ff', '#d9f3ff'], dirt: '#8a5a33', top: '#5cc84d', hill: '#9fe08a', liquid: '#3aa0e8', enemies: ['bronto'] },
    { name: 'Farnwald', emoji: '🌳', sky: ['#9fdcc0', '#e3f7ea'], dirt: '#6e4a2c', top: '#3f9e4a', hill: '#6fbf73', liquid: '#3aa0e8', enemies: ['bronto', 'raptor'] },
    { name: 'Muschelstrand', emoji: '🏝️', sky: ['#7fc8ff', '#fff2cf'], dirt: '#d9b26f', top: '#f1d48a', hill: '#ffe3a3', liquid: '#2b8fd6', enemies: ['trike', 'bronto'] },
    { name: 'Feuerberg', emoji: '🌋', sky: ['#ffb38a', '#ffe1c2'], dirt: '#5b4250', top: '#8c6a7a', hill: '#c49aa3', liquid: '#ff6a2b', enemies: ['stego', 'trike', 'raptor'] },
  ];
  const EN = {
    bronto: { name: 'Mini-Bronto', col: '#7cc46a', speed: 0.018, ledge: true, stomp: true },
    raptor: { name: 'Flitz-Raptor', col: '#f08c3a', speed: 0.04, ledge: false, stomp: true },
    trike: { name: 'Drei-Horn', col: '#6a9be0', speed: 0.03, ledge: false, stomp: true },
    stego: { name: 'Stachel-Dino', col: '#b07ad6', speed: 0.022, ledge: true, stomp: false },
    ptero: { name: 'Flugsaurier', col: '#e06a7a', speed: 0.02, fly: true, stomp: true },
  };
  const LEVELS_PER_WORLD = 8;


  /* ---------- Selbst gezeichnete Figuren (Bruno der Forscher und die Dinos) ---------- */
  const ART = {
    paint(c, S, spec) {
      const [kind, arg] = spec.split(':');
      c.save(); c.scale(S, S); c.lineCap = 'round'; c.lineJoin = 'round';
      if (kind === 'explorer') this.explorer(c, arg); else this.dino(c, kind, Number(arg) || 0);
      c.restore();
    },
    ell(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); },
    tri(c, pts, col) { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let k = 2; k < pts.length; k += 2) c.lineTo(pts[k], pts[k + 1]); c.closePath(); c.fill(); },
    line(c, x1, y1, x2, y2, w, col) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); },
    eye(c, x, y, r = 0.035) { this.ell(c, x, y, r, r, '#fff'); this.ell(c, x + r * 0.3, y, r * 0.55, r * 0.55, '#222'); },

    /** Bruno: Tropenhelm, Hemd, Rucksack, Lupe – schaut nach rechts. pose: 0–3 Laufen, idle, air */
    explorer(c, pose) {
      const run = pose === 'idle' ? 0 : pose === 'air' ? 1 : Number(pose);
      const a = pose === 'idle' ? 0 : pose === 'air' ? 0.1 : [0.11, 0.04, -0.11, -0.04][run];
      // Beine
      this.line(c, 0.48, 0.68, 0.48 + a, pose === 'air' ? 0.84 : 0.9, 0.09, '#5b4632');
      this.line(c, 0.5, 0.68, 0.5 - a, 0.9, 0.09, '#6b5440');
      this.ell(c, 0.5 + a + 0.03, 0.91, 0.06, 0.03, '#3b2a1d'); this.ell(c, 0.52 - a + 0.03, 0.91, 0.06, 0.03, '#3b2a1d');
      // Rucksack
      c.fillStyle = '#8a5a2b'; c.beginPath(); c.roundRect(0.27, 0.4, 0.15, 0.25, 0.04); c.fill();
      c.fillStyle = '#6e4420'; c.fillRect(0.29, 0.5, 0.11, 0.03);
      // Körper (Hemd mit Taschen und Gürtel)
      c.fillStyle = '#d9b56b'; c.beginPath(); c.roundRect(0.37, 0.4, 0.25, 0.31, 0.07); c.fill();
      c.fillStyle = '#5b4632'; c.fillRect(0.37, 0.62, 0.25, 0.04);
      c.fillStyle = '#c49c4f'; c.fillRect(0.52, 0.47, 0.06, 0.05);
      // Arm mit Lupe
      const ax = pose === 'air' ? 0.7 : 0.62 - a * 0.8, ay = pose === 'air' ? 0.36 : 0.6;
      this.line(c, 0.5, 0.46, ax, ay, 0.075, '#d9b56b');
      this.ell(c, ax, ay, 0.04, 0.04, '#f2c39b');
      this.line(c, ax + 0.02, ay - 0.01, ax + 0.08, ay - 0.06, 0.025, '#6e4420');
      c.strokeStyle = '#555'; c.lineWidth = 0.022; c.beginPath(); c.arc(ax + 0.11, ay - 0.09, 0.045, 0, Math.PI * 2); c.stroke();
      this.ell(c, ax + 0.11, ay - 0.09, 0.035, 0.035, 'rgba(170,220,255,.6)');
      // Kopf
      this.ell(c, 0.52, 0.29, 0.13, 0.13, '#f2c39b');
      this.ell(c, 0.6, 0.27, 0.02, 0.025, '#2a1d14');
      c.strokeStyle = '#a0522d'; c.lineWidth = 0.018; c.beginPath(); c.arc(0.58, 0.33, 0.04, 0.2, 1.6); c.stroke();
      this.ell(c, 0.47, 0.32, 0.025, 0.02, 'rgba(255,120,120,.35)');
      // Tropenhelm
      this.ell(c, 0.5, 0.2, 0.235, 0.04, '#d8c690');
      c.fillStyle = '#efe2b8'; c.beginPath(); c.ellipse(0.5, 0.19, 0.16, 0.13, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#8a5a2b'; c.fillRect(0.34, 0.16, 0.32, 0.03);
      this.ell(c, 0.5, 0.06, 0.03, 0.02, '#d8c690');
    },

    /** Dinos schauen nach rechts. ph: Lauf- oder Flügelphase */
    dino(c, kind, ph) {
      const col = EN[kind].col, dark = 'rgba(0,0,0,.22)', light = 'rgba(255,255,255,.32)';
      if (kind === 'ptero') {
        const f = [-0.2, 0.02, 0.18][ph];
        this.tri(c, [0.42, 0.5, 0.58, 0.5, 0.06, 0.42 + f], col);
        this.tri(c, [0.42, 0.5, 0.6, 0.52, 0.94, 0.42 + f], col);
        this.tri(c, [0.42, 0.5, 0.58, 0.5, 0.06, 0.42 + f], dark);
        this.ell(c, 0.5, 0.53, 0.13, 0.08, col);
        this.ell(c, 0.5, 0.56, 0.08, 0.04, light);
        this.ell(c, 0.66, 0.44, 0.08, 0.06, col);
        this.tri(c, [0.6, 0.41, 0.48, 0.3, 0.64, 0.38], col);            // Kamm
        this.tri(c, [0.72, 0.42, 0.9, 0.46, 0.72, 0.48], '#f6c560');      // Schnabel
        this.eye(c, 0.68, 0.42, 0.028);
        this.line(c, 0.45, 0.6, 0.43, 0.68, 0.025, '#f6c560'); this.line(c, 0.55, 0.6, 0.57, 0.68, 0.025, '#f6c560');
        return;
      }
      const a = ph ? 0.05 : -0.05;
      const raptor = kind === 'raptor';
      const by = raptor ? 0.56 : 0.63;
      // Schwanz
      this.tri(c, [0.34, by - 0.07, 0.34, by + 0.08, 0.02, by - (raptor ? 0.1 : 0.02)], col);
      if (kind === 'stego') { this.tri(c, [0.06, by - 0.04, 0.02, by - 0.14, 0.1, by - 0.05], '#f6c560'); this.tri(c, [0.13, by - 0.03, 0.11, by - 0.14, 0.18, by - 0.04], '#f6c560'); }
      // Beine (hinten dunkler)
      const legTop = by + 0.06, legLen = raptor ? 0.34 : 0.26;
      this.line(c, 0.42 - a, legTop, 0.42 - a * 2, legTop + legLen, 0.09, col); this.line(c, 0.42 - a, legTop, 0.42 - a * 2, legTop + legLen, 0.09, dark);
      // Rückenplatten
      if (kind === 'stego') for (let k = 0; k < 4; k++) { const x = 0.32 + k * 0.1; this.tri(c, [x - 0.05, by - 0.08, x, by - 0.27 + Math.abs(k - 1.5) * 0.04, x + 0.05, by - 0.08], k % 2 ? '#ff9f43' : '#ff6b4a'); }
      // Körper
      this.ell(c, 0.48, by, raptor ? 0.17 : 0.2, raptor ? 0.11 : 0.15, col);
      this.ell(c, 0.5, by + (raptor ? 0.04 : 0.06), raptor ? 0.1 : 0.13, raptor ? 0.04 : 0.06, light);
      if (raptor) for (let k = 0; k < 3; k++) this.line(c, 0.4 + k * 0.07, by - 0.09, 0.43 + k * 0.07, by - 0.03, 0.025, dark);
      if (kind === 'bronto' || kind === 'trike') { this.ell(c, 0.42, by - 0.06, 0.03, 0.025, dark); this.ell(c, 0.53, by - 0.09, 0.025, 0.02, dark); }
      this.line(c, 0.56 + a, legTop, 0.56 + a * 2, legTop + legLen, 0.09, col);
      // Köpfe
      if (kind === 'bronto') {
        this.line(c, 0.6, by - 0.05, 0.78, 0.26, 0.11, col);
        this.ell(c, 0.83, 0.24, 0.1, 0.07, col);
        this.eye(c, 0.85, 0.21); c.strokeStyle = '#333'; c.lineWidth = 0.015; c.beginPath(); c.arc(0.86, 0.25, 0.04, 0.3, 1.3); c.stroke();
      } else if (raptor) {
        this.line(c, 0.6, by - 0.04, 0.7, by - 0.14, 0.08, col);
        this.ell(c, 0.77, by - 0.16, 0.13, 0.075, col);
        this.tri(c, [0.74, by - 0.11, 0.9, by - 0.12, 0.76, by - 0.08], '#fff');   // Zähnchen-Lächeln
        this.eye(c, 0.78, by - 0.19, 0.03);
        this.line(c, 0.6, by + 0.01, 0.68, by + 0.05, 0.035, col);                   // Ärmchen
      } else if (kind === 'trike') {
        this.ell(c, 0.67, by - 0.07, 0.13, 0.14, '#4b7bc4');                         // Nackenschild
        this.ell(c, 0.76, by + 0.0, 0.13, 0.1, col);
        this.tri(c, [0.74, by - 0.08, 0.98, by - 0.16, 0.78, by - 0.03], '#fff6e0');   // Hörner
        this.tri(c, [0.84, by - 0.01, 0.98, by - 0.03, 0.86, by + 0.03], '#fff6e0');
        this.tri(c, [0.86, by + 0.02, 0.96, by + 0.06, 0.86, by + 0.08], '#f6c560');   // Schnabel
        this.eye(c, 0.78, by - 0.03, 0.03);
      } else {                                                                       // Stegosaurus
        this.ell(c, 0.72, by + 0.06, 0.1, 0.065, col);
        this.eye(c, 0.75, by + 0.04, 0.026);
      }
    },
  };

  /* ---------- Levelbau ---------- */
  function genLevel(li) {
    const r = seeded(li * 977 + 13);
    const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
    const chance = (p) => r() < p;
    const w = Math.floor(li / LEVELS_PER_WORLD), d = li % LEVELS_PER_WORLD;
    const th = THEMES[w];
    const len = 70 + d * 9 + w * 14;
    const gh = [];
    const tiles = [];
    const put = (x, y, c) => { (tiles[x] || (tiles[x] = {}))[y] = c; };
    const ents = [], meat = [], movers = [], blocks = {};
    let x = 0, h = 3, cp = null, eggGiven = false;
    const top = () => H - h;              // oberste Bodenreihe
    const flat = (n) => { for (let k = 0; k < n; k++) gh[x++] = h; };
    const enemyP = [0.22 + d * 0.04, 0.45, 0.5, 0.55][w];
    const enemy = (type, ex, ey) => ents.push({ type, x: ex + 0.1, y: ey, sx: ex + 0.1, sy: ey });

    const feats = {
      flat: () => {
        const n = ri(4, 7), s = x; flat(n);
        if (chance(0.5)) for (let k = 1; k < n - 1; k++) meat.push([s + k, top() - 1]);
        if (s > 10 && chance(enemyP)) enemy(pick2(th.enemies), s + ri(2, n - 2), top() - 0.9);
      },
      gap: () => {
        const n = ri(2, w === 0 && d < 3 ? 2 : 3), s = x;
        for (let k = 0; k < n; k++) gh[x++] = 0;
        meat.push([s + Math.floor(n / 2), top() - 3]);
        flat(2);
      },
      step: () => {
        let dh = pick2([-2, -1, 1, 2, 1]);
        if (h + dh < 2 || h + dh > 7) dh = -dh;
        h += dh; flat(ri(3, 5));
      },
      blocks: () => {
        const s = x; flat(6); const y = top() - 4;
        const pat = pick2(['=?=', '?=?', '=??=']);
        [...pat].forEach((c, k) => {
          const bx = s + 1 + k;
          if (c === '?') { const egg = !eggGiven && w + d > 1 && chance(0.6); if (egg) eggGiven = true; put(bx, y, '?'); blocks[bx + ',' + y] = egg ? 'egg' : 'meat'; }
          else put(bx, y, '=');
        });
        if (chance(0.5)) meat.push([s + 2, y - 1]);
        if (s > 10 && w > 0 && chance(enemyP * 0.7)) enemy(pick2(th.enemies), s + 5, top() - 0.9);
      },
      platform: () => {
        const n = ri(4, 5), s = x;
        for (let k = 0; k < n; k++) gh[x++] = 0;
        const py = top() - 2, px = s + Math.floor((n - 3) / 2);
        for (let k = 0; k < 3; k++) put(px + k, py, '=');
        meat.push([px + 1, py - 1]);
        flat(2);
      },
      spikes: () => {
        const s = x; flat(6);
        const n = w >= 2 ? 2 : 1;
        for (let k = 0; k < n; k++) put(s + 2 + k, top() - 1, '^');
        meat.push([s + 2, top() - 3]);
      },
      stairs: () => {
        for (let k = 0; k < 3 && h < 7; k++) { h++; flat(2); }
        flat(2);
        meat.push([x - 1, top() - 1]);
      },
      bee: () => {
        const s = x; flat(7);
        ents.push({ type: 'ptero', x: s + 3, y: top() - 3, sx: s + 3, sy: top() - 3 });
      },
      pillars: () => {
        const hh = Math.min(7, h + 1);
        for (let k = 0; k < 2; k++) { gh[x++] = 0; gh[x++] = 0; gh[x++] = hh; gh[x++] = hh; meat.push([x - 1, H - hh - 1]); }
        gh[x++] = 0; gh[x++] = 0; flat(2);
      },
      mover: () => {
        const n = ri(6, 7), s = x;
        for (let k = 0; k < n; k++) gh[x++] = 0;
        movers.push({ x: s, x0: s, x1: s + n - 3, y: top(), w: 3, v: 0.03 + w * 0.004 });
        meat.push([s + Math.floor(n / 2), top() - 2]);
        flat(2);
      },
    };
    const W8 = [
      { flat: 4, gap: 2, step: 2, blocks: 2, platform: d >= 2 ? 1 : 0, stairs: 1, spikes: d >= 4 ? 1 : 0 },
      { flat: 3, gap: 2, step: 2, blocks: 2, platform: 2, stairs: 1, spikes: 1, bee: 1, pillars: 1 },
      { flat: 3, gap: 2, step: 1, blocks: 2, platform: 1, spikes: 1, bee: 2, pillars: 1, mover: 2 },
      { flat: 2, gap: 2, step: 2, blocks: 1, platform: 1, spikes: 2, bee: 1, pillars: 2, mover: 1, stairs: 1 },
    ][w];
    function pick2(a) { return a[Math.floor(r() * a.length)]; }
    function choose() {
      const tot = Object.values(W8).reduce((a, b) => a + b, 0); let v = r() * tot;
      for (const [k, n] of Object.entries(W8)) { if ((v -= n) < 0) return k; }
      return 'flat';
    }
    flat(9);
    let lastFeat = '';
    while (x < len) {
      if (!cp && x > len * 0.5) { flat(1); cp = { x: x, y: top() }; flat(4); continue; }
      let f = choose();
      if (f === lastFeat && f !== 'flat') f = 'flat';
      feats[f](); lastFeat = f;
      if (f !== 'flat' && f !== 'step' && chance(0.5)) flat(2);
    }
    flat(4);
    const goal = { x: x + 3, y: top() };
    flat(12);
    const width = x;
    // Kacheln füllen
    const map = Array.from({ length: H }, () => Array(width).fill(' '));
    for (let cx = 0; cx < width; cx++) {
      for (let y = H - (gh[cx] || 0); y < H; y++) map[y][cx] = '#';
      for (const [y, c] of Object.entries(tiles[cx] || {})) if (y >= 0 && y < H && map[y][cx] === ' ') map[y][cx] = c;
    }
    // Knochen nicht in Blöcken
    const m2 = meat.filter(([mx, my]) => my >= 0 && my < H && map[my][mx] === ' ');
    return { li, w, d, th, map, width, ents, meat: m2, movers, blocks, cp, goal };
  }

  /* ---------- Spiel ---------- */
  function play(stage, li, api) {
    const LV = genLevel(li);
    const { map, width, th } = LV;
    const meatTotal = LV.meat.length + Object.values(LV.blocks).filter((b) => b === 'meat').length;

    stage.innerHTML = `<div class="bruno-wrap">
      <div class="bruno-hud"><span class="b-lives"></span><span class="b-meat"></span><span class="b-cp"></span></div>
      <div class="arcade-main"><canvas></canvas>
        <div class="arcade-over" hidden><div><h2>GAME OVER</h2><p></p><button class="btn big primary" data-b="again">↻ Nochmal</button></div></div></div>
      <div class="bruno-pad"><div><button data-p="left" aria-label="Links">◀</button><button data-p="right" aria-label="Rechts">▶</button></div>
        <div><button data-p="jump" aria-label="Springen">⤒</button></div></div></div>`;
    const cv = stage.querySelector('canvas'); const g = cv.getContext('2d');
    const over = stage.querySelector('.arcade-over');
    const hudL = stage.querySelector('.b-lives'), hudM = stage.querySelector('.b-meat'), hudC = stage.querySelector('.b-cp');

    // Zustand
    let lives = 3, got = 0, sinceLife = 0, deaths = 0, frame = 0;
    let state = 'play';               // play | dying | over | goal
    let stateT = 0, cpOn = false, shield = false, inv = 0;
    const meat = LV.meat.map(([x, y]) => ({ x, y, taken: false }));
    const items = [];                 // Schutzhelme aus ?-Blöcken
    const pops = [];                  // kleine Anzeigen (+1)
    let ents = [];
    const movers = LV.movers.map((m) => ({ ...m }));
    const P = { x: 2, y: 0, w: 0.78, h: 0.9, vx: 0, vy: 0, ground: false, face: 1, coy: 0, buf: 0, on: null };
    const input = { left: false, right: false, jump: false, jumpEdge: false };
    let cam = 0, T = 32, dead = false, raf = 0, last = 0, acc = 0;

    const tile = (x, y) => (x < 0 || x >= width ? '#' : y < 0 || y >= H ? ' ' : map[y][x]);
    const solid = (x, y) => SOLID.has(tile(x, y));
    const groundY = (x) => { for (let y = 0; y < H; y++) if (solid(x, y)) return y; return H; };

    function resetEnts() {
      ents = LV.ents.map((e) => ({ ...e, x: e.sx, y: e.sy, w: 0.8, h: 0.8, vx: 0, vy: 0, dir: -1, alive: true, squash: 0, t: Math.random() * 6 }));
      movers.forEach((m, k) => { m.x = LV.movers[k].x; });
    }
    function spawnAt() {
      const sx = cpOn ? LV.cp.x : 2;
      P.x = sx + 0.1; P.y = groundY(sx) - P.h; P.vx = P.vy = 0; P.face = 1; P.on = null; inv = 60;
      resetEnts(); state = 'play';
    }
    function hud() {
      hudL.textContent = '❤️'.repeat(Math.max(0, lives)) || '💔';
      hudM.textContent = `🦴 ${got} / ${meatTotal}`;
      hudC.textContent = cpOn ? '🚩 Checkpoint' : '';
    }

    /* ---------- Kollision ---------- */
    function moveX(o) {
      o.x += o.vx;
      const t0 = Math.floor(o.y + 0.02), t1 = Math.floor(o.y + o.h - 0.02);
      if (o.vx > 0) { const tx = Math.floor(o.x + o.w); for (let ty = t0; ty <= t1; ty++) if (solid(tx, ty)) { o.x = tx - o.w - 0.001; o.vx = 0; return true; } }
      else if (o.vx < 0) { const tx = Math.floor(o.x); for (let ty = t0; ty <= t1; ty++) if (solid(tx, ty)) { o.x = tx + 1.001; o.vx = 0; return true; } }
      return false;
    }
    function moveY(o, isPlayer) {
      const prevBottom = o.y + o.h;
      o.y += o.vy; o.ground = false;
      const l0 = Math.floor(o.x + 0.04), l1 = Math.floor(o.x + o.w - 0.04);
      if (o.vy > 0) {
        const ty = Math.floor(o.y + o.h);
        for (let tx = l0; tx <= l1; tx++) if (solid(tx, ty)) { o.y = ty - o.h; o.vy = 0; o.ground = true; break; }
        if (isPlayer && !o.ground) {
          for (const m of movers) {
            if (prevBottom <= m.y + 0.05 && o.y + o.h >= m.y && o.x + o.w > m.x + 0.05 && o.x < m.x + m.w - 0.05) { o.y = m.y - o.h; o.vy = 0; o.ground = true; o.on = m; break; }
          }
        }
      } else if (o.vy < 0) {
        const ty = Math.floor(o.y);
        let hit = null;
        for (let tx = l0; tx <= l1; tx++) if (solid(tx, ty)) { if (!hit || Math.abs(tx + 0.5 - (o.x + o.w / 2)) < Math.abs(hit + 0.5 - (o.x + o.w / 2))) hit = tx; }
        if (hit != null) { o.y = ty + 1; o.vy = 0; if (isPlayer) bump(hit, ty); }
      }
    }
    function bump(tx, ty) {
      if (tile(tx, ty) !== '?') { sfx('bump'); return; }
      map[ty][tx] = 'B';
      const kind = LV.blocks[tx + ',' + ty];
      if (kind === 'egg') { items.push({ x: tx + 0.1, y: ty - 0.9, t: 0 }); sfx('up'); }
      else { addMeat(); pops.push({ x: tx + 0.5, y: ty - 0.3, t: 0, e: '🦴' }); }
      // Gegner auf dem Block werden umgeworfen
      ents.forEach((e) => { if (e.alive && Math.abs(e.x + e.w / 2 - (tx + 0.5)) < 0.9 && Math.abs(e.y + e.h - ty) < 0.2) kill(e); });
    }
    function addMeat() {
      got++; sinceLife++; sfx('coin');
      if (sinceLife >= PER_LIFE) { sinceLife = 0; lives++; sfx('up'); pops.push({ x: P.x + 0.4, y: P.y - 0.4, t: 0, e: '1UP' }); api.say('Extraleben!'); }
      hud();
    }
    const overlap = (a, b, pad = 0) => a.x + a.w - pad > b.x && a.x + pad < b.x + b.w && a.y + a.h - pad > b.y && a.y + pad < b.y + b.h;
    function kill(e) { e.alive = false; e.squash = 40; sfx('stomp'); }

    function hurt() {
      if (inv > 0 || state !== 'play') return;
      if (shield) { shield = false; inv = 100; sfx('hurt'); api.say('Puh, der Helm hat dich geschützt!'); return; }
      die();
    }
    function die() {
      if (state !== 'play') return;
      state = 'dying'; stateT = 0; P.vy = -0.38; P.vx = 0; deaths++; lives--; shield = false; sfx('hurt'); hud();
    }

    /* ---------- Ein Schritt (1/60 s) ---------- */
    function step() {
      frame++;
      movers.forEach((m) => { m.x += m.v; if (m.x < m.x0 || m.x > m.x1) { m.v = -m.v; m.x = Math.max(m.x0, Math.min(m.x1, m.x)); } });
      pops.forEach((p) => p.t++); while (pops.length && pops[0].t > 50) pops.shift();
      if (state === 'dying') {
        stateT++; P.vy = Math.min(FALL, P.vy + G); P.y += P.vy;
        if (stateT > 80) {
          if (lives <= 0) return gameOver();
          spawnAt();
        }
        return;
      }
      if (state === 'goal') { stateT++; P.vx = 0; P.vy = Math.min(FALL, P.vy + G); moveY(P, true); return; }
      if (state !== 'play') return;
      if (inv > 0) inv--;

      // Bewegung
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (dir) { P.vx += dir * (P.ground ? 0.012 : 0.008); P.vx = Math.max(-MAXV, Math.min(MAXV, P.vx)); P.face = dir; }
      else P.vx *= P.ground ? 0.78 : 0.94;
      if (Math.abs(P.vx) < 0.002) P.vx = 0;
      if (input.jumpEdge) { P.buf = 7; input.jumpEdge = false; }
      if (P.ground) P.coy = 6; else if (P.coy > 0) P.coy--;
      if (P.buf > 0) { P.buf--; if (P.coy > 0) { P.vy = -JUMP; P.coy = 0; P.buf = 0; P.on = null; sfx('jump'); } }
      P.vy += G * (!input.jump && P.vy < 0 ? 2.2 : 1);
      P.vy = Math.min(FALL, P.vy);
      if (P.on) {
        const m = P.on;
        if (P.x + P.w > m.x && P.x < m.x + m.w && Math.abs(P.y + P.h - m.y) < 0.08) P.x += m.v; else P.on = null;
      }
      moveX(P);
      if (P.x < 0) { P.x = 0; P.vx = 0; }
      moveY(P, true);
      if (P.ground && P.on && P.vy === 0) { /* steht auf Floß */ } else if (!P.ground) P.on = null;
      if (P.y > H + 1) { die(); return; }

      // Stacheln
      const sy = Math.floor(P.y + P.h - 0.05);
      for (let tx = Math.floor(P.x); tx <= Math.floor(P.x + P.w); tx++) {
        if (tile(tx, sy) === '^' && P.y + P.h > sy + 0.45 && P.x + P.w > tx + 0.15 && P.x < tx + 0.85) { hurt(); break; }
      }
      // Knochen & Helme
      for (const m of meat) if (!m.taken && overlap(P, { x: m.x + 0.2, y: m.y + 0.2, w: 0.6, h: 0.6 })) { m.taken = true; addMeat(); }
      for (const it of items) {
        it.t++;
        if (!it.taken && overlap(P, { x: it.x, y: it.y, w: 0.8, h: 0.8 })) { it.taken = true; shield = true; sfx('up'); api.say('Ein Schutzhelm! Jetzt hält Bruno einen Zusammenstoß aus.'); }
      }
      // Checkpoint
      if (LV.cp && !cpOn && P.x > LV.cp.x - 0.2) { cpOn = true; sfx('good'); api.say('Checkpoint!'); hud(); }
      // Ziel
      if (P.x + P.w > LV.goal.x + 0.4) {
        state = 'goal'; stateT = 0; sfx('win');
        const share = meatTotal ? got / meatTotal : 1;
        const stars = 1 + (share >= 0.8 ? 1 : 0) + (deaths === 0 ? 1 : 0);
        api.say(stars === 3 ? 'Geschafft! Alles gesammelt und kein Leben verloren!' : 'Bruno ist am Forscherzelt!');
        setTimeout(() => { if (!dead) api.win(stars); }, 1300);
        return;
      }
      // Gegner
      for (const e of ents) {
        if (!e.alive) { if (e.squash > 0) e.squash--; continue; }
        if (Math.abs(e.x - P.x) > 22) continue;  // nur in der Nähe aktiv
        const def = EN[e.type];
        if (def.fly) {
          e.t += 0.05; e.x = e.sx + Math.sin(e.t * 0.6) * 1.5; e.y = e.sy + Math.sin(e.t * 1.7) * 1.1;
        } else {
          e.vx = e.dir * def.speed;
          if (moveX(e)) e.dir = -e.dir;
          e.vy = Math.min(FALL, e.vy + G); moveY(e, false);
          if (def.ledge && e.ground) {
            const ax = e.dir > 0 ? e.x + e.w + 0.05 : e.x - 0.05;
            if (!solid(Math.floor(ax), Math.floor(e.y + e.h + 0.1))) e.dir = -e.dir;
          }
          if (e.y > H + 2) { e.alive = false; continue; }
        }
        if (overlap(P, e, 0.08)) {
          const fromAbove = P.vy > 0 && P.y + P.h - P.vy <= e.y + 0.35;
          if (fromAbove && def.stomp) { kill(e); P.vy = input.jump ? -JUMP * 0.95 : -0.3; }
          else hurt();
        }
      }
      // Kamera
      const viewW = cv.width / T;
      const target = Math.max(0, Math.min(width - viewW, P.x - viewW * 0.38));
      cam += (target - cam) * 0.12;
    }

    function gameOver() {
      state = 'over'; sfx('over');
      over.querySelector('p').textContent = `Bruno hat keine Leben mehr. Du hattest ${got} von ${meatTotal} Knochen.`;
      over.hidden = false;
      api.say('Game Over! Bruno hat keine Leben mehr. Probier es nochmal!');
      setTimeout(() => over.querySelector('button').focus(), 30);
    }

    /* ---------- Zeichnen ---------- */
    const sprites = new Map();
    function sprite(e, px, flip) {
      const key = e + px + (flip ? 'f' : '');
      let c = sprites.get(key);
      if (!c) {
        c = document.createElement('canvas'); c.width = c.height = Math.ceil(px * 1.25);
        const x = c.getContext('2d');
        if (flip) { x.translate(c.width, 0); x.scale(-1, 1); }
        if (e.startsWith('@')) ART.paint(x, c.width, e.slice(1));
        else {
          x.font = `${px}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
          x.textAlign = 'center'; x.textBaseline = 'middle';
          x.fillText(e, c.width / 2, c.height / 2 + px * 0.06);
        }
        sprites.set(key, c);
      }
      return c;
    }
    function drawSprite(e, tx, ty, size = 1, flip = false, sy = 1) {
      const px = Math.round(T * size); const c = sprite(e, px, flip);
      const cx = (tx - cam) * T, cy = ty * T;
      if (sy !== 1) { g.save(); g.translate(cx, cy + c.height / 2); g.scale(1, sy); g.drawImage(c, -c.width / 2, -c.height / 2 - c.height * (1 - sy) * 0); g.restore(); return; }
      g.drawImage(c, cx - c.width / 2, cy - c.height / 2);
    }
    function draw() {
      const cw = cv.width, ch = cv.height;
      const sky = g.createLinearGradient(0, 0, 0, ch); sky.addColorStop(0, th.sky[0]); sky.addColorStop(1, th.sky[1]);
      g.fillStyle = sky; g.fillRect(0, 0, cw, ch);
      // Hügel & Wolken (Parallaxe)
      g.fillStyle = th.hill;
      for (let k = -1; k < cw / (T * 9) + 2; k++) {
        const base = Math.floor(cam * 0.35 / 9) + k; const hx = (base * 9 - cam * 0.35) * T;
        const hr = (3 + ((base * 7) % 3)) * T;
        g.beginPath(); g.arc(hx + 4 * T, ch - 2 * T, hr, Math.PI, 0); g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,.85)';
      for (let k = -1; k < cw / (T * 14) + 2; k++) {
        const base = Math.floor(cam * 0.15 / 14) + k; const cx = (base * 14 - cam * 0.15) * T + T * 3; const cy = T * (1.5 + (base * 5 % 3) * 0.8);
        g.beginPath(); g.arc(cx, cy, T * 0.8, 0, 7); g.arc(cx + T * 0.9, cy - T * 0.3, T, 0, 7); g.arc(cx + T * 1.9, cy, T * 0.75, 0, 7); g.fill();
      }
      const x0 = Math.max(0, Math.floor(cam) - 1), x1 = Math.min(width - 1, Math.ceil(cam + cw / T) + 1);
      // Wasser / Lava in Löchern
      g.fillStyle = th.liquid;
      const wave = Math.sin(frame / 20) * T * 0.08;
      for (let x = x0; x <= x1; x++) if (!solid(x, H - 1)) g.fillRect((x - cam) * T - 0.5, ch - T * 0.8 + wave, T + 1, T * 0.8);
      // Kacheln
      for (let x = x0; x <= x1; x++) for (let y = 0; y < H; y++) {
        const c = map[y][x]; if (c === ' ') continue;
        const px = (x - cam) * T, py = y * T;
        if (c === '#') {
          g.fillStyle = th.dirt; g.fillRect(px - 0.5, py, T + 1, T + 0.5);
          if (!solid(x, y - 1)) { g.fillStyle = th.top; g.fillRect(px - 0.5, py, T + 1, T * 0.32); g.beginPath(); for (let k = 0; k < 3; k++) g.arc(px + T * (k + 0.5) / 3, py + T * 0.32, T * 0.12, 0, Math.PI); g.fill(); }
          else if ((x * 7 + y * 3) % 5 === 0) { g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.arc(px + T * 0.5, py + T * 0.5, T * 0.12, 0, 7); g.fill(); }
        } else if (c === '=') {
          g.fillStyle = '#c0703c'; g.fillRect(px + 1, py + 1, T - 2, T - 2);
          g.strokeStyle = '#8a4a22'; g.lineWidth = 2; g.strokeRect(px + 2, py + 2, T - 4, T - 4);
          g.beginPath(); g.moveTo(px + 2, py + T / 2); g.lineTo(px + T - 2, py + T / 2); g.moveTo(px + T / 2, py + 2); g.lineTo(px + T / 2, py + T / 2); g.stroke();
        } else if (c === '?' || c === 'B') {
          g.fillStyle = c === '?' ? '#ffc93c' : '#a7865c'; g.beginPath(); g.roundRect(px + 1, py + 1, T - 2, T - 2, T * 0.18); g.fill();
          g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.stroke();
          if (c === '?') { g.fillStyle = '#fff'; g.font = `900 ${Math.round(T * 0.7)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', px + T / 2, py + T / 2 + Math.sin(frame / 10) * 1.5); }
        } else if (c === '^') {
          g.fillStyle = '#d8d8e0'; g.strokeStyle = '#7a7a88'; g.lineWidth = 1.5;
          for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(px + k * T / 3, py + T); g.lineTo(px + (k + 0.5) * T / 3, py + T * 0.35); g.lineTo(px + (k + 1) * T / 3, py + T); g.closePath(); g.fill(); g.stroke(); }
        }
      }
      // Flöße
      movers.forEach((m) => {
        const px = (m.x - cam) * T, py = m.y * T;
        g.fillStyle = '#9c6b3f'; g.beginPath(); g.roundRect(px, py, m.w * T, T * 0.45, T * 0.12); g.fill();
        g.strokeStyle = '#6b4424'; g.lineWidth = 2; for (let k = 1; k < m.w; k++) { g.beginPath(); g.moveTo(px + k * T, py + 2); g.lineTo(px + k * T, py + T * 0.43); g.stroke(); }
      });
      // Checkpoint & Ziel
      if (LV.cp) drawSprite(cpOn ? '🚩' : '🏳️', LV.cp.x + 0.5, LV.cp.y - 0.55, 1);
      drawSprite('⛺', LV.goal.x + 0.5, LV.goal.y - 0.6, 1.5);
      drawSprite('🏁', LV.goal.x + 1.7, LV.goal.y - 1.6, 1.1);
      // Knochen
      for (const m of meat) if (!m.taken) drawSprite('🦴', m.x + 0.5, m.y + 0.5 + Math.sin((frame + m.x * 9) / 14) * 0.06, 0.8);
      for (const it of items) if (!it.taken) drawSprite('⛑️', it.x + 0.4, it.y + 0.4 + Math.sin(it.t / 10) * 0.06, 0.85);
      // Gegner
      for (const e of ents) {
        if (!e.alive && e.squash <= 0) continue;
        if (Math.abs(e.x - cam) > cw / T + 3 && e.x < cam - 3) continue;
        const def = EN[e.type];
        const ph = def.fly ? Math.floor(frame / 7) % 3 : e.alive && e.ground !== false ? Math.floor(frame / 9) % 2 : 0;
        drawSprite(`@${e.type}:${ph}`, e.x + e.w / 2, e.y + e.h / 2 - 0.08 + (e.alive ? 0 : 0.3), 1.05, def.fly ? false : e.dir < 0, e.alive ? 1 : 0.35);
      }
      // Bruno
      if (!(inv > 0 && state === 'play' && Math.floor(frame / 4) % 2)) {
        const run = P.ground && Math.abs(P.vx) > 0.02 ? Math.abs(Math.sin(frame / 4)) * 0.08 : 0;
        if (shield) { g.fillStyle = 'rgba(255,240,160,.45)'; g.beginPath(); g.arc((P.x + P.w / 2 - cam) * T, (P.y + P.h / 2) * T, T * 0.85, 0, 7); g.fill(); }
        const pose = !P.ground ? 'air' : Math.abs(P.vx) > 0.02 ? Math.floor(frame / 6) % 4 : 'idle';
        drawSprite(`@explorer:${pose}`, P.x + P.w / 2, P.y + P.h / 2 - 0.12 - run * 0.5, 1.2, P.face < 0);
      }
      // Anzeigen
      g.textAlign = 'center'; g.font = `900 ${Math.round(T * 0.55)}px sans-serif`;
      for (const p of pops) {
        g.globalAlpha = 1 - p.t / 50;
        if (p.e === '1UP') { g.fillStyle = '#2ec4b6'; g.fillText('1UP', (p.x - cam) * T, (p.y - p.t / 40) * T); }
        else drawSprite(p.e, p.x, p.y - p.t / 35, 0.7);
        g.globalAlpha = 1;
      }
    }

    function fit() {
      const main = stage.querySelector('.arcade-main');
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.style.width = main.clientWidth + 'px'; cv.style.height = main.clientHeight + 'px';
      cv.width = Math.max(100, Math.floor(main.clientWidth * dpr)); cv.height = Math.max(100, Math.floor(main.clientHeight * dpr));
      T = cv.height / H; sprites.clear();
    }
    function loop(now) {
      if (dead) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now;
      if (!document.hidden && $('#game-win').hidden) { acc += dt; while (acc >= STEP) { step(); acc -= STEP; } }
      draw();
    }

    /* ---------- Steuerung ---------- */
    const KEYS = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'jump', w: 'jump', ' ': 'jump', Enter: 'jump' };
    const setIn = (a, on) => {
      if (a === 'jump') { if (on && !input.jump) input.jumpEdge = true; input.jump = on; } else input[a] = on;
    };
    const onKey = (e) => {
      if (state === 'over' || screen !== 'game' || !$('#game-win').hidden) return;
      const a = KEYS[e.key]; if (!a) return;
      e.preventDefault(); e.stopPropagation();
      setIn(a, e.type === 'keydown');
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    const pad = stage.querySelector('.bruno-pad');
    pad.querySelectorAll('[data-p]').forEach((b) => {
      const a = b.dataset.p;
      const on = (e) => { e.preventDefault(); b.setPointerCapture && b.setPointerCapture(e.pointerId); b.classList.add('down'); setIn(a, true); };
      const off = () => { b.classList.remove('down'); setIn(a, false); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    over.querySelector('[data-b="again"]').addEventListener('click', () => api.restart());

    const ro = new ResizeObserver(fit); ro.observe(stage);
    fit(); spawnAt(); hud();
    raf = requestAnimationFrame(loop);
    const intro = `${th.name}, Level ${LV.d + 1}. Lauf mit Bruno zum Forscherzelt! Sammle die Dino-Knochen und spring auf die Dinos.` + (th.enemies.includes('stego') ? ' Aber Vorsicht: Auf den lila Stachel-Dino darfst du nicht springen!' : '');
    const how = li === 0 ? ' Mit den Pfeilen links und rechts läuft Bruno. Mit dem großen Knopf rechts springt er. Die Fragezeichen-Kisten kannst du von unten anstoßen, da steckt manchmal ein Schutzhelm drin. Die Fahne ist ein Checkpoint: Wenn du hinfällst, geht es dort weiter.' : '';
    api.say(intro + how);
    api.setHint('⭐ Zelt erreicht · ⭐ fast alle 🦴 · ⭐ kein Leben verloren');

    return {
      destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onKey, true); },
      repeat() { api.say(intro); },
      _state: () => ({ P, lives, got, meatTotal, state, cam, width }),
      _die: () => die(),
    };
  }

  GameKit.register({
    id: 'bruno', title: 'Bruno der Forscher', emoji: '🧭', color: '#2ec4b6', learning: false,
    short: 'Durchs Dino-Land springen – mit 3 Leben wie früher',
    about: 'Bruno erforscht das Dino-Land. Lauf und spring durch vier Welten, du hast drei Leben. Sammle Dino-Knochen für Extraleben!',
    worlds: THEMES.map((t, k) => ({ name: t.name, emoji: t.emoji, levels: LEVELS_PER_WORLD,
      desc: ['Erste Sprünge über Löcher und gemütliche Mini-Brontos.', 'Flinke Raptoren und Flugsaurier im Farnwald.', 'Wackelige Flöße übers Meer und Drei-Horn-Dinos.', 'Lava, Stacheln und der Stachel-Dino – nur für Profis!'][k] })),
    play,
    _gen: genLevel, _art: ART,
  });
})();
