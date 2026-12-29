/* Kinderkino – sanftes Ende: Vorwarnung vor dem Zeitende, das laufende Video bzw. die laufende
 * Runde darf zu Ende gehen, danach ein freundlicher Abschluss mit Vorschlag zur Ruhe-Ecke.
 * Ansagen kommen als Eltern-Clip (Aufnahme-Ecke: „Gleich ist Schluss“, „Letztes Mal“) oder von der Vorlesestimme. */
'use strict';

const SoftEnd = {
  last: null,            // { kind: 'video'|'game', until: ms }
  warned: {},            // kind → Tag, an dem schon gewarnt wurde

  get on() { return settings.softEnd !== false; },
  warnSec() { return Math.max(0, Number(settings.warnMin ?? 5)) * 60; },
  num(n) { return ['null', 'einer', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'][n] || String(n); },

  /** Ansage: erst Eltern-Clip, sonst Stimme. Während einer Clip-Ansage pausiert das Video. */
  announce(cat, line, { kind } = {}) {
    const ytPause = kind === 'video' && typeof player !== 'undefined' && player && player.pauseVideo;
    const hasClip = window.Clips && Clips.pool(cat).length;
    if (hasClip) {
      if (ytPause) { this._resume = true; try { player.pauseVideo(); } catch { /* egal */ } }
      const resume = () => { if (ytPause && this._resume && screen === 'player') { this._resume = false; try { player.playVideo(); } catch { /* egal */ } } };
      if (ytPause) setTimeout(resume, 20_000);   // falls die Ansage unterbrochen wurde
      Clips.play(cat, { gap: 0, then: resume });
    } else {
      if (ytPause && player.setVolume) {
        try { player.setVolume(25); setTimeout(() => { try { player.setVolume(100); } catch { /* egal */ } }, 4500); } catch { /* egal */ }
      }
      Speech.say(line);
    }
  },

  /** Jede Sekunde aus dem Video- bzw. Spieltakt mit der Restzeit. */
  tick(kind, rem) {
    const w = this.warnSec();
    if (this.on && w > 0 && rem === w && this.warned[kind] !== todayKey()) {
      this.warned[kind] = todayKey();
      const n = Math.round(w / 60);
      toast(`Noch ${n} ${n === 1 ? 'Minute' : 'Minuten'} ⏳`, 3500);
      this.announce('warn', kind === 'video'
        ? `Noch ${this.num(n)} ${n === 1 ? 'Minute' : 'Minuten'}, dann ist die Video-Zeit für heute vorbei.`
        : `Noch ${this.num(n)} ${n === 1 ? 'Minute' : 'Minuten'}, dann ist die Spielzeit für heute vorbei.`, { kind });
    } else if (!this.on && rem === 120) {
      toast('Noch 2 Minuten ⏳');
    }
  },

  /** Ist die Zeit abgelaufen: darf noch zu Ende gespielt/geschaut werden? Startet die Gnadenfrist beim ersten Aufruf. */
  allow(kind) {
    if (this.last && this.last.kind === kind) return Date.now() < this.last.until;
    if (!this.on) return false;
    let left;
    if (kind === 'video') {
      try { left = player.getDuration() - player.getCurrentTime(); } catch { left = NaN; }
      const max = Math.min(5, Number(settings.graceVideoMin ?? 5)) * 60;
      if (!(max > 0)) return false;
      const fits = left > 0 && left <= max;
      // Höchstens 5 Minuten Überzeit: kurzes Restvideo zu Ende, langes Video endet nach der Frist sanft
      this.last = { kind, until: Date.now() + (fits ? left + 5 : max) * 1000 };
      this.badge('🌙 Letztes Video');
      this.announce('lastone', fits ? 'Die Zeit ist eigentlich um. Dieses Video darfst du noch zu Ende schauen.'
        : 'Die Zeit ist eigentlich um. Du darfst noch ein kleines bisschen weiterschauen, dann ist Schluss.', { kind });
    } else {
      this.last = { kind, until: Date.now() + 3 * 60_000 };
      this.badge('🌙 Letzte Runde');
      this.announce('lastone', 'Die Zeit ist eigentlich um. Spiel diese Runde noch zu Ende, dann ist Schluss für heute.', { kind });
    }
    return true;
  },

  active(kind) { return !!(this.last && this.last.kind === kind); },

  badge(text) {
    $('#soft-badge')?.remove();
    const b = document.createElement('div'); b.id = 'soft-badge'; b.className = 'soft-badge'; b.textContent = text;
    document.body.appendChild(b);
  },

  /** Das letzte Video/Level ist vorbei (oder die Frist abgelaufen): Abschluss zeigen. */
  finish(kind) {
    this.last = null; $('#soft-badge')?.remove();
    if (kind === 'video') { try { player.pauseVideo(); } catch { /* egal */ } }
    if (kind === 'game' && window.GameKit) { GameKit.stopGame(); GameKit.mode = 'hub'; $('#game-win').hidden = true; }
    const canTasks = bonusLeft() > 0 && (settings.tasks || []).length && (settings.bonusFor === 'both' || settings.bonusFor === (kind === 'video' ? 'video' : 'games'));
    const other = kind === 'video'
      ? settings.gamesEnabled && gameRemainingSec() > 0 && inAllowedWindow()
      : remainingSec() > 0 && inAllowedWindow();
    const after = () => { if (canTasks) show('tasks'); else goHome(); };
    if (kind === 'video') show('home'); else if (screen === 'game') goHome();
    this.bye(kind, canTasks, other, after);
  },

  bye(kind, canTasks, other, after) {
    $('#bye')?.remove();
    const el = document.createElement('div'); el.id = 'bye'; el.className = 'bye';
    el.innerHTML = `<div class="bye-card">
      <div class="bye-moon">🌙</div>
      <h1>${kind === 'video' ? 'Die Video-Zeit ist vorbei' : 'Die Spielzeit ist vorbei'}</h1>
      <p>Toll gemacht heute! ⭐</p>
      <div class="bye-btns">
        <button class="btn big primary bye-calm">🎈 Ruhe-Ecke</button>
        <button class="btn big bye-ok">${canTasks ? '⭐ Aufgaben' : '🏠 Fertig'}</button>
      </div></div>`;
    document.body.appendChild(el);
    const close = () => { el.remove(); };
    el.querySelector('.bye-calm').onclick = () => { close(); Calm.open(after); };
    el.querySelector('.bye-ok').onclick = () => { close(); after(); };
    setTimeout(() => el.querySelector('.bye-calm').focus(), 50);
    const line = (kind === 'video' ? 'Die Video-Zeit ist für heute vorbei. ' : 'Die Spielzeit ist für heute vorbei. ')
      + 'Toll gemacht! Wollen wir noch kurz in die Ruhe-Ecke? Dann tipp auf den Ballon.'
      + (canTasks ? ' Mit einer Aufgabe kannst du dir mehr Zeit verdienen.' : other ? (kind === 'video' ? ' Spielen kannst du aber noch.' : ' Videos kannst du aber noch schauen.') : '');
    const k = 'kk.clipDay.timeup';
    if (window.Clips && Clips.pool('timeup').length && store.get(k, '') !== todayKey()) {
      store.set(k, todayKey());
      Clips.play('timeup', { gap: 0, then: () => { if ($('#bye')) Speech.say(line); } });
    } else Speech.say(line);
  },

  /** Kind verlässt das Video vorzeitig: Frist endet. */
  cancel(kind) { if (this.active(kind)) { this.last = null; $('#soft-badge')?.remove(); } },
};
window.SoftEnd = SoftEnd;
