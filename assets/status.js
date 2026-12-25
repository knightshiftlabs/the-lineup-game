// Checks that the puzzle files the games need are really there. Runs in the visitor's browser, against this same site.
import { localDate, addDays } from "/assets/forge.js?v=7";

const list = document.getElementById("checks");
const row = (state, label, note) => {
  const li = document.createElement("li"); li.className = state;
  const dot = document.createElement("span"); dot.className = "dot";
  const t = document.createElement("span"); t.textContent = label;
  const n = document.createElement("small"); n.textContent = note || "";
  li.append(dot, t, n); list.appendChild(li); return state;
};
const get = async url => { const r = await fetch(url, { cache: "no-store" }); if (!r.ok) throw new Error(r.status); return r.json(); };

const today = localDate();
const results = [];
for (const [label, date] of [["Today's puzzle", today], ["Tomorrow's puzzle", addDays(today, 1)], ["The day after", addDays(today, 2)]]) {
  try {
    const p = await get(`/lineup/puzzles/${date}.json`);
    const ok = Array.isArray(p.items) && p.items.length === 5;
    results.push(row(ok ? "ok" : "bad", label, ok ? (p.source === "fallback" ? "Ready (backup)" : "Ready") : "Looks wrong"));
  } catch { results.push(row(date === addDays(today, 2) ? "warn" : "bad", label, date === addDays(today, 2) ? "Not written yet" : "Missing")); }
}
try {
  const m = await get("/lineup/puzzles/index.json");
  results.push(row("ok", "Past lineups", `${(m.dates || []).length} puzzles`));
} catch { results.push(row("bad", "Past lineups", "Unavailable")); }

try {
  const { today: chaiDay, plan, ROUNDS } = await import("/cutting-chai/daily.js?v=7");
  const n = chaiDay(), ok = plan(n).length === ROUNDS && (await fetch("/cutting-chai/game.js", { cache: "no-store" })).ok;
  results.push(row(ok ? "ok" : "bad", "Cutting Chai", ok ? `Chai #${n} ready` : "Looks wrong"));
} catch { results.push(row("bad", "Cutting Chai", "Unavailable")); }

try {
  const { today: day, pair } = await import("/slightly-bigger/daily.js?v=7");
  const n = day(), ok = pair(n).every(Boolean) && (await fetch("/slightly-bigger/things.js", { cache: "no-store" })).ok;
  results.push(row(ok ? "ok" : "bad", "Slightly Bigger", ok ? `Day ${n} ready` : "Looks wrong"));
} catch { results.push(row("bad", "Slightly Bigger", "Unavailable")); }

const bad = results.includes("bad");
document.getElementById("overall").textContent = bad ? "Something needs attention. The Lineup will use a backup puzzle if today's is missing." : "All good. Today's games are ready.";
document.getElementById("when").textContent = "Checked " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
