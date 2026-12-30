/* Kinderkino – Elternbereich, Elternkonto und Start der App. */
'use strict';

const fmtMin = (sec) => Math.floor(sec / 60) + ' Min';
const fmtTime = (iso) => { try { return new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };

/* ================================================================
 * Elternbereich
 * ================================================================ */
function renderParent() {
  const keep = parentKeep();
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
    ? todayDone.map((c) => `${fmtTime(c.created)} – ${esc(c.emoji)} ${esc(c.title)} ${c.status === 'approved' ? `(+${c.minutes} Min)` : '(abgelehnt)'}${c.by ? ` · ${c.status === 'approved' ? '✔' : '✕'} ${esc(c.by)}` : ''}`).join('<br>')
    : 'Heute noch keine Aufgaben erledigt.';
  const devices = 1 + othersToday().length;

  const presets = [
    ['🧸', 'Zimmer aufräumen', 10], ['🍽️', 'Geschirrspüler ausräumen', 5], ['🧹', 'Staubsaugen', 20],
    ['🧺', 'Wäsche sortieren', 10], ['🪴', 'Blumen gießen', 5], ['👟', 'Schuhe aufräumen', 5],
    ['🐕', 'Haustier füttern', 5], ['📚', 'Buch anschauen', 10], ['🧩', 'Puzzle machen', 10], ['🚲', 'Fahrrad fahren', 15],
  ].filter(([, title]) => !s.tasks.some((t) => t.title === title));

  const tabs = [
    ['today', '🏠', 'Heute', 'Heute', pending.length],
    ['time', '⏱️', 'Zeit & Aufgaben', 'Zeit'],
    ['videos', '📺', 'Videos', 'Videos'],
    ['games', '🎮', 'Spiele', 'Spiele'],
    ['stats', '📈', 'Auswertung', 'Verlauf'],
    ['device', '⚙️', 'Gerät & Konto', 'Konto'],
  ];
  if (!tabs.some(([k]) => k === parentTab) || pending.length > lastPending) parentTab = 'today';
  lastPending = pending.length;
  const page = (key, html) => `<div class="ptab-page" data-page="${key}" role="tabpanel" ${parentTab === key ? '' : 'hidden'}>${html}</div>`;
  const yt = !!s.apiKey || !!serverKey();

  $('#parent-body').innerHTML = `${lostLoginHtml()}
  <nav class="ptabs" role="tablist" aria-label="Bereiche">
    ${tabs.map(([k, ic, label, short, n]) => `<button class="ptab ${parentTab === k ? 'active' : ''}" role="tab" data-ptab="${k}" aria-selected="${parentTab === k}">
      <span class="ptab-ic">${ic}</span><span class="ptab-l">${label}</span><span class="ptab-s">${short}</span>${n ? `<span class="badge">${n}</span>` : ''}</button>`).join('')}
  </nav>

  ${page('today', `
  ${reqPanel}
  <section class="panel">
    <h2>📊 Heute ${Sync.loggedIn ? `<small class="muted">(${devices} ${devices === 1 ? 'Gerät' : 'Geräte'})</small>` : ''}</h2>
    <div id="today-cards" class="today-grid"></div>
    <h3 class="sub">✅ Erledigte Aufgaben</h3>
    <p class="hint">${log}</p>
    <div class="row">
      <button class="btn" data-act="lock-today">⛔ Für heute sperren</button>
      <button class="btn ghost-danger" data-act="reset-today">↺ Heute zurücksetzen</button>
    </div>
  </section>
  ${Sync.loggedIn ? '<section class="panel live" id="live-panel"></section>' : ''}`)}

  ${page('time', `
  <section class="panel">
    <h2>⏱️ Zeit pro Tag</h2>
    <p class="hint">YouTube und Spiele haben getrennte Zeitkonten (in Minuten).</p>
    <div class="limit-grid">
      <span></span><b>Mo–Fr</b><b>Sa / So</b>
      <span>📺 YouTube</span>
      <input class="field num" type="number" min="0" max="600" data-set="minutesWeekday" value="${s.minutesWeekday}" aria-label="YouTube Minuten Montag bis Freitag">
      <input class="field num" type="number" min="0" max="600" data-set="minutesWeekend" value="${s.minutesWeekend}" aria-label="YouTube Minuten am Wochenende">
      <span>🎮 Spiele</span>
      <input class="field num" type="number" min="0" max="600" data-set="gameMinutesWeekday" value="${s.gameMinutesWeekday}" aria-label="Spiele Minuten Montag bis Freitag">
      <input class="field num" type="number" min="0" max="600" data-set="gameMinutesWeekend" value="${s.gameMinutesWeekend}" aria-label="Spiele Minuten am Wochenende">
    </div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="useWindow" ${s.useWindow ? 'checked' : ''}> Nur zu bestimmten Uhrzeiten</label>
      ${s.useWindow ? `<span class="pair">von <input class="field" style="width:auto" type="time" data-set="allowFrom" value="${esc(s.allowFrom)}">
      bis <input class="field" style="width:auto" type="time" data-set="allowTo" value="${esc(s.allowTo)}"></span>` : ''}</div>
  </section>

  <section class="panel">
    <h2>🌙 Sanftes Ende</h2>
    <p class="hint">Statt abrupt abzuschalten: eine Vorwarnung, das laufende Video oder die laufende Spielrunde darf noch zu Ende gehen, danach ein freundlicher Abschluss mit Vorschlag zur Ruhe-Ecke.
      Die Ansagen könnt ihr selbst aufnehmen (Reiter 🎮 Spiele → „Eure Videos“: „Gleich ist Schluss“ und „Letztes Mal“) – sonst spricht die Vorlesestimme.</p>
    <div class="row"><label class="switch"><input type="checkbox" data-set="softEnd" ${s.softEnd !== false ? 'checked' : ''}> Sanftes Ende verwenden</label></div>
    ${s.softEnd !== false ? `<div class="row"><label>Vorwarnung</label>
      <select class="field" style="width:auto" data-set="warnMin"><option value="0" ${String(s.warnMin ?? 5) === '0' ? 'selected' : ''}>keine</option><option value="2" ${String(s.warnMin ?? 5) === '2' ? 'selected' : ''}>2 Minuten vorher</option><option value="5" ${String(s.warnMin ?? 5) === '5' ? 'selected' : ''}>5 Minuten vorher</option><option value="10" ${String(s.warnMin ?? 5) === '10' ? 'selected' : ''}>10 Minuten vorher</option></select></div>
    <div class="row"><label>Überzeit fürs laufende Video</label>
      <select class="field" style="width:auto" data-set="graceVideoMin"><option value="0" ${String(s.graceVideoMin ?? 5) === '0' ? 'selected' : ''}>keine</option><option value="2" ${String(s.graceVideoMin ?? 5) === '2' ? 'selected' : ''}>höchstens 2 Minuten</option><option value="5" ${['5','10','15','20'].includes(String(s.graceVideoMin ?? 5)) ? 'selected' : ''}>höchstens 5 Minuten</option></select></div>
    <p class="hint">Ist das Video kürzer, endet es ganz normal; ein langes Video wird nach der Überzeit sanft beendet. Bei Spielen darf die laufende Runde noch höchstens 3 Minuten weitergehen. Die Überzeit zählt zur genutzten Zeit.</p>` : ''}
  </section>

  <section class="panel">
    <h2>⭐ Aufgaben für mehr Zeit</h2>
    <p class="hint">Ist die Zeit um, sieht dein Kind diese Aufgaben. Erledigt es eine, bestätigst du mit der PIN${Sync.loggedIn ? ' oder per Anfrage auf deinem Handy' : ''} – dann gibt es die Minuten und einen Stern.</p>
    <div class="task-list">${taskRows || '<p class="hint">Noch keine Aufgaben.</p>'}</div>
    <div class="row"><button class="btn" data-act="add-task">+ Eigene Aufgabe</button></div>
    ${presets.length ? `<details class="more">
      <summary>💡 Ideen zum Antippen (${presets.length})</summary>
      <div class="row presets">${presets.map(([e, t, m]) => `<button class="btn preset" data-preset="${esc(JSON.stringify([e, t, m]))}">${e} ${esc(t)} · ${m} Min</button>`).join('')}</div>
    </details>` : ''}
    <h3 class="sub">Regeln für Bonus-Minuten</h3>
    <div class="row"><label>Gelten für</label>
      <select class="field" style="width:auto" data-set="bonusFor">
        <option value="both" ${s.bonusFor === 'both' ? 'selected' : ''}>YouTube und Spiele</option>
        <option value="video" ${s.bonusFor === 'video' ? 'selected' : ''}>nur YouTube</option>
        <option value="games" ${s.bonusFor === 'games' ? 'selected' : ''}>nur Spiele</option>
      </select></div>
    <div class="row"><label>Höchstens pro Tag (Minuten)</label><input class="field num" type="number" min="0" max="600" data-set="maxBonusPerDay" value="${s.maxBonusPerDay}"></div>
  </section>

  <section class="panel">
    <h2>🏆 Sterne & Sticker</h2>
    <div class="stats">
      <div class="stat"><small>Sterne gesamt</small><b>⭐ ${starCount()}</b></div>
      <div class="stat"><small>Sticker</small><b>${stickersUnlocked()} / ${STICKERS.length}</b></div>
      <div class="stat"><small>Serie</small><b>🔥 ${streakDays()} Tage</b></div>
    </div>
    <div class="row"><label>Sterne pro neuem Sticker</label><input class="field num" type="number" min="1" max="50" data-set="starsPerSticker" value="${s.starsPerSticker}"></div>
  </section>`)}

  ${page('videos', `
  <section class="panel">
    <h2>📺 Erlaubte Kanäle & Videos</h2>
    <p class="hint">YouTube-Link einfügen: Kanal, Playlist oder einzelnes Video. Nur das hier Freigegebene kann dein Kind sehen.</p>
    <div class="row">
      <input class="field" id="add-src" placeholder="z. B. https://www.youtube.com/@kanalname oder Video-Link" style="flex:1 1 260px">
      <button class="btn primary" data-act="add-src">Hinzufügen</button>
    </div>
    <div class="src-list">${srcRows}</div>
    <div class="row"><button class="btn" data-act="refresh">🔄 Alle Videos neu laden</button></div>
    ${yt ? '' : `<details class="more">
      <summary>Hilfe: Kanal ohne API-Schlüssel hinzufügen</summary>
      <p class="hint">Ohne Schlüssel funktionieren Video- und Playlist-Links sowie Kanal-Links mit Kanal-ID
        (<code>youtube.com/channel/UC…</code>). Die Kanal-ID findest du am Computer auf der Kanalseite unter
        „…mehr“ → „Kanal teilen“ → „Kanal-ID kopieren“. Mit einem API-Schlüssel funktionieren auch
        <code>@Name</code>-Links und es werden immer Videotitel angezeigt.</p>
    </details>`}
  </section>

  ${suggestionsPanelHtml()}

  <section class="panel">
    <h2>🎬 Anzeige</h2>
    <div class="row"><label class="switch"><input type="checkbox" data-set="hideShorts" ${s.hideShorts ? 'checked' : ''}> YouTube-Shorts ausblenden</label></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="showTitles" ${s.showTitles ? 'checked' : ''}> Videotitel anzeigen</label></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="autoplayNext" ${s.autoplayNext ? 'checked' : ''}> Nächstes Video automatisch abspielen</label></div>
    <details class="more" ${serverKey() || s.apiKey ? '' : 'open'}>
      <summary>🔑 Eigener YouTube-API-Schlüssel ${serverKey() ? '(nicht nötig)' : '(optional)'}</summary>
      ${serverKey() ? '<p class="hint">✅ Auf dem Kinderkino-Server ist ein zentraler Schlüssel hinterlegt – hier musst du nichts eintragen.</p>' : ''}
      <div class="row"><input class="field" style="flex:1 1 260px" data-set="apiKey" value="${esc(s.apiKey)}" placeholder="AIza…" autocomplete="off" aria-label="YouTube-API-Schlüssel"></div>
      <ol class="hint">
        <li>console.cloud.google.com öffnen und mit einem Google-Konto anmelden.</li>
        <li>Neues Projekt anlegen (z. B. „Kinderkino“).</li>
        <li>„APIs &amp; Dienste“ → „Bibliothek“ → „YouTube Data API v3“ → Aktivieren.</li>
        <li>„Anmeldedaten“ → „Anmeldedaten erstellen“ → „API-Schlüssel“, Schlüssel hier einfügen.</li>
        <li>Empfohlen: Schlüssel auf die Adresse dieser App (HTTP-Referrer) beschränken.</li>
      </ol>
    </details>
  </section>`)}

  ${page('games', clipsPanelHtml() + '<section class="panel" id="mal-panel"></section>' + gamesPanelHtml(s))}

  ${page('stats', `
  <section class="panel" id="insights-panel"><h2>📈 Auswertung</h2><p class="hint">Lade …</p></section>
  <section class="panel" id="history-panel"><h2>🕘 Verlauf</h2><p class="hint">Lade …</p></section>`)}

  ${page('device', `
  <section class="panel">
    <h2>👤 Elternkonto</h2>
    ${accountSummaryHtml()}
  </section>

  <section class="panel">
    <h2>🧒 Dein Kind</h2>
    <div class="row"><label for="child-name">Vorname</label><input class="field" id="child-name" style="width:auto;flex:1 1 160px" data-set="childName" maxlength="20" value="${esc(s.childName)}" placeholder="z. B. Mia" autocomplete="off"></div>
    <p class="hint">Damit begrüßt und lobt die App dein Kind, und das Dino-Spiel heißt danach. Bei der Stimme Sulafat wird der Name zum Sprechen an Google geschickt. Das Feld darf leer bleiben.</p>
  </section>

  ${Sync.op ? '<section class="panel" id="op-panel"><h2>🚀 Andere Familien</h2><p class="hint">Lade …</p></section>' : ''}
  ${Sync.loggedIn ? '<section class="panel" id="family-panel"><h2>👨‍👩‍👦 Eltern in dieser Familie</h2><p class="hint">Lade …</p></section>' : ''}
  ${Sync.loggedIn ? '<section class="panel" id="backup-panel"><h2>💾 Datensicherung</h2><p class="hint">Lade …</p></section>' : ''}

  <section class="panel">
    <h2>🔑 PIN</h2>
    <p class="hint">Die PIN schützt den Elternbereich auf den Geräten deines Kindes.</p>
    <div class="row"><button class="btn" data-act="change-pin">PIN ändern</button></div>
  </section>

  ${navigator.mediaDevices ? `<section class="panel" id="media-panel">
    <h2>🔐 Kamera &amp; Mikrofon auf diesem Gerät</h2>
    <p class="hint">${device.role === 'kid'
      ? 'Damit du von deinem Handy aus sehen kannst, was hier passiert, und mit deinem Kind sprechen kannst. Einmal hier erlauben – dann muss dein Kind später nichts bestätigen. Solange die Kamera an ist, sieht dein Kind oben einen Hinweis.'
      : 'Für die Aufnahme-Ecke (eure Videos) und zum Sprechen mit deinem Kind. Einmal erlauben genügt.'}</p>
    <div class="media-state" id="media-state"></div>
    <div class="row"><button class="btn primary" data-act="media-allow">✅ Kamera &amp; Mikrofon erlauben</button></div>
    <div id="media-help"></div>
  </section>` : ''}

  ${Native.available ? '<section class="panel" id="native-panel"><h2>📱 Kinderkino-App auf diesem Gerät</h2><p class="hint">Lade …</p></section>' : ''}
  ${!Native.available && Sync.opFamily && /Android/i.test(navigator.userAgent) ? `<section class="panel">
    <h2>📲 Kinderkino als Android-App</h2>
    <p class="hint">Die App filtert YouTube-Werbung und hält dein Kind in Kinderkino (Kiosk-Modus). Läuft auch auf Fire-Tablets und Fire TV.</p>
    <a class="btn primary" href="kinderkino-${APK_VERSION}.apk" download>App herunterladen (Version ${APK_VERSION})</a>
  </section>` : ''}

  ${Sync.loggedIn ? '' : `<section class="panel">
    <details class="more">
      <summary>💾 Ohne Konto auf anderes Tablet übertragen</summary>
      <p class="hint">Einstellungen kopieren und auf dem anderen Gerät hier einfügen. Bequemer geht es mit einem Elternkonto.</p>
      <textarea class="field" id="backup"></textarea>
      <div class="row">
        <button class="btn" data-act="export">Einstellungen anzeigen &amp; kopieren</button>
        <button class="btn" data-act="import">Einfügen &amp; übernehmen</button>
      </div>
    </details>
  </section>`}`)}`;
  renderToday();
  renderFamily();
  Start.render();
  Backup.render();
  renderClipsPanel();
  if (window.MalParent) MalParent.render();
  if (window.Clips) Clips.refresh().then(() => { renderClipsPanel(); if (window.MalParent) MalParent.render(); });
  renderNativePanel();
  Live.renderPanel();
  Live.renderHistory();
  renderInsights();
  renderMediaState();
  parentRestore(keep);
}

/* ---------- Beim Neuzeichnen an derselben Stelle bleiben ---------- */
let parentTouchedAt = 0;   // letzte eigene Bewegung (Scrollen, Tippen) der Eltern
['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((ev) => addEventListener(ev, () => { parentTouchedAt = performance.now(); }, { passive: true, capture: true }));

/** Scroll-Position und aufgeklappte Bereiche merken (nur wenn der Elternbereich schon offen ist). */
function parentKeep() {
  const body = $('#parent-body');
  if (screen !== 'parent' || !body || !body.firstElementChild) return null;
  const open = [...body.querySelectorAll('details[open] > summary')].map((x) => x.textContent.trim());
  return { y: window.scrollY, tab: parentTab, open, at: performance.now() };
}

function parentRestore(k) {
  if (!k || k.tab !== parentTab) return;
  const body = $('#parent-body');
  if (k.open.length) body.querySelectorAll('details > summary').forEach((x) => { if (k.open.includes(x.textContent.trim())) x.parentElement.open = true; });
  const go = () => { if (parentTouchedAt <= k.at && screen === 'parent' && Math.abs(window.scrollY - k.y) > 1) window.scrollTo(0, k.y); };
  go();
  // Manche Bereiche laden kurz nach („Lade …“) und ändern die Höhe – dann nochmal an dieselbe Stelle
  [60, 250, 700, 1500].forEach((ms) => setTimeout(go, ms));
}

/** Gewählter Reiter im Elternbereich (bleibt beim Neuzeichnen erhalten). */
let lastPending = 0;
let parentTab = (() => { try { return localStorage.getItem('kk.parentTab') || 'today'; } catch { return 'today'; } })();
function setParentTab(k) {
  parentTab = k;
  try { localStorage.setItem('kk.parentTab', k); } catch { /* egal */ }
  $$('#parent-body .ptab').forEach((t) => { const on = t.dataset.ptab === k; t.classList.toggle('active', on); t.setAttribute('aria-selected', on); });
  $$('#parent-body .ptab-page').forEach((p) => (p.hidden = p.dataset.page !== k));
  const nav = $('#parent-body .ptabs'); if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView();
}

/** Zeitkarten „Heute“ (werden alle 15 s mit dem Live-Stand aufgefrischt). */
function renderToday() {
  const el = $('#today-cards'); if (!el) return;
  const s = settings;
  const card = (o) => {
    const pct = o.total > 0 ? Math.min(100, Math.round((o.used / 60) / o.total * 100)) : 100;
    const rem = Math.ceil(o.rem / 60);
    return `<div class="today-card ${rem <= 0 ? 'over' : ''}">
      <div class="tc-head">${o.icon} ${o.label}</div>
      <div class="tc-big">${rem <= 0 ? 'Zeit ist um' : `${rem} <small>Min übrig</small>`}</div>
      <div class="tc-bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
      <small class="muted">${o.verb} ${fmtMin(o.used)} von ${o.total} Min · Grundzeit ${o.base}${o.bonus ? ` + Aufgaben ${o.bonus}` : ''}${o.extra ? ` ${o.extra > 0 ? '+' : '−'} Extra ${Math.abs(o.extra)}` : ''}${o.note ? '<br>' + o.note : ''}</small>
      <div class="tc-add"><span class="muted">Mehr Zeit:</span>${[5, 15, 30].map((m) => `<button class="btn small" data-${o.attr}="${m}">+${m}</button>`).join('')}</div>
    </div>`;
  };
  el.innerHTML = card({ icon: '📺', label: 'YouTube', verb: 'geschaut', used: usedSecToday(), rem: remainingSec(), total: totalMinutes(), base: baseMinutes(),
    bonus: s.bonusFor === 'games' ? 0 : bonusMinToday(), extra: extraMinToday(), attr: 'extra', note: inAllowedWindow() ? '' : '🌙 Gerade keine erlaubte Uhrzeit' })
    + card({ icon: '🎮', label: 'Spiele', verb: 'gespielt', used: gameUsedSecToday(), rem: gameRemainingSec(), total: gameTotalMinutes(), base: gameBaseMinutes(),
      bonus: s.bonusFor === 'video' ? 0 : bonusMinToday(), extra: gameExtraMinToday(), attr: 'gextra', note: s.gamesEnabled === false ? 'Spiele-Bereich ist ausgeblendet' : '' });
}

/** Konto-Reiter: Eltern der Familie, Einladungscode, eigener Name. */
let familyInvite = null;
/** Einladungslink: öffnet auf dem anderen Handy gleich das Formular mit Code. Hinter #, damit der Code nicht in Server-Logs landet. */
const inviteLink = (code) => `${location.origin}${location.pathname}#einladung=${encodeURIComponent(code)}`;
const inviteText = (code) => `Einladung zu Kinderkino: Mit diesem Link bekommst du deinen eigenen Eltern-Zugang.\n${inviteLink(code)}\n\nFalls nach einem Code gefragt wird: ${code}\nGültig 24 Stunden, nur einmal nutzbar.`;
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* ohne Berechtigung: alter Weg */ }
  const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* nicht möglich */ }
  ta.remove(); return ok;
}
/** Teilen-Menü des Geräts öffnen; false, wenn es keins gibt oder es sich nicht öffnen lässt. */
async function shareInvite(code) {
  if (!navigator.share) return false;
  try { await navigator.share({ title: 'Kinderkino', text: inviteText(code) }); return true; }
  catch (err) { return err?.name === 'AbortError'; }
}
/** Knöpfe zum Weitergeben. In der Android-App sind andere Apps gesperrt, dort bleibt das Kopieren. */
function inviteShareHtml(code) {
  const t = encodeURIComponent(inviteText(code));
  return `<div class="row invite-share">
      ${navigator.share ? '<button class="btn primary" data-act="fam-share">📤 Teilen</button>' : ''}
      ${Native.available ? '' : `<a class="btn" href="https://wa.me/?text=${t}" target="_blank" rel="noopener">💬 WhatsApp</a>
      <a class="btn" href="mailto:?subject=${encodeURIComponent('Einladung zu Kinderkino')}&body=${t}">✉️ E-Mail</a>`}
      <button class="btn${navigator.share ? '' : ' primary'}" data-act="fam-copy">🔗 Link kopieren</button>
    </div>`;
}
async function renderFamily() {
  const el = $('#family-panel'); if (!el) return;
  let f;
  try { f = await Sync.family(); } catch { if ($('#family-panel')) el.innerHTML = '<h2>👨‍👩‍👦 Eltern in dieser Familie</h2><p class="hint">Keine Verbindung zum Server.</p>'; return; }
  if (!$('#family-panel')) return;
  const inv = familyInvite = f.invite; // nur der Server weiß, ob der Code schon benutzt wurde
  const isMain = !Sync.isMember;
  const until = (iso) => { try { return new Date(String(iso).replace(' ', 'T')).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
  el.innerHTML = `<h2>👨‍👩‍👦 Eltern in dieser Familie</h2>
    <div class="fam-list">${f.members.map((m) => `<div class="fam-row" data-mid="${esc(m.id)}">
      <span class="fam-av">${m.main ? '👑' : '👤'}</span>
      <span class="fam-info"><b>${esc(m.name || m.email.split('@')[0])}${m.id === f.me ? ' (du)' : ''}</b><small>${esc(m.email)}${m.main ? ' · Hauptkonto' : ''}</small></span>
      ${!m.main && (isMain || m.id === f.me) ? `<button class="btn ghost-danger small" data-act="fam-remove">${m.id === f.me ? 'Austreten' : 'Entfernen'}</button>` : ''}
    </div>`).join('')}</div>
    <div class="row"><label>Dein Name (steht bei Freigaben)</label>
      <input class="field" style="width:auto;flex:1 1 160px" id="fam-name" maxlength="40" value="${esc(Sync.pb.authStore.record?.name || '')}" placeholder="z. B. Mama oder Papa">
      <button class="btn" data-act="fam-name">Speichern</button></div>
    ${isMain ? `<h3 class="sub">Weiteren Elternteil einladen</h3>
    ${inv ? `<div class="invite-box"><small>Einladungscode</small><b class="invite-code">${esc(inv.code)}</b><small>gültig bis ${until(inv.expires)} · nur einmal nutzbar</small></div>
      ${inviteShareHtml(inv.code)}
      <p class="hint">Wer den Link öffnet, legt E-Mail und ein eigenes Passwort fest und ist dabei. Schick ihn nur an die Person, die Zugang bekommen soll.
        Ohne Link: ${esc(location.host)} öffnen → „Anmelden“ → „Ich habe einen Einladungscode“.</p>
      <div class="row"><button class="btn ghost" data-act="fam-invite">Neuen Code erstellen</button></div>`
    : `<p class="hint">Dein Partner bekommt einen eigenen Zugang mit eigenem Passwort und sieht dieselben Kanäle, Zeiten und Anfragen.</p>
      <div class="row"><button class="btn primary" data-act="fam-invite" data-share="1">📤 Zugang teilen</button>
        ${f.members.length === 1 ? '<button class="btn ghost" data-act="fam-join">Ich habe selbst einen Code</button>' : ''}</div>`}` : '<p class="hint">Weitere Eltern einladen kann nur das Hauptkonto (👑).</p>'}`;
}

/** Kindergerät: Sind Kamera und Mikrofon schon freigegeben? */
let mediaBlocked = false;   // Anfrage abgelehnt und Gerät fragt nicht mehr nach → Einstellungen nötig
async function renderMediaState() {
  const el = $('#media-state'); if (!el) return;
  const q = async (name) => { try { return (await navigator.permissions.query({ name })).state; } catch { return '?'; } };
  let cam = await q('camera'), mic = await q('microphone'), hasCam = true, appSettings = false;
  if (Native.available) {
    try {
      const st = await Native.call('mediaStatus');
      cam = st.camera ? 'granted' : mediaBlocked ? 'denied' : 'prompt';
      mic = st.mic ? 'granted' : mediaBlocked ? 'denied' : 'prompt';
      hasCam = st.hasCamera !== false; appSettings = !!st.appSettings;
    } catch { /* alte App */ }
  }
  if (!$('#media-state')) return;
  const chip = (label, s) => `<span class="perm ${s}">${s === 'granted' ? '✅' : s === 'denied' ? '⛔' : '❔'} ${label}: ${s === 'granted' ? 'erlaubt' : s === 'denied' ? 'abgelehnt' : 'noch nicht erlaubt'}</span>`;
  el.innerHTML = (hasCam ? chip('Kamera', cam) : '<span class="perm">📷 keine Kamera</span>') + chip('Mikrofon', mic);
  const all = (cam === 'granted' || !hasCam) && mic === 'granted';
  const btn = $('[data-act="media-allow"]');
  if (btn) { btn.textContent = all ? '✅ Alles erlaubt – nochmal prüfen' : '✅ Kamera & Mikrofon erlauben'; btn.classList.toggle('primary', !all); }
  const denied = cam === 'denied' || mic === 'denied';
  $('#media-help').innerHTML = !denied ? '' : Native.available
    ? `<p class="attention-text">Android fragt nicht mehr nach. Öffne die Berechtigungen der Kinderkino-App und stelle Kamera und Mikrofon auf „Erlauben“ – danach hier zurück.</p>
       <div class="row">${appSettings ? '<button class="btn" data-native="openAppSettings">⚙️ App-Berechtigungen öffnen</button>' : '<button class="btn" data-native="openSettings">⚙️ Android-Einstellungen öffnen</button><span class="hint">→ Apps → Kinderkino → Berechtigungen</span>'}</div>`
    : `<p class="attention-text">Der Browser fragt nicht mehr nach. Tippe oben in der Adresszeile auf das Schloss bzw. ⓘ-Symbol → Berechtigungen → Kamera und Mikrofon erlauben, dann die Seite neu laden.</p>`;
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
    <div class="row"><button class="btn" data-act="sync-now">🔄 Jetzt abgleichen</button><button class="btn danger" data-act="logout">Abmelden</button></div>
    <p class="hint"><a href="recht.html" target="_blank" rel="noopener">Impressum und Datenschutz</a>${Sync.op ? '' : ' · <button class="link" data-op="delete">Konto löschen</button>'}</p>`;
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
    const parts = [`${m(a.sec)} Min`, g.stats ? g.stats(a) : g.endless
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

let voiceText = 'Super gemacht! Was möchtest du als Nächstes spielen?';   // Satz für die Hörprobe

function gamesPanelHtml(s) {
  if (!window.GameKit) return '';
  const off = s.gamesOff || [];
  const rows = GameKit.games.map((g) => {
    const st = GameKit.stars(g.id); const done = Object.keys(st).length;
    const prog = g.prog ? g.prog() : g.endless ? `endlos · ⭐ ${GameKit.bankTotal(g.id)} gesammelt` : `${done} / ${g.total} Level · ⭐ ${GameKit.totalStars(g.id)} / ${g.total * 3}`;
    return `<div class="game-row">
      <label class="switch"><input type="checkbox" data-act="toggle-game" data-game="${g.id}" ${off.includes(g.id) ? '' : 'checked'}>
        <span class="gr-emoji">${g.emoji}</span><span class="gr-info"><b>${esc(g.title)}</b><small>${g.learning ? '🧠 Lernspiel · ' : ''}${prog}</small></span></label>
    </div>`;
  }).join('');
  return `<section class="panel">
    <h2>🎮 Spiele-Bereich</h2>
    <p class="hint">Spiele zum Knobeln, Programmieren, Lesen und Rechnen – Fortschritt gibt es nur durchs Können, und nach einer Weile schlägt das Spiel eine Pause vor.
      Spiele haben ein eigenes Zeitkonto (Reiter ⏱️ Zeit &amp; Aufgaben).</p>
    <div class="row"><label class="switch"><input type="checkbox" data-set="gamesEnabled" ${s.gamesEnabled !== false ? 'checked' : ''}> Spiele-Bereich anzeigen</label></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="learnGamesFree" ${s.learnGamesFree ? 'checked' : ''}> Lernspiele (Buchstaben, Zahlen, Nachspuren, Robo) zählen nicht zur Zeit</label></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="gameSpeech" ${s.gameSpeech !== false ? 'checked' : ''}> Aufgaben vorlesen</label></div>
    ${Sync.tts ? `<div class="row"><label>Stimme</label>
      <select class="field" style="width:auto" data-set="voice">
        <option value="server" ${s.voice !== 'device' && s.voice !== 'chirp' ? 'selected' : ''}>Ramona (vom eigenen Server)</option>
        <option value="chirp" ${s.voice === 'chirp' ? 'selected' : ''} ${Sync.chirp || s.voice === 'chirp' ? '' : 'disabled'}>Sulafat (Google Chirp)${Sync.chirp ? '' : ' – noch nicht eingerichtet'}</option>
        <option value="device" ${s.voice === 'device' ? 'selected' : ''}>Stimme des Geräts</option>
      </select></div>
    <div class="row"><input class="field" id="voice-text" maxlength="200" aria-label="Satz für die Hörprobe" value="${esc(voiceText)}"><button class="btn" data-act="voice-test">🔊 Probe</button></div>
    <p class="hint">${Sync.chirp ? 'Bei Sulafat gehen die vorgelesenen Texte an Google, auch Namen und eure eigenen Texte. Jeder Satz wird nur einmal erzeugt. Klappt es nicht, spricht Ramona.' : 'Sulafat braucht einen Google-Schlüssel auf dem Server (<code>KK_GOOGLE_TTS_KEY</code>).'}</p>` : ''}
    <div class="row"><label class="switch"><input type="checkbox" data-set="gameMusic" ${s.gameMusic !== false ? 'checked' : ''}> Hintergrundmusik</label></div>
  </section>
  <section class="panel">
    <h2>Welche Spiele?</h2>
    <p class="hint">Ausgeschaltete Spiele sieht dein Kind nicht.</p>
    <div class="game-list">${rows}</div>
  </section>
  ${Spuren.html()}`;
}

const parentBody = $('#parent-body');

parentBody.addEventListener('change', (e) => {
  const el = e.target;
  if (el.matches('[data-malup]')) return MalParent.onFile(el);
  if (el.matches('[data-vol]')) { Volume.set(el.closest('[data-dev]').dataset.dev, { v: Number(el.value), m: false }); el.blur(); return Live.renderPanel(); }
  if (el.matches('[data-volmax]')) { Volume.setMax(Number(el.value)); el.blur(); return Live.renderPanel(); }
  if (el.dataset.bk === 'file') { const f = el.files[0]; el.value = ''; return Backup.uploadFile(f); }
  if (el.dataset.bk === 'auto') { Backup.api('/api/kk/gdrive/auto', { method: 'POST', body: { auto: el.checked } }).then(() => Backup.render()).catch(() => toast('Keine Verbindung')); return; }
  if (el.dataset.set) {
    const k = el.dataset.set;
    settings[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Math.max(0, Number(el.value) || 0) : el.value;
    saveSettings();
    if (k === 'hideShorts') { cache = {}; saveCache(); refreshAll(true).then(() => screen === 'parent' && renderParent()); }
    if (k === 'apiKey' && settings.apiKey) refreshAll(true).then(() => screen === 'parent' && renderParent());
    if (['minutesWeekday', 'minutesWeekend', 'gameMinutesWeekday', 'gameMinutesWeekend', 'bonusFor', 'maxBonusPerDay', 'starsPerSticker', 'useWindow', 'gamesEnabled', 'softEnd'].includes(k)) renderParent();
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

parentBody.addEventListener('keydown', (e) => { if (e.key !== 'Enter') return; if (e.target.id === 'add-src') addSource(); if (e.target.id === 'tw-new') Spuren.add(); });

parentBody.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.ptab) return setParentTab(b.dataset.ptab);
  if (b.dataset.bk) return Backup.onClick(b);
  if (b.dataset.op) return Start.onClick(b);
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
  if (act === 'fam-invite') {
    b.disabled = true;
    let inv = null;
    try { inv = await Sync.invite(); } catch (err) { toast(err?.response?.message || 'Keine Verbindung zum Server'); }
    await renderFamily();
    if (inv && b.dataset.share) await shareInvite(inv.code); // klappt es nicht, stehen die Knöpfe schon da
    return;
  }
  if (act === 'fam-share') {
    if (familyInvite && !(await shareInvite(familyInvite.code))) toast('Teilen klappt hier nicht – bitte den Link kopieren.');
    return;
  }
  if (act === 'fam-copy') {
    if (!familyInvite) return;
    return toast((await copyText(inviteText(familyInvite.code))) ? 'Einladung kopiert ✔ – jetzt in eine Nachricht einfügen' : 'Kopieren klappt hier nicht – bitte den Code abschreiben.', 4000);
  }
  if (act === 'rec') return Recorder.open(b.dataset.cat);
  if (act === 'clip-texts') return ClipTexts.open(b.dataset.cat);
  if (act === 'clip-play') { const d = b.closest('[data-clip]').dataset, c = ClipTexts.find(d.clip, d.cat); if (c) Clips.show(c, () => {}); return; }
  if (act === 'tw-add') return Spuren.add();
  if (act === 'tw-del') return Spuren.del(b.dataset.w);
  if (act === 'mal-del') return MalParent.del(b.closest('[data-clip]').dataset.clip);
  if (act === 'mal-rot') return MalParent.rotate(b.closest('[data-clip]').dataset.clip, b);
  if (act === 'clip-del') {
    const { clip: id, cat } = b.closest('[data-clip]').dataset;
    if (!confirm(id.startsWith('t:') ? 'Diesen Text löschen?' : 'Diese Aufnahme löschen?')) return;
    if (id.startsWith('t:')) { Clips.setTexts(cat, Clips.texts(cat).filter((x) => x.id !== id).map((x) => x.text)); return renderClipsPanel(); }
    try { await Sync.pb.collection('clips').delete(id); await Clips.refresh(true); } catch { toast('Keine Verbindung zum Server'); }
    return renderClipsPanel();
  }
  if (act === 'voice-test') {
    if (settings.gameSpeech === false) return toast('„Aufgaben vorlesen“ ist ausgeschaltet');
    const want = settings.voice === 'chirp' ? 'chirp' : settings.voice === 'device' ? 'device' : 'ramona';
    Speech.failUntil = 0;
    const used = await Speech.say(voiceText.trim() || 'Hallo!');
    if (used && used !== want) toast(`${want === 'chirp' ? 'Sulafat' : 'Ramona'} ist gerade nicht erreichbar. Das war ${used === 'ramona' ? 'Ramona' : 'die Gerätestimme'}.`, 5000);
    return;
  }
  if (act === 'fam-join') { accountMode = 'join'; return show('account'); }
  if (act === 'fam-name') {
    try { await Sync.setName($('#fam-name').value.trim()); toast('Name gespeichert ✔'); } catch { toast('Keine Verbindung zum Server'); }
    return renderFamily();
  }
  if (act === 'fam-remove') {
    const id = b.closest('[data-mid]').dataset.mid; const self = id === Sync.userId;
    if (!confirm(self ? 'Aus dieser Familie austreten? Du siehst dann die Kanäle und Anfragen nicht mehr.' : 'Diesen Elternteil entfernen? Er verliert sofort den Zugriff.')) return;
    try { await Sync.removeMember(id); toast(self ? 'Ausgetreten' : 'Entfernt'); } catch (err) { toast(err?.response?.message || 'Keine Verbindung zum Server'); }
    return renderParent();
  }
  if (act === 'call-watch' || act === 'call-talk') return Call.start(b.closest('[data-dev]').dataset.dev, act === 'call-talk');
  if (act === 'call-open') { $('#call-modal').hidden = false; return; }
  if (act === 'remote-pause' || act === 'remote-play') {
    const id = b.closest('[data-dev]').dataset.dev;
    b.disabled = true;
    try {
      await Call.signal(id, 'control', { cmd: act === 'remote-play' ? 'play' : 'pause' }, 'ctl' + Date.now().toString(36));
      const d = Live.devices[id];
      if (d && d.status) d.status.playing = act === 'remote-play';   // sofort anzeigen, Gerät meldet gleich den echten Stand
      Live.renderPanel();
    } catch (err) { b.disabled = false; toast('Hat nicht geklappt: ' + err.message, 4000); }
    return;
  }
  if (act === 'vol-mute') {
    const id = b.closest('[data-dev]').dataset.dev;
    const cur = (settings.volume && settings.volume.dev && settings.volume.dev[id]) || {};
    const patch = { m: !cur.m };
    if (!cur.m) {
      // Stumm: aktuelle Lautstärke festhalten (auch wenn das Kind sie selbst mit den Tasten gestellt hat)
      const vol = ((Live.devices[id] || {}).status || {}).vol || {};
      const now = vol.native && vol.sys > 0 ? vol.sys : cur.v >= 0 ? cur.v : vol.lvl > 0 ? vol.lvl : null;
      if (now != null) patch.v = Math.min(now, Volume.max());
    }
    Volume.set(id, patch); return Live.renderPanel();
  }
  if (act === 'dev-del') {
    const id = b.closest('[data-dev]').dataset.dev;
    if (!confirm(`„${Live.nameOf(id)}“ aus der Liste entfernen?\n\nNutzungszeit und Verlauf bleiben erhalten. Meldet sich das Gerät später wieder, erscheint es neu.`)) return;
    b.disabled = true;
    try { await Live.removeDevice(id); toast('Gerät entfernt'); } catch (err) { b.disabled = false; toast('Hat nicht geklappt: ' + err.message, 4000); }
    return Live.renderPanel();
  }
  if (act === 'rename-dev') {
    const id = b.closest('[data-dev]').dataset.dev;
    const name = prompt('Name für dieses Gerät (z. B. „iPad Kinderzimmer“):', Live.nameOf(id));
    if (name && name.trim()) { try { await Live.rename(id, name.trim()); } catch { toast('Keine Verbindung zum Server'); } Live.renderPanel(); }
    return;
  }
  if (act === 'media-allow') {
    b.disabled = true;
    try {
      if (Native.available) { try { await Native.call('mediaPermission'); } catch { /* alte App */ } }
      let s;
      try { s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }); }
      catch (err) {
        if (err.name === 'NotFoundError' || err.name === 'OverconstrainedError') s = await navigator.mediaDevices.getUserMedia({ audio: true });
        else throw err;
      }
      s.getTracks().forEach((t) => t.stop());
      mediaBlocked = false;
      toast('Kamera & Mikrofon erlaubt ✔');
    } catch (err) {
      mediaBlocked = err.name === 'NotAllowedError' || err.name === 'SecurityError';
      toast(mediaBlocked ? 'Nicht erlaubt – siehe Hinweis unten' : 'Hat nicht geklappt: ' + err.message, 4000);
    }
    b.disabled = false;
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
let inviteFromLink = ''; // Code aus einem geöffneten Einladungslink
function renderAccount() {
  $('#account-back').dataset.go = prevScreen && prevScreen !== 'account' ? prevScreen : (settings.pinHash ? 'home' : 'setup');
  const body = $('#account-body');

  if (accountMode === 'join' && Sync.configured) {
    const li = Sync.loggedIn;
    body.innerHTML = `<div class="big-emoji">✉️</div><h1>Mit Einladungscode beitreten</h1>
      <p class="hint">${inviteFromLink ? 'Dein Einladungscode ist schon eingetragen.' : 'Den Code bekommst du vom anderen Elternteil (Elternbereich → Gerät & Konto → „Zugang teilen“).'}
        ${li ? `Dein Konto <b>${esc(Sync.email)}</b> wird mit dieser Familie verbunden.` : 'Du bekommst ein eigenes Konto mit eigenem Passwort.'}</p>
      <form id="acc-form" class="acc-form" autocomplete="on">
        <input class="field invite-input" id="acc-code" placeholder="Code, z. B. K7M2QX" maxlength="8" value="${esc(inviteFromLink)}" autocapitalize="characters" autocomplete="off" required>
        <input class="field" id="acc-name" placeholder="Dein Name, z. B. Mama" maxlength="40" autocomplete="given-name">
        ${li ? '' : `<input class="field" id="acc-email" type="email" placeholder="Deine E-Mail" autocomplete="email" required>
        <input class="field" id="acc-pass" type="password" placeholder="Neues Passwort (mind. 8 Zeichen)" minlength="8" autocomplete="new-password" required>`}
        <button class="btn primary big" type="submit">Beitreten</button>
      </form>
      <p class="acc-msg" id="acc-msg"></p>
      <p><button class="link" data-acc="${li ? 'back-parent' : 'login'}">Zurück</button></p>`;
    return;
  }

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
      ${reg ? Start.fieldsHtml() : ''}
      <input class="field" id="acc-pass" type="password" placeholder="Passwort (mind. 8 Zeichen)" minlength="8" autocomplete="${reg ? 'new-password' : 'current-password'}" required>
      ${reg ? Start.consentHtml() : ''}
      <button class="btn primary big" type="submit">${reg ? 'Konto erstellen' : 'Anmelden'}</button>
    </form>
    <p class="acc-msg" id="acc-msg"></p>
    <p>${reg ? 'Schon ein Konto? <button class="link" data-acc="login">Anmelden</button>'
      : 'Noch kein Konto? <button class="link" data-acc="register">Konto erstellen</button> · <button class="link" data-acc="forgot">Passwort vergessen</button>'}</p>
    <div class="join-hint"><button class="btn" data-acc="join">✉️ Ich habe einen Einladungscode</button>
      <small class="hint">Für den zweiten Elternteil: eigener Zugang zur selben Familie.</small></div>`;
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
  if (a === 'login' || a === 'register' || a === 'server' || a === 'join') { accountMode = a; return renderAccount(); }
  if (a === 'back-parent') { accountMode = 'login'; return show('parent'); }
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
  const msg = $('#acc-msg'); msg.textContent = '⏳ Einen Moment …';
  if (accountMode === 'join') {
    const wasIn = Sync.loggedIn;
    try {
      await Sync.join($('#acc-code').value, { name: $('#acc-name').value.trim(), email: $('#acc-email')?.value.trim(), password: $('#acc-pass')?.value });
      accountMode = 'login'; inviteFromLink = ''; msg.textContent = '';
      toast('Willkommen in der Familie ✔');
      return wasIn ? show('parent') : renderAccount();
    } catch (err) {
      msg.textContent = err?.response?.message || (err.status ? 'Das hat nicht geklappt.' : 'Keine Verbindung zum Server.');
    }
    return;
  }
  const email = $('#acc-email').value.trim(); const pass = $('#acc-pass').value;
  try {
    if (accountMode === 'register') await Sync.register(email, pass, Start.values()); else await Sync.login(email, pass);
    msg.textContent = '';
    toast('Angemeldet ✔ – Einstellungen werden abgeglichen');
    renderAccount();
  } catch (err) {
    const d = err?.response?.data || {};
    if (accountMode === 'register' && err.status === 400 && !d.email && !d.password) msg.textContent = err.response?.message || 'Das hat nicht geklappt.';
    else if (err.status === 429) msg.textContent = err.response?.message || 'Zu viele Versuche. Bitte später noch einmal.';
    else if (d.email) msg.textContent = 'Diese E-Mail ist ungültig oder schon vergeben.';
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

/** Einladungslink (#einladung=CODE) geöffnet: Beitreten-Formular mit ausgefülltem Code zeigen. */
async function openInviteLink() {
  const m = /^#einladung=([A-Za-z0-9]{4,8})$/.exec(location.hash); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (!Sync.configured) return toast('Keine Verbindung zum Server – bitte den Link später noch einmal öffnen.', 5000);
  if (Sync.isMember) return toast('Dieses Gerät gehört schon zu einer Familie.', 5000);
  if (Sync.loggedIn && device.role !== 'parent') return toast('Bitte den Einladungslink auf dem Handy des anderen Elternteils öffnen.', 6000);
  // Auf einem schon eingerichteten Gerät kommt niemand ohne PIN an das Konto
  if (settings.pinHash && !Sync.loggedIn && !(await askPin('Einladung annehmen', 'Bitte Eltern-PIN dieses Geräts eingeben.'))) return;
  inviteFromLink = m[1].toUpperCase(); accountMode = 'join'; show('account');
}
window.addEventListener('hashchange', () => { openInviteLink(); Start.openLink(); });

(async function boot() {
  // Sofort lokal starten, Server im Hintergrund verbinden
  if (!settings.pinHash) show('setup'); else goHome();
  try { await Sync.init(); } catch (e) { console.warn(e); }
  if (screen === 'setup' && settings.pinHash) goHome();
  else if (Sync.loggedIn && device.role === 'parent' && screen === 'home') show('parent');
  else rerender();
  refreshAll();
  openInviteLink(); Start.openLink();
})();

window.addEventListener('online', () => refreshAll());

// Lautstärke-Regler: Wert beim Ziehen anzeigen
parentBody.addEventListener('input', (e) => {
  if (e.target.id === 'voice-text') { voiceText = e.target.value; return; }
  const el = e.target;
  if (el.matches('[data-vol], [data-volmax]')) { const o = el.parentElement.querySelector('output'); if (o) o.textContent = el.value + ' %'; }
});

// Zurück aus den Android-/Browser-Einstellungen: Berechtigungen neu anzeigen
document.addEventListener('visibilitychange', () => { if (!document.hidden && screen === 'parent') { mediaBlocked = false; renderMediaState(); } });
