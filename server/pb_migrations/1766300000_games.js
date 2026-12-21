/// <reference path="../pb_data/types.d.ts" />
// Kinderkino: Spielstände (Sterne je Level), damit sie auf allen Geräten gleich sind.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const own = "owner = @request.auth.id";
  app.save(new Collection({
    type: "base", name: "progress",
    listRule: own, viewRule: own, deleteRule: own,
    createRule: "@request.auth.id != '' && @request.body.owner = @request.auth.id",
    updateRule: own + " && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)",
    fields: [
      { name: "owner", type: "relation", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true },
      { name: "game", type: "text", required: true, max: 30 },
      { name: "data", type: "json", maxSize: 100000 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_progress_owner_game ON progress (owner, game)"],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("progress")); } catch (_) { /* fehlt schon */ }
});
