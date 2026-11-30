/* Kinderkino – YouTube mit Zeitlimit, Kanal-Freigabe und Aufgaben.
 * Alles läuft im Browser, Daten liegen nur lokal auf dem Gerät (localStorage). */
'use strict';

/* ================================================================
 * Hilfsfunktionen
 * ================================================================ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const thumbUrl = (id, q = 'mqdefault') => `https://i.ytimg.com/vi/${id}/${q}.jpg`;

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* voll/blockiert */ } },
};

function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function sha256(text) {
  const data = new TextEncoder().encode('kinderkino:' + text);
  if (crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback ohne sicheren Kontext (z. B. http im Heimnetz) – einfacher Hash
  let h = 5381; for (const b of data) h = ((h << 5) + h + b) | 0; return 'weak-' + h;
}

let toastTimer;
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), ms);
}

function celebrate(emoji, text) {
  const c = $('#celebrate');
  c.innerHTML = `<div><div class="big-emoji">${emoji}</div><div>${esc(text)}</div></div>`;
  c.hidden = false;
  setTimeout(() => (c.hidden = true), 2200);
}

/* ================================================================
 * Einstellungen & Tageszustand
 * ================================================================ */
const DEFAULT_TASKS = [
  { id: 't1', emoji: '🪥', title: 'Zähne putzen', minutes: 5, perDay: 1 },
  { id: 't2', emoji: '🧸', title: 'Zimmer aufräumen', minutes: 10, perDay: 1 },
  { id: 't3', emoji: '📚', title: 'Buch anschauen', minutes: 5, perDay: 2 },
  { id: 't4', emoji: '🌳', title: 'Draußen spielen', minutes: 10, perDay: 1 },
  { id: 't5', emoji: '🍽️', title: 'Tisch decken', minutes: 5, perDay: 1 },
  { id: 't6', emoji: '👕', title: 'Alleine anziehen', minutes: 5, perDay: 1 },
];

const DEFAULTS = {
  pinHash: null,
  childName: '',
  minutesWeekday: 30,
  minutesWeekend: 45,
  maxBonusPerDay: 30,
  useWindow: false,
  allowFrom: '07:00',
  allowTo: '19:00',
  autoplayNext: false,
  hideShorts: true,
  showTitles: true,
  apiKey: '',
  sources: [],          // {key, type:'channel'|'playlist'|'video', id, title, thumb, enabled}
  hiddenVideos: {},     // videoId -> true
  tasks: DEFAULT_TASKS,
};

let settings = Object.assign({}, DEFAULTS, store.get('kk.settings', {}));
const saveSettings = () => store.set('kk.settings', settings);

let cache = store.get('kk.cache', {}); // sourceKey -> {at, items:[{id,title}]}
const saveCache = () => store.set('kk.cache', cache);

let day = loadDay();
function loadDay() {
  let d = store.get('kk.day', null);
  if (!d || d.date !== todayKey()) {
    d = { date: todayKey(), usedSec: 0, bonusMin: 0, extraMin: 0, tasksDone: {}, log: [] };
    store.set('kk.day', d);
  }
  return d;
}
const saveDay = () => store.set('kk.day', day);

function baseMinutes() {
  const wd = new Date().getDay();
  return (wd === 0 || wd === 6) ? settings.minutesWeekend : settings.minutesWeekday;
}
const totalMinutes = () => baseMinutes() + day.bonusMin + day.extraMin;
const remainingSec = () => Math.max(0, totalMinutes() * 60 - day.usedSec);

function toMin(hhmm) { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return h * 60 + (m || 0); }
function inAllowedWindow() {
  if (!settings.useWindow) return true;
  const now = new Date(); const n = now.getHours() * 60 + now.getMinutes();
  const a = toMin(settings.allowFrom), b = toMin(settings.allowTo);
  return a <= b ? (n >= a && n < b) : (n >= a || n < b);
}

/* ================================================================
 * Navigation
 * ================================================================ */
let screen = null;
function show(name) {
  if (screen === 'player' && name !== 'player') stopPlayer();
  screen = name;
  $$('.screen').forEach((s) => (s.hidden = s.id !== 'screen-' + name));
  if (name === 'home') renderHome();
  if (name === 'tasks') renderTasks();
  if (name === 'parent') renderParent();
  if (name === 'bedtime') renderBedtime();
  updateTimers();
  window.scrollTo(0, 0);
}

/** Startet die Kinder-Ansicht – prüft Zeitfenster und Restzeit. */
function goKidHome() {
  if (!inAllowedWindow()) return show('bedtime');
  show('home');
}

/* ================================================================
 * Zeitanzeige
 * ================================================================ */
function timerHtml() {
  const rem = remainingSec(); const total = Math.max(1, totalMinutes() * 60);
  const pct = Math.min(100, (rem / total) * 100);
  const min = Math.ceil(rem / 60);
  const text = rem <= 0 ? 'Zeit ist um' : `noch ${min} Min`;
  return { html: `<span class="t-icon">⏳</span><div class="t-bar"><div class="t-fill" style="width:${pct}%"></div></div><span class="t-text">${text}</span>`, rem };
}
function updateTimers() {
  const { html, rem } = timerHtml();
  for (const el of $$('.timer')) {
    el.innerHTML = html;
    el.classList.toggle('is-low', rem > 0 && rem <= 120);
    el.classList.toggle('is-empty', rem <= 0);
  }
}

/* ================================================================
 * PIN-Abfrage
 * ================================================================ */
let pinState = null;
let pinFails = store.get('kk.pinFails', { n: 0, until: 0 });

function askPin(title = 'Eltern-PIN', sub = '', mode = 'check') {
  return new Promise((resolve) => {
    pinState = { buf: '', resolve, mode, first: null };
    $('#pin-title').textContent = title;
    $('#pin-sub').textContent = sub;
    $('#pin-msg').textContent = '';
    renderPinDots();
    $('#pin-modal').hidden = false;
  });
}
function renderPinDots() { $$('#pin-dots i').forEach((d, i) => d.classList.toggle('on', i < (pinState?.buf.length || 0))); }
function closePin(result) { $('#pin-modal').hidden = true; const r = pinState?.resolve; pinState = null; r && r(result); }
function pinError(msg) {
  $('#pin-msg').textContent = msg; pinState.buf = ''; renderPinDots();
  const card = $('.pin-card'); card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
}

$('#pin-pad').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b || !pinState) return;
  const k = b.dataset.k;
  if (k === 'cancel') return closePin(false);
  if (k === 'del') { pinState.buf = pinState.buf.slice(0, -1); return renderPinDots(); }
  if (pinState.buf.length >= 4) return;
  if (pinState.mode === 'check' && Date.now() < pinFails.until) {
    $('#pin-msg').textContent = `Zu viele Versuche – bitte ${Math.ceil((pinFails.until - Date.now()) / 1000)} s warten.`;
    return;
  }
  pinState.buf += b.textContent.trim(); renderPinDots();
  if (pinState.buf.length < 4) return;

  const entered = pinState.buf;
  if (pinState.mode === 'set') {
    if (!pinState.first) {
      pinState.first = entered; pinState.buf = '';
      $('#pin-sub').textContent = 'Bitte PIN noch einmal eingeben.'; $('#pin-msg').textContent = '';
      return setTimeout(renderPinDots, 150);
    }
    if (entered !== pinState.first) { pinState.first = null; $('#pin-sub').textContent = 'Neue PIN eingeben.'; return pinError('Die PINs stimmen nicht überein.'); }
    settings.pinHash = await sha256(entered); saveSettings();
    return setTimeout(() => closePin(true), 150);
  }
  // Prüfen
  if (await sha256(entered) === settings.pinHash) {
    pinFails = { n: 0, until: 0 }; store.set('kk.pinFails', pinFails);
    return setTimeout(() => closePin(true), 150);
  }
  pinFails.n++;
  if (pinFails.n >= 5) { pinFails.until = Date.now() + 60_000; pinFails.n = 0; }
  store.set('kk.pinFails', pinFails);
  pinError('Falsche PIN');
});

/* ================================================================
 * YouTube-Links verstehen
 * ================================================================ */
function parseYT(input) {
  const s = String(input || '').trim(); if (!s) return null;
  if (/^@[\w.\-·]+$/.test(s)) return { type: 'handle', handle: s };
  if (/^UC[\w-]{22}$/.test(s)) return { type: 'channel', id: s };
  if (/^(PL|OL|UU|FL)[\w-]{10,}$/.test(s)) return { type: 'playlist', id: s };
  if (/^[\w-]{11}$/.test(s)) return { type: 'video', id: s };
  let u; try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  if (host === 'youtu.be') { const id = u.pathname.slice(1, 12); return /^[\w-]{11}$/.test(id) ? { type: 'video', id } : null; }
  if (!/(^|\.)(youtube\.com|youtube-nocookie\.com|youtubekids\.com)$/.test(host)) return null;
  const v = u.searchParams.get('v'); const list = u.searchParams.get('list'); let m;
  if (u.pathname === '/playlist' && list) return { type: 'playlist', id: list };
  if (v && /^[\w-]{11}$/.test(v)) return { type: 'video', id: v };
  if ((m = u.pathname.match(/^\/(?:shorts|embed|live|v|watch)\/([\w-]{11})/))) return { type: 'video', id: m[1] };
  if ((m = u.pathname.match(/^\/channel\/(UC[\w-]{22})/))) return { type: 'channel', id: m[1] };
  if ((m = u.pathname.match(/^\/(@[^/?#]+)/))) return { type: 'handle', handle: decodeURIComponent(m[1]) };
  if (list) return { type: 'playlist', id: list };
  if ((m = u.pathname.match(/^\/(?:c|user)\/([^/?#]+)/))) return { type: 'legacy', name: decodeURIComponent(m[1]) };
  return null;
}

/* ================================================================
 * YouTube Data API (optional, mit eigenem Schlüssel)
 * ================================================================ */
async function api(path, params) {
  const u = new URL('https://www.googleapis.com/youtube/v3/' + path);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set('key', settings.apiKey.trim());
  const r = await fetch(u);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || 'YouTube-API-Fehler ' + r.status);
  return j;
}

const isJunkTitle = (t) => /^(private|deleted) video$/i.test(t || '');
const isShortTitle = (t) => /#shorts?\b/i.test(t || '');

async function apiPlaylistItems(listId, max = 100) {
  const items = []; let pageToken = '';
  do {
    const j = await api('playlistItems', { part: 'snippet', playlistId: listId, maxResults: 50, ...(pageToken ? { pageToken } : {}) });
    for (const it of j.items || []) {
      const id = it.snippet?.resourceId?.videoId; const title = it.snippet?.title || '';
      if (id && !isJunkTitle(title)) items.push({ id, title });
    }
    pageToken = j.nextPageToken || '';
  } while (pageToken && items.length < max);
  return items;
}

async function apiChannelInfo(params) {
  const j = await api('channels', { part: 'snippet', ...params });
  const c = j.items?.[0]; if (!c) throw new Error('Kanal nicht gefunden');
  return { id: c.id, title: c.snippet.title, thumb: c.snippet.thumbnails?.default?.url || '' };
}

/* ================================================================
 * Ohne API-Schlüssel: Playlist-Inhalt über einen unsichtbaren Player lesen
 * ================================================================ */
let ytReady;
function ensureYT() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (!ytReady) {
    ytReady = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev && prev(); resolve(); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { ytReady = null; reject(new Error('YouTube ist nicht erreichbar (offline?)')); };
      document.head.appendChild(s);
    });
  }
  return ytReady;
}

async function extractPlaylistIds(listId) {
  await ensureYT();
  return new Promise((resolve, reject) => {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:-10000px;top:0;width:320px;height:180px;opacity:0;pointer-events:none';
    const inner = document.createElement('div'); box.appendChild(inner); document.body.appendChild(box);
    let done = false, iv, p;
    const finish = (ids, err) => {
      if (done) return; done = true; clearInterval(iv); clearTimeout(to);
      try { p && p.destroy(); } catch { /* egal */ }
      box.remove();
      ids && ids.length ? resolve(ids) : reject(err || new Error('Playlist leer oder nicht gefunden'));
    };
    const to = setTimeout(() => finish(null, new Error('Zeitüberschreitung beim Laden der Playlist')), 15000);
    p = new YT.Player(inner, {
      host: 'https://www.youtube-nocookie.com', width: 320, height: 180,
      playerVars: { listType: 'playlist', list: listId, autoplay: 0, mute: 1, playsinline: 1 },
      events: {
        onReady: () => { iv = setInterval(() => { const ids = p.getPlaylist && p.getPlaylist(); if (ids && ids.length) finish(ids.slice()); }, 300); },
        onError: (e) => finish(null, new Error('YouTube-Fehler ' + e.data)),
      },
    });
  });
}

async function oembed(videoId) {
  const r = await fetch('https://noembed.com/embed?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + videoId));
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return { title: j.title || '', author: j.author_name || '' };
}

/** Titel für Videos ohne Titel im Hintergrund nachladen (max. 40 pro Quelle). */
async function fillTitles(key) {
  const entry = cache[key]; if (!entry) return;
  const todo = entry.items.filter((i) => !i.title).slice(0, 40);
  let changed = false;
  const worker = async () => {
    while (todo.length) {
      const it = todo.shift();
      try { it.title = (await oembed(it.id)).title; changed = true; } catch { it.title = ''; }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  if (changed) { saveCache(); if (screen === 'home') renderHome(); }
}

/* ================================================================
 * Quellen (Kanäle, Playlists, Videos)
 * ================================================================ */
const sourceKey = (type, id) => `${type}:${id}`;
const longformList = (ucId) => 'UULF' + ucId.slice(2); // Uploads ohne Shorts
const uploadsList = (ucId) => 'UU' + ucId.slice(2);

async function resolveSource(text) {
  const p = parseYT(text);
  if (!p) throw new Error('Das sieht nicht wie ein YouTube-Link aus.');
  const hasKey = !!settings.apiKey.trim();

  if (p.type === 'video') {
    let title = '';
    if (hasKey) { try { title = (await api('videos', { part: 'snippet', id: p.id })).items?.[0]?.snippet?.title || ''; } catch { /* egal */ } }
    if (!title) { try { title = (await oembed(p.id)).title; } catch { /* egal */ } }
    return { type: 'video', id: p.id, title, thumb: thumbUrl(p.id, 'default') };
  }

  if (p.type === 'handle' || p.type === 'legacy') {
    if (!hasKey) throw new Error('Für @Namen-Links wird ein API-Schlüssel gebraucht. Alternativ die Kanal-ID (beginnt mit „UC“) einfügen – siehe Hilfe unten.');
    let info;
    if (p.type === 'handle') info = await apiChannelInfo({ forHandle: p.handle });
    else {
      try { info = await apiChannelInfo({ forUsername: p.name }); }
      catch {
        const j = await api('search', { part: 'snippet', type: 'channel', q: p.name, maxResults: 1 });
        const id = j.items?.[0]?.snippet?.channelId; if (!id) throw new Error('Kanal nicht gefunden');
        info = await apiChannelInfo({ id });
      }
    }
    return { type: 'channel', ...info };
  }

  if (p.type === 'channel') {
    if (hasKey) return { type: 'channel', ...(await apiChannelInfo({ id: p.id })) };
    return { type: 'channel', id: p.id, title: '', thumb: '' };
  }

  if (p.type === 'playlist') {
    let title = '';
    if (hasKey) { try { title = (await api('playlists', { part: 'snippet', id: p.id })).items?.[0]?.snippet?.title || ''; } catch { /* egal */ } }
    return { type: 'playlist', id: p.id, title, thumb: '' };
  }
  throw new Error('Link nicht erkannt.');
}

async function fetchItems(src) {
  if (src.type === 'video') return [{ id: src.id, title: src.title }];
  const hasKey = !!settings.apiKey.trim();
  const lists = src.type === 'channel'
    ? (settings.hideShorts ? [longformList(src.id), uploadsList(src.id)] : [uploadsList(src.id)])
    : [src.id];
  let lastErr;
  for (const list of lists) {
    try {
      let items = hasKey ? await apiPlaylistItems(list) : (await extractPlaylistIds(list)).map((id) => ({ id, title: '' }));
      if (settings.hideShorts) items = items.filter((i) => !isShortTitle(i.title));
      if (items.length) return items;
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('Keine Videos gefunden');
}

async function refreshSource(src, { force = false } = {}) {
  if (src.type === 'video') return;
  const c = cache[src.key];
  if (!force && c && Date.now() - c.at < 6 * 3600_000) return;
  const items = await fetchItems(src);
  // Bereits geladene Titel behalten
  const old = new Map((c?.items || []).map((i) => [i.id, i.title]));
  for (const it of items) if (!it.title && old.get(it.id)) it.title = old.get(it.id);
  cache[src.key] = { at: Date.now(), items };
  // Ohne Schlüssel: Kanalname + Bild vom ersten Video übernehmen
  if (!src.thumb && items[0]) { src.thumb = thumbUrl(items[0].id, 'default'); saveSettings(); }
  if (!src.title && items[0]) {
    try { const o = await oembed(items[0].id); src.title = src.type === 'channel' ? o.author : (src.title || o.author + ' – Playlist'); saveSettings(); } catch { /* egal */ }
  }
  saveCache();
  if (items.some((i) => !i.title)) fillTitles(src.key);
}

let refreshing = false;
async function refreshAll(force = false) {
  if (refreshing || !navigator.onLine) return; refreshing = true;
  try {
    for (const s of settings.sources.filter((x) => x.enabled !== false)) {
      try { await refreshSource(s, { force }); } catch (e) { console.warn('Aktualisierung fehlgeschlagen', s, e); }
    }
  } finally { refreshing = false; }
  if (screen === 'home') renderHome();
}

/** Liste der sichtbaren Videos – optional nur einer Quelle. */
function videosFor(filterKey) {
  const enabled = settings.sources.filter((s) => s.enabled !== false);
  const hidden = settings.hiddenVideos || {};
  const listOf = (s) => (s.type === 'video' ? [{ id: s.id, title: s.title }] : (cache[s.key]?.items || []))
    .filter((i) => !hidden[i.id]).map((i) => ({ ...i, src: s.key }));

  if (filterKey === 'videos') return enabled.filter((s) => s.type === 'video').flatMap(listOf);
  if (filterKey && filterKey !== 'all') { const s = enabled.find((x) => x.key === filterKey); return s ? listOf(s) : []; }

  // "Alle": abwechselnd aus jeder Quelle mischen, damit kein Kanal dominiert
  const lists = enabled.filter((s) => s.type !== 'video').map(listOf);
  const singles = enabled.filter((s) => s.type === 'video').flatMap(listOf);
  if (singles.length) lists.push(singles);
  const out = []; const seen = new Set();
  for (let i = 0; out.length < 120; i++) {
    let any = false;
    for (const l of lists) if (l[i]) { any = true; if (!seen.has(l[i].id)) { seen.add(l[i].id); out.push(l[i]); } }
    if (!any) break;
  }
  return out;
}

/* ================================================================
 * Startseite (Kind)
 * ================================================================ */
let currentFilter = 'all';

function tileHtml(v) {
  const t = settings.showTitles && v.title ? `<div class="title">${esc(v.title)}</div>` : '';
  return `<button class="tile" data-vid="${esc(v.id)}" data-src="${esc(v.src || '')}" aria-label="${esc(v.title || 'Video')}">
    <img class="thumb" loading="lazy" src="${thumbUrl(v.id)}" alt="">${t}</button>`;
}

function renderHome() {
  const enabled = settings.sources.filter((s) => s.enabled !== false);
  const groups = enabled.filter((s) => s.type !== 'video');
  const hasSingles = enabled.some((s) => s.type === 'video');
  if (currentFilter !== 'all' && currentFilter !== 'videos' && !groups.some((g) => g.key === currentFilter)) currentFilter = 'all';

  let chips = `<button class="chip ${currentFilter === 'all' ? 'active' : ''}" data-filter="all"><span class="chip-emoji">🌈</span><span>Alle</span></button>`;
  for (const g of groups) {
    const img = g.thumb ? `<img src="${esc(g.thumb)}" alt="">` : `<span class="chip-emoji">${g.type === 'playlist' ? '📺' : '⭐'}</span>`;
    chips += `<button class="chip ${currentFilter === g.key ? 'active' : ''}" data-filter="${esc(g.key)}">${img}<span>${esc(g.title || 'Kanal')}</span></button>`;
  }
  if (hasSingles && groups.length) chips += `<button class="chip ${currentFilter === 'videos' ? 'active' : ''}" data-filter="videos"><span class="chip-emoji">🎞️</span><span>Lieblingsvideos</span></button>`;
  $('#chips').innerHTML = chips;
  $('#chips').hidden = groups.length === 0;

  const vids = videosFor(currentFilter);
  if (!enabled.length) {
    $('#video-grid').innerHTML = `<div class="empty"><div class="big-emoji">📺</div><p>Hier sind noch keine Videos.<br>Mama oder Papa können im Elternbereich (🔒) Kanäle hinzufügen.</p></div>`;
  } else if (!vids.length) {
    $('#video-grid').innerHTML = `<div class="empty"><div class="big-emoji">⏳</div><p>Videos werden geladen …</p></div>`;
  } else {
    $('#video-grid').innerHTML = vids.map(tileHtml).join('');
  }
}

$('#chips').addEventListener('click', (e) => {
  const c = e.target.closest('[data-filter]'); if (!c) return;
  currentFilter = c.dataset.filter; renderHome();
});
$('#video-grid').addEventListener('click', (e) => {
  const t = e.target.closest('[data-vid]'); if (!t) return;
  playVideo(t.dataset.vid, t.dataset.src);
});
$('#btn-open-tasks').addEventListener('click', () => show('tasks'));
$('#btn-open-parent').addEventListener('click', openParent);
document.addEventListener('click', (e) => { const g = e.target.closest('[data-go]'); if (g) { g.dataset.go === 'home' ? goKidHome() : show(g.dataset.go); } });

/* ================================================================
 * Player
 * ================================================================ */
let player = null, playerState = -1, playingNow = null;

function playVideo(id, src) {
  if (!inAllowedWindow()) return show('bedtime');
  if (remainingSec() <= 0) return show('tasks');
  playingNow = { id, src };
  show('player');
  $('#upnext').hidden = true;
  $('#paused-overlay').hidden = true;
  // Bis zum ersten Abspielen darf das Kind direkt aufs Video tippen
  // (iPad erlaubt Ton-Wiedergabe nur nach einem Tippen ins Video).
  $('#shield').classList.add('passthrough');

  ensureYT().then(() => {
    if (player && player.loadVideoById) { player.loadVideoById(id); return; }
    player = new YT.Player('yt-player', {
      host: 'https://www.youtube-nocookie.com',
      videoId: id,
      playerVars: {
        autoplay: 1, controls: 0, rel: 0, fs: 0, disablekb: 1, iv_load_policy: 3,
        playsinline: 1, modestbranding: 1, cc_load_policy: 0, enablejsapi: 1,
        origin: location.origin,
      },
      events: {
        onStateChange: onPlayerState,
        onError: (e) => { console.warn('YouTube-Fehler', e.data); toast('Dieses Video geht leider nicht 🙁'); setTimeout(() => screen === 'player' && showUpNext(), 1200); },
      },
    });
  }).catch((e) => { toast(e.message); goKidHome(); });
}

function onPlayerState(e) {
  playerState = e.data;
  const YTS = window.YT.PlayerState;
  if (screen !== 'player') { try { player.stopVideo(); } catch { /* egal */ } return; }
  if (playerState === YTS.PLAYING) {
    if (remainingSec() <= 0) { player.pauseVideo(); return show('tasks'); }
    $('#shield').classList.remove('passthrough');
    $('#paused-overlay').hidden = true;
    $('#upnext').hidden = true;
    $('#btn-playpause').textContent = '⏸️';
  } else if (playerState === YTS.PAUSED) {
    $('#paused-overlay').hidden = false;
    $('#btn-playpause').textContent = '▶️';
  } else if (playerState === YTS.ENDED) {
    $('#btn-playpause').textContent = '▶️';
    if (settings.autoplayNext) {
      const next = nextVideos(1)[0];
      if (next && remainingSec() > 0) return playVideo(next.id, next.src);
    }
    showUpNext();
  }
}

function nextVideos(n) {
  const list = videosFor(playingNow?.src && !playingNow.src.startsWith('video:') ? playingNow.src : 'all');
  const i = list.findIndex((v) => v.id === playingNow?.id);
  const ordered = i >= 0 ? [...list.slice(i + 1), ...list.slice(0, i)] : list;
  return ordered.slice(0, n);
}

function showUpNext() {
  const next = nextVideos(8);
  $('#upnext-grid').innerHTML = next.map(tileHtml).join('');
  $('#upnext').hidden = false;
  $('#paused-overlay').hidden = true;
}
$('#upnext-grid').addEventListener('click', (e) => { const t = e.target.closest('[data-vid]'); if (t) playVideo(t.dataset.vid, t.dataset.src); });

function togglePlay() {
  if (!player || !player.getPlayerState) return;
  const st = player.getPlayerState();
  if (st === YT.PlayerState.PLAYING) player.pauseVideo();
  else if (remainingSec() > 0) player.playVideo();
  else show('tasks');
}
function stopPlayer() {
  try { player && player.stopVideo(); } catch { /* egal */ }
  playerState = -1;
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

$('#shield').addEventListener('click', togglePlay);
$('#btn-playpause').addEventListener('click', togglePlay);
$('#btn-back').addEventListener('click', goKidHome);
$('#btn-fullscreen').addEventListener('click', () => {
  const w = $('#player-wrap');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else (w.requestFullscreen || w.webkitRequestFullscreen || (() => {})).call(w);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'player') { try { player.pauseVideo(); } catch { /* egal */ } saveDay(); }
});

/* ================================================================
 * Uhr: zählt nur, wenn wirklich ein Video läuft
 * ================================================================ */
setInterval(() => {
  if (day.date !== todayKey()) { day = loadDay(); updateTimers(); if (screen === 'tasks' || screen === 'home') show(screen); }

  if (screen === 'player' && window.YT && playerState === YT.PlayerState.PLAYING && !document.hidden) {
    day.usedSec++;
    if (day.usedSec % 5 === 0) saveDay();
    const rem = remainingSec();
    if (rem === 120) toast('Noch 2 Minuten ⏳');
    if (rem === 30) toast('Gleich ist Schluss 👋');
    if (rem <= 0) { try { player.pauseVideo(); } catch { /* egal */ } saveDay(); show('tasks'); return; }
    updateTimers();
  }
  if (settings.pinHash && !inAllowedWindow() && ['home', 'player', 'tasks'].includes(screen)) show('bedtime');
  if (screen === 'bedtime' && inAllowedWindow()) goKidHome();
}, 1000);

/* ================================================================
 * Aufgaben (Kind)
 * ================================================================ */
function bonusLeft() { return Math.max(0, settings.maxBonusPerDay - day.bonusMin); }

function renderTasks() {
  const over = remainingSec() <= 0;
  $('#timeup-hero').hidden = !over;
  $('#tasks-title').style.visibility = over ? 'hidden' : '';
  const left = bonusLeft();
  if (!settings.tasks.length) {
    $('#task-grid').innerHTML = `<div class="empty"><p>Es gibt noch keine Aufgaben.</p></div>`;
    return;
  }
  $('#task-grid').innerHTML = settings.tasks.map((t) => {
    const n = day.tasksDone[t.id] || 0;
    const done = n >= t.perDay || left <= 0;
    return `<button class="task ${done ? 'done' : ''}" data-task="${esc(t.id)}" ${done ? 'aria-disabled="true"' : ''}>
      <span class="t-emoji">${esc(t.emoji)}</span><span class="t-name">${esc(t.title)}</span>
      <span class="t-min">${n >= t.perDay ? '✔ erledigt' : '+' + Math.min(t.minutes, left || t.minutes) + ' Min'}</span></button>`;
  }).join('') + (left <= 0 ? `<div class="empty"><p>Für heute sind alle Bonus-Minuten verdient. Morgen geht's weiter! 🌟</p></div>` : '');
}

$('#task-grid').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-task]'); if (!b) return;
  const t = settings.tasks.find((x) => x.id === b.dataset.task); if (!t) return;
  if ((day.tasksDone[t.id] || 0) >= t.perDay) return toast('Das hast du heute schon geschafft! ✔');
  if (bonusLeft() <= 0) return toast('Heute gibt es keine Bonus-Minuten mehr.');
  const ok = await askPin(`${t.emoji} ${t.title}`, 'Geschafft? Mama oder Papa bestätigen mit der PIN.');
  if (!ok) return;
  const add = Math.min(t.minutes, bonusLeft());
  day.bonusMin += add;
  day.tasksDone[t.id] = (day.tasksDone[t.id] || 0) + 1;
  day.log.push({ at: Date.now(), task: t.title, min: add });
  saveDay();
  celebrate('🎉', `Super! +${add} Minuten`);
  renderTasks(); updateTimers();
});

/* ================================================================
 * Schlafenszeit
 * ================================================================ */
function renderBedtime() {
  $('#bedtime-text').textContent = `Video-Zeit ist von ${settings.allowFrom} bis ${settings.allowTo} Uhr.`;
}
$('#btn-bedtime-parent').addEventListener('click', openParent);

/* ================================================================
 * Elternbereich
 * ================================================================ */
async function openParent() {
  if (await askPin('Elternbereich', 'Bitte Eltern-PIN eingeben.')) show('parent');
}

function fmtMin(sec) { return Math.floor(sec / 60) + ' Min'; }

function renderParent() {
  const s = settings;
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
      <input class="field emoji" data-tf="emoji" value="${esc(t.emoji)}" maxlength="4">
      <input class="field name" data-tf="title" value="${esc(t.title)}">
      <input class="field num" type="number" min="1" max="120" data-tf="minutes" value="${t.minutes}"><small>Min</small>
      <input class="field num" type="number" min="1" max="10" data-tf="perDay" value="${t.perDay}"><small>× / Tag</small>
      <button class="btn danger" data-act="del-task" aria-label="Aufgabe löschen">🗑️</button>
    </div>`).join('');

  const log = day.log.length
    ? day.log.map((l) => `${new Date(l.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} – ${esc(l.task)} (+${l.min} Min)`).join('<br>')
    : 'Heute noch keine Aufgaben erledigt.';

  $('#parent-body').innerHTML = `
  <section class="panel">
    <h2>📊 Heute</h2>
    <div class="stats">
      <div class="stat"><small>Geschaut</small><b>${fmtMin(day.usedSec)}</b></div>
      <div class="stat"><small>Übrig</small><b>${fmtMin(remainingSec())}</b></div>
      <div class="stat"><small>Grundzeit</small><b>${baseMinutes()} Min</b></div>
      <div class="stat"><small>Aufgaben / Extra</small><b>+${day.bonusMin} / +${day.extraMin}</b></div>
    </div>
    <div class="row">
      <button class="btn" data-extra="5">+5 Min</button>
      <button class="btn" data-extra="15">+15 Min</button>
      <button class="btn" data-extra="30">+30 Min</button>
      <button class="btn" data-act="lock-today">Für heute sperren</button>
      <button class="btn danger" data-act="reset-today">Heute zurücksetzen</button>
    </div>
    <p class="hint">${log}</p>
  </section>

  <section class="panel">
    <h2>⏱️ Zeitlimit</h2>
    <div class="row"><label>Minuten pro Tag (Mo–Fr)</label><input class="field num" type="number" min="0" max="600" data-set="minutesWeekday" value="${s.minutesWeekday}"></div>
    <div class="row"><label>Minuten pro Tag (Sa/So)</label><input class="field num" type="number" min="0" max="600" data-set="minutesWeekend" value="${s.minutesWeekend}"></div>
    <div class="row"><label>Max. Bonus-Minuten durch Aufgaben pro Tag</label><input class="field num" type="number" min="0" max="600" data-set="maxBonusPerDay" value="${s.maxBonusPerDay}"></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="useWindow" ${s.useWindow ? 'checked' : ''}> Nur zu bestimmten Uhrzeiten erlaubt</label></div>
    <div class="row"><label>Von / Bis</label>
      <input class="field" style="width:auto" type="time" data-set="allowFrom" value="${esc(s.allowFrom)}">
      <input class="field" style="width:auto" type="time" data-set="allowTo" value="${esc(s.allowTo)}"></div>
  </section>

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

  <section class="panel">
    <h2>⭐ Aufgaben für Bonus-Minuten</h2>
    <p class="hint">Dein Kind tippt auf die erledigte Aufgabe, du bestätigst mit der PIN.</p>
    <div class="task-list">${taskRows}</div>
    <div class="row"><button class="btn" data-act="add-task">+ Aufgabe hinzufügen</button></div>
  </section>

  <section class="panel">
    <h2>⚙️ Optionen</h2>
    <div class="row"><label class="switch"><input type="checkbox" data-set="hideShorts" ${s.hideShorts ? 'checked' : ''}> YouTube-Shorts ausblenden</label></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="showTitles" ${s.showTitles ? 'checked' : ''}> Videotitel anzeigen</label></div>
    <div class="row"><label class="switch"><input type="checkbox" data-set="autoplayNext" ${s.autoplayNext ? 'checked' : ''}> Nächstes Video automatisch abspielen</label></div>
    <div class="row"><label>YouTube-API-Schlüssel (optional)</label>
      <input class="field" style="flex:1 1 260px" data-set="apiKey" value="${esc(s.apiKey)}" placeholder="AIza…" autocomplete="off"></div>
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

  <section class="panel">
    <h2>💾 Auf anderes Tablet übertragen</h2>
    <p class="hint">Einstellungen kopieren und auf dem anderen Gerät hier einfügen (enthält Kanäle, Aufgaben, Limits und PIN).</p>
    <textarea class="field" id="backup"></textarea>
    <div class="row">
      <button class="btn" data-act="export">Einstellungen anzeigen &amp; kopieren</button>
      <button class="btn" data-act="import">Einfügen &amp; übernehmen</button>
    </div>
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
    if (['minutesWeekday', 'minutesWeekend', 'maxBonusPerDay'].includes(k)) renderParent();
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
  if (el.dataset.act === 'toggle-src') {
    const s = settings.sources.find((x) => x.key === el.closest('[data-key]').dataset.key);
    s.enabled = el.checked; saveSettings(); renderParent();
  }
});

parentBody.addEventListener('keydown', (e) => { if (e.target.id === 'add-src' && e.key === 'Enter') addSource(); });

parentBody.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.extra) {
    day.extraMin += Number(b.dataset.extra); saveDay(); renderParent(); updateTimers();
    return toast(`+${b.dataset.extra} Minuten für heute`);
  }
  const act = b.dataset.act;
  const row = b.closest('[data-key]');
  const src = row && settings.sources.find((x) => x.key === row.dataset.key);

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
  if (act === 'lock-today') { day.usedSec = totalMinutes() * 60; saveDay(); renderParent(); updateTimers(); return toast('Für heute gesperrt'); }
  if (act === 'reset-today') {
    if (!confirm('Heutige Zeit, Bonus-Minuten und erledigte Aufgaben zurücksetzen?')) return;
    store.set('kk.day', null); day = loadDay(); renderParent(); updateTimers(); return;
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

async function addSource() {
  const input = $('#add-src'); const text = input.value.trim(); if (!text) return;
  const btn = $('[data-act="add-src"]'); btn.disabled = true; btn.textContent = '⏳';
  try {
    const r = await resolveSource(text);
    const key = sourceKey(r.type, r.id);
    if (settings.sources.some((s) => s.key === key)) throw new Error('Ist schon in der Liste.');
    const src = { key, type: r.type, id: r.id, title: r.title || '', thumb: r.thumb || '', enabled: true };
    if (src.type !== 'video') await refreshSource(src, { force: true }); // prüft gleich, ob es Videos gibt
    settings.sources.push(src); saveSettings();
    toast(`„${src.title || src.id}“ hinzugefügt ✔`);
    renderParent();
  } catch (e) {
    toast(e.message || 'Hinzufügen fehlgeschlagen', 5000);
    btn.disabled = false; btn.textContent = 'Hinzufügen';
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

$('#btn-parent-done').addEventListener('click', () => { goKidHome(); refreshAll(); });

/* ================================================================
 * Start
 * ================================================================ */
$('#btn-setup-start').addEventListener('click', async () => {
  if (await askPin('Eltern-PIN festlegen', 'Neue 4-stellige PIN eingeben.', 'set')) {
    toast('PIN gespeichert ✔ – jetzt Kanäle hinzufügen.');
    show('parent');
  }
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

if (!settings.pinHash) show('setup');
else { goKidHome(); refreshAll(); }

window.addEventListener('online', () => refreshAll());
