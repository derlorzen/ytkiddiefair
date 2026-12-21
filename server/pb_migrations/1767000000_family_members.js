/// <reference path="../pb_data/types.d.ts" />
// Mehrere Eltern pro Familie: Ein zweites Elternkonto wird per Einladungscode mit dem
// Hauptkonto verbunden (users.family_owner). Alle Familien-Datensätze gehören weiter dem
// Hauptkonto (owner); verbundene Eltern dürfen sie genauso lesen und ändern.
const COLS = ["families", "usage", "completions", "devices", "watchlog", "signals", "progress"];
const OWN = "(owner = @request.auth.id || (@request.auth.family_owner != '' && owner = @request.auth.family_owner))";
const BODY_OWNER = "((@request.auth.family_owner = '' && @request.body.owner = @request.auth.id) || (@request.auth.family_owner != '' && @request.body.owner = @request.auth.family_owner))";

migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.fields.add(new RelationField({ name: "family_owner", collectionId: users.id, maxSelect: 1, cascadeDelete: false }));
  // family_owner darf nur der Server setzen (Einladung), nie das Konto selbst
  users.createRule = "@request.body.family_owner:isset = false";
  users.updateRule = "id = @request.auth.id && @request.body.family_owner:isset = false";
  app.save(users);

  for (const name of COLS) {
    const c = app.findCollectionByNameOrId(name);
    c.listRule = OWN;
    c.viewRule = OWN;
    c.deleteRule = OWN;
    c.createRule = "@request.auth.id != '' && " + BODY_OWNER;
    c.updateRule = OWN + " && (@request.body.owner:isset = false || " + BODY_OWNER + ")";
    app.save(c);
  }

  // Wer hat eine Aufgabe bestätigt?
  const comp = app.findCollectionByNameOrId("completions");
  comp.fields.add(new TextField({ name: "by", max: 60 }));
  app.save(comp);

  // Einladungscodes: nur der Server liest und schreibt sie (keine API-Regeln)
  app.save(new Collection({
    type: "base", name: "invites",
    listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null,
    fields: [
      { name: "owner", type: "relation", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true },
      { name: "code", type: "text", required: true, max: 12 },
      { name: "expires", type: "date", required: true },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    ],
    indexes: ["CREATE UNIQUE INDEX idx_invites_code ON invites (code)"],
  }));
}, (app) => {
  const own = "owner = @request.auth.id";
  for (const name of COLS) {
    const c = app.findCollectionByNameOrId(name);
    c.listRule = own; c.viewRule = own; c.deleteRule = own;
    c.createRule = "@request.auth.id != '' && @request.body.owner = @request.auth.id";
    c.updateRule = own + " && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)";
    app.save(c);
  }
  const comp = app.findCollectionByNameOrId("completions");
  comp.fields.removeByName("by"); app.save(comp);
  try { app.delete(app.findCollectionByNameOrId("invites")); } catch (_) {}
  const users = app.findCollectionByNameOrId("users");
  users.fields.removeByName("family_owner");
  users.createRule = ""; users.updateRule = "id = @request.auth.id";
  app.save(users);
});
