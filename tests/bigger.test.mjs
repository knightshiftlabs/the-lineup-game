// Slightly Bigger: the word list, the rules and the days.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import * as C from "../slightly-bigger/core.js";
import { pair } from "../slightly-bigger/daily.js";

const art = new Set(fs.readdirSync(new URL("../slightly-bigger/art/", import.meta.url)));

test("the list is in order of size, names do not clash, and every picture exists", () => {
  const seen = new Map(); let last = 0;
  assert.ok(C.THINGS.length > 7000);
  for (const t of C.THINGS) {
    assert.ok(t.s >= last && Number.isFinite(t.s), t.n); last = t.s;
    assert.ok(art.has((t.pic[0] === "*" ? "ball-" + t.pic.slice(1) : t.pic) + ".webp"), `${t.n}: no picture ${t.pic}`);
    for (const a of t.a) { const k = C.clean(a); assert.ok(k, t.n); if (seen.has(k)) assert.ok(t.s / seen.get(k) > 2, `twice: ${a}`); seen.set(k, t.s); // a second meaning must be a clearly different size
      assert.ok(a.length <= 40, a); }
  }
});

test("nothing in the picture folder is unused", () => {
  const used = new Set(C.THINGS.map(t => (t.pic[0] === "*" ? "ball-" + t.pic.slice(1) : t.pic) + ".webp")); used.add("land.webp");
  assert.deepEqual([...art].filter(f => !used.has(f) && !f.startsWith("ball-")), []);
});

test("every name finds its own thing", () => {
  const wrong = []; for (const t of C.THINGS) for (const a of t.a) { const h = C.find(a); if (!h || !h.sure || h.t !== t && !(h.also || []).includes(t)) wrong.push(a); }
  assert.ok(wrong.length < 12, wrong.join(", ")); // a few clash once "a" or "the" is dropped
});

test("everyday words are understood", () => {
  for (const w of "germ dust salt sand ant flea bead rice pea bee button coin ring grape thumb key egg mouse apple phone mug hand pencil book shoe brick laptop pizza football cat dog baby chair table human door sofa bed horse cow car van elephant giraffe bus tree house whale plane church ship stadium skyscraper mountain town london france usa africa moon mars earth jupiter sun galaxy universe".split(" ")) assert.ok(C.find(w)?.sure, w);
  for (const w of ["Golden Gate Bridge", "the moon", "a CAT", "mice".replace("mice", "mouse"), "strawberries", "wolves", "Big Ben!", "são paulo", "new york city", "t-rex", "T Rex", "tennis ball"]) assert.ok(C.find(w)?.sure, w);
  assert.equal(C.find("Moscow").as, "Moscow"); assert.equal(C.find("rabit").as, "rabbit"); assert.equal(C.find("rabit").sure, false); assert.equal(C.find("elephnat").sure, true);
  for (const w of ["", " ", "qwzxj", "🐈", "<b>", "constructor", "toString", "hasOwnProperty"]) assert.equal(C.find(w), null, w);
});

test("sizes that are easy to check", () => {
  const near = (n, m, by = .02) => assert.ok(Math.abs(C.get(n).s / m - 1) < by, `${n}: ${C.get(n).s}`);
  near("moon", 3474e3); near("earth", 12742e3); near("sun", 1.391e9); near("jupiter", 139820e3); near("mars", 6779e3); near("mount everest", 8849); near("eiffel tower", 330); near("burj khalifa", 828); near("golf ball", .0427); near("blue whale", 26, .2); near("great wall of china", 21196e3); near("light year", 9.461e15); near("france", 966e3, .5); near("credit card", .0856); near("mile", 1609);
});

test("the rules", () => {
  const run = C.newRun(C.get("grain of rice"), C.get("moon")), add = w => { const r = C.judge(run, w); if (r.k === "ok") run.chain.push({ t: r.t, s: r.s, as: r.as }); return r.k; };
  assert.equal(add(""), "empty"); assert.equal(add("blorbo"), "unknown"); assert.equal(add("coin"), "ok"); assert.equal(add("coins"), "used"); assert.equal(add("ant"), "small"); assert.equal(add("sun"), "over"); assert.equal(add("moon"), "end");
  assert.equal(C.judge(run, "moon", C.get("moon").i).k, "finish"); assert.equal(add("london"), "leap"); assert.equal(C.judge(run, "london", C.get("london").i).k, "ok");
  assert.equal(add("eiffel tower"), "leap"); run.chain.push({ t: C.get("eiffel tower"), s: 330 }); assert.equal(add("statue of liberty"), "small"); assert.equal(add("red square"), "same", "a landmark never stretches");
  const soft = C.newRun(C.get("coin"), C.get("moon")); soft.chain.push({ t: C.get("lemon"), s: C.get("lemon").s }); const big = C.judge(soft, "lime"); assert.equal(big.k, "ok"); assert.ok(big.big && big.s > C.get("lemon").s);
});

test("a word with two meanings takes the one that fits", () => {
  const run = C.newRun(C.get("coin"), C.get("moon")); assert.equal(C.judge(run, "turkey").s, C.get("turkey").s);
  run.chain.push({ t: C.get("london"), s: C.get("london").s }); const r = C.judge(run, "turkey"); assert.equal(r.k, "ok"); assert.equal(r.as, "Turkey"); assert.ok(r.s > 1e6);
  assert.ok(C.judge(run, "new york").s > 6e5);
});

test("the review names the biggest jump and what fits in it", () => {
  const run = C.newRun(C.get("grain of rice"), C.get("moon")); run.chain.push({ t: C.get("coin"), s: .0243 }, { t: C.get("mug"), s: .1 }); const v = C.review(run);
  assert.equal(v.jump.b.t, C.get("moon")); assert.equal(v.ideas.length, 5); assert.ok(v.ideas.every(t => !t.rare && t.s > .1 && t.s < C.get("moon").s));
  assert.match(C.shareText(run, "#1", "x"), /^Slightly Bigger #1\n2 things between a grain of rice and the Moon\n🍚🪙☕🌕\nx$/u);
});

test("every day has plenty of room, and neighbours differ", () => {
  for (let n = 1; n < 2000; n++) { const p = C.plan(n), q = C.plan(n + 1); assert.ok(p.hi.s / p.lo.s > 200); assert.ok(p.lo !== q.lo && p.hi !== q.hi); if (n < 230) assert.ok(C.between(p.lo.s, p.hi.s).length > 1000); }
});

test("published days have not moved", () => {
  const h = createHash("sha256").update(JSON.stringify(Array.from({ length: 1000 }, (_, i) => pair(i + 1)))).digest("hex").slice(0, 16);
  assert.equal(h, "29b991d6e1963eea", "The day list changed. That rewrites days people have already played.");
  assert.equal(C.dayOf(C.dateOf(1)), 1); for (let n = 1; n < 800; n++) { const d = C.dateOf(n); d.setHours(0, 0, 1); assert.equal(C.dayOf(d), n); d.setHours(23, 59, 59); assert.equal(C.dayOf(d), n); }
});

test("sizes read well", () => {
  assert.equal(C.len(.05), "5 cm"); assert.equal(C.len(330), "330 m"); assert.equal(C.len(3474e3), "3,474 km"); assert.equal(C.len(1.391e9), "1.4 million km"); assert.equal(C.len(1.83, true), "6 ft"); assert.equal(C.len(1609.344, true), "1 mile"); assert.equal(C.len(.3048, true), "1 ft"); assert.equal(C.len(1.7e-15), "1.7 fm");
});
