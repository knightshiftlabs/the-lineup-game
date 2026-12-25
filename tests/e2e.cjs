// Browser test of the hub and The Lineup. Needs Playwright (npm i -D playwright). Starts its own static server.
const http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert/strict");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg", ".txt": "text/plain", ".png": "image/png" };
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
// where everyone stands, top to bottom
const standing = async page => (await page.$$eval(".row:not(.waiting)", els => els.map(e => ({ n: e.querySelector(".name").textContent, y: e.getBoundingClientRect().top })))).sort((a, b) => a.y - b.y).map(x => x.n);
const arrive = page => page.waitForSelector(".row.waiting");
const put = async (page, spot) => { await arrive(page); await page.waitForTimeout(120); await page.locator(".slot").nth(spot).click({ force: true }); };
const fill = async (page, spots = [0, 1, 2, 3, 4]) => { for (const s of spots) await put(page, s); await page.waitForSelector("#ask:not([hidden])"); };
const finish = async (page, spots) => { await fill(page, spots); await page.waitForTimeout(300); await page.click("#lock"); await page.waitForSelector("#verdict:not([hidden])", { timeout: 9000 }); };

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

  await test("lineup: friends arrive one by one, by tap, drag and number key, then the reveal", async (page, base, { errors, requests }) => {
    await page.goto(base + "/lineup/"); await arrive(page);
    assert.equal((await page.$$(".row")).length, 1); // nobody else is shown early
    await put(page, 2); assert.equal(await page.locator(".slot").nth(2).isDisabled(), true);
    await arrive(page); await page.waitForTimeout(900);
    const card = await page.locator(".row.waiting").boundingBox(), slot = await page.locator(".slot").nth(0).boundingBox(), name = await page.textContent(".row.waiting .name");
    await page.mouse.move(card.x + 150, card.y + 30); await page.mouse.down(); await page.mouse.move(slot.x + 150, slot.y + 30, { steps: 10 }); await page.mouse.up();
    await page.waitForTimeout(700); assert.equal((await standing(page))[0], name);
    await arrive(page); await page.keyboard.press("5"); await put(page, 1); await put(page, 3);
    await page.waitForSelector("#ask:not([hidden])"); await page.waitForTimeout(700);
    const before = await standing(page); assert.equal(before.length, 5);
    await page.click("#lock"); await page.waitForSelector("#verdict:not([hidden])", { timeout: 9000 }); await page.waitForTimeout(700);
    assert.deepEqual(await standing(page), names); // everyone ends up in the true order
    assert.equal((await page.$$(".row.exact, .row.close, .row.off")).length, 5);
    assert.match(await page.textContent("#score-text"), /in the right place/);
    const s = await page.evaluate(() => JSON.parse(localStorage.getItem("tl_stats")));
    assert.equal(s.played, 1); assert.equal(s.streak, 1); assert.equal(s.v, 2); assert.equal(s.lastPlayed, today); assert.deepEqual(s.lastPlayerOrder, before);
    for (const u of requests) assert.ok(u.startsWith(base) || u.includes("cloudflareinsights"), "unexpected request: " + u);
    assert.deepEqual(errors, []);
  }, browser, port);

  await test("the page never gets wider than the screen while friends walk in, and the bar still sticks", async (page, base) => {
    await page.addInitScript(() => { window.widest = 0; const f = () => { const d = document.documentElement; if (d) window.widest = Math.max(window.widest, d.scrollWidth - d.clientWidth, innerWidth - 360); requestAnimationFrame(f); }; f(); });
    await page.goto(base + "/lineup/"); for (const s of [0, 1, 2]) await put(page, s);
    await page.waitForTimeout(700); assert.equal(await page.evaluate(() => window.widest), 0);
    const top = () => page.evaluate(() => document.querySelector("header").getBoundingClientRect().top), a = await top();
    await page.evaluate(() => scrollTo(0, 200)); await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => scrollY) > 50); assert.ok(await top() >= 0 && await top() <= a);
  }, browser, port, { context: { viewport: { width: 360, height: 560 }, isMobile: true, hasTouch: true } });

  await test("one swap, and only one", async (page, base) => {
    await page.goto(base + "/lineup/"); await fill(page); await page.waitForTimeout(500);
    const a = await standing(page), tap = async n => { await page.locator(".row", { hasText: n }).click({ force: true }); await page.waitForTimeout(80); };
    await tap(a[0]); await tap(a[3]); await page.waitForTimeout(700);
    const b = await standing(page); assert.deepEqual(b, [a[3], a[1], a[2], a[0], a[4]]);
    await tap(b[0]); await tap(b[1]); await page.waitForTimeout(500); assert.deepEqual(await standing(page), b);
  }, browser, port);

  await test("a reload carries on: same people, same spots, no second look and no second swap", async (page, base) => {
    await page.goto(base + "/lineup/"); await put(page, 4); await put(page, 1); await arrive(page); await page.waitForTimeout(600);
    const a = await standing(page), next = await page.textContent(".row.waiting .name");
    await page.reload(); await arrive(page); await page.waitForTimeout(400);
    assert.deepEqual(await standing(page), a); assert.equal(await page.textContent(".row.waiting .name"), next);
    await put(page, 0); await put(page, 2); await put(page, 3); await page.waitForSelector("#ask:not([hidden])"); await page.waitForTimeout(500);
    const rows = page.locator(".row"); await rows.nth(0).click({ force: true }); await rows.nth(1).click({ force: true }); await page.waitForTimeout(500);
    assert.match(await page.textContent("#ask-title"), /That was your swap/);
    await page.reload(); await page.waitForSelector("#ask:not([hidden])"); assert.match(await page.textContent("#ask-title"), /That was your swap/);
  }, browser, port);

  await test("keyboard and screen reader: told who is waiting, spots by Tab, swap by Enter", async (page, base) => {
    await page.goto(base + "/lineup/"); await arrive(page); await page.waitForTimeout(120);
    assert.match(await page.textContent("#announcer"), /Choose a spot/);
    await page.locator(".slot").nth(3).focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(80);
    assert.match(await page.textContent("#announcer"), /is in spot 4/);
    for (const s of [0, 1, 2, 4]) await put(page, s);
    await page.waitForSelector("#ask:not([hidden])"); await page.waitForTimeout(400);
    const rows = page.locator(".row"); await rows.nth(0).focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(80);
    assert.match(await page.textContent("#announcer"), /picked/);
    await rows.nth(2).focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(80);
    assert.match(await page.textContent("#announcer"), /Swapped/);
  }, browser, port);

  await test("share text has the grid and the count and never the answers", async (page, base) => {
    await page.goto(base + "/lineup/"); await finish(page);
    await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); });
    await page.click("#share");
    const text = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(text, /^The Lineup #\d+\n[\u{1F7E9}\u{1F7E8}\u{1F7E5}]{5} \d\/5\n/u);
    assert.match(text, /thegameforge\.win\/lineup\/$/);
    for (const n of names) assert.ok(!text.includes(n));
  }, browser, port);

  await test("reload after playing shows the same result and does not count a second game", async (page, base) => {
    await page.goto(base + "/lineup/"); await finish(page);
    const first = await page.textContent("#score-text");
    await page.reload(); await page.waitForSelector(".row.exact, .row.close, .row.off");
    assert.equal(await page.textContent("#score-text"), first);
    assert.equal(await page.isVisible("#lock"), false);
    assert.equal((await page.evaluate(() => JSON.parse(localStorage.getItem("tl_stats")))).played, 1);
  }, browser, port);

  await test("if today's puzzle was replaced after playing, the player cannot play again", async (page, base) => {
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    await page.evaluate(d => localStorage.setItem("tl_stats", JSON.stringify({ played: 2, best: 3, streak: 2, lastPlayed: d, lastRight: 3, v: 2, lastCorrect: ["Old1", "Old2", "Old3", "Old4", "Old5"], lastPlayerOrder: ["Old2", "Old1", "Old3", "Old4", "Old5"], lastDayNum: 1 })), today);
    await page.reload(); await page.waitForSelector("#result:not([hidden])");
    assert.equal(await page.isVisible("#lock"), false);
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
    await finish(page); assert.equal(await page.textContent("#st-streak"), "5"); assert.equal(await page.textContent("#st-played"), "10");
  }, browser, port);

  await test("a missing puzzle falls back to a backup instead of leaving the player stuck", async (page, base) => {
    await page.route("**/lineup/puzzles/*.json", r => r.fulfill({ status: 404, body: "no" }));
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    assert.match(await page.textContent("#category"), /backup/); await fill(page);
  }, browser, port, { noRoute: true, allowConsole: true });

  await test("if nothing loads, an error with a retry button is shown", async (page, base) => {
    await page.route("**/lineup/puzzles/*.json", r => r.fulfill({ status: 404, body: "no" }));
    await page.route("**/lineup/data/fallback.json", r => r.fulfill({ status: 500, body: "no" }));
    await page.goto(base + "/lineup/"); await page.waitForSelector("#error:not([hidden])");
    assert.equal(await page.isVisible("#retry"), true);
    assert.equal(await page.isVisible("#lock"), false);
  }, browser, port, { noRoute: true, allowConsole: true });

  await test("past lineups list only earlier days; playing one does not touch stats", async (page, base) => {
    await page.goto(base + "/lineup/"); await finish(page);
    const before = await page.evaluate(() => localStorage.getItem("tl_stats"));
    await page.click("#practice-btn"); await page.waitForSelector("#archive button");
    assert.equal((await page.$$("#archive button")).length, 2);
    await page.click("#archive button"); await page.waitForSelector("#play:not([hidden]) .row.waiting"); await page.waitForTimeout(600); await finish(page, [4, 3, 2, 1, 0]);
    assert.equal(await page.isHidden("#share"), true);
    assert.equal(await page.evaluate(() => localStorage.getItem("tl_stats")), before);
  }, browser, port);

  await test("reduced motion reveals at once", async (page, base) => {
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    await fill(page); await page.click("#lock"); await page.waitForSelector("#result:not([hidden])", { timeout: 1500 });
    assert.equal((await page.$$(".row.exact, .row.close, .row.off")).length, 5);
  }, browser, port, { context: { reducedMotion: "reduce" } });

  await test("offline: after one visit the game still opens without a network", async (page, base) => {
    await page.goto(base + "/lineup/"); await page.waitForSelector(".row");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForTimeout(1500); // let the shell finish saving
    await page.context().setOffline(true);
    await page.reload(); await page.waitForSelector(".row", { timeout: 8000 });
    await fill(page);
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

  // ── Slightly Bigger ── (?test gives these tests a handle on the clock)
  const say = async (page, word) => { await page.fill("#w", word); await page.keyboard.press("Enter"); await page.waitForTimeout(60); return page.textContent("#say"); };
  const still = { reducedMotion: "reduce" };
  const over = page => page.waitForSelector("#over.on", { timeout: 20000 });

  await test("Slightly Bigger: a whole daily run, saved half way, shared, and back on the hub", async (page, base, { errors, requests }) => {
    await page.goto(base + "/slightly-bigger/?test"); assert.equal(await page.textContent("#b-daily"), "Play today’s game");
    await page.waitForFunction(() => { const c = __sb.world.things && __sb.world.things[0].card; return !c || c.material.uniforms.o.value === 1; }, null, { timeout: 9000 }); // nothing at rest is see-through
    await page.click("#b-daily");
    assert.equal(await page.evaluate(() => document.activeElement.id), "w", "the keyboard must open");
    await page.waitForFunction(() => ["r-lo", "r-hi"].every(i => document.getElementById(i).naturalWidth > 0), null, { timeout: 5000 });
    assert.match(await say(page, "blorbo"), /don’t know “blorbo”/); await say(page, "<img src=x>"); assert.equal(await page.$$eval("#say *", e => e.length), 0);
    await say(page, "coin"); assert.match(await say(page, "coins"), /already used/); assert.match(await say(page, "ant"), /smaller/); assert.match(await say(page, "london"), /Press again/);
    await say(page, "mug"); await say(page, "Dog"); assert.equal(await page.textContent("#count"), "3");
    await page.goto(base + "/"); await page.waitForFunction(() => /paused at 3 things/.test(document.getElementById("bigger-state").textContent));
    await page.goto(base + "/slightly-bigger/?test"); await page.waitForFunction(() => document.getElementById("b-daily").textContent === "Carry on"); await page.click("#b-daily"); assert.equal(await page.textContent("#count"), "3");
    await say(page, "house"); await page.evaluate(() => { __sb.run.left = .1; }); await over(page);
    assert.equal(await page.textContent("#o-n"), "4"); assert.equal(await page.$$eval("#o-chain li", e => e.length), 6);
    await page.click("#o-share"); await page.waitForSelector("#toast.on"); assert.match(await page.evaluate(() => navigator.clipboard.readText()), /^Slightly Bigger #\d+\n4 things between /);
    await page.click("#o-home"); await page.waitForTimeout(200); assert.equal(await page.textContent("#b-daily"), "See today’s result");
    await page.goto(base + "/"); await page.waitForSelector("#bigger-state.done"); assert.match(await page.textContent("#bigger-state"), /4 things/);
    for (const u of requests) assert.ok(u.startsWith(base) || u.startsWith("data:") || u.startsWith("blob:") || u.includes("cloudflareinsights"), "unexpected request: " + u);
    assert.deepEqual(errors, []);
  }, browser, port, { context: still });

  await test("Slightly Bigger: panels, practice without a clock, and the back button", async (page, base, { errors }) => {
    await page.goto(base + "/slightly-bigger/?test");
    for (const b of ["#b-stats", "#b-coll", "#b-past", "#b-set"]) { await page.click(b); await page.waitForSelector("#panel.on"); await page.keyboard.press("Escape"); await page.waitForSelector("#panel:not(.on)", { state: "attached" }); }
    await page.click("#b-prac"); await page.click("text=No clock"); await page.locator("#p-b .stick button").click(); assert.equal(await page.textContent("#clock"), "Finish");
    await say(page, "mug"); await page.waitForTimeout(400); assert.equal(await page.evaluate(() => __sb.run.left), 60);
    await page.goBack(); await page.waitForTimeout(200); assert.equal(await page.evaluate(() => __sb.mode), "home");
    assert.deepEqual(errors, []);
  }, browser, port, { context: still });

  await test("Slightly Bigger: survives broken saves and blocked storage", async (page, base, { errors }) => {
    await page.addInitScript(() => { try { localStorage.setItem("sb_days", '{"1":5,"2":{"c":"x"}}'); localStorage.setItem("sb_found", "{}"); localStorage.setItem("sb_run", '{"lo":"coin","chain":7}'); localStorage.setItem("sb_set", "[]"); } catch {} Object.defineProperty(window, "sessionStorage", { get() { throw new Error("no"); } }); });
    await page.goto(base + "/slightly-bigger/?test"); await page.click("#b-stats"); await page.keyboard.press("Escape"); await page.click("#b-daily"); await say(page, "coin"); assert.equal(await page.textContent("#count"), "1");
    const p2 = await page.context().newPage(); p2.on("pageerror", e => errors.push(e.message)); await p2.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("no"); } }));
    await p2.goto(base + "/slightly-bigger/?test"); await p2.click("#b-daily"); await say(p2, "coin"); assert.equal(await p2.textContent("#count"), "1");
    assert.deepEqual(errors, []);
  }, browser, port, { context: still });

  await test("Slightly Bigger opens offline after one visit", async (page, base) => {
    await page.goto(base + "/slightly-bigger/?test"); await page.evaluate(() => navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready)); await page.waitForTimeout(2500);
    await page.context().setOffline(true); await page.reload(); await page.click("#b-daily"); await say(page, "coin"); assert.equal(await page.textContent("#count"), "1");
    await page.context().setOffline(false);
  }, browser, port, { noRoute: true, allowConsole: true, context: { serviceWorkers: "allow", ...still } });

  await browser.close(); server.close();
  console.log(`\n${passed} passed`);
})();
