/// <reference path="../pb_data/types.d.ts" />
// Kinderkino für weitere Familien: Betreiber (erstes Elternkonto), Kanal-Vorlage, Startlinks, Schutz vor Massenanfragen.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const closed = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null };   // nur der Server
  const op = new Collection({
    type: "base", name: "kk_operator", ...closed,
    fields: [
      { name: "owner", type: "relation", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: false },
      { name: "template", type: "json", maxSize: 1000000 },   // { at, sources, hiddenVideos, hideShorts }
      { name: "imprint", type: "text", max: 2000 },
    ],
  });
  app.save(op);
  app.save(new Collection({
    type: "base", name: "kk_startcodes", ...closed,
    fields: [
      { name: "code", type: "text", required: true, max: 12 },
      { name: "uses", type: "number", min: 0, onlyInt: true },
      { name: "max", type: "number", min: 1, onlyInt: true },
      { name: "expires", type: "date", required: true },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_kk_startcodes_code ON kk_startcodes (code)"],
  }));

  // Betreiber ist die älteste Familie mit Kanälen; ihre Kanäle werden zur Vorlage (ohne Schlüssel, Playlists, Einzelvideos)
  let owner = "", template = null;
  for (const f of app.findRecordsByFilter("families", "id != ''", "created", 0, 0)) {
    let s = {}; try { s = JSON.parse(f.getString("settings")) || {}; } catch (_) {}
    const src = (s.sources || []).filter((x) => x && x.type === "channel" && x.enabled !== false)
      .map((x) => ({ key: String(x.key), type: "channel", id: String(x.id), title: String(x.title || ""), thumb: String(x.thumb || ""), enabled: true }));
    if (!src.length) continue;
    owner = f.getString("owner"); template = { at: new Date().toISOString(), sources: src, hiddenVideos: s.hiddenVideos || {}, hideShorts: s.hideShorts !== false };
    break;
  }
  if (!owner) { const u = app.findRecordsByFilter("users", "family_owner = ''", "created", 1, 0); if (u.length) owner = u[0].id; }
  if (owner) { const r = new Record(op); r.set("owner", owner); r.set("template", template); app.save(r); }

  // Echte Besucher-Adresse vom Proxy (der letzte Eintrag, den der Proxy selbst anhängt) und Anfragen begrenzen
  const s = app.settings();
  unmarshal({
    trustedProxy: { headers: ["X-Forwarded-For"], useLeftmostIP: false },
    rateLimits: {
      enabled: $os.getenv("KK_RATE_LIMITS") !== "0",
      rules: [
        { label: "*:authWithPassword", duration: 60, maxRequests: 20 },
        { label: "*:requestPasswordReset", duration: 3600, maxRequests: 10 },
        { label: "users:create", duration: 3600, maxRequests: 20 },
        { label: "/api/kk/tts", duration: 10, maxRequests: 150 },
        { label: "/api/kk/yt/", duration: 60, maxRequests: 400 },
        { label: "/api/kk/restore", duration: 600, maxRequests: 10 },
        { label: "/api/", duration: 10, maxRequests: 600 },
      ],
    },
  }, s);
  app.save(s);
}, (app) => {
  for (const n of ["kk_startcodes", "kk_operator"]) try { app.delete(app.findCollectionByNameOrId(n)); } catch (_) {}
  const s = app.settings(); unmarshal({ rateLimits: { enabled: false }, trustedProxy: { headers: [] } }, s); app.save(s);
});
