/* Kinderkino – Aufnahme-Ecke: Eltern nehmen kurze Video- oder Sprachclips auf („Super gemacht!“),
 * die im Spiel und bei Belohnungen in einer runden Blase abgespielt werden.
 * Gespeichert geschützt im Familienkonto (PocketBase, protected file), auf dem Gerät zwischengespeichert. */
'use strict';

const CLIP_CATS = [
  { cat: 'praise', icon: '⭐', name: 'Lob', when: 'Level geschafft, Spielrunde vorbei',
    ideas: ['Super gemacht!', 'Wow, das war richtig!', 'Klasse, ich bin stolz auf dich!', 'Spitze! Weiter so!', 'Bravo, geschafft!'] },
  { cat: 'record', icon: '🏅', name: 'Rekord', when: 'neuer Rekord in Klotzkiste und Eulen-Wache',
    ideas: ['Neuer Rekord! Unglaublich!', 'Wahnsinn, so viele Sterne!'] },
  { cat: 'tryagain', icon: '💪', name: 'Mut machen', when: 'wenn es nicht geklappt hat',
    ideas: ['Fast! Probier’s nochmal.', 'Macht nichts, gleich klappt es.', 'Du schaffst das!'] },
  { cat: 'task', icon: '🧸', name: 'Aufgabe erledigt', when: 'wenn du eine Aufgabe bestätigst',
    ideas: ['Super, die Aufgabe ist geschafft! Danke!', 'Toll geholfen!'] },
  { cat: 'hello', icon: '👋', name: 'Begrüßung', when: 'beim ersten Spielen am Tag',
    ideas: ['Hallo! Schön, dass du da bist. Viel Spaß!'] },
  { cat: 'warn', icon: '⏳', name: 'Gleich ist Schluss', when: 'Vorwarnung kurz vor Ende der Zeit (Sanftes Ende)',
    ideas: ['Noch fünf Minuten, dann ist Schluss für heute.', 'Gleich ist die Zeit um – such dir schon mal das letzte Video aus.'] },
  { cat: 'lastone', icon: '🌙', name: 'Letztes Mal', when: 'Zeit um – das laufende Video oder die Runde darf noch zu Ende',
    ideas: ['Das ist das letzte Video für heute.', 'Die Runde noch, dann machen wir Schluss.'] },
  { cat: 'timeup', icon: '⏰', name: 'Zeit ist um', when: 'wenn die Zeit für heute aufgebraucht ist',
    ideas: ['Die Zeit ist um. Toll gemacht heute!', 'Schluss für heute – komm, wir machen noch die Ruhe-Ecke.'] },
  { cat: 'night', icon: '🌙', name: 'Gute Nacht', when: 'wenn die Schlafenszeit beginnt',
    ideas: ['Gute Nacht, schlaf schön!'] },
];

const Clips = {
  list: store.get('kk.clips', []),          // [{id, cat, text, by, kind, file, created}]
  _at: 0,
  _urls: new Map(),                         // id → blob-URL
  _last: {},                                // cat → Zeitpunkt (nicht zu oft dasselbe)
  CACHE: 'kk-clips-v1',

  get on() { return settings.parentClips !== false; },
  of(cat) { return this.list.filter((c) => c.cat === cat); },

  /** Liste vom Server holen und die Dateien im Hintergrund vorladen. */
  async refresh(force = false) {
    if (!window.Sync || !Sync.loggedIn) return;
    if (!force && Date.now() - this._at < 5 * 60_000) return;
    this._at = Date.now();
    try {
      const rows = await Sync.pb.collection('clips').getFullList({ sort: 'created' });
      this.list = rows.map((r) => ({ id: r.id, cat: r.cat, text: r.text, by: r.by, kind: r.kind, file: r.file, created: r.created }));
      store.set('kk.clips', this.list);
      this.prefetch();
    } catch (e) { console.warn('Clips', e); }
  },

  async prefetch() {
    for (const c of this.list) { try { await this.blobUrl(c); } catch { /* später nochmal */ } }
    // Nicht mehr vorhandene Clips aus dem Zwischenspeicher löschen
    try {
      const cache = await caches.open(this.CACHE); const ids = new Set(this.list.map((c) => c.id));
      for (const req of await cache.keys()) { const id = req.url.split('/').pop(); if (!ids.has(id)) cache.delete(req); }
    } catch { /* egal */ }
  },

  async blobUrl(c) {
    if (this._urls.has(c.id)) return this._urls.get(c.id);
    const key = new Request(location.origin + '/kk-clip/' + c.id);
    let cache = null; try { cache = await caches.open(this.CACHE); } catch { /* kein Cache (z. B. privat) */ }
    let res = cache && await cache.match(key);
    if (!res) {
      const token = await Sync.pb.files.getToken();
      const url = Sync.pb.files.getURL({ id: c.id, collectionId: 'clips', collectionName: 'clips' }, c.file, { token });
      const r = await fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const blob = await r.blob();
      if (cache) await cache.put(key, new Response(blob, { headers: { 'Content-Type': blob.type || (c.kind === 'video' ? 'video/webm' : c.kind === 'image' ? 'image/png' : 'audio/webm') } }));
      res = new Response(blob);
    }
    const u = URL.createObjectURL(await res.blob());
    this._urls.set(c.id, u);
    return u;
  },

  /**
   * Passenden Clip abspielen. then() läuft danach (oder sofort, wenn es keinen gibt).
   * Gibt true zurück, wenn ein Clip läuft.
   */
  play(cat, { then, fallback, gap = 40_000 } = {}) {
    const done = () => { if (then) try { then(); } catch (e) { console.warn(e); } };
    let pool = this.on ? this.of(cat) : [];
    if (!pool.length && fallback) { cat = fallback; pool = this.on ? this.of(fallback) : []; }
    if (!pool.length || Date.now() - (this._last[cat] || 0) < gap || !window.Sync || !Sync.loggedIn && !this._urls.size) { done(); return false; }
    // nicht zweimal hintereinander denselben Clip
    const prev = this._last[cat + ':id'];
    const c = pick(pool.length > 1 ? pool.filter((x) => x.id !== prev) : pool);
    this._last[cat] = Date.now(); this._last[cat + ':id'] = c.id;
    this.show(c, done);
    return true;
  },

  async show(c, done) {
    let finished = false;
    const finish = () => { if (finished) return; finished = true; this.hide(); done(); };
    let url;
    try { url = await this.blobUrl(c); } catch { return finish(); }
    this.hide();
    if (window.Speech) Speech.stop();
    const el = document.createElement('div');
    el.className = 'clip-bubble ' + c.kind; el.id = 'clip-bubble';
    el.innerHTML = c.kind === 'video'
      ? `<video playsinline preload="auto"></video><span class="cb-name">${esc(c.by || '')}</span>`
      : `<span class="cb-face">${esc((c.by || '❤').slice(0, 1).toUpperCase())}</span><audio preload="auto"></audio><span class="cb-name">${esc(c.by || '')}</span>`;
    document.body.appendChild(el);
    const media = el.querySelector('video, audio');
    media.src = url;
    if (window.Volume) media.volume = Volume.gain();
    media.onended = finish; media.onerror = finish;
    el.addEventListener('click', finish);
    const guard = setTimeout(finish, 15_000);
    media.addEventListener('ended', () => clearTimeout(guard));
    if (typeof Music !== 'undefined') Music.duck(8000);
    requestAnimationFrame(() => el.classList.add('in'));
    try { await media.play(); } catch { clearTimeout(guard); finish(); }
  },

  hide() {
    const el = $('#clip-bubble'); if (!el) return;
    const m = el.querySelector('video, audio'); if (m) { m.onended = null; m.onerror = null; try { m.pause(); } catch { /* egal */ } }
    el.remove();
  },

  /** Einmal pro Tag (z. B. Begrüßung, Gute Nacht). */
  daily(cat) {
    const k = 'kk.clipDay.' + cat;
    if (store.get(k, '') === todayKey() || !this.of(cat).length || !this.on) return false;
    store.set(k, todayKey());
    return this.play(cat, { gap: 0 });
  },
};
window.Clips = Clips;

/* ================================================================
 * Aufnahme (Elternbereich)
 * ================================================================ */
const Recorder = {
  stream: null, rec: null, chunks: [], blob: null, mime: '', kind: 'video', cat: 'praise', text: '', timer: null, t0: 0,

  pickMime(kind) {
    const list = kind === 'video'
      ? ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
    return list.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  },

  async open(cat, text) {
    this.cat = cat; this.text = text || ''; this.blob = null;
    if (!window.MediaRecorder || !navigator.mediaDevices) return toast('Dieses Gerät kann leider nicht aufnehmen.');
    const m = document.createElement('div'); m.className = 'modal rec-modal'; m.id = 'rec-modal';
    const c = CLIP_CATS.find((x) => x.cat === cat);
    m.innerHTML = `<div class="rec-card">
      <header><b>${c.icon} ${esc(c.name)}</b><button class="btn ghost" data-rec="close" aria-label="Schließen">✕</button></header>
      <div class="rec-say"><small>Sag zum Beispiel:</small>
        <input class="field rec-text" maxlength="120" value="${esc(this.text || c.ideas[0])}" aria-label="Satz">
        <div class="rec-ideas">${c.ideas.map((t) => `<button class="chip small" data-idea="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
      <div class="rec-stage"><video class="rec-live" playsinline muted autoplay></video><video class="rec-play" playsinline hidden></video>
        <div class="rec-audio" hidden>🎙️</div><div class="rec-count" hidden></div></div>
      <div class="rec-kind" role="radiogroup">
        <button class="chip small ${this.kind === 'video' ? 'active' : ''}" data-kind="video">🎥 Video</button>
        <button class="chip small ${this.kind === 'audio' ? 'active' : ''}" data-kind="audio">🎙️ Nur Ton</button></div>
      <div class="rec-ctl">
        <button class="rec-btn" data-rec="start" aria-label="Aufnahme starten"><i></i></button>
        <div class="rec-after" hidden><button class="btn" data-rec="again">↻ Nochmal</button><button class="btn primary" data-rec="save">✔ Speichern</button></div>
      </div>
      <p class="hint rec-hint">Kurz halten (2–5 Sekunden), lächeln und direkt in die Kamera sprechen. Nur eure Familie kann die Aufnahmen sehen.</p>
    </div>`;
    document.body.appendChild(m);
    m.addEventListener('click', (e) => this.onClick(e));
    await this.startPreview();
  },

  async startPreview() {
    this.stopStream();
    const m = $('#rec-modal'); if (!m) return;
    const video = this.kind === 'video';
    // In der Android-App darf Android nur kurz nach einer Eltern-Aktion nach Kamera/Mikrofon fragen
    if (window.Native && Native.available) { try { await Native.call('mediaPermission'); } catch { /* alte App */ } }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: video ? { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } } : false,
      });
    } catch (err) {
      const inApp = window.Native && Native.available;
      toast(inApp
        ? 'Kamera/Mikrofon nicht erlaubt. Bitte in den Android-Einstellungen → Apps → Kinderkino → Berechtigungen Kamera und Mikrofon erlauben.'
        : 'Kamera/Mikrofon nicht erlaubt. Bitte im Browser (Schloss-Symbol neben der Adresse) Kamera und Mikrofon erlauben.', 6000);
      return this.close();
    }
    const live = m.querySelector('.rec-live');
    live.hidden = !video; m.querySelector('.rec-audio').hidden = video; m.querySelector('.rec-play').hidden = true;
    if (video) live.srcObject = this.stream;
    m.querySelector('.rec-btn').hidden = false; m.querySelector('.rec-after').hidden = true;
  },

  start() {
    const m = $('#rec-modal'); if (!m || !this.stream) return;
    this.mime = this.pickMime(this.kind);
    try {
      this.rec = new MediaRecorder(this.stream, { ...(this.mime ? { mimeType: this.mime } : {}), videoBitsPerSecond: 700_000, audioBitsPerSecond: 64_000 });
    } catch { this.rec = new MediaRecorder(this.stream); }
    this.chunks = [];
    this.rec.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
    this.rec.onstop = () => this.stopped();
    this.rec.start(250);
    this.t0 = Date.now();
    const btn = m.querySelector('.rec-btn'); btn.classList.add('on'); btn.dataset.rec = 'stop'; btn.setAttribute('aria-label', 'Aufnahme beenden');
    const cnt = m.querySelector('.rec-count'); cnt.hidden = false;
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      const s = (Date.now() - this.t0) / 1000; cnt.textContent = '● ' + s.toFixed(0) + ' s';
      if (s >= 10) this.stop();
    }, 200);
  },

  stop() { clearInterval(this.timer); if (this.rec && this.rec.state !== 'inactive') this.rec.stop(); },

  stopped() {
    const m = $('#rec-modal'); if (!m) return;
    const type = (this.rec && this.rec.mimeType) || this.mime || (this.kind === 'video' ? 'video/webm' : 'audio/webm');
    this.blob = new Blob(this.chunks, { type: type.split(';')[0] });
    const btn = m.querySelector('.rec-btn'); btn.classList.remove('on'); btn.dataset.rec = 'start'; btn.hidden = true;
    m.querySelector('.rec-count').hidden = true;
    m.querySelector('.rec-after').hidden = false;
    const play = m.querySelector('.rec-play');
    play.hidden = false; m.querySelector('.rec-live').hidden = true; m.querySelector('.rec-audio').hidden = true;
    play.src = URL.createObjectURL(this.blob); play.controls = true;
    if (this.kind === 'audio') play.classList.add('audio-only'); else play.classList.remove('audio-only');
    play.play().catch(() => {});
  },

  async save() {
    const m = $('#rec-modal'); if (!m || !this.blob) return;
    if (this.blob.size < 2000) return toast('Die Aufnahme ist leer – bitte nochmal.');
    const btn = m.querySelector('[data-rec="save"]'); btn.disabled = true; btn.textContent = '⏳ Lädt hoch …';
    const ext = /mp4/.test(this.blob.type) ? (this.kind === 'video' ? 'mp4' : 'm4a') : /ogg/.test(this.blob.type) ? 'ogg' : 'webm';
    const fd = new FormData();
    fd.append('owner', Sync.ownerId); fd.append('cat', this.cat); fd.append('kind', this.kind);
    fd.append('text', m.querySelector('.rec-text').value.trim().slice(0, 120)); fd.append('by', Sync.displayName);
    fd.append('file', this.blob, `${this.cat}.${ext}`);
    try {
      await Sync.pb.collection('clips').create(fd);
      toast('Gespeichert ✔ – dein Kind sieht das beim nächsten Mal');
      this.close(); await Clips.refresh(true); if (screen === 'parent') renderClipsPanel();
    } catch (err) {
      btn.disabled = false; btn.textContent = '✔ Speichern';
      toast('Hochladen hat nicht geklappt: ' + (err?.response?.message || err.message), 4000);
    }
  },

  onClick(e) {
    const b = e.target.closest('button'); if (!b) return;
    const m = $('#rec-modal');
    if (b.dataset.idea) { m.querySelector('.rec-text').value = b.dataset.idea; return; }
    if (b.dataset.kind) {
      if (this.rec && this.rec.state === 'recording') return;
      this.kind = b.dataset.kind; store.set('kk.recKind', this.kind);
      m.querySelectorAll('[data-kind]').forEach((x) => x.classList.toggle('active', x === b));
      return this.startPreview();
    }
    const a = b.dataset.rec;
    if (a === 'close') return this.close();
    if (a === 'start') return this.start();
    if (a === 'stop') return this.stop();
    if (a === 'again') { this.blob = null; return this.startPreview(); }
    if (a === 'save') return this.save();
  },

  stopStream() { if (this.stream) this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; },
  close() { this.stop(); this.stopStream(); const m = $('#rec-modal'); if (m) m.remove(); },
};
Recorder.kind = store.get('kk.recKind', 'video');
window.Recorder = Recorder;

/** Bereich im Elternbereich: pro Anlass vorhandene Clips und „Aufnehmen“. */
function clipsPanelHtml() {
  if (!window.Sync || !Sync.configured) return '';
  if (!Sync.loggedIn) {
    return `<section class="panel"><h2>🎬 Eure Videos für dein Kind</h2>
      <p class="hint">Mit einem Elternkonto könnt ihr kurze Videos aufnehmen („Super gemacht!“), die im Spiel erscheinen.</p></section>`;
  }
  return '<section class="panel" id="clips-panel"></section>';
}

function renderClipsPanel() {
  const el = $('#clips-panel'); if (!el) return;
  const n = Clips.list.filter((c) => c.kind !== 'image').length;
  el.innerHTML = `<h2>🎬 Eure Videos für dein Kind</h2>
    <p class="hint">Nehmt kurze Sätze auf – dein Kind sieht euch dann in einer runden Blase, z. B. wenn es ein Level geschafft hat.
      Mehrere Aufnahmen pro Anlass wechseln sich ab. Nur eure Familie kann sie sehen.</p>
    <div class="row"><label class="switch"><input type="checkbox" data-set="parentClips" ${settings.parentClips !== false ? 'checked' : ''}> Videos im Spiel zeigen</label>
      <small class="muted">${n} ${n === 1 ? 'Aufnahme' : 'Aufnahmen'}</small></div>
    <div class="clip-cats">${CLIP_CATS.map((c) => {
      const mine = Clips.of(c.cat);
      return `<div class="clip-cat">
        <div class="cc-head"><span class="cc-ic">${c.icon}</span><span class="cc-info"><b>${esc(c.name)}</b><small>${esc(c.when)}</small></span>
          <button class="btn primary small" data-act="rec" data-cat="${c.cat}">⏺ Aufnehmen</button></div>
        ${mine.length ? `<div class="cc-list">${mine.map((x) => `<span class="cc-clip" data-clip="${esc(x.id)}">
          <button class="btn small" data-act="clip-play" title="Abspielen">${x.kind === 'video' ? '🎥' : '🎙️'} ▶</button>
          <small>${esc(x.text || '')}${x.by ? ' · ' + esc(x.by) : ''}</small>
          <button class="btn ghost small" data-act="clip-del" aria-label="Löschen">🗑️</button></span>`).join('')}</div>` : ''}
      </div>`;
    }).join('')}</div>`;
}
window.renderClipsPanel = renderClipsPanel;
