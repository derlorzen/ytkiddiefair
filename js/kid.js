/* Kinderkino – Kinder-Ansicht: Startseite und Player. */
'use strict';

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
  $('#btn-open-games').hidden = !settings.gamesEnabled || !window.GameKit || !GameKit.enabledGames().length;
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

/* ================================================================
 * Player
 * ================================================================ */
let player = null, playerState = -1, playingNow = null, coverTimer = null;

function playVideo(id, src) {
  if (!inAllowedWindow()) return show('bedtime');
  if (remainingSec() <= 0) return show('tasks');
  playingNow = { id, src };
  show('player');
  // Bis das neue Video läuft: Vorschaubild statt des letzten Bildes vom alten Video
  const cover = $('#player-cover');
  cover.querySelector('img').src = thumbUrl(id, 'hqdefault');
  cover.hidden = false;
  clearTimeout(coverTimer);
  coverTimer = setTimeout(() => { cover.hidden = true; }, 4000); // z. B. iPad: Start erst nach Tippen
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
  nativeKeepAwake(playerState === YTS.PLAYING || playerState === YTS.BUFFERING);
  if (window.Live) Live.reportSoon();
  if (playerState === YTS.PLAYING) {
    if (remainingSec() <= 0 && !SoftEnd.allow('video')) { player.pauseVideo(); return show('tasks'); }
    if (window.Live) Live.onPlaying();
    if (window.Volume) Volume.applyPlayer();
    $('#shield').classList.remove('passthrough');
    clearTimeout(coverTimer); $('#player-cover').hidden = true;
    $('#paused-overlay').hidden = true;
    $('#upnext').hidden = true;
    $('#btn-playpause').textContent = '⏸️';
  } else if (playerState === YTS.PAUSED) {
    $('#paused-overlay').hidden = false;
    $('#btn-playpause').textContent = '▶️';
  } else if (playerState === YTS.ENDED) {
    $('#btn-playpause').textContent = '▶️';
    if (SoftEnd.active('video') || (remainingSec() <= 0 && SoftEnd.on)) return SoftEnd.finish('video');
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
  if (document.documentElement.classList.contains('tv')) { const f = $('#upnext-grid .tile'); if (f) f.focus(); }
}
$('#upnext-grid').addEventListener('click', (e) => { const t = e.target.closest('[data-vid]'); if (t) playVideo(t.dataset.vid, t.dataset.src); });

function togglePlay() {
  if (!player || !player.getPlayerState) return;
  const st = player.getPlayerState();
  if (st === YT.PlayerState.PLAYING) player.pauseVideo();
  else if (remainingSec() > 0 || SoftEnd.active('video')) player.playVideo();
  else show('tasks');
}
function stopPlayer() {
  SoftEnd.cancel('video');
  nativeKeepAwake(!!(window.Call && Call.pc));
  if (window.Live) { Live.current = null; Live.pushWatch(); }
  try { player && player.stopVideo(); } catch { /* egal */ }
  playerState = -1;
  exitFullscreen();
  clearTimeout(coverTimer); $('#player-cover').hidden = true;
}

$('#shield').addEventListener('click', togglePlay);
$('#btn-playpause').addEventListener('click', togglePlay);
$('#btn-back').addEventListener('click', goKidHome);
/* Vollbild: Steuerung liegt dann im Video (Pause-Ansicht und „Als Nächstes“) */
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
function exitFullscreen() {
  if (!fsElement()) return;
  const f = document.exitFullscreen || document.webkitExitFullscreen;
  try { const r = f && f.call(document); if (r && r.catch) r.catch(() => {}); } catch { /* egal */ }
}
$('#btn-fullscreen').addEventListener('click', () => {
  const w = $('#player-wrap');
  if (fsElement()) return exitFullscreen();
  const f = w.requestFullscreen || w.webkitRequestFullscreen;
  try { const r = f && f.call(w); if (r && r.catch) r.catch(() => {}); } catch { /* egal */ }
});
const onFsChange = () => $('#player-wrap').classList.toggle('is-fs', !!fsElement());
document.addEventListener('fullscreenchange', onFsChange);
document.addEventListener('webkitfullscreenchange', onFsChange);
$('#po-back').addEventListener('click', (e) => { e.stopPropagation(); exitFullscreen(); goKidHome(); });
$('#po-fs').addEventListener('click', (e) => { e.stopPropagation(); exitFullscreen(); });
$('#upnext-back').addEventListener('click', () => { exitFullscreen(); goKidHome(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'player') { try { player.pauseVideo(); } catch { /* egal */ } saveDay(); }
});


/* ================================================================
 * Uhr: zählt nur, wenn wirklich ein Video läuft
 * ================================================================ */
setInterval(() => {
  if (day.date !== todayKey()) { day = loadDay(); rerender(); }

  if (screen === 'player' && window.YT && playerState === YT.PlayerState.PLAYING && !document.hidden) {
    addUsedSec(1);
    if (window.Live) Live.tickPlaying();
    if (day.usedSec % 5 === 0) saveDay();
    const rem = remainingSec();
    SoftEnd.tick('video', rem);
    if (rem <= 0 && SoftEnd.allow('video')) { updateTimers(); }
    else if (rem <= 0 && SoftEnd.active('video')) { SoftEnd.finish('video'); return; }
    else if (rem <= 0) {
      try { player.pauseVideo(); } catch { /* egal */ }
      saveDay(); if (window.Sync) Sync.pushUsageSoon();
      show('tasks'); return;
    }
    updateTimers();
  }
  const kidScreens = ['home', 'player', 'tasks', 'album', 'games', 'game'];
  if (settings.pinHash && !inAllowedWindow() && kidScreens.includes(screen)) show('bedtime');
  if (screen === 'bedtime' && inAllowedWindow()) goHome();
}, 1000);

/* ================================================================
 * Aufgaben & Belohnungen (Kind)
 * ================================================================ */
function renderTasks() {
  const over = remainingSec() <= 0;
  $('#timeup-hero').hidden = !over;
  if (over && window.Clips) Clips.daily('timeup');
  $('#tasks-title').style.visibility = over ? 'hidden' : '';

  // Sterne, Serie, Fortschritt bis zum nächsten Sticker
  const stars = starCount(); const per = perSticker(); const unlocked = stickersUnlocked(stars);
  const into = stars % per; const allDone = unlocked >= STICKERS.length;
  const next = allDone ? '🏆' : STICKERS[unlocked];
  const streak = streakDays();
  $('#rewards-bar').innerHTML = `
    <div class="rw-stat"><span class="rw-big">⭐ ${stars}</span><small>Sterne</small></div>
    ${streak > 1 ? `<div class="rw-stat"><span class="rw-big">🔥 ${streak}</span><small>Tage in Folge</small></div>` : ''}
    <button class="rw-next" data-go="album" aria-label="Sticker-Album">
      <span class="rw-sticker ${allDone ? '' : 'locked'}">${next}</span>
      <span class="rw-progress">${allDone ? 'Alle Sticker gesammelt!' : Array.from({ length: per }, (_, i) => `<i class="${i < into ? 'on' : ''}">⭐</i>`).join('')}</span>
      <span class="rw-album">📒 Album</span>
    </button>`;

  const left = bonusLeft();
  if (!settings.tasks.length) { $('#task-grid').innerHTML = `<div class="empty"><p>Es gibt noch keine Aufgaben.</p></div>`; return; }
  const today = todaysCompletions();
  $('#task-grid').innerHTML = settings.tasks.map((t) => {
    const mine = today.filter((c) => c.task_id === t.id && c.status !== 'rejected');
    const pending = mine.some((c) => c.status === 'pending');
    const used = mine.length >= t.perDay;
    const disabled = used || left <= 0;
    let badge = '+' + Math.min(t.minutes, left || t.minutes) + ' Min';
    if (pending) badge = '⏳ wartet auf OK';
    else if (used) badge = '✔ erledigt';
    return `<button class="task ${disabled ? 'done' : ''} ${pending ? 'pending' : ''}" data-task="${esc(t.id)}">
      <span class="t-emoji">${esc(t.emoji)}</span><span class="t-name">${esc(t.title)}</span>
      <span class="t-min">${badge}</span></button>`;
  }).join('') + (left <= 0 ? `<div class="empty"><p>Für heute sind alle Bonus-Minuten verdient. Morgen geht's weiter! 🌟</p></div>` : '');
}

/** Freigabe per PIN direkt am Gerät. */
async function approveWithPin(t) {
  const ok = await askPin(`${t.emoji} ${t.title}`, 'Geschafft? Mama oder Papa bestätigen mit der PIN.');
  if (!ok) return;
  const before = starCount();
  const c = addCompletion(t, 'approved', 'pin');
  rewardCelebration(c, before);
  if (window.Sync) Sync.pushCompletionsSoon();
  renderTasks(); updateTimers();
}

/** Anfrage an das Eltern-Handy schicken. */
async function requestRemote(t) {
  try {
    await Sync.createRequest(t);
    celebrate('📨', 'Gesendet!', 'Mama oder Papa schauen gleich nach.');
    renderTasks();
  } catch (e) {
    toast('Keine Verbindung – bitte mit PIN bestätigen.', 4000);
  }
}

let choiceTask = null;
$('#task-grid').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-task]'); if (!b) return;
  const t = settings.tasks.find((x) => x.id === b.dataset.task); if (!t) return;
  const mine = todaysCompletions().filter((c) => c.task_id === t.id && c.status !== 'rejected');
  if (mine.some((c) => c.status === 'pending')) return toast('Mama oder Papa haben es noch nicht bestätigt ⏳');
  if (mine.length >= t.perDay) return toast('Das hast du heute schon geschafft! ✔');
  if (bonusLeft() <= 0) return toast('Heute gibt es keine Bonus-Minuten mehr.');

  if (!(window.Sync && Sync.loggedIn)) return approveWithPin(t);
  choiceTask = t;
  $('#choice-title').textContent = `${t.emoji} ${t.title}`;
  $('#choice-modal').hidden = false;
});

$('#choice-modal').addEventListener('click', (e) => {
  const b = e.target.closest('[data-choice]');
  if (!b && e.target !== e.currentTarget) return;
  $('#choice-modal').hidden = true;
  const t = choiceTask; choiceTask = null;
  if (!b || !t) return;
  if (b.dataset.choice === 'pin') approveWithPin(t);
  if (b.dataset.choice === 'remote') requestRemote(t);
});

/* ================================================================
 * Sticker-Album
 * ================================================================ */
function renderAlbum() {
  const unlocked = stickersUnlocked(); const per = perSticker();
  $('#album-sub').textContent = `${unlocked} von ${STICKERS.length} Stickern · alle ${per} ⭐ gibt es einen neuen`;
  $('#album-grid').innerHTML = STICKERS.map((s, i) => i < unlocked
    ? `<div class="sticker">${s}</div>`
    : `<div class="sticker locked"><span>${s}</span><small>${(i + 1) * per} ⭐</small></div>`).join('');
}

/* ================================================================
 * Schlafenszeit
 * ================================================================ */
function renderBedtime() {
  if (window.Clips) Clips.daily('night');
  $('#bedtime-text').textContent = `Video-Zeit ist von ${settings.allowFrom} bis ${settings.allowTo} Uhr.`;
}
$('#btn-bedtime-parent').addEventListener('click', openParent);
