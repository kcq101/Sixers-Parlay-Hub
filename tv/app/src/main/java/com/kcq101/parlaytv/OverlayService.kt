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
import android.view.ViewGroup
import android.view.WindowManager

/**
 * Draws the overlay window on top of whatever app is playing (YouTube TV), using the
 * "draw over other apps" permission. The window never takes focus, so the remote keeps
 * controlling the game underneath.
 */
class OverlayService : Service() {

    companion object {
        const val ACTION_START = "start"
        const val ACTION_MOVE = "move"
        const val ACTION_NEXT = "next"
        const val ACTION_STOP = "stop"
        const val EXTRA_LIVE = "live"
        private const val CHANNEL = "overlay"

        @Volatile var running = false
            private set
        @Volatile var runningLive = false
            private set

        fun send(ctx: Context, action: String, live: Boolean = false) {
            val i = Intent(ctx, OverlayService::class.java).setAction(action).putExtra(EXTRA_LIVE, live)
            if (action == ACTION_START) ctx.startForegroundService(i)
            else if (running) ctx.startService(i)
        }

        fun layout(ctx: Context): OverlayLayout {
            val name = ctx.getSharedPreferences("tv", MODE_PRIVATE).getString("layout", null)
            return OverlayLayout.values().firstOrNull { it.name == name } ?: OverlayLayout.BOTTOM_RIGHT
        }
    }

    private val main = Handler(Looper.getMainLooper())
    private lateinit var wm: WindowManager
    private var view: OverlayView? = null
    private var params: WindowManager.LayoutParams? = null
    private var feed: Feed? = null
    private var board: Board? = null
    private var slipIndex = 0
    private var page = 0

    // Every 8 seconds, show the next page of legs; after the last page, the next parlay.
    private val rotate = object : Runnable {
        override fun run() {
            val b = board
            if (b != null && view != null) {
                val slip = b.slips.getOrNull(slipIndex % maxOf(1, b.slips.size))
                page++
                if (page >= view!!.pagesFor(slip)) { page = 0; slipIndex++ }
                draw()
            }
            main.postDelayed(this, 8000)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        wm = getSystemService(WINDOW_SERVICE) as WindowManager
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> {
                goForeground()
                if (!Settings.canDrawOverlays(this)) { stopSelf(); return START_NOT_STICKY }
                start(intent.getBooleanExtra(EXTRA_LIVE, false))
            }
            ACTION_MOVE -> {
                val next = layout(this).next()
                getSharedPreferences("tv", MODE_PRIVATE).edit().putString("layout", next.name).apply()
                view?.layoutMode = next
                page = 0
                applyLayout()
                draw()
            }
            ACTION_NEXT -> { slipIndex++; page = 0; draw() }
            ACTION_STOP -> stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun start(live: Boolean) {
        feed?.stop()
        if (view == null) {
            val v = OverlayView(this).apply { layoutMode = layout(this@OverlayService) }
            val p = WindowManager.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
            )
            view = v; params = p
            applyLayout(add = true)
            main.postDelayed(rotate, 8000)
        }
        board = null; slipIndex = 0; page = 0
        running = true; runningLive = live
        feed = (if (live) LiveFeed() else DemoFeed()).also { f ->
            f.start { b -> board = b; draw() }
        }
    }

    private fun applyLayout(add: Boolean = false) {
        val v = view ?: return
        val p = params ?: return
        val mode = v.layoutMode
        val edge = v.dp(48)
        when (mode) {
            OverlayLayout.BOTTOM_RIGHT -> { p.gravity = Gravity.BOTTOM or Gravity.END; p.width = ViewGroup.LayoutParams.WRAP_CONTENT; p.x = edge; p.y = v.dp(40) }
            OverlayLayout.TOP_RIGHT -> { p.gravity = Gravity.TOP or Gravity.END; p.width = ViewGroup.LayoutParams.WRAP_CONTENT; p.x = edge; p.y = v.dp(32) }
            OverlayLayout.TICKER -> { p.gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL; p.width = v.resources.displayMetrics.widthPixels - edge * 2; p.x = 0; p.y = v.dp(24) }
        }
        if (add) wm.addView(v, p) else wm.updateViewLayout(v, p)
    }

    private fun draw() {
        val b = board ?: return
        view?.render(b, slipIndex, page)
    }

    private fun goForeground() {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Parlay overlay", NotificationManager.IMPORTANCE_LOW))
        val n = Notification.Builder(this, CHANNEL)
            .setContentTitle("Parlay Hub overlay is on")
            .setContentText("Open Parlay Hub TV to move or stop it")
            .setSmallIcon(android.R.drawable.star_on)
            .setOngoing(true)
            .build()
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        else startForeground(1, n)
    }

    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        feed?.stop(); feed = null
        view?.let { try { wm.removeView(it) } catch (_: Exception) {} }
        view = null
        running = false; runningLive = false
        super.onDestroy()
    }
}
