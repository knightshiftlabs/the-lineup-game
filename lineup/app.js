// The Lineup: loads today's puzzle for the player's own date, runs the game, keeps stats on this device only.
import { localDate, addDays, dayNumber, store, toast, swap, registerOffline, LINEUP_STATS_KEY } from "/assets/forge.js?v=5";
import { grade, shareText, summary, resultMessage, liveStreak, recordGame, untilMidnight, cleanPuzzle, correctOrderOf, arrivalOrder, scaleOf } from "./scoring.js?v=5";
import { Line } from "./line.js?v=5";
import * as sound from "./sound.js?v=5";

const $ = id => document.getElementById(id);
const el = {
  title: $("title"), daynum: $("daynum"), category: $("category"), stats: $("stats"), help: $("help"), q: $("q"), hint: $("hint"),
  board: $("board"), skeleton: $("skeleton"), top: $("top-label"), bottom: $("bottom-label"), error: $("error"), errorText: $("error-text"),
  retry: $("retry"), lock: $("lock"), ask: $("ask"), askTitle: $("ask-title"), askText: $("ask-text"), verdict: $("verdict"), result: $("result"), scoreText: $("score-text"), scoreMsg: $("score-msg"), share: $("share"), next: $("next"),
  practiceBtn: $("practice-btn"), play: $("play"), practice: $("practice"), archive: $("archive"), back: $("back"),
  sound: $("sound-btn"), helpBtn: $("help-btn"), announcer: $("announcer"),
};

const today = localDate();
const yesterday = addDays(today, -1);
const state = { mode: "daily", puzzle: null, correct: null, dayNum: dayNumber(today), played: false, marks: null, right: 0, usedFallback: false };

// one-time clean-up of keys left behind by the old accounts version
["tl_guest", "tl_clerk_user"].forEach(k => store.remove(k));

const RUN_KEY = "tl_run"; // today's spots so far, so a reload carries on instead of starting again

const board = new Line(el.board, {
  announce: msg => { el.announcer.textContent = ""; setTimeout(() => { el.announcer.textContent = msg; }, 30); },
  onPlace: (spots, full) => { saveRun(spots, 1); el.help.hidden = true; el.helpBtn.setAttribute("aria-expanded", "false"); if (full) ask(1); },
  onSwap: spots => { saveRun(spots, 0); ask(0); },
});
el.board.addEventListener("click", e => { const row = e.target.closest(".row"); if (row) board.tap(row); });

function saveRun(spots, swaps) { if (state.mode === "daily") store.set(RUN_KEY, { date: today, spots, swaps, names: state.puzzle.items.map(i => i.name) }); }
function ask(swaps) {
  el.ask.hidden = false; el.lock.hidden = false;
  el.askTitle.textContent = swaps ? "Any regrets?" : "That was your swap.";
  el.askText.textContent = swaps ? "You can swap two of them, once." : "No more changes.";
}

// ── loading ──
async function getJson(url) {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

async function loadDaily() {
  const early = window.__lineup && window.__lineup.date === today ? await window.__lineup.puzzle : null;
  let p = cleanPuzzle(early);
  if (!p) { try { p = cleanPuzzle(await getJson(`/lineup/puzzles/${today}.json`)); } catch {} }
  if (p) { p.meta = { dayNum: dayNumber(today) }; return p; }
  // Today's file is missing. Use a backup puzzle so the player is never stuck.
  try {
    const list = await getJson("/lineup/data/fallback.json");
    const pool = (Array.isArray(list) ? list : list.puzzles || []).map(cleanPuzzle).filter(Boolean);
    if (pool.length) { state.usedFallback = true; return pool[Math.abs(dayNumber(today)) % pool.length]; }
  } catch {}
  return null;
}

function setMeta(dayNum, category) {
  el.daynum.textContent = `#${dayNum}`;
  el.category.textContent = category || "";
}

// over: the finished order, when the player has already played this one
function showPuzzle(p, { dayNum, over = null }) {
  state.puzzle = p; state.correct = correctOrderOf(p); state.dayNum = dayNum;
  setMeta(dayNum, p.category);
  el.q.textContent = p.question;
  const crit = p.criteria ? p.criteria.replace(/[.\s]+$/, "") + ". " : "";
  const scale = scaleOf(p), years = scale.kind === "time";
  el.hint.textContent = crit + (years ? "Newest at the top." : "Highest at the top.");
  el.top.textContent = years ? "Newest" : "Highest";
  el.bottom.textContent = years ? "Oldest" : "Lowest";
  el.skeleton.hidden = true; el.error.hidden = true; el.board.hidden = false;
  el.ask.hidden = true; el.verdict.hidden = true; el.result.hidden = true;
  state.played = false; state.marks = null;
  let spots = [], swaps = 1;
  if (over) { spots = over; swaps = 0; }
  else if (state.mode === "daily") {
    const run = store.get(RUN_KEY, null), names = p.items.map(i => i.name);
    const ok = run && run.date === today && Array.isArray(run.spots) && Array.isArray(run.names) && run.names.length === 5 && run.names.every((n, i) => n === names[i])
      && run.spots.length === 5 && run.spots.every(n => n === null || names.includes(n)) && new Set(run.spots.filter(Boolean)).size === run.spots.filter(Boolean).length;
    if (ok) { spots = run.spots; swaps = run.swaps === 0 ? 0 : 1; }
  }
  board.load(arrivalOrder(p.items, dayNum), { spots, swaps, scale, cast: dayNum });
  if (!over && spots.filter(Boolean).length === 5) ask(swaps);
}

function showError() {
  el.skeleton.hidden = true; el.board.hidden = true;
  el.q.textContent = "Today's lineup didn't load";
  el.hint.textContent = "";
  el.top.textContent = el.bottom.textContent = "";
  el.error.hidden = false;
  el.errorText.textContent = navigator.onLine === false ? "You're offline. Reconnect and try again." : "Check your connection and try again.";
}

// ── stats ──
function getStats() {
  const s = store.get(LINEUP_STATS_KEY, null);
  // Older versions kept a 0 to 100 score. Keep the streak and games played, drop the points.
  if (s && !s.v) { const m = { ...s, v: 2, best: 0 }; delete m.lastScore; store.set(LINEUP_STATS_KEY, m); return m; }
  return s;
}
function paintStats() {
  const s = getStats();
  if (!s || !s.played) { el.stats.hidden = true; return; }
  $("st-streak").textContent = liveStreak(s, today, yesterday);
  $("st-played").textContent = s.played || 0;
  $("st-best").textContent = (s.best || 0) + "/5";
  el.stats.hidden = false;
}

// ── result ──
async function finish({ playerNames, animate }) {
  const correctNames = state.correct.map(i => i.name);
  const { right, marks } = grade(playerNames, correctNames);
  state.marks = marks; state.right = right; state.played = true;
  el.help.hidden = true; el.ask.hidden = !animate; el.lock.hidden = true;
  el.askTitle.textContent = "Let's see."; el.askText.textContent = "Tap to speed it up.";
  const mode = state.puzzle;
  await board.reveal(state.correct, marks, { animate });
  if (state.puzzle !== mode) return; // moved on to another lineup meanwhile
  el.scoreText.textContent = summary(right);
  el.scoreMsg.textContent = resultMessage(right);
  el.ask.hidden = true; el.verdict.hidden = false;
  el.result.hidden = false;
  el.share.hidden = state.mode !== "daily";
  paintNext();
  if (state.mode === "daily") paintStats();
  el.practiceBtn.hidden = false;
  el.practiceBtn.textContent = state.mode === "daily" ? "Play past lineups" : "More past lineups";
}

// The player already played today, but today's puzzle file is not the one they played (it was replaced).
// Don't let them play again: show the answer and what they scored, without colours that would be wrong.
async function finishChanged(s) {
  state.played = true; state.mode = "daily";
  el.ask.hidden = true;
  const marks = state.correct.map((c, i) => ({ name: c.name, slot: i, status: "neutral" }));
  await board.reveal(state.correct, marks, { animate: false });
  el.result.hidden = false; el.verdict.hidden = false;
  paintStats();
  el.scoreText.textContent = typeof s.lastRight === "number" ? summary(s.lastRight) : "Played today";
  el.scoreMsg.textContent = "Today's lineup changed after you played.";
  el.share.hidden = true;
  paintNext();
  el.practiceBtn.hidden = false;
}

function paintNext() {
  el.next.textContent = state.mode === "daily" ? `Next lineup in ${untilMidnight()}` : "This one doesn't count toward your streak.";
}

el.lock.addEventListener("click", () => {
  if (state.played || !state.puzzle || board.order().some(i => !i)) return;
  const names = board.order().map(i => i.name);
  const { right } = grade(names, state.correct.map(i => i.name));
  if (state.mode === "daily") {
    const s = recordGame(getStats(), { right, today, yesterday });
    s.lastCorrect = state.correct.map(i => i.name);
    s.lastPlayerOrder = names;
    s.lastDayNum = state.dayNum;
    store.set(LINEUP_STATS_KEY, s);
    store.set("tl_seen", true); store.remove(RUN_KEY);
  }
  finish({ playerNames: names, animate: true });
});

el.share.addEventListener("click", async () => {
  const s = getStats();
  const text = shareText({ dayNum: state.dayNum, marks: state.marks, streak: liveStreak(s, today, yesterday) });
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(text); toast("Copied. Paste it anywhere."); }
  catch { toast("Couldn't copy. Select the result and copy it."); }
});

// ── controls ──
function setSoundUi() { const on = sound.soundOn(); el.sound.setAttribute("aria-pressed", String(on)); el.sound.title = on ? "Sound on" : "Sound off"; }
el.sound.addEventListener("click", () => { sound.setSound(!sound.soundOn()); setSoundUi(); toast(sound.soundOn() ? "Sound on" : "Sound off"); });
setSoundUi();
el.helpBtn.addEventListener("click", () => { const open = el.help.hidden; el.help.hidden = !open; el.helpBtn.setAttribute("aria-expanded", String(open)); });
if (!store.get("tl_seen", false)) { el.help.hidden = false; el.helpBtn.setAttribute("aria-expanded", "true"); }

el.retry.addEventListener("click", () => start());

// ── practice ──
async function openArchive() {
  swap(() => { el.play.hidden = true; el.practice.hidden = false; window.scrollTo(0, 0); });
  el.archive.replaceChildren();
  const li = document.createElement("li"); li.className = "empty"; li.textContent = "Loading"; el.archive.appendChild(li);
  let dates = [], info = {};
  try { const m = await getJson("/lineup/puzzles/index.json"); dates = (m.dates || []).filter(d => d < today).sort().reverse(); info = m.info || {}; } catch {}
  el.archive.replaceChildren();
  if (!dates.length) { const e = document.createElement("li"); e.className = "empty"; e.textContent = "No past lineups yet. Check back tomorrow."; el.archive.appendChild(e); return; }
  for (const d of dates) {
    const item = document.createElement("li"), b = document.createElement("button");
    b.type = "button";
    const n = document.createElement("span"), c = document.createElement("span"), dt = document.createElement("span");
    n.className = "n"; c.className = "c"; dt.className = "d";
    n.textContent = "#" + ((info[d] && info[d].n) || dayNumber(d));
    c.textContent = (info[d] && info[d].c) || "Lineup";
    dt.textContent = new Date(d + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
    b.append(n, c, dt);
    b.addEventListener("click", () => playPast(d, (info[d] && info[d].n) || dayNumber(d)));
    item.appendChild(b); el.archive.appendChild(item);
  }
}

async function playPast(date, n) {
  let p = null;
  try { p = cleanPuzzle(await getJson(`/lineup/puzzles/${date}.json`)); } catch {}
  if (!p) { toast("That lineup didn't load."); return; }
  swap(() => {
    state.mode = "practice";
    el.practice.hidden = true; el.play.hidden = false; el.stats.hidden = true; el.help.hidden = true;
    el.title.textContent = "Past lineup";
    showPuzzle(p, { dayNum: n });
    el.practiceBtn.hidden = true;
    window.scrollTo(0, 0);
  });
}

el.practiceBtn.addEventListener("click", openArchive);
el.back.addEventListener("click", () => { location.href = "/lineup/"; });

// ── start ──
async function start() {
  state.mode = "daily";
  el.error.hidden = true; el.skeleton.hidden = false;
  const p = await loadDaily();
  if (!p) { showError(); return; }
  const label = p.category + (state.usedFallback ? " (backup)" : ""), s = getStats();
  const played = s && s.lastPlayed === today && Array.isArray(s.lastPlayerOrder);
  const names = new Set(p.items.map(i => i.name)), mine = played ? s.lastPlayerOrder.map(x => (x && x.name) || x) : [];
  const same = mine.length === 5 && mine.every(n => names.has(n));
  showPuzzle(p, { dayNum: dayNumber(today), over: played ? (same ? mine : correctOrderOf(p).map(i => i.name)) : null });
  setMeta(dayNumber(today), label);
  if (!played) return;
  if (same) await finish({ playerNames: mine, animate: false }); else await finishChanged(s);
}

// a new day starts at the player's own midnight
function checkDay() { if (localDate() !== today) location.reload(); else if (state.played) paintNext(); }
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkDay(); });
setInterval(checkDay, 30000);

start();
registerOffline();
