package de.lorzen.kinderkino

import android.net.Uri
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream

/**
 * Blockiert Werbe- und Werbe-Tracking-Anfragen des eingebetteten YouTube-Players.
 * Ergänzt yt-adfilter.js, das die Werbe-Einträge in den Player-Daten entfernt.
 */
object AdBlocker {

    /** Ganze Server, die nur Werbung ausliefern (inkl. Subdomains). */
    private val blockedHosts = listOf(
        "doubleclick.net",
        "googleadservices.com",
        "googlesyndication.com",
        "googletagservices.com",
        "adservice.google.com",
        "imasdk.googleapis.com",
        "pagead2.googlesyndication.com",
    )

    /** Werbe-Pfade auf YouTube-Servern. */
    private val blockedYoutubePaths = listOf(
        "/pagead/",
        "/api/stats/ads",
        "/ptracking",
        "/get_midroll_info",
        "/pcs/activeview",
    )

    private val youtubeHosts = listOf("youtube.com", "youtube-nocookie.com")

    private fun hostMatches(host: String, domain: String) = host == domain || host.endsWith(".$domain")

    fun shouldBlock(uri: Uri): Boolean {
        val host = uri.host?.lowercase() ?: return false
        if (blockedHosts.any { hostMatches(host, it) }) return true
        if (youtubeHosts.any { hostMatches(host, it) }) {
            val path = uri.encodedPath ?: return false
            if (blockedYoutubePaths.any { path.startsWith(it) }) return true
        }
        return false
    }

    fun emptyResponse(): WebResourceResponse =
        WebResourceResponse("text/plain", "utf-8", 204, "No Content", mapOf("Access-Control-Allow-Origin" to "*"), ByteArrayInputStream(ByteArray(0)))
}
