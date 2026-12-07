package com.kcq101.parlaytv

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

enum class OverlayLayout(val label: String) {
    TOP_RIGHT("top right"), TOP_LEFT("top left"), BOTTOM_LEFT("bottom left"), BOTTOM_RIGHT("bottom right"), TICKER("bottom ticker");
    fun next() = values()[(ordinal + 1) % values().size]
}

enum class OverlaySize(val label: String, val scale: Float) {
    SMALL("small", 0.72f), MEDIUM("medium", 0.86f), LARGE("large", 1.0f)
}

object Palette {
    val BG = 0xCC0A1830.toInt()          // dark navy, ~80% opaque so the game shows through
    val STROKE = 0x33FFFFFF
    val RED = 0xFFED174C.toInt()
    val BLUE = 0xFF1D6FD1.toInt()
    val GREEN = 0xFF2BD576.toInt()
    val APPROACH = 0xFF4DA8FF.toInt()
    val TEXT = Color.WHITE
    val MUTED = 0xFF9FB3D1.toInt()
    val TRACK = 0x33FFFFFF
    val PENDING = 0xFF5B6B82.toInt()

    fun of(s: LegStatus) = when (s) {
        LegStatus.HIT -> GREEN
        LegStatus.MISS -> RED
        LegStatus.CLOSE -> APPROACH
        LegStatus.LIVE -> 0xFFDDE6F2.toInt()
        LegStatus.PENDING -> PENDING
    }

    fun glyph(s: LegStatus) = when (s) {
        LegStatus.HIT -> "✓"
        LegStatus.MISS -> "✕"
        LegStatus.CLOSE -> "▲"
        LegStatus.LIVE -> "●"
        LegStatus.PENDING -> "○"
    }
}

/** The graphic drawn over the broadcast: a card in a corner, or a ticker along the bottom. */
class OverlayView(ctx: Context) : FrameLayout(ctx) {

    private val condensed = Typeface.create("sans-serif-condensed", Typeface.BOLD)
    private val lastProgress = mutableMapOf<String, Float>()
    private val lastStatus = mutableMapOf<String, LegStatus>()

    var layoutMode = OverlayLayout.TOP_RIGHT
    var legsPerPage = 5
    /** Shrinks or grows everything in the graphic. */
    var scale = 1f
    /** Compact: score, parlay name, hits and the colored segments only — no leg rows. */
    var compact = false
    /** Panel opacity, 0.3 (very see-through) to 1.0 (solid). Text always stays solid. */
    var opacity = 0.8f

    /** Size inside the graphic (follows scale). */
    fun dp(v: Int) = (v * resources.displayMetrics.density * scale).toInt()
    /** Plain size on screen (for window margins; ignores scale). */
    fun screenDp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun dpf(v: Float) = v * resources.displayMetrics.density * scale

    /** How many pages of legs the current slip needs in this layout. */
    fun pagesFor(slip: SlipState?): Int {
        if (compact) return 1
        val per = if (layoutMode == OverlayLayout.TICKER) 4 else legsPerPage
        val n = slip?.legs?.size ?: 0
        return if (n == 0) 1 else (n + per - 1) / per
    }

    fun render(board: Board, slipIndex: Int, page: Int) {
        removeAllViews()
        slipCount = maxOf(1, board.slips.size)
        val slip = board.slips.getOrNull(if (board.slips.isEmpty()) 0 else slipIndex % board.slips.size)
        val v = if (layoutMode == OverlayLayout.TICKER) ticker(board, slip, slipIndex, page) else card(board, slip, slipIndex, page)
        addView(v)
        // Remember every leg's status, shown or not, so a row only flashes when it really just changed —
        // not when paging brings back a leg that hit a while ago.
        board.slips.forEach { s -> s.legs.forEach { l -> lastStatus["${s.name}|${l.def}"] = l.status } }
    }

    // ---------- Card ----------

    private fun card(board: Board, slip: SlipState?, slipIndex: Int, page: Int): View {
        val box = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            background = panel(dpf(12f))
            setPadding(dp(14), dp(10), dp(14), dp(12))
            layoutParams = LayoutParams(dp(if (compact) 260 else 330), ViewGroup.LayoutParams.WRAP_CONTENT)
        }

        // Header: red tab, PARLAY HUB, score + clock on the right.
        val head = row()
        head.addView(View(context).apply {
            background = rounded(Palette.RED, dpf(2f))
            layoutParams = LinearLayout.LayoutParams(dp(4), dp(16)).apply { marginEnd = dp(8) }
        })
        head.addView(label("PARLAY HUB", 11f, Palette.MUTED, condensed).apply { letterSpacing = 0.12f })
        if (board.live) head.addView(label(" ● LIVE", 10f, Palette.RED, condensed))
        head.addView(spacer())
        head.addView(label(board.scoreLine, 14f, Palette.TEXT, condensed))
        box.addView(head)
        if (board.clockLine.isNotBlank()) {
            box.addView(label(board.clockLine, 11f, Palette.MUTED).apply {
                gravity = Gravity.END
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            })
        }

        if (slip == null) {
            box.addView(label(board.note ?: "No parlay for tonight yet", 13f, Palette.MUTED).apply { setPadding(0, dp(6), 0, 0) })
            return box
        }

        // Slip title + hits.
        val title = row().apply { setPadding(0, dp(6), 0, dp(4)) }
        title.addView(label(slip.name, 17f, Palette.TEXT, condensed).apply {
            maxLines = 1; ellipsize = TextUtils.TruncateAt.END
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        val hitColor = if (slip.busted) Palette.RED else if (slip.hits == slip.legs.size) Palette.GREEN else Palette.APPROACH
        title.addView(label("${slip.hits}/${slip.legs.size} hit", 15f, hitColor, condensed))
        box.addView(title)

        // Segmented bar: one segment per leg.
        box.addView(SegmentsView(context, slip.legs.map { it.status }).apply {
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(6)).apply { bottomMargin = dp(8) }
        })

        if (compact) {
            board.note?.let { box.addView(label(it, 10f, Palette.MUTED)) }
            return box
        }

        // Legs on this page.
        val per = legsPerPage
        val pages = pagesFor(slip)
        val p = page % pages
        slip.legs.drop(p * per).take(per).forEach { leg -> box.addView(legRow(slip.name, leg)) }

        // Footer: page / slip position and any note.
        val bits = mutableListOf<String>()
        if (pages > 1) bits += "Legs ${p * per + 1}–${minOf((p + 1) * per, slip.legs.size)} of ${slip.legs.size}"
        if (slipCount > 1) bits += "Parlay ${slipIndex % slipCount + 1} of $slipCount"
        board.note?.let { bits += it }
        if (bits.isNotEmpty()) box.addView(label(bits.joinToString("  ·  "), 10f, Palette.MUTED).apply { setPadding(0, dp(6), 0, 0) })
        return box
    }

    /** Set by the service before render so the footer can say "Parlay 1 of 2". */
    var slipCount = 1

    private fun legRow(slipName: String, leg: LegState): View {
        val key = "$slipName|${leg.def}"
        val color = Palette.of(leg.status)
        val r = row().apply {
            setPadding(dp(4), dp(3), dp(4), dp(3))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        }
        r.addView(label(Palette.glyph(leg.status), 13f, color, condensed).apply {
            layoutParams = LinearLayout.LayoutParams(dp(18), ViewGroup.LayoutParams.WRAP_CONTENT)
        })
        r.addView(label(leg.label(), 14f, if (leg.status == LegStatus.MISS) Palette.MUTED else Palette.TEXT).apply {
            maxLines = 1; ellipsize = TextUtils.TruncateAt.END
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        r.addView(ProgressView(context, lastProgress[key] ?: 0f, leg.progress(), color).apply {
            layoutParams = LinearLayout.LayoutParams(dp(64), dp(6)).apply { marginStart = dp(8); marginEnd = dp(8) }
        })
        r.addView(label(leg.valueText(), 14f, color, condensed).apply {
            gravity = Gravity.END
            layoutParams = LinearLayout.LayoutParams(dp(48), ViewGroup.LayoutParams.WRAP_CONTENT)
        })
        flashIfChanged(r, key, leg)
        lastProgress[key] = leg.progress()
        lastStatus[key] = leg.status
        return r
    }

    /** A leg that just hit or busted flashes its row once. */
    private fun flashIfChanged(v: View, key: String, leg: LegState) {
        val before = lastStatus[key] ?: return
        if (before == leg.status || (leg.status != LegStatus.HIT && leg.status != LegStatus.MISS)) return
        val c = Palette.of(leg.status)
        val bg = GradientDrawable().apply { cornerRadius = dpf(6f) }
        v.background = bg
        ValueAnimator.ofInt(0x99, 0).apply {
            duration = 2400
            addUpdateListener { bg.setColor((it.animatedValue as Int shl 24) or (c and 0x00FFFFFF)) }
            start()
        }
    }

    // ---------- Ticker ----------

    private fun ticker(board: Board, slip: SlipState?, slipIndex: Int, page: Int): View {
        val bar = row().apply {
            background = panel(dpf(8f))
            setPadding(dp(4), dp(4), dp(16), dp(4))
            layoutParams = LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(44))
            minimumHeight = dp(44)
        }
        bar.addView(label("PARLAY HUB", 13f, Palette.TEXT, condensed).apply {
            background = rounded(Palette.RED, dpf(6f))
            setPadding(dp(10), dp(6), dp(10), dp(6))
            letterSpacing = 0.1f
        })
        bar.addView(label("  ${board.scoreLine}", 15f, Palette.TEXT, condensed))
        if (board.clockLine.isNotBlank()) bar.addView(label("  ${board.clockLine}", 12f, Palette.MUTED))
        bar.addView(divider())
        if (slip == null) {
            bar.addView(label(board.note ?: "No parlay for tonight yet", 13f, Palette.MUTED))
            return bar
        }
        val hitColor = if (slip.busted) Palette.RED else if (slip.hits == slip.legs.size) Palette.GREEN else Palette.APPROACH
        bar.addView(label(slip.name, 14f, Palette.TEXT, condensed))
        bar.addView(label("  ${slip.hits}/${slip.legs.size}", 14f, hitColor, condensed))
        bar.addView(SegmentsView(context, slip.legs.map { it.status }).apply {
            layoutParams = LinearLayout.LayoutParams(dp(90), dp(6)).apply { marginStart = dp(10) }
        })
        if (compact) return bar
        bar.addView(divider())
        val per = 4
        val pages = pagesFor(slip)
        val p = page % pages
        val chips = row().apply { layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f) }
        slip.legs.drop(p * per).take(per).forEachIndexed { i, leg ->
            val c = Palette.of(leg.status)
            if (i > 0) chips.addView(label("   ", 13f, Palette.MUTED))
            chips.addView(label("${Palette.glyph(leg.status)} ", 13f, c, condensed))
            chips.addView(label(leg.label(), 13f, Palette.TEXT).apply { maxLines = 1 })
            chips.addView(label(" ${leg.valueText()}", 13f, c, condensed))
            lastStatus["${slip.name}|${leg.def}"] = leg.status
        }
        bar.addView(chips)
        if (pages > 1 || slipCount > 1) bar.addView(label("${p + 1}/$pages", 11f, Palette.MUTED))
        return bar
    }

    // ---------- Helpers ----------

    private fun panel(radius: Float) = GradientDrawable().apply {
        val a = (this@OverlayView.opacity.coerceIn(0.2f, 1f) * 255).toInt()
        setColor((a shl 24) or (Palette.BG and 0x00FFFFFF)); cornerRadius = radius; setStroke(maxOf(1, dp(1)), Palette.STROKE)
    }

    private fun rounded(color: Int, radius: Float) = GradientDrawable().apply { setColor(color); cornerRadius = radius }

    private fun row() = LinearLayout(context).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
    }

    private fun spacer() = View(context).apply { layoutParams = LinearLayout.LayoutParams(0, 1, 1f) }

    private fun divider() = View(context).apply {
        setBackgroundColor(Palette.STROKE)
        layoutParams = LinearLayout.LayoutParams(dp(1), dp(22)).apply { marginStart = dp(12); marginEnd = dp(12) }
    }

    private fun label(text: String, sp: Float, color: Int, face: Typeface? = null) = TextView(context).apply {
        this.text = text
        setTextSize(TypedValue.COMPLEX_UNIT_SP, sp * scale)
        setTextColor(color)
        if (face != null) typeface = face
        setShadowLayer(dpf(2f), 0f, dpf(1f), 0x99000000.toInt())
        includeFontPadding = false
    }
}

/** A thin progress bar that slides from its old value to the new one. */
class ProgressView(ctx: Context, from: Float, private val to: Float, private val color: Int) : View(ctx) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val rect = RectF()
    private var value = from

    init {
        if (from != to) ValueAnimator.ofFloat(from, to).apply {
            duration = 900
            addUpdateListener { value = it.animatedValue as Float; invalidate() }
            start()
        } else value = to
    }

    override fun onDraw(c: Canvas) {
        val r = height / 2f
        paint.color = Palette.TRACK
        rect.set(0f, 0f, width.toFloat(), height.toFloat()); c.drawRoundRect(rect, r, r, paint)
        if (value > 0f) {
            paint.color = color
            rect.set(0f, 0f, width * value, height.toFloat()); c.drawRoundRect(rect, r, r, paint)
        }
    }
}

/** One small segment per leg, colored by status — the whole parlay at a glance. */
class SegmentsView(ctx: Context, private val statuses: List<LegStatus>) : View(ctx) {
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val rect = RectF()

    override fun onDraw(c: Canvas) {
        if (statuses.isEmpty()) return
        val gap = 3 * resources.displayMetrics.density
        val w = (width - gap * (statuses.size - 1)) / statuses.size
        val r = height / 2f
        statuses.forEachIndexed { i, s ->
            paint.color = if (s == LegStatus.LIVE) Palette.TRACK else Palette.of(s)
            val x = i * (w + gap)
            rect.set(x, 0f, x + w, height.toFloat()); c.drawRoundRect(rect, r, r, paint)
        }
    }
}
