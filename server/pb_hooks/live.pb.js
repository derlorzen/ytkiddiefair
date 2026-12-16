/// <reference path="../pb_data/types.d.ts" />
// Kamera/Sprechen: Verbindungsserver (STUN/TURN) für WebRTC und Aufräumen alter Daten.
//
// Im gleichen WLAN reicht STUN. Sind Eltern unterwegs (Mobilfunk), braucht es oft einen TURN-Server:
//   KK_TURN_URLS  = turn:turn.example.de:3478,turns:turn.example.de:5349   (kommagetrennt)
//   KK_TURN_USER / KK_TURN_PASS
// oder Cloudflare Realtime TURN (kostenloses Kontingent):
//   KK_CF_TURN_KEY_ID / KK_CF_TURN_TOKEN

routerAdd("GET", "/api/kk/ice", (e) => {
  const servers = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }];

  const cfId = $os.getenv("KK_CF_TURN_KEY_ID");
  const cfToken = $os.getenv("KK_CF_TURN_TOKEN");
  if (cfId && cfToken) {
    const hit = $app.store().get("kk-cf-turn");
    if (hit && hit.until > Date.now()) {
      servers.push(hit.server);
    } else {
      try {
        const res = $http.send({
          url: "https://rtc.live.cloudflare.com/v1/turn/keys/" + cfId + "/credentials/generate-ice-servers",
          method: "POST",
          headers: { "Authorization": "Bearer " + cfToken, "Content-Type": "application/json" },
          body: JSON.stringify({ ttl: 86400 }),
          timeout: 10,
        });
        const list = res.json && res.json.iceServers;
        const turn = Array.isArray(list) ? list.find((s) => s.username) : null;
        if (turn) {
          $app.store().set("kk-cf-turn", { until: Date.now() + 12 * 3600 * 1000, server: turn });
          servers.push(turn);
        }
      } catch (err) { console.log("TURN (Cloudflare) nicht erreichbar:", err); }
    }
  }

  const urls = ($os.getenv("KK_TURN_URLS") || "").split(",").map((s) => s.trim()).filter((s) => s);
  if (urls.length) servers.push({ urls: urls, username: $os.getenv("KK_TURN_USER"), credential: $os.getenv("KK_TURN_PASS") });

  return e.json(200, { iceServers: servers });
}, $apis.requireAuth("users"));

// Alle 5 Minuten: alte Verbindungs-Nachrichten löschen, Verlauf nach 180 Tagen
cronAdd("kk_cleanup", "*/5 * * * *", () => {
  const stamp = (ms) => new Date(Date.now() - ms).toISOString().replace("T", " ");
  const purge = (col, filter, params) => {
    try {
      const rows = $app.findRecordsByFilter(col, filter, "", 500, 0, params);
      for (const r of rows) $app.delete(r);
    } catch (err) { console.log("Aufräumen", col, err); }
  };
  purge("signals", "created < {:t}", { t: stamp(10 * 60 * 1000) });
  purge("watchlog", "created < {:t}", { t: stamp(180 * 24 * 3600 * 1000) });
});
