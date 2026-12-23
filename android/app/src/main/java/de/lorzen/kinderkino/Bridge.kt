package de.lorzen.kinderkino

import android.content.Intent
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * Verbindung Web-App ↔ App. Nur die eigene Kinderkino-Seite (Hauptfenster) darf sie nutzen –
 * der eingebettete YouTube-Player hat keinen Zugriff.
 *
 * Web-App: KinderkinoApp.postMessage(JSON {id, cmd, args}) → Antwort per onmessage {id, ok, data|error}.
 * Befehle, die das Gerät freigeben, ruft die Web-App erst nach Eingabe der Eltern-PIN auf.
 */
class Bridge(private val activity: MainActivity) {

    fun install(web: WebView, origin: String) {
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "KinderkinoApp", setOf(origin)) { _, message, _, isMainFrame, reply ->
                if (!isMainFrame) return@addWebMessageListener
                val data = message.data ?: return@addWebMessageListener
                reply.postMessage(handle(data))
            }
        } else {
            // Ältere WebView-Versionen: klassische Schnittstelle, mit Prüfung der geladenen Adresse
            web.addJavascriptInterface(Legacy(), "KinderkinoLegacy")
        }
    }

    private inner class Legacy {
        @JavascriptInterface
        fun call(json: String): String {
            if (activity.currentMainHost != activity.serverHost) return error(0, "not allowed")
            return handle(json)
        }
    }

    private fun error(id: Int, msg: String) = JSONObject().put("id", id).put("ok", false).put("error", msg).toString()

    /** Läuft auf dem Haupt-Thread; Legacy-Aufrufe kommen aus einem Hintergrund-Thread und warten. */
    private fun handle(json: String): String {
        var result = ""
        val latch = CountDownLatch(1)
        val work = Runnable {
            result = try { dispatch(JSONObject(json)) } catch (e: Exception) { error(0, e.message ?: "error") }
            latch.countDown()
        }
        if (android.os.Looper.myLooper() == android.os.Looper.getMainLooper()) work.run()
        else { activity.runOnUiThread(work); latch.await(5, TimeUnit.SECONDS) }
        return result
    }

    private fun dispatch(req: JSONObject): String {
        val id = req.optInt("id")
        val args = req.optJSONObject("args") ?: JSONObject()
        val k = activity.kiosk
        val data: Any? = when (req.optString("cmd")) {
            "status" -> status()
            "setKiosk" -> { k.enabled = args.optBoolean("enabled", true); status() }
            "awake" -> { activity.keepAwake(args.optBoolean("on")); true }
            "openSettings" -> { open(Intent(Settings.ACTION_SETTINGS)); true }
            "openAppSettings" -> {
                open(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.fromParts("package", activity.packageName, null))); true
            }
            "openWifi" -> { open(Intent(Settings.ACTION_WIFI_SETTINGS)); true }
            "openHomeSettings" -> { open(Intent(Settings.ACTION_HOME_SETTINGS)); true }
            "removeDeviceOwner" -> { k.removeDeviceOwner(); status() }
            "reload" -> { activity.reload(); true }
            "mediaStatus" -> mediaStatus()
            "getVolume" -> { activity.volume.clamp(); activity.volume.status() }
            "setVolume" -> {
                val v = activity.volume
                if (args.has("max")) v.maxPercent = args.optInt("max", 100)
                val lvl = args.optInt("level", -1)
                if (lvl >= 0) v.setPercent(lvl)
                v.status()
            }
            "mediaPermission" -> { activity.allowMediaPromptUntil = System.currentTimeMillis() + 60_000; mediaStatus() }
            "speak" -> {
                activity.speakerInUse(); val sp = activity.speaker
                if (!sp.available) return error(id, "no tts")
                sp.speak(args.optString("text"), args.optDouble("rate", 0.92).toFloat()); true
            }
            "stopSpeak" -> { activity.speakerInUse(); activity.speaker.stop(); true }
            else -> return error(id, "unknown command")
        }
        return JSONObject().put("id", id).put("ok", true).put("data", data).toString()
    }

    private fun status(): JSONObject {
        val k = activity.kiosk
        return JSONObject()
            .put("app", true)
            .put("version", BuildConfig.VERSION_NAME)
            .put("tv", k.isTv)
            .put("kioskEnabled", k.enabled)
            .put("deviceOwner", k.isDeviceOwner)
            .put("lockTaskActive", k.lockTaskActive)
            .put("defaultHome", k.isDefaultHome)
            .put("sdk", android.os.Build.VERSION.SDK_INT)
            .put("model", android.os.Build.MODEL)
            .put("tts", true)
    }

    private fun mediaStatus(): JSONObject {
        val pm = activity.packageManager
        return JSONObject()
            .put("camera", activity.hasPerm(android.Manifest.permission.CAMERA))
            .put("mic", activity.hasPerm(android.Manifest.permission.RECORD_AUDIO))
            .put("hasCamera", pm.hasSystemFeature(android.content.pm.PackageManager.FEATURE_CAMERA_ANY))
            .put("appSettings", true)
    }

    private fun open(intent: Intent) {
        // Einstellungen lassen sich nur öffnen, wenn das Gerät nicht gesperrt ist
        if (activity.kiosk.lockTaskActive) activity.kiosk.enabled = false
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try { activity.startActivity(intent) } catch (_: Exception) { }
    }
}
