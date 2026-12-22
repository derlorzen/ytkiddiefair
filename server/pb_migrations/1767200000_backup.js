/// <reference path="../pb_data/types.d.ts" />
// Datensicherung: Google-Drive-Verbindung je Familie. Keine API-Regeln – nur der Server liest den Zugangsschlüssel.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  app.save(new Collection({
    type: "base", name: "kk_backup",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "owner", type: "relation", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true },
      { name: "refresh", type: "text", hidden: true, max: 2000 },
      { name: "email", type: "text", max: 200 },
      { name: "folder", type: "text", max: 100 },
      { name: "auto", type: "bool" },
      { name: "last_at", type: "date" },
      { name: "last_ok", type: "bool" },
      { name: "last_msg", type: "text", max: 300 },
      { name: "last_size", type: "number" },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_kk_backup_owner ON kk_backup (owner)"],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("kk_backup")); } catch (_) {}
});
