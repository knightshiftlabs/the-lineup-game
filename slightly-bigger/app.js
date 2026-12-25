// Slightly Bigger: screens, clock, saves and sharing. The rules are in core.js, the 3D world in world.js.
import * as C from "./core.js?v=8";
import { World } from "./world.js?v=8";
import { sound, setSound, wake, rest } from "./sound.js?v=8";

const $ = id => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), body = document.body;
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null || typeof v !== typeof d || Array.isArray(v) !== Array.isArray(d) ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem(k); } catch {} },
};
const still = matchMedia("(prefers-reduced-motion: reduce)"), coarse = matchMedia("(pointer: coarse)").matches;
// feet only where people use them: many browsers elsewhere say "en-US", so go by the time zone
let zone = ""; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch {}
const US = /^(US\/|America\/(New_York|Detroit|Kentucky|Indiana|Chicago|Menominee|North_Dakota|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Adak)|Pacific\/Honolulu)/;
const set = { snd: true, hap: true, ft: US.test(zone), ...store.get("sb_set", {}) };
setSound(set.snd);
let days = store.get("sb_days", {}), found = new Set(store.get("sb_found", []).filter(n => typeof n === "string")), best = store.get("sb_best", {});
const buzz = p => { if (set.hap) try { navigator.vibrate && navigator.vibrate(p); } catch {} };
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return e; };
const ART = (typeof window.ART === "function" && window.ART) || (name => new URL(`./art/${name}.webp`, import.meta.url).href);
const src = t => ART(t.pic[0] === "*" ? "ball-" + t.pic.slice(1) : t.pic);
const pic = (t, alt = "") => { const i = el("img"); i.src = src(t); i.alt = alt; i.decoding = "async"; i.loading = "lazy"; i.draggable = false; i.width = i.height = 50; return i; };
const len = m => C.len(m, set.ft), Name = (t, as) => C.cap(C.label(t, as)), num = n => n.toLocaleString("en");
const plural = (n, w) => `${num(n)} ${w}${n === 1 ? "" : "s"}`;
const say = (text, bad) => { const s = $("say"); s.textContent = text; s.classList.toggle("bad", !!bad); };
let toastT = 0; const toast = t => { $("toast").textContent = t; $("toast").classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => $("toast").classList.remove("on"), 2400); };
const spring = (e, from) => { if (!still.matches && e.animate) e.animate([{ transform: from }, { transform: "none" }], { duration: 520, easing: "linear(0,.021 1.6%,.19 5.6%,.85 17%,1.02 21.4%,1.082 26.4%,1.07 31%,1.008 42%,.994 50%,1)" }); };

// ── the world, with a plain picture instead where 3D isn't available ──
class Plain { constructor() { this.things = []; this.pos = this.goal = 0; this.marks = []; this.L = 0; this.view = this.frame = { ground: .6, box: .3 }; this.flat = true; $("flat").hidden = false; }
  look(f) { Object.assign(this.frame, f); const s = $("flat").style; s.top = (this.frame.ground - this.frame.box / 2) * 100 + "%"; s.width = s.height = this.frame.box * 100 + "vh"; } resize() {} preload() {} peek() {} tilt() {} watch() {}
  start(t) { this.things = [{ t, s: t.s }]; this.pos = this.goal = 0; this.show(); } add(t, s = t.s, { as } = {}) { const o = { t, s, as }; this.things.push(o); this.pos = this.goal = this.things.length - 1; this.show(); setTimeout(() => this.onland && this.onland(o)); return o; }
  fly(s, done) { setTimeout(done, 300); } skip() {}
  show() { const o = this.things[Math.round(this.pos)]; if (o && this.seen !== o) { this.seen = o; $("flat").src = src(o.t); } }
  tick() { this.pos = this.goal; this.show(); const i = Math.round(this.pos), o = this.things[i]; this.L = 0; this.marks = o ? [{ i, o, x: innerWidth / 2, near: true }] : []; } }
let world;
try { world = new World($("c"), { calm: still.matches, art: ART, mobile: coarse }); $("c").classList.add("on"); } catch (e) { body.classList.add("asleep"); $("c").hidden = true; world = new Plain(); }
still.addEventListener("change", () => { world.calm = still.matches; });

// ── where things go: the scene always sits in the free space between the controls and the keyboard ──
let mode = "home", run = null, panel = null, shareFile = null;
const view = () => { const v = window.visualViewport; return v ? { h: v.height, y: v.offsetTop } : { h: innerHeight, y: 0 }; };
function layout() {
  const H = $("c").clientHeight || innerHeight, W = innerWidth, v = view(); body.style.transform = v.y > 1 && v.h < H - 80 ? `translateY(${v.y}px)` : "";
  body.classList.toggle("tight", mode === "play" && v.h < 330 && W > 560); let top, low;
  if (mode === "home") { const h = $("home").querySelector("header"); top = h.offsetTop + h.offsetHeight + 6; low = $("home").querySelector(".foot").offsetTop - 6; if (H < 560) top = Math.min(top, H * .3); }
  else if (mode === "over") { top = v.y + 14; low = $("over").offsetTop - 4; } else { top = $("say").offsetTop + 26; low = Math.min(H, v.h) - 8; }
  const room = Math.max(90, low - top), tag = 68, box = clamp(room - tag - 14, 44, Math.min(H * .46, W * (mode === "home" ? .56 : .6))), ground = top + 8 + box + (room - tag - 14 - box) * (mode === "play" && coarse ? .62 : .6);
  world.look({ x: .5, ground: ground / H, box: box / H });
  if (mode === "play" || mode === "fly") { const r = $("rail"), h = Math.min(room - 12, 420); r.style.top = top + 4 + (room - 12 - h) / 2 + "px"; r.style.height = h + "px"; r.hidden = h < 110; r.style.right = W > 860 ? (W - 820) / 2 + "px" : ""; }
}
addEventListener("resize", () => { world.resize(); layout(); });
if (window.visualViewport) { visualViewport.addEventListener("resize", layout); visualViewport.addEventListener("scroll", layout); }

// ── layers and sheets ──
function go(m) {
  mode = m; body.dataset.mode = m; $("home").classList.toggle("on", m === "home"); $("play").classList.toggle("on", m === "play" || m === "fly");
  $("home").inert = m !== "home"; $("play").inert = m !== "play"; sheet($("over"), m === "over"); layout();
}
function sheet(s, on) { s.classList.toggle("on", on); s.setAttribute("aria-hidden", String(!on)); s.inert = !on; }
let pushed = 0, skip = 0; // the phone's back button closes what is open
const push = () => { try { history.pushState({ sb: 1 }, ""); pushed++; } catch {} }, unpush = () => { if (pushed > 0) { pushed--; skip++; try { history.back(); } catch { skip--; } } };
addEventListener("popstate", () => { if (skip > 0) { skip--; return; } if (pushed > 0) pushed--; if (panel) shut(true); else if (mode !== "home") home(true); });

let came = null;
function open(title, fill) {
  if (!panel) { came = document.activeElement; push(); } panel = title; $("p-h").textContent = title; $("p-b").replaceChildren(...fill()); $("p-b").scrollTop = 0; sheet($("panel"), true); $("scrim").classList.add("on"); $("home").inert = $("over").inert = true; $("p-x").focus({ preventScroll: true }); sound.tap();
}
function shut(back) { if (!panel) return; panel = null; sheet($("panel"), false); $("scrim").classList.remove("on"); $("home").inert = mode !== "home"; $("over").inert = mode !== "over"; if (!back) unpush(); if (came && came.isConnected) came.focus({ preventScroll: true }); }
$("p-x").onclick = () => shut(); $("scrim").onclick = () => shut();
addEventListener("keydown", e => { if (e.key === "Escape") { if (panel) shut(); else if (mode === "play" || mode === "over") home(); else if (mode === "fly") world.skip(); } });
{ // pull the sheet down to close it; it follows the finger, and a flick is enough
  const p = $("panel"), g = p.querySelector(".grab"); let y0 = 0, y = 0, id = null, last = [];
  g.addEventListener("pointerdown", e => { if (id !== null) return; id = e.pointerId; g.setPointerCapture(id); y0 = e.clientY; y = 0; last = [[e.timeStamp, y0]]; p.classList.add("drag"); });
  g.addEventListener("pointermove", e => { if (e.pointerId !== id) return; const d = e.clientY - y0; y = d > 0 ? d : d * 90 / (90 - d); last.push([e.timeStamp, e.clientY]); if (last.length > 5) last.shift(); p.style.transform = `translateY(${y}px)`; });
  const up = e => { if (e.pointerId !== id) return; id = null; const [a, b] = [last[0], last[last.length - 1]], v = (b[1] - a[1]) / Math.max(1, b[0] - a[0]); p.classList.remove("drag"); p.style.transform = ""; if (y + v * 180 > 130) shut(); };
  g.addEventListener("pointerup", up); g.addEventListener("pointercancel", up);
}

// ── home ──
const DEMO = ["strawberry", "mug", "cat", "person", "house", "blue whale", "eiffel tower", "mount everest", "london", "france", "moon", "earth", "saturn", "sun", "milky way"].map(C.known).filter(Boolean);
let demoAt = 0, demoWay = 1, demoT = 0;
const live = () => { const r = store.get("sb_run", {}); if (!r.lo || !Array.isArray(r.chain) || !C.known(r.lo) || !C.known(r.hi)) return null; return r; };
const result = n => { const d = days[n]; return d && Array.isArray(d.c) ? d : null; };
function streak() { const t = C.today(), ok = n => { const d = result(n); return d && !d.p; }; let n = ok(t) ? t : t - 1, k = 0; while (n > 0 && ok(n)) { k++; n--; } return k; }
function tally() { const list = Object.entries(days).filter(([, d]) => d && Array.isArray(d.c) && !d.p).map(([n, d]) => [Number(n), d.c.length]).sort((a, b) => a[0] - b[0]); let top = 0, k = 0, prev = -9; for (const [n] of list) { k = n === prev + 1 ? k + 1 : 1; prev = n; top = Math.max(top, k); } return { list, top, best: list.reduce((m, x) => Math.max(m, x[1]), 0) }; }
let shownDay = 0;
function paintHome() {
  const n = shownDay = C.today(), p = C.plan(n), r = live(), d = result(n), s = streak(), half = r && r.day === n && !r.past;
  $("ask").textContent = `How many things fit between ${C.the(p.lo)} and ${C.the(p.hi)}?`;
  $("b-daily").textContent = d ? "See today’s result" : half ? "Carry on" : "Play today’s game";
  $("status").textContent = d ? `${plural(d.c.length, "thing")} today${s > 1 ? ` · ${s}-day streak` : ""}` : half ? `${r.chain.length} so far, ${Math.ceil(r.left)} seconds left` : s > 0 ? `Day ${n} · ${s}-day streak` : `Day ${n} · 60 seconds`;
}
function home(back) {
  if (mode !== "home" && !back) unpush(); if (run && !run.over) save(); run = null; world.auto = null; $("w").blur(); go("home"); paintHome(); layout();
  world.start(DEMO[0]); for (const t of DEMO.slice(1)) world.add(t, t.s, { quiet: true }); world.pos = world.goal = demoAt; world.vel = 0; world.pace = 2.3; world.tall = 1.08; demoT = 0; DEMO.forEach(t => world.preload(t));
}

// ── playing ──
const save = () => { if (!run || run.over || !run.begun) return; store.set("sb_run", { day: run.day || 0, past: !!run.past, free: !!run.free, lo: run.lo.n, hi: run.hi.n, chain: run.chain.slice(1).map(c => [c.as || c.t.n, c.s]), left: run.left, u: run.unknown }); };
let again = null, typed = "", lastBuzz = 99;
function begin(lo, hi, extra = {}, old = null) {
  wake(); run = C.newRun(lo, hi, extra); run.fresh = [];
  if (old) { for (const [n, s] of old.chain) { const t = s > 0 && C.recall(n, s); if (t && Number.isFinite(s)) run.chain.push({ t, s, as: n }); } run.left = clamp(Number(old.left) || C.ROUND, 1, C.ROUND); run.unknown = Array.isArray(old.u) ? old.u.map(String) : []; run.begun = true; run.paused = true; }
  if (mode === "home") push(); body.dataset.mode = "play"; go("play"); again = null; typed = ""; lastBuzz = 99;
  const w = $("w"); w.value = ""; $("seen").replaceChildren(); w.focus({ preventScroll: true }); // straight away, inside the tap, or phones won't show the keyboard
  world.pace = 8.5; world.tall = 0; world.start(lo); for (const c of run.chain.slice(1)) world.add(c.t, c.s, { quiet: true, as: c.as }); world.preload(hi);
  $("r-lo").src = src(lo); $("r-hi").src = src(hi); $("clock").classList.toggle("free", !!run.free); if (run.free) $("clock").replaceChildren("Finish"); else if (!$("clock").querySelector("svg")) $("clock").replaceChildren(...ring.map(x => x.cloneNode(true)));
  $("clock").setAttribute("aria-label", run.free ? "Finish" : "Time left"); $("play").querySelector("#clock").tabIndex = run.free ? 0 : -1;
  count(); clock(); layout(); say(old ? "Carry on when you’re ready" : `Type something bigger than ${C.the(lo)}`);
}
const ring = [...$("clock").childNodes];
const count = pop => { const b = $("count").firstElementChild; b.textContent = C.score(run); if (pop) spring(b, "translateY(-7px) scale(1.16)"); const lo = Math.log(run.lo.s), hi = Math.log(run.hi.s), at = s => (Math.log(s) - lo) / (hi - lo); $("r-fill").style.transform = `scaleY(${at(run.chain[run.chain.length - 1].s)})`; $("r-dots").replaceChildren(...run.chain.slice(1).map(c => { const i = el("i"); i.style.bottom = at(c.s) * 100 + "%"; return i; })); };
let shown = -1;
function clock() { if (!run || run.free) return; const n = Math.ceil(run.left - 1e-6), c = $("clock"), a = c.querySelector(".t1"); if (a) a.style.strokeDashoffset = 100 - run.left / C.ROUND * 100; if (n !== shown) { shown = n; c.querySelector("span").textContent = n; c.classList.toggle("low", n <= 10); } }

$("w").addEventListener("input", () => {
  if (!run || run.over) return; const v = $("w").value; wake(); if (v !== typed) { again = null; typed = v; }
  if (C.clean(v)) { if (!run.begun) { run.begun = true; sound.go(); } run.paused = false; }
  const hit = v.length > 1 && C.find(v), t = hit && hit.sure ? hit.t : null, now = $("seen").dataset.i || ""; // a picture appears as soon as the word is understood
  if (String(t ? t.i : "") !== now) { $("seen").dataset.i = t ? t.i : ""; $("seen").replaceChildren(...(t ? [pic(t)] : [])); if (t) world.preload(t); }
});
const clearWord = () => { $("w").value = ""; typed = ""; again = null; $("seen").dataset.i = ""; $("seen").replaceChildren(); };
const wrong = text => { say(text, true); sound.no(); buzz([18, 40, 18]); const f = $("f"); f.classList.remove("no"); void f.offsetWidth; f.classList.add("no"); clearWord(); };
// Enter and the button are handled directly: some places that show the game in a frame block forms. The form is the fallback.
$("w").addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); if (!e.repeat) enter(); } });
$("send").addEventListener("click", e => { e.preventDefault(); enter(); });
$("f").addEventListener("submit", e => { e.preventDefault(); enter(); });
function enter() {
  if (!run || run.over || mode !== "play") return; wake(); const w = $("w"); w.focus({ preventScroll: true }); const r = C.judge(run, w.value, again); if (r.k !== "empty") { run.begun = true; run.paused = false; }
  if (r.k === "ok") {
    const last = run.chain[run.chain.length - 1]; run.chain.push({ t: r.t, s: r.s, as: r.as }); if (!found.has(r.t.n)) { found.add(r.t.n); run.fresh.push(r.t.n); store.set("sb_found", [...found]); }
    clearWord(); count(true); world.add(r.t, r.s, { as: r.as }); if (r.by > 30) sound.leap(r.by); if (world.calm) landed(); save();
    say(r.big ? `A big ${C.label(r.t, r.as)}, then` : r.by < 1.1 ? `${C.times(r.by)} bigger. Tiny step!` : r.by > 40 ? `${C.times(r.by)} bigger. Huge leap!` : `${C.times(r.by)} bigger`);
    if (C.between(r.s, run.hi.s, run.chain.map(c => c.t.i)).length === 0) finish();
  } else if (r.k === "finish") finish();
  else if (r.k === "guess") { again = r.t.i; sound.ask(); say(`Did you mean ${C.label(r.t, r.as)}? Press again`); $("seen").dataset.i = r.t.i; $("seen").replaceChildren(pic(r.t)); world.preload(r.t); }
  else if (r.k === "leap") { again = r.t.i; sound.ask(); say(`${Name(r.t, r.as)} is ${C.times(r.by)} bigger. Press again to leap there`); }
  else if (r.k === "end") { again = r.t.i; sound.ask(); say(`${C.cap(C.the(run.hi))} ends your run. Press again to finish now`); }
  else if (r.k === "unknown") { run.unknown.push(r.text); wrong(`I don’t know “${r.text}” yet`); }
  else if (r.k === "used") wrong(`You’ve already used ${C.label(r.t, r.as)}`);
  else if (r.k === "small") { const x = r.t; if (r.by < 26) world.peek(x); wrong(`${Name(x, r.as)} is smaller: ${len(x.s)}`); }
  else if (r.k === "same") wrong(`${Name(r.t, r.as)} is the same size`);
  else if (r.k === "over") wrong(`${Name(r.t, r.as)} is bigger than ${C.the(run.hi)}`);
}
const landed = o => { if (mode !== "play") return; const c = run && run.chain[run.chain.length - 1]; if (!c || o && o.t !== c.t) return; sound.land(Math.log10(c.s), run.chain.length - 2); buzz(clamp(Math.round(8 + Math.log10(c.s) * 3), 8, 34)); };
world.onland = landed; world.onpass = i => { if (mode === "fly" && run) { const n = clamp(i, 0, C.score(run)); $("count").firstElementChild.textContent = n; sound.pass(i); buzz(6); } };
$("send").addEventListener("pointerdown", e => e.preventDefault()); // keeps the keyboard open
$("b-quit").onclick = () => home(); $("clock").onclick = () => { if (run && run.free && mode === "play") finish(); };

function finish(timeUp) {
  if (!run || run.over) return; run.over = true; store.del("sb_run"); $("w").blur(); const n = C.score(run), R = run;
  if (run.day && !(run.past && result(run.day))) { days[run.day] = { c: run.chain.slice(1).map(c => [c.as || c.t.n, c.s]), ...(run.past ? { p: 1 } : {}), ...(run.unknown.length ? { u: run.unknown.slice(0, 12) } : {}) }; store.set("sb_days", days); }
  const key = run.lo.n + "|" + run.hi.n + (run.free ? "|free" : ""); run.was = best[key] || 0; if (n > run.was) { best[key] = n; store.set("sb_best", best); }
  if (timeUp) { sound.time(); buzz([40, 60, 40]); say("Time!"); } else say("Finished");
  mode = "fly"; body.dataset.mode = "fly"; $("play").inert = true; clearWord();
  setTimeout(() => { if (run !== R) return; if (!n) return results(true); say(""); $("count").firstElementChild.textContent = 0; world.add(R.hi, R.hi.s, { quiet: true }); layout(); world.fly(clamp(1.7 + n * .33, 2.6, 7), () => { if (run === R) results(true); }); }, still.matches ? 250 : 750);
}

// ── the result ──
function results(fresh) {
  const n = C.score(run), v = C.review(run), daily = run.day && !run.past, new_ = new Set(run.fresh || []);
  $("o-rank").textContent = daily ? `Day ${run.day} · ${C.rank(n)}` : run.past ? `Day ${run.day}, a past day · ${C.rank(n)}` : !run.free && n > run.was && run.was ? "A new best for this pair" : C.rank(n);
  $("o-n").textContent = n; $("o-what").textContent = `${n === 1 ? "thing" : "things"} between ${C.the(run.lo)} and ${C.the(run.hi)}`;
  $("o-chain").replaceChildren(...[...run.chain, { t: run.hi, s: run.hi.s }].map(c => el("li", new_.has(c.t.n) ? "new" : "", pic(c.t), el("span", "", Name(c.t, c.as)))));
  const facts = [], b = s => el("b", "", s);
  if (v.ideas.length) facts.push(el("p", "", b("Biggest jump: "), `${C.label(v.jump.a.t, v.jump.a.as)} to ${C.label(v.jump.b.t, v.jump.b.as)}. ${v.ideas.length > 1 ? "These would have fitted" : "This would have fitted"}: ${v.ideas.map(t => C.label(t)).join(", ")}.`));
  if (v.tiny && n > 1) facts.push(el("p", "", b("Smallest step: "), `${C.label(v.tiny.a.t, v.tiny.a.as)} to ${C.label(v.tiny.b.t, v.tiny.b.as)}, ${C.times(v.tiny.r)}.`));
  if (new_.size) facts.push(el("p", "", b(`${plural(new_.size, "new thing")} `), "in your collection."));
  if (run.unknown.length) facts.push(el("p", "", b("Words I didn’t know: "), [...new Set(run.unknown)].slice(0, 8).join(", ") + "."));
  $("o-facts").replaceChildren(...facts);
  $("o-share").textContent = daily ? "Share" : "Play again"; $("o-again").textContent = daily ? "Play this pair again" : "Share"; const s = streak(); $("o-next").textContent = daily ? `${s > 1 ? `${s}-day streak. ` : ""}Next one in ${until()}.` : "";
  world.pace = 8.5; world.tall = 0; if (mode !== "over" && mode !== "home") go("over"); else go("over"); $("over").scrollTop = 0; const ch = $("o-chain"); requestAnimationFrame(() => { ch.scrollLeft = 0; if (fresh && n > 4 && !still.matches) { ch.scrollLeft = ch.scrollWidth; ch.scrollTo({ left: 0, behavior: "smooth" }); } });
  if (fresh) { sound.end(n > 11); buzz([12, 50, 24]); spring($("o-n"), "scale(.8)"); } $("live").textContent = `${n} ${$("o-what").textContent}. ${C.rank(n)}.`; $("over").tabIndex = -1; $("over").focus({ preventScroll: true });
  shareFile = null; const R = run; setTimeout(() => card(R).then(f => { if (run === R) shareFile = f; }).catch(() => {}), fresh ? 900 : 200);
}
const until = () => { const d = new Date(), m = Math.max(1, Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 6e4)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : plural(m, "minute"); };
function reopen(day) { const d = result(day), p = C.plan(day); wake(); run = C.newRun(p.lo, p.hi, { day, past: !!d.p, over: true, begun: true, was: 0 }); for (const [n, s] of d.c) { const t = s > 0 && C.recall(n, s); if (t && Number.isFinite(s)) run.chain.push({ t, s, as: n }); } run.unknown = Array.isArray(d.u) ? d.u.map(String) : []; if (mode === "home") push(); world.start(run.lo); for (const c of run.chain.slice(1)) world.add(c.t, c.s, { quiet: true, as: c.as }); world.add(run.hi, run.hi.s, { quiet: true }); results(false); }
$("o-home").onclick = () => home();
const replay = () => { const r = run; begin(r.lo, r.hi, r.free ? { free: true } : {}); };
$("o-share").onclick = () => (run.day && !run.past ? share() : replay()); $("o-again").onclick = () => (run.day && !run.past ? replay() : share());

// after a run, sliding a finger across the scene walks back through it
{ const c = $("c"); let id = null, x0 = 0, p0 = 0, moved = false;
  c.addEventListener("pointerdown", e => { if (mode === "play") { e.preventDefault(); return; } if (mode === "fly") { world.skip(); return; } if (mode !== "over" || id !== null) return; id = e.pointerId; x0 = e.clientX; p0 = world.pos; moved = false; c.setPointerCapture(id); });
  c.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || e.pressure > 0) world.tilt((e.clientX / innerWidth - .5) * 2, (e.clientY / innerHeight - .5) * -2); if (e.pointerId !== id) return; const d = e.clientX - x0; if (Math.abs(d) > 6) moved = true; if (moved) world.goal = clamp(p0 - d / 95, -.25, world.things.length - .75); });
  const up = e => { if (e.pointerId !== id) return; id = null; world.goal = clamp(Math.round(world.goal), 0, world.things.length - 1); if (!moved) world.goal = clamp(world.goal + (e.clientX > innerWidth / 2 ? 1 : -1), 0, world.things.length - 1); }; c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up);
  $("o-chain").addEventListener("click", e => { const li = e.target.closest("li"); if (li) world.goal = clamp([...li.parentNode.children].indexOf(li), 0, world.things.length - 1); }); }

// ── sharing: a picture of the run, and text for anywhere that won't take a picture ──
const loaded = t => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src(t); });
async function card(r) {
  const W = 1080, H = 1350, cv = el("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d"), all = [...r.chain.map(c => c.t), r.hi], n = C.score(r), F = '-apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif';
  const pick = all.length <= 9 ? all : Array.from({ length: 9 }, (_, i) => all[Math.round(i * (all.length - 1) / 8)]), im = await Promise.all(pick.map(loaded));
  let g = x.createLinearGradient(0, 0, 0, H); [[0, "#050d2a"], [.3, "#174a94"], [.52, "#6fb0e6"], [.7, "#dcf0fa"], [.7, "#8fbf5c"], [.86, "#6fa14a"], [1, "#4f7d38"]].forEach(([a, c]) => g.addColorStop(a, c)); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = "#fff"; for (let i = 0; i < 70; i++) { const a = Math.sin(i * 91.7) * 43758.5, b = Math.sin(i * 37.1) * 24634.6; x.globalAlpha = .25 + .6 * (i % 5) / 5; x.beginPath(); x.arc((a - Math.floor(a)) * W, (b - Math.floor(b)) ** 1.6 * 470, 1 + (i % 3) * .7, 0, 7); x.fill(); } x.globalAlpha = 1;
  x.textAlign = "center"; x.font = `600 40px ${F}`; x.globalAlpha = .85; x.fillText(r.day ? `Slightly Bigger, day ${r.day}` : "Slightly Bigger", W / 2, 104); x.globalAlpha = 1;
  x.font = `750 300px ${F}`; try { x.letterSpacing = "-16px"; } catch {} x.fillText(n, W / 2, 380); try { x.letterSpacing = "-1px"; } catch {} x.font = `600 46px ${F}`; x.fillText(`${n === 1 ? "thing" : "things"} between ${C.the(r.lo)}`, W / 2, 462); x.fillText(`and ${C.the(r.hi)}`, W / 2, 520);
  const k = pick.length, z = i => 62 + 330 * (i / Math.max(1, k - 1)) ** 1.5, tot = pick.reduce((a, _, i) => a + z(i) * .84, 0), q = Math.min(1, (W - 90) / tot); let px = (W - tot * q) / 2;
  im.forEach((i, j) => { const s = z(j) * q, w = s * .84, space = pick[j].pic[0] === "*"; if (i) { const e = Math.max(i.width, i.height), iw = i.width / e * s, ih = i.height / e * s, gy = 1010, y = space ? gy - ih - 90 : gy - ih; if (!space) { x.fillStyle = "rgba(20,40,10,.24)"; x.beginPath(); x.ellipse(px + w / 2, gy - 2, iw * .5, s * .07, 0, 0, 7); x.fill(); } x.drawImage(i, px + w / 2 - iw / 2, y, iw, ih); } px += w; });
  x.fillStyle = "#fff"; x.font = `650 52px ${F}`; x.fillText(C.rank(n), W / 2, 1190); x.font = `500 36px ${F}`; x.globalAlpha = .92; x.fillText("thegameforge.win/slightly-bigger", W / 2, 1256);
  const blob = await new Promise(res => cv.toBlob(res, "image/png")); return blob ? new File([blob], "slightly-bigger.png", { type: "image/png" }) : null;
}
async function share() {
  sound.tap(); const text = C.shareText(run, run.day ? `#${run.day}` : "(practice)", "https://thegameforge.win/slightly-bigger/");
  if (navigator.share && (coarse || !navigator.clipboard)) { const withPic = shareFile && navigator.canShare && navigator.canShare({ files: [shareFile] }); try { await navigator.share(withPic ? { files: [shareFile], text } : { text }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(text); toast("Result copied"); return; } catch {}
  const t = el("textarea"); t.id = "raw"; t.readOnly = true; t.value = text; body.append(t); t.focus(); t.select(); let ok = false; try { ok = document.execCommand("copy"); } catch {} if (ok) { t.remove(); toast("Result copied"); } else t.addEventListener("blur", () => t.remove());
}

// ── panels ──
const seg = (name, opts, now, pick) => { const g = el("div", "seg"); g.setAttribute("role", "radiogroup"); g.setAttribute("aria-label", name); opts.forEach(([v, t]) => { const b = el("button", "", t); b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(v === now)); b.onclick = () => { [...g.children].forEach(c => c.setAttribute("aria-checked", String(c === b))); sound.tap(); pick(v); }; g.append(b); }); return g; };
const toggle = (name, small, key, then) => { const b = el("button", "line", el("span", "", name, small && el("small", "", small)), el("span", "switch")); b.setAttribute("role", "switch"); b.setAttribute("aria-checked", String(!!set[key])); b.onclick = () => { set[key] = !set[key]; b.setAttribute("aria-checked", String(set[key])); store.set("sb_set", set); then && then(); }; return b; };
const h3 = (t, small) => el("h3", "", t, small && el("small", "", small)), P = t => el("p", "", t);
const link = (t, h) => { const a = el("a", "", t); a.href = h; return a; };

$("b-daily").onclick = () => { const n = C.today(), p = C.plan(n), r = live(); if (result(n)) return reopen(n); if (r && r.day === n && !r.past) return begin(p.lo, p.hi, { day: n }, r); begin(p.lo, p.hi, { day: n }); };

const MORE_LO = ["virus", "bacteria", "cat", "person"].map(C.known).filter(Boolean), MORE_HI = ["milky way"].map(C.known).filter(Boolean), prac = { lo: C.START[1], hi: C.FINISH[3], free: false };
$("b-prac").onclick = () => open("Practice", () => {
  const row = (name, list, key) => { const g = el("div", "pick"); g.setAttribute("role", "radiogroup"); g.setAttribute("aria-label", name); list.forEach(t => { const b = el("button", "", pic(t), Name(t)); b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(prac[key] === t)); b.onclick = () => { prac[key] = t; mark(); sound.tap(); }; b.t = t; g.append(b); }); g.key = key; return g; };
  const up = (a, b) => a.s - b.s, a = row("Start with", [...C.START, ...MORE_LO].sort(up), "lo"), b = row("Finish at", [...C.FINISH, ...MORE_HI].sort(up), "hi"), info = P("");
  const mark = () => { for (const g of [a, b]) for (const c of g.children) c.setAttribute("aria-checked", String(prac[g.key] === c.t)); const top = best[prac.lo.n + "|" + prac.hi.n + (prac.free ? "|free" : "")]; info.textContent = `${num(C.between(prac.lo.s, prac.hi.s).length)} things I know would fit.${top ? ` Your best is ${top}.` : ""}`; };
  const go_ = el("button", "big", "Start"), any = el("button", "link", "Surprise me"); go_.onclick = () => { shut(true); pushed = Math.max(0, pushed - 1); push(); const m = mode; mode = "x"; begin(prac.lo, prac.hi, prac.free ? { free: true } : {}); void m; };
  any.onclick = () => { const r = l => l[Math.floor(Math.random() * l.length)]; prac.lo = r([...C.START, ...MORE_LO]); prac.hi = r([...C.FINISH, ...MORE_HI]); mark(); for (const g of [a, b]) for (const c of g.children) if (prac[g.key] === c.t) g.scrollTo({ left: c.offsetLeft - g.clientWidth / 2 + 44, behavior: still.matches ? "auto" : "smooth" }); };
  mark(); setTimeout(() => { for (const g of [a, b]) for (const c of g.children) if (prac[g.key] === c.t) g.scrollLeft = c.offsetLeft - g.clientWidth / 2 + 44; });
  return [h3("Start with"), a, h3("Finish at"), b, h3("Clock"), seg("Clock", [[false, "60 seconds"], [true, "No clock"]], prac.free, v => { prac.free = v; mark(); }), el("p", ""), info, any, el("div", "stick", go_)];
});

$("b-past").onclick = () => open("Past days", () => {
  const t = C.today(), out = []; for (let n = t - 1; n >= Math.max(1, t - 120); n--) { const p = C.plan(n), d = result(n), b = el("button", "line", pic(p.lo), pic(p.hi), el("span", "", `Day ${n}`, el("small", "", C.dateOf(n).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }))), el("b", "", d ? String(d.c.length) : "Play")); b.setAttribute("aria-label", `Day ${n}, ${C.the(p.lo)} to ${C.the(p.hi)}. ${d ? d.c.length + " things" : "Not played"}`); b.onclick = () => { shut(true); pushed = Math.max(0, pushed - 1); push(); const real = mode; if (real === "home") mode = "x"; d ? reopen(n) : begin(p.lo, p.hi, { day: n, past: true }); }; out.push(b); }
  return out.length ? [P("Any day you missed is still here. Past days don’t change your streak."), el("div", "list", ...out)] : [P("This is day 1, so there are no past days yet. Come back tomorrow and today will be here.")];
});

$("b-coll").onclick = () => open("Collection", () => {
  const got = C.THINGS.filter(t => found.has(t.n)), out = [P(got.length ? `${num(got.length)} of ${num(C.THINGS.length)} things found. Each one you use in a game is kept here.` : `${num(C.THINGS.length)} things to find, from the inside of an atom to the whole universe. Each one you use in a game is kept here.`)];
  for (const [name, a, b] of C.SHELVES) { const all = C.THINGS.filter(t => t.s >= a && t.s < b), mine = all.filter(t => found.has(t.n)); out.push(h3(name, `${num(mine.length)} of ${num(all.length)}`)); if (mine.length) out.push(el("div", "grid", ...mine.map(t => el("div", "cell", pic(t), Name(t), el("small", "", (t.exact ? "" : "about ") + len(t.s)))))); }
  return out;
});

$("b-stats").onclick = () => open("Statistics", () => {
  const { list, top, best: hi } = tally(), out = [], s = el("div", "stats"); for (const [v, t] of [[list.length, "played"], [streak(), "streak"], [top, "longest"], [hi, "best"]]) s.append(el("div", "", el("b", "", String(v)), el("span", "", t))); out.push(s);
  const B = [[0, 3], [4, 7], [8, 11], [12, 15], [16, 19], [20, 24], [25, 999]], c = B.map(([a, b]) => list.filter(x => x[1] >= a && x[1] <= b).length), m = Math.max(1, ...c), d = result(C.today()), bars = el("div", "bars");
  B.forEach(([a, b], i) => { const S = "http://www.w3.org/2000/svg", g = document.createElementNS(S, "svg"), bg = document.createElementNS(S, "rect"), r = document.createElementNS(S, "rect"); g.setAttribute("aria-hidden", "true"); for (const [e, w] of [[bg, 100], [r, c[i] / m * 100]]) { e.setAttribute("width", w + "%"); e.setAttribute("height", 26); e.setAttribute("rx", 8); } r.setAttribute("class", "v"); g.append(bg, r); const row = el("div", d && !d.p && d.c.length >= a && d.c.length <= b ? "now" : "", b > 99 ? a + " +" : `${a}–${b}`, g); row.setAttribute("aria-label", `${b > 99 ? a + " or more" : a + " to " + b} things: ${plural(c[i], "day")}`); row.setAttribute("role", "img"); bars.append(row); });
  out.push(h3("How many things you fit"), bars); if (list.length) { const avg = list.reduce((a, x) => a + x[1], 0) / list.length; out.push(el("p", ""), P(`On average you fit ${+avg.toFixed(1)} things into a daily game.`)); } else out.push(el("p", ""), P("Play a daily game and it shows up here."));
  return out;
});

let sure = false;
$("b-set").onclick = () => open("Settings", () => {
  const units = el("div", "line", el("span", "", "Sizes in"), seg("Sizes in", [[false, "Metres"], [true, "Feet"]], !!set.ft, v => { set.ft = v; store.set("sb_set", set); })), how = el("ol", "how", ...["You get something small to start from.", "Type something bigger, then something bigger than that.", "Fit in as many things as you can before the finish. Small steps leave more room."].map(t => el("li", "", t)));
  const wipe = el("button", "line warn", el("span", "", "Erase my progress")); sure = false; wipe.onclick = () => { if (!sure) { sure = true; wipe.firstChild.textContent = "Tap again to erase everything"; setTimeout(() => { sure = false; if (wipe.isConnected) wipe.firstChild.textContent = "Erase my progress"; }, 4000); return; } for (const k of ["sb_days", "sb_found", "sb_best", "sb_run"]) store.del(k); days = {}; found = new Set(); best = {}; paintHome(); shut(); toast("Everything is erased"); };
  const links = el("div", "links", link("All games", "/"), link("Privacy", "/privacy.html"), link("Terms", "/terms.html"), link("Licences", "/slightly-bigger/licences.txt"), link("Contact", "mailto:hello@thegameforge.win"), link("Source", "https://github.com/knightshiftlabs/the-lineup-game"));
  return [el("div", "list", toggle("Sound", "", "snd", () => { setSound(set.snd); if (set.snd) { wake(); setTimeout(() => sound.tap(), 60); } }), navigator.vibrate && coarse ? toggle("Vibration", "", "hap", () => buzz(20)) : null, units),
    h3("How to play"), how, P("The clock starts when you start typing and runs for 60 seconds. The daily game is the same for everyone that day, and you get one try."),
    h3("About the sizes"), P("A size is the longest side: height for a tree, length for a whale. Everyday things use a typical size, so if yours is only just too small it counts as a big one. Landmarks, planets, countries and sports balls have one size. Countries are measured across their mainland on a map, and flags stand in for them."), P("Think one is wrong, or is a word missing? Write to hello@thegameforge.win."),
    h3("About"), P("Slightly Bigger is made by KnightShift Labs for The Game Forge. The code was written mostly by Claude, an AI assistant made by Anthropic. No accounts, no ads. Your results stay in this browser."), P("Pictures: Fluent Emoji by Microsoft (MIT licence), enlarged with Real-ESRGAN. 3D: three.js (MIT licence). Map: Natural Earth. The planets are drawn from scratch."), links, h3("Your progress"), el("div", "list", wipe)];
});

// ── names under things ──
const pool = [0, 1, 2].map(() => { const t = el("div", "tag", el("b"), el("span")); t.style.opacity = 0; $("tags").append(t); return t; });
function tags() {
  const H = $("c").clientHeight || innerHeight, W = innerWidth, y = world.view.ground * H + 13; let k = 0; const p = world.pos;
  for (const m of world.marks) { const d = Math.abs(m.i - p); if (d > .5 || k >= pool.length) continue; const t = pool[k++], id = m.o.t.i + "|" + m.o.as + "|" + m.o.s + "|" + set.ft; if (t.dataset.id !== id) { t.dataset.id = id; t.firstChild.textContent = Name(m.o.t, m.o.as); t.lastChild.textContent = (m.o.t.exact ? "" : "about ") + len(m.o.s); t.w = t.offsetWidth; } const o = clamp(1.7 - d * 3.6, 0, 1); t.style.opacity = o; const w = t.w || 90, edge = mode === "play" && W < 760 ? 52 : 10; t.style.transform = `translate(${clamp(m.x - w / 2, 10, W - w - edge).toFixed(1)}px, ${y.toFixed(1)}px)`; }
  while (k < pool.length) { const t = pool[k++]; if (t.style.opacity !== "0") t.style.opacity = 0; }
}
let sky = "light", themeT = 0; const meta = document.querySelector("meta[name=theme-color]");
function ink(now) {
  const L = world.L || 0, dark = sky === "dark" ? L > 3.55 || L < -4 : L > 3.75 || L < -4.2; if (dark !== (sky === "dark")) body.dataset.sky = sky = dark ? "dark" : "light";
  if (meta && now - themeT > 400 && world.sky) { themeT = now; const c = world.sky.material.uniforms.top.value, h = "#" + [c.x, c.y, c.z].map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, "0")).join(""); if (meta.content !== h) { meta.content = h; document.documentElement.style.backgroundColor = h; } }
}

// ── the clock of everything ──
let last = 0, drawn = 0, awake = true;
function frame(now) {
  if (!awake) return; requestAnimationFrame(frame); if (!last) last = drawn = now; const real = Math.min((now - last) / 1000, .5); last = now;
  if (run && mode === "play" && run.begun && !run.paused && !run.over && !run.free && !panel) { const a = Math.ceil(run.left); run.left -= real; const b = Math.ceil(run.left); clock(); if (b !== a) { if (b <= 10 && b > 0) { sound.tick(b <= 3); if (b <= 3) buzz(8); } if (b % 5 === 0) save(); } if (run.left <= 0) { run.left = 0; clock(); finish(true); } }
  if (mode === "fly" && run && world.S) $("r-fill").style.transform = `scaleY(${clamp((Math.log(world.S) - Math.log(run.lo.s)) / (Math.log(run.hi.s) - Math.log(run.lo.s)), 0, 1)})`;
  if (mode === "home" && !panel && !still.matches) { demoT += real; if (demoT > (demoWay > 0 ? 3.1 : 1.3)) { demoT = 0; demoAt += demoWay; if (demoAt >= DEMO.length - 1) demoWay = -1; if (demoAt <= 0) demoWay = 1; demoAt = clamp(demoAt, 0, DEMO.length - 1); world.goal = demoAt; } }
  const busy = world.auto || world.ghost || Math.abs(world.goal - world.pos) > .002 || world.things.some(t => t.falling || Math.abs(t.squash) > .002); if (!busy && now - drawn < 30 || panel && now - drawn < 90) return; // half speed when nothing is happening, to spare the battery
  const dt = Math.min((now - drawn) / 1000, .05); world.watch(busy ? now - drawn : 16); drawn = now; world.tick(dt); tags(); ink(now);
}
document.addEventListener("visibilitychange", () => { if (document.hidden) { awake = false; save(); rest(); } else { if (!awake) { awake = true; last = 0; requestAnimationFrame(frame); } if (mode === "home" && shownDay !== C.today()) paintHome(); if (run && !run.over && set.snd) wake(); } });
addEventListener("pagehide", save); addEventListener("pointerdown", wake, { passive: true });
$("c").addEventListener("webglcontextlost", e => e.preventDefault());

sheet($("panel"), false); home(true); requestAnimationFrame(frame);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
if (location.hostname.endsWith("thegameforge.win")) try { navigator.serviceWorker && navigator.serviceWorker.register("/sw.js").catch(() => {}); } catch {}
if (/[?&]test\b/.test(location.search)) window.__sb = { world, C, get run() { return run; }, get mode() { return mode; }, finish, card: () => card(run) };
