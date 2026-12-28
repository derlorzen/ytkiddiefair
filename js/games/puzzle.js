/* Kinderkino – Puzzle aus den Malbuch-Bildern (6 bis 48 Teile). Freie Auswahl: selbst ausgemalte Bilder zuerst,
 * alle anderen (eigene Motive und hochgeladene Vorlagen) werden automatisch eingefärbt.
 * Ziehen oder antippen: Teil antippen, dann den Platz antippen (geht auch mit der Fernbedienung).
 * Falsch abgelegte Teile wandern zurück, nichts geht verloren. */
'use strict';

(() => {
  const SIZES = [6, 9, 12, 16, 20, 24, 30, 36, 42, 48];
  const GRID = { 6: [3, 2], 9: [3, 3], 12: [4, 3], 16: [4, 4], 20: [5, 4], 24: [6, 4], 30: [6, 5], 36: [6, 6], 42: [7, 6], 48: [8, 6] };   // lange × kurze Seite

  /* ---------- Bilder: alle aus dem Malbuch, ausgemalte zuerst ---------- */
  /** Gespeicherte Farben eines Bildes; null, wenn nichts gemalt wurde (nur geöffnete Bilder sind ganz weiß). */
  async function paintedImg(p) {
    const blob = await MalBilder.DB.get(p.id); if (!blob) return null;
    const url = URL.createObjectURL(blob);
    try {
      const col = await MalBilder.loadImg(url);
      const t = document.createElement('canvas'); t.width = t.height = 80; const g = t.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.fillRect(0, 0, 80, 80); g.drawImage(col, 0, 0, 80, 80);
      const q = g.getImageData(0, 0, 80, 80).data; let n = 0;
      for (let j = 0; j < q.length; j += 4) if (Math.min(q[j], q[j + 1], q[j + 2]) < 235) n++;
      return n < 25 ? null : col;
    } finally { URL.revokeObjectURL(url); }
  }

  const PAL = ['#ffb74d', '#4fc3f7', '#f06292', '#aed581', '#ffd54f', '#9575cd', '#ef5350', '#4db6ac', '#a1887f'].map((c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)));
  /** Noch nicht ausgemalte Bilder automatisch einfärben: jede geschlossene Fläche bekommt eine Farbe (immer dieselbe).
   *  Was oben an den Rand stößt, bleibt weiß (Himmel, Papierrand), was nur unten anstößt, wird Wiese. */
  function autoColor(line, w, h) {
    const k = 400 / Math.max(w, h), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)), N = W * H;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(line, 0, 0, W, H);
    const im = g.getImageData(0, 0, W, H), d = im.data; const own = new Int32Array(N);   // 0 = offen, -1 = Linie, sonst Nummer der Fläche
    for (let j = 0; j < N; j++) if (0.3 * d[j * 4] + 0.59 * d[j * 4 + 1] + 0.11 * d[j * 4 + 2] < 170) own[j] = -1;
    const cols = [null]; const stack = new Int32Array(N); let next = 0;
    for (let s0 = 0; s0 < N; s0++) {
      if (own[s0]) continue;
      const id = cols.length; let n = 0, sp = 0, top = false, bottom = false; stack[sp++] = s0; own[s0] = id;
      while (sp) {
        const j = stack[--sp], x = j % W; n++; if (j < W) top = true; if (j >= N - W) bottom = true;
        if (x && !own[j - 1]) { own[j - 1] = id; stack[sp++] = j - 1; }
        if (x < W - 1 && !own[j + 1]) { own[j + 1] = id; stack[sp++] = j + 1; }
        if (j >= W && !own[j - W]) { own[j - W] = id; stack[sp++] = j - W; }
        if (j < N - W && !own[j + W]) { own[j + W] = id; stack[sp++] = j + W; }
      }
      cols.push(top || n < 60 ? null : bottom ? [156, 204, 101] : PAL[next++ % PAL.length]);
    }
    for (let it = 0; it < 3; it++) {   // unter die Linien wachsen, damit keine weißen Ränder bleiben
      const add = [];
      for (let j = W; j < N - W; j++) if (own[j] < 0) { const o = Math.max(own[j - 1], own[j + 1], own[j - W], own[j + W]); if (o > 0) add.push(j, o); }
      for (let q = 0; q < add.length; q += 2) own[add[q]] = add[q + 1];
    }
    for (let j = 0; j < N; j++) { const c = (own[j] > 0 && cols[own[j]]) || [255, 255, 255]; d[j * 4] = c[0]; d[j * 4 + 1] = c[1]; d[j * 4 + 2] = c[2]; d[j * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); return cv;
  }

  /** Farben + Linien zu einem Bild zusammensetzen. */
  async function compose(p) {
    const { S, loadImg, srcOf } = MalBilder;
    const col = await paintedImg(p).catch(() => null), line = await loadImg(await srcOf(p));
    const k = Math.min(S / line.width, S / line.height), w = Math.round(line.width * k), h = Math.round(line.height * k);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    if (col) g.drawImage(col, -Math.round((S - w) / 2), -Math.round((S - h) / 2), S, S); else g.drawImage(autoColor(line, w, h), 0, 0, w, h);
    // Weiß gebliebenes Papier bekommt einen zarten Verlauf, sonst sähen viele Teile gleich aus
    const im = g.getImageData(0, 0, w, h), d = im.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const j = (y * w + x) * 4; if (d[j] < 250 || d[j + 1] < 250 || d[j + 2] < 250) continue;
      const u = x / w, v = y / h; d[j] = 255 - 60 * v; d[j + 1] = 246 - 34 * u; d[j + 2] = 205 + 48 * v * (1 - u) + 40 * u;
    }
    g.putImageData(im, 0, 0);
    g.globalCompositeOperation = 'multiply'; g.drawImage(line, 0, 0, w, h);
    return cv;
  }

  /* ---------- Bildauswahl ---------- */
  let list = [], loadNo = 0;
  const autoThumbs = new Map();   // Bild-ID → kleine Vorschau (nur automatisch gefärbte, die ändern sich nicht)
  async function renderPicker(stage) {
    const g = GameKit.current, no = ++loadNo;
    const stale = () => no !== loadNo || GameKit.current !== g || GameKit.mode !== 'select' || screen !== 'game';
    stage.className = 'game-stage select mal-pick';
    if (!stage.querySelector('.pz-pick')) stage.innerHTML = '<div class="pz-pick"><p class="pz-load">🧩</p></div>';
    const mine = [], rest = [];
    for (const p of MalBilder.pictures()) (await paintedImg(p).catch(() => null) ? mine : rest).push(p);
    if (stale()) return;
    list = [...mine, ...rest];
    g.worlds = list.map((p) => ({ name: p.name, emoji: p.emoji, levels: 1 }));
    stage.innerHTML = `<div class="pz-pick mal-grid">${list.map((p, k) => `<button class="mal-card pz-card ${k < mine.length ? 'mine' : ''}" data-lvl="${k}" aria-label="${esc(p.name)}"><span class="mal-thumb"></span>${k < mine.length ? '<span class="pz-own">🖌️</span>' : ''}<b>${p.emoji} ${esc(p.name)}</b></button>`).join('')}</div>`;
    const cards = [...stage.querySelectorAll('.pz-card')];
    if (document.documentElement.classList.contains('tv')) cards[0].focus();
    // Vorschauen nacheinander, damit die Auswahl auch auf langsamen Tablets sofort bedienbar ist
    for (let k = 0; k < list.length; k++) {
      let c = k >= mine.length && autoThumbs.get(list[k].id);
      if (!c) {
        try {
          const big = await compose(list[k]); const s = 300 / Math.max(big.width, big.height);
          c = document.createElement('canvas'); c.width = Math.round(big.width * s); c.height = Math.round(big.height * s); c.getContext('2d').drawImage(big, 0, 0, c.width, c.height);
          if (k >= mine.length) autoThumbs.set(list[k].id, c);
        } catch { if (stale()) return; cards[k].hidden = true; continue; }   // Bild gerade nicht ladbar (offline)
        await new Promise((ok) => setTimeout(ok, 0));
      }
      if (stale()) return;
      cards[k].querySelector('.mal-thumb').appendChild(c);
    }
  }

  /* ---------- Puzzleteile ---------- */
  /** Kante von (x0,y0) nach (x1,y1); dir: 0 = gerade, ±1 = Nase nach links/rechts der Laufrichtung. */
  function edge(g, x0, y0, x1, y1, dir, size) {
    if (!dir) { g.lineTo(x1, y1); return; }
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, nx = uy * dir, ny = -ux * dir, b = size;
    const P = (t, o) => [x0 + ux * (l / 2 + t * b) + nx * o * b, y0 + uy * (l / 2 + t * b) + ny * o * b];
    const c = (a, q, e) => g.bezierCurveTo(...P(...a), ...P(...q), ...P(...e));
    g.lineTo(...P(-0.42, 0));
    c([-0.2, 0], [-0.24, 0.16], [-0.32, 0.3]); c([-0.5, 0.62], [-0.28, 0.9], [0, 0.9]);
    c([0.28, 0.9], [0.5, 0.62], [0.32, 0.3]); c([0.24, 0.16], [0.2, 0], [0.42, 0]);
    g.lineTo(x1, y1);
  }

  function play(stage, i, api) {
    const p0 = list[i] || MalBilder.pictures()[i]; const pic = { cv: null };
    stage.innerHTML = '<p class="pz-load">🧩</p>';
    let dead = false, ro = null, repeatText = 'Wie viele Teile soll dein Puzzle haben?', timers = [];
    const dims = (n) => (pic.cv.width >= pic.cv.height ? GRID[n] : [GRID[n][1], GRID[n][0]]);

    function choose() {
      const last = store.get('kk.pzSize', 6);
      stage.innerHTML = `<div class="pz-sizes">${SIZES.map((n) => { const [c, r] = dims(n); return `<button class="pz-size ${n === last ? 'last' : ''}" data-n="${n}" aria-label="${n} Teile">
          <span class="pz-mini" style="grid-template-columns:repeat(${c},1fr);aspect-ratio:${pic.cv.width}/${pic.cv.height}">${'<i></i>'.repeat(c * r)}</span><b>${n}</b></button>`; }).join('')}</div>`;
      const src = document.createElement('canvas'); src.width = 260; src.height = 260 * pic.cv.height / pic.cv.width; src.getContext('2d').drawImage(pic.cv, 0, 0, src.width, src.height);
      stage.querySelectorAll('.pz-mini').forEach((m) => { m.style.backgroundImage = `url(${src.toDataURL('image/jpeg', 0.8)})`; });
      stage.querySelectorAll('.pz-size').forEach((b) => { b.onclick = () => { const n = Number(b.dataset.n); store.set('kk.pzSize', n); api.sfx('click'); build(n); }; });
      if (document.documentElement.classList.contains('tv')) setTimeout(() => (stage.querySelector('.last') || stage.querySelector('.pz-size')).focus(), 50);
      api.say(repeatText);
    }

    function build(n) {
      const [cols, rows] = dims(n);
      const W = pic.cv.width, H = pic.cv.height, cw = W / cols, ch = H / rows, tab = Math.min(cw, ch) * 0.26, M = Math.ceil(tab + 4);
      stage.innerHTML = `<div class="pz-area"><div class="pz-board"><canvas class="pz-ghost" width="${W}" height="${H}"></canvas><div class="pz-cells"></div></div>
        <button class="mal-tool pz-help" aria-label="Hilfe">💡</button></div>
        <div class="sp-end pz-end" hidden><div class="sp-btns"><button class="btn big" data-pz="again" aria-label="Nochmal">🔁</button><button class="btn big primary" data-pz="list" aria-label="Anderes Bild">🖼️</button></div></div>`;
      const area = stage.querySelector('.pz-area'), board = stage.querySelector('.pz-board'), cells = stage.querySelector('.pz-cells'), help = stage.querySelector('.pz-help');
      stage.querySelector('.pz-ghost').getContext('2d').drawImage(pic.cv, 0, 0);
      cells.style.gridTemplateColumns = `repeat(${cols},1fr)`; cells.style.gridTemplateRows = `repeat(${rows},1fr)`;
      cells.innerHTML = Array.from({ length: n }, (_, k) => `<button class="pz-cell" data-cell="${k}" tabindex="-1" aria-label="Platz ${k + 1}"></button>`).join('');

      // Nasen: für jede innere Kante zufällig, Nachbarn passen genau zusammen
      const R = Array.from({ length: n }, () => (Math.random() < 0.5 ? 1 : -1)), D = Array.from({ length: n }, () => (Math.random() < 0.5 ? 1 : -1));
      const pieces = Array.from({ length: n }, (_, k) => {
        const c = k % cols, r = Math.floor(k / cols);
        const cv = document.createElement('canvas'); cv.width = Math.ceil(cw + 2 * M); cv.height = Math.ceil(ch + 2 * M); const g = cv.getContext('2d');
        const path = () => {
          g.beginPath(); g.moveTo(M, M);
          edge(g, M, M, M + cw, M, r ? -D[k - cols] : 0, tab); edge(g, M + cw, M, M + cw, M + ch, c < cols - 1 ? R[k] : 0, tab);
          edge(g, M + cw, M + ch, M, M + ch, r < rows - 1 ? D[k] : 0, tab); edge(g, M, M + ch, M, M, c ? -R[k - 1] : 0, tab); g.closePath();
        };
        g.save(); path(); g.clip(); g.drawImage(pic.cv, M - c * cw, M - r * ch); g.restore();
        path(); g.lineWidth = 3; g.strokeStyle = 'rgba(40,30,60,.55)'; g.stroke();
        const el = document.createElement('button'); el.className = 'pz-piece'; el.dataset.k = k; el.setAttribute('aria-label', `Teil ${k + 1}`); el.appendChild(cv); area.appendChild(el);
        return { k, c, r, el, placed: false, x: 0, y: 0, s: 1 };
      });
      const order = shuffle(pieces);
      let L = null, sel = null, drag = null, left = n, wrong = 0;

      const put = (p, x, y, s) => { p.x = x; p.y = y; p.s = s; p.el.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
      const home = (p) => [L.bx + (p.c * cw - M) * L.k, L.by + (p.r * ch - M) * L.k];
      /** Brett und Ablage passend zum Bildschirm: quer nebeneinander, hoch übereinander; alle Teile bleiben sichtbar. */
      function layout() {
        const w = area.clientWidth, h = area.clientHeight; if (!w || !h) return;
        const land = w > h * 1.05, bw = land ? w * 0.6 : w, bh = land ? h : h * 0.58;
        const k = Math.min((bw - 10) / W, (bh - 10) / H), bx = (bw - W * k) / 2, by = land ? (h - H * k) / 2 : 4;
        const tray = land ? { x: bw + 6, y: 0, w: w - bw - 6, h: h - 66 } : { x: 0, y: H * k + 14, w: w - 66, h: h - H * k - 14 };
        const pw = (cw + 1.6 * tab) * k, ph = (ch + 1.6 * tab) * k; let best = { s: 0 };
        for (let c = 1; c <= n; c++) { const r = Math.ceil(n / c); const s = Math.min(1, tray.w / c / pw, tray.h / r / ph); if (s > best.s) best = { s, c, r }; }
        L = { k, bx, by, tray, best };
        Object.assign(board.style, { left: bx + 'px', top: by + 'px', width: W * k + 'px', height: H * k + 'px' });
        const fw = (cw + 2 * M) * k, fh = (ch + 2 * M) * k, sw = tray.w / best.c, sh = tray.h / best.r;
        order.forEach((p, o) => {
          p.el.style.width = fw + 'px'; p.el.style.height = fh + 'px';
          p.tx = tray.x + (o % best.c + 0.5) * sw - fw * best.s / 2; p.ty = tray.y + (Math.floor(o / best.c) + 0.5) * sh - fh * best.s / 2;
          if (drag && drag.p === p) return;
          if (p.placed) put(p, ...home(p), 1); else put(p, p.tx, p.ty, best.s);
        });
      }
      const back = (p) => put(p, p.tx, p.ty, L.best.s);
      const select = (p) => {
        if (sel) sel.el.classList.remove('sel');
        sel = p && !p.placed ? p : null; area.classList.toggle('choosing', !!sel);
        cells.querySelectorAll('.pz-cell').forEach((c, k) => { c.tabIndex = sel && !pieces[k].placed ? 0 : -1; });
        if (sel) { sel.el.classList.add('sel'); api.sfx('click'); if (document.documentElement.classList.contains('tv')) { const f = cells.querySelector('[tabindex="0"]'); if (f) f.focus(); } }
      };
      function place(p) {
        select(null); p.placed = true; p.el.classList.add('placed'); p.el.disabled = true; put(p, ...home(p), 1); left--;
        cells.children[p.k].classList.add('full'); cells.children[p.k].classList.remove('hint');
        const r = area.getBoundingClientRect(); const [hx, hy] = home(p); Fx.burst(r.left + hx + p.el.offsetWidth / 2, r.top + hy + p.el.offsetHeight / 2, 8); api.sfx('coin');
        if (!left) return done();
        if (document.documentElement.classList.contains('tv')) { const f = order.find((q) => !q.placed); if (f) f.el.focus(); }
      }
      function miss(p) {
        api.sfx('bump'); wrong++; back(p);
        if (wrong % 4 === 0) api.say('Schau auf das blasse Bild. Die Glühbirne hilft dir.');
      }
      function done() {
        help.hidden = true; board.classList.add('ready');
        api.track('puzzles', 1); api.track('maxPieces', n); const rec = GameKit.statRec('puzzle'); if (rec) rec.wins++;
        api.sfx('win');
        const line = `Geschafft! Dein Bild ist fertig. Das waren ${n} Teile.`; repeatText = line;
        Clips.play('praise', { gap: 0, then: () => { if (!dead) api.say(line); } });
        const end = stage.querySelector('.pz-end'), over = SoftEnd.active('game'); end.querySelector('[data-pz="again"]').hidden = over;
        timers.push(setTimeout(() => { if (dead) return; end.hidden = false; if (document.documentElement.classList.contains('tv')) end.querySelector('.primary').focus(); }, 1200));
        api.roundOver();
      }

      area.addEventListener('pointerdown', (e) => {
        const b = e.target.closest('.pz-piece'); if (!b || drag) return;
        const p = pieces[Number(b.dataset.k)]; if (p.placed) return;
        e.preventDefault(); const r = area.getBoundingClientRect();
        // Anfasspunkt im Teil (0–1), damit es beim Vergrößern unter dem Finger bleibt
        drag = { p, id: e.pointerId, sx: e.clientX, sy: e.clientY, fx: (e.clientX - r.left - p.x) / (p.el.offsetWidth * p.s), fy: (e.clientY - r.top - p.y) / (p.el.offsetHeight * p.s), moved: false };
        try { area.setPointerCapture(e.pointerId); } catch { /* egal */ }
      });
      area.addEventListener('pointermove', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        if (!drag.moved) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8) return; drag.moved = true; select(null); drag.p.el.classList.add('drag'); }
        const r = area.getBoundingClientRect(), p = drag.p; put(p, e.clientX - r.left - drag.fx * p.el.offsetWidth, e.clientY - r.top - drag.fy * p.el.offsetHeight, 1);
      });
      area.addEventListener('pointerup', (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        const { p, moved } = drag; drag = null; p.el.classList.remove('drag');
        if (!moved) { select(sel === p ? null : p); return; }
        const [hx, hy] = home(p);
        if (Math.abs(p.x - hx) < Math.max(20, cw * L.k * 0.45) && Math.abs(p.y - hy) < Math.max(20, ch * L.k * 0.45))   // kleine Teile: mindestens 20 px Spielraum
          return place(p);
        const mx = p.x + p.el.offsetWidth / 2, my = p.y + p.el.offsetHeight / 2;
        if (mx > L.bx && mx < L.bx + W * L.k && my > L.by && my < L.by + H * L.k) miss(p); else back(p);
      });
      area.addEventListener('pointercancel', (e) => { if (drag && e.pointerId === drag.id) { const { p } = drag; drag = null; p.el.classList.remove('drag'); back(p); } });
      area.addEventListener('click', (e) => {
        const cell = e.target.closest('.pz-cell');
        if (cell) { if (sel) { const p = sel; if (Number(cell.dataset.cell) === p.k) place(p); else { select(null); miss(p); } } return; }
        const b = e.target.closest('.pz-piece'); if (b && e.detail === 0) { const p = pieces[Number(b.dataset.k)]; if (!p.placed) select(sel === p ? null : p); }   // Tastatur / Fernbedienung
      });
      help.onclick = () => {
        const p = sel || order.find((q) => !q.placed); if (!p) return;
        select(p); const c = cells.children[p.k]; c.classList.remove('hint'); void c.offsetWidth; c.classList.add('hint');
        timers.push(setTimeout(() => c.classList.remove('hint'), 3500)); api.track('hints', 1); api.say('Dieses Teil gehört dorthin, wo es leuchtet.');
      };
      stage.querySelector('.pz-end').addEventListener('click', (e) => { const b = e.target.closest('[data-pz]'); if (!b) return; api.sfx('click'); if (b.dataset.pz === 'again') api.restart(); else api.exit(); });

      if (ro) ro.disconnect(); ro = new ResizeObserver(layout); ro.observe(area); layout();
      repeatText = 'Zieh die Teile auf das blasse Bild.'; api.say(repeatText);
      if (document.documentElement.classList.contains('tv')) order[0].el.focus();
    }

    compose(p0).then((cv) => { if (!dead) { pic.cv = cv; choose(); } }).catch(() => { if (!dead) { toast('Das Bild lässt sich gerade nicht laden.'); api.exit(); } });
    return { destroy() { dead = true; if (ro) ro.disconnect(); timers.forEach(clearTimeout); }, repeat() { api.say(repeatText); } };
  }

  const cover = (() => {
    const sq = (x, y, c) => `<rect x="${x}" y="${y}" width="70" height="70" fill="${c}"/>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="640" height="360"><rect width="320" height="180" fill="#e0f2f1"/><g stroke="#fff" stroke-width="3">${sq(70, 20, '#ef5350')}${sq(140, 20, '#ffca28')}${sq(70, 90, '#42a5f5')}<circle cx="140" cy="55" r="13" fill="#ef5350"/><circle cx="105" cy="90" r="13" fill="#42a5f5"/><g transform="rotate(14 215 130)">${sq(178, 96, '#66bb6a')}<circle cx="178" cy="131" r="13" fill="#66bb6a"/></g></g></svg>`);
  })();

  GameKit.register({
    id: 'puzzle', title: 'Mein Puzzle', emoji: '🧩', color: '#26a69a', endless: true, noStars: true, cover,
    short: 'Such dir ein Bild aus und puzzle es.',
    about: 'Such dir ein Bild aus und puzzle es. Deine selbst ausgemalten Bilder sind auch dabei.',
    chooseSay: 'Tippe auf ein Bild.',
    doing: 'puzzelt', choosing: 'sucht ein Puzzle aus',
    worlds: [{ name: 'Puzzle', emoji: '🧩', levels: 1 }],
    renderPicker, play,
    insights(a) { return a.m.puzzles ? [`🧩 ${a.m.puzzles} ${a.m.puzzles === 1 ? 'Puzzle' : 'Puzzles'} fertig, das größte mit ${a.m.maxPieces} Teilen`] : []; },
  });
})();
