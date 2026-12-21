/// <reference path="../pb_data/types.d.ts" />
// Getrennte Zeitkonten: Spiele haben ein eigenes Tageslimit (game_sec = gespielt, extra_game_min = Extra-Minuten der Eltern).
migrate((app) => {
  const c = app.findCollectionByNameOrId("usage");
  c.fields.add(new NumberField({ name: "game_sec", min: 0, onlyInt: true }));
  c.fields.add(new NumberField({ name: "extra_game_min", onlyInt: true }));
  app.save(c);
}, (app) => {
  const c = app.findCollectionByNameOrId("usage");
  c.fields.removeByName("game_sec");
  c.fields.removeByName("extra_game_min");
  app.save(c);
});
