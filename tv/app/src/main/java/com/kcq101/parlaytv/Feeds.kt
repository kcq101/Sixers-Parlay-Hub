package com.kcq101.parlaytv

import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.Normalizer
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.random.Random

/** Something that produces a Board over time. */
interface Feed {
    fun start(onBoard: (Board) -> Unit)
    fun stop()
}

object Net {
    const val SITE = "https://kcq101.github.io/Sixers-Parlay-Hub"
    const val ESPN = "https://site.api.espn.com/apis/site/v2/sports/basketball/nba"

    fun getJson(url: String): JSONObject {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 12000
        c.readTimeout = 12000
        c.setRequestProperty("User-Agent", "ParlayHubTV/0.1 (Android TV)")
        try {
            if (c.responseCode !in 200..299) throw RuntimeException("HTTP ${c.responseCode} from ${URL(url).host}")
            return JSONObject(c.inputStream.bufferedReader().use { it.readText() })
        } finally {
            c.disconnect()
        }
    }
}

/** The parts of data/tonight.json the TV needs. */
data class Tonight(
    val date: String, val opp: String, val tip: String,
    val espnId: String?, val slips: List<SlipDef>
) {
    companion object {
        fun load(): Tonight {
            val js = Net.getJson("${Net.SITE}/data/tonight.json?_=${System.currentTimeMillis()}")
            val game = js.optJSONObject("game") ?: JSONObject()
            val slips = mutableListOf<SlipDef>()
            val arr = js.optJSONArray("slips") ?: JSONArray()
            for (i in 0 until arr.length()) {
                val s = arr.optJSONObject(i) ?: continue
                val legs = mutableListOf<LegDef>()
                val la = s.optJSONArray("legs") ?: JSONArray()
                for (j in 0 until la.length()) {
                    val l = la.optJSONObject(j) ?: continue
                    val line = l.optDouble("line", Double.NaN)
                    if (line.isNaN()) continue
                    legs += LegDef(l.optString("player"), l.optString("stat"), line)
                }
                if (legs.isNotEmpty()) slips += SlipDef(s.optString("name", "Slip ${i + 1}"), legs)
            }
            val espnId = if (game.has("espnId") && !game.isNull("espnId")) game.optString("espnId") else null
            return Tonight(
                game.optString("date"), game.optString("opp"), game.optString("tip"),
                espnId, slips
            )
        }

        /** Used if the site can't be reached, so the demo still has something to show. */
        val FALLBACK = Tonight(
            "", "DET", "7:00 PM ET", null, listOf(
                SlipDef(
                    "Props only", listOf(
                        LegDef("Tyrese Maxey", "pra", 28.0), LegDef("Tyrese Maxey", "tpm", 2.0),
                        LegDef("VJ Edgecombe", "pra", 15.0), LegDef("VJ Edgecombe", "stl", 1.0),
                        LegDef("LeBron James", "pra", 25.0), LegDef("Joel Embiid", "reb", 8.0)
                    )
                ),
                SlipDef(
                    "With moneyline", listOf(
                        LegDef("Tyrese Maxey", "pra", 28.0), LegDef("LeBron James", "stl", 1.0),
                        LegDef("76ers", "ml", 0.0)
                    )
                )
            )
        )
    }
}

/** A worker thread for network calls, with results handed back on the main thread. */
abstract class ThreadedFeed : Feed {
    private var thread: HandlerThread? = null
    protected var worker: Handler? = null
    private val main = Handler(Looper.getMainLooper())
    private var sink: ((Board) -> Unit)? = null
    @Volatile protected var stopped = false

    override fun start(onBoard: (Board) -> Unit) {
        sink = onBoard
        stopped = false
        val t = HandlerThread("feed").also { it.start() }
        thread = t
        worker = Handler(t.looper)
        worker?.post { tick() }
    }

    override fun stop() {
        stopped = true
        worker?.removeCallbacksAndMessages(null)
        thread?.quitSafely()
        thread = null
        worker = null
    }

    protected fun emit(b: Board) { if (!stopped) main.post { if (!stopped) sink?.invoke(b) } }
    protected fun again(ms: Long) { if (!stopped) worker?.postDelayed({ tick() }, ms) }

    /** Runs on the worker thread. Must call again() to keep going. */
    protected abstract fun tick()
}

/**
 * A fake game that runs tonight's real slips from first tip to the final buzzer in about four minutes,
 * then starts over. Used to prove the overlay draws over YouTube TV without waiting for a game.
 */
class DemoFeed : ThreadedFeed() {
    private var tonight: Tonight? = null
    private var t0 = 0L
    private val rnd = Random(System.currentTimeMillis())
    private var finals = mapOf<LegDef, Double>()
    private val gameMs = 240_000L
    private val holdMs = 20_000L

    override fun tick() {
        if (tonight == null) {
            tonight = try { Tonight.load().takeIf { it.slips.isNotEmpty() } } catch (e: Exception) { null } ?: Tonight.FALLBACK
            restart()
        }
        val tn = tonight!!
        val elapsed = System.currentTimeMillis() - t0
        if (elapsed > gameMs + holdMs) { restart(); again(500); return }

        val f = (elapsed.toDouble() / gameMs).coerceIn(0.0, 1.0)
        val state = if (f >= 1.0) "post" else "in"
        // Stats grow unevenly, like a real game: most of the total, plus a bit of noise, by this point.
        fun soFar(final: Double): Double {
            val wobble = (rnd.nextDouble() - 0.5) * 0.06
            return kotlin.math.floor(final * (f + wobble).coerceIn(0.0, 1.0)).coerceAtLeast(0.0)
        }
        val margin = Math.round(finals[MARGIN]!! * f + (rnd.nextDouble() - 0.5) * 6 * (1 - f)).toDouble()
        val phi = Math.round(112 * f).toInt()
        val opp = (phi - margin).toInt().coerceAtLeast(0)

        val slips = tn.slips.map { s ->
            SlipState(s.name, s.legs.map { d ->
                val v = if (d.isGameLine) margin else soFar(finals[d] ?: 0.0)
                LegState(d, v, LegState.evaluate(d, v, state))
            })
        }
        emit(Board("PHI $phi  ${tn.opp.ifBlank { "OPP" }} $opp", clock(f), slips, "Demo game — fake stats", live = true))
        again(2000)
    }

    private fun restart() {
        t0 = System.currentTimeMillis()
        val m = mutableMapOf<LegDef, Double>()
        tonight!!.slips.flatMap { it.legs }.forEach { d ->
            // Most legs land, a few fall short — so you see green, red and blue.
            m[d] = kotlin.math.floor(d.line * (0.65 + rnd.nextDouble() * 0.8))
        }
        m[MARGIN] = (rnd.nextInt(-8, 16)).toDouble()
        finals = m
    }

    private fun clock(f: Double): String {
        if (f >= 1.0) return "Final"
        val mins = f * 48
        val q = (mins / 12).toInt().coerceAtMost(3) + 1
        val left = 12 - (mins - (q - 1) * 12)
        val m = left.toInt()
        val s = ((left - m) * 60).toInt()
        return "Q$q $m:${s.toString().padStart(2, '0')}"
    }

    private companion object { val MARGIN = LegDef("_margin", "_", 0.0) }
}

/** Tonight's real slips, scored from ESPN's free public box score. */
class LiveFeed : ThreadedFeed() {
    private var tonight: Tonight? = null
    private var loadedAt = 0L
    private var eventId: String? = null
    private var last: Board? = null

    override fun tick() {
        try {
            if (tonight == null || System.currentTimeMillis() - loadedAt > 10 * 60_000) {
                val fresh = Tonight.load()
                if (tonight?.date != fresh.date) eventId = fresh.espnId
                tonight = fresh
                loadedAt = System.currentTimeMillis()
            }
            val tn = tonight!!
            val id = eventId ?: findEvent(tn).also { eventId = it }
            if (id == null) {
                emit(pregame(tn, "ESPN doesn't list this game yet"))
                again(10 * 60_000); return
            }
            val box = parseSummary(Net.getJson("${Net.ESPN}/summary?event=$id&_=${System.currentTimeMillis()}"))
            val margin = (box.score["PHI"] ?: 0) - (box.score[tn.opp] ?: 0)
            val slips = tn.slips.map { s ->
                SlipState(s.name, s.legs.map { d ->
                    val v: Double? = when {
                        box.state == "pre" -> null
                        d.isGameLine -> margin.toDouble()
                        else -> box.players[norm(d.player)]?.get(d.stat) ?: 0.0
                    }
                    LegState(d, v, LegState.evaluate(d, v, box.state))
                })
            }
            val b = if (box.state == "pre") pregame(tn, null).copy(slips = slips) else Board(
                "PHI ${box.score["PHI"] ?: 0}  ${tn.opp} ${box.score[tn.opp] ?: 0}",
                if (box.state == "post") "Final" else box.detail, slips, null, live = box.state == "in"
            )
            last = b
            emit(b)
            again(when (box.state) { "in" -> 30_000L; "pre" -> 5 * 60_000L; else -> 10 * 60_000L })
        } catch (e: Exception) {
            val msg = "Can't update: ${e.message ?: e.javaClass.simpleName}"
            emit(last?.copy(note = msg) ?: Board("Parlay Hub", "", emptyList(), msg))
            again(60_000)
        }
    }

    private fun pregame(tn: Tonight, note: String?): Board {
        val day = try {
            val inF = SimpleDateFormat("yyyy-MM-dd", Locale.US)
            val d = inF.parse(tn.date)!!
            val today = inF.format(Date())
            if (tn.date == today) "Tonight" else SimpleDateFormat("EEE MMM d", Locale.US).format(d)
        } catch (e: Exception) { tn.date }
        val slips = tn.slips.map { s -> SlipState(s.name, s.legs.map { LegState(it, null, LegStatus.PENDING) }) }
        return Board("PHI vs ${tn.opp}", "$day · ${tn.tip.replace(" ET", "")}", slips, note)
    }

    private fun findEvent(tn: Tonight): String? {
        val sb = Net.getJson("${Net.ESPN}/scoreboard?dates=${tn.date.replace("-", "")}&_=${System.currentTimeMillis()}")
        val want = TO_ESPN[tn.opp] ?: tn.opp
        val evs = sb.optJSONArray("events") ?: return null
        for (i in 0 until evs.length()) {
            val ev = evs.optJSONObject(i) ?: continue
            val comps = ev.optJSONArray("competitions")?.optJSONObject(0)?.optJSONArray("competitors") ?: continue
            val abbrs = (0 until comps.length()).map { comps.optJSONObject(it)?.optJSONObject("team")?.optString("abbreviation") }
            if ("PHI" in abbrs && want in abbrs) return ev.optString("id")
        }
        return null
    }

    data class Box(val state: String, val detail: String, val score: Map<String, Int>, val players: Map<String, Map<String, Double>>)

    private fun parseSummary(js: JSONObject): Box {
        val comp = js.optJSONObject("header")?.optJSONArray("competitions")?.optJSONObject(0) ?: JSONObject()
        val type = comp.optJSONObject("status")?.optJSONObject("type") ?: JSONObject()
        val score = mutableMapOf<String, Int>()
        val cs = comp.optJSONArray("competitors") ?: JSONArray()
        for (i in 0 until cs.length()) {
            val c = cs.optJSONObject(i) ?: continue
            val ab = ours(c.optJSONObject("team")?.optString("abbreviation") ?: "")
            score[ab] = c.optString("score").toIntOrNull() ?: 0
        }
        val players = mutableMapOf<String, Map<String, Double>>()
        val teams = js.optJSONObject("boxscore")?.optJSONArray("players") ?: JSONArray()
        for (t in 0 until teams.length()) {
            val blocks = teams.optJSONObject(t)?.optJSONArray("statistics") ?: continue
            for (b in 0 until blocks.length()) {
                val block = blocks.optJSONObject(b) ?: continue
                val keys = strings(block.optJSONArray("keys") ?: block.optJSONArray("names"))
                val labels = strings(block.optJSONArray("labels"))
                fun col(key: String, label: String) = keys.indexOf(key).takeIf { it >= 0 } ?: labels.indexOf(label)
                val idx = mapOf(
                    "pts" to col("points", "PTS"), "reb" to col("rebounds", "REB"), "ast" to col("assists", "AST"),
                    "stl" to col("steals", "STL"), "blk" to col("blocks", "BLK"),
                    "tpm" to col("threePointFieldGoalsMade-threePointFieldGoalsAttempted", "3PT")
                )
                val aths = block.optJSONArray("athletes") ?: continue
                for (a in 0 until aths.length()) {
                    val ath = aths.optJSONObject(a) ?: continue
                    val name = ath.optJSONObject("athlete")?.optString("displayName") ?: continue
                    val s = strings(ath.optJSONArray("stats"))
                    fun num(i: Int) = if (i < 0 || i >= s.size) 0.0 else (s[i].split("-")[0].toIntOrNull() ?: 0).toDouble()
                    val rec = idx.mapValues { num(it.value) }.toMutableMap()
                    rec["pra"] = rec["pts"]!! + rec["reb"]!! + rec["ast"]!!
                    players[norm(name)] = rec
                }
            }
        }
        return Box(type.optString("state", "pre"), type.optString("shortDetail", type.optString("detail")), score, players)
    }

    private fun strings(a: JSONArray?): List<String> = if (a == null) emptyList() else (0 until a.length()).map { a.optString(it) }

    companion object {
        val TO_ESPN = mapOf("GSW" to "GS", "NYK" to "NY", "SAS" to "SA", "NOP" to "NO", "UTA" to "UTAH", "WAS" to "WSH")
        private val FROM_ESPN = TO_ESPN.entries.associate { (k, v) -> v to k }
        fun ours(a: String) = FROM_ESPN[a] ?: a

        /** "V.J. Edgecombe", "Tyrese Maxey Jr." -> "vj edgecombe", "tyrese maxey" — same as js/live.js. */
        fun norm(s: String): String = Normalizer.normalize(s, Normalizer.Form.NFD)
            .replace(Regex("\\p{M}"), "").lowercase(Locale.US)
            .replace(Regex("[^a-z ]"), "")
            .replace(Regex("\\b(jr|sr|ii|iii|iv)\\b"), "")
            .replace(Regex("\\s+"), " ").trim()
    }
}
