#!/usr/bin/env node
// Gives every stylesheet and script a new ?v= number, so nobody is left with an old copy after a release.
//   node scripts/stamp.mjs        raise the number by one
//   node scripts/stamp.mjs 7      set it
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const PAGES = ["index.html", "privacy.html", "terms.html", "status.html", "404.html", "lineup/index.html", "cutting-chai/index.html", "slightly-bigger/index.html"];
export const SCRIPTS = ["assets/hub.js", "assets/status.js", "assets/forge.js", "lineup/app.js", "lineup/line.js", "lineup/sound.js", "cutting-chai/game.js", "slightly-bigger/app.js", "slightly-bigger/core.js", "slightly-bigger/world.js"];

// links in pages; import lines in scripts (never plain mentions elsewhere)
const LINK = /((?:href|src)=")(\/[\w\-./]+\.(?:css|js))(?:\?v=\d+)?(")/g;
const IMPORT = /((?:from\s*|import\s*\(\s*)["'])([\w\-./]+\.js)(?:\?v=\d+)?(["'])/g;
const SHELL = /(')(\/[\w\-./]+\.(?:css|js))(?:\?v=\d+)?(')/g;

const files = () => [...PAGES.map(f => [f, LINK]), ...SCRIPTS.map(f => [f, IMPORT]), ["sw.js", SHELL]].map(([f, re]) => [path.join(ROOT, f), re]);

export function versions() {
  const found = [];
  for (const [f, re] of files()) for (const m of fs.readFileSync(f, "utf8").matchAll(re)) {
    if (m[2] === "/sw.js") continue;
    found.push({ file: path.relative(ROOT, f), url: m[2], v: Number((/\?v=(\d+)/.exec(m[0]) || [])[1] || 0) });
  }
  return found;
}

export function stamp(v) {
  for (const [f, re] of files()) fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(re, (all, a, url, b) => (url === "/sw.js" ? all : `${a}${url}?v=${v}${b}`)));
  const sw = path.join(ROOT, "sw.js");
  fs.writeFileSync(sw, fs.readFileSync(sw, "utf8").replace(/const CACHE = 'forge-v\d+'/, `const CACHE = 'forge-v${v}'`));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const next = Number(process.argv[2]) || Math.max(...versions().map(x => x.v)) + 1;
  stamp(next);
  console.log(`Everything is now ?v=${next}`);
}
