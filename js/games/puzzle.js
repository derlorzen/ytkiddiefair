/* Kinderkino – Puzzle aus den eigenen, im Malbuch ausgemalten Bildern (6 bis 24 Teile).
 * Ziehen oder antippen: Teil antippen, dann den Platz antippen (geht auch mit der Fernbedienung).
 * Falsch abgelegte Teile wandern zurück, nichts geht verloren. */
'use strict';

(() => {
  const SIZES = [6, 9, 12, 16, 20, 24];
  const GRID = { 6: [3, 2], 9: [3, 3], 12: [4, 3], 16: [4, 4], 20: [5, 4], 24: [6, 4] };   // lange × kurze Seite

  /* ---------- Bilder: nur wirklich ausgemalte ---------- */
  /** Farben + Linien zu einem Bild zusammensetzen. null, wenn nichts gemalt wurde. */
  async function compose(p) {
    const { DB, S, loadImg, srcOf } = MalBilder;
    const blob = await DB.get(p.id); if (!blob) return null;
    const url = URL.createObjectURL(blob);
    try {
      const col = await loadImg(url);
      const t = document.createElement('canvas'); t.width = t.height = 80; const tg = t.getContext('2d', { willReadFrequently: true });
      tg.fillStyle = '#fff'; tg.fillRect(0, 0, 80, 80); tg.drawImage(col, 0, 0, 80, 80);
      const q = tg.getImageData(0, 0, 80, 80).data; let painted = 0;
      for (let j = 0; j < q.length; j += 4) if (Math.min(q[j], q[j + 1], q[j + 2]) < 235) painted++;
      if (painted < 25) return null;
      const line = await loadImg(await srcOf(p));
      const k = Math.min(S / line.width, S / line.height), w = Math.round(line.width * k), h = Math.round(line.height * k);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(col, -Math.round((S - w) / 2), -Math.round((S - h) / 2), S, S);
      // Weiß gebliebenes Papier bekommt einen zarten Verlauf, sonst sähen viele Teile gleich aus
      const im = g.getImageData(0, 0, w, h), d = im.data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const j = (y * w + x) * 4; if (d[j] < 250 || d[j + 1] < 250 || d[j + 2] < 250) continue;
        const u = x / w, v = y / h; d[j] = 255 - 60 * v; d[j + 1] = 246 - 34 * u; d[j + 2] = 205 + 48 * v * (1 - u) + 40 * u;
      }
      g.putImageData(im, 0, 0);
      g.globalCompositeOperation = 'multiply'; g.drawImage(line, 0, 0, w, h);
      return cv;
    } finally { URL.revokeObjectURL(url); }
  }
  async function painted() {
    const out = [];
    for (const p of MalBilder.pictures()) { try { const cv = await compose(p); if (cv) out.push({ id: p.id, name: p.name, emoji: p.emoji, cv }); } catch { /* Bild fehlt gerade (offline) */ } }
    return out;
  }

  let list = [], loadNo = 0;
  function renderPicker(stage) {
    const g = GameKit.current, no = ++loadNo;
    stage.className = 'game-stage select mal-pick';
    if (!stage.querySelector('.pz-pick')) stage.innerHTML = '<div class="pz-pick"><p class="pz-load">🧩</p></div>';
    painted().then((l) => {
      if (no !== loadNo || GameKit.current !== g || GameKit.mode !== 'select' || screen !== 'game') return;
      list = l;
      if (!l.length) {
        stage.innerHTML = '<div class="pz-pick pz-empty"><div>🎨 ➡️ 🧩</div><p>Mal zuerst ein Bild im Malbuch aus. Dann wird daraus ein Puzzle.</p><button class="btn big primary" data-pz="malen">🎨 Zum Malbuch</button></div>';
        stage.querySelector('[data-pz]').onclick = () => { sfx('click'); GameKit.openGame('malen'); };
        if ((settings.gamesOff || []).includes('malen')) stage.querySelector('[data-pz]').hidden = true;
        say('Mal zuerst ein Bild im Malbuch aus. Dann wird daraus ein Puzzle.'); return;
      }
      g.worlds = l.map((p) => ({ name: p.name, emoji: p.emoji, levels: 1 }));
      stage.innerHTML = `<div class="pz-pick mal-grid">${l.map((p, k) => `<button class="mal-card pz-card" data-lvl="${k}" aria-label="${esc(p.name)}"><span class="mal-thumb"></span><b>${p.emoji} ${esc(p.name)}</b></button>`).join('')}</div>`;
      stage.querySelectorAll('.pz-card .mal-thumb').forEach((el, k) => { const c = document.createElement('canvas'); const s = 300 / Math.max(l[k].cv.width, l[k].cv.height); c.width = l[k].cv.width * s; c.height = l[k].cv.height * s; c.getContext('2d').drawImage(l[k].cv, 0, 0, c.width, c.height); el.appendChild(c); });
      const first = stage.querySelector('.mal-card');
      if (first && document.documentElement.classList.contains('tv')) first.focus();
    });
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
    const pic = list[i];
    if (!pic) { stage.innerHTML = '<p class="pz-load">🧩</p>'; const t = setTimeout(() => api.exit(), 50); return { destroy() { clearTimeout(t); } }; }
    let dead = false, ro = null, repeatText = 'Wie viele Teile soll dein Puzzle haben?', timers = [];
    const wide = pic.cv.width >= pic.cv.height;
    const dims = (n) => (wide ? GRID[n] : [GRID[n][1], GRID[n][0]]);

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
        if (Math.abs(p.x - hx) < cw * L.k * 0.45 && Math.abs(p.y - hy) < ch * L.k * 0.45) return place(p);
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

    choose();
    return { destroy() { dead = true; if (ro) ro.disconnect(); timers.forEach(clearTimeout); }, repeat() { api.say(repeatText); } };
  }

  const cover = (() => {
    const sq = (x, y, c) => `<rect x="${x}" y="${y}" width="70" height="70" fill="${c}"/>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="640" height="360"><rect width="320" height="180" fill="#e0f2f1"/><g stroke="#fff" stroke-width="3">${sq(70, 20, '#ef5350')}${sq(140, 20, '#ffca28')}${sq(70, 90, '#42a5f5')}<circle cx="140" cy="55" r="13" fill="#ef5350"/><circle cx="105" cy="90" r="13" fill="#42a5f5"/><g transform="rotate(14 215 130)">${sq(178, 96, '#66bb6a')}<circle cx="178" cy="131" r="13" fill="#66bb6a"/></g></g></svg>`);
  })();

  GameKit.register({
    id: 'puzzle', title: 'Mein Puzzle', emoji: '🧩', color: '#26a69a', endless: true, noStars: true, cover,
    short: 'Deine ausgemalten Bilder werden zum Puzzle.',
    about: 'Aus deinen ausgemalten Bildern wird ein Puzzle.',
    chooseSay: 'Tippe auf ein Bild.',
    doing: 'puzzelt', choosing: 'sucht ein Puzzle aus',
    worlds: [{ name: 'Puzzle', emoji: '🧩', levels: 1 }],
    renderPicker, play,
    insights(a) { return a.m.puzzles ? [`🧩 ${a.m.puzzles} ${a.m.puzzles === 1 ? 'Puzzle' : 'Puzzles'} fertig, das größte mit ${a.m.maxPieces} Teilen`] : []; },
  });
})();
