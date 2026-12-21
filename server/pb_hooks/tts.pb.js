/// <reference path="../pb_data/types.d.ts" />
// Vorlesestimme: Piper (freie neuronale Sprachsynthese) läuft direkt auf diesem Server.
// Jeder Satz wird nur einmal erzeugt und dann aus dem Zwischenspeicher (pb_data/tts) geliefert.
//   KK_PIPER        Pfad zum piper-Programm      (Standard /pb/piper/piper)
//   KK_PIPER_MODEL  Stimme (.onnx, daneben .json) (Standard /pb/voices/de_DE-ramona-low.onnx)
routerAdd("GET", "/api/kk/tts", (e) => {
  const bin = $os.getenv("KK_PIPER") || "/pb/piper/piper";
  const model = $os.getenv("KK_PIPER_MODEL") || "/pb/voices/de_DE-ramona-low.onnx";
  const q = e.request.url.query();
  const text = String(q.get("t") || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 400);
  if (!text) throw new BadRequestError("Kein Text.");
  let rate = parseFloat(q.get("r") || "1");
  if (!(rate >= 0.7 && rate <= 1.3)) rate = 1;
  rate = Math.round(rate * 20) / 20;
  const lengthScale = (1 / rate).toFixed(3);

  const dir = $os.getenv("KK_TTS_CACHE") || ($app.dataDir() + "/tts");
  try { $os.mkdirAll(dir, 0o755); } catch (_) {}
  const key = $security.sha256(model + "|" + lengthScale + "|" + text);
  const file = dir + "/" + key + ".wav";
  let exists = false;
  try { $os.stat(file); exists = true; } catch (_) {}
  if (!exists) {
    const tmpTxt = dir + "/" + key + ".txt";
    const tmpWav = dir + "/" + key + "." + $security.randomString(6) + ".part";
    $os.writeFile(tmpTxt, text + "\n", 0o644);
    try {
      const cmd = $os.cmd("sh", "-c", '"$0" -q --model "$1" --length_scale "$2" --sentence_silence 0.15 --output_file "$3" < "$4"', bin, model, lengthScale, tmpWav, tmpTxt);
      cmd.combinedOutput();
      $os.rename(tmpWav, file);
    } catch (err) {
      try { $os.remove(tmpWav); } catch (_) {}
      console.log("TTS fehlgeschlagen:", err);
      throw new InternalServerError("Sprachausgabe nicht verfügbar.");
    } finally {
      try { $os.remove(tmpTxt); } catch (_) {}
    }
  }
  e.response.header().set("Cache-Control", "private, max-age=31536000, immutable");
  return e.blob(200, "audio/wav", $os.readFile(file));
}, $apis.requireAuth("users"));

// Zwischenspeicher klein halten: Dateien, die 60 Tage nicht neu erzeugt wurden, löschen (täglich)
cronAdd("kk_tts_cleanup", "17 3 * * *", () => {
  const dir = $os.getenv("KK_TTS_CACHE") || ($app.dataDir() + "/tts");
  try {
    const limit = Date.now() - 60 * 24 * 3600 * 1000;
    for (const f of $os.readDir(dir)) {
      const info = f.info();
      if (info.modTime().unixMilli() < limit) $os.remove(dir + "/" + f.name());
    }
  } catch (_) {}
});
