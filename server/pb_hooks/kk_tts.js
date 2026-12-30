/// <reference path="../pb_data/types.d.ts" />
// Vorlesestimmen (wird von tts.pb.js und youtube_proxy.pb.js per require geladen).
//   Ramona   Piper, läuft auf diesem Server:  KK_PIPER, KK_PIPER_MODEL
//   Sulafat  Google Chirp 3 HD, nur mit Schlüssel: KK_GOOGLE_TTS_KEY
//            KK_GOOGLE_TTS_VOICE  andere Stimme            (Standard de-DE-Chirp3-HD-Sulafat)
//            KK_GOOGLE_TTS_LIMIT  Zeichen je Kalendermonat (Standard 900000; bei Google ist 1 Mio. frei)
//            KK_GOOGLE_TTS_FAMILY davon neue Zeichen je Familie (Standard 60000; gilt nicht für den Betreiber)
// Alle Familien teilen sich einen Zwischenspeicher: Ein Satz wird nur für die erste Familie erzeugt.
// Persönliches (Name des Kindes, eigene Texte) liegt getrennt („p-…“) und wird nach 30 Tagen gelöscht.

const PAUSE = "kk-tts:pause";   // nach einem Fehler eine Minute lang nicht erneut bei Google anfragen

function cfg() {
  const limit = parseInt($os.getenv("KK_GOOGLE_TTS_LIMIT") || "", 10), fam = parseInt($os.getenv("KK_GOOGLE_TTS_FAMILY") || "", 10);
  return {
    bin: $os.getenv("KK_PIPER") || "/pb/piper/piper",
    model: $os.getenv("KK_PIPER_MODEL") || "/pb/voices/de_DE-ramona-low.onnx",
    key: ($os.getenv("KK_GOOGLE_TTS_KEY") || "").trim(),
    voice: $os.getenv("KK_GOOGLE_TTS_VOICE") || "de-DE-Chirp3-HD-Sulafat",
    api: $os.getenv("KK_GOOGLE_TTS_API") || "https://texttospeech.googleapis.com",
    limit: limit >= 0 ? limit : 900000, family: fam >= 0 ? fam : 60000,
    dir: $os.getenv("KK_TTS_CACHE") || ($app.dataDir() + "/tts"),
  };
}

function exists(f) { try { $os.stat(f); return true; } catch (_) { return false; } }

function available() {
  const c = cfg();
  return { ramona: exists(c.bin) && exists(c.model), chirp: !!c.key };
}

/** Benutzte Sätze jung halten, damit das Aufräumen nur Vergessenes löscht (höchstens einmal im Monat je Datei). */
function used(f) {
  try { if ($os.stat(f).modTime().unixMilli() < Date.now() - 30 * 24 * 3600 * 1000) $os.cmd("touch", f).run(); } catch (_) {}
  return f;
}

/** Verbrauchte Zeichen in diesem Monat (gesamt oder einer Familie); add > 0 zählt dazu. */
function usage(c, add, owner) {
  let n = 0;
  $app.runInTransaction(() => {   // nacheinander, damit keine Anfrage verloren geht
    const f = c.dir + "/google-" + new Date().toISOString().slice(0, 7) + (owner ? "-" + owner : "") + ".count";
    if (exists(f)) n = parseInt(toString($os.readFile(f)), 10) || 0;
    if (add) { n += add; $os.writeFile(f, String(n), 0o644); }
  });
  return n;
}

/** Google Chirp: liefert den Dateipfad oder "" (dann spricht Ramona). */
function chirp(c, text, rate, who) {
  if (!/[.!?…:,;]$/.test(text)) text += ".";   // einzelne Wörter klingen mit Satzende vollständiger
  const name = (who.personal ? "p-" : "") + $security.sha256(c.voice + "|" + rate + "|" + text);
  const file = c.dir + "/" + name + ".mp3";
  if (exists(file)) return who.personal ? file : used(file);
  if ((($app.store().get(PAUSE)) || 0) > Date.now()) return "";
  if (usage(c, 0) + text.length > c.limit) { console.log("Google-Stimme: Monatsgrenze erreicht"); return ""; }
  if (who.owner && usage(c, 0, who.owner) + text.length > c.family) { console.log("Google-Stimme: Monatsgrenze einer Familie erreicht"); return ""; }
  const tmp = c.dir + "/" + name + "." + $security.randomString(6);
  try {
    if (who.owner) usage(c, text.length, who.owner);
    usage(c, text.length);   // vor der Anfrage zählen: lieber zu viel als zu wenig
    const res = $http.send({
      url: c.api + "/v1/text:synthesize", method: "POST", timeout: 5,
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": c.key },
      body: JSON.stringify({
        input: { text: text }, voice: { languageCode: c.voice.slice(0, 5), name: c.voice },
        audioConfig: { audioEncoding: "MP3", speakingRate: rate },
      }),
    });
    const b64 = res.json && res.json.audioContent;
    if (res.statusCode !== 200 || !b64) throw new Error("HTTP " + res.statusCode + " " + ((res.json && res.json.error && res.json.error.message) || ""));
    $os.writeFile(tmp + ".b64", b64, 0o644);
    $os.cmd("sh", "-c", 'base64 -d "$0" > "$1"', tmp + ".b64", tmp + ".part").output();
    $os.rename(tmp + ".part", file);
    return file;
  } catch (err) {
    $app.store().set(PAUSE, Date.now() + 60000);
    console.log("Google-Stimme fehlgeschlagen:", err);
    return "";
  } finally {
    for (const e of [".b64", ".part"]) try { $os.remove(tmp + e); } catch (_) {}
  }
}

/** Ramona (Piper): liefert den Dateipfad oder "". */
function ramona(c, text, rate, who) {
  const lengthScale = (1 / rate).toFixed(3);
  const key = (who.personal ? "p-" : "") + $security.sha256(c.model + "|" + lengthScale + "|" + text);
  const file = c.dir + "/" + key + ".wav";
  if (exists(file)) return file;
  const id = $security.randomString(6);
  const tmpTxt = c.dir + "/" + key + "." + id + ".txt", tmpWav = c.dir + "/" + key + "." + id + ".part";
  try {
    $os.writeFile(tmpTxt, text + "\n", 0o644);
    $os.cmd("sh", "-c", '"$0" -q --model "$1" --length_scale "$2" --sentence_silence 0.15 --output_file "$3" < "$4"', c.bin, c.model, lengthScale, tmpWav, tmpTxt).combinedOutput();
    $os.rename(tmpWav, file);
    return file;
  } catch (err) {
    try { $os.remove(tmpWav); } catch (_) {}
    console.log("TTS fehlgeschlagen:", err);
    return "";
  } finally {
    try { $os.remove(tmpTxt); } catch (_) {}
  }
}

/** want: "chirp" oder "ramona"; who: { owner: Familie mit Grenze oder "", personal }. Liefert { file, voice } oder null. */
function speak(want, text, rate, who) {
  who = who || {};
  const c = cfg();
  try { $os.mkdirAll(c.dir, 0o755); } catch (_) {}
  if (want === "chirp" && c.key) { const f = chirp(c, text, rate, who); if (f) return { file: f, voice: "chirp" }; }
  const f = ramona(c, text, rate, who);
  return f ? { file: f, voice: "ramona" } : null;
}

module.exports = { cfg, available, speak };
