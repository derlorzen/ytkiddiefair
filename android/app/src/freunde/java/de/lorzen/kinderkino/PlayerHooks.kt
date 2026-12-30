package de.lorzen.kinderkino

import android.net.Uri
import android.webkit.WebResourceResponse
import android.webkit.WebView

/** Fassung zum Weitergeben: Der YouTube-Player bleibt unverändert, ohne Werbefilter. */
object PlayerHooks {
    @Suppress("UNUSED_PARAMETER")
    fun install(web: WebView) = Unit

    @Suppress("UNUSED_PARAMETER")
    fun intercept(uri: Uri): WebResourceResponse? = null
}
