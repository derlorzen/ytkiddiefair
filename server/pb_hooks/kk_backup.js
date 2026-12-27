/// <reference path="../pb_data/types.d.ts" />
// Datensicherung einer Familie (wird von backup.pb.js per require geladen).
// Eine Sicherung ist eine JSON-Datei: alle Familiendaten + die Eltern-Clips (Base64).

const COLS = ["families", "usage", "completions", "watchlog", "progress"];
const SKIP = { id: 1, collectionId: 1, collectionName: 1, created: 1, updated: 1, owner: 1, expand: 1 };

function gd() {
  return {
    id: $os.getenv("KK_GOOGLE_CLIENT_ID"),
    secret: $os.getenv("KK_GOOGLE_CLIENT_SECRET"),
    tokenUrl: $os.getenv("KK_GD_TOKEN_URL") || "https://oauth2.googleapis.com/token",
    authUrl: $os.getenv("KK_GD_AUTH_URL") || "https://accounts.google.com/o/oauth2/v2/auth",
    api: $os.getenv("KK_GD_API") || "https://www.googleapis.com",
  };
}
function gdConfigured() { const g = gd(); return !!(g.id && g.secret); }

function sh(cmd, args) {
  const c = $os.cmd.apply(null, [cmd].concat(args));
  return toString(c.output());
}

function clipPath(rec) {
  return $app.dataDir() + "/storage/" + rec.collection().id + "/" + rec.id + "/" + rec.getString("file");
}

/** Sicherung als JSON-Text bauen. */
function exportFamily(ownerId) {
  const out = { app: "kinderkino", v: 1, created: new Date().toISOString(), data: {}, clips: [] };
  for (const name of COLS) {
    const rows = $app.findRecordsByFilter(name, "owner = {:o}", "created", 0, 0, { o: ownerId });
    out.data[name] = rows.map((r) => {
      const o = JSON.parse(JSON.stringify(r));
      const keep = { id: o.id };
      for (const k in o) if (!SKIP[k]) keep[k] = o[k];
      return keep;
    });
  }
  const clips = $app.findRecordsByFilter("clips", "owner = {:o}", "created", 0, 0, { o: ownerId });
  for (const c of clips) {
    let b64 = "";
    try { b64 = sh("base64", ["-w0", clipPath(c)]).trim(); } catch (err) { console.log("Backup: Clip fehlt", c.id, err); continue; }
    out.clips.push({ id: c.id, cat: c.getString("cat"), text: c.getString("text"), by: c.getString("by"), kind: c.getString("kind"),
      filename: c.getString("file"), data: b64 });
  }
  return JSON.stringify(out);
}

/** Sicherung einspielen: ersetzt alle Familiendaten des Hauptkontos. */
function importFamily(ownerId, text) {
  let b;
  try { b = typeof text === "string" ? JSON.parse(text) : text; } catch (_) { throw new BadRequestError("Die Datei ist keine Kinderkino-Sicherung."); }
  if (!b || b.app !== "kinderkino" || !b.data || typeof b.data !== "object") throw new BadRequestError("Die Datei ist keine Kinderkino-Sicherung.");
  if (b.v > 1) throw new BadRequestError("Diese Sicherung ist von einer neueren Kinderkino-Version.");

  // Clip-Dateien vorab entpacken (außerhalb der Transaktion)
  const tmp = $app.dataDir() + "/restore-" + $security.randomString(8);
  $os.mkdirAll(tmp, 0o700);
  const clipFiles = [];
  try {
    for (const c of (b.clips || [])) {
      if (!c || !c.data || !/^[A-Za-z0-9+/=]+$/.test(c.data)) continue;
      const safe = String(c.filename || "clip.webm").replace(/[^A-Za-z0-9._-]/g, "_").slice(-60) || "clip.webm";
      const p64 = tmp + "/" + clipFiles.length + ".b64", pbin = tmp + "/" + clipFiles.length + "_" + safe;
      $os.writeFile(p64, c.data, 0o600);
      $os.cmd("sh", "-c", 'base64 -d "$0" > "$1"', p64, pbin).output();
      clipFiles.push({ meta: c, path: pbin });
    }

    let counts = {};
    $app.runInTransaction((tx) => {
      for (const name of COLS.concat(["clips"])) {
        for (const r of tx.findRecordsByFilter(name, "owner = {:o}", "", 0, 0, { o: ownerId })) tx.delete(r);
      }
      const free = (name, id) => {
        if (!id || !/^[a-z0-9]{15}$/.test(id)) return false;
        try { tx.findRecordById(name, id); return false; } catch (_) { return true; }
      };
      for (const name of COLS) {
        const col = tx.findCollectionByNameOrId(name);
        const rows = Array.isArray(b.data[name]) ? b.data[name] : [];
        if (name === "families" && rows.length > 1) rows.length = 1;
        counts[name] = 0;
        for (const row of rows) {
          const rec = new Record(col);
          if (free(name, row.id)) rec.set("id", row.id);
          for (const k in row) if (!SKIP[k] && col.fields.getByName(k)) rec.set(k, row[k]);
          rec.set("owner", ownerId);
          tx.save(rec);
          counts[name]++;
        }
      }
      const ccol = tx.findCollectionByNameOrId("clips");
      counts.clips = 0;
      for (const f of clipFiles) {
        // Immer neue ID: PocketBase löscht die Dateien eines gelöschten Eintrags erst nach dem Speichern –
        // bei gleicher ID wäre die neue Datei sonst gleich wieder weg.
        const rec = new Record(ccol);
        rec.set("owner", ownerId);
        rec.set("cat", String(f.meta.cat || "praise").slice(0, 20));
        rec.set("text", String(f.meta.text || "").slice(0, 120));
        rec.set("by", String(f.meta.by || "").slice(0, 60));
        rec.set("kind", ["audio", "image"].includes(f.meta.kind) ? f.meta.kind : "video");
        rec.set("file", $filesystem.fileFromPath(f.path));
        tx.save(rec);
        counts.clips++;
      }
    });
    return counts;
  } finally {
    try { $os.removeAll(tmp); } catch (_) {}
  }
}

/* ---------------- Google Drive ---------------- */

function cfgOf(ownerId) {
  try { return $app.findFirstRecordByFilter("kk_backup", "owner = {:o}", { o: ownerId }); } catch (_) { return null; }
}

function form(obj) { return Object.keys(obj).map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(obj[k])).join("&"); }

function accessToken(cfg) {
  const g = gd();
  const res = $http.send({ url: g.tokenUrl, method: "POST", timeout: 30,
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form({ client_id: g.id, client_secret: g.secret, refresh_token: cfg.getString("refresh"), grant_type: "refresh_token" }) });
  if (res.statusCode !== 200 || !res.json || !res.json.access_token) {
    throw new Error("Google-Anmeldung abgelaufen – bitte Google Drive neu verbinden (" + res.statusCode + ")");
  }
  return res.json.access_token;
}

function gapi(token, method, path, body, headers) {
  const h = Object.assign({ Authorization: "Bearer " + token }, headers || {});
  return $http.send({ url: gd().api + path, method: method, headers: h, body: body || "", timeout: 120 });
}

function ensureFolder(token, cfg) {
  const id = cfg.getString("folder");
  if (id) {
    const r = gapi(token, "GET", "/drive/v3/files/" + id + "?fields=id,trashed");
    if (r.statusCode === 200 && r.json && !r.json.trashed) return id;
  }
  const r = gapi(token, "POST", "/drive/v3/files?fields=id", JSON.stringify({ name: "Kinderkino-Sicherung", mimeType: "application/vnd.google-apps.folder" }),
    { "Content-Type": "application/json" });
  if (r.statusCode !== 200) throw new Error("Ordner konnte nicht angelegt werden (" + r.statusCode + ")");
  cfg.set("folder", r.json.id); $app.save(cfg);
  return r.json.id;
}

function listDrive(token, folder) {
  const q = encodeURIComponent("'" + folder + "' in parents and trashed = false");
  const r = gapi(token, "GET", "/drive/v3/files?q=" + q + "&orderBy=createdTime%20desc&pageSize=100&fields=files(id,name,size,createdTime)");
  if (r.statusCode !== 200) throw new Error("Liste nicht abrufbar (" + r.statusCode + ")");
  return (r.json && r.json.files) || [];
}

/** Sicherung nach Google Drive hochladen; ältere als die 20 neuesten löschen. */
function backupToDrive(cfg) {
  const ownerId = cfg.getString("owner");
  try {
    const token = accessToken(cfg);
    const folder = ensureFolder(token, cfg);
    const text = exportFamily(ownerId);
    const day = new Date().toISOString().slice(0, 16).replace("T", "_").replace(":", "-");
    const boundary = "kk" + $security.randomString(16);
    const meta = JSON.stringify({ name: "kinderkino-" + day + ".json", parents: [folder], mimeType: "application/json" });
    const body = "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + meta +
      "\r\n--" + boundary + "\r\nContent-Type: application/json\r\n\r\n" + text + "\r\n--" + boundary + "--";
    const r = gapi(token, "POST", "/upload/drive/v3/files?uploadType=multipart&fields=id,name,size", body,
      { "Content-Type": "multipart/related; boundary=" + boundary });
    if (r.statusCode !== 200) throw new Error("Hochladen fehlgeschlagen (" + r.statusCode + ")");
    try {
      const files = listDrive(token, folder);
      for (const f of files.slice(20)) gapi(token, "DELETE", "/drive/v3/files/" + f.id);
    } catch (_) {}
    cfg.set("last_at", new Date().toISOString().replace("T", " "));
    cfg.set("last_ok", true); cfg.set("last_msg", ""); cfg.set("last_size", text.length);
    $app.save(cfg);
    return { ok: true, size: text.length };
  } catch (err) {
    cfg.set("last_at", new Date().toISOString().replace("T", " "));
    cfg.set("last_ok", false); cfg.set("last_msg", String(err && err.message || err).slice(0, 200));
    $app.save(cfg);
    throw err;
  }
}

/** Familien-Hauptkonto zum angemeldeten Nutzer (Mitglieder gehören zur Familie des Hauptkontos). */
function ownerOf(auth) { return auth.getString("family_owner") || auth.id; }
function requireMain(auth) {
  if (auth.getString("family_owner")) throw new ForbiddenError("Das kann nur das Hauptkonto der Familie.");
  return auth.id;
}

function status(ownerId) {
  const cfg = cfgOf(ownerId);
  return {
    gdrive: gdConfigured(),
    connected: !!(cfg && cfg.getString("refresh")),
    auto: cfg ? cfg.getBool("auto") : false,
    email: cfg ? cfg.getString("email") : "",
    last_at: cfg ? cfg.getString("last_at") : "",
    last_ok: cfg ? cfg.getBool("last_ok") : false,
    last_msg: cfg ? cfg.getString("last_msg") : "",
    last_size: cfg ? cfg.getInt("last_size") : 0,
  };
}

module.exports = { exportFamily, importFamily, gd, gdConfigured, cfgOf, form, accessToken, gapi, ensureFolder, listDrive, backupToDrive, ownerOf, requireMain, status };
