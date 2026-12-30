/// <reference path="../pb_data/types.d.ts" />
// Die App-Datei trägt die Version im Namen (kinderkino-1.2.apk). Ältere Adressen liefern bewusst
// nichts mehr aus (sonst käme die Web-App als HTML zurück und würde als „App“ heruntergeladen).
routerAdd("GET", "/kinderkino.apk", (e) => e.string(404, "Diese Adresse gibt es nicht mehr. Die aktuelle App findest du im Elternbereich von Kinderkino."));
routerAdd("GET", "/kinderkino-1.0.apk", (e) => e.string(404, "Diese Adresse gibt es nicht mehr. Die aktuelle App findest du im Elternbereich von Kinderkino."));
routerAdd("GET", "/kinderkino-1.1.apk", (e) => e.string(404, "Diese Adresse gibt es nicht mehr. Die aktuelle App findest du im Elternbereich von Kinderkino."));
routerAdd("GET", "/kinderkino-1.2.apk", (e) => e.string(404, "Diese Adresse gibt es nicht mehr. Die aktuelle App findest du im Elternbereich von Kinderkino."));
routerAdd("GET", "/kinderkino-1.3.apk", (e) => e.string(404, "Diese Adresse gibt es nicht mehr. Die aktuelle App findest du im Elternbereich von Kinderkino."));
routerAdd("GET", "/kinderkino-1.4.apk", (e) => e.string(404, "Diese Adresse gibt es nicht mehr. Die aktuelle App findest du im Elternbereich von Kinderkino."));
// Kurz gab es eine eigene Datei für Freunde: weiter zur gemeinsamen App
routerAdd("GET", "/kinderkino-freunde-1.5.apk", (e) => e.redirect(302, "/kinderkino-1.5.apk"));
