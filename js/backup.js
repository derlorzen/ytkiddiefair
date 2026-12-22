/* Kinderkino – Datensicherung im Elternbereich: herunterladen, einspielen (Datei oder Google Drive),
 * automatische tägliche Sicherung nach Google Drive. Die Arbeit macht der Server (server/pb_hooks/backup.pb.js). */
'use strict';

const Backup = {
  st: null,
  files: null,

  api(path, opts = {}) { return Sync.pb.send(path, { method: 'GET', ...opts }); },

  fmtSize(n) { return n > 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB'; },
  fmtDate(s) {
    if (!s) return '';
    const d = new Date(String(s).replace(' ', 'T'));
    return isNaN(d) ? s : d.toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  },

  async download(btn) {
    btn.disabled = true; const old = btn.textContent; btn.textContent = '⏳ Wird erstellt …';
    try {
      const res = await fetch(Sync.pb.buildURL('/api/kk/backup'), { headers: { Authorization: Sync.pb.authStore.token } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `kinderkino-sicherung-${todayKey()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
      toast('Sicherung gespeichert ✔ – bewahre die Datei gut auf');
    } catch (err) { toast('Sicherung fehlgeschlagen: ' + err.message, 4000); }
    btn.disabled = false; btn.textContent = old;
  },

  confirmRestore(what) {
    return confirm(`${what} einspielen?\n\nAlle aktuellen Daten der Familie (Einstellungen, Kanäle, Aufgaben, Sterne, Spielstände, Verlauf und eure Videos) werden durch die Sicherung ersetzt. Das lässt sich nicht rückgängig machen.`);
  },

  async afterRestore(r) {
    const c = r.counts || {};
    toast(`Wiederhergestellt ✔ (${c.completions || 0} Aufgaben, ${c.clips || 0} Videos) – lädt neu …`, 4000);
    await Sync.resetFamilyState();
    store.set('kk.clips', []);
    try { await caches.delete('kk-clips-v1'); } catch { /* egal */ }
    setTimeout(() => location.reload(), 1500);
  },

  async uploadFile(file) {
    if (!file) return;
    if (!this.confirmRestore(`Die Datei „${file.name}“`)) return;
    try {
      const text = await file.text();
      try { const j = JSON.parse(text); if (j.app !== 'kinderkino') throw new Error(); } catch { return toast('Das ist keine Kinderkino-Sicherung.', 4000); }
      toast('⏳ Wird eingespielt …', 8000);
      const r = await this.api('/api/kk/restore', { method: 'POST', body: text, headers: { 'Content-Type': 'application/json' } });
      await this.afterRestore(r);
    } catch (err) { toast('Einspielen fehlgeschlagen: ' + (err?.response?.message || err.message), 5000); }
  },

  async render() {
    const el = $('#backup-panel'); if (!el) return;
    try { this.st = await this.api('/api/kk/backup/status'); } catch { el.innerHTML = '<h2>💾 Datensicherung</h2><p class="hint">Keine Verbindung zum Server.</p>'; return; }
    if (!$('#backup-panel')) return;
    const s = this.st, member = Sync.isMember;
    const drive = !s.gdrive ? '' : member ? `<p class="hint">☁️ Google Drive kann nur das Hauptkonto der Familie verbinden.${s.connected ? ' Es ist verbunden.' : ''}</p>`
      : !s.connected ? `
        <div class="bk-drive">
          <div class="bk-drive-head"><span class="bk-ic">☁️</span><span><b>Automatisch in eurem Google Drive sichern</b>
            <small>Jede Nacht eine Sicherung in den Ordner „Kinderkino-Sicherung“ in eurem eigenen Google Drive. Kinderkino sieht nur diesen Ordner, nicht eure übrigen Dateien.</small></span></div>
          <button class="btn primary" data-bk="connect">Mit Google Drive verbinden</button>
        </div>`
      : `
        <div class="bk-drive on">
          <div class="bk-drive-head"><span class="bk-ic">☁️</span><span><b>Google Drive verbunden</b>${s.email ? ` <small>${esc(s.email)}</small>` : ''}
            <small>${s.last_at ? (s.last_ok ? `✅ Letzte Sicherung: ${esc(this.fmtDate(s.last_at))} · ${this.fmtSize(s.last_size)}` : `⚠️ Letzter Versuch ${esc(this.fmtDate(s.last_at))} fehlgeschlagen: ${esc(s.last_msg)}`) : 'Noch keine Sicherung.'}</small></span></div>
          <label class="switch"><input type="checkbox" data-bk="auto" ${s.auto ? 'checked' : ''}> Jede Nacht automatisch sichern</label>
          <div class="row">
            <button class="btn" data-bk="now">☁️ Jetzt sichern</button>
            <button class="btn" data-bk="list">↩️ Aus Google Drive wiederherstellen …</button>
            <button class="btn ghost" data-bk="disconnect">Trennen</button>
          </div>
          <div class="bk-files" id="bk-files" hidden></div>
        </div>`;
    const inApp = window.Native && Native.available;
    el.innerHTML = `<h2>💾 Datensicherung</h2>
      ${inApp ? `<p class="hint">ℹ️ In der Kinderkino-App gehen Google-Anmeldung und Datei-Download nicht. Bitte öffne ${esc(location.host)} dafür im Browser deines Handys oder Computers.</p>` : ''}
      <p class="hint">Gesichert wird alles eurer Familie: Einstellungen, Kanäle, Aufgaben, Sterne, Spielstände, Verlauf und eure aufgenommenen Videos.</p>
      ${drive}
      <h3 class="sub">Als Datei</h3>
      <div class="row">
        <button class="btn" data-bk="download">⬇️ Sicherung herunterladen</button>
        ${member ? '' : '<label class="btn bk-up">⬆️ Sicherung einspielen …<input type="file" accept="application/json,.json" data-bk="file" hidden></label>'}
      </div>
      ${member ? '<p class="hint">Einspielen kann nur das Hauptkonto der Familie.</p>' : ''}`;
  },

  async showFiles() {
    const box = $('#bk-files'); if (!box) return;
    box.hidden = false; box.innerHTML = '<p class="hint">Lade Liste …</p>';
    try {
      const r = await this.api('/api/kk/gdrive/list');
      box.innerHTML = r.files.length ? r.files.map((f) => `<div class="bk-file"><span>📄 ${esc(this.fmtDate(f.created))} <small>${this.fmtSize(f.size)}</small></span>
        <button class="btn small" data-bk="restore" data-id="${esc(f.id)}" data-when="${esc(this.fmtDate(f.created))}">Einspielen</button></div>`).join('')
        : '<p class="hint">Noch keine Sicherungen im Ordner.</p>';
    } catch (err) { box.innerHTML = `<p class="hint">⚠️ ${esc(err?.response?.message || err.message)}</p>`; }
  },

  async onClick(b) {
    const a = b.dataset.bk;
    try {
      if (a === 'download') return this.download(b);
      if (a === 'connect') {
        const r = await this.api('/api/kk/gdrive/start', { method: 'POST' });
        location.href = r.url; return;
      }
      if (a === 'now') {
        b.disabled = true; b.textContent = '⏳ Sichere …';
        await this.api('/api/kk/gdrive/now', { method: 'POST' });
        toast('In Google Drive gesichert ✔'); return this.render();
      }
      if (a === 'list') return this.showFiles();
      if (a === 'restore') {
        if (!this.confirmRestore(`Die Sicherung vom ${b.dataset.when}`)) return;
        b.disabled = true; b.textContent = '⏳ …';
        return this.afterRestore(await this.api('/api/kk/gdrive/restore', { method: 'POST', body: { id: b.dataset.id } }));
      }
      if (a === 'disconnect') {
        if (!confirm('Google Drive trennen? Die vorhandenen Sicherungen bleiben in eurem Drive erhalten.')) return;
        await this.api('/api/kk/gdrive/disconnect', { method: 'POST' }); return this.render();
      }
    } catch (err) {
      toast((err?.response?.message || err.message || 'Fehler'), 5000);
      this.render();
    }
  },
};
window.Backup = Backup;

/** Nach der Rückkehr von der Google-Anmeldung (…/?gdrive=ok#parent) Rückmeldung geben. */
(() => {
  const q = new URLSearchParams(location.search).get('gdrive');
  if (!q) return;
  history.replaceState(null, '', location.pathname + location.hash);
  const msg = { ok: 'Google Drive verbunden ✔ – die erste Sicherung ist schon drin.', cancel: 'Google-Verbindung abgebrochen.', expired: 'Die Anmeldung hat zu lange gedauert – bitte nochmal.', error: 'Google-Verbindung hat nicht geklappt.' }[q];
  if (msg) setTimeout(() => toast(msg, 5000), 800);
  try { localStorage.setItem('kk.parentTab', 'device'); } catch { /* egal */ }
})();
