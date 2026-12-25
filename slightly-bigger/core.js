// Slightly Bigger: the words, the sizes and the rules. No page code here, so the tests can use it too.
import RAW from "./things.js?v=8";
import { LAUNCH, LOWS, HIGHS, dayOf, today, dateOf, pair } from "./daily.js?v=8";

// ── every thing: { i, pic, s: longest side in metres, exact, rare, n: main name, a: all names } ──
// "rare" ones are understood when typed but never offered as something you could have said.
export const THINGS = RAW.map((t, i) => ({ i, pic: t[0], s: t[1], exact: !!(t[2] & 1), rare: !!(t[2] & 2), n: t[3], a: t.slice(3) }));

export const clean = s => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/['’.]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
const flat = s => s.replace(/ /g, ""), bare = s => s.replace(/^(a|an|the|some|one|my|your)\s+/, "");
const MAP = new Map(), CALLED = new Map(), ALSO = new Map(); // ALSO: a word with a second meaning, like turkey
for (const cut of [s => s, bare]) for (const t of THINGS) for (const a of t.a) { const k = flat(cut(clean(a))); if (!MAP.has(k)) { MAP.set(k, t); CALLED.set(k, a); } else if (cut !== bare && MAP.get(k) !== t) { ALSO.set(k, [...(ALSO.get(k) || []), t]); } }
const KEYS = [...MAP.keys()];
const single = w => [w, w.replace(/ies$/, "y"), w.replace(/ves$/, "f"), w.replace(/ves$/, "fe"), w.replace(/es$/, ""), w.replace(/s$/, ""), w + "s"];

// how many slips apart two words are (a swapped pair counts as one), giving up early
function slips(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 9;
  let p2, p = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let lo = i;
    for (let j = 1; j <= b.length; j++) { let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1); c[j] = v; if (v < lo) lo = v; }
    if (lo > max) return 9; p2 = p; p = c;
  }
  return p[b.length];
}
// { t, as, sure, also }: as is the name that matched, sure is false when it had to guess at the spelling, also lists other meanings
export function find(text) {
  const f = flat(bare(clean(String(text).slice(0, 60)))); if (!f) return null;
  for (const w of single(f)) if (w && MAP.has(w)) return { t: MAP.get(w), as: CALLED.get(w), sure: true, also: ALSO.get(w) };
  const max = f.length >= 9 ? 2 : f.length >= 5 ? 1 : 0; if (!max) return null;
  const starts = f.length >= 5 ? KEYS.filter(k => k.startsWith(f)) : [];
  let best = null, d = max + 1, tie = false;
  for (const k of KEYS) { if (k[0] !== f[0] || k.length < 4) continue; const n = slips(f, k, max); if (n < d) { d = n; best = k; tie = false; } else if (n === d && best && MAP.get(k) !== MAP.get(best)) tie = true; }
  if (d > 1 && starts.length && new Set(starts.map(k => MAP.get(k))).size === 1) return { t: MAP.get(starts[0]), as: CALLED.get(starts[0]), sure: false };
  return best ? { t: MAP.get(best), as: CALLED.get(best), sure: d === 1 && !tie && f.length >= 7 } : null;
}
export const get = name => { const t = MAP.get(flat(bare(clean(name)))); if (!t) throw new Error("No such thing: " + name); return t; };
export const known = name => MAP.get(flat(bare(clean(name)))) || null;
// from a saved game: the name as typed, and the size it had, which settles which meaning it was
export const recall = (name, s) => { const k = flat(bare(clean(name))), t = MAP.get(k); return t ? [t, ...(ALSO.get(k) || [])].sort((a, b) => Math.abs(Math.log(a.s / s)) - Math.abs(Math.log(b.s / s)))[0] : null; };

// ── names, written the way people write them ──
export const label = (t, as) => as || t.n;
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
export const the = t => ARTICLE[clean(t.n)] || label(t);

// ── sizes in words ──
const nice = v => (v >= 100 ? Math.round(v) : v >= 10 ? +v.toFixed(1) : +v.toPrecision(2)).toLocaleString("en");
export function len(m, feet = false) {
  if (m >= 1e15) return nice(m / 9.461e15) + " light years";
  if (feet) {
    const mi = m / 1609.344, ft = m / .3048, inch = m / .0254;
    if (mi >= 1e6) return nice(mi / 1e6) + " million miles"; if (mi >= 1) return nice(mi) + (nice(mi) === "1" ? " mile" : " miles");
    if (ft >= 10) return Math.round(ft).toLocaleString("en") + " ft"; if (ft >= 1) { const r = Math.round(inch); return Math.floor(r / 12) + " ft" + (r % 12 ? " " + r % 12 + " in" : ""); }
    if (inch >= .1) return +inch.toFixed(1) + " in"; if (inch >= .001) return +inch.toFixed(3) + " in";
  }
  if (m < 1e-11) return nice(m * 1e15) + " fm"; if (m < 1e-6) return nice(m * 1e9) + " nm"; if (m < 1e-3) return nice(m * 1e6) + " µm"; if (m < .01) return nice(m * 1e3) + " mm"; if (m < 1) return nice(m * 100) + " cm";
  if (m < 1000) return nice(m) + " m"; if (m < 1e9) return nice(m / 1e3) + " km"; return nice(m / 1e9) + " million km";
}
export const times = r => (r < 1.1 ? r.toFixed(2) : r < 10 ? +r.toFixed(1) : r < 1e6 ? Math.round(+r.toPrecision(2)).toLocaleString("en") : r < 1e9 ? nice(r / 1e6) + " million" : nice(r / 1e9) + " billion") + "×";

// ── one run ──
// Everyday things come in many sizes, so one that is only a little too small is allowed as "a big one". Landmarks,
// planets, countries and standard sizes are what they are.
export const ROUND = 60, STRETCH = 1.15, NUDGE = 1.02, LEAP = 400;
export function judge(run, text, again = null) {
  const lo = run.chain[run.chain.length - 1], hit = find(text);
  if (!clean(text)) return { k: "empty" };
  if (!hit) return { k: "unknown", text: String(text).trim().slice(0, 40) };
  let t = hit.t, as = hit.as;
  if (hit.also) { // take the smallest meaning that still fits, so "turkey" is a bird first and a country later
    const fits = [t, ...hit.also].filter(x => x.s > lo.s && x.s < run.hi.s && !run.chain.some(c => c.t.i === x.i)).sort((a, b) => a.s - b.s)[0];
    if (fits && fits !== t) { t = fits; as = fits.a.find(a => clean(a) === clean(as)) || as; }
  }
  if (!hit.sure && again !== t.i) return { k: "guess", t, as };
  if (t.i === run.hi.i) return again === t.i ? { k: "finish", t } : { k: "end", t };
  if (run.chain.some(c => c.t.i === t.i)) return { k: "used", t, as };
  let s = t.s, big = false;
  if (s <= lo.s) { if (t.exact && s > lo.s * .99) return { k: "same", t, as }; if (t.exact || s * STRETCH <= lo.s) return { k: "small", t, as, by: lo.s / s }; s = lo.s * NUDGE; big = true; }
  if (s >= run.hi.s) return { k: "over", t, as };
  if (s / lo.s > LEAP && again !== t.i) return { k: "leap", t, as, by: s / lo.s };
  return { k: "ok", t, as, s, by: s / lo.s, big };
}
export const newRun = (lo, hi, extra = {}) => ({ lo, hi, chain: [{ t: lo, s: lo.s }], left: ROUND, begun: false, over: false, unknown: [], ...extra });
export const score = run => run.chain.length - 1;
export const between = (lo, hi, used = []) => THINGS.filter(t => t.s > lo && t.s < hi && !used.includes(t.i));

// the biggest jump, the smallest step, and what would have fitted
export function review(run) {
  const steps = run.chain.slice(1).map((c, i) => ({ a: run.chain[i], b: c, r: c.s / run.chain[i].s })), all = [...steps, { a: run.chain[run.chain.length - 1], b: { t: run.hi, s: run.hi.s }, r: run.hi.s / run.chain[run.chain.length - 1].s, end: true }];
  const jump = all.reduce((m, x) => (x.r > m.r ? x : m)), tiny = steps.length ? steps.reduce((m, x) => (x.r < m.r ? x : m)) : null;
  const pool = between(jump.a.s, jump.b.s, run.chain.map(c => c.t.i)).filter(t => !t.rare), want = 5, out = [];
  for (let q = 1; q <= want && pool.length; q++) { const aim = Math.log(jump.a.s) + Math.log(jump.r) * q / (want + 1); let best = null; for (const t of pool) if (!out.includes(t) && !out.some(o => o.pic === t.pic) && (!best || Math.abs(Math.log(t.s) - aim) < Math.abs(Math.log(best.s) - aim))) best = t; if (best) out.push(best); }
  return { jump, tiny, room: pool.length, ideas: out.sort((a, b) => a.s - b.s) };
}
export const RANKS = [[0, "A big leap"], [4, "Good start"], [8, "Nicely spaced"], [12, "Sharp"], [16, "Very sharp"], [20, "Superb"], [25, "Astonishing"], [32, "Off the scale"]];
export const rank = n => RANKS.filter(r => n >= r[0]).pop()[1];

// ── the day (daily.js), with things instead of names ──
export { LAUNCH, dayOf, today, dateOf };
const ARTICLE = { "grain of rice": "a grain of rice", coin: "a coin", ant: "an ant", strawberry: "a strawberry", key: "a key", ladybug: "a ladybug", button: "a button", egg: "an egg", bee: "a bee", "paper clip": "a paper clip", snail: "a snail", pea: "a pea", ring: "a ring", acorn: "an acorn", pill: "a pill", cherry: "a cherry", dice: "a dice", moon: "the Moon", "blue whale": "a blue whale", earth: "the Earth", "eiffel tower": "the Eiffel Tower", cat: "a cat", person: "a person", virus: "a virus", bacteria: "a bacterium", "milky way": "the Milky Way", "statue of liberty": "the Statue of Liberty", sun: "the Sun", titanic: "the Titanic", "burj khalifa": "the Burj Khalifa" };
export const START = LOWS.map(get), FINISH = HIGHS.map(get);
export const plan = n => { const [lo, hi] = pair(n); return { lo: get(lo), hi: get(hi) }; };

// ── the collection, in order of size ──
export const SHELVES = [["Too small to see", 0, 1e-4], ["On a fingertip", 1e-4, .03], ["In your hand", .03, .3], ["Around the house", .3, 3], ["Out and about", 3, 30], ["Towering", 30, 1e3], ["On the map", 1e3, 1e5], ["Countries and beyond", 1e5, 2e7], ["Out in space", 2e7, Infinity]];

// ── for sharing ──
const FACE = { moon: "🌕", mercury: "🪨", venus: "🟡", earth: "🌍", mars: "🔴", jupiter: "🟠", saturn: "🪐", uranus: "🔵", neptune: "🔵", pluto: "⚪", sun: "☀️", galaxy: "🌌", hole: "⚫" };
const OWN = { "x-rice": "🍚", "x-sand": "🏖️", "x-england": "🏴󠁧󠁢󠁥󠁮󠁧󠁿", "x-scotland": "🏴󠁧󠁢󠁳󠁣󠁴󠁿" };
export const emoji = t => OWN[t.pic] || (t.pic[0] === "*" ? FACE[t.pic.slice(1)] || (/blue/.test(t.pic) ? "🔵" : /red/.test(t.pic) ? "🔴" : "🪨") : String.fromCodePoint(...t.pic.split("-").map(h => parseInt(h, 16))));
export function shareText(run, name, url) {
  const n = score(run), mid = run.chain.slice(1), pick = mid.length <= 8 ? mid : Array.from({ length: 8 }, (_, i) => mid[Math.round(i * (mid.length - 1) / 7)]);
  return `Slightly Bigger ${name}\n${n} ${n === 1 ? "thing" : "things"} between ${the(run.lo)} and ${the(run.hi)}\n${emoji(run.lo)}${pick.map(c => emoji(c.t)).join("")}${emoji(run.hi)}\n${url}`;
}
