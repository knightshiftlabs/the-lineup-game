#!/usr/bin/env node
// The Lineup: daily puzzle generator.
//
// Run by .github/workflows/daily-puzzle.yml a few times a day. Each run makes sure a puzzle file exists for today
// and the next two days (UTC), because a player's own midnight can arrive up to a day before UTC's. Files that
// already exist are never touched, so running it again is harmless.
//
//   lineup/puzzles/YYYY-MM-DD.json   one puzzle per day, kept forever (this is also the Practice archive)
//   lineup/puzzles/index.json        list of the dates that exist
//
// For each missing day: ask Gemini for a puzzle, check it against the rules in lib/lineup-core.mjs, then have a
// second Gemini call check the facts with Google Search. If every attempt fails and the day is today or tomorrow
// (UTC), a backup puzzle is written instead so nobody ever meets a blank day.
//
// Needs GEMINI_API_KEY. Optional: GEMINI_MODEL (tried first), STRICT_VERIFY=1 (reject puzzles that could not be fact-checked).
//
// Flags (mostly for testing):  --today YYYY-MM-DD  --ahead N  --dir path  --fallback  --no-verify

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { addDays, dayNumFor, isValidDate, validatePuzzle, buildPrompt } from "./lib/lineup-core.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

// Newest first. Google retires models from time to time: when one disappears (HTTP 404) the next is tried, and
// the GEMINI_MODEL repository variable can put a newer name at the front without touching the code.
export const DEFAULT_MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash"];
export const MAX_ATTEMPTS = 4;
const TIMEOUT_MS = 45000;

export function modelChain(preferred) {
  return [preferred, ...DEFAULT_MODELS].filter((m, i, a) => typeof m === "string" && m.trim() && a.indexOf(m) === i).map(m => m.trim());
}

export class GeminiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// One call to the Gemini API. Returns the model's text. search:true turns on Google Search grounding (used for the fact check).
export async function callGemini({ apiKey, model, prompt, search = false, fetchImpl = globalThis.fetch }) {
  const generationConfig = { temperature: search ? 0 : 0.5, maxOutputTokens: 8192 };
  if (!search) generationConfig.responseMimeType = "application/json"; // not allowed together with the search tool
  if (/^gemini-2\.5/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 }; // keeps hidden "thinking" from eating the answer
  const body = { contents: [{ parts: [{ text: prompt }] }], generationConfig };
  if (search) body.tools = [{ google_search: {} }];

  const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    throw new GeminiError(res.status, `Gemini ${model} HTTP ${res.status}: ${detail}`);
  }
  const data = await res.json();
  const cand = data && data.candidates && data.candidates[0];
  const reason = cand && cand.finishReason;
  if (reason && reason !== "STOP") throw new GeminiError(0, `Gemini stopped early: ${reason}`);
  const parts = (cand && cand.content && cand.content.parts) || [];
  return parts.map(p => (p && typeof p.text === "string" ? p.text : "")).join("");
}

// Pull a JSON object out of text that may have code fences or chatter around it.
export function extractJson(text) {
  const clean = String(text || "").replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
  const start = clean.indexOf("{"), end = clean.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("no JSON in the reply");
  const raw = clean.slice(start, end + 1);
  try { return JSON.parse(raw); }
  catch { return JSON.parse(raw.replace(/\r|\t/g, " ").replace(/\n/g, " ").replace(/,\s*}/g, "}").replace(/,\s*]/g, "]")); }
}

function verifyPrompt(p) {
  const lines = p.items.map(i => `- ${i.name}: ${i.display}`).join("\n");
  return `You are a careful fact-checker for a daily ranking quiz. Use Google Search to check the facts below.

Quiz question: ${p.question}
Ranking criterion: ${p.criteria || "(as in the question)"}
Intended order: ${p.order === "desc" ? "highest first" : "lowest first"}
Items as listed in that order:
${lines}

Check that each stated value is accurate (small rounding differences are fine) and that the order is right. If different reliable sources disagree about a value enough to change the order, count that as a problem.

Reply with ONLY a JSON object, no other text: {"all_correct": true or false, "issues": ["short description of each problem"]}`;
}

// Second opinion on the facts. Returns {verified: true} | {verified: false, issues} (a problem was found)
// | {verified: null} (could not be checked: no answer, no search available, or an unreadable reply).
export async function verifyFacts(puzzle, { call, models }) {
  for (const model of models) {
    try {
      const text = await call(model, verifyPrompt(puzzle), { search: true });
      const o = extractJson(text);
      if (o && o.all_correct === true) return { verified: true };
      if (o && o.all_correct === false) return { verified: false, issues: Array.isArray(o.issues) ? o.issues.map(String).slice(0, 5) : [] };
      return { verified: null };
    } catch (e) {
      if (e instanceof GeminiError && (e.status === 404 || e.status === 403)) continue; // that model is gone or not open to this key
      return { verified: null };
    }
  }
  return { verified: null };
}

// Make one day's puzzle. Returns {puzzle, source, model, verified} or null if every attempt failed.
export async function generateForDate(date, { call, models, recent = [], verify = true, strictVerify = false, log = () => {} }) {
  const { prompt, category } = buildPrompt(date, null, recent);
  let modelIdx = 0;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const model = models[Math.min(modelIdx, models.length - 1)];
    try {
      const text = await call(model, prompt, { search: false });
      const candidate = extractJson(text);
      if (candidate && typeof candidate === "object") candidate.category = category; // we choose the category, not the model
      const v = validatePuzzle(candidate, { strict: true });
      if (!v.ok) { log(`  attempt ${attempt} (${model}) rejected: ${v.reason}`); continue; }
      let verified = null;
      if (verify) {
        const r = await verifyFacts(v.puzzle, { call, models });
        if (r.verified === false) { log(`  attempt ${attempt} (${model}) fact-check failed: ${(r.issues || []).join("; ") || "no detail"}`); continue; }
        if (r.verified === null && strictVerify) { log(`  attempt ${attempt} (${model}) could not be fact-checked; STRICT_VERIFY is on`); continue; }
        verified = r.verified;
      }
      return { puzzle: { ...v.puzzle, date, dayNum: dayNumFor(date) }, source: "ai", model, verified };
    } catch (e) {
      log(`  attempt ${attempt} (${model}) failed: ${e && e.message ? e.message : e}`);
      // This model is switched off or not open to this key: use the next one for the remaining attempts.
      if (e instanceof GeminiError && (e.status === 404 || e.status === 403) && modelIdx < models.length - 1) modelIdx++;
    }
  }
  return null;
}

// A backup puzzle for a date: rotates through the pool and skips any that ran in the last few days.
export function pickFallback(date, pool, recentQuestions = []) {
  const n = pool.length;
  const start = ((dayNumFor(date) % n) + n) % n;
  for (let i = 0; i < n; i++) {
    const p = pool[(start + i) % n];
    if (!recentQuestions.includes(p.question)) return { ...JSON.parse(JSON.stringify(p)), date, dayNum: dayNumFor(date) };
  }
  return { ...JSON.parse(JSON.stringify(pool[start])), date, dayNum: dayNumFor(date) };
}

// ─── files ───────────────────────────────────────────────────────────────────

async function readPuzzle(dir, date) {
  try { return JSON.parse(await fs.readFile(path.join(dir, `${date}.json`), "utf8")); }
  catch { return null; }
}

async function listDates(dir) {
  const names = await fs.readdir(dir).catch(() => []);
  return names.map(n => /^(\d{4}-\d{2}-\d{2})\.json$/.exec(n)).filter(Boolean).map(m => m[1]).filter(isValidDate).sort();
}

async function writePuzzle(dir, date, puzzle, meta) {
  const out = {
    date, dayNum: dayNumFor(date),
    category: puzzle.category, question: puzzle.question, criteria: puzzle.criteria, order: puzzle.order, items: puzzle.items,
    source: meta.source,
  };
  if (meta.model) out.model = meta.model;
  if (meta.verified !== undefined && meta.verified !== null) out.verified = meta.verified;
  await fs.mkdir(dir, { recursive: true });
  // Write to a temporary name first so a crash can never leave half a puzzle where the game looks for one.
  const final = path.join(dir, `${date}.json`), tmp = final + ".tmp";
  await fs.writeFile(tmp, JSON.stringify(out, null, 2) + "\n");
  await fs.rename(tmp, final);
}

// index.json is what Practice reads: the dates that exist, plus each day's number and category for the list.
export async function writeManifest(dir) {
  const dates = await listDates(dir);
  const info = {};
  for (const d of dates) {
    const p = await readPuzzle(dir, d);
    info[d] = { n: dayNumFor(d), c: p && typeof p.category === "string" ? p.category : "" };
  }
  await fs.writeFile(path.join(dir, "index.json"), JSON.stringify({ dates, info }) + "\n");
  return dates;
}

async function recentContext(dir, date) {
  const found = [];
  for (let i = 1; i <= 5; i++) {
    const p = await readPuzzle(dir, addDays(date, -i));
    if (p) found.push({ category: p.category, criteria: p.criteria || "", question: p.question });
  }
  return found;
}

// ─── the run ─────────────────────────────────────────────────────────────────

export async function run({ dir, today, ahead = 2, call, models, pool, verify = true, strictVerify = false, fallbackOnly = false, log = console.log }) {
  const summary = { created: [], fallback: [], pending: [] };
  const lastSafeDay = addDays(today, 1); // anything up to here must exist when this run ends
  for (let i = 0; i <= ahead; i++) {
    const date = addDays(today, i);
    if (await readPuzzle(dir, date)) continue;
    log(`${date}: no puzzle yet`);
    const recent = await recentContext(dir, date);
    let made = null;
    if (!fallbackOnly && call) made = await generateForDate(date, { call, models, recent, verify, strictVerify, log });
    if (made) {
      await writePuzzle(dir, date, made.puzzle, { source: made.source, model: made.model, verified: made.verified });
      summary.created.push(date);
      log(`${date}: created by ${made.model}${made.verified === true ? ", facts checked" : made.verified === false ? "" : ", facts NOT checked"}`);
    } else if (date <= lastSafeDay) {
      const p = pickFallback(date, pool, recent.map(r => r.question));
      await writePuzzle(dir, date, p, { source: "fallback" });
      summary.fallback.push(date);
      log(`${date}: wrote a backup puzzle`);
    } else {
      summary.pending.push(date);
      log(`${date}: left for the next run`);
    }
  }
  await writeManifest(dir);
  return summary;
}

// ─── command line ────────────────────────────────────────────────────────────

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return def;
  const v = process.argv[i + 1];
  return v && !v.startsWith("--") ? v : true;
}

async function main() {
  const dir = path.resolve(arg("dir", path.join(ROOT, "lineup", "puzzles")));
  const today = arg("today", new Date().toISOString().slice(0, 10));
  if (!isValidDate(today)) throw new Error(`bad --today: ${today}`);
  const ahead = Number(arg("ahead", 2));
  if (!Number.isInteger(ahead) || ahead < 0 || ahead > 7) throw new Error("--ahead must be a whole number from 0 to 7");
  const fallbackOnly = arg("fallback", false) === true;
  const apiKey = process.env.GEMINI_API_KEY;
  const pool = JSON.parse(await fs.readFile(path.join(ROOT, "lineup", "data", "fallback.json"), "utf8"));
  const models = modelChain(process.env.GEMINI_MODEL);
  const call = apiKey ? (model, prompt, opts = {}) => callGemini({ apiKey, model, prompt, search: !!opts.search }) : null;

  const s = await run({
    dir, today, ahead, call, models, pool, fallbackOnly,
    verify: arg("no-verify", false) !== true,
    strictVerify: process.env.STRICT_VERIFY === "1",
  });
  console.log(`done: ${s.created.length} created, ${s.fallback.length} backup, ${s.pending.length} waiting`);
  if (!apiKey && !fallbackOnly) {
    console.error("GEMINI_API_KEY is not set. Add it under the repository's Settings → Secrets and variables → Actions.");
    process.exitCode = 1;
  } else if (s.fallback.length > 0 && !fallbackOnly) {
    console.error("Generation failed and a backup puzzle was used. See the log above for why.");
    process.exitCode = 1; // makes GitHub email you; the game itself is fine
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
}
