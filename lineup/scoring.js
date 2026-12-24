// The Lineup: scoring, share text and streak rules. Pure functions, no page access, so they can be tested on their own.

// How one row did: 0 places away = exact, 1 = close, anything more = off.
export function statusFor(diff) { return diff === 0 ? "exact" : diff === 1 ? "close" : "off"; }

// playerOrder and correctOrder are lists of item names. Returns how many rows are in the exact place (right)
// and one mark per slot in the player's order. There is no points score: the rows themselves are the result.
export function grade(playerOrder, correctOrder) {
  let right = 0;
  const marks = playerOrder.map((name, slot) => {
    const at = correctOrder.indexOf(name);
    const diff = at === -1 ? 4 : Math.abs(at - slot);
    if (diff === 0) right++;
    return { name, slot, correctSlot: at, diff, status: statusFor(diff) };
  });
  return { right, marks };
}

export const SQUARE = { exact: "\u{1F7E9}", close: "\u{1F7E8}", off: "\u{1F7E5}" };

// Safe to paste anywhere: shows how close each row was, never what the rows were.
export function shareText({ dayNum, marks, streak, url = "https://thegameforge.win/lineup/" }) {
  const grid = marks.map(m => SQUARE[m.status]).join("");
  const right = marks.filter(m => m.status === "exact").length;
  const lines = [`The Lineup #${dayNum}`, `${grid} ${right}/5`];
  if (streak >= 2) lines.push(`\u{1F525} ${streak} day streak`);
  lines.push(url);
  return lines.join("\n");
}

const WORDS = ["none", "one", "two", "three", "four", "all five"];
export function summary(right) { return right === 5 ? "All five in the right place" : right === 0 ? "None in the right place" : `${WORDS[right][0].toUpperCase() + WORDS[right].slice(1)} in the right place`; }

export function resultMessage(right) {
  if (right === 5) return "Flawless. Slightly concerning, actually.";
  if (right === 4) return "So close. One row off.";
  if (right === 3) return "Solid detective work.";
  if (right === 2) return "A few leads went cold.";
  return "Your brain called. It wants a rematch.";
}

// The streak a player has right now: it only counts if they played today or yesterday.
export function liveStreak(stats, today, yesterday) {
  if (!stats) return 0;
  return stats.lastPlayed === today || stats.lastPlayed === yesterday ? (stats.streak || 0) : 0;
}

// Stats after a finished daily game.
export function recordGame(stats, { right, today, yesterday }) {
  const s = { ...(stats || {}) };
  s.played = (s.played || 0) + 1;
  s.best = Math.max(s.best || 0, right);
  s.streak = s.lastPlayed === yesterday ? (s.streak || 0) + 1 : 1;
  s.lastPlayed = today;
  s.lastRight = right;
  s.v = 2;
  return s;
}

// Text for the countdown to the player's next midnight.
export function untilMidnight(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const mins = Math.max(0, Math.ceil((next - now) / 60000));
  const h = Math.floor(mins / 60), m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// Anything that came from a file or from storage is checked before the page uses it.
export function cleanPuzzle(p) {
  if (!p || typeof p !== "object" || !Array.isArray(p.items) || p.items.length !== 5) return null;
  const items = [];
  for (const it of p.items) {
    if (!it || typeof it.name !== "string" || !it.name || it.name.length > 80) return null;
    if (typeof it.value !== "number" || !Number.isFinite(it.value)) return null;
    items.push({ name: it.name, value: it.value, display: typeof it.display === "string" ? it.display.slice(0, 80) : String(it.value) });
  }
  if (new Set(items.map(i => i.name)).size !== 5) return null;
  const order = p.order === "desc" ? "desc" : "asc";
  const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
  return { category: str(p.category, 40), question: str(p.question, 220), criteria: str(p.criteria, 220), order, items };
}

export function correctOrderOf(puzzle) {
  // The game always puts the highest value at the top, whatever "order" the puzzle file says.
  return [...puzzle.items].sort((a, b) => b.value - a.value);
}

export function shuffle(items, rand = Math.random) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// The order the friends arrive in. It comes from the day number, so everyone gets the same order, reloading can't change it,
// and it is never already sorted in either direction.
export function arrivalOrder(items, dayNum) {
  let a = Math.imul(dayNum + 7, 2654435761) | 0;
  const rand = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const base = [...items].sort((x, y) => (x.name < y.name ? -1 : 1));
  for (;;) {
    const s = shuffle(base, rand), d = s.slice(1).map((it, i) => Math.sign(it.value - s[i].value));
    if (d.some(v => v !== d[0])) return s;
  }
}

// How to picture the sizes: "bar" when they can be compared fairly, "time" for years, "none" otherwise. at is 0 to 1.
export function scaleOf(puzzle) {
  const v = puzzle.items.map(i => i.value), max = Math.max(...v), min = Math.min(...v);
  const years = /\byears?\b|\boldest\b|\bnewest\b|\binvented\b|\bfounded\b|\breleased\b/i.test(puzzle.criteria + " " + puzzle.question) && min >= -10000 && max <= 2200 && max > 1000;
  if (years) return { kind: "time", at: x => (x - min) / (max - min || 1) };
  if (min < 0 || max <= 0) return { kind: "none", at: () => 0 };
  return { kind: "bar", at: x => x / max };
}

// A shuffle that is not already the answer (it would be a boring first screen).
export function shuffleUnsolved(items, correct, rand = Math.random) {
  for (let i = 0; i < 20; i++) {
    const s = shuffle(items, rand);
    if (s.some((it, k) => it.name !== correct[k].name)) return s;
  }
  return [...items].reverse();
}
