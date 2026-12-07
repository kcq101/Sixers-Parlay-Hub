package com.kcq101.parlaytv

import android.app.Activity
import android.app.PictureInPictureParams
import android.content.pm.PackageManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Rational
import android.view.Gravity
import android.widget.FrameLayout
import android.widget.Toast

/**
 * The comparison test: the same graphic shown in a picture-in-picture window instead of an overlay.
 * Expect an opaque box that Android places and sizes itself — this is here to confirm that on the TCL.
 */
class PipActivity : Activity() {

    private val main = Handler(Looper.getMainLooper())
    private var feed: Feed? = null
    private lateinit var view: OverlayView
    private var slipIndex = 0
    private var page = 0
    private var board: Board? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (!packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)) {
            Toast.makeText(this, "This TV doesn't support picture-in-picture", Toast.LENGTH_LONG).show()
            finish(); return
        }
        view = OverlayView(this).apply { layoutMode = OverlayLayout.BOTTOM_RIGHT; legsPerPage = 3 }
        setContentView(FrameLayout(this).apply {
            setBackgroundColor(0xFF000000.toInt())
            addView(view, FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER))
        })
        feed = DemoFeed().also { it.start { b -> board = b; view.render(b, slipIndex, page) } }
        main.postDelayed(object : Runnable {
            override fun run() {
                page++
                board?.let { view.render(it, slipIndex, page) }
                main.postDelayed(this, 6000)
            }
        }, 6000)

        window.decorView.post {
            try {
                enterPictureInPictureMode(PictureInPictureParams.Builder().setAspectRatio(Rational(16, 9)).build())
                main.postDelayed({ YouTubeTv.open(this) }, 1200)
            } catch (e: Exception) {
                Toast.makeText(this, "Picture-in-picture failed: ${e.message}", Toast.LENGTH_LONG).show()
            }
        }
    }

    override fun onDestroy() {
        main.removeCallbacksAndMessages(null)
        feed?.stop()
        super.onDestroy()
    }
}
