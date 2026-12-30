/* Service Worker: App offline startbar machen, Vorschaubilder zwischenspeichern. */
const VERSION = 'kk-v54';
const SHELL = ['./', 'index.html', 'styles.css', 'games.css', 'config.js', 'vendor/pocketbase.umd.js', 'js/core.js', 'js/youtube.js', 'js/kid.js', 'js/sync.js', 'js/native.js', 'js/live.js', 'js/suggestions.js', 'js/start.js', 'js/parent.js', 'recht.html', 'js/recht.js', 'js/games/kit.js', 'js/games/robo.js', 'js/games/zahlen.js', 'js/games/buchstaben.js', 'js/games/klotz.js', 'js/games/bruno.js', 'js/games/eule.js', 'js/games/merkzug.js', 'js/games/logik.js', 'js/games/ruhe.js', 'js/games/malen-motive.js', 'js/games/malen.js', 'js/games/puzzle.js', 'js/games/spuren.js', 'js/games/memory-bilder.js', 'js/games/memory.js', 'js/games/knobeln.js', 'js/games/parken.js', 'js/games/geduld.js', 'js/games/gefuehle.js', 'js/games/insel-bilder.js', 'js/games/insel.js', 'vendor/pixi-legacy.min.js', 'assets/games/bruno/atlas.json', 'assets/games/bruno/atlas.webp', 'assets/games/klotz/atlas.json', 'assets/games/klotz/atlas.webp', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];
const THUMBS = 'kk-thumbs';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== THUMBS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function trim(cacheName, max) {
  const c = await caches.open(cacheName); const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  // Eigene Dateien: erst Netz (für Updates), sonst Cache
  // PocketBase-API, Echtzeit-Verbindung und Admin-Oberfläche nie über den Cache
  // ebenso die App-Datei (APK): immer frisch vom Server, nie im Cache
  if (url.origin === location.origin && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_/') || url.pathname.endsWith('.apk'))) return;

  if (url.origin === location.origin) {
    e.respondWith(fetch(e.request).then((r) => {
      const copy = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
    return;
  }

  // Vorschaubilder: aus dem Cache, wenn vorhanden
  if (url.hostname === 'i.ytimg.com') {
    e.respondWith(caches.open(THUMBS).then(async (c) => {
      const hit = await c.match(e.request); if (hit) return hit;
      const r = await fetch(e.request); c.put(e.request, r.clone()); trim(THUMBS, 400); return r;
    }));
  }
});
