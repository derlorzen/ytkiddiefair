/* Kinderkino – Verbindung zur Android-App (Kiosk-Modus, Fire TV) und Bedienung per Fernbedienung.
 * Im normalen Browser ist Native.available = false und alles hier bleibt passiv. */
'use strict';

/** Aktuelle Android-App unter /kinderkino-<Version>.apk (downloads/). Bei neuer APK hier anpassen. */
const APK_VERSION = '1.5';
/** Die eigene Familie bekommt die Fassung mit Werbefilter, alle anderen die ohne. */
const apkFile = () => `kinderkino-${Sync.opFamily ? '' : 'freunde-'}${APK_VERSION}.apk`;

const Native = (() => {
  const ch = window.KinderkinoApp;       // moderne WebView: nur für unsere eigene Adresse freigegeben
  const legacy = window.KinderkinoLegacy; // ältere WebView
  const available = !!(ch || legacy);
  const pending = {};
  let seq = 0;

  if (ch) {
    ch.onmessage = (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      const p = pending[m.id]; if (!p) return;
      delete pending[m.id];
      m.ok ? p.resolve(m.data) : p.reject(new Error(m.error || 'Fehler'));
    };
  }

  function call(cmd, args = {}) {
    if (ch) {
      return new Promise((resolve, reject) => {
        const id = ++seq; pending[id] = { resolve, reject };
        ch.postMessage(JSON.stringify({ id, cmd, args }));
        setTimeout(() => { if (pending[id]) { delete pending[id]; reject(new Error('Zeitüberschreitung')); } }, 5000);
      });
    }
    if (legacy) {
      try {
        const m = JSON.parse(legacy.call(JSON.stringify({ id: 0, cmd, args })));
        return m.ok ? Promise.resolve(m.data) : Promise.reject(new Error(m.error));
      } catch (e) { return Promise.reject(e); }
    }
    return Promise.reject(new Error('Nicht in der Kinderkino-App'));
  }

  const isTv = /KinderkinoTV|AFT[A-Z0-9]|Android TV|BRAVIA|SMART-TV/i.test(navigator.userAgent);
  return { available, call, isTv, status: null };
})();
window.Native = Native;

if (Native.isTv) document.documentElement.classList.add('tv');

async function refreshNativeStatus() {
  if (!Native.available) return null;
  try { Native.status = await Native.call('status'); } catch { Native.status = null; }
  if (Native.status && Native.status.tv) document.documentElement.classList.add('tv');
  return Native.status;
}

/** Bildschirm wach halten, solange ein Video läuft (nur in der App). */
function nativeKeepAwake(on) { if (Native.available) Native.call('awake', { on }).catch(() => {}); }

/* ================================================================
 * Zurück-Taste (Android / Fernbedienung). Rückgabe true = erledigt.
 * ================================================================ */
window.kkHandleBack = function () {
  for (const id of ['pin-modal', 'choice-modal', 'curate-modal']) {
    const m = document.getElementById(id);
    if (m && !m.hidden) {
      if (id === 'pin-modal') closePin(false); else m.hidden = true;
      return true;
    }
  }
  switch (screen) {
    case 'player': case 'tasks': case 'bedtime': goHome(); return screen !== 'bedtime';
    case 'album': show('tasks'); return true;
    case 'games': goHome(); return true;
    case 'game': GameKit.back(); return true;
    case 'account': $('#account-back').click(); return true;
    case 'parent':
      if (device.role === 'parent' && Sync.loggedIn) return false;
      goHome(); return true;
    default: return false; // Startseite: bleibt in der App
  }
};

/* Medientasten der Fernbedienung */
window.kkMedia = function (cmd) {
  if (screen !== 'player' || typeof player === 'undefined' || !player || !player.getPlayerState) return;
  const st = player.getPlayerState();
  if (cmd === 'playpause') togglePlay();
  if (cmd === 'play' && st !== YT.PlayerState.PLAYING) togglePlay();
  if (cmd === 'pause' && st === YT.PlayerState.PLAYING) togglePlay();
  if (cmd === 'forward') player.seekTo(player.getCurrentTime() + 15, true);
  if (cmd === 'rewind') player.seekTo(Math.max(0, player.getCurrentTime() - 15), true);
};

/* ================================================================
 * Pfeiltasten-Navigation (Fire TV, Android TV, Tastatur)
 * ================================================================ */
const FOCUSABLE = 'button:not([disabled]), a[href], input:not([type=hidden]):not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

function visibleFocusables() {
  return $$(FOCUSABLE).filter((el) => {
    if (el.closest('[hidden]')) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    // Liegt ein Dialog offen? Dann nur dessen Elemente
    const modal = $$('.modal').find((m) => !m.hidden);
    return modal ? modal.contains(el) : true;
  });
}

function moveFocus(dir) {
  const cur = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
  const items = visibleFocusables();
  if (!items.length) return false;
  if (!cur || !items.includes(cur)) { focusEl(items[0]); return true; }
  const a = cur.getBoundingClientRect();
  const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bestScore = Infinity;
  for (const el of items) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect();
    const bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const dx = bx - ax, dy = by - ay;
    let main, cross;
    if (dir === 'right') { if (b.left < a.right - 4 && dx <= 4) continue; main = dx; cross = Math.abs(dy); }
    if (dir === 'left') { if (b.right > a.left + 4 && dx >= -4) continue; main = -dx; cross = Math.abs(dy); }
    if (dir === 'down') { if (b.top < a.bottom - 4 && dy <= 4) continue; main = dy; cross = Math.abs(dx); }
    if (dir === 'up') { if (b.bottom > a.top + 4 && dy >= -4) continue; main = -dy; cross = Math.abs(dx); }
    if (main <= 0) continue;
    const score = main + cross * 2;
    if (score < bestScore) { bestScore = score; best = el; }
  }
  if (best) { focusEl(best); return true; }
  return false;
}

function focusEl(el) {
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
}

document.addEventListener('keydown', (e) => {
  const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  const dir = map[e.key];
  if (!dir) return;
  if (e.defaultPrevented) return; // ein Spiel hat die Taste schon verwendet
  const t = e.target;
  // In Textfeldern links/rechts zum Bearbeiten lassen
  if (t && /INPUT|TEXTAREA/.test(t.tagName) && (dir === 'left' || dir === 'right') && t.type !== 'checkbox' && t.type !== 'radio') return;
  if (moveFocus(dir)) e.preventDefault();
});

/** Nach jedem Bildschirmwechsel auf dem Fernseher etwas Sinnvolles fokussieren. */
function tvAutoFocus() {
  if (!document.documentElement.classList.contains('tv')) return;
  setTimeout(() => {
    if (document.activeElement && document.activeElement !== document.body && !document.activeElement.closest('[hidden]')) return;
    const pick = screen === 'player' ? $('#btn-playpause')
      : screen === 'home' ? ($('#video-grid .tile') || $('#btn-open-tasks'))
      : screen === 'tasks' ? ($('.task:not(.done)') || $('.task'))
      : screen === 'games' ? $('.game-card')
      : null;
    const el = pick || visibleFocusables()[0];
    if (el) el.focus({ preventScroll: false });
  }, 60);
}
