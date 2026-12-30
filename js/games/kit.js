/* Kinderkino – Spiele: Übersicht, Levelauswahl, Fortschritt, Sprachausgabe, Töne, Zeitkonto.
 *
 * Ein Spiel meldet sich mit GameKit.register({ id, title, emoji, color, learning, about, worlds, play }) an.
 *   worlds: [{ name, emoji, levels }]        – Anzahl Level je Welt
 *   play(stage, level, api) → { destroy(), repeat?() }
 *   api: win(stars 1–3), say(text), sfx(name), setHint(text), restart(), exit()
 *
 * Grundsätze gegen „Sucht“: jedes Level hat ein klares Ende, Fortschritt nur durch Können
 * (keine Zufallsbelohnungen), nach einigen Leveln ein freundlicher Pausen-Vorschlag,
 * und die Spielzeit zählt zum Tageslimit (Lernspiele auf Wunsch der Eltern nicht). */
'use strict';

/* ---------- Sprachausgabe ---------- */
const Speech = {
  voice: null,
  pickVoice() {
    if (!('speechSynthesis' in window)) return null;
    const vs = speechSynthesis.getVoices().filter((v) => /^de(-|_|$)/i.test(v.lang));
    this.voice = vs.find((v) => /de-DE/i.test(v.lang) && /Google|Anna|Petra|Helena|Katja|Marlene/i.test(v.name)) || vs[0] || null;
    return this.voice;
  },
  /** Vorname des Kindes (Elternbereich) oder ''. */
  get childName() { return String(settings.childName || '').trim(); },
  /** Enthält der Satz etwas Persönliches (Name, eigene Texte)? Das liegt auf dem Server getrennt und nur kurz. */
  personal(t) {
    const words = t.toLowerCase().split(/[^\p{L}\p{N}]+/u), has = (w) => !!w && String(w).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).every((x) => words.includes(x));   // ganze Wörter: „Ben“ steckt nicht in „geben“
    return has(this.childName) || (t.length < 40 && (settings.traceWords || []).some(has)) || Object.values(settings.clipTexts || {}).flat().some((x) => this.clean(x) === t);
  },
  /** name: true → vorher den Namen des Kindes sagen (eigener Ton, der Satz selbst bleibt für alle Familien gleich). */
  say(text, { rate = 0.92, name = false } = {}) {
    if (!text || settings.gameSpeech === false) return;
    this.seq++;
    const lead = name && this.childName ? this.childName + '!' : '';
    if (this.useServer()) return this.server(text, rate, this.seq, lead);
    this.device((lead ? lead + ' ' : '') + text, rate);
  },
  /** Vorlesen und danach weitermachen. Wird inzwischen etwas anderes gesagt, entfällt cb. */
  endAt: 0,
  sayThen(text, cb) {
    if (settings.gameSpeech === false) return cb();
    this.endAt = Date.now() + this.guess(text, 0.92); this.say(text);
    const seq = this.seq, max = Date.now() + 15000;
    const t = setInterval(() => {
      if (seq !== this.seq) return clearInterval(t);
      if (Date.now() >= Math.min(this.endAt, max)) { clearInterval(t); cb(); }
    }, 120);
  },
  guess: (text, rate) => 900 + text.length * 75 / rate,   // ungefähre Sprechdauer der Gerätestimme in ms
  device(text, rate) {
    this.endAt = Date.now() + this.guess(text, rate);
    if (typeof Music !== 'undefined') Music.duck(this.guess(text, rate));
    if (Native.available) {
      Native.call('speak', { text, rate }).catch(() => this.web(text, rate));
      return;
    }
    this.web(text, rate);
  },

  /* Natürliche Stimme vom Kinderkino-Server (Ramona/Piper oder Sulafat/Google Chirp), Gerätestimme als Ersatz */
  seq: 0, src: null, bufs: new Map(), failUntil: 0,
  useServer() {
    return settings.voice !== 'device' && window.Sync && Sync.loggedIn && Sync.tts && Date.now() > this.failUntil;
  },
  clean(text) { return String(text).replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').replace(/\s+/g, ' ').trim(); },
  loads: new Map(),
  /** Ton zu einem Satz holen: { buf, used }. used: 'chirp' oder 'ramona' – wer wirklich spricht. Gleiche Anfragen laufen nur einmal. */
  load(t, rate) {
    const v = settings.voice === 'chirp' ? 'chirp' : 'ramona', r = Math.round(rate * 20) / 20, key = v + '|' + r + '|' + t;
    if (this.bufs.has(key)) return { buf: this.bufs.get(key), used: v };
    if (!this.loads.has(key)) this.loads.set(key, this.fetchVoice(t, r, v, key).finally(() => this.loads.delete(key)));
    return this.loads.get(key);
  },
  async fetchVoice(t, r, v, key) {
    const ctx = Sfx.audio(); if (!ctx) throw new Error('kein Audio');
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), v === 'chirp' ? 8000 : 4000);
    try {
      const res = await fetch(`${Sync.url}/api/kk/tts?t=${encodeURIComponent(t)}&r=${r}&v=${v}${this.personal(t) || t === this.clean(voiceText) ? '&p=1' : ''}`, { headers: { Authorization: Sync.pb.authStore.token }, signal: ctl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = await ctx.decodeAudioData(await res.arrayBuffer()), used = res.headers.get('X-KK-Voice') || 'ramona';
      if (used === v) this.bufs.set(key, buf);     // Ersatzstimme nicht merken
      if (this.bufs.size > 120) this.bufs.delete(this.bufs.keys().next().value);
      return { buf, used };
    } finally { clearTimeout(to); }
  },
  /** Sätze vorab holen (höchstens drei gleichzeitig), damit sie später ohne Verzögerung kommen. */
  async preload(texts, rate = 0.92) {
    if (settings.gameSpeech === false || !this.useServer()) return;
    const todo = [...new Set(texts.map((t) => this.clean(t)))];
    const work = async () => { while (todo.length) { try { await this.load(todo.shift(), rate); } catch { return; } } };
    await Promise.all([work(), work(), work()]);
  },
  /** Ist gerade alles ausgesprochen? */
  quiet() { return settings.gameSpeech === false || Date.now() >= this.endAt; },
  /** fn nach frühestens ms aufrufen, sobald ausgesprochen ist (höchstens extra ms später). Liefert eine Funktion zum Abbrechen. */
  whenQuiet(fn, ms = 0, extra = 6000) {
    const t0 = Date.now(); let t = 0;
    const look = () => { const d = Date.now() - t0; if (d >= ms && (this.quiet() || d >= ms + extra)) fn(); else t = setTimeout(look, d < ms ? ms - d : 60); };
    t = setTimeout(look, ms); return () => clearTimeout(t);
  },
  /** Liefert die Stimme, die wirklich gesprochen hat ('chirp', 'ramona' oder 'device'). */
  async server(text, rate, seq, lead = '') {
    const t = this.clean(text); if (!t) return;
    this.endAt = Infinity;                         // steht erst fest, wenn der Ton geladen ist
    try {
      const [{ buf, used }, first] = await Promise.all([this.load(t, rate), lead ? Promise.resolve(this.load(lead, rate)).catch(() => null) : null]), ctx = Sfx.audio();
      const pre = first && first.used === used ? first.buf : null, wait = pre ? pre.duration + 0.05 : 0;   // Name nur mit derselben Stimme
      if (seq !== this.seq) return;                // inzwischen etwas anderes gesagt oder gestoppt
      this.stopServer(); this.web('', rate);       // laufende Gerätestimme beenden
      const g = ctx.createGain(); g.gain.value = 1.0; g.connect(Sfx.out(ctx));
      const node = (b) => { const s = ctx.createBufferSource(); s.buffer = b; s.connect(g); return s; }, src = node(buf);
      this.pre = pre ? node(pre) : null; if (this.pre) this.pre.start();
      if (typeof Music !== 'undefined') Music.duck((wait + buf.duration) * 1000 + 300);
      src.start(wait ? ctx.currentTime + wait : 0); this.src = src; this.endAt = Date.now() + (wait + buf.duration) * 1000 + 150;
      src.onended = () => { if (this.src === src) this.src = null; };
      return used;
    } catch (err) {
      if (seq !== this.seq) return;
      this.failUntil = Date.now() + 60000;         // eine Minute lang Gerätestimme, dann neu versuchen
      this.device((lead ? lead + ' ' : '') + text, rate); return 'device';
    }
  },
  stopServer() { for (const s of [this.pre, this.src]) try { s && s.stop(); } catch { /* schon zu Ende */ } this.pre = this.src = null; },
  web(text, rate) {
    if (!('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      if (!text) return;
      const u = new SpeechSynthesisUtterance(text);
      if (window.Volume) u.volume = Volume.gain();
      u.lang = 'de-DE'; u.rate = rate; u.pitch = 1.05;
      if (this.voice || this.pickVoice()) u.voice = this.voice;
      speechSynthesis.speak(u);
    } catch { /* keine Sprachausgabe */ }
  },
  stop() {
    this.seq++; this.endAt = 0; this.stopServer();
    if (Native.available) Native.call('stopSpeak').catch(() => {});
    try { speechSynthesis.cancel(); } catch { /* egal */ }
  },
};
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => Speech.pickVoice();
const say = (t, o) => Speech.say(t, o);

/* ---------- Töne: echte Geräusche (assets/sfx), bis sie geladen sind ersatzweise erzeugte Töne ---------- */
const Sfx = {
  ctx: null,
  on: store.get('kk.sfx', true),
  buf: {},
  loading: null,
  NAMES: ['click', 'good', 'bad', 'bump', 'coin', 'jump', 'line', 'win', 'step', 'stomp', 'hurt', 'up', 'over', 'fanfare', 'gem', 'drop', 'rotate'],
  VOL: { click: 0.5, step: 0.35, bump: 0.6, rotate: 0.5, drop: 0.7, win: 0.8, fanfare: 0.8, over: 0.7 },
  /** Eigene, weichere Geräusche einzelner Spiele (assets/sfx/<Name>/) mit ihren Lautstärken; der Rest kommt aus assets/sfx. */
  SETS: { bruno: { jump: 0.16, coin: 0.14, bump: 0.3, stomp: 0.35, hurt: 0.22, up: 0.16, good: 0.18, fanfare: 0.24, win: 0.22, over: 0.2 } },
  set: '',
  setLoading: {},
  /** Geräusche-Satz für das laufende Spiel wählen ('' = normale Geräusche). */
  use(set) { this.set = this.SETS[set] ? set : ''; if (this.set && this.on) this.preloadSet(this.set); },
  preloadSet(set) {
    if (this.setLoading[set] || !this.audio()) return;
    this.setLoading[set] = this.load(Object.keys(this.SETS[set]).map((n) => set + '/' + n));
  },
  audio() {
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        // Gemeinsamer Lautstärke-Regler für alle Töne (Eltern-Lautstärke, siehe js/volume.js)
        this.master = this.ctx.createGain();
        this.master.gain.value = window.Volume ? Volume.gain() : 1;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch { this.ctx = null; }
    return this.ctx;
  },
  /** Ausgang für alle Töne: über den Lautstärke-Regler. */
  out(ctx) { return (ctx === this.ctx && this.master) || ctx.destination; },
  /** Alle Geräusche einmal laden (beim ersten Ton). */
  preload() {
    if (this.loading || !this.audio()) return;
    this.loading = this.load(this.NAMES);
  },
  load(names) {
    return Promise.all(names.map(async (n) => {
      try {
        const r = await fetch('assets/sfx/' + n + '.mp3'); if (!r.ok) return;
        const data = await r.arrayBuffer();
        this.buf[n] = await new Promise((res, rej) => this.ctx.decodeAudioData(data, res, rej));
      } catch { /* dann eben der Ersatzton */ }
    }));
  },
  tone(freq, dur = 0.12, type = 'sine', when = 0, vol = 0.18) {
    const ctx = this.audio(); if (!ctx) return;
    try {
      const t = ctx.currentTime + when;
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(Sfx.out(ctx)); o.start(t); o.stop(t + dur + 0.02);
    } catch { /* kein Ton */ }
  },
  play(name, { rate = 1, vol = 1 } = {}) {
    if (!this.on) return;
    this.preload();
    const own = this.set && this.SETS[this.set][name];
    if (own) this.preloadSet(this.set);
    const b = this.buf[own ? this.set + '/' + name : name];
    if (b && this.ctx) {
      try {
        const s = this.ctx.createBufferSource(); const g = this.ctx.createGain();
        s.buffer = b; s.playbackRate.value = rate; g.gain.value = (own || this.VOL[name] || 0.7) * vol;
        s.connect(g); g.connect(Sfx.out(this.ctx)); s.start();
        return;
      } catch { /* weiter mit Ersatzton */ }
    }
    if (own) return; // noch nicht geladen: lieber still als ein schriller Ersatzton
    const n = {
      click: () => this.tone(660, 0.05, 'triangle'),
      good: () => { this.tone(660, 0.1); this.tone(880, 0.14, 'sine', 0.09); },
      bad: () => { this.tone(220, 0.18, 'triangle'); },
      bump: () => this.tone(140, 0.12, 'square', 0, 0.08),
      coin: () => { this.tone(988, 0.06, 'square', 0, 0.07); this.tone(1319, 0.12, 'square', 0.06, 0.07); },
      gem: () => { this.tone(1319, 0.08, 'sine'); this.tone(1760, 0.16, 'sine', 0.08); },
      jump: () => this.tone(520, 0.1, 'triangle', 0, 0.1),
      line: () => [523, 659, 784].forEach((f, i) => this.tone(f, 0.1, 'triangle', i * 0.07)),
      win: () => [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'triangle', i * 0.12)),
      fanfare: () => [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, 'square', i * 0.12, 0.08)),
      step: () => this.tone(420, 0.04, 'sine', 0, 0.08),
      rotate: () => this.tone(560, 0.05, 'triangle', 0, 0.1),
      drop: () => this.tone(120, 0.1, 'square', 0, 0.08),
      stomp: () => { this.tone(300, 0.06, 'square', 0, 0.09); this.tone(600, 0.08, 'square', 0.05, 0.07); },
      hurt: () => [440, 330, 220].forEach((f, i) => this.tone(f, 0.12, 'sawtooth', i * 0.09, 0.08)),
      up: () => [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.09, 'square', i * 0.07, 0.07)),
      over: () => [392, 370, 349, 330, 262].forEach((f, i) => this.tone(f, i === 4 ? 0.5 : 0.22, 'triangle', i * 0.24, 0.14)),
    }[name];
    if (n) n();
  },
};

/* ---------- Effekte: Sternen-Funken bei richtigen Antworten, Konfetti beim Gewinnen ---------- */
const Fx = {
  cv: null, g: null, parts: [], raf: 0, img: null, d: 1, lastX: 0, lastY: 0, lastT: 0,
  ensure() {
    if (this.cv) return true;
    try {
      const c = document.createElement('canvas'); c.className = 'fx-layer'; document.body.appendChild(c);
      this.cv = c; this.g = c.getContext('2d');
      this.img = new Image(); this.img.src = 'assets/ui/star.png';
      const rs = () => { this.d = Math.min(2, window.devicePixelRatio || 1); c.width = innerWidth * this.d; c.height = innerHeight * this.d; };
      rs(); addEventListener('resize', rs);
      return true;
    } catch { return false; }
  },
  calm() { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; },
  /** Wo wurde zuletzt getippt? Sonst das fokussierte Element (Fernbedienung), sonst die Mitte. */
  where() {
    if (performance.now() - this.lastT < 1500) return [this.lastX, this.lastY];
    const a = document.activeElement;
    if (a && a !== document.body && a.getBoundingClientRect) { const r = a.getBoundingClientRect(); if (r.width) return [r.left + r.width / 2, r.top + r.height / 2]; }
    return [innerWidth / 2, innerHeight / 2];
  },
  burst(x, y, n = 14) {
    if (!this.ensure()) return;
    if (x == null) [x, y] = this.where();
    if (this.calm()) n = Math.min(n, 5);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4, v = 220 + Math.random() * 260;
      this.parts.push({ k: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, g: 700, life: 0, max: 650 + Math.random() * 350, r: 14 + Math.random() * 14, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 10 });
    }
    for (let i = 0; i < 6; i++) this.parts.push({ k: 'ring', x, y, life: 0, max: 450, r: 10 + i * 8 });
    this.run();
  },
  confetti(n = 90) {
    if (!this.ensure()) return;
    if (this.calm()) n = 20;
    const cols = ['#ff5d73', '#5b8def', '#ffd23f', '#2ec4b6', '#a66cff', '#ff9f43'];
    for (let i = 0; i < n; i++) {
      const star = i % 3 === 0;
      this.parts.push({ k: star ? 'star' : 'bit', col: cols[i % cols.length], x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.6, vx: (Math.random() - 0.5) * 80, vy: 120 + Math.random() * 160, g: 90, life: 0, max: 3200, r: star ? 16 + Math.random() * 14 : 8 + Math.random() * 6, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 8, sway: Math.random() * 6 });
    }
    this.run();
  },
  run() {
    if (this.raf) return;
    let last = performance.now();
    const f = (t) => {
      const dt = Math.min(50, t - last); last = t;
      const g = this.g, d = this.d;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
      this.parts = this.parts.filter((p) => (p.life += dt) < p.max);
      for (const p of this.parts) {
        const s = dt / 1000; const a = Math.max(0, 1 - p.life / p.max);
        if (p.k === 'ring') {
          g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = a * 0.6; g.strokeStyle = '#ffd34d'; g.lineWidth = 4;
          g.beginPath(); g.arc(p.x, p.y, p.r + (p.life / p.max) * 60, 0, 7); g.stroke(); continue;
        }
        p.vy += p.g * s; p.x += (p.vx + (p.sway ? Math.sin(p.life / 300 + p.sway) * 40 : 0)) * s; p.y += p.vy * s; p.rot += p.spin * s;
        g.setTransform(d, 0, 0, d, p.x * d, p.y * d); g.rotate(p.rot); g.globalAlpha = p.k === 'bit' ? Math.min(1, a * 3) : a;
        if (p.k === 'star' && this.img.complete && this.img.naturalWidth) g.drawImage(this.img, -p.r, -p.r, p.r * 2, p.r * 2);
        else { g.fillStyle = p.col || '#ffd34d'; g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); }
      }
      g.globalAlpha = 1;
      if (this.parts.length) this.raf = requestAnimationFrame(f);
      else { this.raf = 0; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); }
    };
    this.raf = requestAnimationFrame(f);
  },
  clear() { this.parts = []; },
};
document.addEventListener('pointerdown', (e) => { Fx.lastX = e.clientX; Fx.lastY = e.clientY; Fx.lastT = performance.now(); }, true);
window.Fx = Fx;
const sfx = (n, o) => {
  if (n === 'good') Fx.burst();
  else if (n === 'win') Fx.confetti();
  return Sfx.play(n, o);
};

/* ---------- Tierbilder (Kenney Animal Pack, CC0) statt Emoji, wo es eins gibt ---------- */
const ANIMAL_IMG = {
  '🐶': 'dog', '🐰': 'rabbit', '🐻': 'bear', '🐼': 'panda', '🐮': 'cow', '🐷': 'pig', '🐸': 'frog', '🐵': 'monkey', '🐒': 'monkey',
  '🐔': 'chicken', '🐧': 'penguin', '🐘': 'elephant', '🦒': 'giraffe', '🦆': 'duck', '🦉': 'owl', '🐳': 'whale', '🐋': 'whale',
  '🐊': 'crocodile', '🦓': 'zebra', '🐴': 'horse', '🐐': 'goat', '🦏': 'rhino', '🦛': 'hippo', '🐍': 'snake', '🦜': 'parrot',
  '🐤': 'chick', '🐥': 'chick', '🦍': 'gorilla', '🦬': 'buffalo', '🦭': 'walrus', '🦥': 'sloth', '🫎': 'moose',
};
/** Bild für ein Tier-Emoji (rundes Kenney-Tier) oder das Emoji in einem runden Abzeichen. */
function ani(e, cls = '') {
  const n = ANIMAL_IMG[e];
  return n ? `<img class="ani ${cls}" src="assets/ui/animals/${n}.webp" alt="" draggable="false">` : `<span class="ani emo ${cls}">${e}</span>`;
}
window.ani = ani;


/* ---------- Hintergrundmusik: leise, in Schleife, wird beim Vorlesen noch leiser ---------- */
const Music = {
  el: null, gain: null, track: '', level: 0.32, duckUntil: 0, timer: null,
  enabled() { return Sfx.on && settings.gameMusic !== false; },
  play(track) {
    if (!this.enabled()) return this.stop();
    if (this.track === track && this.el && !this.el.paused) return;
    this.stop();
    const el = new Audio('assets/music/' + track + '.mp3');
    el.loop = true; el.preload = 'auto'; el.crossOrigin = 'anonymous';
    this.el = el; this.track = track;
    const ctx = Sfx.audio();
    try {
      // Lautstärke über WebAudio, damit sie auch auf dem iPad regelbar ist
      if (ctx) { const src = ctx.createMediaElementSource(el); this.gain = ctx.createGain(); src.connect(this.gain); this.gain.connect(Sfx.out(ctx)); }
    } catch { this.gain = null; }
    this.apply(true);
    el.play().catch(() => { /* erst nach dem nächsten Tippen */ document.addEventListener('pointerdown', () => { if (this.el === el) el.play().catch(() => {}); }, { once: true }); });
    clearInterval(this.timer); this.timer = setInterval(() => this.apply(), 250);
  },
  apply(now) {
    if (!this.el) return;
    const v = (performance.now() < this.duckUntil ? 0.35 : 1) * this.level;
    if (this.gain && Sfx.ctx) this.gain.gain.setTargetAtTime(v, Sfx.ctx.currentTime, now ? 0.01 : 0.25);
    else this.el.volume = v * (window.Volume ? Volume.gain() : 1);
  },
  /** Während gesprochen wird, Musik leiser stellen (Dauer grob nach Textlänge). */
  duck(ms) { this.duckUntil = Math.max(this.duckUntil, performance.now() + ms); this.apply(); },
  pause() { if (this.el) this.el.pause(); },
  resume() { if (this.el && this.enabled()) this.el.play().catch(() => {}); },
  stop() {
    clearInterval(this.timer); this.timer = null;
    if (this.el) { try { this.el.pause(); this.el.src = ''; } catch { /* egal */ } }
    this.el = null; this.gain = null; this.track = '';
  },
};
document.addEventListener('visibilitychange', () => { if (document.hidden) Music.pause(); else if (screen === 'game') Music.resume(); });

/* ---------- Hilfen für Spiele ---------- */
const rnd = (n) => Math.floor(Math.random() * n);
const pick = (arr) => arr[rnd(arr.length)];
const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Reproduzierbarer Zufall (gleiches Level = gleiche Aufgabe). */
function seeded(seed) {
  let s = (seed * 9301 + 49297) % 233280 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
/** Sterne als Bilder statt Zahl: Pokal = 100, großer Stern = 10, kleiner Stern = 1. */
function starPile(n, { cls = '' } = {}) {
  n = Math.max(0, Math.floor(n || 0));
  const cups = Math.floor(n / 100), big = Math.floor((n % 100) / 10), small = n % 10;
  const out = [];
  for (let i = 0; i < cups; i++) out.push('<i class="sp-cup">🏆</i>');
  for (let i = 0; i < big; i++) out.push('<img class="sp-big" src="assets/ui/star_big.png" alt="">');
  for (let i = 0; i < small; i++) out.push('<img class="sp-small" src="assets/ui/star.png" alt="">');
  return `<span class="star-pile ${cls}" aria-label="${n} Sterne">${out.join('') || '<i class="sp-none">☆</i>'}</span>`;
}
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

/* ================================================================
 * GameKit
 * ================================================================ */
const GameKit = {
  games: [],
  progress: store.get('kk.games', {}),   // id → { stars: { levelIndex: 1..3 }, updated }
  current: null,     // Spiel-Definition
  level: 0,
  inst: null,        // laufende Spiel-Instanz
  mode: 'hub',       // hub | select | play
  winsInRow: 0,
  entry: null,       // Verlaufseintrag
  _pushTimers: {},
  recIds: store.get('kk.gameRecs', {}),

  register(g) {
    if (!g.cover && ['robo', 'zahlen', 'buchstaben', 'klotz', 'bruno', 'eule', 'merkzug', 'logik'].includes(g.id)) g.cover = 'assets/ui/covers/' + g.id + '.webp';
    if (g.endless) g.worlds.forEach((w) => { w.levels = 1; });
    g.total = g.worlds.reduce((a, w) => a + w.levels, 0);
    this.games.push(g);
  },
  enabledGames() { return this.games.filter((g) => !(settings.gamesOff || []).includes(g.id)); },
  get(id) { return this.games.find((g) => g.id === id); },

  /* ---------- Fortschritt ---------- */
  stars(id) { return (this.progress[id] && this.progress[id].stars) || {}; },
  totalStars(id) { return Object.values(this.stars(id)).reduce((a, b) => a + b, 0); },
  unlocked(id, i) { const g = this.get(id); return i === 0 || (g && g.endless) || (this.stars(id)[i - 1] || 0) > 0; },
  /* Endlos-Spiele: Sternenkonto je Gerät (wird über Geräte zusammengezählt) und Rekord je Startart */
  bankTotal(id) { const b = (this.progress[id] && this.progress[id].bank) || {}; return Object.values(b).reduce((a, v) => a + v, 0); },
  bankAdd(id, n) {
    if (!n) return;
    const p = this.progress[id] || (this.progress[id] = { stars: {} });
    const b = p.bank || (p.bank = {}); b[device.id] = (b[device.id] || 0) + n;
    const rec = this.statRec(id); if (rec) rec.stars += n;
    this.saveStatsSoon();
  },
  best(id, mode) { const b = (this.progress[id] && this.progress[id].best) || {}; return b[mode] || 0; },
  setBest(id, mode, n) {
    const p = this.progress[id] || (this.progress[id] = { stars: {} });
    const b = p.best || (p.best = {}); if ((b[mode] || 0) >= n) return false;
    b[mode] = n; this.saveStatsSoon(); return true;
  },
  setStars(id, i, n) {
    const p = this.progress[id] || (this.progress[id] = { stars: {} });
    if ((p.stars[i] || 0) >= n) return;
    p.stars[i] = n; p.updated = Date.now();
    store.set('kk.games', this.progress);
    this.pushSoon(id);
  },
  worldOf(g, i) {
    let n = 0;
    for (let w = 0; w < g.worlds.length; w++) { if (i < n + g.worlds[w].levels) return { w, idx: i - n, world: g.worlds[w] }; n += g.worlds[w].levels; }
    return { w: g.worlds.length - 1, idx: 0, world: g.worlds[g.worlds.length - 1] };
  },

  /* ---------- Abgleich zwischen Geräten (Collection "progress") ---------- */
  mergeInto(id, data) {
    const p = this.progress[id] || (this.progress[id] = { stars: {} });
    let changed = false;
    for (const [k, v] of Object.entries((data && data.stars) || {})) {
      if ((p.stars[k] || 0) < v) { p.stars[k] = v; changed = true; }
    }
    for (const key of ['bank', 'best']) {
      for (const [k, v] of Object.entries((data && data[key]) || {})) {
        const t = p[key] || (p[key] = {});
        if ((t[k] || 0) < v) { t[k] = v; changed = true; }
      }
    }
    // Tagesprotokoll: je Tag und Gerät eine Zeile; die weiter fortgeschrittene gewinnt
    for (const [d, devs] of Object.entries((data && data.log) || {})) {
      const L = (p.log || (p.log = {}))[d] || (p.log[d] = {});
      for (const [dev, r] of Object.entries(devs || {})) {
        const mine = L[dev];
        if (!mine || (r.sec || 0) + (r.plays || 0) > (mine.sec || 0) + (mine.plays || 0)) { L[dev] = r; changed = true; }
      }
    }
    const g = this.get(id); if (g && g.merge && g.merge(p, data)) changed = true;
    if (changed) store.set('kk.games', this.progress);
    return changed;
  },
  dataOf(id) {
    const p = this.progress[id] || {};
    const log = {}; const cut = todayKey(new Date(Date.now() - 60 * 86400000));
    for (const [d, v] of Object.entries(p.log || {})) if (d >= cut) log[d] = v;
    const out = { stars: p.stars || {}, log };
    if (p.bank) out.bank = p.bank;
    if (p.best) out.best = p.best;
    const g = this.get(id); if (g && g.pack) Object.assign(out, g.pack(p));
    return out;
  },

  /* ---------- Auswertung: Messwerte je Tag und Gerät ---------- */
  statRec(id = this.current && this.current.id) {
    if (!id) return null;
    const p = this.progress[id] || (this.progress[id] = { stars: {} });
    const d = todayKey(); const L = (p.log || (p.log = {}))[d] || (p.log[d] = {});
    return L[device.id] || (L[device.id] = { plays: 0, wins: 0, sec: 0, stars: 0, m: {} });
  },
  track(key, val = 1) {
    const r = this.statRec(); if (!r) return;
    if (key.startsWith('max')) r.m[key] = Math.max(r.m[key] || 0, val);
    else r.m[key] = (r.m[key] || 0) + val;
    this.saveStatsSoon();
  },
  saveStatsSoon() {
    clearTimeout(this._statT);
    this._statT = setTimeout(() => { store.set('kk.games', this.progress); if (this.current) this.pushSoon(this.current.id); }, 3000);
  },
  /** Summen über einen Zeitraum (Tage als YYYY-MM-DD, inklusive). max…-Werte: Maximum statt Summe. */
  agg(id, from, to) {
    const out = { plays: 0, wins: 0, sec: 0, stars: 0, m: {}, days: new Set() };
    for (const [d, devs] of Object.entries((this.progress[id] && this.progress[id].log) || {})) {
      if (d < from || d > to) continue;
      for (const r of Object.values(devs)) {
        out.plays += r.plays || 0; out.wins += r.wins || 0; out.sec += r.sec || 0; out.stars += r.stars || 0;
        if (r.sec) out.days.add(d);
        for (const [k, v] of Object.entries(r.m || {})) out.m[k] = k.startsWith('max') ? Math.max(out.m[k] || 0, v) : (out.m[k] || 0) + v;
      }
    }
    return out;
  },
  pushSoon(id) {
    if (!window.Sync || !Sync.loggedIn) return;
    clearTimeout(this._pushTimers[id]);
    this._pushTimers[id] = setTimeout(() => this.push(id), 1500);
  },
  async push(id) {
    if (!Sync.loggedIn) return;
    const col = Sync.pb.collection('progress');
    try {
      let rec = null;
      try { rec = await col.getFirstListItem(Sync.pb.filter('game = {:g}', { g: id })); } catch (e) { if (e.status !== 404) throw e; }
      if (rec) this.mergeInto(id, rec.data);
      const data = this.dataOf(id);
      if (rec) { if (JSON.stringify(rec.data) !== JSON.stringify(data)) await col.update(rec.id, { data }); }
      else await col.create({ owner: Sync.ownerId, game: id, data });
    } catch (e) { console.warn('Spielstand', e); }
  },
  async sync() {
    if (!window.Sync || !Sync.loggedIn) return;
    try {
      const rows = await Sync.pb.collection('progress').getFullList();
      let changed = false;
      for (const r of rows) changed = this.mergeInto(r.game, r.data) || changed;
      // Was hier mehr Sterne hat, hochladen
      for (const g of this.games) {
        const r = rows.find((x) => x.game === g.id);
        const mine = this.dataOf(g.id);
        if ((Object.keys(mine.stars).length || Object.keys(mine.log).length || mine.bank || mine.isle) && (!r || JSON.stringify(r.data) !== JSON.stringify(mine))) this.push(g.id);
      }
      if (changed && this.mode === 'play' && this.inst && this.inst.redraw) this.inst.redraw();
      if (changed && (screen === 'games' || (screen === 'game' && this.mode === 'select'))) this.render();
    } catch (e) { console.warn('Spielstände', e); }
  },
  onRealtime(pb) {
    pb.collection('progress').subscribe('*', (e) => {
      if (e.action === 'delete') return;
      if (!this.mergeInto(e.record.game, e.record.data)) return;
      if (this.mode === 'play' && this.inst && this.inst.redraw && this.current.id === e.record.game) this.inst.redraw();
      if (screen === 'games' || (screen === 'game' && this.mode === 'select')) this.render();
      else if (screen === 'parent' && window.renderInsights) renderInsights();
    }).catch(() => {});
  },

  /* ---------- Zeit ---------- */
  isFree(g = this.current) { return !!(g && g.learning && settings.learnGamesFree); },
  counting() { return screen === 'game' && this.mode === 'play' && !document.hidden && !this.isFree(); },
  mayPlay(g) {
    if (!inAllowedWindow()) { show('bedtime'); return false; }
    if (!this.isFree(g) && gameRemainingSec() <= 0) { this.timeUp(); return false; }
    return true;
  },

  /* ---------- Bildschirme ---------- */
  openHub() { this.stopGame(); this.mode = 'hub'; this.current = null; show('games'); },
  openGame(id) {
    const g = this.get(id); if (!g || !this.mayPlay(g)) return;
    this.stopGame(); this.current = g; this.mode = 'select'; this.winsInRow = 0;
    show('game');
    if (g.direct) return this.startLevel(0);   // ohne Auswahl, spricht selbst
    say((g.sayTitle || g.title) + '. ' + g.about + (g.endless ? ' ' + (g.chooseSay || 'Such dir aus, womit du anfängst.') : ' Tippe auf ein gelbes Feld mit einer Zahl, dann geht es los.'));
  },
  render() {
    if (screen === 'games') return this.renderHub();
    if (screen === 'game' && this.mode === 'select') return this.renderSelect();
  },

  /** Einmal am Tag mit Namen begrüßen (falls es keinen Eltern-Clip dafür gibt). */
  greet() {
    if (!Speech.childName || store.get('kk.greet', '') === todayKey()) return;
    store.set('kk.greet', todayKey()); say('Schön, dass du da bist! Was möchtest du spielen?', { name: true });
  },

  renderHub() {
    if (window.Clips) setTimeout(() => { if (screen === 'games' && !Clips.daily('hello')) this.greet(); }, 600);
    const list = this.enabledGames();
    $('#games-grid').innerHTML = list.map((g) => {
      const st = this.totalStars(g.id); const max = g.total * 3;
      const starsHtml = g.badge ? g.badge() : g.noStars ? '' : g.endless ? starPile(this.bankTotal(g.id), { cls: 'sp-card' }) : `⭐ ${st} / ${max}`;
      const locked = !this.isFree(g) && gameRemainingSec() <= 0;
      return `<button class="game-card ${g.hero ? 'hero' : ''} ${locked ? 'locked' : ''}" data-game="${g.id}" style="--gc:${g.color}">
        ${g.cover ? `<img class="gc-cover" src="${g.cover}" alt="" draggable="false">` : `<span class="gc-emoji">${g.emoji}</span>`}
        <b>${esc(g.title)}</b>
        <small>${esc(g.short)}</small>
        <span class="gc-stars">${starsHtml}${this.isFree(g) ? (starsHtml ? ' · ' : '') + '🧠 zählt nicht zur Zeit' : ''}</span>
        ${locked ? '<span class="gc-lock">⏳</span>' : ''}
      </button>`;
    }).join('') || '<div class="empty"><p>Mama oder Papa haben gerade keine Spiele freigegeben.</p></div>';
  },

  renderEndless(g) {
    $('#game-title').textContent = `${g.emoji} ${g.title}`;
    $('#game-hint').hidden = true;
    $('#btn-game-say').hidden = false;
    const stage = $('#game-stage');
    stage.className = 'game-stage select endless';
    const total = this.bankTotal(g.id);
    stage.innerHTML = `<section class="world bank"><h2 class="world-say" role="button" tabindex="0" data-wsay="Das sind alle Sterne, die du schon gesammelt hast. Zehn kleine Sterne werden zu einem großen Stern.">⭐ Deine Sterne <span class="ear">🔊</span></h2>
        ${starPile(total, { cls: 'sp-bank' })}</section>
      <div class="mode-grid">${g.worlds.map((w, k) => `<button class="mode-card" data-lvl="${k}" style="--mc:${w.color || g.color}" aria-label="${esc(w.name)}">
        ${w.img ? `<img class="mode-img" src="${w.img}" alt="">` : `<span class="mode-emoji">${w.emoji}</span>`}
        <b>${esc(w.name)}</b><small>${esc(w.desc || '')}</small>
        <span class="mode-best">🏅 ${starPile(this.best(g.id, k))}</span>
        <span class="ear mode-ear" data-wsay="${esc(w.name + '. ' + (w.desc || '') + (w.say ? ' ' + w.say : ''))}" role="button">🔊</span>
      </button>`).join('')}</div>`;
    const first = stage.querySelector('.mode-card');
    if (first && document.documentElement.classList.contains('tv')) setTimeout(() => first.focus(), 30);
  },

  renderSelect() {
    const g = this.current; const st = this.stars(g.id);
    if (g.renderPicker) {   // freie Auswahl ohne Level und Sterne (z. B. Malbuch)
      $('#game-title').textContent = `${g.emoji} ${g.title}`; $('#game-hint').hidden = true; $('#btn-game-say').hidden = false;
      return g.renderPicker($('#game-stage'), (i) => this.startLevel(i));
    }
    if (g.endless) return this.renderEndless(g);
    $('#game-title').textContent = `${g.emoji} ${g.title}`;
    $('#game-hint').hidden = true;
    $('#btn-game-say').hidden = false;
    let i = 0;
    const html = g.worlds.map((w) => {
      const btns = [];
      for (let k = 0; k < w.levels; k++, i++) {
        const s = st[i] || 0; const open = this.unlocked(g.id, i);
        btns.push(`<button class="lvl ${s ? 'done' : ''}" data-lvl="${i}" ${open ? '' : 'disabled'} aria-label="Level ${i + 1}">
          <b>${open ? i + 1 : '🔒'}</b><small>${s ? '<img src="assets/ui/star.png" alt="">'.repeat(s) : open ? '·' : ''}</small></button>`);
      }
      return `<section class="world"><h2 class="world-say" data-wsay="${esc(w.name + '. ' + (w.desc || ''))}" role="button" tabindex="0">${w.emoji} ${esc(w.name)} <span class="ear">🔊</span></h2>${w.desc ? `<p class="hint">${esc(w.desc)}</p>` : ''}<div class="lvl-grid">${btns.join('')}</div></section>`;
    }).join('');
    const stage = $('#game-stage');
    stage.className = 'game-stage select';
    stage.innerHTML = (g.cover ? `<div class="sel-cover" style="--gc:${g.color}"><img src="${g.cover}" alt=""><div><b>${esc(g.title)}</b><small>${esc(g.about)}</small></div></div>` : '') + html;
    // zum ersten offenen, noch nicht gelösten Level scrollen
    const next = stage.querySelector('.lvl:not(.done):not([disabled])');
    if (next) setTimeout(() => { next.scrollIntoView({ block: 'center' }); if (document.documentElement.classList.contains('tv')) next.focus(); }, 30);
  },

  startLevel(i) {
    const g = this.current; if (!g || !this.mayPlay(g)) return;
    this.stopGame();
    this.level = i; this.mode = 'play';
    const { idx, world } = this.worldOf(g, i);
    $('#game-title').textContent = g.endless ? `${g.emoji} ${g.direct ? g.title : world.name}` : `${g.emoji} Level ${i + 1}`;
    $('#game-hint').hidden = true;
    const stage = $('#game-stage');
    stage.className = 'game-stage play g-' + g.id;
    stage.innerHTML = '';
    $('#game-win').hidden = true;
    const api = {
      win: (stars) => this.onWin(stars),
      say, sfx,
      setHint: (t) => { $('#game-hint').textContent = t || ''; $('#game-hint').hidden = !t; },
      restart: () => this.startLevel(i),
      exit: () => this.back(),
      world, worldIndex: this.worldOf(g, i).w, indexInWorld: idx,
      bank: (n) => this.bankAdd(g.id, n),
      best: (n) => this.setBest(g.id, i, n),
      bestOf: () => this.best(g.id, i),
      bankTotal: () => this.bankTotal(g.id),
      roundOver: () => { if (window.Insel) Insel.round(g.id); if (SoftEnd.active('game')) setTimeout(() => { if (SoftEnd.active('game')) SoftEnd.finish('game'); }, 6500); },
    };
    api.track = (k, v) => this.track(k, v);
    const rec = this.statRec(g.id); rec.plays++; this.saveStatsSoon();
    try { this.inst = g.play(stage, i, api) || {}; }
    catch (e) { console.error(e); toast('Ups, dieses Level klemmt.'); this.inst = null; }
    this.logStart();
    if (Sfx.on) Sfx.preload();
    Sfx.use(g.sounds);
    if (g.music) Music.play(g.music);
    if (window.Live) Live.reportSoon();
  },

  stopGame() {
    if (this.inst && this.inst.destroy) { try { this.inst.destroy(); } catch (e) { console.warn(e); } }
    this.inst = null;
    Speech.stop(); Music.stop(); Fx.clear(); Sfx.use('');
    this.logEnd();
  },

  onWin(stars) {
    const g = this.current; const i = this.level;
    stars = Math.max(1, Math.min(3, stars || 1));
    const before = this.stars(g.id)[i] || 0;
    this.setStars(g.id, i, stars);
    const rec = this.statRec(g.id); rec.wins++; rec.stars += stars; this.saveStatsSoon();
    this.winsInRow++;
    if (window.Insel) Insel.round(g.id);
    Music.pause(); sfx('win');
    const last = i >= g.total - 1;
    const pause = this.winsInRow >= 3 && this.winsInRow % 3 === 0;
    $('#win-stars').innerHTML = [1, 2, 3].map((k) => `<img class="${k <= stars ? 'on' : ''}" src="assets/ui/star_big.png" alt="${k <= stars ? 'Stern' : ''}">`).join('');
    $('#win-title').textContent = last ? 'Du hast alle Level geschafft! 🏆' : pick(['Super gemacht!', 'Toll!', 'Klasse!', 'Geschafft!', 'Prima!']);
    $('#win-text').textContent = pause
      ? 'Du warst richtig fleißig! Wie wäre es jetzt mit einer Pause? Trink etwas, beweg dich ein bisschen. 🧃'
      : stars < 3 ? (before >= stars ? '' : 'Schaffst du es auch mit drei Sternen?') : '';
    const lastRound = SoftEnd.active('game') || (gameRemainingSec() <= 0 && !this.isFree(g));
    $('#win-next').hidden = last || lastRound;
    $('#win-again').hidden = lastRound;
    if (lastRound) { $('#win-text').textContent = 'Das war die letzte Runde für heute. 🌙'; setTimeout(() => { if (!$('#game-win').hidden) SoftEnd.finish('game'); }, 7000); }
    $('#win-pause').classList.toggle('primary', pause);
    $('#win-next').classList.toggle('primary', !pause);
    $('#game-win').hidden = false;
    const line = $('#win-title').textContent + ' ' + (stars === 3 ? 'Drei Sterne!' : stars === 2 ? 'Zwei Sterne.' : 'Ein Stern.') + (pause ? ' ' + $('#win-text').textContent.replace('🧃', '') : '');
    if (window.Clips) Clips.play('praise', { gap: 0, then: () => { if (!$('#game-win').hidden) say(line, { name: stars === 3 }); } }); else say(line, { name: stars === 3 });
    setTimeout(() => (pause ? $('#win-pause') : last ? $('#win-again') : $('#win-next')).focus(), 50);
  },

  back() {
    if (screen !== 'game') return goHome();
    if (this.mode === 'play' && this.current.direct) return this.openHub();
    if (this.mode === 'play') { this.stopGame(); this.mode = 'select'; $('#game-win').hidden = true; this.renderSelect(); if (window.Live) Live.reportSoon(); return; }
    this.openHub();
  },

  timeUp() {
    this.stopGame(); this.mode = 'hub'; $('#game-win').hidden = true;
    const tasks = settings.bonusFor !== 'video' && bonusLeft() > 0 && (settings.tasks || []).length;
    const video = remainingSec() > 0 && inAllowedWindow();
    say('Die Spielzeit ist für heute um.' + (tasks ? ' Mit einer Aufgabe kannst du dir mehr Zeit verdienen.' : video ? ' Du kannst aber noch Videos schauen.' : ''));
    toast('Die Spielzeit ist für heute um 🎮', 3500);
    if (tasks) show('tasks'); else goHome();
  },

  /* ---------- Verlauf für die Eltern ---------- */
  logStart() {
    if (!window.Live) return;
    const g = this.current;
    this.entry = { lid: uid(), rid: null, day: todayKey(), device: device.id, video: 'game:' + g.id, title: g.endless ? `${g.title} – ${g.worlds[this.level].name}` : `${g.title} – Level ${this.level + 1}`, src: '🎮 Spiel', started: new Date().toISOString(), seconds: 0, dirty: true };
    Live.watch.push(this.entry); Live.saveWatch();
  },
  logEnd() { if (this.entry && window.Live) { Live.saveWatch(); Live.pushWatch(); } this.entry = null; },
  status() {
    if (screen !== 'game' || !this.current) return null;
    const g = this.current, playing = this.mode === 'play';
    const st = { id: g.id, title: g.title, emoji: g.emoji, level: playing ? this.level + 1 : 0 };
    if (g.renderPicker || g.direct) { st.free = true; st.doing = g.doing || 'malt'; st.choosing = g.choosing || 'sucht ein Bild aus'; st.pic = playing && g.worlds[this.level] ? g.worlds[this.level].name : ''; }
    return st;
  },
};
window.GameKit = GameKit;
window.starPile = starPile;

/* Sekundentakt: Zeitkonto und Verlauf */
setInterval(() => {
  if (screen !== 'game' || GameKit.mode !== 'play' || document.hidden) return;
  if (GameKit.entry) { GameKit.entry.seconds++; GameKit.entry.dirty = true; if (GameKit.entry.seconds % 15 === 0) Live.saveWatch(); }
  const rec = GameKit.statRec(); if (rec) { rec.sec++; if (rec.sec % 30 === 0) GameKit.saveStatsSoon(); }
  if (!GameKit.counting()) return;
  addGameSec(1);
  if (day.gameSec % 5 === 0) saveDay();
  if (day.gameSec % 30 === 0 && window.Sync) Sync.pushUsageSoon();
  const rem = gameRemainingSec();
  SoftEnd.tick('game', rem);
  if (rem <= 0 && SoftEnd.allow('game')) { updateTimers(); return; }
  if (rem <= 0) { saveDay(); if (window.Sync) Sync.pushUsageSoon(); if (SoftEnd.active('game')) SoftEnd.finish('game'); else GameKit.timeUp(); return; }
  updateTimers();
}, 1000);

/* ---------- Bedienung ---------- */
$('#btn-open-games').addEventListener('click', () => GameKit.openHub());
$('#games-grid').addEventListener('click', (e) => { const c = e.target.closest('[data-game]'); if (c) { sfx('click'); GameKit.openGame(c.dataset.game); } });
$('#btn-game-back').addEventListener('click', () => GameKit.back());
$('#btn-game-say').addEventListener('click', () => {
  if (GameKit.mode === 'play' && GameKit.inst && GameKit.inst.repeat) GameKit.inst.repeat();
  else if (GameKit.current) say(GameKit.current.about);
});
$('#btn-game-sfx').addEventListener('click', () => {
  Sfx.on = !Sfx.on; store.set('kk.sfx', Sfx.on);
  $('#btn-game-sfx').textContent = Sfx.on ? '🔊' : '🔇';
  if (!Sfx.on) Music.stop();
  else if (GameKit.mode === 'play' && GameKit.current && GameKit.current.music) Music.play(GameKit.current.music);
});
$('#btn-game-sfx').textContent = Sfx.on ? '🔊' : '🔇';
$('#game-stage').addEventListener('click', (e) => {
  if (e.target.closest('.mode-ear')) return;
  const b = e.target.closest('[data-lvl]'); if (!b || GameKit.mode !== 'select') return;
  sfx('click'); GameKit.startLevel(Number(b.dataset.lvl));
});
$('#win-again').addEventListener('click', () => GameKit.startLevel(GameKit.level));
$('#win-next').addEventListener('click', () => GameKit.startLevel(GameKit.level + 1));
$('#win-list').addEventListener('click', () => GameKit.back());
$('#win-pause').addEventListener('click', () => { if (SoftEnd.active('game')) return SoftEnd.finish('game'); GameKit.stopGame(); GameKit.mode = 'hub'; $('#game-win').hidden = true; if (window.Calm) Calm.open(goHome); else goHome(); });
$('#game-stage').addEventListener('click', (e) => { const h = e.target.closest('[data-wsay]'); if (h) { sfx('click'); say(h.dataset.wsay); } });
$('#game-hint').addEventListener('click', () => { const t = $('#game-hint').textContent; if (t) say(t.replace(/[⭐·💎]/g, ' ')); });
$('#btn-calm').addEventListener('click', () => { sfx('click'); if (window.Calm) Calm.open(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) Speech.stop(); });

window.renderGames = () => GameKit.renderHub();
window.renderGame = () => GameKit.render();

/* ================================================================
 * Quiz-Baustein für Lernspiele
 * tasks: [{ say, html, choices: [{ label, value, say? }], answer, wide? }]
 *     oder [{ say, html?, custom(box, ctx) }]  – ctx: ok(), fail(), say()
 * Sterne: 0 Fehler = 3, bis 2 Fehler = 2, sonst 1.
 * ================================================================ */
/** Weiße Pfeil-Symbole für Steuerknöpfe. */
const PADI = (() => {
  const ic = (x) => `<svg class="padi" viewBox="0 0 48 48" aria-hidden="true">${x}</svg>`;
  const tri = (d) => ic(`<path transform="rotate(${d} 24 24)" d="M24 11 L39 33 H9 Z" fill="#fff" stroke="#fff" stroke-width="7" stroke-linejoin="round"/>`);
  return { up: tri(0), right: tri(90), down: tri(180), left: tri(270),
    jump: ic('<path d="M24 5 L41 23 H31 V35 H17 V23 H7 Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M12 43 H36" stroke="#fff" stroke-width="6" stroke-linecap="round"/>'),
    drop: ic('<path d="M24 34 L41 17 H31 V5 H17 V17 H7 Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M9 43 H39" stroke="#fff" stroke-width="6" stroke-linecap="round"/>'),
    rot: ic('<path d="M38 24 A14 14 0 1 1 32 12.500" fill="none" stroke="#fff" stroke-width="6.500" stroke-linecap="round"/><path d="M27 3 L42 13 L27 21 Z" fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>') };
})();
const PRAISE = ['Richtig!', 'Super!', 'Genau!', 'Toll!', 'Prima!', 'Klasse!', 'Stimmt!'];
function runQuiz(stage, api, tasks) {
  let i = 0, errors = 0, wrongThis = false, cleanup = null, stopWait = () => {}, dead = false;
  stage.innerHTML = `<div class="quiz"><div class="g-progress"></div><div class="quiz-frame"><div class="quiz-host">${ani((GameKit.current && GameKit.current.host) || '🦉')}</div><div class="quiz-box"></div></div></div>`;
  const host = stage.querySelector('.quiz-host');
  const react = (c) => { host.classList.remove('yay', 'oops'); void host.offsetWidth; host.classList.add(c); };
  const prog = stage.querySelector('.g-progress'); const box = stage.querySelector('.quiz-box');
  const marks = [];
  const drawProg = () => { prog.innerHTML = tasks.map((_, k) => `<i class="${marks[k] || ''} ${k === i ? 'now' : ''}"></i>`).join(''); };

  function next() {
    if (dead) return;
    if (cleanup) { try { cleanup(); } catch { /* egal */ } cleanup = null; }
    if (i >= tasks.length) return api.win(errors === 0 ? 3 : errors <= 2 ? 2 : 1);
    if (api.track) api.track('tasks', 1);
    wrongThis = false; drawProg();
    const t = tasks[i];
    box.innerHTML = `${t.html || ''}`;
    if (t.custom) {
      cleanup = t.custom(box, {
        ok: () => good(),
        fail: () => { react('oops'); if (!wrongThis) { errors++; wrongThis = true; if (api.track) api.track('errors', 1); } sfx('bad'); },
        say: api.say,
      }) || null;
    } else {
      const ch = el('div', 'g-choices' + (t.wide ? ' wide' : ''));
      ch.innerHTML = t.choices.map((c, k) => `<button class="g-choice" data-k="${k}">${c.label}</button>`).join('');
      box.appendChild(ch);
      ch.addEventListener('click', (e) => {
        const b = e.target.closest('[data-k]'); if (!b || b.disabled) return;
        const c = t.choices[Number(b.dataset.k)];
        if (String(c.value) === String(t.answer)) { b.classList.add('right'); ch.querySelectorAll('button').forEach((x) => (x.disabled = true)); good(); }
        else {
          b.classList.add('wrong'); b.disabled = true; sfx('bad'); react('oops');
          if (!wrongThis) { errors++; wrongThis = true; if (api.track) api.track('errors', 1); }
          api.say(pick(['Hmm, nochmal.', 'Fast! Versuch es nochmal.', 'Noch nicht. Schau genau hin.']));
        }
      });
      if (document.documentElement.classList.contains('tv')) setTimeout(() => ch.querySelector('button').focus(), 50);
    }
    if (t.say) api.say(t.say);
  }
  function good() {
    marks[i] = wrongThis ? 'miss' : 'ok'; sfx('good'); react('yay');
    api.say(pick(PRAISE));
    i++; drawProg();
    stopWait = Speech.whenQuiet(next, 1100, 2000);   // das Lob aussprechen lassen
  }
  next(); Speech.preload(PRAISE);
  return {
    destroy() { dead = true; stopWait(); if (cleanup) try { cleanup(); } catch { /* egal */ } },
    repeat() { const t = tasks[i]; if (t && t.say) api.say(t.say); },
  };
}

/** Antwortmöglichkeiten rund um die richtige Zahl. */
function numChoices(ans, n = 3, min = 0, max = 100, spread = 3) {
  const set = new Set([ans]); let guard = 0;
  while (set.size < n && guard++ < 200) {
    const v = ans + (rnd(spread * 2 + 1) - spread);
    if (v >= min && v <= max) set.add(v);
  }
  for (let v = min; set.size < n && v <= max; v++) set.add(v);
  return shuffle([...set]).map((v) => ({ label: String(v), value: v }));
}
