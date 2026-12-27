/// <reference path="../pb_data/types.d.ts" />
// Malbuch: eigene Ausmalbilder der Eltern liegen bei den Clips (kind „image“, cat „malbild“)
migrate((app) => {
  const c = app.findCollectionByNameOrId("clips");
  c.fields.getByName("kind").values = ["video", "audio", "image"];
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("clips");
  c.fields.getByName("kind").values = ["video", "audio"];
  app.save(c);
});
