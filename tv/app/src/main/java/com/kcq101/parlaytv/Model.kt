package com.kcq101.parlaytv

import kotlin.math.floor

enum class LegStatus { PENDING, LIVE, CLOSE, HIT, MISS }

/** One leg as written in tonight.json: "line" is the X+ threshold (Over 26.5 = 27). */
data class LegDef(val player: String, val stat: String, val line: Double) {
    val isGameLine get() = stat == "ml" || stat == "spread"
}

data class SlipDef(val name: String, val legs: List<LegDef>)

/** A leg plus where it stands right now. For moneyline/spread, value is the Sixers' margin. */
data class LegState(val def: LegDef, val value: Double?, val status: LegStatus) {

    fun label(): String {
        if (def.stat == "ml") return "Sixers ML"
        if (def.stat == "spread") return "Sixers ${signed(def.line)}"
        val last = def.player.trim().split(" ").lastOrNull { it.isNotBlank() && !it.matches(Regex("(?i)jr\\.?|sr\\.?|ii|iii|iv")) } ?: def.player
        return "$last ${num(def.line)}+ ${STAT_NAMES[def.stat] ?: def.stat.uppercase()}"
    }

    fun valueText(): String {
        val v = value ?: return "—"
        return if (def.isGameLine) signed(v) else "${num(v)}/${num(def.line)}"
    }

    /** 0..1 fill for the progress bar. */
    fun progress(): Float {
        val v = value ?: return 0f
        if (def.isGameLine) {
            val cushion = v + (if (def.stat == "ml") 0.0 else def.line)
            return ((cushion + 15.0) / 30.0).coerceIn(0.0, 1.0).toFloat()
        }
        if (def.line <= 0) return 1f
        return (v / def.line).coerceIn(0.0, 1.0).toFloat()
    }

    companion object {
        val STAT_NAMES = mapOf(
            "pts" to "PTS", "reb" to "REB", "ast" to "AST", "stl" to "STL",
            "blk" to "BLK", "tpm" to "3PM", "pra" to "PRA"
        )

        fun num(d: Double) = if (d == floor(d)) d.toLong().toString() else d.toString()
        fun signed(d: Double) = if (d > 0) "+${num(d)}" else num(d)

        /** state is ESPN's: "pre", "in" or "post". */
        fun evaluate(def: LegDef, value: Double?, state: String): LegStatus {
            if (value == null || state == "pre") return LegStatus.PENDING
            if (def.isGameLine) {
                val covering = if (def.stat == "ml") value > 0 else value + def.line > 0
                return when {
                    state == "post" -> if (covering) LegStatus.HIT else LegStatus.MISS
                    covering -> LegStatus.CLOSE
                    else -> LegStatus.LIVE
                }
            }
            return when {
                value >= def.line -> LegStatus.HIT
                state == "post" -> LegStatus.MISS
                def.line > 0 && value / def.line >= 0.75 -> LegStatus.CLOSE
                else -> LegStatus.LIVE
            }
        }
    }
}

data class SlipState(val name: String, val legs: List<LegState>) {
    val hits get() = legs.count { it.status == LegStatus.HIT }
    val busted get() = legs.any { it.status == LegStatus.MISS }
}

/** Everything the overlay draws. */
data class Board(
    val scoreLine: String,     // "PHI 54  DET 49"
    val clockLine: String,     // "Q3 6:12" / "Final" / "Thu 7:00 PM"
    val slips: List<SlipState>,
    val note: String? = null,  // "Demo data", errors
    val live: Boolean = false
)
