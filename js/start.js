/* Kinderkino – weitere Familien: Startlink öffnen, Angaben beim Anlegen, Betreiber-Bereich, Konto löschen. */
'use strict';

const Start = {
  code: '',
  data: null,

  /* ---------- Neue Familie ---------- */
  /** Startlink (#start=CODE): Konto-Formular mit ausgefülltem Code zeigen. */
  async openLink() {
    const m = /^#start=([A-Za-z0-9]{6,12})$/.exec(location.hash); if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (!Sync.configured) return toast('Keine Verbindung zum Server. Bitte den Link später noch einmal öffnen.', 5000);
    if (Sync.loggedIn || settings.pinHash) return toast('Kinderkino ist auf diesem Gerät schon eingerichtet.', 5000);
    this.code = m[1].toUpperCase(); accountMode = 'register'; show('account');
  },
  fieldsHtml() {
    return `${Sync.signup === 'code' || this.code ? `<input class="field invite-input" id="acc-start" placeholder="Start-Code" aria-label="Start-Code" maxlength="12" value="${esc(this.code)}" autocapitalize="characters" autocomplete="off" required>` : ''}
      <input class="field" id="acc-child" placeholder="Vorname deines Kindes (freiwillig)" aria-label="Vorname deines Kindes" maxlength="20" autocomplete="off">`;
  },
  consentHtml: () => `<label class="switch consent"><input type="checkbox" id="acc-ok" required> <span>Ich bin volljährig, sorgeberechtigt und habe den <a href="recht.html" target="_blank" rel="noopener">Datenschutz</a> gelesen.</span></label>`,
  values: () => ({ start: $('#acc-start')?.value.trim() || '', childName: $('#acc-child')?.value.trim() || '' }),

  /* ---------- Betreiber ---------- */
  link: (code) => `${location.origin}/#start=${code}`,
  text: (code) => `Hier ist dein Startlink für Kinderkino. Am besten gleich auf dem Tablet oder Handy öffnen, das dein Kind benutzt:\n${Start.link(code)}\n\nFür Android- und Fire-Tablets gibt es auch eine App:\n${location.origin}/kinderkino-freunde-${APK_VERSION}.apk\nBeim Anlegen des Kontos in der App diesen Start-Code eingeben: ${code}`,
  async send(body) { this.data = await Sync.pb.send('/api/kk/operator', body ? { method: 'POST', body } : { method: 'GET' }); this.draw(); },
  async render() {
    if (!$('#op-panel')) return;
    if (this.data) this.draw();
    try { await this.send(); } catch { if (!this.data && $('#op-panel')) $('#op-panel').innerHTML = '<h2>🚀 Andere Familien</h2><p class="hint">Keine Verbindung zum Server.</p>'; }
  },
  draw() {
    const el = $('#op-panel'), d = this.data; if (!el || !d || el.contains(document.activeElement) && document.activeElement.id === 'op-imprint') return;
    const day = (x) => { try { return new Date(String(x).replace(' ', 'T')).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }); } catch { return ''; } };
    const ready = d.imprint.length >= 20;
    el.innerHTML = `<h2>🚀 Andere Familien</h2>
      <p class="hint">Mit einem Startlink legen andere Eltern ihre eigene Familie an. Sie beginnen mit deinen Kanälen und können alles selbst ändern. Eure Daten sehen sie nicht, du ihre auch nicht. Bisher: <b>${d.families}</b> ${d.families === 1 ? 'Familie' : 'Familien'}.</p>
      <h3 class="sub">1. Anbieterangaben</h3>
      <p class="hint">Name, Anschrift und E-Mail. Sie stehen öffentlich im <a href="recht.html" target="_blank" rel="noopener">Impressum und Datenschutz</a> und sind nötig, bevor Fremde sich anmelden.</p>
      <textarea class="field" id="op-imprint" rows="4" maxlength="2000" aria-label="Anbieterangaben" placeholder="Vorname Nachname&#10;Straße 1&#10;12345 Ort&#10;E-Mail: …">${esc(d.imprint)}</textarea>
      <div class="row"><button class="btn ${ready ? '' : 'primary'}" data-op="imprint">Speichern</button></div>
      <h3 class="sub">2. Start-Kanäle</h3>
      <p class="hint">${d.template ? `Für neue Familien gespeicherte Kanäle: <b>${d.template.n}</b> (Stand ${day(d.template.at)}).` : 'Es ist noch keine Auswahl gespeichert.'} Playlists und Einzelvideos werden nie weitergegeben, sie könnten privat sein.</p>
      <div class="row"><button class="btn" data-op="template" ${d.mine ? '' : 'disabled'}>Meine Kanäle übernehmen (${d.mine})</button></div>
      <h3 class="sub">3. Startlink</h3>
      ${d.codes.map((c) => `<div class="invite-box"><small>${c.uses} von ${c.max} Familien angemeldet, gültig bis ${day(c.expires)}</small><b class="invite-code">${esc(c.code)}</b>
        <div class="row invite-share"><a class="btn primary" href="https://wa.me/?text=${encodeURIComponent(this.text(c.code))}" target="_blank" rel="noopener">💬 WhatsApp</a><button class="btn" data-op="copy" data-code="${esc(c.code)}">🔗 Link kopieren</button><button class="btn ghost-danger" data-op="stop" data-code="${esc(c.code)}">Beenden</button></div></div>`).join('')}
      <div class="row"><label for="op-max">Für höchstens</label><select class="field" id="op-max" style="width:auto"><option>3</option><option selected>5</option><option>10</option><option>25</option></select><span>Familien, 14 Tage gültig</span>
        <button class="btn ${d.codes.length ? '' : 'primary'}" data-op="start" ${ready ? '' : 'disabled'}>Startlink erstellen</button></div>
      ${ready ? '' : '<p class="hint">Erst die Anbieterangaben speichern, dann geht es weiter.</p>'}
      ${d.youtube ? '' : '<p class="hint">Auf dem Server fehlt der YouTube-Schlüssel (<code>YT_API_KEY</code>). Neue Familien sehen die Start-Kanäle trotzdem, können aber keine @Namen-Links hinzufügen.</p>'}`;
  },
  async onClick(b) {
    const a = b.dataset.op;
    if (a === 'delete') {
      if (!confirm(Sync.isMember ? 'Dein Elternkonto löschen? Die Familie bleibt bestehen.' : 'Konto wirklich löschen? Alle Daten deiner Familie werden gelöscht: Kanäle, Zeiten, Spielstände, Verlauf und Aufnahmen.')) return;
      if (!confirm('Das lässt sich nicht rückgängig machen. Jetzt löschen?')) return;
      try { await Sync.deleteAccount(); localStorage.clear(); if (window.caches) await caches.delete('kk-clips'); location.reload(); } catch { toast('Das hat nicht geklappt. Bitte später noch einmal.', 5000); }
      return;
    }
    if (a === 'copy') {
      try { await navigator.clipboard.writeText(this.link(b.dataset.code)); toast('Link kopiert ✔'); } catch { toast(this.link(b.dataset.code), 9000); }
      return;
    }
    if (a === 'stop' && !confirm('Diesen Startlink beenden? Schon angemeldete Familien bleiben.')) return;
    const body = { do: a, code: b.dataset.code, text: $('#op-imprint').value, max: $('#op-max').value, days: 14 };
    b.disabled = true;
    try { await this.send(body); toast({ imprint: 'Gespeichert ✔', template: 'Start-Kanäle gespeichert ✔', start: 'Startlink erstellt ✔', stop: 'Startlink beendet' }[a]); }
    catch (err) { b.disabled = false; toast(err?.response?.message || 'Keine Verbindung zum Server', 5000); }
  },
};
window.Start = Start;
