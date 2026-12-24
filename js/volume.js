/* Kinderkino – Lautstärke aus der Ferne und Höchstgrenze.
 * Die Eltern stellen im Elternbereich (Heute → Geräte gerade) pro Kindergerät die Lautstärke ein
 * und legen eine Höchstgrenze fest. Gespeichert in den Familien-Einstellungen:
 *   settings.volume = { max: 0–100, dev: { <Geräte-ID>: { v: 0–100, m: stumm, t: Zeitpunkt } } }
 * Android-App (ab 1.3): echte Geräte-Lautstärke + Tasten werden auf die Höchstgrenze begrenzt.
 * Sonst (Browser, ältere App): Lautstärke innerhalb von Kinderkino (YouTube, Spiele, Musik, Stimme). */
'use strict';

const Volume = {
  native: null,        // null = unbekannt, true/false nach dem ersten Versuch
  sys: null,           // aktuelle Geräte-Lautstärke in % (nur Android-App)
  _applied: '',

  cfg() { return settings.volume || {}; },
  max() { const m = Number(this.cfg().max); return m >= 0 && m <= 100 ? m : 100; },
  mine() { return (this.cfg().dev || {})[device.id] || null; },
  /** Gewünschte Lautstärke in % für dieses Gerät (Eltern-Einstellung, begrenzt). */
  level() {
    const d = this.mine();
    if (d && d.m) return 0;
    // ohne Eltern-Wert: die Lautstärke von vor dem Stummschalten (z. B. selbst mit den Tasten gestellt)
    const pre = store.get('kk.volPre', null);
    return Math.min(d && d.v >= 0 ? Number(d.v) : pre >= 0 && pre !== null ? Number(pre) : 100, this.max());
  },
  /** Faktor für Töne innerhalb von Kinderkino (1 = unverändert). Mit Android-App regelt das Gerät selbst. */
  gain() {
    if (this.native) { const d = this.mine(); return d && d.m ? 0 : 1; }
    return this.level() / 100;
  },

  /** Regelmäßig: Änderungen der Eltern anwenden. */
  async tick() {
    if (device.role === 'parent') return;
    const d = this.mine();
    // Beim Stummschalten die aktuelle Geräte-Lautstärke merken, damit „Ton an“ dorthin zurückgeht
    if (d && d.m && !this._muted && this.sys > 0) store.set('kk.volPre', this.sys);
    this._muted = !!(d && d.m);
    const key = JSON.stringify([d && d.v, d && d.m, d && d.t, this.max()]);
    if (window.Native && Native.available && this.native !== false) {
      try {
        if (key !== this._applied) {
          // Höchstgrenze immer setzen; Lautstärke nur, wenn die Eltern sie (neu) gestellt haben,
          // damit das Kind darunter weiterhin selbst mit den Tasten regeln kann.
          // Beim Start nur auslesen (Grenze gilt trotzdem) – erst eine neue Änderung der Eltern stellt die Lautstärke.
          // Stumm wird immer sofort angewendet.
          const first = !this._applied;
          const r = await Native.call('setVolume', { max: this.max(), level: d && (!first || d.m) ? this.level() : -1 });
          this._sysAt = Date.now();
          // „fixed“: Gerät ohne eigene Lautstärke (z. B. Fire TV am Fernseher) → Ton in Kinderkino regeln
          this.native = !(r && r.fixed); this.sys = r && !r.fixed ? r.level : null;
        } else if (Date.now() - (this._sysAt || 0) > 10_000) {
          const r = await Native.call('getVolume'); this._sysAt = Date.now(); this.native = !(r && r.fixed);
          if (r && r.level !== this.sys) { this.sys = r.level; if (window.Live) Live.reportSoon(); }
        }
      } catch { this.native = false; }
    } else if (this.native === null) this.native = false;
    if (key === this._applied) return;
    this._applied = key;
    this.applyInApp();
    if (window.Live) Live.reportSoon();
  },

  applyInApp() {
    const g = this.gain();
    if (typeof Sfx !== 'undefined' && Sfx.master && Sfx.ctx) Sfx.master.gain.setTargetAtTime(g, Sfx.ctx.currentTime, 0.05);
    if (typeof Music !== 'undefined' && Music.apply) Music.apply();
    this.applyPlayer();
    document.querySelectorAll('#clip-bubble video, #clip-bubble audio').forEach((m) => { m.volume = g; });
  },

  applyPlayer() {
    try {
      if (typeof player === 'undefined' || !player || !player.setVolume) return;
      const g = this.gain();
      player.setVolume(Math.round(g * 100));
      if (g === 0) player.mute(); else player.unMute();
    } catch { /* Player noch nicht bereit */ }
  },

  /** Für die Live-Ansicht der Eltern. */
  status() { return { lvl: this.level(), max: this.max(), native: !!this.native, sys: this.sys, muted: !!(this.mine() || {}).m }; },

  /* ---------- Elternseite ---------- */
  set(devId, patch) {
    const v = settings.volume = { max: this.max(), dev: {}, ...(settings.volume || {}) };
    v.dev = { ...(v.dev || {}) };
    v.dev[devId] = { ...(v.dev[devId] || {}), ...patch, t: Date.now() };
    saveSettings();
  },
  setMax(n) {
    settings.volume = { dev: {}, ...(settings.volume || {}), max: Math.max(10, Math.min(100, Math.round(n))) };
    saveSettings();
  },
};
window.Volume = Volume;
setInterval(() => Volume.tick(), 1000);
