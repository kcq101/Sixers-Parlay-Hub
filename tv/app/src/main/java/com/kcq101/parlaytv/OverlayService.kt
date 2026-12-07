package com.kcq101.parlaytv

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import org.json.JSONObject
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** Everything the phone can change. Saved on the TV between games. */
data class OverlaySettings(
    var layout: OverlayLayout = OverlayLayout.TOP_RIGHT,
    var size: OverlaySize = OverlaySize.MEDIUM,
    var compact: Boolean = false,
    var opacity: Int = 80,      // percent
    var dx: Int = 0,            // nudge, dp: + is right
    var dy: Int = 0,            // nudge, dp: + is down
    var hidden: Boolean = false
) {
    fun save(ctx: Context) {
        ctx.getSharedPreferences("tv", Context.MODE_PRIVATE).edit()
            .putString("layout", layout.name).putString("size", size.name)
            .putBoolean("compact", compact).putInt("opacity", opacity)
            .putInt("dx", dx).putInt("dy", dy).putBoolean("hidden", hidden)
            .apply()
    }

    companion object {
        fun load(ctx: Context): OverlaySettings {
            val p = ctx.getSharedPreferences("tv", Context.MODE_PRIVATE)
            return OverlaySettings(
                OverlayLayout.values().firstOrNull { it.name == p.getString("layout", null) } ?: OverlayLayout.TOP_RIGHT,
                OverlaySize.values().firstOrNull { it.name == p.getString("size", null) } ?: OverlaySize.MEDIUM,
                p.getBoolean("compact", false), p.getInt("opacity", 80),
                p.getInt("dx", 0), p.getInt("dy", 0), p.getBoolean("hidden", false)
            )
        }
    }
}

/**
 * Draws the overlay window on top of whatever app is playing (YouTube TV), using the
 * "draw over other apps" permission. The window never takes focus, so the remote keeps
 * controlling the game underneath. Also runs the phone control page on port 8080.
 */
class OverlayService : Service() {

    companion object {
        const val ACTION_START = "start"   // start the overlay (EXTRA_LIVE = live or demo)
        const val ACTION_IDLE = "idle"     // run only the phone control page, nothing on screen
        const val ACTION_MOVE = "move"
        const val ACTION_NEXT = "next"
        const val ACTION_OFF = "off"       // clear the screen, keep phone control
        const val ACTION_STOP = "stop"     // stop everything
        const val EXTRA_LIVE = "live"
        const val PORT = 8080
        private const val CHANNEL = "overlay"

        @Volatile var running = false
            private set
        /** "demo", "live", or null when nothing is showing. */
        @Volatile var mode: String? = null
            private set

        fun send(ctx: Context, action: String, live: Boolean = false) {
            val i = Intent(ctx, OverlayService::class.java).setAction(action).putExtra(EXTRA_LIVE, live)
            if (action == ACTION_START || action == ACTION_IDLE) ctx.startForegroundService(i)
            else if (running) ctx.startService(i)
        }

        fun phoneUrl(): String? = ControlServer.localIp()?.let { "http://$it:$PORT" }
    }

    private val main = Handler(Looper.getMainLooper())
    private lateinit var wm: WindowManager
    private lateinit var settings: OverlaySettings
    private var view: OverlayView? = null
    private var params: WindowManager.LayoutParams? = null
    private var feed: Feed? = null
    private var board: Board? = null
    private var server: ControlServer? = null
    private var slipIndex = 0
    private var page = 0

    // Every 8 seconds, show the next page of legs; after the last page, the next parlay.
    private val rotate = object : Runnable {
        override fun run() {
            val b = board
            val v = view
            if (b != null && v != null) {
                val slip = b.slips.getOrNull(slipIndex % maxOf(1, b.slips.size))
                page++
                if (page >= v.pagesFor(slip)) { page = 0; slipIndex++ }
                draw()
            }
            main.postDelayed(this, 8000)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        wm = getSystemService(WINDOW_SERVICE) as WindowManager
        settings = OverlaySettings.load(this)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        goForeground()
        if (!Settings.canDrawOverlays(this)) { stopSelf(); return START_NOT_STICKY }
        running = true
        ensureView()
        ensureServer()
        when (intent?.action) {
            ACTION_START -> { settings.hidden = false; setMode(if (intent.getBooleanExtra(EXTRA_LIVE, false)) "live" else "demo") }
            ACTION_MOVE -> { settings.layout = settings.layout.next(); settings.dx = 0; settings.dy = 0; page = 0; apply() }
            ACTION_NEXT -> { slipIndex++; page = 0; draw() }
            ACTION_OFF -> setMode(null)
            ACTION_STOP -> stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun setMode(m: String?) {
        feed?.stop(); feed = null
        board = null; slipIndex = 0; page = 0
        mode = m
        if (m != null) feed = (if (m == "live") LiveFeed() else DemoFeed()).also { f -> f.start { b -> board = b; draw() } }
        apply()
    }

    private fun ensureView() {
        if (view != null) return
        val v = OverlayView(this)
        val p = WindowManager.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        )
        view = v; params = p
        v.visibility = View.GONE
        place(v, p)
        wm.addView(v, p)
        main.postDelayed(rotate, 8000)
    }

    private fun ensureServer() {
        if (server != null) return
        server = ControlServer(PORT, { controlPage() }, { path, q -> onMain { handleApi(path, q) } }).also { it.start() }
    }

    /** Pushes the current settings into the view and the window. */
    private fun apply() {
        val v = view ?: return
        val p = params ?: return
        v.layoutMode = settings.layout
        v.scale = settings.size.scale
        v.compact = settings.compact
        v.opacity = settings.opacity / 100f
        place(v, p)
        try { wm.updateViewLayout(v, p) } catch (_: Exception) {}
        draw()
        settings.save(this)
    }

    private fun place(v: OverlayView, p: WindowManager.LayoutParams) {
        val edge = v.screenDp(48)
        val top = v.screenDp(72)        // clears the network logo most broadcasts put in the top corner
        val bottom = v.screenDp(40)
        val dx = v.screenDp(settings.dx)
        val dy = v.screenDp(settings.dy)
        p.width = ViewGroup.LayoutParams.WRAP_CONTENT
        when (settings.layout) {
            OverlayLayout.TOP_RIGHT -> { p.gravity = Gravity.TOP or Gravity.END; p.x = edge - dx; p.y = top + dy }
            OverlayLayout.TOP_LEFT -> { p.gravity = Gravity.TOP or Gravity.START; p.x = edge + dx; p.y = top + dy }
            OverlayLayout.BOTTOM_LEFT -> { p.gravity = Gravity.BOTTOM or Gravity.START; p.x = edge + dx; p.y = bottom - dy }
            OverlayLayout.BOTTOM_RIGHT -> { p.gravity = Gravity.BOTTOM or Gravity.END; p.x = edge - dx; p.y = bottom - dy }
            OverlayLayout.TICKER -> {
                p.gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
                p.width = v.resources.displayMetrics.widthPixels - edge * 2
                p.x = dx; p.y = v.screenDp(24) - dy
            }
        }
    }

    private fun draw() {
        val v = view ?: return
        val b = board
        v.visibility = if (settings.hidden || mode == null || b == null) View.GONE else View.VISIBLE
        if (b != null) v.render(b, slipIndex, page)
    }

    // ---------- Phone control ----------

    private fun controlPage(): String =
        resources.openRawResource(R.raw.control).bufferedReader().use { it.readText() }

    /** Runs on a server thread; does the work on the main thread and waits for the answer. */
    private fun onMain(work: () -> String): String {
        var out = "{}"
        val done = CountDownLatch(1)
        main.post {
            try { out = work() } catch (e: Exception) { out = JSONObject().put("error", e.message ?: "error").toString() }
            finally { done.countDown() }
        }
        done.await(3, TimeUnit.SECONDS)
        return out
    }

    private fun handleApi(path: String, q: Map<String, String>): String {
        if (path == "/api/set") {
            q["mode"]?.let { setMode(if (it == "demo" || it == "live") it else null) }
            q["layout"]?.let { n -> OverlayLayout.values().firstOrNull { it.name == n }?.let { settings.layout = it; settings.dx = 0; settings.dy = 0; page = 0 } }
            q["size"]?.let { n -> OverlaySize.values().firstOrNull { it.name == n }?.let { settings.size = it } }
            q["compact"]?.let { settings.compact = it == "1"; page = 0 }
            q["opacity"]?.toIntOrNull()?.let { settings.opacity = it.coerceIn(30, 100) }
            q["hidden"]?.let { settings.hidden = it == "1" }
            q["nudge"]?.let {
                when (it) {
                    "up" -> settings.dy -= 16
                    "down" -> settings.dy += 16
                    "left" -> settings.dx -= 16
                    "right" -> settings.dx += 16
                    "reset" -> { settings.dx = 0; settings.dy = 0 }
                }
            }
            if (q["next"] == "1") { slipIndex++; page = 0 }
            apply()
        }
        return state().toString()
    }

    private fun state(): JSONObject {
        val b = board
        val slip = b?.slips?.getOrNull(slipIndex % maxOf(1, b.slips.size))
        return JSONObject()
            .put("mode", mode ?: "off")
            .put("layout", settings.layout.name).put("size", settings.size.name)
            .put("compact", settings.compact).put("opacity", settings.opacity)
            .put("dx", settings.dx).put("dy", settings.dy).put("hidden", settings.hidden)
            .put("score", b?.scoreLine ?: "").put("clock", b?.clockLine ?: "")
            .put("slip", slip?.name ?: "").put("hits", slip?.hits ?: 0).put("legs", slip?.legs?.size ?: 0)
            .put("slips", b?.slips?.size ?: 0).put("note", b?.note ?: "")
    }

    private fun goForeground() {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Parlay overlay", NotificationManager.IMPORTANCE_LOW))
        val n = Notification.Builder(this, CHANNEL)
            .setContentTitle("Parlay Hub TV is running")
            .setContentText(phoneUrl()?.let { "Phone control: $it" } ?: "Open Parlay Hub TV to control it")
            .setSmallIcon(android.R.drawable.star_on)
            .setOngoing(true)
            .build()
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        else startForeground(1, n)
    }

    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        feed?.stop(); feed = null
        server?.stop(); server = null
        view?.let { try { wm.removeView(it) } catch (_: Exception) {} }
        view = null
        running = false; mode = null
        super.onDestroy()
    }
}
