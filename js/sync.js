/* Kinderkino – Elternkonto & Abgleich zwischen Geräten über PocketBase.
 *
 * Collections (siehe server/pb_migrations):
 *   families    – eine Zeile pro Konto: alle Einstellungen (Kanäle, Aufgaben, Limits, PIN-Hash)
 *   usage       – eine Zeile pro Konto, Tag und Gerät: geschaute Sekunden, Extra-Minuten
 *   completions – erledigte Aufgaben (sofort freigegeben per PIN oder Anfrage an die Eltern)
 *
 * Jedes Gerät schreibt nur seine eigene usage-Zeile – dadurch gibt es keine Konflikte;
 * die Summe über alle Geräte ergibt das Tageskonto der Familie. */
'use strict';

/* ---------- Einstellungen zusammenführen (statt sich gegenseitig zu überschreiben) ----------
 * base   = Stand, den dieses Gerät zuletzt mit dem Server abgeglichen hat
 * local  = Stand auf diesem Gerät (evtl. mit eigenen, noch nicht hochgeladenen Änderungen)
 * server = aktueller Stand auf dem Server (evtl. von einem anderen Gerät geändert)
 * Regel: Was dieses Gerät seit „base“ geändert hat, gewinnt – alles andere kommt vom Server.
 * Kanäle und Aufgaben werden einzeln zusammengeführt (Hinzufügen/Löschen auf beiden Seiten bleibt erhalten). */
const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const cloneJson = (x) => JSON.parse(JSON.stringify(x ?? null));
function mergeList(base, local, server, idOf) {
  const B = new Map(base.map((x) => [idOf(x), x]));
  const L = new Map(local.map((x) => [idOf(x), x]));
  const S = new Set(server.map(idOf));
  const out = [];
  for (const x of server) {
    const k = idOf(x);
    if (!L.has(k)) { if (!B.has(k)) out.push(x); continue; }   // neu auf dem Server / hier gelöscht
    out.push(sameJson(L.get(k), B.get(k)) ? x : L.get(k));      // hier geändert → hier gewinnt
  }
  for (const x of local) { const k = idOf(x); if (!S.has(k) && !B.has(k)) out.push(x); } // hier neu
  return out;
}
function mergeSettings(base, local, server) {
  base = base || {}; local = local || {}; server = server || {};
  const out = {};
  for (const k of new Set([...Object.keys(server), ...Object.keys(local)])) {
    if (k === 'sources') out[k] = mergeList(base.sources || [], local.sources || [], server.sources || [], (s) => s.key);
    else if (k === 'tasks') out[k] = mergeList(base.tasks || [], local.tasks || [], server.tasks || [], (t) => t.id);
    else out[k] = sameJson(local[k], base[k]) ? server[k] : local[k];
  }
  return out;
}

const Sync = {
  pb: null,
  base: store.get('kk.settingsBase', null),
  ready: false,
  _dirty: store.get('kk.settingsDirty', false),
  url: '',
  familyId: store.get('kk.familyId', null),
  settingsStamp: store.get('kk.settingsStamp', ''),
  lastSync: null,
  status: 'aus',
  _pushTimer: null,
  _usageTimer: null,
  _complTimer: null,
  _subscribed: false,
  _lastPushedUsage: null,

  get configured() { return !!this.pb; },
  get loggedIn() { return !!(this.pb && this.pb.authStore.isValid && this.pb.authStore.record); },
  get userId() { return this.pb?.authStore.record?.id || ''; },
  get email() { return this.pb?.authStore.record?.email || ''; },
  /** Familien-Datensätze gehören immer dem Hauptkonto – auch wenn ein eingeladener Elternteil angemeldet ist. */
  get ownerId() { const r = this.pb?.authStore.record; return (r && (r.family_owner || r.id)) || ''; },
  get isMember() { return !!this.pb?.authStore.record?.family_owner; },
  get displayName() { const r = this.pb?.authStore.record; return (r && (r.name || String(r.email || '').split('@')[0])) || ''; },

  /* ---------- Verbindung ---------- */
  async init() {
    if (!window.PocketBase) return;
    let url = store.get('kk.server', '') || (window.KK_CONFIG && KK_CONFIG.pocketbaseUrl) || '';
    if (!url) url = await this.detectSameOrigin();
    if (!url) return;
    this.connect(url);
    // Abgelaufene Anmeldung merken, damit der Elternbereich darauf hinweisen kann
    if (!this.pb.authStore.isValid && this.pb.authStore.token) this.noteLostLogin();
    if (this.pb.authStore.isValid) await this.refreshAuth(true);
    if (this.loggedIn) await this.start(); else await this.loadServerConfig();
  },

  /** Läuft die App direkt aus PocketBase (pb_public)? Dann ist der Server dieselbe Adresse. */
  async detectSameOrigin() {
    if (location.protocol === 'file:') return '';
    try {
      const r = await fetch(new URL('api/health', location.origin + '/'), { cache: 'no-store' });
      const j = await r.json();
      return r.ok && j && j.code === 200 ? location.origin : '';
    } catch { return ''; }
  },

  connect(url) {
    this.url = url.replace(/\/+$/, '');
    this.pb = new PocketBase(this.url);
    this.pb.autoCancellation(false);
  },

  async setServer(url) {
    url = String(url || '').trim();
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
    if (url) {
      const r = await fetch(url.replace(/\/+$/, '') + '/api/health').catch(() => null);
      if (!r || !r.ok) throw new Error('Unter dieser Adresse antwortet kein PocketBase-Server.');
    }
    await this.logout();
    store.set('kk.server', url);
    if (url) this.connect(url); else { this.pb = null; this.url = ''; }
  },

  /* ---------- Konto ---------- */
  async register(email, password, { start = '', childName = '' } = {}) {
    await this.pb.collection('users').create({ email, password, passwordConfirm: password, ...(start ? { start } : {}) });
    this.fresh = { childName };                    // neue Familie: beginnt mit der Vorlage (bootstrapFamily)
    return this.login(email, password);
  },

  async login(email, password) {
    await this.pb.collection('users').authWithPassword(email, password);
    this.lostLogin = ''; store.set('kk.lostLogin', ''); this._authAt = Date.now();
    await this.start();
  },

  /** Anmeldung regelmäßig verlängern – Kiosk-Geräte laufen oft tagelang ohne Neuladen. */
  lostLogin: store.get('kk.lostLogin', ''),
  _authAt: 0,
  async refreshAuth(force = false) {
    if (!this.pb || !this.pb.authStore.isValid) return;
    if (!force && Date.now() - this._authAt < 6 * 3600_000) return;
    try { await this.pb.collection('users').authRefresh(); this._authAt = Date.now(); }
    catch (e) { if (e.status === 401 || e.status === 403 || e.status === 404) { this.noteLostLogin(); this.pb.authStore.clear(); } }
  },
  noteLostLogin() {
    const mail = this.pb?.authStore.record?.email || store.get('kk.lostLogin', '') || '?';
    this.lostLogin = mail; store.set('kk.lostLogin', mail);
    this.stopRealtime(); this.ready = false; this.status = 'abgemeldet';
    if (typeof screen !== 'undefined' && screen === 'parent' && window.renderParent) renderParent();
  },

  async logout() {
    this.lostLogin = ''; store.set('kk.lostLogin', '');
    if (window.Call && Call.pc) Call.end('');
    this.stopRealtime();
    if (window.Live) { Live.devices = {}; Live.recId = null; store.set('kk.devRec', null); }
    if (this.pb) this.pb.authStore.clear();
    this.familyId = null; store.set('kk.familyId', null);
    this.settingsStamp = ''; store.set('kk.settingsStamp', '');
    this.ready = false; this.setBase(null); this.setDirty(false);
    store.set('kk.complSince', '');
    this.status = 'aus';
  },

  /** Mit Einladungscode einer Familie beitreten: neues Konto anlegen oder das angemeldete verbinden. */
  async join(code, { email, password, name } = {}) {
    if (this.loggedIn) {
      await this.pb.send('/api/kk/join', { method: 'POST', body: { code, name } });
      await this.resetFamilyState();
      await this.pb.collection('users').authRefresh();
      return this.start();
    }
    await this.pb.send('/api/kk/join', { method: 'POST', body: { code, name, email, password } });
    return this.login(email, password);
  },

  /** Lokalen Abgleich-Stand vergessen (beim Wechsel in eine andere Familie gilt der Server). */
  async resetFamilyState() {
    this.stopRealtime(); clearInterval(this._loop); this.ready = false;
    if (window.Live) { Live.devices = {}; Live.recId = null; store.set('kk.devRec', null); }
    this.familyId = null; store.set('kk.familyId', null);
    this.settingsStamp = ''; store.set('kk.settingsStamp', '');
    this.setBase(null); this.setDirty(false); store.set('kk.complSince', '');
  },

  family() { return this.pb.send('/api/kk/family', { method: 'GET' }); },
  invite() { return this.pb.send('/api/kk/invite', { method: 'POST' }); },
  async removeMember(id) {
    await this.pb.send('/api/kk/family/remove', { method: 'POST', body: { id } });
    if (id === this.userId) { await this.resetFamilyState(); await this.pb.collection('users').authRefresh(); await this.start(); }
  },
  async setName(name) {
    await this.pb.collection('users').update(this.userId, { name });
    await this.pb.collection('users').authRefresh();
  },

  /** Konto mit allen Daten der Familie löschen. */
  async deleteAccount() {
    await this.pb.collection('users').delete(this.userId);
    await this.logout();
  },

  async resetPassword(email) {
    await this.pb.collection('users').requestPasswordReset(email);
  },

  /* ---------- Start nach Anmeldung ---------- */
  async start() {
    await this.loadServerConfig();
    this.ready = false;
    await this.bootstrapFamily();
    this.ready = true;
    if (this._dirty) await this.pushSettings();
    await this.fullSync();
    this.startRealtime();
    clearInterval(this._loop);
    this._loop = setInterval(() => this.tick(), 15000);
  },

  /** Fähigkeiten des Servers abfragen (z. B. zentraler YouTube-Schlüssel). */
  youtubeProxy: store.get('kk.ytProxy', false),
  tts: store.get('kk.tts', false),
  signup: 'open', op: false, opFamily: false, fresh: null,   // Registrierung offen oder nur per Startlink; Betreiber?
  chirp: false,                                   // Google-Stimme auf dem Server eingerichtet?
  async loadServerConfig() {
    try {
      const c = await this.pb.send('/api/kk/config', { method: 'GET' });
      this.youtubeProxy = !!(c && c.youtube);
      this.tts = !!(c && c.tts); this.chirp = !!(c && c.chirp); this.signup = (c && c.signup) || 'open'; this.op = !!(c && c.op); this.opFamily = !!(c && c.opFamily);
    } catch { this.youtubeProxy = false; this.tts = false; }
    store.set('kk.tts', this.tts);
    store.set('kk.ytProxy', this.youtubeProxy);
  },

  /** Familien-Datensatz holen; existiert keiner, werden die Einstellungen dieses Geräts hochgeladen. */
  async bootstrapFamily() {
    let fam = null;
    try {
      fam = await this.pb.collection('families').getFirstListItem(this.pb.filter('owner = {:o}', { o: this.ownerId }));
    } catch (e) { if (e.status !== 404) throw e; }

    const serverHasData = fam && fam.settings && (fam.settings.pinHash || (fam.settings.sources || []).length);
    if (!serverHasData) {
      if (this.fresh) await this.applyTemplate(this.fresh);
      const body = { owner: this.ownerId, settings };
      fam = fam ? await this.pb.collection('families').update(fam.id, { settings }) : await this.pb.collection('families').create(body);
      this.setBase(fam.settings); this.setDirty(false);
    } else {
      // Ohne gemeinsamen Stand (erste Anmeldung, ältere Version) ist der Server maßgeblich.
      // Sonst bleiben Änderungen, die dieses Gerät offline gemacht hat, erhalten (setDirty → später hochladen).
      if (!this.base) this.setDirty(false);
      this.applyRemoteSettings(fam);
    }
    this.familyId = fam.id; store.set('kk.familyId', fam.id);
    this.settingsStamp = fam.updated; store.set('kk.settingsStamp', fam.updated);
  },

  /** Neue Familie: Kanäle der Vorlage, Name des Kindes, Google-Stimme (falls eingerichtet). Eigene Kanäle bleiben. */
  async applyTemplate({ childName }) {
    this.fresh = null;
    if (childName) settings.childName = childName;
    if (this.chirp && !settings.voice) settings.voice = 'chirp';
    if (!settings.sources.length) {
      try {
        const t = await this.pb.send('/api/kk/vorlage', { method: 'GET' });
        settings.sources = t.sources || []; settings.hiddenVideos = t.hiddenVideos || {}; settings.hideShorts = t.hideShorts !== false;
      } catch (e) { console.warn('Vorlage', e); }
    }
    store.set('kk.settings', settings);
  },

  setBase(s) { this.base = s ? cloneJson(s) : null; store.set('kk.settingsBase', this.base); },
  setDirty(d) { this._dirty = d; store.set('kk.settingsDirty', d); },

  applyRemoteSettings(fam) {
    const oldSources = JSON.stringify(settings.sources.map((s) => s.key + (s.enabled === false ? '-' : '+')));
    const oldShorts = settings.hideShorts;
    const server = fam.settings || {};
    // Eigene, noch nicht hochgeladene Änderungen nicht verwerfen, sondern einmischen
    const next = this._dirty && this.base ? mergeSettings(this.base, settings, server) : server;
    this.setBase(server);
    if (this._dirty && sameJson(next, server)) this.setDirty(false);
    settings = Object.assign({}, DEFAULTS, next);
    store.set('kk.settings', settings); // nicht zurückschicken
    this.settingsStamp = fam.updated; store.set('kk.settingsStamp', fam.updated);
    const newSources = JSON.stringify(settings.sources.map((s) => s.key + (s.enabled === false ? '-' : '+')));
    if (oldShorts !== settings.hideShorts) { cache = {}; saveCache(); }
    if (oldSources !== newSources || oldShorts !== settings.hideShorts) refreshAll();
    rerender();
  },

  /* ---------- Einstellungen hochladen (gebündelt) ---------- */
  queueSettingsPush() {
    if (!this.pb || !this.pb.authStore.isValid) return;
    this.setDirty(true);
    if (!this.ready || !this.familyId) return; // wird nach dem Start hochgeladen
    clearTimeout(this._pushTimer);
    this._pushTimer = setTimeout(() => this.pushSettings(), 800);
  },
  async pushSettings() {
    clearTimeout(this._pushTimer); this._pushTimer = null;
    if (!this.loggedIn || !this.familyId || !this.ready) return;
    const col = this.pb.collection('families');
    try {
      // Hat ein anderes Gerät inzwischen etwas geändert? Dann zusammenführen statt überschreiben.
      const fam = await col.getOne(this.familyId);
      let next = settings;
      if (fam.updated !== this.settingsStamp) next = mergeSettings(this.base || fam.settings, settings, fam.settings || {});
      const r = sameJson(next, fam.settings) ? fam : await col.update(this.familyId, { settings: next });
      this.setDirty(false);
      if (!sameJson(next, settings)) this.applyRemoteSettings(r); // Änderungen der anderen übernehmen
      else { this.setBase(r.settings); this.settingsStamp = r.updated; store.set('kk.settingsStamp', r.updated); }
      this.markSynced();
    } catch (e) { this.markError(e); }
  },

  /* ---------- Zeitkonto ---------- */
  pushUsageSoon() {
    if (!this.loggedIn) return;
    clearTimeout(this._usageTimer);
    this._usageTimer = setTimeout(() => this.pushUsage(), 500);
  },

  async pushUsage() {
    if (!this.loggedIn) return;
    const col = this.pb.collection('usage');
    if (day.recordDate !== day.date) day.recordId = null;
    const body = { used_sec: day.usedSec, extra_min: day.extraMin, game_sec: day.gameSec, extra_game_min: day.extraGameMin };
    try {
      if (day.recordId) {
        try { await col.update(day.recordId, body); }
        catch (e) { if (e.status === 404) day.recordId = null; else throw e; }
      }
      if (!day.recordId) {
        let r;
        try {
          r = await col.create({ owner: this.ownerId, day: day.date, device: device.id, ...body });
        } catch (e) {
          // Zeile gibt es schon (z. B. nach Neuinstallation) → übernehmen und höheren Stand behalten
          r = await col.getFirstListItem(this.pb.filter('day = {:d} && device = {:v}', { d: day.date, v: device.id }));
          day.usedSec = Math.max(day.usedSec, r.used_sec || 0);
          day.extraMin = Math.max(day.extraMin, r.extra_min || 0);
          day.gameSec = Math.max(day.gameSec, r.game_sec || 0);
          day.extraGameMin = Math.max(day.extraGameMin, r.extra_game_min || 0);
          r = await col.update(r.id, { used_sec: day.usedSec, extra_min: day.extraMin, game_sec: day.gameSec, extra_game_min: day.extraGameMin });
        }
        day.recordId = r.id; day.recordDate = day.date;
      }
      this._lastPushedUsage = { used_sec: day.usedSec, extra_min: day.extraMin, game_sec: day.gameSec, extra_game_min: day.extraGameMin };
      day.dirty = false; saveDay();
      this.markSynced();
    } catch (e) { this.markError(e); }
  },

  async pullUsage() {
    const rows = await this.pb.collection('usage').getFullList({
      filter: this.pb.filter('day = {:d} && device != {:v}', { d: todayKey(), v: device.id }),
    });
    others = { date: todayKey(), rows: rows.map((r) => ({ device: r.device, used_sec: r.used_sec || 0, extra_min: r.extra_min || 0, game_sec: r.game_sec || 0, extra_game_min: r.extra_game_min || 0 })) };
    saveOthers();
  },

  onUsageEvent(e) {
    const r = e.record; if (r.day !== todayKey()) return;
    if (r.device === device.id) {
      // Änderung von außen an der eigenen Zeile (z. B. „Heute zurücksetzen“ vom Eltern-Handy)
      const p = this._lastPushedUsage;
      if (p && p.used_sec === r.used_sec && p.extra_min === r.extra_min && (p.game_sec || 0) === (r.game_sec || 0) && (p.extra_game_min || 0) === (r.extra_game_min || 0)) return;
      day.usedSec = r.used_sec || 0; day.extraMin = r.extra_min || 0; day.gameSec = r.game_sec || 0; day.extraGameMin = r.extra_game_min || 0;
      day.recordId = r.id; day.recordDate = r.day;
      this._lastPushedUsage = { used_sec: day.usedSec, extra_min: day.extraMin, game_sec: day.gameSec, extra_game_min: day.extraGameMin };
      saveDay(); updateTimers(); return;
    }
    if (others.date !== todayKey()) others = { date: todayKey(), rows: [] };
    const i = others.rows.findIndex((x) => x.device === r.device);
    const row = { device: r.device, used_sec: r.used_sec || 0, extra_min: r.extra_min || 0, game_sec: r.game_sec || 0, extra_game_min: r.extra_game_min || 0 };
    if (e.action === 'delete') { if (i >= 0) others.rows.splice(i, 1); } else if (i >= 0) others.rows[i] = row; else others.rows.push(row);
    saveOthers(); updateTimers();
    if (screen === 'parent') rerender();
  },

  /* ---------- Erledigte Aufgaben ---------- */
  fromServer(r) {
    return { id: r.id, day: r.day, task_id: r.task_id, title: r.title, emoji: r.emoji, minutes: r.minutes || 0, status: r.status, via: r.via, by: r.by || '', device: r.device, created: r.created };
  },

  mergeCompletion(r, { quiet = false } = {}) {
    const i = completions.findIndex((c) => c.id === r.id);
    const prev = i >= 0 ? completions[i] : null;
    const starsBefore = starCount();
    const c = this.fromServer(r);
    if (i >= 0) completions[i] = c; else completions.push(c);
    saveCompletions();
    if (!quiet) this.onCompletionChanged(prev, c, starsBefore);
  },

  onCompletionChanged(prev, c, starsBefore) {
    // Kindergerät: Antwort auf eigene Anfrage
    if (c.device === device.id && prev && prev.status === 'pending' && c.status !== 'pending') {
      if (c.status === 'approved') rewardCelebration(c, starsBefore);
      else toast(`${c.emoji} Mama oder Papa sagen: noch nicht ganz fertig 🙂`, 4000);
    }
    // Elterngerät: neue Anfrage
    if (!prev && c.status === 'pending' && c.device !== device.id) notifyParent(c);
    rerender();
  },

  async pushCompletions() {
    if (!this.loggedIn) return;
    let changed = false;
    for (const c of completions.filter((x) => x.local)) {
      try {
        const r = await this.pb.collection('completions').create({
          owner: this.ownerId, day: c.day, task_id: c.task_id, title: c.title, emoji: c.emoji,
          minutes: c.minutes, status: c.status, via: c.via, device: c.device,
        });
        // Falls das Echtzeit-Ereignis schneller war: Doppel entfernen
        completions = completions.filter((x) => x === c || x.id !== r.id);
        Object.assign(c, this.fromServer(r)); delete c.local; changed = true;
      } catch (e) { this.markError(e); break; }
    }
    if (changed) { saveCompletions(); this.markSynced(); }
  },
  pushCompletionsSoon() {
    if (!this.loggedIn) return;
    clearTimeout(this._complTimer);
    this._complTimer = setTimeout(() => this.pushCompletions(), 300);
  },

  async pullCompletions() {
    const since = store.get('kk.complSince', '');
    const rows = await this.pb.collection('completions').getFullList({
      filter: since ? this.pb.filter('updated >= {:s}', { s: since }) : '',
      sort: 'updated',
    });
    if (!since) {
      // Erster Abgleich: Server ist maßgeblich, nur noch nicht hochgeladene lokale Einträge behalten
      completions = completions.filter((c) => c.local);
    }
    for (const r of rows) this.mergeCompletion(r, { quiet: true });
    if (rows.length) store.set('kk.complSince', rows[rows.length - 1].updated);
  },

  /** Anfrage vom Kindergerät an die Eltern. */
  async createRequest(task) {
    if (!this.loggedIn) throw new Error('offline');
    const minutes = Math.min(task.minutes, bonusLeft());
    const r = await this.pb.collection('completions').create({
      owner: this.ownerId, day: todayKey(), task_id: task.id, title: task.title, emoji: task.emoji,
      minutes, status: 'pending', via: 'remote', device: device.id,
    });
    this.mergeCompletion(r, { quiet: true });
    return r;
  },

  /** Eltern geben eine Anfrage frei oder lehnen ab. */
  async decide(id, ok) {
    const c = completions.find((x) => x.id === id); if (!c) return;
    const left = Math.max(0, settings.maxBonusPerDay - bonusMinToday());
    const body = ok ? { status: 'approved', minutes: Math.min(c.minutes, left), by: this.displayName } : { status: 'rejected', by: this.displayName };
    const r = await this.pb.collection('completions').update(id, body);
    this.mergeCompletion(r, { quiet: true });
    rerender();
  },

  /** Heute für alle Geräte zurücksetzen. */
  async resetToday() {
    const t = todayKey();
    const usage = await this.pb.collection('usage').getFullList({ filter: this.pb.filter('day = {:d}', { d: t }) });
    for (const u of usage) await this.pb.collection('usage').update(u.id, { used_sec: 0, extra_min: 0 });
    const comps = await this.pb.collection('completions').getFullList({ filter: this.pb.filter('day = {:d}', { d: t }) });
    for (const c of comps) await this.pb.collection('completions').delete(c.id);
  },

  /* ---------- Echtzeit ---------- */
  startRealtime() {
    if (this._subscribed || !this.loggedIn) return;
    this._subscribed = true;
    const pb = this.pb;
    pb.collection('completions').subscribe('*', (e) => {
      if (e.action === 'delete') { completions = completions.filter((c) => c.id !== e.record.id); saveCompletions(); rerender(); return; }
      this.mergeCompletion(e.record);
    }).catch(() => { this._subscribed = false; });
    pb.collection('usage').subscribe('*', (e) => this.onUsageEvent(e)).catch(() => {});
    if (window.Live) Live.onRealtime(pb);
    if (window.GameKit) GameKit.onRealtime(pb);
    pb.collection('families').subscribe('*', (e) => {
      if (e.action === 'update' && e.record.updated !== this.settingsStamp) this.applyRemoteSettings(e.record);
    }).catch(() => {});
  },

  stopRealtime() {
    clearInterval(this._loop);
    if (this.pb && this._subscribed) { try { this.pb.realtime.unsubscribe(); } catch { /* egal */ } }
    this._subscribed = false;
  },

  /* ---------- regelmäßig ---------- */
  async fullSync() {
    if (!this.loggedIn || !navigator.onLine) return;
    try {
      const fam = await this.pb.collection('families').getOne(this.familyId);
      if (fam.updated !== this.settingsStamp) this.applyRemoteSettings(fam);
      if (this._dirty) await this.pushSettings();
      if (window.Clips) Clips.refresh();
      await this.pushCompletions();
      await this.pullCompletions();
      await this.pushUsage();
      await this.pullUsage();
      if (window.Live) await Live.sync();
      if (window.GameKit) await GameKit.sync();
      this.markSynced();
      rerender();
    } catch (e) {
      if (e.status === 404 && this.familyId) { this.familyId = null; await this.bootstrapFamily().catch(() => {}); }
      this.markError(e);
    }
  },

  async tick() {
    if (this.pb && this.ready && !this.pb.authStore.isValid) { this.noteLostLogin(); return; }
    if (!this.loggedIn || !navigator.onLine) return;
    await this.refreshAuth();
    if (!this._subscribed) this.startRealtime();
    // Falls Echtzeit-Nachrichten verloren gingen (Handy im Standby): Einstellungen jede Minute prüfen
    if (this.familyId && this.ready && Date.now() - (this._famCheck || 0) > 60000) {
      this._famCheck = Date.now();
      try {
        const fam = await this.pb.collection('families').getOne(this.familyId);
        if (fam.updated !== this.settingsStamp) this.applyRemoteSettings(fam);
      } catch (e) { this.markError(e); }
    }
    if (this._dirty && !this._pushTimer) await this.pushSettings();
    if (day.dirty) await this.pushUsage();
    if (completions.some((c) => c.local)) await this.pushCompletions();
    try { await this.pullUsage(); updateTimers(); } catch (e) { this.markError(e); }
    if (window.Live) Live.tick();
  },

  markSynced() { this.lastSync = new Date(); this.status = 'ok'; },
  markError(e) { console.warn('Sync-Fehler', e); this.status = 'fehler'; },
};
window.Sync = Sync;

/* ---------- Benachrichtigung auf dem Elterngerät ---------- */
function notifyParent(c) {
  const text = `${c.emoji} ${c.title} – +${c.minutes} Min?`;
  toast('📨 Neue Anfrage: ' + text, 5000);
  try { navigator.vibrate && navigator.vibrate([100, 60, 100]); } catch { /* egal */ }
  if (document.hidden && 'Notification' in window && Notification.permission === 'granted' && navigator.serviceWorker) {
    navigator.serviceWorker.ready.then((reg) => reg.showNotification('Kinderkino: Aufgabe erledigt?', {
      body: text, icon: 'icons/icon-192.png', tag: 'kk-' + c.id,
    })).catch(() => {});
  }
}

document.addEventListener('visibilitychange', () => { if (!document.hidden) Sync.fullSync(); });
window.addEventListener('online', () => Sync.fullSync());
