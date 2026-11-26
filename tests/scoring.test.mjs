import { test } from "node:test";
import assert from "node:assert/strict";
import { grade, statusFor, shareText, summary, resultMessage, recordGame, liveStreak, untilMidnight, cleanPuzzle, correctOrderOf, shuffle, shuffleUnsolved } from "../lineup/scoring.js";

const names = ["a", "b", "c", "d", "e"];
const puzzle = (over = {}) => ({ category: "X", question: "Q", criteria: "C", order: "desc", items: names.map((n, i) => ({ name: n, value: 50 - i * 10, display: String(50 - i * 10) })), ...over });

test("grade: perfect, reversed, one swap", () => {
  assert.equal(grade(names, names).right, 5);
  assert.equal(grade([...names].reverse(), names).right, 1); // the middle one stays put
  const swap = grade(["b", "a", "c", "d", "e"], names);
  assert.equal(swap.right, 3);
  assert.deepEqual(swap.marks.map(m => m.status), ["close", "close", "exact", "exact", "exact"]);
});

test("statusFor: exact, one away, further off", () => {
  assert.equal(statusFor(0), "exact"); assert.equal(statusFor(1), "close"); assert.equal(statusFor(2), "off"); assert.equal(statusFor(4), "off");
});

test("shareText: grid, count and streak, and never the answers", () => {
  const { marks } = grade(["b", "a", "c", "d", "e"], names);
  const t = shareText({ dayNum: 12, marks, streak: 3 });
  assert.equal(t, "The Lineup #12\n\u{1F7E8}\u{1F7E8}\u{1F7E9}\u{1F7E9}\u{1F7E9} 3/5\n\u{1F525} 3 day streak\nhttps://thegameforge.win/lineup/");
  assert.ok(!/[abcde]\b/.test(t.split("\n").slice(0, 3).join(" ").replace(/The Lineup|day streak/g, "")));
  assert.ok(!shareText({ dayNum: 1, marks, streak: 1 }).includes("streak"));
});

test("summary and resultMessage cover 0 to 5", () => {
  const s = [0, 1, 2, 3, 4, 5].map(summary);
  assert.equal(new Set(s).size, 6);
  assert.equal(summary(5), "All five in the right place");
  assert.equal(summary(1), "One in the right place");
  [0, 1, 2, 3, 4, 5].forEach(n => assert.ok(resultMessage(n).length > 5));
});

test("recordGame: streak continues from yesterday, restarts otherwise, best only rises", () => {
  let s = recordGame(null, { right: 3, today: "2026-11-26", yesterday: "2026-11-25" });
  assert.deepEqual([s.played, s.best, s.streak, s.lastPlayed, s.v], [1, 3, 1, "2026-11-26", 2]);
  s = recordGame(s, { right: 2, today: "2026-11-27", yesterday: "2026-11-26" });
  assert.deepEqual([s.played, s.best, s.streak], [2, 3, 2]);
  s = recordGame(s, { right: 5, today: "2026-11-30", yesterday: "2026-11-29" });
  assert.deepEqual([s.played, s.best, s.streak], [3, 5, 1]);
});

test("liveStreak: only counts if played today or yesterday", () => {
  const s = { streak: 4, lastPlayed: "2026-11-25" };
  assert.equal(liveStreak(s, "2026-11-26", "2026-11-25"), 4);
  assert.equal(liveStreak(s, "2026-11-27", "2026-11-26"), 0);
  assert.equal(liveStreak(null, "x", "y"), 0);
});

test("untilMidnight", () => {
  assert.equal(untilMidnight(new Date(2026, 10, 26, 22, 30)), "1h 30m");
  assert.equal(untilMidnight(new Date(2026, 10, 26, 23, 45)), "15m");
});

test("cleanPuzzle accepts a good puzzle and rejects bad ones", () => {
  assert.ok(cleanPuzzle(puzzle()));
  assert.equal(cleanPuzzle(null), null);
  assert.equal(cleanPuzzle(puzzle({ items: puzzle().items.slice(0, 4) })), null);
  const dup = puzzle(); dup.items[1].name = "a"; assert.equal(cleanPuzzle(dup), null);
  const nan = puzzle(); nan.items[0].value = "5"; assert.equal(cleanPuzzle(nan), null);
  const long = puzzle(); long.items[0].name = "x".repeat(81); assert.equal(cleanPuzzle(long), null);
  const clipped = cleanPuzzle(puzzle({ question: "q".repeat(500) })); assert.equal(clipped.question.length, 220);
});

test("correctOrderOf always puts the highest value first, whatever order the file says", () => {
  const shuffled = puzzle({ order: "asc", items: [...puzzle().items].reverse() });
  assert.deepEqual(correctOrderOf(shuffled).map(i => i.name), names);
  assert.deepEqual(correctOrderOf(puzzle()).map(i => i.name), names);
});

test("shuffleUnsolved never returns the answer", () => {
  const correct = correctOrderOf(puzzle());
  for (let i = 0; i < 200; i++) assert.ok(shuffleUnsolved(puzzle().items, correct).some((it, k) => it.name !== correct[k].name));
  assert.equal(shuffle(names, () => 0).length, 5);
});
