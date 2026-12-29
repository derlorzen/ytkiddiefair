/* Kinderkino – Kern: Hilfsfunktionen, Einstellungen, Zeitkonto, Sterne, Navigation, PIN.
 * Alle Daten liegen lokal (localStorage). Mit Elternkonto werden sie zusätzlich
 * über PocketBase zwischen den Geräten abgeglichen (siehe sync.js). */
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
  let h = 5381; for (const b of data) h = ((h << 5) + h + b) | 0; return 'weak-' + h;
}

let toastTimer;
function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), ms);
}

/** Jubel-Animationen nacheinander abspielen. */
const celebrations = [];
let celebrating = false;
function celebrate(emoji, text, sub = '') {
  celebrations.push({ emoji, text, sub });
  if (!celebrating) nextCelebration();
}
function nextCelebration() {
  const c = celebrations.shift(); const el = $('#celebrate');
  if (!c) { celebrating = false; el.hidden = true; return; }
  celebrating = true;
  el.innerHTML = `<div><div class="big-emoji">${c.emoji}</div><div>${esc(c.text)}</div>${c.sub ? `<div class="cel-sub">${esc(c.sub)}</div>` : ''}</div>`;
  el.hidden = false;
  try { navigator.vibrate && navigator.vibrate(120); } catch { /* egal */ }
  setTimeout(nextCelebration, 2400);
}

/* ================================================================
 * Gerät, Einstellungen
 * ================================================================ */
const device = store.get('kk.device', null) || { id: 'd' + uid() + uid(), role: 'kid' };
store.set('kk.device', device);
const saveDevice = () => store.set('kk.device', device);

const DEFAULT_TASKS = [
  { id: 't1', emoji: '🧸', title: 'Zimmer aufräumen', minutes: 10, perDay: 1 },
  { id: 't2', emoji: '🍽️', title: 'Geschirrspüler ausräumen', minutes: 5, perDay: 1 },
  { id: 't3', emoji: '🧹', title: 'Staubsaugen', minutes: 20, perDay: 1 },
  { id: 't4', emoji: '🪥', title: 'Zähne putzen', minutes: 5, perDay: 2 },
  { id: 't5', emoji: '🥄', title: 'Tisch decken', minutes: 5, perDay: 1 },
  { id: 't6', emoji: '🌳', title: 'Draußen spielen', minutes: 10, perDay: 1 },
];

const DEFAULTS = {
  pinHash: null,
  childName: '',
  minutesWeekday: 30,
  gameMinutesWeekday: 20,
  gameMinutesWeekend: 30,
  bonusFor: 'both',        // Aufgaben-Minuten gelten für: video | games | both
  minutesWeekend: 45,
  maxBonusPerDay: 30,
  useWindow: false,
  allowFrom: '07:00',
  allowTo: '19:00',
  autoplayNext: false,
  hideShorts: true,
  showTitles: true,
  apiKey: '',
  starsPerSticker: 5,
  childAge: 0,          // für Kanal-Vorschläge; 0 = noch nicht gewählt
  interests: [],        // Schlüssel aus SG_INTERESTS (suggestions.js)
  sources: [],          // {key, type:'channel'|'playlist'|'video', id, title, thumb, enabled}
  hiddenVideos: {},     // videoId -> true
  tasks: DEFAULT_TASKS,
  gamesEnabled: true,   // Spiele-Bereich anzeigen
  gamesOff: [],         // einzelne Spiele ausgeblendet
  traceWords: [],       // eigene Wörter fürs Nachspuren (höchstens 6 Buchstaben)
  learnGamesFree: false, // Lernspiele zählen nicht zur Bildschirmzeit
  gameSpeech: true,     // Sprachausgabe in Spielen
  gameMusic: true,      // leise Hintergrundmusik in Bruno, Klotzkiste und Ruhe-Ecke
  softEnd: true,        // sanftes Ende: Vorwarnung, laufendes Video/Runde darf zu Ende gehen
  warnMin: 5,           // Vorwarnung so viele Minuten vor Schluss (0 = aus)
  graceVideoMin: 5,     // Überzeit fürs laufende Video in Minuten (höchstens 5)
  clipTexts: {},        // eigene Texte für die Vorlesestimme je Anlass: { praise: ['…'] }
  parentClips: true,    // Eltern-Clips im Spiel zeigen
};

let settings = Object.assign({}, DEFAULTS, store.get('kk.settings', {}));
/** Lokal speichern und – falls angemeldet – an den Server schicken. */
function saveSettings() {
  store.set('kk.settings', settings);
  if (window.Sync) Sync.queueSettingsPush();
}

let cache = store.get('kk.cache', {}); // sourceKey -> {at, items:[{id,title}]}
const saveCache = () => store.set('kk.cache', cache);

/* ================================================================
 * Zeitkonto
 *  - day:    Zähler dieses Geräts für heute (geschaut, Extra-Minuten der Eltern)
 *  - others: Zähler der anderen Geräte der Familie (kommt vom Server)
 *  - completions: erledigte Aufgaben (Bonus-Minuten & Sterne)
 * ================================================================ */
let day = loadDay();
function loadDay() {
  let d = store.get('kk.day', null);
  if (!d || d.date !== todayKey()) {
    d = { date: todayKey(), usedSec: 0, extraMin: 0, gameSec: 0, extraGameMin: 0, recordId: null, dirty: false };
    store.set('kk.day', d);
  }
  d.gameSec = d.gameSec || 0; d.extraGameMin = d.extraGameMin || 0;
  return d;
}
const saveDay = () => store.set('kk.day', day);

let others = store.get('kk.others', { date: '', rows: [] });
const othersToday = () => (others.date === todayKey() ? others.rows : []);
const saveOthers = () => store.set('kk.others', others);

let completions = store.get('kk.completions', []);
const saveCompletions = () => store.set('kk.completions', completions);

const usedSecToday = () => day.usedSec + othersToday().reduce((a, r) => a + (r.used_sec || 0), 0);
const extraMinToday = () => day.extraMin + othersToday().reduce((a, r) => a + (r.extra_min || 0), 0);
const todaysCompletions = () => { const t = todayKey(); return completions.filter((c) => c.day === t); };
const bonusMinToday = () => Math.min(settings.maxBonusPerDay,
  todaysCompletions().filter((c) => c.status === 'approved').reduce((a, c) => a + (c.minutes || 0), 0));
const bonusLeft = () => Math.max(0, settings.maxBonusPerDay - bonusMinToday());

function baseMinutes() {
  const wd = new Date().getDay();
  return (wd === 0 || wd === 6) ? settings.minutesWeekend : settings.minutesWeekday;
}
const totalMinutes = () => Math.max(0, baseMinutes() + (settings.bonusFor === 'games' ? 0 : bonusMinToday()) + extraMinToday());

/* Spielzeit: eigenes Konto, unabhängig von YouTube */
const gameUsedSecToday = () => day.gameSec + othersToday().reduce((a, r) => a + (r.game_sec || 0), 0);
const gameExtraMinToday = () => day.extraGameMin + othersToday().reduce((a, r) => a + (r.extra_game_min || 0), 0);
function gameBaseMinutes() {
  const wd = new Date().getDay();
  return (wd === 0 || wd === 6) ? settings.gameMinutesWeekend : settings.gameMinutesWeekday;
}
const gameTotalMinutes = () => Math.max(0, gameBaseMinutes() + (settings.bonusFor === 'video' ? 0 : bonusMinToday()) + gameExtraMinToday());
const gameRemainingSec = () => Math.max(0, gameTotalMinutes() * 60 - gameUsedSecToday());
function addGameSec(n) { day.gameSec += n; day.dirty = true; }
function addExtraGameMin(n) { day.extraGameMin += n; day.dirty = true; saveDay(); if (window.Sync) Sync.pushUsageSoon(); }
const remainingSec = () => Math.max(0, totalMinutes() * 60 - usedSecToday());

function addUsedSec(n) { day.usedSec += n; day.dirty = true; }
function addExtraMin(n) { day.extraMin += n; day.dirty = true; saveDay(); if (window.Sync) Sync.pushUsageSoon(); }

function toMin(hhmm) { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return h * 60 + (m || 0); }
function inAllowedWindow() {
  if (!settings.useWindow) return true;
  const now = new Date(); const n = now.getHours() * 60 + now.getMinutes();
  const a = toMin(settings.allowFrom), b = toMin(settings.allowTo);
  return a <= b ? (n >= a && n < b) : (n >= a || n < b);
}

/* ================================================================
 * Sterne, Sticker, Serie
 * ================================================================ */
const STICKERS = ['🐶', '🐱', '🦁', '🐯', '🐼', '🐨', '🐸', '🐵', '🦊', '🐰', '🐻', '🐷', '🐮', '🐔', '🐧',
  '🦄', '🐳', '🐬', '🦋', '🐞', '🐢', '🦖', '🦕', '🐙', '🦀', '🐝', '🦉', '🦓', '🦒', '🐘',
  '🦛', '🦔', '🌈', '🚀', '🚂', '🚒', '🚜', '⚽', '🎈', '🏰'];

const starCount = () => completions.filter((c) => c.status === 'approved').length;
const perSticker = () => Math.max(1, Number(settings.starsPerSticker) || 5);
const stickersUnlocked = (stars = starCount()) => Math.min(STICKERS.length, Math.floor(stars / perSticker()));

/** Tage in Folge mit mindestens einer erledigten Aufgabe (heute oder bis gestern). */
function streakDays() {
  const days = new Set(completions.filter((c) => c.status === 'approved').map((c) => c.day));
  const d = new Date(); if (!days.has(todayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0; while (days.has(todayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

/** Wird aufgerufen, wenn eine Aufgabe (lokal oder vom Server) freigegeben wurde. */
function rewardCelebration(c, starsBefore) {
  celebrate('🎉', `Super! +${c.minutes} Minuten`, `${c.emoji || '⭐'} ${c.title || ''} · +1 ⭐`);
  if (window.Clips) Clips.play('task', { gap: 0 });
  const before = stickersUnlocked(starsBefore), after = stickersUnlocked();
  if (after > before) celebrate(STICKERS[after - 1], 'Neuer Sticker!', 'Schau ins Sticker-Album 📒');
}

/** Neue erledigte Aufgabe anlegen. status 'approved' (PIN) oder 'pending' (Anfrage). */
function addCompletion(task, status, via) {
  const c = {
    id: 'local_' + uid() + uid(), local: true,
    day: todayKey(), task_id: task.id, title: task.title, emoji: task.emoji,
    minutes: Math.min(task.minutes, bonusLeft()), status, via, device: device.id, created: new Date().toISOString(),
  };
  completions.push(c); saveCompletions();
  return c;
}

/* ================================================================
 * Navigation
 * ================================================================ */
let screen = null;
let prevScreen = null;
function show(name) {
  const changed = name !== screen;
  if (changed) prevScreen = screen;
  if (screen === 'player' && name !== 'player' && typeof stopPlayer === 'function') stopPlayer();
  if (screen === 'game' && name !== 'game' && window.GameKit) GameKit.stopGame();
  screen = name;
  $$('.screen').forEach((s) => (s.hidden = s.id !== 'screen-' + name));
  const render = { home: 'renderHome', tasks: 'renderTasks', album: 'renderAlbum', parent: 'renderParent', bedtime: 'renderBedtime', account: 'renderAccount', games: 'renderGames', game: 'renderGame' }[name];
  if (render && typeof window[render] === 'function') window[render]();
  updateTimers();
  if (changed) window.scrollTo(0, 0);   // beim Neuzeichnen desselben Bildschirms an der Stelle bleiben
  if (typeof tvAutoFocus === 'function') tvAutoFocus();
  if (window.Live) Live.reportSoon();
}

/** Startansicht für dieses Gerät. */
function goHome() {
  if (device.role === 'parent' && window.Sync && Sync.loggedIn) return show('parent');
  if (!inAllowedWindow()) return show('bedtime');
  show('home');
}
const goKidHome = goHome;

/** Aktuellen Bildschirm neu zeichnen, ohne Eingaben im Elternbereich zu stören. */
function rerender() {
  updateTimers();
  if (screen === 'parent') {
    const a = document.activeElement;
    if (a && a.closest && a.closest('#parent-body') && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
  }
  if (['home', 'tasks', 'album', 'parent', 'games'].includes(screen)) show(screen);
}

/* ================================================================
 * Zeitanzeige
 * ================================================================ */
function updateTimers() {
  const draw = (rem, totalMin, icon) => {
    const pct = Math.min(100, (rem / Math.max(1, totalMin * 60)) * 100);
    const text = rem <= 0 ? 'Zeit ist um' : `noch ${Math.ceil(rem / 60)} Min`;
    return `<span class="t-icon">${icon}</span><div class="t-bar"><div class="t-fill" style="width:${pct}%"></div></div><span class="t-text">${text}</span>`;
  };
  const vRem = remainingSec(), gRem = gameRemainingSec();
  const vHtml = draw(vRem, totalMinutes(), '⏳'), gHtml = draw(gRem, gameTotalMinutes(), '🎮');
  for (const el of $$('.timer')) {
    const game = el.classList.contains('game-timer'); const rem = game ? gRem : vRem;
    el.innerHTML = game ? gHtml : vHtml;
    el.classList.toggle('is-low', rem > 0 && rem <= 120);
    el.classList.toggle('is-empty', rem <= 0);
  }
  for (const el of $$('.star-count')) el.textContent = starCount();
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
  if (await sha256(entered) === settings.pinHash) {
    pinFails = { n: 0, until: 0 }; store.set('kk.pinFails', pinFails);
    return setTimeout(() => closePin(true), 150);
  }
  pinFails.n++;
  if (pinFails.n >= 5) { pinFails.until = Date.now() + 60_000; pinFails.n = 0; }
  store.set('kk.pinFails', pinFails);
  pinError('Falsche PIN');
});

/** Elternbereich öffnen: auf dem Elterngerät direkt, sonst mit PIN. */
async function openParent() {
  if (device.role === 'parent' && window.Sync && Sync.loggedIn) return show('parent');
  if (await askPin('Elternbereich', 'Bitte Eltern-PIN eingeben.')) show('parent');
}

document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]'); if (!g) return;
  g.dataset.go === 'home' ? goHome() : show(g.dataset.go);
});
