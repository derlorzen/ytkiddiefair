/// <reference path="../pb_data/types.d.ts" />
// Fernsteuerung (Pause/Weiter) über die kurzlebigen Signale
migrate((app) => {
  const c = app.findCollectionByNameOrId("signals");
  const f = c.fields.getByName("kind");
  f.values = ["offer", "answer", "hangup", "busy", "control"];
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("signals");
  const f = c.fields.getByName("kind");
  f.values = ["offer", "answer", "hangup", "busy"];
  app.save(c);
});
