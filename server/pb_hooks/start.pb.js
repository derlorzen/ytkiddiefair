/// <reference path="../pb_data/types.d.ts" />
// Weitere Familien: Startlinks, Kanal-Vorlage, Anbieterangaben (Einzelheiten in kk_start.js)

// Kanäle, mit denen eine neue Familie beginnt
routerAdd("GET", "/api/kk/vorlage", (e) => {
  const S = require(`${__hooks}/kk_start.js`), o = S.operator(), t = o && S.json(o, "template");
  return e.json(200, t || { sources: [], hiddenVideos: {}, hideShorts: true });
}, $apis.requireAuth("users"));

// Anbieterangaben für Impressum und Datenschutz (öffentlich)
routerAdd("GET", "/api/kk/legal", (e) => {
  const o = require(`${__hooks}/kk_start.js`).operator();
  return e.json(200, { imprint: o ? o.getString("imprint") : "" });
});

routerAdd("GET", "/api/kk/operator", (e) => {
  const S = require(`${__hooks}/kk_start.js`);
  if (!S.isOperator(e.auth)) throw new ForbiddenError("Das kann nur der Betreiber.");
  return e.json(200, S.overview(S.operator()));
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/kk/operator", (e) => {
  const S = require(`${__hooks}/kk_start.js`);
  if (!S.isOperator(e.auth)) throw new ForbiddenError("Das kann nur der Betreiber.");
  const b = e.requestInfo().body || {}, o = S.operator();
  if (b.do === "template") {
    const t = S.channelsOf(e.auth.id);
    if (!t.sources.length) throw new BadRequestError("Es ist kein Kanal freigegeben.");
    o.set("template", t); $app.save(o);
  } else if (b.do === "imprint") {
    o.set("imprint", String(b.text || "").trim().slice(0, 2000)); $app.save(o);
  } else if (b.do === "start") {
    if (o.getString("imprint").length < 20) throw new BadRequestError("Bitte zuerst die Anbieterangaben eintragen.");
    const max = Math.min(100, Math.max(1, parseInt(b.max, 10) || 5)), days = Math.min(60, Math.max(1, parseInt(b.days, 10) || 14));
    const r = new Record($app.findCollectionByNameOrId("kk_startcodes"));
    r.set("code", $security.randomStringWithAlphabet(8, "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"));
    r.set("uses", 0); r.set("max", max); r.set("expires", new Date(Date.now() + days * 24 * 3600 * 1000).toISOString().replace("T", " "));
    $app.save(r);
  } else if (b.do === "stop") {
    $app.delete($app.findFirstRecordByData("kk_startcodes", "code", String(b.code || "")));
  } else throw new BadRequestError("Unbekannt.");
  return e.json(200, S.overview(S.operator()));
}, $apis.requireAuth("users"));

// Frischer Server: Das erste Elternkonto ist der Betreiber
onRecordAfterCreateSuccess((e) => {
  const S = require(`${__hooks}/kk_start.js`);
  if (!S.operator() && !e.record.getString("family_owner")) {
    const r = new Record($app.findCollectionByNameOrId("kk_operator")); r.set("owner", e.record.id); $app.save(r);
  }
  e.next();
}, "users");

// Speicher begrenzen: höchstens 150 Aufnahmen und Bilder je Familie
onRecordCreateRequest((e) => {
  if (!e.hasSuperuserAuth() && $app.countRecords("clips", $dbx.hashExp({ owner: e.record.getString("owner") })) >= 150) throw new BadRequestError("Es sind schon 150 Aufnahmen und Bilder gespeichert. Bitte erst alte löschen.");
  e.next();
}, "clips");
