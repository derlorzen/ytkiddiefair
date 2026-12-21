package de.lorzen.kinderkino

import android.content.Context
import android.speech.tts.TextToSpeech
import java.util.Locale

/** Sprachausgabe für die Spiele (die WebView selbst kann nicht sprechen). Deutsch, sonst Gerätesprache. */
class Speaker(context: Context) : TextToSpeech.OnInitListener {
    private val tts = TextToSpeech(context.applicationContext, this)
    private var ready = false
    private var pending: Pair<String, Float>? = null
    var available = true
        private set

    override fun onInit(status: Int) {
        if (status != TextToSpeech.SUCCESS) { available = false; return }
        val r = tts.setLanguage(Locale.GERMANY)
        if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) tts.setLanguage(Locale.GERMAN)
        tts.setPitch(1.05f)
        ready = true
        pending?.let { speak(it.first, it.second) }
        pending = null
    }

    fun speak(text: String, rate: Float) {
        if (!ready) { pending = text to rate; return }
        tts.setSpeechRate(rate.coerceIn(0.5f, 1.5f))
        tts.speak(text.take(TextToSpeech.getMaxSpeechInputLength() - 1), TextToSpeech.QUEUE_FLUSH, null, "kk")
    }

    fun stop() { pending = null; if (ready) tts.stop() }

    fun shutdown() { try { tts.stop(); tts.shutdown() } catch (_: Exception) { } }
}
