/// <reference path="../pb_data/types.d.ts" />
// Spielstände: mehr Platz je Spiel (die Dino-Insel wächst über Jahre), vorher 100 KB
migrate((app) => {
  const c = app.findCollectionByNameOrId("progress");
  c.fields.getByName("data").maxSize = 2000000;
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("progress");
  c.fields.getByName("data").maxSize = 100000;
  app.save(c);
});
