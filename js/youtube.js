/* Kinderkino – YouTube: Links erkennen, Data API, Playlist-Auslesen, Quellen. */
'use strict';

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
 * YouTube Data API – eigener Schlüssel (Elternbereich) oder zentraler
 * Schlüssel auf dem Kinderkino-Server (Proxy, Schlüssel bleibt auf dem Server)
 * ================================================================ */
const ownKey = () => !!(settings.apiKey || '').trim();
const serverKey = () => !!(window.Sync && Sync.loggedIn && Sync.youtubeProxy);
/** Steht irgendein API-Schlüssel zur Verfügung? */
const hasYtApi = () => ownKey() || serverKey();

async function api(path, params) {
  if (!ownKey() && serverKey()) {
    try {
      return await Sync.pb.send('/api/kk/yt/' + path, { method: 'GET', query: params });
    } catch (e) {
      throw new Error(e?.response?.error?.message || e?.message || 'YouTube-API-Fehler');
    }
  }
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
  const hasKey = hasYtApi();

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
  const hasKey = hasYtApi();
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

