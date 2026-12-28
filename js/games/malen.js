/* Kinderkino – Malbuch: Bilder frei auswählen und ausmalen. Keine Level, keine Sterne.
 * Farbeimer füllt eine Fläche, Pinsel malt frei. Die Linien liegen immer oben drauf.
 * Jedes Bild wird automatisch auf dem Gerät gespeichert (IndexedDB) und kann später weitergemalt werden.
 * Eltern können eigene Ausmalbilder hochladen (Elternbereich → Spiele); die liegen bei den Familien-Clips (cat „malbild“). */
'use strict';

(() => {
  const S = 800;   // innere Bildgröße in Pixeln
  const COLORS = ['#e53935', '#fb8c00', '#fdd835', '#7cb342', '#2e7d32', '#4fc3f7', '#1e88e5', '#3949ab', '#8e24aa', '#f06292',
    '#8d6e63', '#5d4037', '#ffccbc', '#bdbdbd', '#424242', '#ffffff', 'rainbow'];
  const NAMES = { '#e53935': 'Rot', '#fb8c00': 'Orange', '#fdd835': 'Gelb', '#7cb342': 'Hellgrün', '#2e7d32': 'Dunkelgrün', '#4fc3f7': 'Hellblau',
    '#1e88e5': 'Blau', '#3949ab': 'Dunkelblau', '#8e24aa': 'Lila', '#f06292': 'Rosa', '#8d6e63': 'Hellbraun', '#5d4037': 'Braun',
    '#ffccbc': 'Hautfarbe', '#bdbdbd': 'Grau', '#424242': 'Schwarz', '#ffffff': 'Weiß', rainbow: 'Regenbogen' };

  /* ---------- Speicher (IndexedDB) ---------- */
  const DB = {
    db: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((ok, no) => {
        const r = indexedDB.open('kk-malen', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('pics');
        r.onsuccess = () => { this.db = r.result; ok(this.db); };
        r.onerror = () => no(r.error);
      });
    },
    async op(mode, fn) {
      const db = await this.open();
      return new Promise((ok, no) => { const t = db.transaction('pics', mode); const q = fn(t.objectStore('pics')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); });
    },
    get(k) { return this.op('readonly', (s) => s.get(k)).catch(() => null); },
    put(k, v) { return this.op('readwrite', (s) => s.put(v, k)).catch(() => {}); },
    del(k) { return this.op('readwrite', (s) => s.delete(k)).catch(() => {}); },
  };
  const thumbs = new Map();   // id → blob-URL des gemalten Bildes
  async function thumb(id) {
    if (thumbs.has(id)) return thumbs.get(id);
    const b = await DB.get(id); const u = b ? URL.createObjectURL(b) : '';
    thumbs.set(id, u); return u;
  }

  /* ---------- Bilder: eigene Motive + Bilder der Eltern ---------- */
  function pictures() {
    const own = MalMotive.list.map((m) => ({ id: m.id, name: m.name, emoji: m.emoji, src: MalMotive.url(m, S), thumb: MalMotive.url(m, 240) }));
    const fam = (window.Clips ? Clips.of('malbild') : []).map((c, i) => ({ id: 'c-' + c.id, name: c.text || 'Eigenes Bild ' + (i + 1), emoji: '🖼️', clip: c }));
    return [...fam, ...own];
  }
  async function srcOf(p) { return p.src || (p.clip ? Clips.blobUrl(p.clip) : ''); }
  const loadImg = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Bild lädt nicht')); i.src = src; });

  window.MalBilder = { DB, S, pictures, srcOf, loadImg };   // für das Puzzle

  /* ---------- Bildauswahl ---------- */
  let list = [];
  function renderPicker(stage, start) {
    list = pictures();
    GameKit.current.worlds = list.map((p) => ({ name: p.name, emoji: p.emoji, levels: 1 }));
    stage.className = 'game-stage select mal-pick';
    stage.innerHTML = `<div class="mal-grid">${list.map((p, k) => `<button class="mal-card" data-lvl="${k}" aria-label="${esc(p.name)}">
        <span class="mal-thumb"><img class="mal-col" alt="" hidden><img class="mal-line" alt="" ${p.thumb ? `src="${p.thumb}"` : ''} draggable="false"></span>
        <b>${p.emoji} ${esc(p.name)}</b></button>`).join('')}</div>`;
    stage.querySelectorAll('.mal-card').forEach(async (el, k) => {
      const p = list[k];
      if (!p.thumb) { try { el.querySelector('.mal-line').src = await srcOf(p); } catch { /* offline */ } }
      const u = await thumb(p.id); if (u) { const c = el.querySelector('.mal-col'); c.src = u; c.hidden = false; }
    });
    const first = stage.querySelector('.mal-card');
    if (first && document.documentElement.classList.contains('tv')) setTimeout(() => first.focus(), 30);
  }

  /* ---------- Malen ---------- */
  function play(stage, i, api) {
    const p = list[i] || pictures()[i];
    if (!p) { api.exit(); return {}; }
    stage.innerHTML = `<div class="mal-wrap"><div class="mal-paper"><canvas class="mal-color" width="${S}" height="${S}"></canvas><canvas class="mal-lines" width="${S}" height="${S}"></canvas></div></div>
      <div class="mal-tools">
        <div class="mal-modes">
          <button class="mal-tool on" data-tool="fill" aria-label="Farbeimer">🪣</button>
          <button class="mal-tool" data-tool="brush" aria-label="Pinsel">🖌️</button>
          <button class="mal-tool" data-act="undo" aria-label="Zurück">↩️</button>
          <button class="mal-tool" data-act="clear" aria-label="Neu anfangen">🧽</button>
          <button class="mal-tool done" data-act="done" aria-label="Fertig">✅</button>
        </div>
        <div class="mal-colors">${COLORS.map((c, k) => `<button class="mal-swatch ${k === 0 ? 'on' : ''} ${c === 'rainbow' ? 'rainbow' : ''}" data-color="${c}" style="--c:${c}" aria-label="${NAMES[c]}"></button>`).join('')}</div>
      </div>`;
    const cvC = stage.querySelector('.mal-color'), cvL = stage.querySelector('.mal-lines');
    const gC = cvC.getContext('2d', { willReadFrequently: true }), gL = cvL.getContext('2d');
    let wall = null;          // 1 = Linie (Grenze für den Farbeimer)
    let tool = 'fill', color = COLORS[0], hue = 0, dead = false;
    const undo = [];
    gC.fillStyle = '#fff'; gC.fillRect(0, 0, S, S);

    const fitPaper = () => {
      const wrap = stage.querySelector('.mal-wrap'); if (!wrap) return;
      const s = Math.max(120, Math.min(wrap.clientWidth, wrap.clientHeight) - 8);
      stage.querySelector('.mal-paper').style.width = stage.querySelector('.mal-paper').style.height = s + 'px';
    };
    const ro = new ResizeObserver(fitPaper); ro.observe(stage.querySelector('.mal-wrap')); fitPaper();

    // Linienbild laden: dunkle Pixel werden Linien (oben) und Grenzen (für den Farbeimer)
    (async () => {
      try {
        const img = await loadImg(await srcOf(p)); if (dead) return;
        const t = document.createElement('canvas'); t.width = t.height = S; const g = t.getContext('2d', { willReadFrequently: true });
        g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
        const k = Math.min(S / img.width, S / img.height); const w = img.width * k, h = img.height * k;
        g.drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
        const src = g.getImageData(0, 0, S, S).data;
        const out = gL.createImageData(S, S), o = out.data; wall = new Uint8Array(S * S);
        for (let j = 0, n = S * S; j < n; j++) {
          const l = 0.3 * src[j * 4] + 0.59 * src[j * 4 + 1] + 0.11 * src[j * 4 + 2];
          if (l < 150) wall[j] = 1;
          const a = l > 235 ? 0 : Math.min(255, (255 - l) * 1.3);
          o[j * 4] = o[j * 4 + 1] = o[j * 4 + 2] = 34; o[j * 4 + 3] = a;
        }
        gL.putImageData(out, 0, 0);
        const saved = await DB.get(p.id);
        if (saved && !dead) { const im = await loadImg(URL.createObjectURL(saved)); gC.drawImage(im, 0, 0, S, S); }
        stage.classList.add('ready');
      } catch (e) { console.warn(e); toast('Das Bild lässt sich gerade nicht laden.'); }
    })();

    const pos = (e) => { const r = cvL.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * S, (e.clientY - r.top) / r.height * S]; };
    const snap = () => { undo.push(gC.getImageData(0, 0, S, S)); if (undo.length > 12) undo.shift(); };
    let saveT = 0;
    const saveSoon = () => {
      clearTimeout(saveT);
      saveT = setTimeout(() => cvC.toBlob((b) => { if (!b) return; DB.put(p.id, b); const old = thumbs.get(p.id); if (old) URL.revokeObjectURL(old); thumbs.delete(p.id); }, 'image/png'), 700);
    };
    const curColor = () => (color === 'rainbow' ? `hsl(${(hue = (hue + 37) % 360)} 85% 58%)` : color);
    const rgb = (c) => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return x.getImageData(0, 0, 1, 1).data; };

    /** Farbeimer: zusammenhängende Fläche ohne Linien füllen, etwas unter die Linien ausdehnen (keine weißen Ränder). */
    function fill(x, y) {
      if (!wall) return;
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || y < 0 || x >= S || y >= S) return;
      let seed = y * S + x;
      if (wall[seed]) {   // auf eine Linie getippt: nächste freie Stelle in der Nähe
        let best = -1;
        for (let r = 1; r <= 8 && best < 0; r++) for (let dy = -r; dy <= r && best < 0; dy++) for (let dx = -r; dx <= r; dx++) {
          const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= S || yy >= S) continue;
          if (!wall[yy * S + xx]) { best = yy * S + xx; break; }
        }
        if (best < 0) return; seed = best;
      }
      const reg = new Uint8Array(S * S); const stack = [seed]; reg[seed] = 1;
      while (stack.length) {
        const j = stack.pop(); const jx = j % S;
        if (jx > 0 && !reg[j - 1] && !wall[j - 1]) { reg[j - 1] = 1; stack.push(j - 1); }
        if (jx < S - 1 && !reg[j + 1] && !wall[j + 1]) { reg[j + 1] = 1; stack.push(j + 1); }
        if (j >= S && !reg[j - S] && !wall[j - S]) { reg[j - S] = 1; stack.push(j - S); }
        if (j < S * S - S && !reg[j + S] && !wall[j + S]) { reg[j + S] = 1; stack.push(j + S); }
      }
      for (let it = 0; it < 3; it++) {   // unter die Linien wachsen
        const add = [];
        for (let j = S; j < S * S - S; j++) if (!reg[j] && wall[j] && (reg[j - 1] || reg[j + 1] || reg[j - S] || reg[j + S])) add.push(j);
        add.forEach((j) => { reg[j] = 1; });
      }
      snap();
      const [r, g, b] = rgb(curColor());
      const img = gC.getImageData(0, 0, S, S), d = img.data;
      for (let j = 0, n = S * S; j < n; j++) if (reg[j]) { d[j * 4] = r; d[j * 4 + 1] = g; d[j * 4 + 2] = b; d[j * 4 + 3] = 255; }
      gC.putImageData(img, 0, 0);
      api.sfx('gem'); saveSoon();
    }

    let drawing = null;
    const down = (e) => {
      if (dead || !wall) return;
      e.preventDefault();
      const [x, y] = pos(e);
      if (tool === 'fill') return fill(x, y);
      snap(); drawing = { x, y, id: e.pointerId };
      try { cvL.setPointerCapture(e.pointerId); } catch { /* egal */ }
      gC.fillStyle = curColor(); gC.beginPath(); gC.arc(x, y, 11, 0, Math.PI * 2); gC.fill();
    };
    const move = (e) => {
      if (!drawing || e.pointerId !== drawing.id) return;
      const [x, y] = pos(e);
      gC.strokeStyle = curColor(); gC.lineWidth = 22; gC.lineCap = gC.lineJoin = 'round';
      gC.beginPath(); gC.moveTo(drawing.x, drawing.y); gC.lineTo(x, y); gC.stroke();
      drawing.x = x; drawing.y = y;
    };
    const up = () => { if (drawing) { drawing = null; saveSoon(); } };
    cvL.addEventListener('pointerdown', down); cvL.addEventListener('pointermove', move);
    cvL.addEventListener('pointerup', up); cvL.addEventListener('pointercancel', up);

    stage.querySelector('.mal-tools').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.color) {
        color = b.dataset.color;
        stage.querySelectorAll('.mal-swatch').forEach((x) => x.classList.toggle('on', x === b));
        api.sfx('click'); api.say(NAMES[color]); return;
      }
      if (b.dataset.tool) {
        tool = b.dataset.tool;
        stage.querySelectorAll('[data-tool]').forEach((x) => x.classList.toggle('on', x === b));
        api.sfx('click'); api.say(tool === 'fill' ? 'Farbeimer. Tippe in eine Fläche.' : 'Pinsel. Male mit dem Finger.'); return;
      }
      if (b.dataset.act === 'undo') { const u = undo.pop(); if (u) { gC.putImageData(u, 0, 0); saveSoon(); api.sfx('click'); } return; }
      if (b.dataset.act === 'clear') {
        snap(); gC.fillStyle = '#fff'; gC.fillRect(0, 0, S, S); saveSoon();
        api.say('Alles wieder weiß. Wenn du das nicht wolltest, tippe auf den Pfeil zurück.'); return;
      }
      if (b.dataset.act === 'done') {
        clearTimeout(saveT); cvC.toBlob((bl) => { if (bl) { DB.put(p.id, bl); thumbs.delete(p.id); } }, 'image/png');
        api.sfx('win'); if (window.Fx) Fx.confetti(70);
        const line = pick(['Wow, das ist ein schönes Bild!', 'Toll gemalt!', 'Das sieht super aus!', 'So schöne Farben!']);
        if (window.Clips) Clips.play('praise', { gap: 0, then: () => api.say(line) }); else api.say(line);
        setTimeout(() => { if (!dead) api.exit(); }, 3200);
        api.roundOver();
      }
    });

    api.say(p.name + '. Such dir eine Farbe aus und tippe in das Bild.');
    return {
      destroy() { dead = true; ro.disconnect(); clearTimeout(saveT); cvC.toBlob((b) => { if (b) { DB.put(p.id, b); thumbs.delete(p.id); } }, 'image/png'); },
    };
  }

  GameKit.register({
    id: 'malen', title: 'Malbuch', emoji: '🎨', color: '#ec407a', endless: true, noStars: true,
    cover: MalMotive.url(MalMotive.list[0], 240),
    short: 'Bilder aussuchen und bunt ausmalen.',
    about: 'Such dir ein Bild aus und mal es bunt an.',
    chooseSay: 'Tippe auf ein Bild.',
    worlds: [{ name: 'Bilder', emoji: '🎨', levels: 1 }],
    renderPicker, play,
  });

  /* ---------- Elternbereich: eigene Ausmalbilder hochladen ---------- */

  /** Foto oder Bild in eine Ausmal-Vorlage verwandeln: schwarze Linien auf Weiß (PNG). */
  async function toLineArt(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImg(url);
      const k = Math.min(1, S / Math.max(img.width, img.height));
      const w = Math.round(img.width * k), h = Math.round(img.height * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h); const px = d.data; const n = w * h;
      const L = new Float32Array(n);
      for (let j = 0; j < n; j++) L[j] = 0.3 * px[j * 4] + 0.59 * px[j * 4 + 1] + 0.11 * px[j * 4 + 2];
      // Durchschnitt der Umgebung (Integralbild) → gleicht Schatten und ungleiches Licht bei Fotos aus
      const I = new Float64Array((w + 1) * (h + 1));
      for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += L[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
      const R = Math.max(8, Math.round(Math.max(w, h) / 50));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
        const mean = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
        const j = y * w + x; const dark = L[j] < 70 || L[j] < mean * 0.82 - 4;
        const v = dark ? 20 : 255; px[j * 4] = px[j * 4 + 1] = px[j * 4 + 2] = v; px[j * 4 + 3] = 255;
      }
      g.putImageData(d, 0, 0);
      return await new Promise((ok) => c.toBlob(ok, 'image/png'));
    } finally { URL.revokeObjectURL(url); }
  }

  /** pdf.js erst laden, wenn wirklich eine PDF kommt (groß, wird sonst nicht gebraucht). */
  let pdfjsP = null;
  function pdfjs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    return pdfjsP || (pdfjsP = new Promise((ok, no) => {
      const sc = document.createElement('script'); sc.src = 'vendor/pdfjs/pdf.min.js';
      sc.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js'; ok(pdfjsLib); };
      sc.onerror = () => { pdfjsP = null; no(new Error('PDF-Leser lädt nicht')); };
      document.head.appendChild(sc);
    }));
  }
  const MAX_PAGES = 20;
  /** Jede PDF-Seite als Bild (Blob), längste Seite ca. 1400 px. */
  async function pdfPages(file, onPage) {
    const lib = await pdfjs();
    const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const n = Math.min(doc.numPages, MAX_PAGES); const out = [];
    for (let i = 1; i <= n; i++) {
      if (onPage) onPage(i, n);
      const page = await doc.getPage(i);
      const v1 = page.getViewport({ scale: 1 }); const vp = page.getViewport({ scale: 1400 / Math.max(v1.width, v1.height) });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: g, viewport: vp }).promise;
      out.push(await new Promise((ok) => c.toBlob(ok, 'image/png')));
      page.cleanup();
    }
    doc.destroy();
    return { pages: out, total: doc.numPages };
  }
  const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');

  async function upload(file, name) {
    if (!window.Sync || !Sync.loggedIn) { toast('Dafür braucht es ein Elternkonto (Elternbereich → Konto).', 4000); return; }
    const png = await toLineArt(file);
    const fd = new FormData();
    fd.append('owner', Sync.ownerId); fd.append('cat', 'malbild'); fd.append('kind', 'image');
    fd.append('text', String(name || file.name || 'Eigenes Bild').replace(/\.[a-z0-9]+$/i, '').slice(0, 60));
    fd.append('by', (Sync.displayName || '').slice(0, 60));
    fd.append('file', png, 'malbild.png');
    await Sync.pb.collection('clips').create(fd);
  }

  window.MalParent = {
    html() {
      const mine = window.Clips ? Clips.of('malbild') : [];
      return `<h2>🎨 Eigene Ausmalbilder</h2>
        <p class="hint">Ein Foto von einer Ausmalvorlage, eine Bilddatei oder eine PDF hochladen (jede Seite wird ein eigenes Bild) – Kinderkino macht daraus schwarze Linien zum Ausmalen.
          Am besten klappt es mit klaren, dunklen Umrissen auf hellem Papier. Nur eure Familie sieht die Bilder.</p>
        ${window.Native && Native.available && Native.status && Native.status.version && Native.status.version < '1.5'
          ? `<p class="attention-text">In dieser App-Version (${esc(Native.status.version)}) öffnet sich beim Hochladen keine Bildauswahl. Bitte die App aktualisieren: im Browser <b>${esc(location.host)}/kinderkino-${APK_VERSION}.apk</b> öffnen – oder das Bild im Browser hochladen.</p>` : ''}
        ${Sync.loggedIn ? `<label class="btn primary mal-up">📷 Bild oder PDF hochladen<input type="file" accept="image/*,application/pdf,.pdf" data-malup hidden></label>` : '<p class="hint">Dafür braucht es ein Elternkonto.</p>'}
        ${mine.length ? `<div class="mal-own">${mine.map((c) => `<span class="mal-own-item" data-clip="${esc(c.id)}"><img alt="" data-malthumb="${esc(c.id)}"><small>${esc(c.text || '')}</small>
          <span class="mal-own-btns"><button class="btn small" data-act="mal-rot" aria-label="Drehen">↻ Drehen</button>
          <button class="btn ghost small" data-act="mal-del" aria-label="Löschen">🗑️</button></span></span>`).join('')}</div>` : ''}`;
    },
    render() {
      const el = $('#mal-panel'); if (!el) return;
      el.innerHTML = this.html();
      el.querySelectorAll('[data-malthumb]').forEach(async (im) => { const c = Clips.list.find((x) => x.id === im.dataset.malthumb); if (c) try { im.src = await Clips.blobUrl(c); } catch { /* offline */ } });
    },
    async onFile(input) {
      const f = input.files && input.files[0]; if (!f) return;
      const lab = input.closest('label'); if (lab) lab.classList.add('busy');
      try {
        if (isPdf(f)) {
          const base = String(f.name || 'PDF').replace(/\.pdf$/i, '');
          const { pages, total } = await pdfPages(f, (i, n) => { if (lab) lab.dataset.busy = `Seite ${i} von ${n} …`; });
          for (let i = 0; i < pages.length; i++) {
            if (lab) lab.dataset.busy = `Lade hoch ${i + 1} von ${pages.length} …`;
            await upload(pages[i], pages.length > 1 ? `${base.slice(0, 48)} – Seite ${i + 1}` : base);
          }
          toast(pages.length === 1 ? 'Ausmalbild ist da 🎨' : `${pages.length} Ausmalbilder sind da 🎨` + (total > pages.length ? ` (nur die ersten ${MAX_PAGES} Seiten)` : ''), 4000);
        } else { await upload(f); toast('Ausmalbild ist da 🎨'); }
      } catch (e) { toast('Hochladen hat nicht geklappt: ' + e.message, 4000); }
      if (lab) { lab.classList.remove('busy'); delete lab.dataset.busy; }
      await Clips.refresh(true);
      input.value = ''; this.render();
    },
    /** Um 90° im Uhrzeigersinn drehen. Neue Aufnahme statt Änderung, damit alle Geräte die neue Datei laden. */
    async rotate(id, btn) {
      const c = Clips.list.find((x) => x.id === id); if (!c) return;
      if (btn) btn.disabled = true;
      try {
        const img = await loadImg(await Clips.blobUrl(c));
        const cv = document.createElement('canvas'); cv.width = img.height; cv.height = img.width;
        const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
        g.translate(cv.width, 0); g.rotate(Math.PI / 2); g.drawImage(img, 0, 0);
        const png = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
        const fd = new FormData();
        fd.append('owner', Sync.ownerId); fd.append('cat', 'malbild'); fd.append('kind', 'image');
        fd.append('text', c.text || ''); fd.append('by', c.by || ''); fd.append('file', png, 'malbild.png');
        await Sync.pb.collection('clips').create(fd);
        await Sync.pb.collection('clips').delete(id);
        await DB.del('c-' + id);   // angefangenes Ausmalen passt nicht mehr zur gedrehten Vorlage
        await Clips.refresh(true);
      } catch (e) { toast('Drehen hat nicht geklappt: ' + e.message, 4000); }
      this.render();
    },
    async del(id) {
      if (!confirm('Dieses Ausmalbild löschen?')) return;
      try { await Sync.pb.collection('clips').delete(id); await DB.del('c-' + id); await Clips.refresh(true); } catch (e) { toast('Löschen hat nicht geklappt: ' + e.message); }
      this.render();
    },
    toLineArt,
  };
})();
