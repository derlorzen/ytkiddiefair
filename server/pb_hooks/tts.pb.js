/// <reference path="../pb_data/types.d.ts" />
// Vorlesestimme: /api/kk/tts?t=Text&r=Tempo&v=chirp|ramona (Einstellungen siehe kk_tts.js)
// Jeder Satz wird nur einmal erzeugt und dann aus dem Zwischenspeicher (pb_data/tts) geliefert.
// Klappt die Google-Stimme nicht, spricht Ramona; X-KK-Voice nennt die Stimme, die wirklich spricht.
routerAdd("GET", "/api/kk/tts", (e) => {
  const T = require(`${__hooks}/kk_tts.js`);
  const q = e.request.url.query();
  const text = String(q.get("t") || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 400);
  if (!text) throw new BadRequestError("Kein Text.");
  let rate = parseFloat(q.get("r") || "1");
  if (!(rate >= 0.7 && rate <= 1.3)) rate = 1;
  rate = Math.round(rate * 20) / 20;
  const want = q.get("v") === "chirp" ? "chirp" : "ramona";
  const S = require(`${__hooks}/kk_start.js`), o = S.operator(), fam = S.ownerOf(e.auth);
  const out = T.speak(want, text, rate, { owner: o && o.getString("owner") === fam ? "" : fam, personal: q.get("p") === "1" });
  if (!out) throw new InternalServerError("Sprachausgabe nicht verfügbar.");
  const h = e.response.header();
  h.set("X-KK-Voice", out.voice);
  h.set("Access-Control-Expose-Headers", "X-KK-Voice");
  h.set("Cache-Control", out.voice === want ? "private, max-age=31536000, immutable" : "no-store");
  return e.blob(200, out.voice === "chirp" ? "audio/mpeg" : "audio/wav", $os.readFile(out.file));
}, $apis.requireAuth("users"));

// Zwischenspeicher klein halten (täglich): Ramona nach 60 Tagen löschen, Google-Sätze erst, wenn sie
// ein Jahr niemand gebraucht hat. Persönliches (Namen, eigene Texte) nach 30 Tagen
cronAdd("kk_tts_cleanup", "17 3 * * *", () => {
  const dir = require(`${__hooks}/kk_tts.js`).cfg().dir;
  try {
    const day = 24 * 3600 * 1000;
    for (const f of $os.readDir(dir)) {
      const keep = f.name().startsWith("p-") ? 30 : /\.(mp3|count)$/.test(f.name()) ? 365 : 60;
      if (f.info().modTime().unixMilli() < Date.now() - keep * day) $os.remove(dir + "/" + f.name());
    }
  } catch (_) {}
});
