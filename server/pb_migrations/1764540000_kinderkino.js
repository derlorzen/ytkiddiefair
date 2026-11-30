/// <reference path="../pb_data/types.d.ts" />
// Kinderkino: Familien-Einstellungen, Zeitkonto pro Gerät und erledigte Aufgaben.
// Jeder Datensatz gehört genau einem Elternkonto (owner) und ist nur für dieses sichtbar.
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

  app.save(new Collection({
    type: "base", name: "families", ...rules,
    fields: [ownerField, { name: "settings", type: "json", maxSize: 5000000 }, ...stamps],
    indexes: ["CREATE UNIQUE INDEX idx_families_owner ON families (owner)"],
  }));

  app.save(new Collection({
    type: "base", name: "usage", ...rules,
    fields: [
      ownerField,
      { name: "day", type: "text", required: true, max: 10 },
      { name: "device", type: "text", required: true, max: 40 },
      { name: "used_sec", type: "number", min: 0, onlyInt: true },
      { name: "extra_min", type: "number", onlyInt: true },
      ...stamps,
    ],
    indexes: ["CREATE UNIQUE INDEX idx_usage_owner_day_device ON usage (owner, day, device)"],
  }));

  app.save(new Collection({
    type: "base", name: "completions", ...rules,
    fields: [
      ownerField,
      { name: "day", type: "text", required: true, max: 10 },
      { name: "task_id", type: "text", required: true, max: 40 },
      { name: "title", type: "text", max: 100 },
      { name: "emoji", type: "text", max: 16 },
      { name: "minutes", type: "number", min: 0, onlyInt: true },
      { name: "status", type: "select", required: true, maxSelect: 1, values: ["pending", "approved", "rejected"] },
      { name: "via", type: "select", maxSelect: 1, values: ["pin", "remote"] },
      { name: "device", type: "text", max: 40 },
      ...stamps,
    ],
    indexes: ["CREATE INDEX idx_completions_owner_day ON completions (owner, day)"],
  }));
}, (app) => {
  for (const name of ["completions", "usage", "families"]) {
    try { app.delete(app.findCollectionByNameOrId(name)); } catch (_) { /* fehlt schon */ }
  }
});
