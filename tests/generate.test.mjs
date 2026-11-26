// Run with:  node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { run, generateForDate, verifyFacts, callGemini, extractJson, modelChain, writeManifest, GeminiError, DEFAULT_MODELS, MAX_ATTEMPTS } from "../scripts/generate-lineup.mjs";
import { validatePuzzle, addDays } from "../scripts/lib/lineup-core.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const POOL = JSON.parse(fs.readFileSync(path.join(ROOT, "lineup/data/fallback.json"), "utf8"));
const TODAY = "2026-12-10";
const silent = () => {};

function tmpDir() { return fs.mkdtempSync(path.join(os.tmpdir(), "lineup-")); }

function good(over = {}) {
  return {
    category: "ignored", question: "Rank these 5 mountains from highest to lowest", criteria: "Height above sea level", order: "desc",
    items: [["Mount Everest", 8849], ["Aconcagua", 6961], ["Denali", 6190], ["Kilimanjaro", 5895], ["Mont Blanc", 4806]]
      .map(([name, value]) => ({ name, value, display: value.toLocaleString("en") + " m" })), ...over,
  };
}

// A scripted stand-in for Gemini. handler(model, prompt, {search}, n) returns text or throws.
function fake(handler) {
  const calls = [];
  const call = async (model, prompt, opts = {}) => {
    calls.push({ model, prompt, search: !!opts.search });
    return handler(model, prompt, opts, calls.length);
  };
  return { call, calls };
}
const okVerify = JSON.stringify({ all_correct: true, issues: [] });
const MODELS = ["m1", "m2"];

function readDay(dir, d) { return JSON.parse(fs.readFileSync(path.join(dir, d + ".json"), "utf8")); }

test("a normal run writes today and the next two days, fact-checked, and a second run does nothing", async () => {
  const dir = tmpDir();
  const f = fake((m, p, o) => (o.search ? okVerify : JSON.stringify(good())));
  const s = await run({ dir, today: TODAY, call: f.call, models: MODELS, pool: POOL, log: silent });
  assert.deepEqual(s.created, [TODAY, addDays(TODAY, 1), addDays(TODAY, 2)]);
  assert.deepEqual(s.fallback, []);
  const p = readDay(dir, TODAY);
  assert.equal(p.source, "ai");
  assert.equal(p.verified, true);
  assert.equal(p.model, "m1");
  assert.equal(p.date, TODAY);
  assert.equal(p.dayNum, 190);
  assert.equal(validatePuzzle(p).ok, true);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8")).dates, [TODAY, addDays(TODAY, 1), addDays(TODAY, 2)]);
  assert.ok(!fs.readdirSync(dir).some(n => n.endsWith(".tmp")), "no temporary files left");

  const before = f.calls.length;
  const s2 = await run({ dir, today: TODAY, call: f.call, models: MODELS, pool: POOL, log: silent });
  assert.equal(f.calls.length, before, "nothing asked of Gemini the second time");
  assert.deepEqual(s2.created, []);
});

test("existing puzzles are never overwritten, even when the model would give something different", async () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, TODAY + ".json"), JSON.stringify({ ...good(), date: TODAY, dayNum: 190, source: "seed", category: "Keep me" }));
  const f = fake((m, p, o) => (o.search ? okVerify : JSON.stringify(good({ question: "Rank these 5 rivers from longest to shortest" }))));
  await run({ dir, today: TODAY, call: f.call, models: MODELS, pool: POOL, log: silent });
  assert.equal(readDay(dir, TODAY).category, "Keep me");
});

test("the category is chosen by us, not by the model, and recent categories feed the prompt", async () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, addDays(TODAY, -1) + ".json"), JSON.stringify({ ...good(), category: "Wildlife", date: addDays(TODAY, -1), source: "ai" }));
  const f = fake((m, p, o) => (o.search ? okVerify : JSON.stringify(good({ category: "Model Chose This" }))));
  await run({ dir, today: TODAY, ahead: 0, call: f.call, models: MODELS, pool: POOL, log: silent });
  const p = readDay(dir, TODAY);
  assert.notEqual(p.category, "Model Chose This");
  assert.notEqual(p.category, "Wildlife");
  assert.match(f.calls[0].prompt, /Do NOT use these recently used categories: Wildlife/);
});

test("Gemini down: today and tomorrow get backup puzzles, the day after waits for the next run", async () => {
  const dir = tmpDir();
  const f = fake(() => { throw new GeminiError(503, "overloaded"); });
  const s = await run({ dir, today: TODAY, call: f.call, models: MODELS, pool: POOL, log: silent });
  assert.deepEqual(s.fallback, [TODAY, addDays(TODAY, 1)]);
  assert.deepEqual(s.pending, [addDays(TODAY, 2)]);
  assert.ok(!fs.existsSync(path.join(dir, addDays(TODAY, 2) + ".json")), "no backup written for the day that can still wait");
  const p = readDay(dir, TODAY);
  assert.equal(p.source, "fallback");
  assert.equal(validatePuzzle(p).ok, true);
  assert.notEqual(readDay(dir, TODAY).question, readDay(dir, addDays(TODAY, 1)).question, "backups don't repeat back to back");
  assert.equal(f.calls.length, 3 * MAX_ATTEMPTS, "each day gets exactly the allowed attempts");
});

test("no API key at all still leaves a playable site", async () => {
  const dir = tmpDir();
  const s = await run({ dir, today: TODAY, call: null, models: MODELS, pool: POOL, log: silent });
  assert.equal(s.fallback.length, 2);
  assert.equal(s.created.length, 0);
});

test("bad model output is retried and then accepted when good", async () => {
  const f = fake((m, p, o, n) => {
    if (o.search) return okVerify;
    if (n === 1) return "not json at all";
    if (n === 2) return JSON.stringify(good({ items: good().items.slice(0, 3) }));
    return "```json\n" + JSON.stringify(good()) + "\n```";
  });
  const r = await generateForDate(TODAY, { call: f.call, models: MODELS, log: silent });
  assert.ok(r);
  assert.equal(r.puzzle.items.length, 5);
});

test("fact-check: a puzzle the checker disputes is thrown away and remade", async () => {
  let gen = 0;
  const f = fake((m, p, o) => {
    if (!o.search) { gen++; return JSON.stringify(gen === 1 ? good({ items: good().items.map(i => i.name === "Denali" ? { ...i, value: 6190 } : i) }) : good({ question: "Rank these 5 peaks from highest to lowest" })); }
    return gen === 1 ? JSON.stringify({ all_correct: false, issues: ["Denali is 6,190 m but Kilimanjaro was listed wrong"] }) : okVerify;
  });
  const r = await generateForDate(TODAY, { call: f.call, models: MODELS, log: silent });
  assert.equal(gen, 2);
  assert.equal(r.verified, true);
  assert.equal(r.puzzle.question, "Rank these 5 peaks from highest to lowest");
});

test("fact-check: if the checker disputes every attempt, nothing is published from the model", async () => {
  const f = fake((m, p, o) => (o.search ? JSON.stringify({ all_correct: false, issues: ["wrong"] }) : JSON.stringify(good())));
  const r = await generateForDate(TODAY, { call: f.call, models: MODELS, log: silent });
  assert.equal(r, null);
});

test("fact-check: checker unavailable → the puzzle still goes out, marked unchecked; STRICT_VERIFY refuses it", async () => {
  const handler = (m, p, o) => { if (o.search) throw new GeminiError(400, "search tool not available"); return JSON.stringify(good()); };
  const a = await generateForDate(TODAY, { call: fake(handler).call, models: MODELS, log: silent });
  assert.ok(a);
  assert.equal(a.verified, null);
  const dir = tmpDir();
  await run({ dir, today: TODAY, ahead: 0, call: fake(handler).call, models: MODELS, pool: POOL, log: silent });
  assert.equal("verified" in readDay(dir, TODAY), false, "an unchecked puzzle is not labelled checked");
  const b = await generateForDate(TODAY, { call: fake(handler).call, models: MODELS, strictVerify: true, log: silent });
  assert.equal(b, null);
  const garbled = fake((m, p, o) => (o.search ? "I could not tell." : JSON.stringify(good())));
  assert.equal((await verifyFacts(good(), { call: garbled.call, models: MODELS })).verified, null);
});

test("a retired model (404) hands over to the next one", async () => {
  const f = fake((m, p, o) => { if (m === "m1") throw new GeminiError(404, "no longer available"); return o.search ? okVerify : JSON.stringify(good()); });
  const r = await generateForDate(TODAY, { call: f.call, models: MODELS, log: silent });
  assert.equal(r.model, "m2");
  assert.deepEqual(f.calls.filter(c => !c.search).map(c => c.model), ["m1", "m2"]);
});

test("a hostile model reply cannot put markup or links on the page", async () => {
  const evil = good(); evil.items[0].name = "<img src=x onerror=alert(1)>";
  const f = fake((m, p, o) => (o.search ? okVerify : JSON.stringify(evil)));
  assert.equal(await generateForDate(TODAY, { call: f.call, models: MODELS, log: silent }), null);
});

test("model list: the preferred name goes first, no duplicates, junk ignored", () => {
  assert.deepEqual(modelChain(undefined), DEFAULT_MODELS);
  assert.deepEqual(modelChain("new-model"), ["new-model", ...DEFAULT_MODELS]);
  assert.deepEqual(modelChain(DEFAULT_MODELS[1])[0], DEFAULT_MODELS[1]);
  assert.equal(modelChain(DEFAULT_MODELS[1]).length, DEFAULT_MODELS.length);
  assert.deepEqual(modelChain("  "), DEFAULT_MODELS);
});

test("callGemini: key in a header never the URL; search and thinking settings per model", async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url: String(url), init, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "hello" }] } }] }), { status: 200 });
  };
  assert.equal(await callGemini({ apiKey: "SECRET", model: "gemini-2.5-flash", prompt: "p", fetchImpl }), "hello");
  await callGemini({ apiKey: "SECRET", model: "gemini-3.8-flash", prompt: "p", search: true, fetchImpl });
  for (const s of seen) {
    assert.ok(!s.url.includes("SECRET"));
    assert.equal(s.init.headers["x-goog-api-key"], "SECRET");
  }
  assert.deepEqual(seen[0].body.generationConfig.thinkingConfig, { thinkingBudget: 0 });
  assert.equal(seen[0].body.generationConfig.responseMimeType, "application/json");
  assert.equal(seen[0].body.tools, undefined);
  assert.equal(seen[1].body.generationConfig.thinkingConfig, undefined);
  assert.equal(seen[1].body.generationConfig.responseMimeType, undefined, "JSON mode and search cannot be combined");
  assert.deepEqual(seen[1].body.tools, [{ google_search: {} }]);
  const stop = async () => new Response(JSON.stringify({ candidates: [{ finishReason: "MAX_TOKENS", content: { parts: [{ text: "{" }] } }] }), { status: 200 });
  await assert.rejects(callGemini({ apiKey: "k", model: "m", prompt: "p", fetchImpl: stop }), /stopped early/);
  const e404 = async () => new Response("nope", { status: 404 });
  await assert.rejects(callGemini({ apiKey: "k", model: "m", prompt: "p", fetchImpl: e404 }), err => err instanceof GeminiError && err.status === 404);
});

test("extractJson copes with fences, chatter and trailing commas, and refuses empty replies", () => {
  assert.deepEqual(extractJson("```json\n{\"a\":1}\n```"), { a: 1 });
  assert.deepEqual(extractJson("Sure! Here you go: {\"a\":1,} Hope it helps"), { a: 1 });
  assert.throws(() => extractJson("no braces"));
  assert.throws(() => extractJson(""));
});

test("manifest lists only real puzzle files, sorted", async () => {
  const dir = tmpDir();
  for (const n of ["2026-03-02.json", "2026-03-01.json", "index.json", "notes.txt", "2026-13-01.json", "2026-03-03.json.tmp"]) fs.writeFileSync(path.join(dir, n), "{}");
  fs.writeFileSync(path.join(dir, "2026-03-02.json"), JSON.stringify({ category: "Space & Planets" }));
  assert.deepEqual(await writeManifest(dir), ["2026-03-01", "2026-03-02"]);
  const m = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"));
  assert.deepEqual(m.info["2026-03-02"], { n: -93, c: "Space & Planets" });
  assert.equal(m.info["2026-03-01"].c, "", "a puzzle with no category still lists");
});

test("command line: with no API key it writes backup puzzles, says why, and exits with a failure so GitHub emails", () => {
  const dir = tmpDir();
  const r = spawnSync(process.execPath, [path.join(ROOT, "scripts/generate-lineup.mjs"), "--dir", dir, "--today", TODAY], {
    env: { PATH: process.env.PATH }, encoding: "utf8",
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /GEMINI_API_KEY is not set/);
  assert.ok(fs.existsSync(path.join(dir, TODAY + ".json")));
  const bad = spawnSync(process.execPath, [path.join(ROOT, "scripts/generate-lineup.mjs"), "--dir", dir, "--today", "nonsense"], { encoding: "utf8" });
  assert.notEqual(bad.status, 0);
});

test("the puzzles committed to the repo are all valid, named for their date, and listed in the manifest", () => {
  const dir = path.join(ROOT, "lineup/puzzles");
  const files = fs.readdirSync(dir).filter(n => /^\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort();
  assert.ok(files.length >= 3);
  for (const n of files) {
    const p = JSON.parse(fs.readFileSync(path.join(dir, n), "utf8"));
    assert.equal(p.date, n.slice(0, 10), n);
    const v = validatePuzzle(p, { strict: false });
    assert.equal(v.ok, true, n + ": " + (v.reason || ""));
    assert.ok(["ai", "seed", "fallback"].includes(p.source), n);
    // a puzzle's answer order must really match its values
    const vals = p.items.map(i => i.value);
    const sorted = vals.slice().sort((a, b) => (p.order === "desc" ? b - a : a - b));
    assert.deepEqual(vals, sorted, n + " is out of order");
  }
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8")).dates, files.map(n => n.slice(0, 10)));
});
