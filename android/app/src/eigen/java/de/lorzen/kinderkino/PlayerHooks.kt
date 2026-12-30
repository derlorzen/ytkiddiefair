package de.lorzen.kinderkino

import android.net.Uri
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature

/** Fassung für die eigene Familie: Werbefilter im YouTube-Player. */
object PlayerHooks {
    /** Läuft im eingebetteten iframe, noch vor YouTubes eigenem Code. */
    fun install(web: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return
        val script = web.context.assets.open("yt-adfilter.js").bufferedReader().use { it.readText() }
        WebViewCompat.addDocumentStartJavaScript(
            web, script,
            setOf("https://www.youtube-nocookie.com", "https://www.youtube.com", "https://youtube.com")
        )
    }

    fun intercept(uri: Uri): WebResourceResponse? = if (AdBlocker.shouldBlock(uri)) AdBlocker.emptyResponse() else null
}
