/// <reference path="../pb_data/types.d.ts" />
// Die App-Datei trägt die Version im Namen (kinderkino-1.1.apk). Die alte Adresse ohne Version
// liefert bewusst nichts mehr aus (sonst käme die Web-App als HTML zurück).
routerAdd("GET", "/kinderkino.apk", (e) => {
  return e.string(404, "Diese Adresse gibt es nicht mehr. Die aktuelle App findest du im Elternbereich von Kinderkino.");
});
