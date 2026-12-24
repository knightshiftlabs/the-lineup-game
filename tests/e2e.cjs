// Browser test of the hub and The Lineup. Needs Playwright (npm i -D playwright). Starts its own static server.
const http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert/strict");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png" };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("no"); }
  res.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
});

const names = ["Alpha", "Bravo", "Charlie", "Delta", "Echo"];
const fixture = { date: "x", category: "Test", question: "Rank these five.", criteria: "By size", order: "desc", source: "ai",
  items: names.map((n, i) => ({ name: n, value: 500 - i * 100, display: `${500 - i * 100} units` })) };
const pad = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = ymd(new Date());
const dayBefore = n => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };

let passed = 0;
async function test(name, fn, browser, port, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["clipboard-read", "clipboard-write"], serviceWorkers: "block", ...opts.context });
  const page = await ctx.newPage();
  const errors = [], requests = [];
  page.on("pageerror", e => errors.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error" && !opts.allowConsole) errors.push("console: " + m.text()); });
  page.on("request", r => requests.push(r.url()));
  if (!opts.noRoute) {
    await page.route("**/lineup/puzzles/*.json", r => {
      if (r.request().url().endsWith("index.json")) return r.fulfill({ json: { dates: [dayBefore(2), dayBefore(1), today], info: { [dayBefore(1)]: { n: 175, c: "Space" }, [dayBefore(2)]: { n: 174, c: "Food" } } } });
      return r.fulfill({ json: fixture });
    });
  }
  try { await fn(page, `http://localhost:${port}`, { errors, requests }); passed++; console.log("ok   " + name); }
  catch (e) { console.log("FAIL " + name + "\n     " + e.message); process.exitCode = 1; }
  await ctx.close();
}
const order = page => page.$$eval(".row .name", els => els.map(e => e.textContent));
const visualOrder = async page => (await page.$$eval(".row", els => els.map(e => ({ n: e.querySelector(".name").textContent, y: e.getBoundingClientRect().top })))).sort((a, b) => a.y - b.y).map(x => x.n);

(async () => {
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;
  const browser = await chromium.launch();

  await test("hub shows The Lineup and leaves the site only for allowed hosts", async (page, base, { errors, requests }) => {
    await page.goto(base + "/");
    await page.waitForSelector("#g-lineup");
    assert.match(await page.textContent("#lineup-state"), /Today's challenge is ready/);
    for (const u of requests) assert.ok(u.startsWith(base) || u.includes("cloudflareinsights"), "unexpected request: " + u);
    assert.deepEqual(errors, []);
  }, browser, port);

  await test("lineup loads five rows, drags with the mouse, locks in and shows the result", async (page, base, { errors, requests }) => {
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    assert.equal((await order(page)).length, 5);
    assert.equal(await page.isEnabled("#lock"), true);
    const before = await visualOrder(page);
    const first = await (await page.$(".row")).boundingBox();
    const top = (await page.$$eval(".row", els => els.map(e => e.getBoundingClientRect().top))).sort((a, b) => a - b)[0];
    const row = (await page.$$(".row"))[before.length - 1];
    const bb = await row.boundingBox();
    await page.mouse.move(bb.x + 100, bb.y + bb.height / 2); await page.mouse.down();
    await page.mouse.move(bb.x + 100, top + 10, { steps: 12 }); await page.mouse.up();
    await page.waitForTimeout(450);
    const after = await visualOrder(page);
    assert.notDeepEqual(after, before); assert.equal(after[0], before[before.length - 1]);
    await page.click("#lock"); await page.waitForSelector("#result:not([hidden])", { timeout: 6000 });
    await page.waitForTimeout(1200);
    assert.equal((await page.$$(".row.exact, .row.close, .row.off")).length, 5);
    assert.match(await page.textContent("#score-text"), /in the right place/);
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem("tl_stats")));
    assert.equal(s.played, 1); assert.equal(s.streak, 1); assert.equal(s.v, 2); assert.equal(s.lastPlayed, today);
    for (const u of requests) assert.ok(u.startsWith(base) || u.includes("cloudflareinsights"), "unexpected request: " + u);
    assert.deepEqual(errors, []);
  }, browser, port);

  await test("keyboard: Space picks up, arrows move, Escape puts back; a screen reader is told", async (page, base) => {
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    const start = await visualOrder(page);
    await page.focus(".row"); // first in DOM, which is not necessarily the top one
    const name = await page.evaluate(() => document.activeElement.querySelector(".name").textContent);
    await page.keyboard.press(" ");
    await page.waitForTimeout(120);
    assert.match(await page.textContent("#announcer"), /picked up/);
    await page.keyboard.press("ArrowDown"); await page.waitForTimeout(350);
    const moved = await visualOrder(page);
    assert.notDeepEqual(moved, start);
    await page.keyboard.press("Escape"); await page.waitForTimeout(350);
    assert.deepEqual(await visualOrder(page), start);
    await page.keyboard.press(" "); await page.keyboard.press("ArrowDown"); await page.keyboard.press(" "); await page.waitForTimeout(350);
    assert.notDeepEqual(await visualOrder(page), start);
    await page.waitForTimeout(120);
    assert.match(await page.textContent("#announcer"), /dropped/);
    assert.ok(name);
  }, browser, port);

  await test("share text has the grid and the count and never the answers", async (page, base) => {
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    await page.click("#lock"); await page.waitForSelector("#result:not([hidden])"); await page.waitForTimeout(1200);
    await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); });
    await page.click("#share");
    const text = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(text, /^The Lineup #\d+\n[\u{1F7E9}\u{1F7E8}\u{1F7E5}]{5} \d\/5\n/u);
    assert.match(text, /thegameforge\.win\/lineup\/$/);
    for (const n of names) assert.ok(!text.includes(n));
  }, browser, port);

  await test("reload after playing shows the same result and does not count a second game", async (page, base) => {
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    await page.click("#lock"); await page.waitForSelector("#result:not([hidden])"); await page.waitForTimeout(1200);
    const first = await page.textContent("#score-text");
    await page.reload(); await page.waitForSelector(".row.exact, .row.close, .row.off");
    assert.equal(await page.textContent("#score-text"), first);
    assert.equal(await page.isHidden("#lock"), true);
    assert.equal((await page.evaluate(() => JSON.parse(localStorage.getItem("tl_stats")))).played, 1);
  }, browser, port);

  await test("if today's puzzle was replaced after playing, the player cannot play again", async (page, base) => {
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    await page.evaluate(d => localStorage.setItem("tl_stats", JSON.stringify({ played: 2, best: 3, streak: 2, lastPlayed: d, lastRight: 3, v: 2, lastCorrect: ["Old1", "Old2", "Old3", "Old4", "Old5"], lastPlayerOrder: ["Old2", "Old1", "Old3", "Old4", "Old5"], lastDayNum: 1 })), today);
    await page.reload(); await page.waitForSelector("#result:not([hidden])");
    assert.equal(await page.isHidden("#lock"), true);
    assert.match(await page.textContent("#score-text"), /Three in the right place/);
    assert.equal((await page.evaluate(() => JSON.parse(localStorage.getItem("tl_stats")))).played, 2);
  }, browser, port);

  await test("upgrade from the old version keeps the streak and games played, drops old points and sign-in leftovers", async (page, base) => {
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    await page.evaluate(d => { localStorage.setItem("tl_stats", JSON.stringify({ played: 9, best: 88, streak: 4, lastPlayed: d, lastScore: 60 })); localStorage.setItem("tl_guest", "1"); localStorage.setItem("tl_clerk_user", "{}"); }, dayBefore(1));
    await page.reload(); await page.waitForSelector(".row");
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem("tl_stats")));
    assert.equal(s.played, 9); assert.equal(s.streak, 4); assert.equal(s.v, 2); assert.equal(s.best, 0); assert.equal(s.lastScore, undefined);
    assert.equal(await page.evaluate(() => localStorage.getItem("tl_guest")), null);
    assert.equal(await page.evaluate(() => localStorage.getItem("tl_clerk_user")), null);
    assert.equal(await page.textContent("#st-streak"), "4");
  }, browser, port);

  await test("a missing puzzle falls back to a backup instead of leaving the player stuck", async (page, base) => {
    await page.route("**/lineup/puzzles/*.json", r => r.fulfill({ status: 404, body: "no" }));
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    assert.equal((await order(page)).length, 5);
    assert.match(await page.textContent("#category"), /backup/);
  }, browser, port, { noRoute: true, allowConsole: true });

  await test("if nothing loads, an error with a retry button is shown", async (page, base) => {
    await page.route("**/lineup/puzzles/*.json", r => r.fulfill({ status: 404, body: "no" }));
    await page.route("**/lineup/data/fallback.json", r => r.fulfill({ status: 500, body: "no" }));
    await page.goto(base + "/lineup/"); await page.waitForSelector("#error:not([hidden])");
    assert.equal(await page.isVisible("#retry"), true);
    assert.equal(await page.isHidden("#lock"), true);
  }, browser, port, { noRoute: true, allowConsole: true });

  await test("past lineups list only earlier days; playing one does not touch stats", async (page, base) => {
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    await page.click("#lock"); await page.waitForSelector("#practice-btn:not([hidden])"); await page.waitForTimeout(1200);
    const before = await page.evaluate(() => localStorage.getItem("tl_stats"));
    await page.click("#practice-btn"); await page.waitForSelector("#archive button");
    assert.equal((await page.$$("#archive button")).length, 2);
    await page.click("#archive button"); await page.waitForSelector("#play:not([hidden]) .row");
    await page.click("#lock"); await page.waitForSelector("#result:not([hidden])"); await page.waitForTimeout(1200);
    assert.equal(await page.isHidden("#share"), true);
    assert.equal(await page.evaluate(() => localStorage.getItem("tl_stats")), before);
  }, browser, port);

  await test("reduced motion reveals at once", async (page, base) => {
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    await page.click("#lock"); await page.waitForSelector("#result:not([hidden])", { timeout: 1500 });
    assert.equal((await page.$$(".row.exact, .row.close, .row.off")).length, 5);
  }, browser, port, { context: { reducedMotion: "reduce" } });

  await test("offline: after one visit the game still opens without a network", async (page, base) => {
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForTimeout(1500); // let the shell finish saving
    await page.context().setOffline(true);
    await page.reload(); await page.waitForSelector(".row", { timeout: 8000 });
    assert.equal((await order(page)).length, 5);
    await page.context().setOffline(false);
  }, browser, port, { noRoute: true, allowConsole: true, context: { serviceWorkers: "allow" } });

  await test("privacy, terms and status pages load without errors and with the footer", async (page, base) => {
    for (const p of ["/privacy.html", "/terms.html", "/status.html"]) {
      await page.goto(base + p); await page.waitForSelector("h1");
      assert.ok(await page.isVisible(".foot a[href='mailto:hello@thegameforge.win']"), p);
    }
    await page.waitForSelector("#checks li");
  }, browser, port, { allowConsole: true });

  await test("hub links to Cutting Chai and shows today's result", async (page, base, { errors }) => {
    await page.goto(base + "/");
    assert.match(await page.textContent("#chai-state"), /Today's chai is ready/);
    await page.evaluate(async () => { const m = await import("/cutting-chai/daily.js"); localStorage.setItem("chai_days", JSON.stringify({ [m.today()]: { m: [1, 1, 1, 1, 1], o: [1, 2, 3, 4, 5], v: [1, 1, 1, 1, 1], t: 1 } })); });
    await page.reload(); await page.waitForSelector("#chai-state.done");
    assert.match(await page.textContent("#chai-state"), /15 ml off/);
    await page.click("#g-chai"); await page.waitForFunction(() => (document.getElementById("daily") || {}).textContent === "See today’s result", null, { timeout: 5000 });
    assert.deepEqual(errors, []);
  }, browser, port);

  await test("Cutting Chai: all five rounds, result, copy, panels, nothing blocked by the security policy", async (page, base, { errors, requests }) => {
    await page.goto(base + "/cutting-chai/"); await page.waitForTimeout(500);
    await page.click("#helpb"); await page.waitForSelector("#help.on"); assert.ok(await page.isVisible("#help a[href='/privacy.html']")); await page.keyboard.press("Escape");
    await page.waitForTimeout(500); await page.click("#daily");
    for (let i = 0; i < 5; i++) {
      await page.waitForFunction(n => document.getElementById("tol").textContent.includes(`round ${n} `) && document.getElementById("home").classList.contains("on"), i + 1, { timeout: 9000 });
      await page.waitForTimeout(800); await page.mouse.move(195, 400); await page.mouse.down(); await page.waitForTimeout(1500); await page.mouse.up();
    }
    await page.waitForSelector("#over.on", { timeout: 9000 }); await page.waitForTimeout(700);
    assert.match(await page.textContent("#why"), /ml off$/); assert.equal((await page.$$("#minis svg")).length, 5);
    await page.click("#again"); await page.waitForSelector("#toast.on");
    const text = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(text, /^Cutting Chai #\d+\n/);
    await page.click("#ohome"); await page.waitForTimeout(500);
    for (const b of ["#bpast", "#bshelf"]) { await page.click(b); await page.waitForSelector(".panel.on"); await page.keyboard.press("Escape"); await page.waitForTimeout(450); }
    for (const u of requests) assert.ok(u.startsWith(base) || u.includes("cloudflareinsights"), "unexpected request: " + u);
    assert.deepEqual(errors, []);
  }, browser, port);

  await test("Cutting Chai opens offline after one visit", async (page, base) => {
    await page.goto(base + "/cutting-chai/"); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(1500);
    await page.context().setOffline(true); await page.reload();
    await page.waitForFunction(() => /Chai #/.test(document.getElementById("tbest").textContent), null, { timeout: 8000 });
    await page.context().setOffline(false);
  }, browser, port, { noRoute: true, allowConsole: true, context: { serviceWorkers: "allow" } });

  await browser.close(); server.close();
  console.log(`\n${passed} passed`);
})();
