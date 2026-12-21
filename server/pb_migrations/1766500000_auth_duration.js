/// <reference path="../pb_data/types.d.ts" />
// Kinder-Tablets und Fire-TV-Geräte laufen oft wochenlang ohne Neuanmeldung.
// Die Anmeldung gilt deshalb ein Jahr (die App verlängert sie zusätzlich regelmäßig).
migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.authToken.duration = 31536000;
  app.save(users);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.authToken.duration = 604800;
  app.save(users);
});
