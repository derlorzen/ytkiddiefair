/// <reference path="../pb_data/types.d.ts" />
// Datensicherung je Familie: herunterladen / einspielen, optional automatisch nach Google Drive.
//   KK_GOOGLE_CLIENT_ID, KK_GOOGLE_CLIENT_SECRET  OAuth-Client (Typ „Webanwendung“) aus der Google Cloud Console
//   KK_PUBLIC_URL                                  z. B. https://bruno.lorzen.de (für die Rückleitung nach der Google-Anmeldung)

// Status für den Elternbereich
routerAdd("GET", "/api/kk/backup/status", (e) => {
  const B = require(`${__hooks}/kk_backup.js`);
  return e.json(200, B.status(B.ownerOf(e.auth)));
}, $apis.requireAuth("users"));

// Sicherung herunterladen (auch weitere Eltern)
routerAdd("GET", "/api/kk/backup", (e) => {
  const B = require(`${__hooks}/kk_backup.js`);
  const text = B.exportFamily(B.ownerOf(e.auth));
  e.response.header().set("Content-Disposition", 'attachment; filename="kinderkino-sicherung-' + new Date().toISOString().slice(0, 10) + '.json"');
  e.response.header().set("Cache-Control", "no-store");
  return e.blob(200, "application/json", toBytes(text));
}, $apis.requireAuth("users"));

// Sicherung einspielen (nur Hauptkonto). Body: die Sicherungsdatei als JSON.
routerAdd("POST", "/api/kk/restore", (e) => {
  const B = require(`${__hooks}/kk_backup.js`);
  const owner = B.requireMain(e.auth);
  const raw = toString(e.request.body);
  const counts = B.importFamily(owner, raw);
  return e.json(200, { ok: true, counts: counts });
}, $apis.requireAuth("users"), $apis.bodyLimit(200 << 20));

// --- Google Drive ---
routerAdd("POST", "/api/kk/gdrive/start", (e) => {
  const B = require(`${__hooks}/kk_backup.js`);
  const owner = B.requireMain(e.auth);
  if (!B.gdConfigured()) throw new BadRequestError("Google Drive ist auf diesem Server nicht eingerichtet.");
  const g = B.gd();
  const base = ($os.getenv("KK_PUBLIC_URL") || ("https://" + e.request.host)).replace(/\/$/, "");
  const state = $security.randomString(32);
  $app.store().set("kk-gd-" + state, { uid: owner, until: Date.now() + 15 * 60 * 1000, back: base });
  const url = g.authUrl + "?" + B.form({
    client_id: g.id, redirect_uri: base + "/api/kk/gdrive/callback", response_type: "code",
    scope: "https://www.googleapis.com/auth/drive.file openid email", access_type: "offline", prompt: "consent",
    include_granted_scopes: "true", state: state,
  });
  return e.json(200, { url: url });
}, $apis.requireAuth("users"));

routerAdd("GET", "/api/kk/gdrive/callback", (e) => {
  const B = require(`${__hooks}/kk_backup.js`);
  const q = e.request.url.query();
  const state = String(q.get("state") || "");
  const st = state ? $app.store().get("kk-gd-" + state) : null;
  if (state) $app.store().remove("kk-gd-" + state);
  const back = (st && st.back) || "";
  if (!st || st.until < Date.now()) return e.redirect(302, back + "/?gdrive=expired#parent");
  if (q.get("error") || !q.get("code")) return e.redirect(302, back + "/?gdrive=cancel#parent");
  const g = B.gd();
  const res = $http.send({ url: g.tokenUrl, method: "POST", timeout: 30, headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: B.form({ code: q.get("code"), client_id: g.id, client_secret: g.secret, redirect_uri: back + "/api/kk/gdrive/callback", grant_type: "authorization_code" }) });
  if (res.statusCode !== 200 || !res.json || !res.json.refresh_token) {
    console.log("Google-Token fehlgeschlagen", res.statusCode, toString(res.body).slice(0, 300));
    return e.redirect(302, back + "/?gdrive=error#parent");
  }
  let email = "";
  try {
    let p = String(res.json.id_token || "").split(".")[1] || "";
    p = p.replace(/-/g, "+").replace(/_/g, "/"); while (p.length % 4) p += "=";
    if (/^[A-Za-z0-9+/=]+$/.test(p)) email = JSON.parse(toString($os.cmd("sh", "-c", 'printf %s "$0" | base64 -d', p).output())).email || "";
  } catch (_) {}
  let cfg = B.cfgOf(st.uid);
  if (!cfg) { cfg = new Record($app.findCollectionByNameOrId("kk_backup")); cfg.set("owner", st.uid); }
  cfg.set("refresh", res.json.refresh_token); cfg.set("auto", true); cfg.set("email", email); cfg.set("last_msg", "");
  $app.save(cfg);
  try { B.backupToDrive(cfg); } catch (err) { console.log("Erste Drive-Sicherung fehlgeschlagen", err); }
  return e.redirect(302, back + "/?gdrive=ok#parent");
});

routerAdd("POST", "/api/kk/gdrive/now", (e) => {
  const B = require(`${__hooks}/kk_backup.js`);
  const cfg = B.cfgOf(B.requireMain(e.auth));
  if (!cfg || !cfg.getString("refresh")) throw new BadRequestError("Google Drive ist nicht verbunden.");
  try { B.backupToDrive(cfg); } catch (err) { throw new BadRequestError(String(err.message || err)); }
  return e.json(200, B.status(cfg.getString("owner")));
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/kk/gdrive/auto", (e) => {
  const B = require(`${__hooks}/kk_backup.js`);
  const cfg = B.cfgOf(B.requireMain(e.auth));
  if (!cfg) throw new BadRequestError("Google Drive ist nicht verbunden.");
  cfg.set("auto", !!(e.requestInfo().body || {}).auto); $app.save(cfg);
  return e.json(200, B.status(cfg.getString("owner")));
}, $apis.requireAuth("users"));

routerAdd("GET", "/api/kk/gdrive/list", (e) => {
  const B = require(`${__hooks}/kk_backup.js`);
  const cfg = B.cfgOf(B.requireMain(e.auth));
  if (!cfg || !cfg.getString("refresh")) throw new BadRequestError("Google Drive ist nicht verbunden.");
  try {
    const token = B.accessToken(cfg);
    const files = B.listDrive(token, B.ensureFolder(token, cfg));
    return e.json(200, { files: files.map((f) => ({ id: f.id, name: f.name, size: Number(f.size || 0), created: f.createdTime })) });
  } catch (err) { throw new BadRequestError(String(err.message || err)); }
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/kk/gdrive/restore", (e) => {
  const B = require(`${__hooks}/kk_backup.js`);
  const owner = B.requireMain(e.auth);
  const cfg = B.cfgOf(owner);
  const id = String((e.requestInfo().body || {}).id || "");
  if (!cfg || !cfg.getString("refresh")) throw new BadRequestError("Google Drive ist nicht verbunden.");
  if (!/^[A-Za-z0-9_-]{5,200}$/.test(id)) throw new BadRequestError("Unbekannte Sicherung.");
  let text;
  try {
    const token = B.accessToken(cfg);
    const r = B.gapi(token, "GET", "/drive/v3/files/" + id + "?alt=media");
    if (r.statusCode !== 200) throw new Error("Sicherung nicht abrufbar (" + r.statusCode + ")");
    text = toString(r.body);
  } catch (err) { throw new BadRequestError(String(err.message || err)); }
  return e.json(200, { ok: true, counts: B.importFamily(owner, text) });
}, $apis.requireAuth("users"));

routerAdd("POST", "/api/kk/gdrive/disconnect", (e) => {
  const B = require(`${__hooks}/kk_backup.js`);
  const cfg = B.cfgOf(B.requireMain(e.auth));
  if (cfg) {
    try { $http.send({ url: "https://oauth2.googleapis.com/revoke?token=" + encodeURIComponent(cfg.getString("refresh")), method: "POST", timeout: 15 }); } catch (_) {}
    $app.delete(cfg);
  }
  return e.json(200, B.status(e.auth.id));
}, $apis.requireAuth("users"));

// Jede Nacht: automatische Sicherung aller verbundenen Familien
cronAdd("kk_backup_daily", "23 3 * * *", () => {
  const B = require(`${__hooks}/kk_backup.js`);
  if (!B.gdConfigured()) return;
  const all = $app.findRecordsByFilter("kk_backup", "auto = true && refresh != ''", "", 0, 0);
  for (const cfg of all) {
    try { B.backupToDrive(cfg); } catch (err) { console.log("Drive-Sicherung fehlgeschlagen", cfg.getString("owner"), err); }
  }
});
