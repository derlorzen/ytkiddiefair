/// <reference path="../pb_data/types.d.ts" />
// Aufnahme-Ecke: kurze Video- oder Sprachclips der Eltern („Super gemacht!“), die im Spiel abgespielt werden.
// Die Dateien sind geschützt (protected): abrufbar nur mit Anmeldung in derselben Familie.
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  const OWN = "(owner = @request.auth.id || (@request.auth.family_owner != '' && owner = @request.auth.family_owner))";
  const BODY_OWNER = "((@request.auth.family_owner = '' && @request.body.owner = @request.auth.id) || (@request.auth.family_owner != '' && @request.body.owner = @request.auth.family_owner))";
  app.save(new Collection({
    type: "base", name: "clips",
    listRule: OWN, viewRule: OWN, deleteRule: OWN,
    createRule: "@request.auth.id != '' && " + BODY_OWNER,
    updateRule: OWN + " && (@request.body.owner:isset = false || " + BODY_OWNER + ")",
    fields: [
      { name: "owner", type: "relation", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true },
      { name: "cat", type: "text", required: true, max: 20 },
      { name: "text", type: "text", max: 120 },
      { name: "by", type: "text", max: 60 },
      { name: "kind", type: "select", required: true, maxSelect: 1, values: ["video", "audio"] },
      { name: "file", type: "file", required: true, maxSelect: 1, maxSize: 20971520, protected: true },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    ],
    indexes: ["CREATE INDEX idx_clips_owner ON clips (owner)"],
  }));
}, (app) => {
  try { app.delete(app.findCollectionByNameOrId("clips")); } catch (_) {}
});
