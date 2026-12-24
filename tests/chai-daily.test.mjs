// Cutting Chai's days are worked out from the date, so a careless edit would rewrite days people have already played.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { G, PEOPLE, ROUNDS, dayOf, dateOf, plan } from "../cutting-chai/daily.js";

test("every day for ten years can be solved and has a trick to it", () => {
  for (let n = 1; n <= 3650; n++) {
    const rounds = plan(n);
    assert.equal(rounds.length, ROUNDS);
    for (const r of rounds) {
      const [a, b] = r.g.map(k => G[k]);
      assert.notEqual(r.g[0], r.g[1]); assert.notEqual(r.p[0], r.p[1]);
      assert.ok(r.p.every(p => p >= 0 && p < PEOPLE));
      assert.ok(r.t >= 42 && r.t + r.rate * .3 < b.cap * .985 && r.t < a.cap * .8, `day ${n} would overflow`);
      assert.ok(Math.abs(a.level(r.t) + a.stem - b.level(r.t) - b.stem) >= 1, `day ${n} is just matching heights`);
      assert.ok(r.tol >= .08);
    }
  }
});

test("published days have not moved", () => {
  const h = createHash("sha256").update(JSON.stringify(Array.from({ length: 1000 }, (_, i) => plan(i + 1)))).digest("hex").slice(0, 16);
  assert.equal(h, "c5b9526206e7f2ea", "The day generator changed. That rewrites days people have already played.");
});

test("day numbers follow the player's own calendar", () => {
  assert.equal(dayOf(dateOf(1)), 1);
  for (let n = 1; n < 800; n++) { const d = dateOf(n); d.setHours(0, 0, 1); assert.equal(dayOf(d), n); d.setHours(23, 59, 59); assert.equal(dayOf(d), n); }
  assert.equal(dayOf(new Date(2020, 0, 1)), 1);
});
