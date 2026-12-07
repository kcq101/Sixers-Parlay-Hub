package com.kcq101.parlaytv

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

object YouTubeTv {
    const val PKG = "com.google.android.youtube.tvunplugged"

    fun installed(ctx: Context) = try { ctx.packageManager.getPackageInfo(PKG, 0); true } catch (e: PackageManager.NameNotFoundException) { false }

    fun open(ctx: Context): Boolean {
        val pm = ctx.packageManager
        val i = pm.getLeanbackLaunchIntentForPackage(PKG) ?: pm.getLaunchIntentForPackage(PKG) ?: return false
        ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        return true
    }
}

/** The control screen: start/stop the overlay, move it, and jump to YouTube TV. */
class MainActivity : Activity() {

    private lateinit var status: TextView
    private val main = Handler(Looper.getMainLooper())

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val d = resources.displayMetrics.density
        fun dp(v: Int) = (v * d).toInt()

        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(56), dp(32), dp(56), dp(32))
            setBackgroundColor(0xFF0A1830.toInt())
        }
        col.addView(TextView(this).apply {
            text = "Parlay Hub TV"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 28f)
            typeface = Typeface.create("sans-serif-condensed", Typeface.BOLD)
            setTextColor(0xFFFFFFFF.toInt())
        })
        col.addView(TextView(this).apply {
            text = "Overlay test build ${versionName()}"
            setTextColor(0xFF9FB3D1.toInt())
            setPadding(0, 0, 0, dp(12))
        })
        status = TextView(this).apply {
            setTextColor(0xFFDDE6F2.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setPadding(0, 0, 0, dp(16))
            setTextIsSelectable(false)
        }
        col.addView(status)

        val grid = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val left = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val right = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(24), 0, 0, 0) }
        grid.addView(left, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        grid.addView(right, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        col.addView(grid)

        fun btn(parent: LinearLayout, label: String, onClick: () -> Unit): Button = Button(this).apply {
            text = label
            isAllCaps = false
            setOnClickListener { onClick(); main.postDelayed({ refresh() }, 300) }
            parent.addView(this, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(6) })
        }

        val first = btn(left, "Start overlay — demo game") { startOverlay(false) }
        btn(left, "Start overlay — tonight's real parlay (live)") { startOverlay(true) }
        btn(left, "Open YouTube TV") {
            if (!YouTubeTv.open(this)) Toast.makeText(this, "YouTube TV isn't installed", Toast.LENGTH_LONG).show()
        }
        btn(left, "Turn overlay off") { OverlayService.send(this, OverlayService.ACTION_OFF) }

        btn(right, "Move overlay to the next spot") { OverlayService.send(this, OverlayService.ACTION_MOVE) }
        btn(right, "Next parlay") { OverlayService.send(this, OverlayService.ACTION_NEXT) }
        btn(right, "Compare: picture-in-picture test") { startActivity(Intent(this, PipActivity::class.java)) }
        btn(right, "Overlay permission settings") { openPermissionSettings() }

        setContentView(ScrollView(this).apply { addView(col); isFillViewport = true })
        first.requestFocus()
    }

    override fun onResume() {
        super.onResume()
        // Keep the phone control page running whenever the app has been opened.
        if (Settings.canDrawOverlays(this) && !OverlayService.running) OverlayService.send(this, OverlayService.ACTION_IDLE)
        refresh()
        main.postDelayed({ refresh() }, 1500)
    }

    private fun startOverlay(live: Boolean) {
        if (!Settings.canDrawOverlays(this)) {
            Toast.makeText(this, "Overlay permission isn't granted yet — see the instructions on screen", Toast.LENGTH_LONG).show()
            return
        }
        OverlayService.send(this, OverlayService.ACTION_START, live)
    }

    private fun openPermissionSettings() {
        try {
            startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(this, "This TV hides that setting. Use the ADB command on screen.", Toast.LENGTH_LONG).show()
        }
    }

    private fun refresh() {
        val perm = Settings.canDrawOverlays(this)
        val pip = packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)
        val lines = mutableListOf<String>()
        lines += if (perm) "✅  Overlay permission granted"
        else "❌  Overlay permission not granted. Run this once from ADB (computer or a phone ADB app like Bugjaeger):\n" +
            "     adb shell appops set $packageName SYSTEM_ALERT_WINDOW allow"
        val st = OverlaySettings.load(this)
        val m = OverlayService.mode
        lines += if (m != null) "▶  Overlay on ($m) — ${st.layout.label}, ${st.size.label}${if (st.compact) ", compact" else ""}${if (st.hidden) ", hidden" else ""}"
        else "■  Overlay off"
        val url = OverlayService.phoneUrl()
        lines += if (perm && url != null) "📱  Phone control: open  $url  on your phone (same Wi‑Fi)"
        else if (perm) "📱  Phone control: connect the TV to Wi‑Fi to use it"
        else "📱  Phone control starts once the overlay permission is granted"
        lines += "YouTube TV installed: ${if (YouTubeTv.installed(this)) "yes" else "no"}   ·   Picture-in-picture supported: ${if (pip) "yes" else "no"}"
        lines += "Test: start the demo, open YouTube TV, play a channel. The overlay should stay on top and the remote should still control YouTube TV."
        status.text = lines.joinToString("\n\n")
    }

    private fun versionName(): String = try { packageManager.getPackageInfo(packageName, 0).versionName ?: "" } catch (e: Exception) { "" }
}
