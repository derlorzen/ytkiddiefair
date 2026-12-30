/// <reference path="../pb_data/types.d.ts" />
// Registrierung begrenzen: KK_MAX_USERS=1 erlaubt genau eine Familie. Weitere Familien brauchen einen Startlink
// (kk_start.js), weitere Eltern kommen per Einladungscode dazu (family.pb.js) und zählen nicht mit.
// 0 oder leer = keine Begrenzung. Superuser können immer Konten anlegen.
onRecordCreateRequest((e) => {
  const S = require(`${__hooks}/kk_start.js`);
  if (e.hasSuperuserAuth() || S.signup() === "open") return e.next();
  const code = String((e.requestInfo().body || {}).start || ""), ip = e.realIP();
  if (!code) throw new BadRequestError("Die Registrierung ist nur mit einem Startlink möglich.");
  S.checkTries(ip);
  if (!S.take(code)) { S.failed(ip); throw new BadRequestError("Der Startlink ist abgelaufen oder schon voll. Bitte frag nach einem neuen."); }
  try { e.next(); } catch (err) { S.giveBack(code); throw err; }
}, "users");
