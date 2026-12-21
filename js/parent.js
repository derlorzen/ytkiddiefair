/* Kinderkino – Elternbereich, Elternkonto und Start der App. */
'use strict';

const fmtMin = (sec) => Math.floor(sec / 60) + ' Min';
const fmtTime = (iso) => { try { return new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };

/* ================================================================
 * Elternbereich
 * ================================================================ */
function renderParent() {
  const s = settings;
  const isParentDevice = device.role === 'parent' && Sync.loggedIn;
  $('#btn-parent-done').textContent = isParentDevice ? '👶 Kinderansicht' : 'Fertig';

  const pending = completions.filter((c) => c.status === 'pending').sort((a, b) => String(a.created).localeCompare(String(b.created)));
  const reqPanel = Sync.loggedIn ? `
  <section class="panel ${pending.length ? 'attention' : ''}">
    <h2>📨 Anfragen ${pending.length ? `<span class="badge">${pending.length}</span>` : ''}</h2>
    ${pending.length ? pending.map((c) => `<div class="req" data-cid="${esc(c.id)}">
        <span class="req-emoji">${esc(c.emoji)}</span>
        <div class="req-info"><b>${esc(c.title)}</b><small>${c.day === todayKey() ? 'heute' : esc(c.day)} ${fmtTime(c.created)} · +${c.minutes} Min</small></div>
        <button class="btn primary" data-act="approve">✔ Ja</button>
        <button class="btn" data-act="reject">✕ Noch nicht</button>
      </div>`).join('') : '<p class="hint">Keine offenen Anfragen. Dein Kind kann erledigte Aufgaben am Tablet melden – du bestätigst sie hier.</p>'}
    ${isParentDevice && 'Notification' in window && Notification.permission === 'default' ? '<button class="btn" data-act="notify">🔔 Benachrichtigungen erlauben</button>' : ''}
  </section>` : '';

  const srcRows = s.sources.map((src) => {
    const count = src.type === 'video' ? '' : (cache[src.key]?.items?.length ?? '…') + ' Videos · ';
    const kind = { channel: 'Kanal', playlist: 'Playlist', video: 'Einzelvideo' }[src.type];
    const img = src.thumb ? `<img src="${esc(src.thumb)}" alt="">` : `<span class="src-ph">${src.type === 'video' ? '🎞️' : '📺'}</span>`;
    return `<div class="src ${src.enabled === false ? 'off' : ''}" data-key="${esc(src.key)}">
      ${img}
      <div class="src-info"><b>${esc(src.title || src.id)}</b><small>${kind} · ${count}${esc(src.id)}</small></div>
      <label class="switch"><input type="checkbox" data-act="toggle-src" ${src.enabled === false ? '' : 'checked'}> an</label>
      ${src.type !== 'video' ? '<button class="btn" data-act="curate">Videos wählen</button>' : ''}
      <button class="btn danger" data-act="del-src" aria-label="Entfernen">🗑️</button>
    </div>`;
  }).join('') || '<p class="hint">Noch nichts freigegeben.</p>';

  const taskRows = s.tasks.map((t) => `<div class="task-row" data-tid="${esc(t.id)}">
      <input class="field emoji" data-tf="emoji" value="${esc(t.emoji)}" maxlength="8" aria-label="Emoji">
      <input class="field name" data-tf="title" value="${esc(t.title)}" aria-label="Aufgabe">
      <span class="pair"><input class="field num" type="number" min="1" max="120" data-tf="minutes" value="${t.minutes}" aria-label="Minuten"><small>Min</small></span>
      <span class="pair"><input class="field num" type="number" min="1" max="10" data-tf="perDay" value="${t.perDay}" aria-label="Wie oft pro Tag"><small>× / Tag</small></span>
      <button class="btn danger" data-act="del-task" aria-label="Aufgabe löschen">🗑️</button>
    </div>`).join('');

  const todayDone = todaysCompletions().filter((c) => c.status !== 'pending');
  const log = todayDone.length
    ? todayDone.map((c) => `${fmtTime(c.created)} – ${esc(c.emoji)} ${esc(c.title)} ${c.status === 'approved' ? `(+${c.minutes} Min)` : '(abgelehnt)'}`).join('<br>')
    : 'Heute noch keine Aufgaben erledigt.';
  const devices = 1 + othersToday().length;

  const presets = [
    ['🧸', 'Zimmer aufräumen', 10], ['🍽️', 'Geschirrspüler ausräumen', 5], ['🧹', 'Staubsaugen', 20],
    ['🧺', 'Wäsche sortieren', 10], ['🪴', 'Blumen gießen', 5], ['👟', 'Schuhe aufräumen', 5],
    ['🐕', 'Haustier füttern', 5], ['📚', 'Buch anschauen', 10], ['🧩', 'Puzzle machen', 10], ['🚲', 'Fahrrad fahren', 15],
  ].filter(([, title]) => !s.tasks.some((t) => t.title === title));

  $('#parent-body').innerHTML = `${lostLoginHtml()}
  ${reqPanel}

  ${Live.panelHtml()}

  <section class="panel">
    <h2>📊 Heute ${Sync.loggedIn ? `<small class="muted">(${devices} ${devices === 1 ? 'Gerät' : 'Geräte'})</small>` : ''}</h2>
    <h3 class="sub">📺 YouTube</h3>
    <div class="stats">
      <div class="stat"><small>Geschaut</small><b>${fmtMin(usedSecToday())}</b></div>
      <div class="stat"><small>Übrig</small><b>${fmtMin(remainingSec())}</b></div>
      <div class="stat"><small>Grundzeit</small><b>${baseMinutes()} Min</b></div>
      <div class="stat"><small>Aufgaben / Extra</small><b>+${s.bonusFor === 'games' ? 0 : bonusMinToday()} / ${extraMinToday() >= 0 ? '+' : ''}${extraMinToday()}</b></div>
    </div>
    <div class="row">
      <button class="btn" data-extra="5">+5 Min</button>
      <button class="btn" data-extra="15">+15 Min</button>
      <button class="btn" data-extra="30">+30 Min</button>
    </div>
    <h3 class="sub">🎮 Spiele</h3>
    <div class="stats">
      <div class="stat"><small>Gespielt</small><b>${fmtMin(gameUsedSecToday())}</b></div>
      <div class="stat"><small>Übrig</small><b>${fmtMin(gameRemainingSec())}</b></div>
      <div class="stat"><small>Grundzeit</small><b>${gameBaseMinutes()} Min</b></div>
      <div class="stat"><small>Aufgaben / Extra</small><b>+${s.bonusFor === 'video' ? 0 : bonusMinToday()} / ${gameExtraMinToday() >= 0 ? '+' : ''}${gameExtraMinToday()}</b></div>
    </div>
    <div class="row">
      <button class="btn" data-gextra="5">+5 Min</button>
      <button class="btn" data-gextra="15">+15 Min</button>
      <button class="btn" data-gextra="30">+30 Min</button>
    </div>
    <div class="row">
      <button class="btn" data-act="lock-today">Für heute sperren</button>
      <button class="btn danger" data-act="reset-today">Heute zurücksetzen</button>
    </div>
    <p class="hint">${log}</p>
  </section>

  <section class="panel">
    <h2>⭐ Aufgaben für mehr Zeit</h2>
    <p class="hint">Ist die Zeit um, sieht dein Kind diese Aufgaben. Erledigt es eine, bestätigst du mit der PIN
      ${Sync.loggedIn ? 'oder per Anfrage auf deinem Handy' : ''} – dann gibt es die Minuten und einen Stern.</p>
    <div class="task-list">${taskRows}</div>
    <div class="row"><button class="btn" data-act="add-task">+ Eigene Aufgabe</button></div>
    ${presets.length ? `<p class="hint">Ideen (antippen zum Hinzufügen):</p>
    <div class="row presets">${presets.map(([e, t, m]) => `<button class="btn preset" data-preset="${esc(JSON.stringify([e, t, m]))}">${e} ${esc(t)} · ${m} Min</button>`).join('')}</div>` : ''}
  </section>

  <section class="panel">
    <h2>🏆 Sterne & Sticker</h2>
    <div class="stats">
      <div class="stat"><small>Sterne gesamt</small><b>⭐ ${starCount()}</b></div>
      <div class="stat"><small>Sticker</small><b>${stickersUnlocked()} / ${STICKERS.length}</b></div>
      <div class="stat"><small>Serie</small><b>🔥 ${streakDays()} Tage</b></div>
    </div>
    <div class="row"><label>Sterne pro neuem Sticker</label><input class="field num" type="number" min="1" max="50" data-set="starsPerSticker" value="${s.starsPerSticker}"></div>
  </section>

  <section class="panel">
    <h2>⏱️ Zeitlimit</h2>
    <p class="hint">YouTube und Spiele haben getrennte Zeitkonten.</p>
    <div class="row"><label>📺 YouTube: Minuten pro Tag (Mo–Fr)</label><input class="field num" type="number" min="0" max="600" data-set="minutesWeekday" value="${s.minutesWeekday}"></div>
    <div class="row"><label>📺 YouTube: Minuten pro Tag (Sa/So)</label><input class="field num" type="number" min="0" max="600" data-set="minutesWeekend" value="${s.minutesWeekend}"></div>
    <div class="row"><label>🎮 Spiele: Minuten pro Tag (Mo–Fr)</label><input class="field num" type="number" min="0" max="600" data-set="gameMinutesWeekday" value="${s.gameMinutesWeekday}"></div>
    <div class="row"><label>🎮 Spiele: Minuten pro Tag (Sa/So)</label><input class="field num" type="number" min="0" max="600" data-set="gameMinutesWeekend" value="${s.gameMinutesWeekend}"></div>
    <div class="row"><label>Minuten aus Aufgaben gelten für</label>
      <select class="field" style="width:auto" data-set="bonusFor">
        <option value="both" ${s.bonusFor === 'both' ? 'selected' : ''}>YouTube und Spiele</option>
        <option value="video" ${s.bonusFor === 'video' ? 'selected' : ''}>nur YouTube</option>
        <option value="games" ${s.bonusFor === 'games' ? 'selected' : ''}>nur Spiele</option>
      </select></div>
    <div class="row"><label>Max. Bonus-Minuten durch Aufgaben pro Tag</label><input class="field num" type="number" min="0" max="600" data-set="maxBonusPerDay" value="${s.maxBonusPerDay}"></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="useWindow" ${s.useWindow ? 'checked' : ''}> Nur zu bestimmten Uhrzeiten erlaubt</label></div>
    <div class="row"><label>Von / Bis</label>
      <input class="field" style="width:auto" type="time" data-set="allowFrom" value="${esc(s.allowFrom)}">
      <input class="field" style="width:auto" type="time" data-set="allowTo" value="${esc(s.allowTo)}"></div>
  </section>

  <section class="panel" id="insights-panel"><h2>📈 Auswertung</h2><p class="hint">Lade …</p></section>

  ${gamesPanelHtml(s)}

  <section class="panel">
    <h2>📺 Erlaubte Kanäle & Videos</h2>
    <p class="hint">YouTube-Link einfügen: Kanal, Playlist oder einzelnes Video. Nur das hier Freigegebene kann dein Kind sehen.</p>
    <div class="row">
      <input class="field" id="add-src" placeholder="z. B. https://www.youtube.com/@kanalname oder Video-Link" style="flex:1 1 260px">
      <button class="btn primary" data-act="add-src">Hinzufügen</button>
    </div>
    <div class="src-list">${srcRows}</div>
    <div class="row"><button class="btn" data-act="refresh">🔄 Alle Videos neu laden</button></div>
    <details>
      <summary>Hilfe: Kanal ohne API-Schlüssel hinzufügen</summary>
      <p class="hint">Ohne Schlüssel funktionieren Video- und Playlist-Links sowie Kanal-Links mit Kanal-ID
        (<code>youtube.com/channel/UC…</code>). Die Kanal-ID findest du am Computer auf der Kanalseite unter
        „…mehr“ → „Kanal teilen“ → „Kanal-ID kopieren“. Mit einem API-Schlüssel funktionieren auch
        <code>@Name</code>-Links und es werden immer Videotitel angezeigt.</p>
    </details>
  </section>

  ${suggestionsPanelHtml()}

  <section class="panel">
    <h2>⚙️ Optionen</h2>
    <div class="row"><label class="switch"><input type="checkbox" data-set="hideShorts" ${s.hideShorts ? 'checked' : ''}> YouTube-Shorts ausblenden</label></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="showTitles" ${s.showTitles ? 'checked' : ''}> Videotitel anzeigen</label></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="autoplayNext" ${s.autoplayNext ? 'checked' : ''}> Nächstes Video automatisch abspielen</label></div>
    <div class="row"><label>YouTube-API-Schlüssel (optional)</label>
      <input class="field" style="flex:1 1 260px" data-set="apiKey" value="${esc(s.apiKey)}" placeholder="AIza…" autocomplete="off"></div>
    ${serverKey() ? `<p class="hint">✅ Auf dem Kinderkino-Server ist ein zentraler YouTube-Schlüssel hinterlegt – hier musst du nichts eintragen.</p>` : ''}
    <details>
      <summary>Wie bekomme ich einen API-Schlüssel? (kostenlos, ca. 5 Minuten)</summary>
      <ol class="hint">
        <li>console.cloud.google.com öffnen und mit einem Google-Konto anmelden.</li>
        <li>Neues Projekt anlegen (z. B. „Kinderkino“).</li>
        <li>„APIs &amp; Dienste“ → „Bibliothek“ → „YouTube Data API v3“ → Aktivieren.</li>
        <li>„Anmeldedaten“ → „Anmeldedaten erstellen“ → „API-Schlüssel“, Schlüssel hier einfügen.</li>
        <li>Empfohlen: Schlüssel auf die Adresse dieser App (HTTP-Referrer) beschränken.</li>
      </ol>
    </details>
    <div class="row"><button class="btn" data-act="change-pin">🔑 PIN ändern</button></div>
  </section>

  ${Sync.loggedIn && device.role === 'kid' ? `<section class="panel" id="media-panel">
    <h2>📷 Kamera &amp; Mikrofon für Eltern</h2>
    <p class="hint">Damit du von deinem Handy aus sehen kannst, was hier passiert, und mit deinem Kind sprechen kannst.
      Einmal hier erlauben – dann muss dein Kind später nichts bestätigen. Solange die Kamera an ist, sieht dein Kind oben einen Hinweis.</p>
    <div class="row"><button class="btn" data-act="media-allow">📷 Kamera &amp; Mikrofon erlauben</button><span class="hint" id="media-state"></span></div>
  </section>` : ''}

  ${Native.available ? '<section class="panel" id="native-panel"><h2>📱 Kinderkino-App auf diesem Gerät</h2><p class="hint">Lade …</p></section>' : ''}
  ${!Native.available && /Android/i.test(navigator.userAgent) ? `<section class="panel">
    <h2>📲 Kinderkino als Android-App</h2>
    <p class="hint">Die App filtert YouTube-Werbung und hält dein Kind in Kinderkino (Kiosk-Modus). Läuft auch auf Fire-Tablets und Fire TV.</p>
    <a class="btn primary" href="kinderkino-${APK_VERSION}.apk" download>App herunterladen (Version ${APK_VERSION})</a>
  </section>` : ''}

  <section class="panel">
    <h2>👤 Elternkonto</h2>
    ${accountSummaryHtml()}
  </section>

  ${Sync.loggedIn ? '' : `<section class="panel">
    <h2>💾 Ohne Konto auf anderes Tablet übertragen</h2>
    <p class="hint">Einstellungen kopieren und auf dem anderen Gerät hier einfügen. Bequemer geht es mit einem Elternkonto.</p>
    <textarea class="field" id="backup"></textarea>
    <div class="row">
      <button class="btn" data-act="export">Einstellungen anzeigen &amp; kopieren</button>
      <button class="btn" data-act="import">Einfügen &amp; übernehmen</button>
    </div>
  </section>`}`;
  renderNativePanel();
  Live.renderPanel();
  Live.renderHistory();
  renderInsights();
  renderMediaState();
}

/** Kindergerät: Sind Kamera und Mikrofon schon freigegeben? */
async function renderMediaState() {
  const el = $('#media-state'); if (!el) return;
  const q = async (name) => { try { return (await navigator.permissions.query({ name })).state; } catch { return '?'; } };
  let cam = await q('camera'), mic = await q('microphone');
  if (Native.available) { try { const st = await Native.call('mediaStatus'); cam = st.camera ? 'granted' : 'prompt'; mic = st.mic ? 'granted' : 'prompt'; } catch { /* alte App */ } }
  const t = (s) => (s === 'granted' ? '✅' : s === 'denied' ? '⛔' : s === '?' ? '–' : '❔');
  el.textContent = `Kamera ${t(cam)} · Mikrofon ${t(mic)}`;
}

/** Bereich für die Android-App: Kiosk-Status und Freigabe für Eltern. */
async function renderNativePanel() {
  const el = $('#native-panel'); if (!el) return;
  const st = await refreshNativeStatus();
  if (!st || !$('#native-panel')) return;
  const lockInfo = st.tv
    ? 'Auf Fire TV / Android TV kann sich keine App festsetzen. Das Zeitlimit gilt trotzdem.'
    : st.deviceOwner
      ? (st.kioskEnabled ? '🔒 Echter Kiosk-Modus aktiv: Home- und Übersicht-Taste sind gesperrt.' : '🔓 Kiosk-Modus ist gerade ausgeschaltet.')
      : (st.lockTaskActive ? '📌 Bildschirm ist fixiert.' : (st.kioskEnabled ? '⚠️ Bildschirm ist nicht fixiert (Rückfrage abgelehnt oder vom Gerät nicht unterstützt).' : '🔓 Kiosk-Modus ist ausgeschaltet.'));
  el.innerHTML = `<h2>📱 Kinderkino-App auf diesem Gerät</h2>
    <p>${lockInfo}</p>
    ${st.version !== APK_VERSION ? `<p class="attention-text">⬆️ Neue Version ${APK_VERSION} verfügbar: im Browser <b>${esc(location.host)}/kinderkino-${APK_VERSION}.apk</b> öffnen und über diese App installieren.</p>` : ''}
    <p class="hint">App ${esc(st.version)} · ${esc(st.model)} · Android-API ${st.sdk}${st.defaultHome ? ' · Startbildschirm-App' : ''}</p>
    <div class="row">
      ${st.kioskEnabled && !st.tv ? '<button class="btn" data-native="free">🔓 Gerät für Eltern freigeben</button>' : ''}
      ${!st.kioskEnabled && !st.tv ? '<button class="btn primary" data-native="lock">🔒 Kiosk-Modus einschalten</button>' : ''}
      <button class="btn" data-native="openSettings">⚙️ Android-Einstellungen</button>
      <button class="btn" data-native="openWifi">📶 WLAN</button>
      ${!st.deviceOwner && !st.tv && !st.defaultHome ? '<button class="btn" data-native="openHomeSettings">🏠 Als Startbildschirm festlegen</button>' : ''}
      ${st.deviceOwner ? '<button class="btn danger" data-native="removeDeviceOwner">Geräteinhaber entfernen</button>' : ''}
    </div>
    ${!st.deviceOwner && !st.tv ? `<p class="hint">Für einen echten Kiosk (Home-Taste gesperrt) kann die App einmalig per Computer als „Geräteinhaber“ eingerichtet werden – Anleitung in der README.
      Ohne das: Kinderkino als Startbildschirm festlegen, dann führt die Home-Taste immer zurück.</p>` : ''}
    ${st.deviceOwner ? '<p class="hint">„Geräteinhaber entfernen“ ist nur nötig, wenn du die App deinstallieren willst.</p>' : ''}`;
}

/** Freigabe für Eltern endet automatisch beim Verlassen des Elternbereichs. */
let nativeFreedTemporarily = false;
async function relockIfFreed() {
  if (!Native.available || !nativeFreedTemporarily) return;
  nativeFreedTemporarily = false;
  try { await Native.call('setKiosk', { enabled: true }); } catch { /* egal */ }
}

/** Hinweis, wenn dieses Gerät die Anmeldung verloren hat (dann gleicht es nichts mehr ab). */
function lostLoginHtml() {
  if (Sync.loggedIn || !Sync.lostLogin) return '';
  return `<section class="panel attention">
    <h2>⚠️ Dieses Gerät ist nicht mehr angemeldet</h2>
    <p>Die Anmeldung (${esc(Sync.lostLogin)}) ist abgelaufen. Solange zeigt dieses Gerät seine eigenen, alten Kanäle
      und bekommt keine Änderungen von den anderen Geräten. Bitte einmal neu anmelden – danach ist alles wieder gleich.</p>
    <button class="btn primary" data-go="account">Neu anmelden</button>
  </section>`;
}

function accountSummaryHtml() {
  if (!Sync.configured) {
    return `<p class="hint">Mit einem Elternkonto sind Kanäle, Aufgaben und das Zeitkonto auf allen Tablets gleich –
      und dein Kind kann erledigte Aufgaben an dein Handy schicken. Dafür braucht es einen PocketBase-Server (siehe Anleitung).</p>
      <button class="btn primary" data-go="account">Konto einrichten</button>`;
  }
  if (!Sync.loggedIn) {
    return `<p class="hint">Server: ${esc(Sync.url)}</p><button class="btn primary" data-go="account">Anmelden / Konto erstellen</button>`;
  }
  const st = Sync.status === 'ok' ? `✅ synchronisiert ${Sync.lastSync ? fmtTime(Sync.lastSync) : ''}` : Sync.status === 'fehler' ? '⚠️ Verbindungsproblem – wird erneut versucht' : '';
  const nSrc = settings.sources.length;
  return `<p>Angemeldet als <b>${esc(Sync.email)}</b><br><small class="muted">${st} · ${nSrc} ${nSrc === 1 ? 'Kanal/Video' : 'Kanäle/Videos'} freigegeben</small></p>
    <div class="row role-pick">
      <label class="switch"><input type="radio" name="role" data-act="role" value="kid" ${device.role === 'kid' ? 'checked' : ''}> 👶 Dieses Gerät ist für mein Kind</label>
      <label class="switch"><input type="radio" name="role" data-act="role" value="parent" ${device.role === 'parent' ? 'checked' : ''}> 📱 Dieses Gerät gehört mir (Eltern)</label>
    </div>
    <p class="hint">Auf dem Eltern-Gerät öffnet sich direkt der Elternbereich (ohne PIN) und du bekommst die Anfragen deines Kindes.</p>
    <div class="row"><button class="btn" data-act="sync-now">🔄 Jetzt abgleichen</button><button class="btn danger" data-act="logout">Abmelden</button></div>`;
}

/* ================================================================
 * Auswertung: Bildschirmzeit der letzten 7 Tage und Lernfortschritt in den Spielen
 * ================================================================ */
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const dayKeyAgo = (n) => todayKey(new Date(Date.now() - n * 86400000));
let insightsUsage = { at: 0, rows: [] };

async function loadUsageHistory() {
  if (!Sync.loggedIn) return [];
  if (Date.now() - insightsUsage.at < 60000) return insightsUsage.rows;
  try {
    const rows = await Sync.pb.collection('usage').getFullList({ filter: Sync.pb.filter('day >= {:d}', { d: dayKeyAgo(13) }) });
    insightsUsage = { at: Date.now(), rows };
  } catch (e) { console.warn('Auswertung', e); }
  return insightsUsage.rows;
}

function trendHtml(now, prev, { higherIsBetter = true, fmt = (v) => v } = {}) {
  if (prev == null || now == null || now === prev) return prev == null ? '' : `<small class="muted">(Vorwoche ${fmt(prev)})</small>`;
  const better = higherIsBetter ? now > prev : now < prev;
  return `<small class="${better ? 'trend-up' : 'trend-down'}">${better ? '▲' : '▼'} Vorwoche ${fmt(prev)}</small>`;
}

async function renderInsights() {
  const el = $('#insights-panel'); if (!el || !window.GameKit) return;
  const rows = await loadUsageHistory();
  if (!$('#insights-panel')) return;
  // 1) Bildschirmzeit je Tag
  const days = Array.from({ length: 7 }, (_, k) => dayKeyAgo(6 - k));
  const per = Object.fromEntries(days.map((d) => [d, { v: 0, g: 0 }]));
  if (rows.length) for (const r of rows) { if (per[r.day]) { per[r.day].v += r.used_sec || 0; per[r.day].g += r.game_sec || 0; } }
  else { per[todayKey()].v = usedSecToday(); per[todayKey()].g = gameUsedSecToday(); }
  const maxSec = Math.max(60, ...days.map((d) => Math.max(per[d].v, per[d].g)));
  const lbl = (d) => (d === todayKey() ? 'heute' : WD[new Date(d + 'T12:00').getDay()]);
  const m = (sec) => Math.round(sec / 60);
  const bars = days.map((d) => `<button class="ins-day" data-insday="${d}" aria-label="${lbl(d)}: YouTube ${m(per[d].v)} Minuten, Spiele ${m(per[d].g)} Minuten" title="${lbl(d)}: 📺 ${m(per[d].v)} Min · 🎮 ${m(per[d].g)} Min">
      <span class="ins-bars"><i class="b-v" style="height:${(per[d].v / maxSec) * 100}%"></i><i class="b-g" style="height:${(per[d].g / maxSec) * 100}%"></i></span>
      <small>${lbl(d)}</small></button>`).join('');
  const sum = (k) => days.reduce((a, d) => a + per[d][k], 0);

  // 2) Spiele: Vergleich diese Woche / Vorwoche
  const from = dayKeyAgo(6), to = todayKey(), pFrom = dayKeyAgo(13), pTo = dayKeyAgo(7);
  const gameRows = GameKit.games.map((g) => {
    const a = GameKit.agg(g.id, from, to), b = GameKit.agg(g.id, pFrom, pTo);
    if (!a.plays && !b.plays) return '';
    const parts = [`${m(a.sec)} Min`, g.endless
      ? `${a.plays} ${a.plays === 1 ? 'Runde' : 'Runden'}, ${a.stars} Sterne gesammelt ${trendHtml(a.stars, b.plays ? b.stars : null)}`
      : `${a.wins} ${a.wins === 1 ? 'Level' : 'Level'} geschafft ${trendHtml(a.wins, b.plays ? b.wins : null)}`];
    if (a.m.tasks) {
      const acc = (x) => Math.round(100 * (1 - (x.m.errors || 0) / Math.max(1, x.m.tasks)));
      parts.push(`${acc(a)} % beim ersten Versuch richtig ${trendHtml(acc(a), b.m.tasks ? acc(b) : null, { fmt: (v) => v + ' %' })}`);
    }
    if (g.insights) for (const t of g.insights(a, b, trendHtml)) parts.push(t);
    return `<div class="ins-game"><b>${g.emoji} ${esc(g.title)}</b><ul>${parts.map((x) => `<li>${x}</li>`).join('')}</ul></div>`;
  }).filter(Boolean).join('');

  el.innerHTML = `<h2>📈 Auswertung <small class="muted">letzte 7 Tage</small></h2>
    <div class="ins-legend"><span><i class="b-v"></i> YouTube ${m(sum('v'))} Min</span><span><i class="b-g"></i> Spiele ${m(sum('g'))} Min</span></div>
    <div class="ins-chart">${bars}</div>
    <p class="hint ins-tip" id="ins-tip">Tippe auf einen Tag für die Minuten.</p>
    <details><summary>Als Tabelle</summary><table class="ins-table"><tr><th>Tag</th><th>📺 YouTube</th><th>🎮 Spiele</th></tr>
      ${days.map((d) => `<tr><td>${lbl(d)} ${d.slice(8)}.${d.slice(5, 7)}.</td><td>${m(per[d].v)} Min</td><td>${m(per[d].g)} Min</td></tr>`).join('')}</table></details>
    <h3 class="sub">Spiele im Vergleich zur Vorwoche</h3>
    ${gameRows || '<p class="hint">Noch keine Spiele in den letzten zwei Wochen.</p>'}
    <p class="hint">Die Werte sind Beobachtungen aus dem Spiel, keine Diagnose. Für ein Gespräch mit Kinderarzt oder Therapie können sie trotzdem hilfreich sein.</p>`;
}
window.renderInsights = renderInsights;

function gamesPanelHtml(s) {
  if (!window.GameKit) return '';
  const off = s.gamesOff || [];
  const rows = GameKit.games.map((g) => {
    const st = GameKit.stars(g.id); const done = Object.keys(st).length;
    return `<div class="row game-row"><label class="switch"><input type="checkbox" data-act="toggle-game" data-game="${g.id}" ${off.includes(g.id) ? '' : 'checked'}>
      ${g.emoji} <b>${esc(g.title)}</b></label>
      <small class="hint">${g.learning ? '🧠 Lernspiel · ' : ''}${done} / ${g.total} Level · ⭐ ${GameKit.totalStars(g.id)} / ${g.total * 3}</small></div>`;
  }).join('');
  return `<section class="panel">
    <h2>🎮 Spiele</h2>
    <p class="hint">Fünf Spiele zum Knobeln, Programmieren, Lesen und Rechnen. Jedes Level hat ein klares Ende, Fortschritt gibt es nur durchs Können,
      und nach drei geschafften Leveln schlägt das Spiel eine Pause vor. Spiele haben ein eigenes Zeitkonto (siehe ⏱️ Zeitlimit).</p>
    <div class="row"><label class="switch"><input type="checkbox" data-set="gamesEnabled" ${s.gamesEnabled !== false ? 'checked' : ''}> Spiele-Bereich anzeigen</label></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="learnGamesFree" ${s.learnGamesFree ? 'checked' : ''}> Lernspiele (Buchstaben, Zahlen, Robo) zählen nicht zur Zeit</label></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="gameSpeech" ${s.gameSpeech !== false ? 'checked' : ''}> Aufgaben vorlesen</label></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="gameMusic" ${s.gameMusic !== false ? 'checked' : ''}> Hintergrundmusik (Bruno, Klotzkiste, Ruhe-Ecke)</label></div>
    ${rows}
  </section>`;
}

const parentBody = $('#parent-body');

parentBody.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.set) {
    const k = el.dataset.set;
    settings[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Math.max(0, Number(el.value) || 0) : el.value;
    saveSettings();
    if (k === 'hideShorts') { cache = {}; saveCache(); refreshAll(true).then(() => screen === 'parent' && renderParent()); }
    if (k === 'apiKey' && settings.apiKey) refreshAll(true).then(() => screen === 'parent' && renderParent());
    if (['minutesWeekday', 'minutesWeekend', 'gameMinutesWeekday', 'gameMinutesWeekend', 'bonusFor', 'maxBonusPerDay', 'starsPerSticker'].includes(k)) renderParent();
    updateTimers();
    return;
  }
  if (el.dataset.tf) {
    const t = settings.tasks.find((x) => x.id === el.closest('[data-tid]').dataset.tid);
    if (!t) return;
    t[el.dataset.tf] = el.type === 'number' ? Math.max(1, Number(el.value) || 1) : el.value;
    saveSettings();
    return;
  }
  if (el.dataset.act === 'toggle-game') {
    const id = el.dataset.game; const off = new Set(settings.gamesOff || []);
    if (el.checked) off.delete(id); else off.add(id);
    settings.gamesOff = [...off]; saveSettings();
    return;
  }
  if (el.dataset.act === 'toggle-src') {
    const s = settings.sources.find((x) => x.key === el.closest('[data-key]').dataset.key);
    s.enabled = el.checked; saveSettings(); renderParent();
    return;
  }
  if (el.dataset.act === 'role') {
    device.role = el.value; saveDevice();
    toast(el.value === 'parent' ? 'Dieses Gerät ist jetzt dein Eltern-Gerät 📱' : 'Dieses Gerät ist jetzt das Kinder-Tablet 👶');
    renderParent();
  }
});

parentBody.addEventListener('keydown', (e) => { if (e.target.id === 'add-src' && e.key === 'Enter') addSource(); });

parentBody.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.native) {
    const n = b.dataset.native;
    if (n === 'removeDeviceOwner' && !confirm('Geräteinhaber-Rechte entfernen? Danach ist nur noch die einfache Bildschirm-Fixierung möglich.')) return;
    try {
      if (n === 'free') { await Native.call('setKiosk', { enabled: false }); nativeFreedTemporarily = true; toast('Gerät freigegeben – mit „Fertig“ wird es wieder gesperrt.', 4000); }
      else if (n === 'lock') { await Native.call('setKiosk', { enabled: true }); nativeFreedTemporarily = false; toast('Kiosk-Modus eingeschaltet 🔒'); }
      else { if (n.startsWith('open')) nativeFreedTemporarily = true; await Native.call(n); }
    } catch (err) { toast('Das hat nicht geklappt: ' + err.message); }
    return renderNativePanel();
  }
  if (b.dataset.extra) {
    addExtraMin(Number(b.dataset.extra)); renderParent(); updateTimers();
    return toast(`+${b.dataset.extra} Minuten für heute`);
  }
  if (b.dataset.gextra) {
    addExtraGameMin(Number(b.dataset.gextra)); renderParent(); updateTimers();
    return toast(`+${b.dataset.gextra} Spiel-Minuten für heute`);
  }
  if (b.dataset.preset) {
    const [emoji, title, minutes] = JSON.parse(b.dataset.preset);
    settings.tasks.push({ id: uid(), emoji, title, minutes, perDay: 1 });
    saveSettings(); renderParent(); return toast(`„${title}“ hinzugefügt`);
  }
  if (b.dataset.sgAge) {
    settings.childAge = Number(b.dataset.sgAge);
    saveSettings(); return renderParent();
  }
  if (b.dataset.sgInterest) {
    const k = b.dataset.sgInterest; const cur = settings.interests || [];
    settings.interests = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
    saveSettings(); return renderParent();
  }
  if (b.dataset.insday) { const t = $('#ins-tip'); if (t) t.textContent = b.title; return; }
  if (b.dataset.hday) { Live.historyDay = b.dataset.hday; return Live.renderHistory(); }
  const act = b.dataset.act;
  if (act === 'adopt') return adoptSuggestion(b);
  if (act === 'call-watch' || act === 'call-talk') return Call.start(b.closest('[data-dev]').dataset.dev, act === 'call-talk');
  if (act === 'call-open') { $('#call-modal').hidden = false; return; }
  if (act === 'rename-dev') {
    const id = b.closest('[data-dev]').dataset.dev;
    const name = prompt('Name für dieses Gerät (z. B. „iPad Kinderzimmer“):', Live.nameOf(id));
    if (name && name.trim()) { try { await Live.rename(id, name.trim()); } catch { toast('Keine Verbindung zum Server'); } Live.renderPanel(); }
    return;
  }
  if (act === 'media-allow') {
    try {
      if (Native.available) { const r = await Native.call('mediaPermission'); if (r && r.camera === false && r.mic === false) throw new Error('abgelehnt'); }
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }).catch(() => navigator.mediaDevices.getUserMedia({ audio: true }));
      s.getTracks().forEach((t) => t.stop());
      toast('Erlaubt ✔');
    } catch (err) { toast('Nicht erlaubt oder keine Kamera vorhanden (' + err.message + ')', 4000); }
    return renderMediaState();
  }
  const row = b.closest('[data-key]');
  const src = row && settings.sources.find((x) => x.key === row.dataset.key);

  if (act === 'approve' || act === 'reject') {
    const id = b.closest('[data-cid]').dataset.cid;
    b.disabled = true;
    try { await Sync.decide(id, act === 'approve'); toast(act === 'approve' ? 'Freigegeben ✔ – dein Kind bekommt die Minuten' : 'Abgelehnt'); }
    catch { toast('Keine Verbindung zum Server'); b.disabled = false; }
    return renderParent();
  }
  if (act === 'notify') { try { await Notification.requestPermission(); } catch { /* egal */ } return renderParent(); }
  if (act === 'add-src') return addSource();
  if (act === 'del-src' && src) {
    if (!confirm(`„${src.title || src.id}“ entfernen?`)) return;
    settings.sources = settings.sources.filter((x) => x !== src); delete cache[src.key];
    saveSettings(); saveCache(); return renderParent();
  }
  if (act === 'curate' && src) return openCurate(src);
  if (act === 'refresh') {
    b.disabled = true; b.textContent = '⏳ Lädt …';
    await refreshAll(true); return renderParent();
  }
  if (act === 'lock-today') {
    addUsedSec(remainingSec()); addGameSec(gameRemainingSec()); saveDay(); if (Sync.loggedIn) Sync.pushUsageSoon();
    renderParent(); updateTimers(); return toast('Für heute gesperrt');
  }
  if (act === 'reset-today') {
    if (!confirm('Heutige Zeit, Bonus-Minuten und erledigte Aufgaben zurücksetzen' + (Sync.loggedIn ? ' – auf allen Geräten?' : '?'))) return;
    if (Sync.loggedIn) { try { await Sync.resetToday(); } catch { return toast('Keine Verbindung zum Server'); } }
    const t = todayKey();
    completions = completions.filter((c) => c.day !== t); saveCompletions();
    day.usedSec = 0; day.extraMin = 0; day.gameSec = 0; day.extraGameMin = 0; saveDay(); others = { date: t, rows: [] }; saveOthers();
    if (Sync.loggedIn) await Sync.fullSync();
    renderParent(); updateTimers(); return;
  }
  if (act === 'add-task') {
    settings.tasks.push({ id: uid(), emoji: '✨', title: 'Neue Aufgabe', minutes: 5, perDay: 1 });
    saveSettings(); renderParent();
    const inputs = $$('.task-row .field.name'); inputs[inputs.length - 1]?.select();
    return;
  }
  if (act === 'del-task') {
    const id = b.closest('[data-tid]').dataset.tid;
    settings.tasks = settings.tasks.filter((t) => t.id !== id); saveSettings(); return renderParent();
  }
  if (act === 'change-pin') {
    if (await askPin('Neue PIN', 'Neue 4-stellige PIN eingeben.', 'set')) toast('PIN geändert ✔');
    return;
  }
  if (act === 'sync-now') { b.disabled = true; await Sync.fullSync(); return renderParent(); }
  if (act === 'logout') {
    if (!confirm('Auf diesem Gerät abmelden? Die Einstellungen bleiben hier gespeichert.')) return;
    await Sync.logout(); device.role = 'kid'; saveDevice(); return renderParent();
  }
  if (act === 'export') {
    const ta = $('#backup'); ta.value = JSON.stringify({ kinderkino: 1, settings }, null, 1);
    ta.select();
    try { await navigator.clipboard.writeText(ta.value); toast('In die Zwischenablage kopiert'); } catch { toast('Text markiert – bitte kopieren'); }
    return;
  }
  if (act === 'import') {
    try {
      const j = JSON.parse($('#backup').value);
      if (!j || !j.settings || !Array.isArray(j.settings.sources)) throw new Error();
      if (!confirm('Alle Einstellungen auf diesem Gerät ersetzen?')) return;
      settings = Object.assign({}, DEFAULTS, j.settings); saveSettings();
      cache = {}; saveCache(); renderParent(); refreshAll(true).then(() => screen === 'parent' && renderParent());
      toast('Einstellungen übernommen ✔');
    } catch { toast('Das sind keine gültigen Kinderkino-Einstellungen.'); }
  }
});

/** Link oder ID freigeben. fallbackTitle: Name, falls ohne API-Schlüssel keiner ermittelt wird. */
async function approveSource(text, fallbackTitle = '') {
  const r = await resolveSource(text);
  const key = sourceKey(r.type, r.id);
  const exists = () => settings.sources.some((s) => s.key === key);
  if (exists()) throw new Error('Ist schon in der Liste.');
  const src = { key, type: r.type, id: r.id, title: r.title || fallbackTitle, thumb: r.thumb || '', enabled: true };
  if (src.type !== 'video') await refreshSource(src, { force: true });
  if (exists()) throw new Error('Ist schon in der Liste.'); // doppelt angetippt, während geladen wurde
  settings.sources.push(src); saveSettings();
  toast(`„${src.title || src.id}“ hinzugefügt ✔`);
}

async function addSource() {
  const input = $('#add-src'); const text = input.value.trim(); if (!text) return;
  const btn = $('[data-act="add-src"]'); btn.disabled = true; btn.textContent = '⏳';
  try {
    await approveSource(text);
    renderParent();
  } catch (e) {
    toast(e.message || 'Hinzufügen fehlgeschlagen', 5000);
    btn.disabled = false; btn.textContent = 'Hinzufügen';
  }
}

async function adoptSuggestion(btn) {
  const c = SG_CHANNELS.find((x) => x.id === btn.closest('[data-sg]').dataset.sg);
  if (!c) return;
  btn.disabled = true; btn.textContent = '⏳ Lädt …';
  try {
    await approveSource(c.id, c.title);
    // Position halten: die Kanalliste darüber wird um eine Zeile länger
    const before = $('#suggestions').getBoundingClientRect().top;
    renderParent();
    window.scrollBy(0, $('#suggestions').getBoundingClientRect().top - before);
  } catch (e) {
    toast(e.message || 'Übernehmen fehlgeschlagen', 5000);
    btn.disabled = false; btn.textContent = 'Übernehmen';
  }
}

/* --- einzelne Videos eines Kanals aus-/einblenden --- */
function openCurate(src) {
  const items = cache[src.key]?.items || [];
  $('#curate-title').textContent = src.title || 'Videos';
  const hidden = settings.hiddenVideos;
  $('#curate-grid').innerHTML = items.length
    ? items.map((v) => `<button class="tile ${hidden[v.id] ? 'hidden-video' : ''}" data-cid="${esc(v.id)}">
        <img class="thumb" loading="lazy" src="${thumbUrl(v.id)}" alt=""><div class="title">${esc(v.title || v.id)}</div></button>`).join('')
    : '<div class="empty">Noch keine Videos geladen.</div>';
  $('#curate-modal').hidden = false;
}
$('#curate-grid').addEventListener('click', (e) => {
  const t = e.target.closest('[data-cid]'); if (!t) return;
  const id = t.dataset.cid;
  if (settings.hiddenVideos[id]) delete settings.hiddenVideos[id]; else settings.hiddenVideos[id] = true;
  t.classList.toggle('hidden-video', !!settings.hiddenVideos[id]);
  saveSettings();
});
$('#btn-curate-done').addEventListener('click', () => { $('#curate-modal').hidden = true; });

$('#btn-parent-done').addEventListener('click', () => {
  relockIfFreed();
  if (device.role === 'parent' && Sync.loggedIn) { show('home'); return; }
  goHome(); refreshAll();
});

/* ================================================================
 * Konto-Bildschirm (Anmelden / Registrieren / Server)
 * ================================================================ */
let accountMode = 'login';
function renderAccount() {
  $('#account-back').dataset.go = prevScreen && prevScreen !== 'account' ? prevScreen : (settings.pinHash ? 'home' : 'setup');
  const body = $('#account-body');

  if (Sync.loggedIn) {
    body.innerHTML = `<div class="big-emoji">✅</div><h1>Angemeldet</h1><p>${esc(Sync.email)}</p>
      <h2>Wer nutzt dieses Gerät?</h2>
      <div class="role-cards">
        <button class="role-card" data-role="kid"><span>👶</span><b>Mein Kind</b><small>Tablet zum Videoschauen</small></button>
        <button class="role-card" data-role="parent"><span>📱</span><b>Ich (Eltern)</b><small>Anfragen bestätigen, Einstellungen</small></button>
      </div>`;
    return;
  }

  const server = Sync.configured ? `<p class="hint">Server: <b>${esc(Sync.url)}</b> · <button class="link" data-acc="server">ändern</button></p>` : '';
  if (!Sync.configured || accountMode === 'server') {
    body.innerHTML = `<div class="big-emoji">🌐</div><h1>Server verbinden</h1>
      <p class="hint">Adresse deines PocketBase-Servers, auf dem die Elternkonten gespeichert werden (Anleitung in der README).</p>
      <input class="field" id="acc-server" placeholder="https://kinderkino.example.de" value="${esc(Sync.url)}" inputmode="url" autocomplete="url">
      <div class="row center"><button class="btn primary big" data-acc="save-server">Verbinden</button></div>`;
    return;
  }

  const reg = accountMode === 'register';
  body.innerHTML = `<div class="big-emoji">👤</div><h1>${reg ? 'Elternkonto erstellen' : 'Mit Elternkonto anmelden'}</h1>
    ${server}
    <form id="acc-form" class="acc-form" autocomplete="on">
      <input class="field" id="acc-email" type="email" placeholder="E-Mail" autocomplete="email" required value="${esc(Sync.lostLogin && Sync.lostLogin !== "?" ? Sync.lostLogin : "")}">
      <input class="field" id="acc-pass" type="password" placeholder="Passwort (mind. 8 Zeichen)" minlength="8" autocomplete="${reg ? 'new-password' : 'current-password'}" required>
      <button class="btn primary big" type="submit">${reg ? 'Konto erstellen' : 'Anmelden'}</button>
    </form>
    <p class="acc-msg" id="acc-msg"></p>
    <p>${reg ? 'Schon ein Konto? <button class="link" data-acc="login">Anmelden</button>'
      : 'Noch kein Konto? <button class="link" data-acc="register">Konto erstellen</button> · <button class="link" data-acc="forgot">Passwort vergessen</button>'}</p>`;
}

$('#account-body').addEventListener('click', async (e) => {
  const roleBtn = e.target.closest('[data-role]');
  if (roleBtn) {
    device.role = roleBtn.dataset.role; saveDevice();
    if (!settings.pinHash) {
      if (!(await askPin('Eltern-PIN festlegen', 'Diese PIN gilt auf allen Geräten deiner Familie.', 'set'))) return;
    }
    if (device.role === 'parent') return show('parent');
    refreshAll(); return goHome();
  }
  const b = e.target.closest('[data-acc]'); if (!b) return;
  const a = b.dataset.acc;
  if (a === 'login' || a === 'register' || a === 'server') { accountMode = a; return renderAccount(); }
  if (a === 'save-server') {
    b.disabled = true;
    try { await Sync.setServer($('#acc-server').value); accountMode = 'login'; renderAccount(); }
    catch (err) { toast(err.message, 5000); b.disabled = false; }
    return;
  }
  if (a === 'forgot') {
    const email = $('#acc-email').value.trim();
    if (!email) return toast('Bitte zuerst die E-Mail eintragen.');
    try { await Sync.resetPassword(email); toast('Falls das Konto existiert, kommt gleich eine E-Mail.', 5000); }
    catch { toast('Das hat nicht geklappt – ist am Server ein E-Mail-Versand eingerichtet?', 5000); }
  }
});

$('#account-body').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('#acc-email').value.trim(); const pass = $('#acc-pass').value;
  const msg = $('#acc-msg'); msg.textContent = '⏳ Einen Moment …';
  try {
    if (accountMode === 'register') await Sync.register(email, pass); else await Sync.login(email, pass);
    msg.textContent = '';
    toast('Angemeldet ✔ – Einstellungen werden abgeglichen');
    renderAccount();
  } catch (err) {
    const d = err?.response?.data || {};
    if (d.email) msg.textContent = 'Diese E-Mail ist ungültig oder schon vergeben.';
    else if (d.password) msg.textContent = 'Das Passwort muss mindestens 8 Zeichen haben.';
    else if (err.status === 400) msg.textContent = 'E-Mail oder Passwort stimmt nicht.';
    else msg.textContent = 'Keine Verbindung zum Server.';
  }
});

/* ================================================================
 * Start
 * ================================================================ */
$('#btn-setup-start').addEventListener('click', async () => {
  if (await askPin('Eltern-PIN festlegen', 'Neue 4-stellige PIN eingeben.', 'set')) {
    toast('PIN gespeichert ✔ – jetzt Kanäle hinzufügen.');
    show('parent');
  }
});
$('#btn-setup-account').addEventListener('click', () => { accountMode = 'login'; show('account'); });

$('#btn-open-tasks').addEventListener('click', () => show('tasks'));
$('#btn-open-parent').addEventListener('click', openParent);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

(async function boot() {
  // Sofort lokal starten, Server im Hintergrund verbinden
  if (!settings.pinHash) show('setup'); else goHome();
  try { await Sync.init(); } catch (e) { console.warn(e); }
  if (screen === 'setup' && settings.pinHash) goHome();
  else if (Sync.loggedIn && device.role === 'parent' && screen === 'home') show('parent');
  else rerender();
  refreshAll();
})();

window.addEventListener('online', () => refreshAll());
