// Sixers Parlay Hub — reads data/*.json and renders four tabs: Tonight, Build, Tickets, Stats,
// plus Shoot Around, a mini-game that lives in game/.
// Every team: [nickname, primary color, trim color]. Badges are original basketballs in team colors, not league logos.
const TEAMS = {
  ATL: ["Hawks", "#C8102E", "#FDB927"], BOS: ["Celtics", "#007A33", "#BA9653"], BKN: ["Nets", "#111111", "#FFFFFF"],
  CHA: ["Hornets", "#1D1160", "#00788C"], CHI: ["Bulls", "#CE1141", "#111111"], CLE: ["Cavaliers", "#860038", "#FDBB30"],
  DAL: ["Mavericks", "#00538C", "#B8C4CA"], DEN: ["Nuggets", "#0E2240", "#FEC524"], DET: ["Pistons", "#C8102E", "#1D42BA"],
  GSW: ["Warriors", "#1D428A", "#FFC72C"], HOU: ["Rockets", "#CE1141", "#C4CED4"], IND: ["Pacers", "#002D62", "#FDBB30"],
  LAC: ["Clippers", "#C8102E", "#1D428A"], LAL: ["Lakers", "#552583", "#FDB927"], MEM: ["Grizzlies", "#5D76A9", "#12173F"],
  MIA: ["Heat", "#98002E", "#F9A01B"], MIL: ["Bucks", "#00471B", "#EEE1C6"], MIN: ["Timberwolves", "#0C2340", "#78BE20"],
  NOP: ["Pelicans", "#0C2340", "#C8102E"], NYK: ["Knicks", "#006BB6", "#F58426"], OKC: ["Thunder", "#007AC1", "#EF3B24"],
  ORL: ["Magic", "#0077C0", "#C4CED4"], PHI: ["76ers", "#006BB6", "#ED174C"], PHX: ["Suns", "#1D1160", "#E56020"],
  POR: ["Trail Blazers", "#E03A3E", "#111111"], SAC: ["Kings", "#5A2D81", "#63727A"], SAS: ["Spurs", "#111111", "#C4CED4"],
  TOR: ["Raptors", "#CE1141", "#111111"], UTA: ["Jazz", "#002B5C", "#F9A01B"], WAS: ["Wizards", "#002B5C", "#E31837"]
};
const TEAM = Object.fromEntries(Object.entries(TEAMS).map(([k, v]) => [k, v[0]]));

// Original basketball badge in a team's colors with its three-letter code.
// Line-sketch city skylines drawn behind each team's badge. Each city is a left-to-right list of
// [shape, width, height]; shapes are simple building silhouettes, not exact architecture.
const SKYLINES = {
  ATL: [["flat", 8, 40], ["pyramid", 9, 75], ["step", 10, 60], ["spire", 8, 88], ["flat", 10, 50], ["dome", 12, 28]],
  BOS: [["flat", 9, 45], ["antennas", 10, 72], ["flat", 12, 86], ["clock", 7, 56], ["flat", 9, 40]],
  BKN: [["flat", 9, 40], ["clock", 8, 72], ["flat", 12, 55], ["dome", 14, 26], ["flat", 8, 45]],
  CHA: [["flat", 8, 45], ["spire", 10, 95], ["step", 10, 65], ["flat", 9, 55], ["pyramid", 8, 60]],
  CHI: [["flat", 8, 45], ["stepant", 14, 90], ["flat", 8, 55], ["taperant", 10, 80], ["spire", 7, 72], ["flat", 9, 48]],
  CLE: [["flat", 9, 45], ["stepspire", 10, 74], ["taper", 10, 82], ["flat", 10, 55], ["flat", 8, 40]],
  DAL: [["flat", 9, 50], ["tower", 8, 72], ["flat", 11, 80], ["spire", 9, 74], ["flat", 9, 55]],
  DEN: [["flat", 9, 50], ["taper", 10, 72], ["dome", 9, 36], ["dome", 12, 62], ["flat", 8, 45]],
  DET: [["flat", 9, 45], ["flat", 8, 60], ["flat", 12, 88], ["flat", 8, 60], ["stepspire", 9, 70], ["flat", 8, 45]],
  GSW: [["flat", 9, 45], ["pyramid", 9, 95], ["flat", 10, 70], ["taper", 10, 90], ["tower", 7, 58]],
  HOU: [["flat", 9, 55], ["step", 10, 85], ["pyramid", 10, 70], ["flat", 12, 95], ["spire", 9, 75]],
  IND: [["flat", 9, 45], ["spire", 6, 60], ["flat", 11, 75], ["pyramid", 10, 62], ["flat", 9, 50]],
  LAC: [["flat", 9, 50], ["spire", 12, 95], ["flat", 11, 85], ["pyramid", 9, 60], ["flat", 9, 45]],
  LAL: [["flat", 9, 50], ["spire", 12, 95], ["flat", 11, 85], ["pyramid", 9, 60], ["flat", 9, 45]],
  MEM: [["flat", 9, 40], ["pyramid", 16, 55], ["flat", 10, 60], ["step", 9, 50], ["flat", 8, 40]],
  MIA: [["flat", 9, 55], ["step", 10, 70], ["flat", 8, 80], ["taper", 10, 86], ["flat", 9, 60], ["spire", 8, 50]],
  MIL: [["flat", 9, 45], ["clock", 8, 72], ["flat", 11, 76], ["taper", 9, 60], ["flat", 10, 40]],
  MIN: [["flat", 9, 50], ["step", 11, 90], ["pyramid", 9, 70], ["spire", 7, 60], ["flat", 10, 55]],
  NOP: [["flat", 9, 50], ["dome", 16, 40], ["flat", 10, 70], ["pyramid", 9, 60], ["flat", 9, 45]],
  NYK: [["flat", 8, 50], ["stepspire", 10, 88], ["spire", 8, 76], ["flat", 9, 60], ["taperspire", 11, 100], ["flat", 8, 55]],
  OKC: [["flat", 9, 45], ["taper", 12, 90], ["flat", 9, 60], ["step", 9, 55], ["flat", 8, 40]],
  ORL: [["flat", 9, 45], ["spire", 9, 70], ["flat", 10, 60], ["stepspire", 9, 66], ["flat", 8, 40]],
  PHI: [["flat", 8, 40], ["liberty", 10, 74], ["liberty", 8, 60], ["clock", 9, 66], ["taper", 11, 92], ["flat", 10, 100], ["flat", 8, 45]],
  PHX: [["flat", 9, 45], ["flat", 11, 66], ["step", 9, 55], ["dome", 12, 30], ["flat", 8, 40]],
  POR: [["flat", 9, 50], ["pyramid", 9, 70], ["flat", 10, 60], ["stepspire", 9, 72], ["flat", 9, 45]],
  SAC: [["flat", 9, 45], ["clock", 9, 58], ["flat", 11, 70], ["step", 9, 60], ["flat", 9, 40]],
  SAS: [["flat", 9, 45], ["tower", 8, 92], ["flat", 10, 55], ["dome", 9, 34], ["flat", 9, 50]],
  TOR: [["flat", 9, 55], ["tower", 7, 100], ["dome", 14, 34], ["flat", 10, 76], ["flat", 9, 60]],
  UTA: [["flat", 9, 45], ["spire", 8, 70], ["dome", 9, 46], ["flat", 10, 60], ["flat", 8, 40]],
  WAS: [["flat", 9, 30], ["dome", 14, 50], ["spire", 4, 96], ["flat", 10, 30], ["flat", 9, 26]]
};

function building([type, w, h], x) {
  const g = 100, top = g - h, r = x + w, m = x + w / 2;
  const box = (x0, x1, t) => `M${x0} ${g} V${t} H${x1} V${g}`;
  switch (type) {
    case "step": return `${box(x, r, top + h * 0.3)} M${x + w * 0.15} ${top + h * 0.3} V${top + h * 0.12} H${r - w * 0.15} V${top + h * 0.3} M${x + w * 0.32} ${top + h * 0.12} V${top} H${r - w * 0.32} V${top + h * 0.12}`;
    case "stepspire": return `${building(["step", w, h * 0.85], x)} M${m} ${g - h * 0.85} V${top}`;
    case "stepant": return `${box(x, r, top + h * 0.35)} M${x + w * 0.2} ${top + h * 0.35} V${top + h * 0.12} H${r - w * 0.2} V${top + h * 0.35} M${x + w * 0.35} ${top + h * 0.12} V${top} M${r - w * 0.35} ${top + h * 0.12} V${top + h * 0.03}`;
    case "spire": return `${box(x, r, top + h * 0.3)} M${x} ${top + h * 0.3} L${m} ${top + h * 0.1} L${r} ${top + h * 0.3} M${m} ${top + h * 0.1} V${top}`;
    case "liberty": return `${box(x, r, top + h * 0.32)} M${x} ${top + h * 0.32} L${m} ${top + h * 0.12} L${r} ${top + h * 0.32} M${x + w * 0.25} ${top + h * 0.32} L${m} ${top + h * 0.12} L${r - w * 0.25} ${top + h * 0.32} M${m} ${top + h * 0.12} V${top}`;
    case "antennas": return `${box(x, r, top + h * 0.12)} M${x + w * 0.35} ${top + h * 0.12} V${top} M${r - w * 0.35} ${top + h * 0.12} V${top + h * 0.04}`;
    case "taper": return `M${x} ${g} L${x + w * 0.15} ${top} H${r - w * 0.15} L${r} ${g}`;
    case "taperant": return `M${x} ${g} L${x + w * 0.2} ${top + h * 0.12} H${r - w * 0.2} L${r} ${g} M${x + w * 0.35} ${top + h * 0.12} V${top} M${r - w * 0.35} ${top + h * 0.12} V${top}`;
    case "taperspire": return `M${x} ${g} L${x + w * 0.2} ${top + h * 0.2} H${r - w * 0.2} L${r} ${g} M${m} ${top + h * 0.2} V${top}`;
    case "pyramid": return `${box(x, r, top + h * 0.3)} M${x} ${top + h * 0.3} L${m} ${top} L${r} ${top + h * 0.3}`;
    case "dome": return `${box(x, r, top + h * 0.45)} M${x} ${top + h * 0.45} Q${m} ${top - h * 0.15} ${r} ${top + h * 0.45}`;
    case "tower": return `M${m - w * 0.12} ${g} V${top + h * 0.28} M${m + w * 0.12} ${g} V${top + h * 0.28} M${x} ${top + h * 0.28} H${r} L${r - w * 0.15} ${top + h * 0.18} H${x + w * 0.15} Z M${m} ${top + h * 0.18} V${top}`;
    case "clock": return `${box(x + w * 0.15, r - w * 0.15, top + h * 0.35)} M${x} ${g} V${g - h * 0.4} H${x + w * 0.15} M${r} ${g} V${g - h * 0.4} H${r - w * 0.15} M${x + w * 0.15} ${top + h * 0.35} Q${m} ${top + h * 0.12} ${r - w * 0.15} ${top + h * 0.35} M${m} ${top + h * 0.18} V${top} M${m - 1.2} ${top + h * 0.5} a1.2 1.2 0 1 0 2.4 0 a1.2 1.2 0 1 0 -2.4 0`;
    default: return box(x, r, top);
  }
}

// Short window ticks on taller buildings give the sketch some texture.
function windows([type, w, h], x) {
  if (h < 50 || type === "tower") return "";
  let d = "";
  for (let y = 100 - 8; y > 100 - h * 0.6; y -= 8) d += `M${x + w * 0.3} ${y} h${w * 0.4}`;
  return d;
}

// Home city's landmarks in the middle, with lower filler buildings out to both edges.
function skyline(code) {
  const spec = SKYLINES[code];
  if (!spec) return "";
  const W = 360;
  let seed = [...code].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const filler = n => Array.from({ length: n }, () => [rand() < 0.25 ? "step" : rand() < 0.15 ? "antennas" : "flat", 7 + Math.round(rand() * 6), 22 + Math.round(rand() * 26)]);
  const coreW = spec.reduce((a, b) => a + b[1] + 2, 0);
  const side = (W - coreW) / 2;
  const fill = [];
  let left = [];
  for (let w = 0; w < side - 4;) { const b = filler(1)[0]; left.push(b); w += b[1] + 2; }
  let right = [];
  for (let w = 0; w < side - 4;) { const b = filler(1)[0]; right.push(b); w += b[1] + 2; }
  fill.push(...left, ...spec, ...right);
  const total = fill.reduce((a, b) => a + b[1] + 2, 0);
  let x = (W - total) / 2 + 1, outline = "", ticks = "";
  fill.forEach(b => { outline += building(b, x); ticks += windows(b, x); x += b[1] + 2; });
  return `<svg class="skyline" viewBox="0 0 ${W} 101" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">
      <path d="${outline}" stroke-width="1.2" vector-effect="non-scaling-stroke"/>
      <path d="${outline}" stroke-width="0.8" stroke-opacity=".45" transform="translate(.7 -.5)" vector-effect="non-scaling-stroke"/>
      <path d="${ticks}" stroke-width="0.8" stroke-opacity=".55" vector-effect="non-scaling-stroke"/>
      <path d="M0 100 H${W}" stroke-width="1" vector-effect="non-scaling-stroke"/>
    </g>
  </svg>`;
}

function crest(code) {
  const [, main, trim] = TEAMS[code] || [code, "#34476B", "#8FA2C0"];
  const id = `cr-${esc(code)}`;
  const seam = code === "PHI" ? "#FFFFFF" : trim;
  return `<svg class="crest" viewBox="0 0 84 84" role="img" aria-label="${esc(TEAM[code] || code)}">
    <defs>
      <radialGradient id="${id}-s" cx=".32" cy=".26" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>
      <pattern id="${id}-p" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#000" fill-opacity=".18"/><circle cx="3" cy="3" r=".6" fill="#fff" fill-opacity=".07"/></pattern>
      <clipPath id="${id}-c"><circle cx="42" cy="42" r="36"/></clipPath>
    </defs>
    <circle cx="42" cy="42" r="40" fill="${trim}" stroke="rgba(234,240,248,.85)" stroke-width="1.5"/>
    <circle cx="42" cy="42" r="36" fill="${main}"/>
    <circle cx="42" cy="42" r="36" fill="url(#${id}-p)"/>
    <g clip-path="url(#${id}-c)" fill="none" stroke="${seam}" stroke-width="2.6" stroke-opacity=".85">
      <path d="M42 4 V80"/><path d="M4 42 H80"/>
      <path d="M16 12 C30 26 30 58 16 72"/><path d="M68 12 C54 26 54 58 68 72"/>
    </g>
    <circle cx="42" cy="42" r="36" fill="url(#${id}-s)"/>
    <text x="42" y="51" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-weight="800" font-size="25" textLength="48" lengthAdjust="spacingAndGlyphs" fill="#FFFFFF" stroke="rgba(0,0,0,.55)" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round">${esc(code)}</text>
  </svg>`;
}
const STAT = {
  tpm: n => `${n}+ threes`, stl: n => `${n}+ ${n === 1 ? "steal" : "steals"}`, blk: n => `${n}+ ${n === 1 ? "block" : "blocks"}`,
  reb: n => `${n}+ rebounds`, ast: n => `${n}+ assists`, pts: n => `${n}+ points`, pra: n => `${n}+ pts + reb + ast`,
  ml: () => "moneyline", spread: n => `${n > 0 ? "+" : ""}${n} spread`
};
const STAT_GROUP = { tpm: "Threes", stl: "Steals", blk: "Blocks", reb: "Rebounds", ast: "Assists", pts: "Points", pra: "Pts + reb + ast", ml: "Moneyline", spread: "Spread" };
const SGP_HAIRCUT = 0.85; // FanDuel paid ~15% under the straight multiply on Nov 6
const STAKE = 10;         // illustrative stake; stakes aren't recorded

const $ = (sel, el = document) => el.querySelector(sel);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmtOdds = n => (n == null ? "?" : n > 0 ? `+${Math.round(n)}` : `${Math.round(n)}`);
const money = n => n == null || Number.isNaN(n) ? "?" : `${n < 0 ? "−" : ""}$${Math.abs(n) % 1 ? Math.abs(n).toFixed(2) : Math.abs(n)}`;
const shortName = p => (p === "76ers" ? "76ers" : p.split(" ").slice(-1)[0]);
const initials = p => (p === "76ers" ? "PHI" : p.split(" ").map(w => w[0]).join(""));
const legLabel = l => STAT[l.stat](l.line);
const isGame = l => l.stat === "ml" || l.stat === "spread";
const fmtDate = d => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
const fmtShort = d => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "numeric", day: "numeric" });
const margin = v => (v > 0 ? `won by ${v}` : `lost by ${-v}`);
const pct = (h, n) => (n ? Math.round((h / n) * 100) : 0);

const toProb = a => (a < 0 ? -a / (-a + 100) : 100 / (a + 100));
const toAmerican = dec => (dec >= 2 ? (dec - 1) * 100 : -100 / (dec - 1));

const CHEV = `<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;

function value(game, stat) {
  if (stat === "pra") return game.pts == null || game.reb == null || game.ast == null ? null : game.pts + game.reb + game.ast;
  return game[stat] ?? null;   // null = number not found yet
}

// Season games for a leg: returns [{date, opp, val, hit}]
function history(leg, data) {
  if (isGame(leg)) {
    return data.players.games.map(g => {
      const [a, b] = g.result.slice(2).split("-").map(Number);
      const m = g.result.startsWith("W") ? a - b : -(b - a);
      const hit = leg.stat === "ml" ? m > 0 : m + leg.line > 0;
      return { date: g.date, opp: g.opp, val: m, hit };
    });
  }
  const log = data.players.players[leg.player] || [];
  return log.map(g => {
    const meta = data.players.games.find(x => x.date === g.date) || {};
    const v = value(g, leg.stat);
    return { date: g.date, opp: meta.opp, val: v, hit: v >= leg.line };
  }).filter(g => g.val != null);
}

// Season average for a leg's stat (Sixers' average margin for game lines), e.g. "2.6" or "+5.2"
function seasonAvg(games, leg) {
  if (!games.length) return "";
  const a = games.reduce((s, g) => s + g.val, 0) / games.length;
  return isGame(leg) ? `${a > 0 ? "+" : ""}${a.toFixed(1)}` : a.toFixed(1);
}
const AVG_WHAT = { tpm: "threes", stl: "steals", blk: "blocks", reb: "rebounds", ast: "assists", pts: "points", pra: "pts + reb + ast", ml: "margin", spread: "margin" };

// How a player + stat has done on our slips: {h, n}
function slipRecord(data, player, stat) {
  const legs = data.slips.slips.flatMap(s => s.legs).filter(l => l.player === player && l.stat === stat && l.hit != null);
  return { h: legs.filter(l => l.hit).length, n: legs.length };
}

function legState(l) {
  if (l.void) return "void";
  if (l.actual == null) return "pending";
  return l.hit ? "hit" : "miss";
}

function bars(games, leg) {
  if (!games.length) return `<p class="bars-empty">No game log yet</p>`;
  const vals = games.map(g => Math.abs(g.val));
  const max = Math.max(...vals, isGame(leg) ? 1 : leg.line * 1.6, 1);
  const hits = games.filter(g => g.hit).length;
  const thr = isGame(leg) ? "" : `<span class="thr" style="bottom:${Math.round((leg.line / max) * 34)}px"></span>`;
  return `<div class="bars" role="img" aria-label="Hit in ${hits} of ${games.length} games this season">${games.map(g =>
    `<span class="${g.hit ? "h" : "m"}" style="height:${Math.max(8, Math.round((Math.abs(g.val) / max) * 100))}%" title="${esc(fmtDate(g.date))} vs ${esc(g.opp)}: ${esc(g.val)}"></span>`).join("")}${thr}</div>`;
}

function tagBadge(tag) {
  if (!tag) return "";
  const cls = { Core: "chalk", Solid: "steel", Risky: "red" }[tag] || "steel";
  return `<span class="badge ${cls}">${esc(tag)}</span>`;
}

function expandSlips(t) {
  return t.slips.map(s => (s.sameAs ? { ...s, legs: [...t.slips.find(x => x.name === s.sameAs).legs, ...s.addLegs] } : s));
}

// ---------- Swaps made on this phone (only for slips not yet placed in FanDuel) ----------
const SWAP_KEY = "sph-swaps";
const legKey = l => `${l.player}|${l.stat}|${l.line}`;
const swapKey = (t, s) => `${t.game.date}|${t.game.opp}|${s.name}`;
function loadSwaps() { try { return JSON.parse(localStorage.getItem(SWAP_KEY) || "{}") || {}; } catch (e) { return {}; } }
function saveSwaps(o) { try { localStorage.setItem(SWAP_KEY, JSON.stringify(o)); } catch (e) { /* private mode */ } }
function applySwaps(t, slips) {
  const sw = loadSwaps();
  return slips.map(s => {
    const list = s.fdPrice != null ? null : sw[swapKey(t, s)];
    if (!list?.length) return s;
    const legs = [...s.legs], done = [];
    list.forEach(x => {
      const i = legs.findIndex(l => legKey(l) === x.out);
      const b = (t.bench || []).find(b => legKey(b) === x.in);
      if (i < 0 || !b || legs.some(l => legKey(l) === x.in)) return;
      done.push({ out: legs[i], in: b });
      legs[i] = { player: b.player, stat: b.stat, line: b.line, price: null, priceNote: "bench swap made on this phone; no price yet", tag: b.tag || "", note: b.note || "", swapped: true };
    });
    return { ...s, legs, swaps: done };
  });
}
function addSwap(t, s, outLeg, inLeg) {
  const sw = loadSwaps(), k = swapKey(t, s);
  (sw[k] ??= []).push({ out: legKey(outLeg), in: legKey(inLeg) });
  saveSwaps(sw);
}
function clearSwaps(t, s) { const sw = loadSwaps(); delete sw[swapKey(t, s)]; saveSwaps(sw); }
const slipsFor = t => applySwaps(t, expandSlips(t));

// ---------- Pre-game analysis written by the refresh job (tonight.json "analysis") ----------
// Only used when it was written for tonight's game; otherwise the page's own checks stand in.
function analysisFor(t) {
  const a = t.analysis;
  return a && a.game === t.game.date ? a : null;
}
function analystWhy(a, l) {
  const hit = a?.legs?.find(x => legKey(x) === legKey(l));
  return hit?.why || l.note || "";
}

// ---------- In-game read (js/ingame.js) ----------
function seasonAvgNum(data, l) {
  const g = history(l, data);
  return g.length ? g.reduce((a, x) => a + x.val, 0) / g.length : null;
}
function liveEvals(legs, L, opp) {
  return legs.map(l => (l.void || l.actual != null ? null : safeEval(l, L, opp)));
}
// Null before tip or when there's no live read. Graded legs count as settled.
function inGame(data, legs, evs, L) {
  if (!window.InGame || !L || !L.state || L.state === "pre") return null;
  const g = data.tonight.game;
  const reads = legs.map((l, i) => {
    if (l.void) return { p: 1, label: "Void", cls: "void", note: "" };
    if (l.actual != null) return { p: l.hit ? 1 : 0, label: l.hit ? "Hit" : "Missed", cls: l.hit ? "hit" : "miss", note: "" };
    try { return InGame.legRead(l, evs[i], L, { opp: g.opp, spread: g.spread, seasonAvg: isGame(l) ? null : seasonAvgNum(data, l) }); } catch (e) { return null; }
  });
  let slip = null;
  try { slip = InGame.slipRead(legs, reads, L, g.opp); } catch (e) { /* show legs anyway */ }
  return { reads, slip };
}
const pctTxt = p => (window.InGame ? InGame.pctTxt(p) : `${Math.round(p * 100)}%`);
const IG_CLS = { good: "hit", ok: "blue", push: "brass", bad: "red", hit: "hit", miss: "red", void: "steel" };

// A placed slip's price, or null ("?") while FanDuel reprices it after voided legs.
const placedPrice = s => (s.repriced ? null : s.fdPrice);

function estPrice(legs) {
  // Legs with no posted price for this game (price null) are left out, not guessed.
  const priced = legs.filter(l => l.price != null);
  if (!priced.length) return null;   // nothing posted yet: show "?" rather than a made-up number
  const dec = priced.reduce((acc, l) => acc / toProb(l.price), 1);
  return toAmerican(dec * SGP_HAIRCUT);
}

// ---------- Tonight ----------
function renderTonight(data, el, ui) {
  const t = data.tonight;
  const g = t.game;
  const opp = TEAM[g.opp] || g.opp;

  const draw = () => {
    const slips = slipsFor(t);
    const s = slips[ui.slip] || slips[0];
    const real = s.fdPrice != null;        // FanDuel's actual price, once the slip is placed
    const est = real ? placedPrice(s) : estPrice(s.legs);
    const stake = STAKE;
    const profit = est == null ? null : (STAKE * est) / 100;   // regular (unboosted) price
    const L = ui.live && !ui.live.error ? ui.live : ui.live?.last || null;   // last good ESPN read
    const evs = liveEvals(s.legs, L, g.opp);
    const ig = t.status === "graded" ? null : inGame(data, s.legs, evs, L);
    const A = analysisFor(t);
    const states = s.legs.map((l, i) => (evs[i] ? evs[i].state : legState(l)));
    const settled = states.filter(x => x !== "pending" && x !== "live").length;
    const nHit = states.filter(x => x === "hit").length, nMiss = states.filter(x => x === "miss").length;
    const tracking = !!(L && L.state !== "pre");
    const progress = tracking
      ? `${nHit} hit · ${nMiss} missed · ${s.legs.length - settled} to go`
      : `${settled} of ${s.legs.length} settled`;
    const flags = buildFlags(data, s.legs).length;
    const unpriced = real ? 0 : s.legs.filter(l => l.price == null).length;
    const context = [`vs ${opp} (${g.records[g.opp] || "?"})`, g.spread].filter(Boolean).join(" · ");

    el.innerHTML = `
      <section class="plate">
        <span class="stripe"></span><span class="rivet tl"></span><span class="rivet tr"></span><span class="rivet bl"></span><span class="rivet br"></span>
        <div class="plate-top">
          <span class="mono kicker">${esc(new Date(g.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }))} · ${esc(g.tip)}</span>
          <span class="badge ${t.status === "draft" ? "brass" : t.status === "graded" ? "chalk" : "blue"}">${esc({ draft: "Draft", final: "Final picks", graded: "Graded" }[t.status] || t.status)}</span>
        </div>
        <div class="matchup">${skyline(g.home ? "PHI" : g.opp)}
          <div class="team">${crest("PHI")}<span class="team-name">76ers</span><span class="record mono">${esc(g.records.PHI)}</span></div>
          <span class="at">${g.home ? "vs" : "at"}</span>
          <div class="team">${crest(g.opp)}<span class="team-name">${esc(opp)}</span><span class="record mono">${esc(g.records[g.opp])}</span></div>
        </div>
        <div class="plate-foot"><span>${esc(g.venue)}</span><span>${t.status === "draft" ? "Picks not locked" : ""}</span></div>
        ${gameNotes(g)}
      </section>

      ${ui.liveOn ? liveStrip(ui.live, g) : ""}

      ${slips.length > 1 ? `<div class="switch" role="group" aria-label="Slip version">
        ${slips.map((x, i) => `<button type="button" aria-pressed="${i === ui.slip}" data-i="${i}">${esc(x.name)} <small>${x.legs.length}</small></button>`).join("")}
      </div>` : ""}

      <section class="plate">
        <div class="sum-top">
          <div><div class="label">${real ? "FanDuel price" : "Est. FanDuel price"}</div><div class="big-price">${fmtOdds(est)}</div></div>
          <div class="boosts">${real && s.repriced && s.boost ? `<div class="boost-row"><span class="label">With your ${esc(s.boost)}% boost</span><span class="boost-price">?</span></div>` : real && s.boosted && s.boost ? `<div class="boost-row"><span class="label">With your ${esc(s.boost)}% boost</span><span class="boost-price">${fmtOdds(s.boosted)}</span></div>${s.blended ? `<div class="boost-row"><span class="label">Blended (part boosted)</span><span class="boost-price">${fmtOdds(s.blended)}</span></div>` : ""}` : [0.25, 0.5].map(b => `<div class="boost-row"><span class="label">With ${b * 100}% boost</span><span class="boost-price">${fmtOdds(real && s.boosted && s.boost === b * 100 ? s.boosted : est == null ? null : est * (1 + b))}</span></div>`).join("")}</div>
        </div>
        <div class="sum-grid">
          <div><span class="label">Stake</span><b>${money(stake)}</b></div>
          <div><span class="label">Profit</span><b class="profit">${money(profit == null ? null : Math.round(profit * 100) / 100)}</b></div>
          <div><span class="label">Return</span><b>${money(profit == null ? null : Math.round((stake + profit) * 100) / 100)}</b></div>
        </div>
        <p class="muted" style="margin-top:8px">Illustrative $10 stake. Profit is at the regular price, no boost; return = stake + profit.</p>
        <div class="progress-row"><span class="label">Ticket progress</span><span class="label" style="color:var(--ink-2)">${progress}</span></div>
        <div class="segs" aria-hidden="true">${states.map(x => `<span class="seg ${["hit", "miss", "live"].includes(x) ? x : ""}"></span>`).join("")}</div>
        ${s.swaps?.length ? `<p class="status-note" style="margin-top:10px">Swapped on this phone: ${s.swaps.map(x => `${esc(shortName(x.in.player))} ${esc(legLabel(x.in))} for ${esc(shortName(x.out.player))} ${esc(legLabel(x.out))}`).join("; ")}. Undo it on AI: The Answers.</p>` : ""}
        ${real && s.repriced ? `<p class="status-note" style="margin-top:10px">${esc(s.repriceNote || `Placed at ${fmtOdds(s.fdPrice)}${s.boosted ? ` (${fmtOdds(s.boosted)} boosted)` : ""}. Voided legs drop off and FanDuel reprices the slip; the final odds show once the game ends.`)}</p>` : ""}
        ${unpriced ? `<p class="status-note" style="margin-top:10px">${unpriced} ${unpriced === 1 ? "leg has" : "legs have"} no posted price for this game yet, so the estimate leaves ${unpriced === 1 ? "it" : "them"} out. The real price will be higher.</p>` : ""}
        <p class="muted" style="margin-top:10px">${real ? "Price from your FanDuel slip." : `Estimate = legs multiplied, less ~15% because FanDuel pays less when legs are related. Uses only prices posted for this game (${esc(context)}); prices shift with the opponent. Your screenshot is the real number.`}</p>
      </section>

      <section class="legs">
        <div class="section-row"><h2 class="section">Legs</h2><span class="label">Bars = this season · line = threshold</span></div>
        ${s.legs.map((l, i) => legCard(l, data, g.opp, i === ui.open, evs[i], L, ig?.reads[i])).join("")}
      </section>

      <button type="button" class="analyst-link" data-go="t-build">
        <div class="analyst-head"><img class="ai-avatar" src="assets/answers-icon.png" width="32" height="32" alt=""><span class="mono analyst-title">AI: The Answers</span>${ig?.slip ? `<span class="badge ${ig.slip.chance >= 0.5 ? "hit" : ig.slip.chance >= 0.2 ? "brass" : "red"}" style="margin-left:auto">${L.state === "post" ? "Final" : "In-game"} · ${pctTxt(ig.slip.chance)}</span>` : `<span class="badge brass" style="margin-left:auto">${flags} ${flags === 1 ? "flag" : "flags"}</span>`}</div>
        ${ig?.slip ? `<p class="ig-lead">Slip chance about <b>${pctTxt(ig.slip.chance)}</b>. ${esc(ig.slip.text)}</p>` : `${A?.summary ? `<p class="ig-lead">${esc(A.summary)}</p>` : ""}${flagSummary(data, s.legs)}`}
        <span class="mono" style="display:inline-block;margin-top:10px;font-size:14px">${ig?.slip ? "Open the in-game read →" : "Open the read →"}</span>
      </button>

      ${scheduleBlock(data.schedule)}

      <section class="panel">
        <h2 class="panel-h">Injury report</h2>
        <div class="rows">${t.injuries.map(i => `<div><span class="mono tm">${esc(i.team)}</span><span class="grow"><b style="font-weight:600">${esc(i.player)}</b> <span class="sub">· ${esc(i.note)}</span></span>${injuryBadge(i.status)}</div>`).join("")}</div>
      </section>

    `;
    el.querySelectorAll(".switch button").forEach(b => b.addEventListener("click", () => { ui.slip = +b.dataset.i; draw(); }));
    el.querySelectorAll("details.leg").forEach((d, i) => d.addEventListener("toggle", () => { if (d.open) ui.open = i; else if (ui.open === i) ui.open = -1; }));
    el.querySelector("[data-live-refresh]")?.addEventListener("click", () => liveTick(true));
  };
  ui.redrawTonight = draw;
  draw();
}

// Storylines under the matchup: the interesting tidbits, not betting or injury details.
function gameNotes(g) {
  const notes = g.notes?.length ? g.notes : [g.lastMeeting].filter(Boolean);
  if (!notes.length) return "";
  return `<ul class="game-notes">${notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul>`;
}

function safeEval(l, L, opp) {
  try { return window.Live ? Live.evalLeg(l, L, opp) : null; } catch (e) { return null; }
}

// Score strip under the matchup while live tracking is on.
function liveStrip(live, g) {
  const opp = TEAM[g.opp] || g.opp;
  const clock = d => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const btn = `<button type="button" class="icon-btn" data-live-refresh aria-label="Refresh live stats"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 4v5h-5"/></svg></button>`;
  const L = live && !live.error ? live : live?.last;
  if (!live) return `<section class="live-strip"><div class="ls-top"><span class="badge steel">Live stats</span><span class="mono ls-detail">Checking ESPN…</span></div></section>`;
  const err = live.error ? `<p class="ls-err">Live stats paused: ${esc(live.error)}. Tap refresh to try again.</p>` : "";
  const when = live.updated ? `Updated ${clock(live.updated)}` : "";
  if (!L || L.state === "pre") {
    const tip = L?.tipAt ? clock(new Date(L.tipAt)) : g.tip;
    return `<section class="live-strip"><div class="ls-top"><span class="badge steel">${L ? "Pre-game" : "Live stats"}</span><span class="mono ls-detail">Tip ${esc(tip)}</span>${btn}</div>
      <p class="muted">Leg tracking starts at tip-off from ESPN's box score.${when ? ` ${when}.` : ""}</p>${err}</section>`;
  }
  const final = L.state === "post";
  const us = L.score.PHI ?? 0, them = L.score[g.opp] ?? 0;
  const side = (name, n, lead) => `<div class="ls-team${lead ? " lead" : ""}"><span>${esc(name)}</span><b>${n}</b></div>`;
  return `<section class="live-strip ${final ? "final" : "on"}">
    <div class="ls-top"><span class="badge ${final ? "chalk" : "red live-dot"}">${final ? "Final" : "Live"}</span><span class="mono ls-detail">${esc(final ? "" : L.detail)}</span>${btn}</div>
    <div class="ls-score">${side("76ers", us, us > them)}<span class="ls-dash">–</span>${side(opp, them, them > us)}</div>
    <p class="muted">${final ? `Final box score from ESPN. The 6:30 PM job grades it for the record.` : `ESPN box score, every 2 min while this tab is open.`}${when ? ` ${when}.` : ""}</p>${err}
  </section>`;
}

// Live progress line for one leg, e.g. "18 of 30" with a meter, or "Up 12 · needs 8+".
function liveLine(l, ev, r) {
  if (!ev) return "";
  const chance = r && ev.state === "live" ? ` · <b class="ig-p ${r.cls}">${pctTxt(r.p)}</b>` : "";
  if (isGame(l)) {
    const m = ev.val;
    const now = m > 0 ? `Up ${m}` : m < 0 ? `Down ${-m}` : "Tied";
    const need = l.stat === "ml" ? "needs the win" : l.line < 0 ? `needs to win by ${Math.floor(-l.line) + 1}+` : `covers unless they lose by ${Math.ceil(l.line)}+`;
    return `<div class="live-meter ${ev.state}"><span class="lm-text">${ev.state === "live" ? `${now} · ${need}${chance}` : `${ev.state === "hit" ? "Covered" : "Missed"} · ${now.toLowerCase()}`}</span></div>`;
  }
  if (ev.state === "void") return `<div class="live-meter void"><span class="lm-text">Didn't play · leg voids</span></div>`;
  const w = Math.min(100, Math.round((ev.val / l.line) * 100));
  const label = ev.state === "hit" ? `Hit · ${ev.val} of ${l.line}` : ev.notIn ? `Hasn't played yet · 0 of ${l.line}` : `${ev.val} of ${l.line}${ev.state === "miss" ? " · missed" : ""}`;
  return `<div class="live-meter ${ev.state}"><span class="lm-track"><i style="width:${w}%"></i></span><span class="lm-text">${esc(label)}${chance}</span></div>`;
}

function injuryBadge(status) {
  const s = String(status).toLowerCase();
  const cls = s === "out" ? "red" : s.includes("game-time") || s.includes("questionable") || s.includes("doubtful") ? "blue" : "brass";
  const label = s.includes("game-time") ? "GTD" : s === "no designation" ? "No desig." : status;
  return `<span class="badge ${cls}">${esc(label)}</span>`;
}

function legCard(l, data, opp, open, ev, L, r) {
  const games = history(l, data);
  const st = ev ? ev.state : legState(l);
  const hits = games.filter(g => g.hit).length;
  const prior = games.filter(x => x.opp === opp);
  const rec = slipRecord(data, l.player, l.stat);
  const vsLine = prior.length ? `vs ${esc(TEAM[opp] || opp)} this season: ${prior.map(x => (isGame(l) ? margin(x.val) : x.val)).join(", ")}` : "";
  const liveFinal = ev && L?.state === "post";
  const final = l.actual != null
    ? `<p class="final-line ${l.hit ? "hit" : "miss"}">Final: ${esc(isGame(l) ? margin(l.actual) : l.actual)}. ${l.hit ? "Hit" : "Missed"}.</p>`
    : liveFinal && ev.state === "void" ? `<p class="final-line">Didn't play. FanDuel voids this leg and reprices the slip.</p>`
    : liveFinal ? `<p class="final-line ${ev.state}">Final (ESPN): ${esc(isGame(l) ? margin(ev.val) : ev.val)}. ${ev.state === "hit" ? "Hit" : "Missed"}.</p>` : "";
  return `<details class="leg ${st}"${open ? " open" : ""}>
    <summary>
      <div class="leg-head">
        <span class="ini">${esc(initials(l.player))}</span>
        <span class="leg-mid">
          <span class="leg-name">${esc(shortName(l.player))} ${tagBadge(l.tag)}</span>
          <span class="leg-what">${esc(legLabel(l))}</span>
        </span>
        <span class="leg-right">
          <span class="leg-price">${fmtOdds(l.price)}</span>
          <span class="leg-rate mono">${games.length ? `${hits}/${games.length}<br>avg ${seasonAvg(games, l)}` : "no log"}</span>
        </span>
        ${CHEV}
      </div>
      ${liveLine(l, ev, r)}
      ${bars(games, l)}
    </summary>
    <div class="leg-body">
      ${final}
      ${r && r.note && ev?.state === "live" ? `<p class="ig-note"><span class="badge ${IG_CLS[r.cls]}">${esc(r.label)}</span> ${esc(r.note)}</p>` : ""}
      ${l.swapped ? `<p class="status-note">Swapped in on this phone.</p>` : ""}
      ${games.length ? `<div class="games">${games.map(x => `<div class="${x.hit ? "h" : "m"}"><small>${esc(x.opp)}</small><b>${esc(isGame(l) ? (x.val > 0 ? `W+${x.val}` : `L${x.val}`) : x.val)}</b></div>`).join("")}</div>` : ""}
      ${l.note ? `<p class="leg-note">${esc(l.note)}</p>` : ""}
      <p class="muted">${games.length ? `Season avg ${seasonAvg(games, l)} ${AVG_WHAT[l.stat]}${isGame(l) ? "" : ` (needs ${l.line})`} over ${games.length} games. ` : ""}${rec.n ? `On our slips: ${rec.h} of ${rec.n}.` : "Not on our slips yet."} ${vsLine ? vsLine + "." : ""} ${l.priceNote ? `Price: ${esc(l.priceNote)}.` : ""}</p>
      <div><button type="button" class="btn" data-go="t-build">Swap options</button></div>
    </div>
  </details>`;
}

function scheduleBlock(sch) {
  if (!sch || !sch.updates?.length) return "";
  const fmt = iso => new Date(iso).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" });
  return `<section class="panel">
    <h2 class="panel-h">Automatic updates</h2>
    <ul class="sched">${sch.updates.map(u => `<li>
      <span class="what">${esc(u.what)}<span>${esc(u.result || u.detail)}</span></span>
      <span class="side">
        <span class="badge ${u.status === "done" ? "hit" : u.status === "failed" ? "red" : "steel"}">${u.status === "done" ? "Done" : u.status === "failed" ? "Didn't run" : "Sched"}</span>
        <span class="mono when">${esc(fmt(u.when))}</span>
      </span>
    </li>`).join("")}</ul>
    ${sch.note ? `<p class="muted" style="margin-top:8px">${esc(sch.note)}</p>` : ""}
  </section>`;
}

// ---------- Analyst checks (computed from the slip and the playbook's working rules) ----------
function buildFlags(data, legs) {
  const flags = [];
  const props = legs.filter(l => !isGame(l));
  const byPlayer = {};
  props.forEach(l => (byPlayer[l.player] ??= []).push(l));
  Object.entries(byPlayer).filter(([, ls]) => ls.length >= 3).forEach(([p, ls]) => flags.push({
    kind: "Same player", cls: "brass", title: `${ls.length} ${shortName(p)} legs`, chips: ls.map(legLabel),
    text: `One cold or short night can sink all ${ls.length} at once.`
  }));
  const pra = props.filter(l => l.stat === "pra");
  if (pra.length >= 3) flags.push({
    kind: "Game script", cls: "brass", title: `${pra.length} pts + reb + ast legs`,
    chips: pra.map(l => `${shortName(l.player)} ${l.line}+`),
    text: pra.length > 3 ? "Over the cap of about 3. Blowouts sink these together, as on Nov 6." : "At the cap of about 3. Blowouts sink these together — on Nov 6 three of five missed."
  });
  const embiid = props.filter(l => l.player === "Joel Embiid" && l.stat !== "reb");
  if (embiid.length) flags.push({
    kind: "Playbook", cls: "red", title: "Embiid leg outside the rules", chips: embiid.map(legLabel),
    text: "The playbook says skip Embiid threes, blocks and pts + reb + ast. Rebounds is the only one worth testing."
  });
  props.filter(l => l.tag === "Risky" && !embiid.includes(l)).forEach(l => flags.push({
    kind: "Risky leg", cls: "red", title: `${shortName(l.player)} ${legLabel(l)}`, chips: [], text: l.note || ""
  }));
  return flags;
}

// Each warning with the legs behind it spelled out, as list items.
function watchList(flags) {
  return `<ul class="watch">${flags.map(f => `<li><b>${esc(f.title)}</b>${f.chips.length ? `<span>${f.chips.map(esc).join(" · ")}</span>` : ""}</li>`).join("")}</ul>`;
}
function flagSummary(data, legs) {
  const f = buildFlags(data, legs);
  if (!f.length) return `<p style="font-size:15px;color:var(--ink-2)">No overlaps or rule breaks found in this slip.</p>`;
  return watchList(f);
}

// ---------- Build (AI: The Answers) ----------
function renderBuild(data, el, ui) {
  const t = data.tonight;
  const g = t.game;
  const draw = () => {
    const slips = slipsFor(t);
    const s = slips[ui.slip] || slips[0];
    const A = analysisFor(t);
    const placed = s.fdPrice != null;
    const flags = buildFlags(data, s.legs);
    const risky = s.legs.filter(l => l.tag === "Risky");
    const why = s.legs.map(l => {
      const games = history(l, data);
      const h = games.filter(x => x.hit).length;
      return { l, h, n: games.length, r: games.length ? h / games.length : 0, avg: seasonAvg(games, l) };
    }).sort((a, b) => b.r - a.r || b.n - a.n);
    const strong = why.filter(w => w.n && w.r >= 0.8).length;
    const defTarget = risky[0] || why[why.length - 1].l;
    if (ui.swapTarget == null || !s.legs.some(l => legKey(l) === ui.swapTarget)) ui.swapTarget = legKey(defTarget);
    const target = s.legs.find(l => legKey(l) === ui.swapTarget) || defTarget;
    const injuries = t.injuries.filter(i => i.team === "PHI" ? true : !/out/i.test(i.status));
    const est = placed ? placedPrice(s) : estPrice(s.legs);
    const L = ui.live && !ui.live.error ? ui.live : ui.live?.last || null;
    const ig = t.status === "graded" ? null : inGame(data, s.legs, liveEvals(s.legs, L, g.opp), L);
    const lead = A?.summary
      ? esc(A.summary)
      : `${strong} of ${s.legs.length} legs hit in at least 80% of games this season.${flags.length ? " Watch:" : " No overlaps or rule breaks found."}`;
    const slipNote = A?.slips?.[s.name];

    const rulesOpen = el.querySelector("details.rules")?.open;
    el.innerHTML = `
      ${ig?.slip ? inGameBlock(s, ig, L) : ""}

      <section class="analyst">
        <div style="display:flex;align-items:center;gap:10px">
          <img class="ai-avatar lg" src="assets/answers-icon.png" width="44" height="44" alt="">
          <div style="display:flex;flex-direction:column;gap:3px"><span class="mono analyst-title" style="color:var(--blue-ink);font-size:15px">${ig?.slip ? "Pre-game read" : "AI: The Answers"}</span><span class="mono" style="font-size:11px;color:var(--ink-4)">${esc(s.name)} · ${s.legs.length} legs${A?.written ? ` · written ${esc(new Date(A.written).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }))}` : ""}</span></div>
        </div>
        <p class="lead">${lead}</p>
        ${slipNote ? `<p class="lead" style="margin-top:8px;font-size:15px;color:var(--ink-2)">${esc(slipNote)}</p>` : ""}
        ${A?.summary ? "" : flags.length ? watchList(flags) : ""}
        <div class="mini-kpis">
          <div><b>${fmtOdds(est)}</b><span class="label">${placed ? "FanDuel price" : "Est. price"}</span></div>
          <div><b class="brass-t">${flags.filter(f => f.cls === "brass").length}</b><span class="label">Overlaps</span></div>
          <div><b style="color:var(--red-ink)">${risky.length}</b><span class="label">Risky ${risky.length === 1 ? "leg" : "legs"}</span></div>
        </div>
      </section>

      ${A?.watch?.length ? `<section class="panel"><h2 class="panel-h">Analyst notes</h2>
        ${A.watch.map(w => `<div class="flag"><div class="flag-h"><span class="badge ${w.level === "red" ? "red" : w.level === "good" ? "hit" : "brass"}">${esc(w.kind || "Note")}</span>${esc(w.title || "")}</div>
          ${w.legs?.length ? `<div class="chips">${w.legs.map(c => `<span class="chip">${esc(c)}</span>`).join("")}</div>` : ""}
          ${w.text ? `<p>${esc(w.text)}</p>` : ""}</div>`).join("")}
      </section>` : ""}

      ${flags.length ? `<section class="panel"><h2 class="panel-h">Overlap &amp; correlated risk</h2>
        ${flags.map(f => `<div class="flag"><div class="flag-h"><span class="badge ${f.cls}">${esc(f.kind)}</span>${esc(f.title)}</div>
          ${f.chips.length ? `<div class="chips">${f.chips.map(c => `<span class="chip">${esc(c)}</span>`).join("")}</div>` : ""}
          ${f.text ? `<p>${esc(f.text)}</p>` : ""}</div>`).join("")}
      </section>` : ""}

      <section class="panel">
        <h2 class="panel-h">Injury, lineup &amp; minutes</h2>
        <div class="rows">${injuries.map(i => `<div><span class="mono tm">${esc(i.team)}</span><span class="grow"><b style="font-weight:600">${esc(i.player)}</b> <span class="sub">· ${esc(i.note)}</span></span>${injuryBadge(i.status)}</div>`).join("")}</div>
        <p class="muted" style="margin-top:8px">The game-day refresh rechecks this and swaps any leg whose player is out.</p>
      </section>

      <section class="panel" style="border-color:rgba(237,23,76,.45)">
        <h2 class="panel-h">Swap one leg</h2>
        <label class="swap-target">
          <span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="mono" style="font-size:11px;color:#FF8FA8">${legKey(target) === legKey(defTarget) ? (target.tag === "Risky" ? "Riskiest leg" : "Weakest leg") : "Leg to replace"}</span><span class="disp" style="font-size:19px;font-weight:700">${esc(shortName(target.player))} ${esc(legLabel(target))} <span style="color:var(--ink-3);font-weight:500">${fmtOdds(target.price)}</span></span></span>
          ${tagBadge(target.tag)}
          ${placed ? "" : `<select class="swap-pick" data-swap-target aria-label="Leg to replace">${s.legs.map(l => `<option value="${esc(legKey(l))}"${legKey(l) === legKey(target) ? " selected" : ""}>${esc(shortName(l.player))} ${esc(legLabel(l))}</option>`).join("")}</select>`}
        </label>
        <p class="muted" style="margin:8px 0 12px">${placed
          ? "This slip is already placed in FanDuel, so these are for reference."
          : "Tap Swap in to try a bench leg in place of the one above. It recalculates the slip on this phone only (your friends won't see it). Make the real change in FanDuel; this page never places a bet."}</p>
        ${s.swaps?.length ? `<div class="swap-done"><span>Swapped on this phone: ${s.swaps.map(x => `${esc(shortName(x.in.player))} ${esc(legLabel(x.in))} for ${esc(shortName(x.out.player))} ${esc(legLabel(x.out))}`).join("; ")}.</span><button type="button" class="btn" data-swap-undo>Undo</button></div>` : ""}
        <div style="display:flex;flex-direction:column;gap:8px">
          ${(t.bench || []).map((b, bi) => {
            const games = history(b, data);
            const h = games.filter(x => x.hit).length;
            const inSlip = s.legs.some(l => legKey(l) === legKey(b));
            return `<div class="swap-opt"><div style="display:flex;justify-content:space-between;gap:8px"><span class="disp" style="font-size:18px;font-weight:700">${esc(shortName(b.player))} ${esc(legLabel(b))}</span><span class="mono" style="font-size:12.5px;color:var(--brass-ink);white-space:nowrap">${games.length ? `${h}/${games.length} · avg ${seasonAvg(games, b)}` : ""}</span></div>
              ${bars(games, b)}
              <p class="muted" style="font-size:13px;color:var(--ink-3)">${esc(b.effect)} ${esc(b.note || "")}</p>
              ${placed ? "" : inSlip ? `<p class="mono" style="font-size:12px;color:var(--ink-4)">Already in this slip</p>` : `<div><button type="button" class="btn" data-swap-in="${bi}">Swap in for ${esc(shortName(target.player))} ${esc(legLabel(target))}</button></div>`}</div>`;
          }).join("")}
        </div>
      </section>

      <section class="panel why">
        <h2 class="panel-h">Why each leg</h2>
        ${why.map(w => `<div><span class="mono rate">${w.n ? `${w.h}/${w.n}<br><span style="color:var(--ink-4)">avg ${w.avg}</span>` : "—"}</span><div style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="leg-t">${esc(shortName(w.l.player))} ${esc(legLabel(w.l))}</span><p>${esc(analystWhy(A, w.l))}</p></div></div>`).join("")}
      </section>

      ${t.tuner?.length ? `<section class="panel tuner"><h2 class="panel-h">If FanDuel's price is off</h2>${t.tuner.map(x => `<div>${esc(x)}</div>`).join("")}</section>` : ""}

      <p class="disclaimer">Rates are how often each leg would have hit this season, not the chance it hits tonight. The analyst's notes are a read of the data, not a guarantee. The FanDuel screenshot is always the real price.</p>

      ${playbookBlock(data.playbook)}
    `;
    if (rulesOpen) el.querySelector("details.rules")?.setAttribute("open", "");
    el.querySelector("[data-swap-target]")?.addEventListener("change", e => { ui.swapTarget = e.target.value; draw(); });
    el.querySelectorAll("[data-swap-in]").forEach(btn => btn.addEventListener("click", () => {
      addSwap(t, s, target, t.bench[+btn.dataset.swapIn]);
      ui.swapTarget = legKey(t.bench[+btn.dataset.swapIn]);
      draw(); ui.redrawTonight?.();
    }));
    el.querySelector("[data-swap-undo]")?.addEventListener("click", () => { clearSwaps(t, s); ui.swapTarget = null; draw(); ui.redrawTonight?.(); });
  };
  draw();
  return draw;
}

// Top of AI: The Answers once the game is on: slip chance and a row per leg, worst first.
function inGameBlock(s, ig, L) {
  const final = L.state === "post";
  const rows = s.legs.map((l, i) => ({ l, r: ig.reads[i] })).filter(x => x.r);
  const open = rows.filter(x => !["Hit", "Missed", "Void"].includes(x.r.label)).sort((a, b) => a.r.p - b.r.p);
  const done = rows.filter(x => ["Hit", "Missed", "Void"].includes(x.r.label));
  const nHit = done.filter(x => x.r.label === "Hit").length;
  const c = ig.slip.chance;
  const row = x => `<div class="ig-row ${x.r.cls}">
      <span class="ig-pct mono">${["Hit", "Missed", "Void"].includes(x.r.label) ? (x.r.label === "Hit" ? "✓" : x.r.label === "Void" ? "—" : "✕") : pctTxt(x.r.p)}</span>
      <div class="ig-mid"><span class="leg-t">${esc(shortName(x.l.player))} ${esc(legLabel(x.l))}</span>${x.r.note ? `<p>${esc(x.r.note)}</p>` : ""}</div>
      <span class="badge ${IG_CLS[x.r.cls]}">${esc(x.r.label)}</span>
    </div>`;
  return `<section class="analyst ig">
    <div style="display:flex;align-items:center;gap:10px">
      <img class="ai-avatar lg" src="assets/answers-icon.png" width="44" height="44" alt="">
      <div style="display:flex;flex-direction:column;gap:3px"><span class="mono analyst-title" style="color:var(--blue-ink);font-size:15px">${final ? "Final read" : "In-game read"}</span><span class="mono" style="font-size:11px;color:var(--ink-4)">${esc(s.name)} · ${esc(ig.slip.when)} · ${esc(ig.slip.score)}${L.updated ? ` · ${esc(new Date(L.updated).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }))}` : ""}</span></div>
      ${final ? "" : `<span class="badge red live-dot" style="margin-left:auto">Live</span>`}
    </div>
    <p class="lead">${esc(ig.slip.text)}</p>
    <div class="mini-kpis">
      <div><b style="color:${c >= 0.5 ? "var(--hit)" : c >= 0.2 ? "var(--brass-ink)" : "var(--red-ink)"}">${pctTxt(c)}</b><span class="label">Slip chance</span></div>
      <div><b style="color:var(--hit)">${nHit}</b><span class="label">Hit</span></div>
      <div><b>${open.length}</b><span class="label">To go</span></div>
    </div>
    <div class="ig-list">${[...open, ...done].map(row).join("")}</div>
    <p class="muted" style="margin-top:10px">${final ? "From ESPN's final box score; the grading job records it." : "Updates every 2 minutes from ESPN while this page is open."} Rough estimate: it blends each player's season average with his pace tonight, trims minutes for blowouts and foul trouble, and multiplies the legs as if they were unrelated, so treat the slip chance as a ballpark.</p>
  </section>`;
}

function playbookBlock(p) {
  if (!p) return "";
  return `<details class="rules">
    <summary>House rules &amp; lessons ${CHEV}</summary>
    <div class="rules-body">
      <div><h3 class="panel-h" style="margin-bottom:4px">How we play</h3><ul>${p.houseRules.map(r => `<li>${esc(r)}</li>`).join("")}</ul></div>
      <div><h3 class="panel-h" style="margin-bottom:4px">What the history says</h3><ul>${p.learned.map(r => `<li><b>${esc(r.rule)}</b><span>${esc(r.why)}</span></li>`).join("")}</ul></div>
    </div>
  </details>`;
}

// ---------- Tickets ----------
function ticketPL(s) {
  const won = s.legs.every(l => l.hit);
  const price = s.boosted || s.price;
  return won ? (STAKE * price) / 100 : -STAKE;
}

function renderTickets(data, el) {
  const slips = [...data.slips.slips].sort((a, b) => b.date.localeCompare(a.date));
  const all = slips.flatMap(s => s.legs);
  const hits = all.filter(l => l.hit).length;
  const won = slips.filter(s => s.legs.every(l => l.hit)).length;
  const oneAway = slips.filter(s => s.legs.filter(l => !l.hit).length === 1).length;
  const t = data.tonight;
  const tonightSlips = expandSlips(t);
  let filter = "all";
  const FILTERS = { all: "All", near: "One away", line: "With game line", boosted: "Boosted" };
  const keep = s => filter === "all" ? true
    : filter === "near" ? s.legs.filter(l => !l.hit).length === 1
    : filter === "line" ? s.legs.some(isGame)
    : !!s.boosted;

  const draw = () => {
    el.innerHTML = `
      <section class="plate kpi3">
        <div><b>${won}–${slips.length - won}</b><span class="label">Cashed</span></div>
        <div><b>${hits}/${all.length}</b><span class="label">Legs hit · ${pct(hits, all.length)}%</span></div>
        <div><b class="brass-t">${oneAway}</b><span class="label">One leg away</span></div>
      </section>

      <div class="pills" role="group" aria-label="Filter tickets">
        ${Object.entries(FILTERS).map(([k, v]) => `<button type="button" aria-pressed="${k === filter}" data-f="${k}">${v}</button>`).join("")}
      </div>

      ${t.status !== "graded" ? `<button type="button" class="next-card" data-go="t-tonight">
        <span style="flex:1;display:flex;flex-direction:column;gap:3px">
          <span class="mono" style="font-size:11px;color:var(--brass-ink)">Up next · ${esc({ draft: "Draft", final: "Final picks" }[t.status] || t.status)}</span>
          <span class="disp" style="font-size:20px;font-weight:700">${t.game.home ? "vs" : "at"} ${esc(TEAM[t.game.opp] || t.game.opp)} · ${esc(fmtDate(t.game.date))}</span>
          <span style="font-size:15px;color:var(--ink-3)">${tonightSlips.map(s => `${s.legs.length} legs ${s.fdPrice != null ? fmtOdds(placedPrice(s)) : `est. ${fmtOdds(estPrice(s.legs))}`}`).join(" · ")}</span>
        </span>
        <span class="mono" style="font-size:14px">Open →</span>
      </button>` : ""}

      ${slips.filter(keep).map(ticketBlock).join("") || `<p class="muted">No tickets match.</p>`}
      <p class="muted">P/L assumes an illustrative $10 stake per ticket.</p>
    `;
    el.querySelectorAll(".pills button").forEach(b => b.addEventListener("click", () => { filter = b.dataset.f; draw(); }));
  };
  draw();
}

function ticketBlock(s) {
  const h = s.legs.filter(l => l.hit).length;
  const missed = s.legs.length - h;
  const pl = ticketPL(s);
  const cls = missed === 0 ? "won" : missed === 1 ? "near" : "";
  const price = s.boosted ? `${fmtOdds(s.price)} → ${fmtOdds(s.boosted)} boosted` : fmtOdds(s.price);
  const final = s.final.replace(/^W /, "Won ").replace(/^L /, "Lost ").replace("-", "–");
  return `<details class="ticket ${cls}">
    <summary>
      <div class="t-top"><span class="t-title">${s.home ? "vs" : "at"} ${esc(TEAM[s.opp] || s.opp)} · ${esc(fmtDate(s.date))}${s.label ? ` <small>${esc(s.label)}</small>` : ""}</span><span class="t-res">${missed === 0 ? "Cashed" : `${h} of ${s.legs.length}`}</span></div>
      <div class="t-sub"><span>${esc(price)} · ${esc(final)}</span><span class="${pl < 0 ? "pl-neg" : "pl-pos"}">${pl < 0 ? money(pl) : "+" + money(Math.round(pl * 100) / 100)}</span></div>
      <div class="dots" aria-label="${h} of ${s.legs.length} legs hit">${s.legs.map(l => `<span class="dot ${l.hit ? "h" : "m"}"></span>`).join("")}</div>
    </summary>
    <ul class="t-legs">${s.legs.map(l => `<li class="${l.hit ? "h" : "m"}"><span class="dot ${l.hit ? "h" : "m"}" aria-label="${l.hit ? "hit" : "missed"}"></span>${esc(shortName(l.player))} ${esc(legLabel(l))}<span class="act">${l.actual == null ? "" : esc(isGame(l) ? (l.actual > 0 ? `W+${l.actual}` : `L${l.actual}`) : l.actual)}</span></li>`).join("")}
      ${s.note ? `<li><p class="t-note">${esc(s.note)}</p></li>` : ""}
    </ul>
  </details>`;
}

// ---------- Stats ----------
// Ticket color by share of legs hit: 50%+ is green, stronger toward 100%;
// under 50% runs orange to a deep red the further below the middle.
function mix(a, b, t) {
  const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
function rampColor(r) {
  return r >= 0.5 ? mix("#7FB79A", "#1FD67E", (r - 0.5) / 0.5) : mix("#B5122F", "#F59E3B", r / 0.5);
}

function rateRow(name, h, n) {
  const r = n ? h / n : 0;
  const c = r >= 0.8 ? "var(--hit)" : r >= 0.6 ? "var(--blue)" : "var(--red)";
  return `<div class="rate-row"><div class="top"><span>${esc(name)}</span><span class="mono" style="font-size:14px;color:var(--ink-2)">${h}/${n} · ${pct(h, n)}%</span></div><div class="trk"><i style="width:${pct(h, n)}%;background:${c}"></i></div></div>`;
}

function renderStats(data, el) {
  const slips = [...data.slips.slips].sort((a, b) => a.date.localeCompare(b.date));
  const all = slips.flatMap(s => s.legs);
  const hits = all.filter(l => l.hit).length;
  const pl = slips.reduce((a, s) => a + ticketPL(s), 0);
  const cashed = slips.filter(s => s.legs.every(l => l.hit));
  const best = Math.max(...slips.map(s => s.boosted || s.price));
  const bestSlip = slips.find(s => (s.boosted || s.price) === best);
  const near = slips.filter(s => s.legs.filter(l => !l.hit).length === 1);
  const avgHit = slips.reduce((a, s) => a + s.legs.filter(l => l.hit).length, 0) / slips.length;
  const avgLegs = all.length / slips.length;
  const maxLegs = Math.max(...slips.map(s => s.legs.length));

  const group = keyFn => {
    const g = {};
    all.forEach(l => { const k = keyFn(l); g[k] ??= { h: 0, n: 0 }; g[k].n++; if (l.hit) g[k].h++; });
    return Object.entries(g).sort((a, b) => b[1].h / b[1].n - a[1].h / a[1].n || b[1].n - a[1].n);
  };
  const byPlayer = group(l => (l.player === "76ers" ? "Sixers game lines" : shortName(l.player)));
  const byCat = group(l => (isGame(l) ? "Game lines" : STAT_GROUP[l.stat]));

  let sortKey = "rate";
  let filter = "All";
  const players = ["All", ...new Set(all.map(l => l.player))];

  const draw = () => {
    const legs = filter === "All" ? all : all.filter(l => l.player === filter);
    const groups = {};
    legs.forEach(l => {
      const key = `${l.player}|${l.stat}`;
      groups[key] ??= { player: l.player, stat: l.stat, n: 0, h: 0 };
      groups[key].n++; if (l.hit) groups[key].h++;
    });
    const rows = Object.values(groups).sort((a, b) =>
      sortKey === "rate" ? (b.h / b.n - a.h / a.n) || b.n - a.n : b.n - a.n || (b.h / b.n - a.h / a.n));

    el.innerHTML = `
      <section class="plate hero">
        <div><div class="label">Season P/L</div><div class="hero-n" style="color:${pl < 0 ? "var(--red-ink)" : "var(--hit)"}">${pl < 0 ? money(pl) : "+" + money(Math.round(pl))}</div><span class="muted">at $10 a ticket · ${slips.length} played</span></div>
        <div style="text-align:right"><div class="label">Legs hit</div><div class="hero-n" style="font-size:40px">${pct(hits, all.length)}%</div><span class="muted">${hits} of ${all.length}</span></div>
      </section>

      <div class="kpi2">
        <div><span class="label">Highest payout</span><b>${cashed.length ? "+" + money(Math.round(Math.max(...cashed.map(ticketPL)))) : "—"}</b><span class="muted">${cashed.length ? `${cashed.length} cashed` : "None cashed yet"}</span></div>
        <div><span class="label">Best price played</span><b class="brass-t">${fmtOdds(best)}</b><span class="muted">${esc(TEAM[bestSlip.opp] || bestSlip.opp)} ${esc(fmtDate(bestSlip.date))}${bestSlip.label ? " " + esc(bestSlip.label) : ""}</span></div>
        <div><span class="label">Avg legs hit</span><b>${avgHit.toFixed(1)} <small>/ ${avgLegs.toFixed(1)}</small></b><span class="muted">per ticket</span></div>
        <div><span class="label">One leg away</span><b class="brass-t">${near.length}</b><span class="muted">${near.map(s => fmtShort(s.date)).join(", ") || "none"}</span></div>
      </div>

      <section class="panel">
        <h2 class="panel-h">Legs hit per ticket</h2>
        <div class="legend"><span><i class="sw" style="box-shadow:inset 0 0 0 1.5px var(--red)"></i>Missed legs</span><span style="gap:6px"><span class="mono" style="font-size:11px">0%</span><i class="ramp" aria-hidden="true"></i><span class="mono" style="font-size:11px">100% hit</span></span></div>
        <div class="chart" role="img" aria-label="Legs hit per ticket, oldest to newest: ${slips.map(s => `${s.legs.filter(l => l.hit).length} of ${s.legs.length}`).join(", ")}">
          ${slips.map(s => { const h = s.legs.filter(l => l.hit).length; const m = s.legs.length - h;
            return `<div class="col" title="${esc(fmtDate(s.date))}${s.label ? " " + esc(s.label) : ""}: ${h} of ${s.legs.length}"><div class="miss" style="height:${(m / maxLegs) * 100}%"></div><div class="hit" style="height:${(h / maxLegs) * 100}%;background:${rampColor(h / s.legs.length)}"></div></div>`; }).join("")}
        </div>
        <div class="chart-x">${slips.map((s, i) => { const [, m, d] = s.date.split("-").map(Number); const prevM = i ? +slips[i - 1].date.split("-")[1] : 0; return `<span>${m !== prevM ? `${m}/${d}` : d}</span>`; }).join("")}</div>
      </section>

      <section class="panel"><h2 class="panel-h">Hit rate by player</h2>${byPlayer.map(([k, v]) => rateRow(k, v.h, v.n)).join("")}</section>
      <section class="panel"><h2 class="panel-h">Hit rate by prop type</h2>${byCat.map(([k, v]) => rateRow(k, v.h, v.n)).join("")}</section>

      <section class="panel">
        <h2 class="panel-h">Every player + prop</h2>
        <div class="pills" role="group" aria-label="Filter by player" style="margin-bottom:10px">
          ${players.map(p => `<button type="button" aria-pressed="${p === filter}" data-p="${esc(p)}">${esc(p === "All" ? "Everyone" : shortName(p))}</button>`).join("")}
        </div>
        <table class="rates">
          <thead><tr><th scope="col">Leg</th><th scope="col" style="text-align:right"><button type="button" data-sort="count" aria-pressed="${sortKey === "count"}">Played</button></th><th scope="col" style="text-align:right"><button type="button" data-sort="rate" aria-pressed="${sortKey === "rate"}">Hit</button></th></tr></thead>
          <tbody>${rows.map(r => `<tr><td>${esc(shortName(r.player))} ${esc(STAT_GROUP[r.stat].toLowerCase())}<div class="trk" style="margin-top:4px;height:5px"><i style="width:${pct(r.h, r.n)}%;background:${r.h / r.n >= 0.8 ? "var(--hit)" : r.h / r.n >= 0.6 ? "var(--blue)" : "var(--red)"}"></i></div></td><td class="num">${r.n}</td><td class="num">${r.h}/${r.n}</td></tr>`).join("")}</tbody>
        </table>
      </section>
    `;
    el.querySelectorAll(".pills button").forEach(b => b.addEventListener("click", () => { filter = b.dataset.p; draw(); }));
    el.querySelectorAll("th button[data-sort]").forEach(b => b.addEventListener("click", () => { sortKey = b.dataset.sort; draw(); }));
  };
  draw();
}

// ---------- Shoot Around (mini-game) ----------
// The game lives in game/ as its own page and opens full-screen on top of the hub,
// so its touch handling can't fight the page's scrolling and its code only loads on Play.
const BEST_KEY = "shootAround.bestStreak", COURT_KEY = "shootAround.court";
// Courts players can pick. South Philly and Center City are built (game/js/courts) but held
// back while their backgrounds get more work; add them here to switch them on:
//   { key: "south-philly", name: "South Philly", note: "Street court at sunset" },
//   { key: "center-city", name: "Center City", note: "City Hall at night" },
const SHOOT_COURTS = [
  { key: "waterfront", name: "Waterfront", note: "Ben Franklin Bridge at night" },
];
function savedCourt() { try { const c = localStorage.getItem(COURT_KEY); return SHOOT_COURTS.some(x => x.key === c) ? c : SHOOT_COURTS[0].key; } catch (e) { return SHOOT_COURTS[0].key; } }
function bestStreak() { try { return Number(localStorage.getItem(BEST_KEY) || 0); } catch (e) { return 0; } }
function renderShoot(el) {
  const draw = () => {
    el.innerHTML = `
      <section class="plate">
        <span class="stripe"></span><span class="rivet tl"></span><span class="rivet tr"></span><span class="rivet bl"></span><span class="rivet br"></span>
        <span class="mono kicker">Mini-game · ${SHOOT_COURTS.length > 1 ? "Philly courts" : SHOOT_COURTS[0].name + " court"}</span>
        <h2 class="shoot-title">Shoot <em>Around</em></h2>
        <p class="shoot-lede">${SHOOT_COURTS.length > 1 ? "Free throws around Philly. Pick a court, flick up to shoot." : "Free throws by the Ben Franklin Bridge. Flick up to shoot."}</p>
        <div class="shoot-stats">
          <div><span class="label">Best streak</span><b>${bestStreak()}</b></div>
          ${SHOOT_COURTS.length > 1
            ? `<div><span class="label">Courts</span><b>${SHOOT_COURTS.length}</b></div>`
            : `<div><span class="label">Court</span><b>${SHOOT_COURTS[0].name}</b></div>`}
        </div>
        ${SHOOT_COURTS.length > 1 ? `<div class="court-pick" role="radiogroup" aria-label="Court">
          ${SHOOT_COURTS.map(c => `<button type="button" role="radio" data-court="${c.key}" aria-checked="${c.key === court}"><b>${c.name}</b><span>${c.note}</span></button>`).join("")}
        </div>` : ""}
        <button class="play-btn" type="button" data-play><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>Play</button>
      </section>
      <section class="panel">
        <h3 class="panel-h">How to play</h3>
        <ol class="how">
          <li>Put your finger anywhere on the screen.</li>
          <li>Flick straight up. Speed sets the power, angle sets the aim.</li>
          <li>A quick, straight flick is a swish. Too soft hits the front rim; too hard, the back.</li>
          <li>The slider button (top right in the game) tunes the feel.</li>
        </ol>
      </section>
      <p class="muted">Early preview: free play. More Philly courts, game modes and leaderboards are coming.</p>`;
    el.querySelector("[data-play]").addEventListener("click", openGame);
    el.querySelectorAll("[data-court]").forEach(b => b.addEventListener("click", () => {
      court = b.dataset.court;
      try { localStorage.setItem(COURT_KEY, court); } catch (e) { /* private mode */ }
      el.querySelectorAll("[data-court]").forEach(x => x.setAttribute("aria-checked", x === b));
    }));
  };
  let court = savedCourt();
  function openGame() {
    if (document.querySelector(".game-overlay")) return;
    const wrap = document.createElement("div");
    wrap.className = "game-overlay";
    wrap.innerHTML = `<iframe src="game/index.html?court=${court}" title="Shoot Around" allow="fullscreen; vibrate"></iframe>`;
    document.body.appendChild(wrap);
    document.body.classList.add("gaming");
  }
  function closeGame() {
    const o = document.querySelector(".game-overlay");
    if (!o) return;
    o.remove();
    document.body.classList.remove("gaming");
    draw();
  }
  window.addEventListener("message", e => { if (e.origin === location.origin && e.data && e.data.type === "shoot-close") closeGame(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeGame(); });
  draw();
}

// ---------- Live tracking (ESPN) ----------
// Polls only while The Game or AI: The Answers tab is showing, the page is visible and it's game day; every 2 min
// once the game is on, stops at the final. Before tip it waits until tip time (checking at most
// every 15 min). Nothing is written anywhere; this just paints the legs.
const LIVE_EVERY = 2 * 60 * 1000;
const poll = { game: null, eventId: null, tipAt: null, timer: null, busy: false, done: false, last: 0 };

function etDate(d) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
function gameDay(g, status) {
  if (status === "graded" || !g?.date) return false;
  const now = new Date();
  // Same day in Eastern time, or a late game still running a few hours past midnight.
  return etDate(now) === g.date || etDate(new Date(now.getTime() - 5 * 3600e3)) === g.date;
}
const canPoll = () => document.visibilityState === "visible" && (!$("#tab-tonight").hidden || !$("#tab-build").hidden);

function startLive(tonight) {
  const g = tonight.game;
  const key = `${g.date}|${g.opp}`;
  if (poll.key !== key) { Object.assign(poll, { key, eventId: null, tipAt: null, done: false, last: 0 }); ui.live = null; }
  poll.game = g;
  ui.liveOn = !!window.Live && gameDay(g, tonight.status);
  if (!ui.liveOn) { clearTimeout(poll.timer); return; }
  liveTick();
}

async function liveTick(force) {
  clearTimeout(poll.timer);
  if (!ui.liveOn || poll.busy) return;
  if (poll.done && !force) return;
  if (!force && !canPoll()) return;           // picks up again when the tab or page is shown
  poll.busy = true;
  try {
    const fresh = await Live.fetchGame(poll.game, poll);
    ui.live = { ...fresh, updated: new Date() };
  } catch (e) {
    const good = ui.live && !ui.live.error ? ui.live : ui.live?.last || null;
    ui.live = { error: e.message || "couldn't reach ESPN", updated: ui.live?.updated, last: good };
  }
  poll.busy = false;
  poll.last = Date.now();
  try { ui.redrawTonight?.(); } catch (e) { /* keep polling even if a redraw trips */ }
  try { ui.redrawBuild?.(); } catch (e) { /* same */ }
  const st = ui.live.error ? "error" : ui.live.state;
  if (st === "post") { poll.done = true; return; }
  let wait = LIVE_EVERY;
  if (st === "pre") {
    const tip = poll.tipAt ? new Date(poll.tipAt).getTime() - Date.now() : 0;
    wait = Math.min(15 * 60 * 1000, Math.max(LIVE_EVERY, tip));
  }
  poll.timer = setTimeout(liveTick, wait);
}

// Back on the tab or the page: catch up if the last read is stale, otherwise keep the schedule.
function liveResume() {
  if (!ui.liveOn || poll.done || poll.busy || !canPoll()) return;
  const since = Date.now() - poll.last;
  if (since >= LIVE_EVERY - 5000) liveTick();
  else { clearTimeout(poll.timer); poll.timer = setTimeout(liveTick, LIVE_EVERY - since); }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") liveResume(); });

// ---------- Tabs + boot ----------
const OLD_HASH = { history: "tickets", playbook: "build" };
function show(id) {
  document.querySelectorAll('[role="tab"]').forEach(t => {
    const on = t.id === id;
    t.setAttribute("aria-selected", on);
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
  });
  try { window.history.replaceState(null, "", "#" + id.slice(2)); } catch (e) { /* file:// */ }
  window.scrollTo(0, 0);
  if (id === "t-tonight" || id === "t-build") liveResume();
}
function setupTabs() {
  document.querySelectorAll('[role="tab"]').forEach(t => t.addEventListener("click", () => show(t.id)));
  document.addEventListener("click", e => { const go = e.target.closest("[data-go]"); if (go) show(go.dataset.go); });
  let fromHash = location.hash.replace("#", "");
  fromHash = OLD_HASH[fromHash] || fromHash;
  if (fromHash && document.getElementById("t-" + fromHash)) show("t-" + fromHash);
}

const ui = { slip: 0, open: -1 };
async function load() {
  try {
    const bust = `?v=${Date.now()}`;
    const [tonight, slips, players, playbook, schedule] = await Promise.all(
      ["tonight", "slips", "players", "playbook", "schedule"].map(n => fetch(`data/${n}.json${bust}`).then(r => { if (!r.ok) throw new Error(n); return r.json(); })));
    const data = { tonight, slips, players, playbook, schedule };
    $("#updated").textContent = `Updated ${new Date(tonight.updated).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`;
    if (ui.slip >= tonight.slips.length) ui.slip = 0;
    ui.liveOn = !!window.Live && gameDay(tonight.game, tonight.status);
    const redrawBuild = renderBuild(data, $("#tab-build"), ui);
    ui.redrawBuild = redrawBuild;
    renderTonight(data, $("#tab-tonight"), ui);
    // Keep Build in step with the slip chosen on Tonight.
    $("#tab-tonight").addEventListener("click", e => { if (e.target.closest(".switch button")) redrawBuild(); });
    renderTickets(data, $("#tab-tickets"));
    renderStats(data, $("#tab-stats"));
    startLive(tonight);
  } catch (e) {
    $("#tab-tonight").innerHTML = `<p class="error">Couldn't load the picks file (${esc(e.message)}). Refresh the page; if it keeps happening, the data file in the repo has a formatting error.</p>`;
  }
}

function setupRefresh() {
  const b = $("#refresh");
  b.addEventListener("click", async () => {
    b.classList.remove("spin"); void b.offsetWidth; b.classList.add("spin");
    ["#tab-tonight", "#tab-build", "#tab-tickets", "#tab-stats"].forEach(s => { const el = $(s); el.replaceWith(el.cloneNode(false)); });
    await load();
  });
}

setupTabs();
setupRefresh();
renderShoot($("#tab-shoot"));
load();
