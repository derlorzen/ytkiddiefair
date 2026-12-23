package de.lorzen.kinderkino

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.os.Build
import org.json.JSONObject
import kotlin.math.roundToInt

/**
 * Lautstärke aus dem Elternbereich: setzt die Medien-Lautstärke des Geräts und hält sie unter der
 * Höchstgrenze – auch wenn jemand mit den Lautstärketasten oder über die Systemleiste lauter stellt.
 */
class VolumeGuard(private val ctx: Context) {
    private val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val prefs = ctx.getSharedPreferences("kk", Context.MODE_PRIVATE)
    private val stream = AudioManager.STREAM_MUSIC
    private val maxIdx get() = am.getStreamMaxVolume(stream).coerceAtLeast(1)

    /** Höchstgrenze in Prozent (Standard: keine Grenze). */
    var maxPercent: Int
        get() = prefs.getInt("volMax", 100)
        set(v) { prefs.edit().putInt("volMax", v.coerceIn(10, 100)).apply(); clamp() }

    val fixed: Boolean get() = Build.VERSION.SDK_INT >= 21 && am.isVolumeFixed

    private fun limitIdx() = (maxPercent * maxIdx / 100.0).roundToInt().coerceIn(1, maxIdx)
    fun currentPercent() = (am.getStreamVolume(stream) * 100.0 / maxIdx).roundToInt()
    fun atLimit() = am.getStreamVolume(stream) >= limitIdx()

    fun setPercent(p: Int) {
        val idx = (p.coerceIn(0, 100) * maxIdx / 100.0).roundToInt().coerceIn(0, limitIdx())
        try { am.setStreamVolume(stream, idx, 0) } catch (_: SecurityException) { /* „Nicht stören“ */ }
    }

    fun clamp() {
        if (am.getStreamVolume(stream) > limitIdx()) {
            try { am.setStreamVolume(stream, limitIdx(), 0) } catch (_: SecurityException) { }
        }
    }

    fun status(): JSONObject = JSONObject().put("level", currentPercent()).put("max", maxPercent).put("fixed", fixed)

    private val receiver = object : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) { clamp() }
    }

    fun start() {
        val f = IntentFilter("android.media.VOLUME_CHANGED_ACTION")
        try {
            if (Build.VERSION.SDK_INT >= 33) ctx.registerReceiver(receiver, f, Context.RECEIVER_EXPORTED)
            else ctx.registerReceiver(receiver, f)
        } catch (_: Exception) { }
        clamp()
    }

    fun stop() { try { ctx.unregisterReceiver(receiver) } catch (_: Exception) { } }
}
