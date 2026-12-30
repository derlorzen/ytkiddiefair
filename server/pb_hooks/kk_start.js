/// <reference path="../pb_data/types.d.ts" />
// Weitere Familien: Betreiber, Kanal-Vorlage und Startlinks (per require geladen).

function operator() { try { return $app.findFirstRecordByFilter("kk_operator", "id != ''"); } catch (_) { return null; } }
const ownerOf = (auth) => auth.getString("family_owner") || auth.id;
function isOperator(auth) { const o = operator(); return !!(auth && o && o.getString("owner") === auth.id); }
const families = () => $app.countRecords("users", $dbx.hashExp({ family_owner: "" }));
/** "open": jeder darf ein Konto anlegen, "code": nur mit Startlink */
function signup() { const max = parseInt($os.getenv("KK_MAX_USERS") || "0", 10); return max > 0 && families() >= max ? "code" : "open"; }

function json(rec, field) { try { return JSON.parse(rec.getString(field)); } catch (_) { return null; } }

/** Kanäle der Betreiber-Familie als Vorlage. Bewusst nur Kanäle: Playlists und Einzelvideos können privat sein. */
function channelsOf(ownerId) {
  let s = {};
  try { s = json($app.findFirstRecordByFilter("families", "owner = {:o}", { o: ownerId }), "settings") || {}; } catch (_) {}
  const sources = (s.sources || []).filter((x) => x && x.type === "channel" && x.enabled !== false)
    .map((x) => ({ key: String(x.key), type: "channel", id: String(x.id), title: String(x.title || ""), thumb: String(x.thumb || ""), enabled: true }));
  return { at: new Date().toISOString(), sources: sources, hiddenVideos: s.hiddenVideos || {}, hideShorts: s.hideShorts !== false };
}

const cleanCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
/** Einen Platz des Startlinks belegen (in einem Schritt, damit nie zu viele durchkommen). */
function take(code) {
  const now = new Date().toISOString().replace("T", " ");
  const r = $app.db().newQuery("UPDATE kk_startcodes SET uses = uses + 1 WHERE code = {:c} AND uses < max AND expires > {:n}").bind({ c: cleanCode(code), n: now }).execute();
  return r.rowsAffected() === 1;
}
function giveBack(code) { $app.db().newQuery("UPDATE kk_startcodes SET uses = uses - 1 WHERE code = {:c} AND uses > 0").bind({ c: cleanCode(code) }).execute(); }

/** Falsche Codes je Adresse bremsen: 10 Versuche je Stunde. */
function checkTries(ip) { const f = $app.store().get("kk-start-" + ip); if (f && f.n >= 10 && f.until > Date.now()) throw new TooManyRequestsError("Zu viele Versuche – bitte in einer Stunde erneut."); }
function failed(ip) { const k = "kk-start-" + ip, f = $app.store().get(k); $app.store().set(k, { n: f && f.until > Date.now() ? f.n + 1 : 1, until: Date.now() + 3600 * 1000 }); }

function overview(o) {
  const t = json(o, "template");
  return {
    op: true, families: families(), imprint: o.getString("imprint"), youtube: !!$os.getenv("YT_API_KEY"),
    template: t ? { n: t.sources.length, at: t.at } : null, mine: channelsOf(o.getString("owner")).sources.length,
    codes: $app.findRecordsByFilter("kk_startcodes", "expires > {:n}", "-created", 20, 0, { n: new Date().toISOString().replace("T", " ") })
      .map((c) => ({ code: c.getString("code"), uses: c.getInt("uses"), max: c.getInt("max"), expires: c.getString("expires") })),
  };
}

module.exports = { operator, ownerOf, isOperator, families, signup, json, channelsOf, take, giveBack, checkTries, failed, overview };
