/// <reference path="../pb_data/types.d.ts" />
// Kinderkino: Live-Status der Geräte, Verlauf (was wann geschaut wurde) und
// Verbindungsaufbau für Kamera/Sprechen (WebRTC-Signale).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const own = "owner = @request.auth.id";
  const createOwn = "@request.auth.id != '' && @request.body.owner = @request.auth.id";
  const ownerField = { name: "owner", type: "relation", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true };
  const stamps = [
    { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
  ];
  const rules = { listRule: own, viewRule: own, createRule: createOwn, updateRule: own + " && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)", deleteRule: own };

  // Ein Datensatz pro Gerät: Name, Rolle und was gerade passiert
  app.save(new Collection({
    type: "base", name: "devices", ...rules,
    fields: [
      ownerField,
      { name: "device", type: "text", required: true, max: 40 },
      { name: "name", type: "text", max: 60 },
      { name: "role", type: "text", max: 10 },
      { name: "platform", type: "text", max: 40 },
      { name: "seen", type: "date" },
      { name: "status", type: "json", maxSize: 20000 },
      ...stamps,
    ],
    indexes: ["CREATE UNIQUE INDEX idx_devices_owner_device ON devices (owner, device)"],
  }));

  // Verlauf: ein Eintrag pro angesehenem Video
  app.save(new Collection({
    type: "base", name: "watchlog", ...rules,
    fields: [
      ownerField,
      { name: "day", type: "text", required: true, max: 10 },
      { name: "device", type: "text", required: true, max: 40 },
      { name: "video", type: "text", required: true, max: 20 },
      { name: "title", type: "text", max: 200 },
      { name: "src", type: "text", max: 200 },
      { name: "started", type: "date" },
      { name: "seconds", type: "number", min: 0, onlyInt: true },
      ...stamps,
    ],
    indexes: ["CREATE INDEX idx_watchlog_owner_day ON watchlog (owner, day)"],
  }));

  // Kurzlebige Nachrichten für den Verbindungsaufbau (werden nach wenigen Minuten gelöscht)
  app.save(new Collection({
    type: "base", name: "signals", ...rules,
    fields: [
      ownerField,
      { name: "to", type: "text", required: true, max: 40 },
      { name: "from", type: "text", required: true, max: 40 },
      { name: "call", type: "text", required: true, max: 20 },
      { name: "kind", type: "select", required: true, maxSelect: 1, values: ["offer", "answer", "hangup", "busy"] },
      { name: "data", type: "json", maxSize: 200000 },
      ...stamps,
    ],
    indexes: ["CREATE INDEX idx_signals_owner_to ON signals (owner, `to`)"],
  }));
}, (app) => {
  for (const name of ["signals", "watchlog", "devices"]) {
    try { app.delete(app.findCollectionByNameOrId(name)); } catch (_) { /* fehlt schon */ }
  }
});
