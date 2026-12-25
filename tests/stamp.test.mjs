// Every stylesheet and script must carry the same ?v= number, or some visitors get a mix of old and new files.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { versions } from "../scripts/stamp.mjs";

test("all links, imports and the offline list share one version", () => {
  const all = versions();
  assert.ok(all.length > 25);
  const want = all[0].v;
  assert.ok(want > 0);
  assert.deepEqual(all.filter(x => x.v !== want), []);
  assert.match(fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8"), new RegExp(`forge-v${want}'`));
});

test("no published file starts with an underscore: GitHub Pages leaves those out without a word", () => {
  const bad = [], walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { if (f.name === ".git" || f.name === ".github" || f.name === "node_modules") continue; if (f.name[0] === "_") bad.push(f.name); if (f.isDirectory()) walk(new URL(f.name + "/", d)); } };
  walk(new URL("../", import.meta.url)); assert.deepEqual(bad, []);
});

test("everything on the offline list exists", () => {
  const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const list = sw.slice(sw.indexOf("["), sw.indexOf("];"));
  for (const [, u] of list.matchAll(/'([^']+)'/g)) {
    const p = u.split("?")[0];
    assert.ok(fs.existsSync(new URL(".." + (p.endsWith("/") ? p + "index.html" : p), import.meta.url)), p);
  }
});
