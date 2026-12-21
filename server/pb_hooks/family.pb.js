/// <reference path="../pb_data/types.d.ts" />
// Familienzugang: Einladungscode erstellen, mit Code beitreten, Eltern der Familie anzeigen/entfernen.
// (Hook-Handler laufen isoliert – Hilfsfunktionen deshalb innerhalb der Handler.)

// Hauptkonto erstellt einen Code (24 h gültig, ein Code pro Familie)
routerAdd("POST", "/api/kk/invite", (e) => {
  const me = e.auth;
  if (me.getString("family_owner")) throw new ForbiddenError("Nur das Hauptkonto kann einladen.");
  const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const old = $app.findRecordsByFilter("invites", "owner = {:o}", "", 50, 0, { o: me.id });
  for (const r of old) $app.delete(r);
  const col = $app.findCollectionByNameOrId("invites");
  let code = "";
  for (let tries = 0; tries < 5; tries++) {
    code = "";
    for (let i = 0; i < 6; i++) code += ABC[Math.floor(Math.random() * ABC.length)];
    try { $app.findFirstRecordByData("invites", "code", code); } catch (_) { break; }
  }
  const rec = new Record(col);
  rec.set("owner", me.id);
  rec.set("code", code);
  const exp = new Date(Date.now() + 24 * 3600 * 1000);
  rec.set("expires", exp.toISOString().replace("T", " "));
  $app.save(rec);
  return e.json(200, { code: code, expires: exp.toISOString() });
}, $apis.requireAuth("users"));

// Beitreten: neues Konto mit Code anlegen (ohne Anmeldung) oder angemeldetes Konto verbinden
routerAdd("POST", "/api/kk/join", (e) => {
  const ip = e.realIP();
  const key = "kk-join-" + ip;
  const fails = $app.store().get(key) || { n: 0, until: 0 };
  if (fails.n >= 10 && fails.until > Date.now()) throw new TooManyRequestsError("Zu viele Versuche – bitte in einer Stunde erneut.");

  const body = e.requestInfo().body || {};
  const code = String(body.code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  let inv = null;
  try { inv = $app.findFirstRecordByData("invites", "code", code); } catch (_) {}
  if (!inv || new Date(inv.getString("expires").replace(" ", "T")).getTime() < Date.now()) {
    const n = fails.until > Date.now() ? fails.n + 1 : 1;
    $app.store().set(key, { n: n, until: Date.now() + 3600 * 1000 });
    throw new BadRequestError("Der Code stimmt nicht oder ist abgelaufen.");
  }
  const ownerId = inv.getString("owner");
  const name = String(body.name || "").trim().slice(0, 40);

  let user = null;
  if (e.auth) {
    user = e.auth;
    if (user.id === ownerId) throw new BadRequestError("Das ist schon dein eigenes Konto.");
    const members = $app.findRecordsByFilter("users", "family_owner = {:o}", "", 1, 0, { o: user.id });
    if (members.length) throw new BadRequestError("Dieses Konto ist selbst Hauptkonto einer Familie mit weiteren Eltern.");
  } else {
    const email = String(body.email || "").trim();
    const pw = String(body.password || "");
    if (!email || pw.length < 8) throw new BadRequestError("Bitte E-Mail und ein Passwort mit mindestens 8 Zeichen angeben.");
    try { $app.findAuthRecordByEmail("users", email); throw new BadRequestError("Zu dieser E-Mail gibt es schon ein Konto – bitte erst anmelden, dann den Code eingeben."); }
    catch (err) { if (err instanceof BadRequestError) throw err; }
    user = new Record($app.findCollectionByNameOrId("users"));
    user.setEmail(email);
    user.setPassword(pw);
  }
  user.set("family_owner", ownerId);
  if (name) user.set("name", name);
  $app.save(user);
  $app.delete(inv);
  return e.json(200, { ok: true });
});

// Eltern dieser Familie
routerAdd("GET", "/api/kk/family", (e) => {
  const me = e.auth;
  const ownerId = me.getString("family_owner") || me.id;
  const out = [];
  const owner = $app.findRecordById("users", ownerId);
  out.push({ id: owner.id, email: owner.email(), name: owner.getString("name"), main: true });
  for (const u of $app.findRecordsByFilter("users", "family_owner = {:o}", "created", 20, 0, { o: ownerId })) {
    out.push({ id: u.id, email: u.email(), name: u.getString("name"), main: false });
  }
  let invite = null;
  if (!me.getString("family_owner")) {
    const inv = $app.findRecordsByFilter("invites", "owner = {:o}", "-created", 1, 0, { o: me.id });
    if (inv.length && new Date(inv[0].getString("expires").replace(" ", "T")).getTime() > Date.now()) {
      invite = { code: inv[0].getString("code"), expires: inv[0].getString("expires") };
    }
  }
  return e.json(200, { me: me.id, members: out, invite: invite });
}, $apis.requireAuth("users"));

// Elternteil entfernen (Hauptkonto) oder selbst austreten
routerAdd("POST", "/api/kk/family/remove", (e) => {
  const me = e.auth;
  const id = String((e.requestInfo().body || {}).id || "");
  const u = $app.findRecordById("users", id);
  const allowed = (u.getString("family_owner") === me.id) || (u.id === me.id && u.getString("family_owner"));
  if (!allowed) throw new ForbiddenError("Nicht erlaubt.");
  u.set("family_owner", "");
  $app.save(u);
  return e.json(200, { ok: true });
}, $apis.requireAuth("users"));
