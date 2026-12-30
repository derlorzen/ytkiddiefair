/* Im Dino-Land (früher „Bruno der Forscher“, trägt jetzt den Namen des Kindes) – ein Jump-'n'-Run im Stil der 90er: 3 Leben, Extraleben, Checkpoint, GAME OVER.
 * Die Level entstehen aus festen Bausteinen mit festem Zufallsstartwert (jedes Level sieht immer gleich aus)
 * und sind so gebaut, dass jeder Sprung mit Brunos Sprungkraft machbar ist (rechnet tests/15_bruno_wege.test.mjs nach).
 * Grafik: Kenney-Figuren und -Kacheln, Dinos aus dem „2D Dinosaur Set“ (alle CC0, siehe assets/CREDITS.md),
 * gezeichnet mit PixiJS (WebGL, ersatzweise Canvas). PixiJS und die Bilder werden erst beim Spielstart geladen. */
'use strict';

(() => {
  const H = 14;                       // Kacheln in der Höhe
  const STEP = 1 / 60;
  const G = 0.022, JUMP = 0.46, MAXV = 0.105, FALL = 0.38;
  const CUT = 1.6;                    // losgelassener Sprungknopf: so viel stärker zieht es Bruno nach unten
  const SOLID = new Set(['#', '=', '?', 'B']);
  const PER_LIFE = 25;                // so viele Knochen geben ein Extraleben
  const ASSETS = 'assets/games/bruno/';
  const VIEW_ROWS = 9.5;              // so viele Reihen sind zu sehen (größere Figuren als das ganze Level)

  const THEMES = [
    { name: 'Dino-Wiese', emoji: '🌼', ground: 'grass', bg: 0, sky: 0xd5f1fb, liquid: 'water', enemies: ['bronto'],
      deco: ['e_tree', 'e_treeSmall_green1', 'e_bush1', 'i_bush', 'i_mushroomRed', 'i_plantPurple', 'e_tree'] },
    { name: 'Farnwald', emoji: '🌳', ground: 'grass', bg: 1, sky: 0xd5f1fb, liquid: 'water', enemies: ['bronto', 'raptor'],
      deco: ['e_treePine', 'e_treePine', 'e_tree', 'e_bush2', 'i_bush', 'i_mushroomBrown'] },
    { name: 'Muschelstrand', emoji: '🏝️', ground: 'sand', bg: 2, sky: 0xd8f6fb, liquid: 'water', enemies: ['trike', 'bronto'],
      deco: ['e_treePalm', 'e_treePalm', 'i_rock', 'e_bush1', 'i_plantPurple'] },
    { name: 'Feuerberg', emoji: '🌋', ground: 'stone', bg: 3, sky: 0xd9eefa, liquid: 'lava', enemies: ['stego', 'trike', 'raptor'],
      deco: ['e_treeLongOrange', 'e_treeOrange', 'e_bushOrange1', 'i_rock'] },
  ];
  // h: Höhe der Figur in Kacheln (die Trefferfläche bleibt 0,8 × 0,8 – das Spiel verzeiht also etwas)
  const EN = {
    bronto: { name: 'Mini-Bronto', tex: 'd_bronto', h: 1.35, speed: 0.018, ledge: true, stomp: true },
    raptor: { name: 'Flitz-Raptor', tex: 'd_raptor', h: 1.2, speed: 0.04, ledge: false, stomp: true },
    trike: { name: 'Drei-Horn', tex: 'd_trike', h: 1.0, speed: 0.03, ledge: false, stomp: true },
    stego: { name: 'Stachel-Dino', tex: 'd_stego', h: 1.15, speed: 0.022, ledge: true, stomp: false, tint: 0xc9a2ff },
    ptero: { name: 'Flugsaurier', tex: 'd_ptero', w: 2.0, speed: 0.02, fly: true, stomp: true },
  };
  const LEVELS_PER_WORLD = 8;

  /* ---------- PixiJS und Bilder nachladen (einmal pro Sitzung) ---------- */
  let assetsP = null;
  function loadAssets() {
    if (assetsP) return assetsP;
    assetsP = new Promise((res, rej) => {
      if (window.PIXI) return res();
      const s = document.createElement('script');
      s.src = 'vendor/pixi-legacy.min.js'; s.onload = () => res(); s.onerror = () => rej(new Error('pixi'));
      document.head.appendChild(s);
    }).then(async () => {
      const sheet = await PIXI.Assets.load(ASSETS + 'atlas.json');
      // Bodenkacheln und Wasser einen Hauch kleiner ausschneiden, sonst scheinen an den Rändern Nachbarbilder durch
      for (const [n, t] of Object.entries(sheet.textures)) if (/^(t_|i_(water|lava))/.test(n) && !t.trim && !t.rotate) { const f = t.frame; t.frame = new PIXI.Rectangle(f.x + 0.75, f.y + 0.75, f.width - 1.5, f.height - 1.5); }
      const bgs = await Promise.all([0, 1, 2, 3].map((i) => PIXI.Assets.load(`${ASSETS}bg${i}.jpg`)));
      return { tx: sheet.textures, bgs };
    });
    assetsP.catch(() => { assetsP = null; });
    return assetsP;
  }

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
        <div class="bruno-load"><div><span class="bl-spin">🧭</span><p>Der Rucksack wird gepackt …</p></div></div>
        <div class="arcade-over" hidden><div><h2>GAME OVER</h2><p></p><button class="btn big primary" data-b="again">↻ Nochmal</button></div></div></div>
      <div class="bruno-pad"><div><button data-p="left" aria-label="Links">${PADI.left}</button><button data-p="right" aria-label="Rechts">${PADI.right}</button></div>
        <div><button data-p="jump" aria-label="Springen">${PADI.jump}</button></div></div></div>`;
    const cv = stage.querySelector('canvas');
    const over = stage.querySelector('.arcade-over'), loadEl = stage.querySelector('.bruno-load');
    const hudL = stage.querySelector('.b-lives'), hudM = stage.querySelector('.b-meat'), hudC = stage.querySelector('.b-cp');

    // Zustand
    let lives = 3, got = 0, sinceLife = 0, deaths = 0, frame = 0;
    let state = 'play';               // play | dying | over | goal
    let stateT = 0, cpOn = false, shield = false, inv = 0;
    const meat = LV.meat.map(([x, y]) => ({ x, y, taken: false }));
    const items = [];                 // Schutzhelme aus ?-Blöcken
    let ents = [];
    const movers = LV.movers.map((m) => ({ ...m }));
    const P = { x: 2, y: 0, w: 0.78, h: 0.9, vx: 0, vy: 0, ground: false, face: 1, coy: 0, buf: 0, on: null, dist: 0 };
    const input = { left: false, right: false, jump: false, jumpEdge: false };
    // Knochen klingen nacheinander wie eine kleine Melodie (G-Dur-Pentatonik) statt immer gleich
    const TUNE = [1, 1.122, 1.26, 1.498, 1.682, 1.498, 1.26, 1.122];
    let tuneI = 0, tuneAt = 0;
    const boneSound = () => {
      const now = performance.now();
      tuneI = now - tuneAt < 1500 ? (tuneI + 1) % TUNE.length : 0; tuneAt = now;
      sfx('coin', { rate: TUNE[tuneI] });
    };
    let cam = 0, camY = H - VIEW_ROWS, viewH = VIEW_ROWS, T = 32, viewW = 20, dead = false, raf = 0, last = 0, acc = 0;
    let R = null;                     // Zeichen-Teil (sobald PixiJS geladen ist)
    const fx = new Proxy({}, { get: (_, k) => (R && R.fx[k]) || (() => {}) });   // Effekte, bis dahin wirkungslos

    const tile = (x, y) => (x < 0 || x >= width ? '#' : y < 0 || y >= H ? ' ' : map[y][x]);
    const solid = (x, y) => SOLID.has(tile(x, y));
    const groundY = (x) => { for (let y = 0; y < H; y++) if (solid(x, y)) return y; return H; };

    function resetEnts() {
      ents = LV.ents.map((e, k) => ({ ...e, k, x: e.sx, y: e.sy, w: 0.8, h: 0.8, vx: 0, vy: 0, dir: -1, alive: true, squash: 0, t: Math.random() * 6 }));
      movers.forEach((m, k) => { m.x = LV.movers[k].x; });
    }
    function spawnAt() {
      const sx = cpOn ? LV.cp.x : 2;
      P.x = sx + 0.1; P.y = groundY(sx) - P.h; P.vx = P.vy = 0; P.face = 1; P.on = null; inv = 60;
      resetEnts(); state = 'play';
      cam = Math.max(0, Math.min(width - viewW, P.x - viewW * 0.38)); camY = camTargetY();
      fx.respawn();
    }
    function camTargetY() { return Math.max(0, Math.min(H - viewH, P.y + P.h - viewH * 0.62)); }
    function hud() {
      const heart = `<img src="${ASSETS}heart.png" alt="">`;
      hudL.innerHTML = lives > 0 ? (lives <= 5 ? heart.repeat(lives) : `${heart}×${lives}`) : `<img src="${ASSETS}heart_empty.png" alt="">`;
      hudL.setAttribute('aria-label', lives + ' Leben');
      hudM.innerHTML = `<img src="${ASSETS}bone.png" alt="Knochen"> ${got} / ${meatTotal}` + (shield ? ` <img src="${ASSETS}helmet.png" alt="Helm">` : '');
      hudC.innerHTML = cpOn ? `<img src="${ASSETS}flag.png" alt="Checkpoint">` : '';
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
      fx.bumpBlock(tx, ty);
      if (tile(tx, ty) !== '?') { sfx('bump'); return; }
      map[ty][tx] = 'B';
      fx.usedBlock(tx, ty);
      const kind = LV.blocks[tx + ',' + ty];
      if (kind === 'egg') { items.push({ x: tx + 0.1, y: ty - 0.9, t: 0 }); sfx('up'); fx.newItem(items[items.length - 1]); }
      else { addMeat(tx + 0.5, ty - 0.3); fx.bonePop(tx + 0.5, ty - 0.2); }
      // Gegner auf dem Block werden umgeworfen
      ents.forEach((e) => { if (e.alive && Math.abs(e.x + e.w / 2 - (tx + 0.5)) < 0.9 && Math.abs(e.y + e.h - ty) < 0.2) kill(e); });
    }
    function addMeat(x, y) {
      got++; sinceLife++; boneSound();
      fx.sparkle(x, y);
      if (sinceLife >= PER_LIFE) { sinceLife = 0; lives++; sfx('up'); fx.text('1UP', P.x + 0.4, P.y - 0.4); api.say('Extraleben!'); }
      hud();
    }
    const overlap = (a, b, pad = 0) => a.x + a.w - pad > b.x && a.x + pad < b.x + b.w && a.y + a.h - pad > b.y && a.y + pad < b.y + b.h;
    function kill(e) { e.alive = false; e.squash = 40; sfx('stomp'); fx.stars(e.x + e.w / 2, e.y + 0.2, 7); }

    function hurt() {
      if (inv > 0 || state !== 'play') return;
      if (shield) { shield = false; inv = 100; sfx('hurt'); fx.shake(10); fx.helmetLost(); hud(); api.say('Puh, der Helm hat dich geschützt!'); return; }
      die();
    }
    function die() {
      if (state !== 'play') return;
      state = 'dying'; stateT = 0; P.vy = -0.38; P.vx = 0; deaths++; lives--; shield = false; sfx('hurt'); fx.shake(16); hud();
    }

    /* ---------- Ein Schritt (1/60 s) ---------- */
    function step() {
      frame++;
      movers.forEach((m) => { m.x += m.v; if (m.x < m.x0 || m.x > m.x1) { m.v = -m.v; m.x = Math.max(m.x0, Math.min(m.x1, m.x)); } });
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
      if (P.buf > 0) { P.buf--; if (P.coy > 0) { P.vy = -JUMP; P.coy = 0; P.buf = 0; P.on = null; sfx('jump'); fx.dust(P.x + P.w / 2, P.y + P.h, 4); } }
      P.vy += G * (!input.jump && P.vy < 0 ? CUT : 1);
      P.vy = Math.min(FALL, P.vy);
      if (P.on) {
        const m = P.on;
        if (P.x + P.w > m.x && P.x < m.x + m.w && Math.abs(P.y + P.h - m.y) < 0.08) P.x += m.v; else P.on = null;
      }
      const wasGround = P.ground, fallV = P.vy;
      moveX(P);
      if (P.x < 0) { P.x = 0; P.vx = 0; }
      moveY(P, true);
      if (P.ground && !wasGround && fallV > 0.2) fx.dust(P.x + P.w / 2, P.y + P.h, fallV > 0.3 ? 7 : 4);
      if (P.ground) P.dist += Math.abs(P.vx);
      if (P.ground && P.on && P.vy === 0) { /* steht auf Floß */ } else if (!P.ground) P.on = null;
      if (P.y > H + 1) { die(); return; }

      // Stacheln
      const sy = Math.floor(P.y + P.h - 0.05);
      for (let tx = Math.floor(P.x); tx <= Math.floor(P.x + P.w); tx++) {
        if (tile(tx, sy) === '^' && P.y + P.h > sy + 0.45 && P.x + P.w > tx + 0.15 && P.x < tx + 0.85) { hurt(); break; }
      }
      // Knochen & Helme
      for (const m of meat) if (!m.taken && overlap(P, { x: m.x + 0.2, y: m.y + 0.2, w: 0.6, h: 0.6 })) { m.taken = true; addMeat(m.x + 0.5, m.y + 0.5); }
      for (const it of items) {
        it.t++;
        if (!it.taken && overlap(P, { x: it.x, y: it.y, w: 0.8, h: 0.8 })) { it.taken = true; shield = true; sfx('up'); fx.sparkle(it.x + 0.4, it.y + 0.4); hud(); api.say('Ein Schutzhelm! Jetzt macht dir ein Zusammenstoß nichts aus.'); }
      }
      // Checkpoint
      if (LV.cp && !cpOn && P.x > LV.cp.x - 0.2) { cpOn = true; sfx('good'); fx.confetti(LV.cp.x + 0.5, LV.cp.y - 1.2, 14); api.say('Checkpoint!'); hud(); }
      // Ziel
      if (P.x + P.w > LV.goal.x + 0.4) {
        state = 'goal'; stateT = 0; sfx('fanfare'); Music.pause();
        fx.confetti(LV.goal.x + 0.8, LV.goal.y - 2.5, 40);
        const share = meatTotal ? got / meatTotal : 1;
        const stars = 1 + (share >= 0.8 ? 1 : 0) + (deaths === 0 ? 1 : 0);
        api.say(stars === 3 ? 'Geschafft! Alles gesammelt und kein Leben verloren!' : 'Geschafft! Du bist am Forscherzelt!');
        setTimeout(() => { if (!dead) api.win(stars); }, 1600);
        return;
      }
      // Gegner
      for (const e of ents) {
        if (!e.alive) { if (e.squash > 0) e.squash--; continue; }
        if (Math.abs(e.x - P.x) > 22) continue;  // nur in der Nähe aktiv
        const def = EN[e.type];
        if (def.fly) {
          e.t += 0.05; const nx = e.sx + Math.sin(e.t * 0.6) * 1.5; e.dir = nx >= e.x ? 1 : -1; e.x = nx; e.y = e.sy + Math.sin(e.t * 1.7) * 1.1;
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
      const target = Math.max(0, Math.min(width - viewW, P.x - viewW * 0.38));
      cam += (target - cam) * 0.12;
      camY += (camTargetY() - camY) * 0.08;
    }

    function gameOver() {
      state = 'over'; sfx('over'); Music.stop();
      over.querySelector('p').textContent = `Keine Leben mehr. Du hattest ${got} von ${meatTotal} Knochen.`;
      over.hidden = false;
      api.say('Game Over! Du hast keine Leben mehr. Probier es nochmal!');
      setTimeout(() => over.querySelector('button').focus(), 30);
    }

    /* ---------- Zeichnen mit PixiJS ---------- */
    function makeRenderer(A) {
      const tx = A.tx;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const renderer = PIXI.autoDetectRenderer({ view: cv, width: 300, height: 200, resolution: dpr, autoDensity: true,
        antialias: false, backgroundColor: th.sky, powerPreference: 'low-power' });
      const root = new PIXI.Container();
      const bg = new PIXI.TilingSprite(A.bgs[th.bg], 300, 200);
      const cloudL = new PIXI.Container();
      const world = new PIXI.Container();
      root.addChild(bg, cloudL, world);
      const decoL = new PIXI.Container(), liquidL = new PIXI.Container(), tileL = new PIXI.Container();
      const itemL = new PIXI.Container(), enemyL = new PIXI.Container(), playerL = new PIXI.Container(), fxL = new PIXI.Container();
      world.addChild(decoL, liquidL, tileL, itemL, enemyL, playerL, fxL);
      const spr = (name, x, y, w, h, ax = 0, ay = 0) => {
        const s = new PIXI.Sprite(tx[name]); s.anchor.set(ax, ay); s.position.set(x, y);
        if (w != null) s.width = w; if (h != null) s.height = h; return s;
      };
      const r = seeded(li * 31 + 5);

      // Kacheln in Abschnitten zu je 16 Spalten (nur sichtbare Abschnitte werden gezeichnet)
      const CH = 16; const chunks = [];
      const chunk = (x, L) => { const k = Math.floor(x / CH); const key = L === decoL ? 'd' + k : 't' + k; let c = chunks.find((q) => q.key === key); if (!c) { c = new PIXI.Container(); c.key = key; c.k = k; L.addChild(c); chunks.push(c); } return c; };
      const isG = (x, y) => (x < 0 || x >= width ? true : y < 0 ? false : y >= H ? true : map[y][x] === '#');
      const blockSpr = {};
      for (let x = 0; x < width; x++) for (let y = 0; y < H; y++) {
        const c = map[y][x]; if (c === ' ') continue;
        let name;
        if (c === '#') {
          const top = !isG(x, y - 1);
          name = `t_${th.ground}` + (top ? (!isG(x - 1, y) && isG(x + 1, y) ? 'Left' : !isG(x + 1, y) && isG(x - 1, y) ? 'Right' : 'Mid') : 'Center');
        } else name = { '=': 'i_brickBrown', '?': 'i_boxItem', B: 'i_boxItem_disabled', '^': 'i_spikes' }[c];
        if (/(Left|Right)$/.test(name) && isG(x, y + 1)) chunk(x, tileL).addChild(spr(`t_${th.ground}Center`, x, y + 0.5, 1, 0.5));   // Randkacheln sind unten rund: Erde dahinter
        const s = spr(name, x, y, 1, 1);
        chunk(x, tileL).addChild(s);
        if (c === '?' || c === 'B') blockSpr[x + ',' + y] = s;
      }
      // Wasser oder Lava in den Löchern
      const waves = new PIXI.Container();                     // alle Wellen gemeinsam, so bleibt die Oberfläche glatt
      const wall = (x) => { let a = x, b = x; while (a > 0 && !solid(a, H - 1)) a--; while (b < width - 1 && !solid(b, H - 1)) b++; return Math.max(groundY(a), groundY(b)); };   // Grubenwand nur bis zum niedrigeren Rand
      for (let x = -2; x < width + 2; x++) {
        if (x >= 0 && x < width && solid(x, H - 1)) continue;
        if (x < 0 || x >= width) continue;
        for (let y = wall(x); y < H; y++) { const b = spr(`t_${th.ground}Center`, x, y, 1, 1); b.tint = 0x6f6a66; liquidL.addChild(b); }   // dunkle Grubenwand
        waves.addChild(spr(`i_${th.liquid}`, x, H - 0.55, 1, 1.6), spr(`i_${th.liquid}Top_high`, x, H - 1.5, 1, 1));
      }
      liquidL.addChild(waves);
      // Bäume, Büsche, Pilze auf freiem Boden
      for (let x = 1; x < width - 1; x++) {
        const y = groundY(x); if (y >= H || map[y][x] !== '#' || r() > 0.22) continue;
        let free = true; for (let k = 1; k <= 3; k++) if (tile(x, y - k) !== ' ' || tile(x - 1, y - k) !== ' ' || tile(x + 1, y - k) !== ' ') free = false;
        if (!isG(x - 1, y) || !isG(x + 1, y) || groundY(x - 1) !== y || groundY(x + 1) !== y) continue;
        const name = th.deco[Math.floor(r() * th.deco.length)];
        const big = name.startsWith('e_') && !name.includes('bush');
        if (big && !free) continue;
        const hgt = big ? 2.2 + r() * 0.9 : name.includes('bush') ? 0.8 : 0.85;
        const s = spr(name, x + 0.5, y + 0.12, null, null, 0.5, 1);
        s.scale.set(hgt / s.texture.height); if (r() < 0.5) s.scale.x *= -1;
        if (big) s.alpha = 0.97;
        chunk(x, decoL).addChild(s);
      }
      // Wolken (ziehen langsam, Parallaxe)
      const clouds = [];
      for (let k = 0; k < 7; k++) {
        const c = spr(['c_cloud1', 'c_cloud2', 'c_cloud3', 'c_cloud5', 'c_cloud7'][k % 5], 0, 0, null, null, 0.5, 0.5);
        c.alpha = 0.92; cloudL.addChild(c); clouds.push({ s: c, x: r() * 40, y: 0.6 + r() * 2.6, sc: 0.7 + r() * 0.6, v: 0.002 + r() * 0.004 });
      }
      // Flöße
      const raftSpr = movers.map((m) => {
        const c = new PIXI.Container();
        for (let k = 0; k < m.w; k++) c.addChild(spr(`t_${th.ground}Half_${k === 0 ? 'left' : k === m.w - 1 ? 'right' : 'mid'}`, k, 0, 1, 1));
        itemL.addChild(c); return c;
      });
      // Checkpoint, Zelt, T-Rex-Freund
      const flag = LV.cp ? spr('i_flagRed1', LV.cp.x + 0.5, LV.cp.y + 0.05, null, null, 0.3, 1) : null;
      if (flag) { flag.scale.set(1.15 / flag.texture.height); itemL.addChild(flag); }
      const tent = spr('x_tent', LV.goal.x + 0.9, LV.goal.y + 0.08, null, null, 0.5, 1); tent.scale.set(2.5 / tent.texture.width); itemL.addChild(tent);
      // Knochen
      const boneSpr = meat.map((m) => { const s = spr('x_bone', m.x + 0.5, m.y + 0.5, null, null, 0.5, 0.5); s.scale.set(0.8 / s.texture.width); itemL.addChild(s); return s; });
      const itemSpr = new Map();
      // Gegner
      const enemySpr = LV.ents.map((e) => {
        const d = EN[e.type]; const s = spr(d.tex, 0, 0, null, null, 0.5, d.fly ? 0.5 : 1);
        s.base = d.fly ? d.w / s.texture.width : d.h / s.texture.height; s.scale.set(s.base);
        if (d.tint) s.tint = d.tint;
        enemyL.addChild(s); return s;
      });
      // Bruno
      const PH = 1.55;                                        // Höhe der Figur in Kacheln
      const pl = spr('p_idle', 0, 0, null, null, 0.5, 1); const pBase = PH / pl.texture.height;
      const glow = new PIXI.Graphics(); glow.beginFill(0xfff2a0, 0.45).drawCircle(0, 0, 0.85).endFill();
      const hat = spr('x_helmet', 0, 0, null, null, 0.5, 0.78); hat.scale.set(0.62 / hat.texture.width);
      playerL.addChild(glow, pl, hat);

      // ---- Partikel ----
      const parts = [];
      const part = (name, x, y, o) => {
        const s = spr(name, x, y, null, null, 0.5, 0.5); const size = o.size || 0.4; s.scale.set(size / s.texture.width);
        if (o.tint != null) s.tint = o.tint; s.alpha = o.alpha ?? 1; fxL.addChild(s);
        parts.push({ s, vx: o.vx || 0, vy: o.vy || 0, g: o.g ?? 0, life: o.life || 30, max: o.life || 30, spin: o.spin || 0, grow: o.grow || 0, a0: s.alpha, base: size / s.texture.width });
      };
      const rand = (a, b) => a + Math.random() * (b - a);
      let shakeT = 0;
      const F = {
        dust(x, y, n) { for (let k = 0; k < n; k++) part('f_smoke_04', x + rand(-0.3, 0.3), y - 0.05, { size: rand(0.3, 0.5), vx: rand(-0.03, 0.03), vy: rand(-0.02, -0.005), life: 26, alpha: 0.55, grow: 0.02, tint: th.ground === 'sand' ? 0xf3e2b8 : 0xffffff }); },
        stars(x, y, n) { for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; part('f_star_06', x, y, { size: 0.45, vx: Math.cos(a) * 0.07, vy: Math.sin(a) * 0.07 - 0.03, g: 0.004, life: 32, spin: 0.2 }); } },
        sparkle(x, y) { for (let k = 0; k < 6; k++) part('f_spark_04', x + rand(-0.3, 0.3), y + rand(-0.3, 0.3), { size: rand(0.25, 0.45), vy: -0.015, life: 22, spin: 0.1, tint: 0xfff3a0 }); },
        confetti(x, y, n) { const cols = [0xff6b6b, 0xffd93d, 0x6bcB77, 0x4d96ff, 0xc77dff]; for (let k = 0; k < n; k++) part('f_circle_05', x + rand(-0.5, 0.5), y, { size: rand(0.18, 0.3), vx: rand(-0.08, 0.08), vy: rand(-0.16, -0.05), g: 0.006, life: 70, tint: cols[k % cols.length] }); },
        bonePop(x, y) { part('x_bone', x, y, { size: 0.7, vy: -0.05, g: 0.002, life: 34 }); },
        text(t, x, y) {
          const s = new PIXI.Text(t, { fontFamily: 'sans-serif', fontWeight: '900', fontSize: 48, fill: 0x2ec4b6, stroke: 0xffffff, strokeThickness: 8 });
          s.anchor.set(0.5); s.position.set(x, y); s.scale.set(0.6 / 48); fxL.addChild(s);
          parts.push({ s, vx: 0, vy: -0.02, g: 0, life: 60, max: 60, spin: 0, grow: 0, a0: 1, base: 0.6 / 48 });
        },
        shake(n) { shakeT = Math.max(shakeT, n); },
        bumpBlock(x, y) { const s = blockSpr[x + ',' + y]; if (s) s.bump = 10; },
        usedBlock(x, y) { const s = blockSpr[x + ',' + y]; if (s) s.texture = tx.i_boxItem_disabled; },
        newItem(it) { const s = spr('x_helmet', 0, 0, null, null, 0.5, 0.5); s.scale.set(0.85 / s.texture.width); itemL.addChild(s); itemSpr.set(it, s); },
        helmetLost() { part('x_helmet', P.x + P.w / 2, P.y - 0.2, { size: 0.6, vx: -0.05 * P.face, vy: -0.12, g: 0.01, life: 50, spin: 0.15 }); },
        respawn() { F.sparkle(P.x + P.w / 2, P.y + 0.3); },
      };

      function fit() {
        const main = stage.querySelector('.arcade-main');
        const w = Math.max(100, main.clientWidth), h = Math.max(100, main.clientHeight);
        cv.style.width = w + 'px'; cv.style.height = h + 'px';
        renderer.resize(w, h);
        const rows = Math.max(6.5, Math.min(VIEW_ROWS, h / 44));   // flaches Bild (Handy quer): weniger Reihen, dafür große Figuren
        T = Math.max(8, Math.floor(h / rows)); viewW = w / T; viewH = h / T;
        camY = Math.max(0, Math.min(H - viewH, camY)); world.scale.set(T);
        bg.width = w; bg.height = h; const bs = h / 768; bg.tileScale.set(bs);
      }
      function draw() {
        const w = renderer.screen.width;
        // Kamera und Parallaxe
        const cx = Math.round(cam * T);
        world.x = -cx; world.y = -Math.round(camY * T);
        bg.tilePosition.x = -cam * T * 0.12;
        let sx = 0, sy = 0;
        if (shakeT > 0) { shakeT--; sx = (Math.random() - 0.5) * T * 0.25; sy = (Math.random() - 0.5) * T * 0.2; }
        root.position.set(sx, sy);
        const span = viewW * 0.3 + 14;
        clouds.forEach((c) => {
          c.x += c.v; const px = ((c.x - cam * 0.25) % span + span) % span - 4;
          c.s.position.set(px * T, c.y * T + world.y * 0.3); c.s.scale.set(c.sc * T / 160 * 2.2);
        });
        // Sichtbare Abschnitte
        const k0 = Math.floor((cam - 4) / CH), k1 = Math.floor((cam + viewW + 4) / CH);
        chunks.forEach((c) => { c.visible = c.k >= k0 && c.k <= k1; });
        // Wasser/Lava wogt
        waves.y = Math.sin(frame / 28) * 0.07;
        // angestoßene Kisten hüpfen
        for (const key in blockSpr) { const s = blockSpr[key]; if (s.bump) { s.bump--; s.y = Number(key.split(',')[1]) - Math.sin((s.bump / 10) * Math.PI) * 0.25; } }
        raftSpr.forEach((c, k) => c.position.set(movers[k].x, movers[k].y));
        if (flag) { const cpTex = cpOn ? 'i_flagGreen' : 'i_flagRed'; flag.texture = tx[cpTex + (Math.floor(frame / 14) % 2 + 1)]; }
        // Knochen und Helme
        meat.forEach((m, k) => { const s = boneSpr[k]; s.visible = !m.taken && m.x > cam - 2 && m.x < cam + viewW + 2; if (s.visible) { s.y = m.y + 0.5 + Math.sin((frame + m.x * 9) / 14) * 0.06; s.rotation = Math.sin((frame + m.x * 5) / 25) * 0.15; } });
        items.forEach((it) => { const s = itemSpr.get(it); if (!s) return; s.visible = !it.taken; s.position.set(it.x + 0.4, it.y + 0.4 + Math.sin(it.t / 10) * 0.06); });
        // Gegner
        ents.forEach((e) => {
          const s = enemySpr[e.k]; const d = EN[e.type];
          s.visible = (e.alive || e.squash > 0) && e.x > cam - 3 && e.x < cam + viewW + 3;
          if (!s.visible) return;
          const face = e.dir < 0 ? -1 : 1;
          if (d.fly) {
            const flap = Math.sin(frame / 4 + e.k);
            s.position.set(e.x + e.w / 2, e.y + e.h / 2); s.scale.set(s.base * face, s.base * (1 + flap * 0.06)); s.rotation = Math.sin(frame / 20 + e.k) * 0.08;
          } else if (e.alive) {
            const ph = frame / 6 + e.k;
            s.position.set(e.x + e.w / 2, e.y + e.h + 0.05 - Math.abs(Math.sin(ph)) * 0.07);
            s.scale.set(s.base * face * (1 + Math.cos(ph * 2) * 0.02), s.base * (1 - Math.cos(ph * 2) * 0.03));
            s.rotation = Math.sin(ph) * 0.05;
          }
          if (!e.alive) { s.scale.y = s.base * 0.35; s.rotation = 0; s.alpha = Math.min(1, e.squash / 20); s.y = e.y + e.h + 0.05; } else s.alpha = 1;
        });
        // Bruno
        let tex = 'p_idle';
        if (state === 'dying') tex = 'p_hurt';
        else if (state === 'goal') tex = Math.floor(frame / 12) % 2 ? 'p_cheer0' : 'p_cheer1';
        else if (!P.ground) tex = P.vy < 0 ? 'p_jump' : 'p_fall';
        else if (Math.abs(P.vx) > 0.015) tex = 'p_walk' + (Math.floor(P.dist * 3.2) % 8);
        pl.texture = tx[tex];
        const bx = P.x + P.w / 2, by = P.y + P.h + 0.02;
        pl.position.set(bx, by); pl.scale.set(pBase * P.face, pBase);
        pl.rotation = state === 'dying' ? Math.min(1, stateT / 30) * P.face * -0.6 : 0;
        pl.alpha = inv > 0 && state === 'play' && Math.floor(frame / 4) % 2 ? 0.35 : 1;
        hat.visible = shield && state === 'play'; hat.position.set(bx + P.face * 0.03, by - PH * 0.77); hat.scale.x = Math.abs(hat.scale.x) * P.face;
        glow.visible = shield && state === 'play'; glow.position.set(bx, by - 0.6); glow.alpha = 0.6 + Math.sin(frame / 8) * 0.2;
        // Partikel
        for (let k = parts.length - 1; k >= 0; k--) {
          const p = parts[k]; p.life--;
          if (p.life <= 0) { p.s.destroy(); parts.splice(k, 1); continue; }
          p.vy += p.g; p.s.x += p.vx; p.s.y += p.vy; p.s.rotation += p.spin;
          if (p.grow) p.s.scale.set(p.s.scale.x + p.grow * p.base * 4);
          p.s.alpha = p.a0 * Math.min(1, p.life / (p.max * 0.5));
        }
        renderer.render(root);
      }
      return {
        fx: F, fit, draw,
        destroy() { parts.length = 0; root.destroy({ children: true }); renderer.destroy(false); },
      };
    }

    function loop(now) {
      if (dead) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now;
      if (!R) return;
      if (!document.hidden && $('#game-win').hidden) { acc += dt; while (acc >= STEP) { step(); acc -= STEP; } }
      R.draw();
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

    const ro = new ResizeObserver(() => { if (R) R.fit(); });
    ro.observe(stage);
    spawnAt(); hud();
    raf = requestAnimationFrame(loop);
    loadAssets().then((A) => {
      if (dead) return;
      try { R = makeRenderer(A); } catch (e) { console.error(e); throw e; }
      R.fit(); loadEl.hidden = true; last = 0; acc = 0;
    }).catch(() => {
      if (dead) return;
      loadEl.innerHTML = '<div><p>Die Bilder konnten nicht geladen werden. Ist das Internet an?</p><button class="btn big primary">↻ Nochmal versuchen</button></div>';
      loadEl.querySelector('button').onclick = () => api.restart();
    });
    const intro = `${th.name}, Level ${LV.d + 1}. Lauf zum Forscherzelt! Sammle die Dino-Knochen und spring auf die Dinos.` + (th.enemies.includes('stego') ? ' Aber Vorsicht: Auf den lila Stachel-Dino darfst du nicht springen!' : '');
    const how = li === 0 ? ' Mit den Pfeilen links und rechts läufst du. Mit dem großen Knopf rechts springst du. Die Kisten mit dem Ausrufezeichen kannst du von unten anstoßen, da steckt etwas drin. Die Fahne ist ein Checkpoint: Wenn du hinfällst, geht es dort weiter.' : '';
    api.say(intro + how);
    api.setHint('⭐ Zelt erreicht · ⭐ fast alle Knochen · ⭐ kein Leben verloren');

    return {
      destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', onKey, true); window.removeEventListener('keyup', onKey, true); if (R) { try { R.destroy(); } catch { /* egal */ } R = null; } },
      repeat() { api.say(intro); },
      _state: () => ({ T, viewW, viewH, camY, P, lives, got, meatTotal, state, cam, width, ready: !!R }),
      _die: () => die(),
      _input: input,
    };
  }

  GameKit.register({
    id: 'bruno', sayTitle: 'Im Dino-Land', get title() { return Speech.childName ? `${Speech.childName} im Dino-Land` : 'Im Dino-Land'; }, emoji: '🧭', color: '#2ec4b6', learning: false, music: 'bruno', sounds: 'bruno',
    short: 'Durchs Dino-Land springen – mit 3 Leben wie früher',
    about: 'Hier erforschst du das Dino-Land. Lauf und spring durch vier Welten, du hast drei Leben. Sammle Dino-Knochen für Extraleben!',
    worlds: THEMES.map((t, k) => ({ name: t.name, emoji: t.emoji, levels: LEVELS_PER_WORLD,
      desc: ['Erste Sprünge über Löcher und gemütliche Mini-Brontos.', 'Flinke Raptoren und Flugsaurier im Farnwald.', 'Wackelige Flöße übers Meer und Drei-Horn-Dinos.', 'Lava, Stacheln und der Stachel-Dino – nur für Profis!'][k] })),
    play,
    _gen: genLevel, _load: loadAssets, _phys: { G, JUMP, MAXV, FALL, CUT, H },
  });
})();
