package de.lorzen.kinderkino

import android.annotation.SuppressLint
import android.app.Activity
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.Manifest
import android.content.pm.PackageManager
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.content.Intent
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature

/**
 * Kinderkino als App: zeigt die Web-App vom eigenen Server, filtert YouTube-Werbung,
 * hält das Kind in der App (Kiosk-Modus) und funktioniert mit Fire-TV-Fernbedienung.
 */
class MainActivity : Activity() {

    lateinit var web: WebView
        private set
    lateinit var kiosk: Kiosk
        private set
    private lateinit var root: FrameLayout
    private lateinit var offline: TextView
    private var customView: View? = null
    private var customCallback: WebChromeClient.CustomViewCallback? = null
    private lateinit var chromeClient: WebChromeClient
    private val handler = Handler(Looper.getMainLooper())
    private var retry: Runnable? = null

    val serverUrl: String get() = BuildConfig.SERVER_URL
    val serverHost: String get() = Uri.parse(serverUrl).host ?: ""
    val serverOrigin: String
        get() = Uri.parse(serverUrl).let { u -> "${u.scheme}://${u.host}" + (if (u.port > 0) ":${u.port}" else "") }

    @Volatile
    var currentMainHost: String = ""

    /** Sprachausgabe für die Spiele, wird beim ersten Gebrauch gestartet. */
    val speaker: Speaker by lazy { Speaker(this) }
    private var speakerStarted = false
    fun speakerInUse() { speakerStarted = true }

    /** Lautstärke aus dem Elternbereich und Höchstgrenze. */
    val volume: VolumeGuard by lazy { VolumeGuard(this) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        kiosk = Kiosk(this)

        root = FrameLayout(this)
        web = WebView(this)
        root.addView(web, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        offline = TextView(this).apply {
            text = "📡\n\nKeine Internetverbindung\nIch versuche es gleich noch einmal …"
            textSize = 24f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#2B2B3A"))
            setBackgroundColor(Color.parseColor("#FFF8EF"))
            visibility = View.GONE
            isFocusable = true
            setOnClickListener { reload() }
        }
        root.addView(offline, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        setContentView(root)

        volume.start()
        setupWebView()
        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(serverUrl)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun setupWebView() {
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            @Suppress("DEPRECATION")
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
            allowFileAccess = false
            allowContentAccess = false
            builtInZoomControls = false
            useWideViewPort = true
            loadWithOverviewMode = true
            userAgentString = "$userAgentString KinderkinoApp/${BuildConfig.VERSION_NAME}" + if (kiosk.isTv) " KinderkinoTV" else ""
        }
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
        web.isFocusable = true
        web.isFocusableInTouchMode = true
        web.setBackgroundColor(Color.parseColor("#FFF8EF"))

        // Werbefilter im YouTube-Player (läuft im eingebetteten iframe, noch vor YouTubes eigenem Code)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            val script = assets.open("yt-adfilter.js").bufferedReader().use { it.readText() }
            WebViewCompat.addDocumentStartJavaScript(
                web, script,
                setOf("https://www.youtube-nocookie.com", "https://www.youtube.com", "https://youtube.com")
            )
        }

        // Verbindung zur Web-App (nur für die eigene Server-Adresse)
        Bridge(this).install(web, serverOrigin)

        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                if (AdBlocker.shouldBlock(request.url)) AdBlocker.emptyResponse() else null

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (!request.isForMainFrame) return false
                // Das Kind darf die App nicht verlassen: nur die eigene Seite im Hauptfenster
                return request.url.host != serverHost
            }

            @Deprecated("für Android < 7")
            override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean =
                Uri.parse(url).host != serverHost

            override fun onPageStarted(view: WebView, url: String?, favicon: Bitmap?) {
                currentMainHost = url?.let { Uri.parse(it).host } ?: ""
            }

            override fun onPageFinished(view: WebView, url: String?) {
                currentMainHost = url?.let { Uri.parse(it).host } ?: ""
            }

            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) showOffline()
            }

            @Deprecated("für Android < 6")
            override fun onReceivedError(view: WebView, errorCode: Int, description: String?, failingUrl: String?) {
                if (Build.VERSION.SDK_INT < 23) showOffline()
            }
        }

        chromeClient = object : WebChromeClient() {
            override fun onShowCustomView(view: View, callback: CustomViewCallback) {
                if (customView != null) { callback.onCustomViewHidden(); return }
                customView = view
                customCallback = callback
                root.addView(view, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
                hideSystemUi()
            }

            override fun onHideCustomView() {
                customView?.let { root.removeView(it) }
                customView = null
                customCallback?.onCustomViewHidden()
                customCallback = null
            }

            /** Kamera/Mikrofon für die Eltern-Verbindung – nur für die eigene Kinderkino-Seite. */
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread { handleMediaRequest(request) }
            }

            /** Datei auswählen (z. B. eigene Ausmalbilder im Elternbereich). Ohne das passiert im WebView nichts. */
            override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
                fileCallback?.onReceiveValue(null)
                fileCallback = callback
                return try {
                    startActivityForResult(Intent.createChooser(params.createIntent(), "Bild auswählen"), REQ_FILE)
                    true
                } catch (e: Exception) {
                    fileCallback = null
                    false
                }
            }
        }
        web.webChromeClient = chromeClient
    }

    private fun showOffline() {
        offline.visibility = View.VISIBLE
        offline.requestFocus()
        retry?.let { handler.removeCallbacks(it) }
        retry = Runnable { reload() }.also { handler.postDelayed(it, 10_000) }
    }

    fun reload() {
        retry?.let { handler.removeCallbacks(it) }
        offline.visibility = View.GONE
        web.loadUrl(serverUrl)
        web.requestFocus()
    }

    /* ---------- Kamera & Mikrofon ---------- */
    private var pendingMedia: PermissionRequest? = null
    /** Nur kurz nach „Kamera & Mikrofon erlauben“ im Elternbereich darf Android nachfragen. */
    var allowMediaPromptUntil = 0L

    private fun androidPerm(res: String) =
        if (res == PermissionRequest.RESOURCE_VIDEO_CAPTURE) Manifest.permission.CAMERA else Manifest.permission.RECORD_AUDIO

    fun hasPerm(p: String) = Build.VERSION.SDK_INT < 23 || checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED

    private fun handleMediaRequest(request: PermissionRequest) {
        if (request.origin.host != serverHost) { request.deny(); return }
        val want = request.resources.filter {
            it == PermissionRequest.RESOURCE_VIDEO_CAPTURE || it == PermissionRequest.RESOURCE_AUDIO_CAPTURE
        }
        if (want.isEmpty()) { request.deny(); return }
        val missing = want.map { androidPerm(it) }.filter { !hasPerm(it) }
        if (missing.isNotEmpty() && Build.VERSION.SDK_INT >= 23 && System.currentTimeMillis() < allowMediaPromptUntil) {
            pendingMedia?.deny()
            pendingMedia = request
            requestPermissions(missing.toTypedArray(), REQ_MEDIA)
            return
        }
        grantGranted(request, want)
    }

    private fun grantGranted(request: PermissionRequest, want: List<String>) {
        val ok = want.filter { hasPerm(androidPerm(it)) }
        if (ok.isEmpty()) request.deny() else request.grant(ok.toTypedArray())
    }

    private var fileCallback: ValueCallback<Array<Uri>>? = null

    @Deprecated("startActivityForResult reicht hier")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == REQ_FILE) {
            fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
            fileCallback = null
            return
        }
        @Suppress("DEPRECATION") super.onActivityResult(requestCode, resultCode, data)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != REQ_MEDIA) return
        val req = pendingMedia ?: return
        pendingMedia = null
        allowMediaPromptUntil = 0L
        grantGranted(req, req.resources.toList())
    }

    /** Bildschirm wach halten, solange ein Video läuft (wird von der Web-App gesteuert). */
    fun keepAwake(on: Boolean) {
        if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    override fun onResume() {
        super.onResume()
        hideSystemUi()
        web.onResume()
        kiosk.apply()
        web.requestFocus()
    }

    override fun onPause() {
        web.onPause()
        super.onPause()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemUi()
    }

    @Suppress("DEPRECATION")
    fun hideSystemUi() {
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN)
        }
    }

    /** Zurück-Taste (auch Fire-TV-Fernbedienung): zuerst in der Web-App zurück, nie einfach raus. */
    @Deprecated("Bewusst die klassische Zurück-Behandlung, funktioniert auf allen Android-Versionen")
    override fun onBackPressed() {
        if (customView != null) { chromeClient.onHideCustomView(); return }
        if (offline.visibility == View.VISIBLE) return
        web.evaluateJavascript("(window.kkHandleBack && window.kkHandleBack()) ? '1' : '0'") { handled ->
            if (handled?.contains("1") == true) return@evaluateJavascript
            // Nur wenn die Eltern den Kiosk-Modus ausgeschaltet haben, darf die App in den Hintergrund
            if (!kiosk.enabled) moveTaskToBack(true)
        }
    }

    /** Medientasten der Fernbedienung an den Player weitergeben. */
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        // Lauter-Taste: über der Höchstgrenze der Eltern passiert nichts
        if (event.keyCode == KeyEvent.KEYCODE_VOLUME_UP && volume.maxPercent < 100) {
            if (event.action == KeyEvent.ACTION_DOWN && volume.atLimit()) { volume.clamp(); return true }
            if (event.action == KeyEvent.ACTION_UP) handler.postDelayed({ volume.clamp() }, 150)
        }
        if (event.action == KeyEvent.ACTION_DOWN) {
            val cmd = when (event.keyCode) {
                KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, KeyEvent.KEYCODE_HEADSETHOOK -> "playpause"
                KeyEvent.KEYCODE_MEDIA_PLAY -> "play"
                KeyEvent.KEYCODE_MEDIA_PAUSE -> "pause"
                KeyEvent.KEYCODE_MEDIA_FAST_FORWARD -> "forward"
                KeyEvent.KEYCODE_MEDIA_REWIND -> "rewind"
                KeyEvent.KEYCODE_MENU -> "menu"
                else -> null
            }
            if (cmd != null) {
                web.evaluateJavascript("window.kkMedia && window.kkMedia('$cmd')", null)
                return true
            }
        }
        return super.dispatchKeyEvent(event)
    }

    override fun onDestroy() {
        retry?.let { handler.removeCallbacks(it) }
        if (speakerStarted) speaker.shutdown()
        volume.stop()
        web.destroy()
        super.onDestroy()
    }

    companion object {
        private const val REQ_MEDIA = 42
        private const val REQ_FILE = 43
    }
}
