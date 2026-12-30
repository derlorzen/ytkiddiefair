/// <reference path="../pb_data/types.d.ts" />
// Zentraler YouTube-API-Schlüssel: Die App fragt die YouTube Data API über diesen Server ab,
// der Schlüssel (Umgebungsvariable YT_API_KEY) verlässt den Server nie.
// Nur angemeldete Elternkonten dürfen den Proxy nutzen; Antworten werden 30 Minuten zwischengespeichert.

// Für die App: Ist ein zentraler Schlüssel hinterlegt?
routerAdd("GET", "/api/kk/config", (e) => {
  const v = require(`${__hooks}/kk_tts.js`).available();
  const S = require(`${__hooks}/kk_start.js`), o = S.operator();
  return e.json(200, { youtube: !!$os.getenv("YT_API_KEY"), tts: v.ramona || v.chirp, chirp: v.chirp, signup: S.signup(),
    op: S.isOperator(e.auth), opFamily: !!(e.auth && o && S.ownerOf(e.auth) === o.getString("owner")) });
});

routerAdd("GET", "/api/kk/yt/{endpoint}", (e) => {
  const ALLOWED = ["channels", "playlistItems", "playlists", "videos", "search"];
  const key = $os.getenv("YT_API_KEY");
  if (!key) return e.json(503, { error: { message: "Auf dem Server ist kein YouTube-Schlüssel hinterlegt." } });

  const endpoint = e.request.pathValue("endpoint");
  if (ALLOWED.indexOf(endpoint) < 0) return e.json(404, { error: { message: "Unbekannter Endpunkt" } });

  // Parameter übernehmen, aber niemals einen mitgeschickten Schlüssel
  const q = e.request.url.query();
  q.del("key");
  const qs = q.encode();
  const cacheKey = "kk-yt:" + endpoint + "?" + qs;

  const hit = $app.store().get(cacheKey);
  if (hit && hit.until > Date.now()) return e.json(hit.status, hit.body);

  const res = $http.send({
    url: "https://www.googleapis.com/youtube/v3/" + endpoint + "?" + qs + (qs ? "&" : "") + "key=" + encodeURIComponent(key),
    method: "GET",
    timeout: 20,
  });
  let body = res.json;
  if (body === undefined || body === null) body = { error: { message: "Ungültige Antwort von YouTube" } };
  if (res.statusCode === 200) {
    $app.store().set(cacheKey, { until: Date.now() + 30 * 60 * 1000, status: 200, body: body });
  }
  return e.json(res.statusCode, body);
}, $apis.requireAuth("users"));
