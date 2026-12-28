/* Kinderkino – Live-Ansicht für Eltern, Verlauf und Kamera/Sprechen.
 *
 *  - Jedes Gerät meldet regelmäßig, was gerade läuft (Collection "devices").
 *  - Jedes angesehene Video landet im Verlauf (Collection "watchlog", lokal vorgemerkt).
 *  - Eltern können die Kamera des Kindergeräts einschalten und mit dem Kind sprechen.
 *    Das läuft direkt zwischen den Geräten (WebRTC); der Server vermittelt nur den
 *    Verbindungsaufbau (Collection "signals"). Bild und Ton werden nicht gespeichert.
 *    Auf dem Kindergerät ist immer sichtbar, dass die Kamera an ist. */
'use strict';

const ONLINE_MS = 75 * 1000;

function guessDeviceName() {
  const ua = navigator.userAgent;
  if (/AFT[A-Z0-9]/.test(ua)) return 'Fire TV';
  if (/KF[A-Z]{2,}|Silk/.test(ua)) return 'Fire-Tablet';
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android-Handy' : 'Android-Tablet';
  return 'Browser';
}

/** Titel und Kanal zu einer Video-ID aus dem Zwischenspeicher. */
function videoMeta(id, srcKey) {
  const src = settings.sources.find((s) => s.key === srcKey);
  let title = '';
  for (const k in cache) {
    const it = (cache[k].items || []).find((i) => i.id === id);
    if (it && it.title) { title = it.title; break; }
  }
  if (!title) { const v = settings.sources.find((s) => s.type === 'video' && s.id === id); if (v) title = v.title || ''; }
  return { title, src: src && src.type !== 'video' ? (src.title || '') : '' };
}

const fmtDur = (sec) => sec < 60 ? '< 1 Min' : Math.round(sec / 60) + ' Min';
const dayLabel = (key) => {
  const d = new Date(key + 'T12:00:00'); const t = todayKey();
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (key === t) return 'Heute';
  if (key === todayKey(y)) return 'Gestern';
  return d.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' });
};

const Live = {
  devices: {},            // Geräte-ID → { rid, device, name, role, platform, status, updated }
  recId: store.get('kk.devRec', null),
  watch: store.get('kk.watch', []),
  current: null,          // laufender Verlaufseintrag
  historyDay: todayKey(),
  histCache: null,
  _lastStatus: '',
  _lastReport: 0,
  _reportTimer: null,

  get pb() { return window.Sync && Sync.loggedIn ? Sync.pb : null; },
  nameOf(id) {
    if (id === device.id) return (this.devices[id] && this.devices[id].name) || guessDeviceName();
    const d = this.devices[id]; return d ? (d.name || d.platform || 'Gerät') : 'anderes Gerät';
  },

  /* ---------- Status dieses Geräts ---------- */
  status() {
    const st = { screen, hidden: document.hidden, role: device.role };
    if (screen === 'player' && playingNow) {
      const m = videoMeta(playingNow.id, playingNow.src);
      st.video = { id: playingNow.id, title: m.title, src: m.src };
      st.playing = !!(window.YT && YT.PlayerState && playerState === YT.PlayerState.PLAYING);
      st.since = playingNow.since || null;
    }
    const gm = window.GameKit && GameKit.status();
    if (gm) st.game = gm;
    st.call = Call.role === 'kid' && !!Call.pc;
    if (window.Volume) st.vol = Volume.status();
    st.caps = { app: !!(window.Native && Native.available), tv: document.documentElement.classList.contains('tv') };
    return st;
  },

  reportSoon() {
    clearTimeout(this._reportTimer);
    this._reportTimer = setTimeout(() => this.report(), 700);
  },

  async report(force = false) {
    const pb = this.pb; if (!pb) return;
    const st = this.status(); const json = JSON.stringify(st);
    if (!force && json === this._lastStatus && Date.now() - this._lastReport < 30000) return;
    this._lastStatus = json; this._lastReport = Date.now();
    const col = pb.collection('devices');
    const body = { role: device.role, platform: guessDeviceName(), seen: new Date().toISOString(), status: st };
    try {
      if (this.recId) {
        try { const r = await col.update(this.recId, body); this.merge(r); return; }
        catch (e) { if (e.status !== 404) throw e; this.recId = null; }
      }
      let r;
      try { r = await col.create({ owner: Sync.ownerId, device: device.id, name: guessDeviceName(), ...body }); }
      catch (e) {
        r = await col.getFirstListItem(pb.filter('device = {:d}', { d: device.id }));
        r = await col.update(r.id, body);
      }
      this.recId = r.id; store.set('kk.devRec', r.id); this.merge(r);
    } catch (e) { console.warn('Status', e); this._lastStatus = ''; }
  },

  merge(r) {
    this.devices[r.device] = { rid: r.id, device: r.device, name: r.name, role: r.role, platform: r.platform, status: r.status || {}, updated: r.updated };
  },

  async pullDevices() {
    const pb = this.pb; if (!pb) return;
    const rows = await pb.collection('devices').getFullList({ sort: '-updated' });
    this.devices = {}; rows.forEach((r) => this.merge(r));
  },

  async rename(id, name) {
    const d = this.devices[id]; if (!d || !this.pb) return;
    const r = await this.pb.collection('devices').update(d.rid, { name: name.slice(0, 60) });
    this.merge(r);
  },

  /** Altes Gerät aus der Liste nehmen (z. B. nach Neuinstallation). Nutzungszeit und Verlauf bleiben. */
  async removeDevice(id) {
    const d = this.devices[id]; if (!d || !this.pb) return;
    if (d.rid) await this.pb.collection('devices').delete(d.rid).catch((e) => { if (e.status !== 404) throw e; });
    delete this.devices[id];
    if (settings.volume && settings.volume.dev && settings.volume.dev[id]) { delete settings.volume.dev[id]; saveSettings(); }
  },

  /* ---------- Verlauf ---------- */
  saveWatch() { this.watch = this.watch.slice(-500); store.set('kk.watch', this.watch); },

  /** Video läuft (wieder) – neuer Eintrag beim ersten Abspielen eines Videos. */
  onPlaying() {
    if (!playingNow) return;
    if (!playingNow.entry) {
      const m = videoMeta(playingNow.id, playingNow.src);
      playingNow.since = new Date().toISOString();
      playingNow.entry = { lid: uid(), rid: null, day: todayKey(), device: device.id, video: playingNow.id, title: m.title, src: m.src, started: playingNow.since, seconds: 0, dirty: true };
      this.watch.push(playingNow.entry); this.saveWatch();
    }
    this.current = playingNow.entry;
    this.reportSoon();
  },

  tickPlaying() {
    const e = this.current; if (!e) return;
    e.seconds++; e.dirty = true;
    if (e.seconds % 10 === 0) this.saveWatch();
  },

  async pushWatch() {
    const pb = this.pb; if (!pb) return;
    const col = pb.collection('watchlog');
    for (const e of this.watch.filter((x) => x.dirty && x.seconds >= 5)) {
      const body = { seconds: e.seconds, title: e.title, src: e.src };
      try {
        if (e.rid) {
          try { await col.update(e.rid, body); }
          catch (err) { if (err.status === 404) e.rid = null; else throw err; }
        }
        if (!e.rid) {
          const r = await col.create({ owner: Sync.ownerId, day: e.day, device: e.device, video: e.video, started: e.started, ...body });
          e.rid = r.id;
        }
        e.dirty = false;
      } catch (err) { console.warn('Verlauf', err); break; }
    }
    this.saveWatch();
  },

  async loadHistory(dayKey, force = false) {
    const c = this.histCache;
    if (!force && c && c.day === dayKey && Date.now() - c.at < 20000) return c.rows;
    let rows;
    if (this.pb) {
      try {
        await this.pushWatch();
        rows = (await this.pb.collection('watchlog').getFullList({ filter: this.pb.filter('day = {:d}', { d: dayKey }), sort: '-started' }))
          .map((r) => ({ video: r.video, title: r.title, src: r.src, started: r.started, seconds: r.seconds || 0, device: r.device }));
      } catch (e) { console.warn(e); }
    }
    if (!rows) rows = this.watch.filter((e) => e.day === dayKey && e.seconds >= 5).slice().reverse();
    this.histCache = { day: dayKey, at: Date.now(), rows };
    return rows;
  },

  /* ---------- Echtzeit & Takt ---------- */
  onRealtime(pb) {
    pb.collection('devices').subscribe('*', (e) => {
      if (e.action === 'delete') { delete this.devices[e.record.device]; } else this.merge(e.record);
      if (screen === 'parent') this.renderPanel();
    }).catch(() => {});
    pb.collection('signals').subscribe('*', (e) => {
      if (e.action === 'create' && e.record.to === device.id) Call.onSignal(e.record);
    }).catch(() => {});
  },

  async sync() {
    if (!this.pb) return;
    await this.report(true);
    await this.pullDevices().catch(() => {});
    await this.pushWatch();
  },

  tick() {
    if (!this.pb) return;
    this.report();
    if (this.watch.some((e) => e.dirty && e.seconds >= 5)) this.pushWatch();
  },

  /* ---------- Elternbereich ---------- */
  panelHtml() {
    return `<section class="panel live" id="live-panel"></section>
      <section class="panel" id="history-panel"><h2>🕘 Verlauf</h2><p class="hint">Lade …</p></section>`;
  },

  renderPanel() {
    if (typeof renderToday === 'function') renderToday();
    const el = $('#live-panel'); if (!el) return;
    // Nicht neu zeichnen, während jemand gerade einen Lautstärke-Regler zieht
    if (document.activeElement && document.activeElement.matches && document.activeElement.matches('#live-panel input[type=range]')) return;
    const maxVol = Volume.max();
    const maxHtml = `<div class="vol-max">
      <label for="vol-max"><b>🔈 Höchstgrenze Lautstärke</b><small>gilt für alle Kindergeräte – lauter geht nicht, auch nicht mit den Tasten (Android-App)</small></label>
      <div class="vol-row"><input type="range" id="vol-max" min="10" max="100" step="5" value="${maxVol}" data-volmax aria-label="Höchstgrenze Lautstärke"><output>${maxVol} %</output></div>
    </div>`;

    if (!this.pb) {
      el.innerHTML = `<h2>👀 Geräte gerade</h2>
        <p class="hint">Mit einem Elternkonto siehst du hier live, was auf den Kindergeräten läuft, kannst die Lautstärke ändern, die Kamera einschalten oder mit deinem Kind sprechen.</p>${maxHtml}`;
      return;
    }
    const now = Date.now();
    const usedBy = Object.fromEntries(othersToday().map((r) => [r.device, r.used_sec || 0]));
    usedBy[device.id] = day.usedSec;
    const kids = Object.values(this.devices)
      .filter((d) => d.device !== device.id && d.role !== 'parent' && now - Date.parse(d.updated) < 14 * 864e5)
      .sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated));

    const rows = kids.map((d) => {
      const st = d.status || {};
      const age = now - Date.parse(d.updated);
      const online = age < ONLINE_MS && !st.hidden;
      let what;
      if (!online) what = st.hidden && age < ONLINE_MS ? '💤 App im Hintergrund oder Bildschirm aus' : `⚪ zuletzt aktiv ${age < 864e5 ? 'um ' + fmtTime(d.updated) : 'am ' + new Date(d.updated).toLocaleDateString('de-DE')}`;
      else if (st.screen === 'player' && st.video) {
        const mins = st.since ? Math.max(0, Math.round((now - Date.parse(st.since)) / 60000)) : 0;
        what = `<span class="live-video"><img src="${thumbUrl(st.video.id, 'default')}" alt="">
          <span><b>${st.playing ? '▶️' : '⏸️'} ${esc(st.video.title || 'Video')}</b>
          <small>${st.video.src ? esc(st.video.src) + ' · ' : ''}${st.playing ? 'läuft' : 'pausiert'}${mins ? ' · seit ' + mins + ' Min' : ''}</small></span></span>
          ${online ? `<div class="row live-ctl">${st.playing
            ? '<button class="btn" data-act="remote-pause">⏸️ Pause</button>'
            : '<button class="btn primary" data-act="remote-play">▶️ Weiter</button>'}</div>` : ''}`;
      } else if (st.screen === 'game' && st.game) {
        what = `<span class="live-video"><span class="hist-emoji">${esc(st.game.emoji || '🎮')}</span>
          <span><b>${esc(st.game.title)}</b><small>${st.game.free ? (st.game.pic ? esc(st.game.doing || 'malt') + ' „' + esc(st.game.pic) + '“' : esc(st.game.choosing || 'sucht ein Bild aus')) : st.game.level ? 'spielt Level ' + st.game.level : 'wählt ein Level'}</small></span></span>`;
      } else {
        what = { games: '🎮 Spiele-Übersicht', home: '🏠 Startseite – sucht ein Video aus', tasks: '⭐ Aufgaben', album: '📒 Sticker-Album', bedtime: '😴 Schlafenszeit-Bildschirm', parent: '🔓 Elternbereich ist offen', setup: 'Einrichtung', account: 'Kontoeinstellungen' }[st.screen] || '–';
      }
      const inCall = Call.peer === d.device && Call.pc;
      const vs = (settings.volume && settings.volume.dev && settings.volume.dev[d.device]) || {};
      const vol = st.vol || {};
      // Anzeige: was das Gerät wirklich meldet (auch selbst mit den Tasten gestellt), sonst der Eltern-Wert
      const lvl = Math.min(vol.native && vol.sys != null && !vs.m ? vol.sys : vs.v >= 0 ? vs.v : vol.lvl >= 0 && !vol.muted ? vol.lvl : 100, maxVol);
      const muted = !!vs.m;
      const volNote = !st.vol ? 'wird beim nächsten Start übernommen'
        : vol.native ? `Geräte-Lautstärke${vol.sys != null ? ' · gerade ' + vol.sys + ' %' : ''}`
        : st.caps && st.caps.app ? 'nur Kinderkino-Ton – für die Geräte-Lautstärke die App aktualisieren' : 'Ton innerhalb von Kinderkino';
      const volHtml = `<div class="vol-row ${muted ? 'muted' : ''}">
          <button class="icon-btn vol-mute" data-act="vol-mute" aria-pressed="${muted}" aria-label="${muted ? 'Ton an' : 'Stumm'}">${muted ? '🔇' : lvl < 40 ? '🔈' : lvl < 75 ? '🔉' : '🔊'}</button>
          <input type="range" min="0" max="${maxVol}" step="5" value="${lvl}" data-vol aria-label="Lautstärke ${esc(d.name || 'Gerät')}" ${muted ? 'disabled' : ''}>
          <output>${muted ? 'stumm' : lvl + ' %'}</output>
        </div><small class="muted vol-note">${volNote}</small>`;
      return `<div class="live-dev ${online ? 'on' : ''}" data-dev="${esc(d.device)}">
        <div class="live-top">
          <span class="dot"></span><b>${esc(d.name || d.platform || 'Gerät')}</b>
          <button class="link" data-act="rename-dev" aria-label="Umbenennen">✏️</button>
          <small class="muted">heute ${fmtMin(usedBy[d.device] || 0)}</small>
        </div>
        <div class="live-what">${what}</div>
        ${volHtml}
        <div class="row">
          ${inCall ? '<button class="btn primary" data-act="call-open">📹 Verbindung öffnen</button>'
            : `<button class="btn" data-act="call-watch" ${online ? '' : 'disabled'}>📹 Kamera ansehen</button>
               <button class="btn" data-act="call-talk" ${online ? '' : 'disabled'}>🎙️ Sprechen</button>`}
          ${st.call && !inCall ? '<small class="muted">gerade mit einem anderen Gerät verbunden</small>' : ''}
          ${!online && !inCall ? '<button class="btn ghost" data-act="dev-del">🗑️ Gerät entfernen</button>' : ''}
        </div>
      </div>`;
    }).join('');

    el.innerHTML = `<h2>👀 Geräte gerade</h2>
      ${rows || '<p class="hint">Noch kein Kindergerät gemeldet. Melde dich auf dem Tablet deines Kindes mit demselben Elternkonto an.</p>'}
      ${maxHtml}`;
  },

  async renderHistory(force = false) {
    const el = $('#history-panel'); if (!el) return;
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return todayKey(d); });
    const chips = days.map((k) => `<button class="chip small ${k === this.historyDay ? 'active' : ''}" data-hday="${k}">${dayLabel(k)}</button>`).join('');
    const draw = (rows) => {
      if (!$('#history-panel')) return;
      const multi = new Set(rows.map((r) => r.device)).size > 1;
      const sum = rows.reduce((a, r) => a + r.seconds, 0);
      const list = rows.length ? rows.map((r) => `<div class="hist">
          <span class="hist-time">${fmtTime(r.started)}</span>
          ${String(r.video).startsWith('game:') ? `<span class="hist-emoji">${esc((GameKit.get(r.video.slice(5)) || {}).emoji || '🎮')}</span>` : `<img src="${thumbUrl(r.video, 'default')}" alt="" loading="lazy">`}
          <span class="hist-info"><b>${esc(r.title || r.video)}</b><small>${r.src ? esc(r.src) + ' · ' : ''}${fmtDur(r.seconds)}${multi ? ' · ' + esc(this.nameOf(r.device)) : ''}</small></span>
        </div>`).join('') : '<p class="hint">An diesem Tag wurde nichts angesehen.</p>';
      $('#history-panel').innerHTML = `<h2>🕘 Verlauf</h2>
        <div class="chips hist-days">${chips}</div>
        ${rows.length ? `<p class="hint">${rows.length} ${rows.length === 1 ? 'Video' : 'Videos'} · zusammen ${fmtDur(sum)}</p>` : ''}
        <div class="hist-list">${list}</div>`;
    };
    if (this.histCache && this.histCache.day === this.historyDay) draw(this.histCache.rows);
    draw(await this.loadHistory(this.historyDay, force));
  },
};
window.Live = Live;

/* ================================================================
 * Kamera & Sprechen (WebRTC)
 * ================================================================ */
function waitIce(pc, ms = 3000) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((res) => {
    const done = () => { clearTimeout(t); pc.removeEventListener('icegatheringstatechange', chk); res(); };
    const chk = () => { if (pc.iceGatheringState === 'complete') done(); };
    const t = setTimeout(done, ms);
    pc.addEventListener('icegatheringstatechange', chk);
  });
}

const Call = {
  pc: null, dc: null, id: null, peer: null, role: null,
  local: { audio: null, video: null },
  remote: null,
  state: { talk: false, show: false },
  caps: null,
  _timers: [],
  _lastMsg: 0,

  async iceServers() {
    try { const r = await Sync.pb.send('/api/kk/ice', { method: 'GET' }); if (r && r.iceServers) return r.iceServers; } catch { /* Standard */ }
    return [{ urls: 'stun:stun.l.google.com:19302' }];
  },

  signal(to, kind, data, callId = this.id) {
    return Sync.pb.collection('signals').create({ owner: Sync.ownerId, to, from: device.id, call: callId, kind, data: data || {} });
  },

  newPc(ice) {
    const pc = new RTCPeerConnection({ iceServers: ice });
    this.remote = new MediaStream();
    pc.ontrack = (e) => {
      this.remote.addTrack(e.track);
      if (this.role === 'parent') {
        const v = $('#call-remote'); v.removeAttribute('src'); v.srcObject = this.remote;
        v.play().then(() => { $('#call-play').hidden = true; }).catch(() => { $('#call-play').hidden = false; });
      }
      else { const a = $('#kid-call-audio'); a.removeAttribute('src'); a.srcObject = this.remote; $('#kid-call-video').srcObject = this.remote; }
    };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (this.role === 'parent') this.parentStatus();
      if (s === 'failed') this.end(this.role === 'parent' ? 'Keine direkte Verbindung möglich. Seid ihr im selben WLAN? Unterwegs braucht es einen TURN-Server (siehe Anleitung).' : '');
      if (s === 'closed') this.end('');
    };
    return pc;
  },

  /* ---------- Eltern-Seite ---------- */
  async start(peerId, talk = false) {
    if (!Sync.loggedIn) return toast('Dafür braucht es ein Elternkonto.');
    if (!window.RTCPeerConnection) return toast('Dieser Browser unterstützt keine Videoverbindung.');
    if (this.pc) this.end('');
    unlockMedia($('#call-remote')); // noch im Fingertipp: Wiedergabe mit Ton freischalten (Safari/Chrome)
    this.role = 'parent'; this.id = uid(); this.peer = peerId; this.caps = null; this.answered = false;
    this.state = { talk: false, show: false };
    $('#call-title').textContent = Live.nameOf(peerId);
    $('#call-modal').hidden = false; $('#call-ph').hidden = false; $('#call-ph').textContent = '⏳ Verbinde …';
    this.parentButtons();
    if (talk) this.toggleTalk().catch((e) => micError(e)); // Mikrofon gleich anfragen (Fingertipp ist noch „frisch“)

    try {
      const pc = this.pc = this.newPc(await this.iceServers());
      this.dc = pc.createDataChannel('kk');
      this.dc.onopen = () => {
        this.sendState();
        this._timers.push(setInterval(() => { try { this.dc.send(JSON.stringify({ type: 'ping' })); } catch { /* zu */ } }, 5000));
      };
      this.tA = pc.addTransceiver('audio', { direction: 'sendrecv' });
      this.tV = pc.addTransceiver('video', { direction: 'sendrecv' });
      if (this.local.audio) await this.tA.sender.replaceTrack(this.local.audio);
      await pc.setLocalDescription(await pc.createOffer());
      await waitIce(pc);
      if (this.pc !== pc) return;
      await this.signal(peerId, 'offer', { sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
      this._timers.push(setTimeout(() => {
        if (this.pc === pc && !this.answered) this.end('Das Gerät antwortet nicht. Ist Kinderkino dort geöffnet und der Bildschirm an?');
      }, 20000));
    } catch (e) { console.warn(e); this.end('Verbindung fehlgeschlagen: ' + e.message); }
  },

  parentStatus() {
    const s = this.pc ? this.pc.connectionState : 'closed';
    const label = { new: 'verbinde …', connecting: 'verbinde …', connected: '● verbunden', disconnected: 'Verbindung wackelt …', failed: 'getrennt', closed: 'beendet' }[s] || s;
    $('#call-status').textContent = label;
    $('#call-status').classList.toggle('ok', s === 'connected');
    if (s === 'connected') {
      const cam = this.caps ? this.caps.cam : true;
      $('#call-ph').hidden = cam;
      const c = this.caps || {};
      $('#call-note').textContent = c.mic === false
        ? (c.app ? '🔇 Mikrofon am Kindergerät nicht freigegeben – dort im Elternbereich „Kamera & Mikrofon erlauben“ tippen. Sprechen geht trotzdem.'
          : '🔇 Das Kindergerät gibt sein Mikrofon nicht frei (Browser-Rückfrage abgelehnt oder nicht beantwortet). Sprechen geht trotzdem.')
        : '';
      if (!cam) $('#call-ph').textContent = this.caps && this.caps.camDenied
        ? '📷 Kamera auf dem Kindergerät nicht freigegeben – dort im Elternbereich „Kamera & Mikrofon erlauben“ tippen.'
        : '📷 Dieses Gerät hat keine Kamera' + (this.caps && this.caps.mic ? ' – du hörst aber, was dort passiert.' : '. Du kannst trotzdem sprechen.');
    }
  },

  parentButtons() {
    const s = this.state;
    $('#call-talk').classList.toggle('active', s.talk);
    $('#call-talk').textContent = s.talk ? '🎙️ Mikro aus' : '🎙️ Sprechen';
    $('#call-cam').classList.toggle('active', s.show);
    $('#call-cam').textContent = s.show ? '📷 Mich ausblenden' : '📷 Mich zeigen';
    const v = $('#call-remote');
    $('#call-listen').textContent = v.muted ? '🔇 Ton aus' : '🔊 Ton an';
    $('#call-self').hidden = !s.show;
  },

  sendState() {
    if (this.dc && this.dc.readyState === 'open') this.dc.send(JSON.stringify({ type: 'state', talk: this.state.talk, show: this.state.show }));
    this.parentButtons();
  },

  async toggleTalk() {
    if (!this.local.audio) {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      this.local.audio = s.getAudioTracks()[0];
      if (this.tA) await this.tA.sender.replaceTrack(this.local.audio);
      this.state.talk = true;
    } else {
      this.state.talk = !this.state.talk;
    }
    this.local.audio.enabled = this.state.talk;
    this.sendState();
  },

  async toggleCam() {
    if (!this.local.video) {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } });
      this.local.video = s.getVideoTracks()[0];
      if (this.tV) await this.tV.sender.replaceTrack(this.local.video);
      $('#call-self').srcObject = new MediaStream([this.local.video]);
      this.state.show = true;
    } else {
      this.state.show = !this.state.show;
    }
    this.local.video.enabled = this.state.show;
    this.sendState();
  },

  onAnswer(r) {
    if (this.role !== 'parent' || r.call !== this.id || !this.pc) return;
    this.answered = true;
    this.caps = r.data.caps || null;
    this.pc.setRemoteDescription(r.data.sdp).catch((e) => this.end('Verbindung fehlgeschlagen: ' + e.message));
    this.parentStatus();
  },

  /* ---------- Kinder-Seite ---------- */
  async onSignal(r) {
    try { Sync.pb.collection('signals').delete(r.id).catch(() => {}); } catch { /* egal */ }
    if (Date.now() - Date.parse(r.created) > 60000) return; // veraltet
    if (r.kind === 'answer') return this.onAnswer(r);
    if (r.kind === 'busy') { if (r.call === this.id) this.end('Dieses Gerät ist gerade mit einem anderen Eltern-Gerät verbunden.'); return; }
    if (r.kind === 'hangup') { if (r.call === this.id) this.end(this.role === 'parent' ? 'Verbindung beendet.' : ''); return; }
    if (r.kind === 'offer') return this.onOffer(r);
    if (r.kind === 'control') {
      const cmd = r.data && r.data.cmd;
      if (['play', 'pause'].includes(cmd) && window.kkMedia) {
        const before = window.YT && player && player.getPlayerState ? player.getPlayerState() : -1;
        kkMedia(cmd);
        if (cmd === 'play' && before !== YT.PlayerState.PLAYING && remainingSec() <= 0 && !SoftEnd.active('video')) toast('Die Video-Zeit ist für heute vorbei.');
        if (cmd === 'pause' && before === YT.PlayerState.PLAYING) toast('⏸️ Pause', 2500);
      }
      setTimeout(() => Live.report(true), 400);
    }
  },

  /** Kamera/Mikro holen, ohne das Kind mit einer Rückfrage zu überraschen. */
  async kidMedia() {
    const res = { audio: null, video: null, camDenied: false };
    // Im Browser nur auslassen, wenn ausdrücklich verboten. Sonst fragt der Browser ggf. nach
    // (iPad/Safari merkt sich die Erlaubnis oft nicht – siehe Anleitung).
    const allowed = async (name) => {
      if (window.Native && Native.available) return true; // App gibt nur bereits erteilte Rechte frei
      try { const p = await navigator.permissions.query({ name }); return p.state !== 'denied'; } catch { return true; }
    };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return res;
    const wantCam = await allowed('camera'); const wantMic = await allowed('microphone');
    res.camDenied = !wantCam;
    const tryGet = async (c) => { try { return await navigator.mediaDevices.getUserMedia(c); } catch { return null; } };
    const video = { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 15 } };
    const audio = { echoCancellation: true, noiseSuppression: true };
    let s = wantCam && wantMic ? await tryGet({ video, audio }) : null;
    if (!s && wantMic) s = await tryGet({ audio });
    if (s) { res.audio = s.getAudioTracks()[0] || null; res.video = s.getVideoTracks()[0] || null; }
    if (!res.video && wantCam) { const v = await tryGet({ video }); if (v) res.video = v.getVideoTracks()[0]; }
    if (wantCam && !res.video) res.camDenied = false; // keine Kamera vorhanden
    res.micDenied = !wantMic || !res.audio;
    return res;
  },

  async onOffer(r) {
    if (device.role !== 'kid') return;
    if (this.pc) { this.signal(r.from, 'busy', {}, r.call).catch(() => {}); return; }
    this.role = 'kid'; this.id = r.call; this.peer = r.from; this.state = { talk: false, show: false };
    try {
      const pc = this.pc = this.newPc(await this.iceServers());
      pc.ondatachannel = (e) => {
        this.dc = e.channel;
        this.dc.onmessage = (m) => this.onKidMessage(m);
      };
      await pc.setRemoteDescription(r.data.sdp);
      const media = await this.kidMedia();
      if (this.pc !== pc) { [media.audio, media.video].forEach((t) => t && t.stop()); return; }
      this.local = { audio: media.audio, video: media.video };
      for (const t of pc.getTransceivers()) {
        const track = t.receiver.track.kind === 'audio' ? media.audio : media.video;
        if (track) { await t.sender.replaceTrack(track); t.direction = 'sendrecv'; } else t.direction = 'recvonly';
      }
      await pc.setLocalDescription(await pc.createAnswer());
      await waitIce(pc);
      if (this.pc !== pc) return;
      await this.signal(r.from, 'answer', {
        sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp },
        caps: { cam: !!media.video, mic: !!media.audio, camDenied: media.camDenied, app: !!(window.Native && Native.available) },
      });
      this._lastMsg = Date.now();
      // Ohne Lebenszeichen der Eltern: Kamera nach 25 Sekunden wieder aus
      this._timers.push(setInterval(() => { if (Date.now() - this._lastMsg > 25000) this.end(''); }, 5000));
      this.kidIndicator();
      nativeKeepAwake(true);
      Live.report(true);
    } catch (e) { console.warn('Anruf', e); this.end(''); }
  },

  onKidMessage(m) {
    this._lastMsg = Date.now();
    let msg; try { msg = JSON.parse(m.data); } catch { return; }
    if (msg.type === 'state') {
      this.state = { talk: !!msg.talk, show: !!msg.show };
      this.kidOverlay();
    }
  },

  kidIndicator() {
    const el = $('#kid-call-badge');
    if (this.role !== 'kid' || !this.pc) { el.hidden = true; return; }
    const who = 'Mama oder Papa';
    el.textContent = this.local.video ? `📹 ${who} schauen zu` : this.local.audio ? `🎙️ ${who} hören zu` : `🔗 ${who} sind verbunden`;
    el.hidden = false;
  },

  kidOverlay() {
    const on = this.role === 'kid' && this.pc && (this.state.talk || this.state.show);
    const ov = $('#kid-call');
    if (on && ov.hidden) {
      // Video anhalten, solange Mama oder Papa sprechen
      if (screen === 'player' && window.YT && playerState === YT.PlayerState.PLAYING) { try { player.pauseVideo(); } catch { /* egal */ } }
    }
    ov.hidden = !on;
    if (!on) return;
    $('#kid-call-video').hidden = !this.state.show;
    $('#kid-call-avatar').hidden = this.state.show;
    const a = $('#kid-call-audio');
    a.play().then(() => { $('#kid-call-tap').hidden = true; }).catch(() => { $('#kid-call-tap').hidden = false; });
    $('#kid-call-video').play().catch(() => {});
  },

  /* ---------- Ende ---------- */
  end(msg) {
    const wasParent = this.role === 'parent';
    if (this.pc && this.peer && Sync.loggedIn) {
      try { this.dc && this.dc.readyState === 'open' && this.dc.send(JSON.stringify({ type: 'bye' })); } catch { /* egal */ }
      this.signal(this.peer, 'hangup', {}).catch(() => {});
    }
    this._timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); this._timers = [];
    const pc = this.pc; this.pc = null; this.dc = null;
    if (pc) { pc.onconnectionstatechange = null; try { pc.close(); } catch { /* egal */ } }
    [this.local.audio, this.local.video].forEach((t) => t && t.stop());
    this.local = { audio: null, video: null };
    this.state = { talk: false, show: false };
    this.tA = this.tV = null;
    if (wasParent) {
      $('#call-remote').srcObject = null; $('#call-self').srcObject = null; $('#call-play').hidden = true; $('#call-note').textContent = '';
      if (msg) { $('#call-status').textContent = ''; $('#call-ph').hidden = false; $('#call-ph').textContent = msg; }
      else $('#call-modal').hidden = true;
      if (screen === 'parent') Live.renderPanel();
    } else {
      $('#kid-call').hidden = true; $('#kid-call-badge').hidden = true;
      $('#kid-call-audio').srcObject = null; $('#kid-call-video').srcObject = null;
      nativeKeepAwake(screen === 'player' && window.YT && playerState === YT.PlayerState.PLAYING);
      Live.report(true);
    }
    this.peer = null; this.role = null;
  },
};
window.Call = Call;

/* ---------- Wiedergabe mit Ton freischalten ----------
 * Browser spielen Ton nur ab, wenn die Wiedergabe durch einen Fingertipp gestartet wurde.
 * Darum wird das jeweilige Element beim ersten Tippen einmal kurz (stumm) gestartet. */
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
function unlockMedia(el) {
  if (!el || el._unlocked || el.srcObject) return;
  try {
    el.src = SILENT_WAV;
    const p = el.play();
    if (p && p.then) p.then(() => { el._unlocked = true; el.pause(); }).catch(() => {});
  } catch { /* egal */ }
}
function micError(e) {
  toast(e && e.name === 'NotAllowedError' ? '🎙️ Mikrofon nicht erlaubt – bitte in den Browser-Einstellungen für diese Seite erlauben.' : '🎙️ Kein Zugriff aufs Mikrofon', 5000);
}
['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, () => unlockMedia($('#kid-call-audio')), { capture: true }));

/* ---------- Bedienung ---------- */
$('#call-end').addEventListener('click', () => { Call.end(''); $('#call-modal').hidden = true; });
$('#call-talk').addEventListener('click', () => Call.pc && Call.toggleTalk().catch((e) => micError(e)));
$('#call-play').addEventListener('click', () => { const v = $('#call-remote'); v.muted = false; v.play().then(() => { $('#call-play').hidden = true; }).catch(() => {}); Call.parentButtons(); });
$('#call-cam').addEventListener('click', () => Call.pc && Call.toggleCam().catch(() => toast('Kein Zugriff auf die Kamera')));
$('#call-listen').addEventListener('click', () => { const v = $('#call-remote'); v.muted = !v.muted; v.play().catch(() => {}); Call.parentButtons(); });
$('#kid-call-tap').addEventListener('click', () => Call.kidOverlay());

document.addEventListener('visibilitychange', () => {
  if (Sync.loggedIn) Live.report(true);
  if (document.hidden) Live.pushWatch();
});
setInterval(() => { if (screen === 'parent') Live.renderPanel(); }, 15000);
