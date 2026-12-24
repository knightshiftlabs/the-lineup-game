// The queue: friends arrive one at a time with a name on a card, the player gives each a spot, then the reveal.
// Every card is a small spring, so it can be caught, thrown and nudged at any moment.
import { haptic, reducedMotion } from "/assets/forge.js?v=3";
import { CAST, MOOD, paintFriend } from "/assets/friends.js?v=3";
import * as sound from "./sound.js?v=3";

const N = 5;
// sizes in px; short screens (a phone with its browser bars showing) get a tighter set so all five spots stay in view
let ROW, GAP, STEP, STAGE, WAIT_Y, TOP;
function size(short) { [ROW, GAP, STAGE] = short ? [56, 6, 118] : [68, 8, 142]; STEP = ROW + GAP; WAIT_Y = STAGE - ROW - 6; TOP = STAGE + 24; }
const FACE_W = 62, FACE_H = 78;
const SAY = {
  arrive: ["Kahan jaaun?", "Mera number?", "Upar ya neeche?", "Jaldi batao!", "Main yahan hoon!"],
  placed: ["Theek hai.", "Pakka?", "Hmm.", "Chalo.", "Dekhte hain."],
  shoved: ["Arre!", "Thoda jagah!", "Dhakka mat do!"],
  right: ["Bola tha na!", "Ekdum sahi!", "Shabash!", "Mast!"],
  wrong: ["Galat line!", "Arre yaar!", "Main yahan ka hoon!", "Hato, hato!"],
};
const pick = a => a[Math.random() * a.length | 0];
const slotY = i => TOP + i * STEP;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Line {
  constructor(el, { announce = () => {}, onPlace = () => {}, onSwap = () => {} } = {}) {
    Object.assign(this, { el, announce, onPlace, onSwap });
    this.cards = []; this.queue = []; this.waiting = null; this.drag = null; this.picked = null; this.scale = null;
    this.locked = true; this.swaps = 0; this.now = 0; this.last = 0; this.tock = 0; this.run = 0;
    this.slots = [...el.querySelectorAll(".slot")];
    this.slots.forEach((s, i) => s.addEventListener("click", () => this.place(i)));
    this.#fit();
    addEventListener("resize", () => this.#fit());
    el.addEventListener("pointerdown", e => this.#down(e));
    addEventListener("keydown", e => {
      if (e.metaKey || e.ctrlKey || e.altKey || !this.waiting || el.offsetParent === null) return;
      const n = Number(e.key); if (n >= 1 && n <= N) this.place(n - 1);
    });
    requestAnimationFrame(t => { this.last = t; this.#frame(t); });
  }

  // items: the five in the order they arrive. spots: names already placed (null where empty), to carry on after a reload.
  load(items, { spots = [], swaps = 1, scale, cast = 0 } = {}) {
    this.run++;
    this.cards.forEach(c => c.el.remove());
    this.cards = []; this.waiting = null; this.drag = null; this.picked = null; this.locked = false; this.fast = false;
    this.swaps = swaps; this.scale = scale;
    this.el.classList.remove("done", "perfect", "full");
    this.items = items;
    this.queue = items.map((item, i) => ({ item, who: CAST[(cast + i * 3) % CAST.length] }));
    spots.forEach((name, i) => {
      const at = this.queue.findIndex(q => q.item.name === name); if (at < 0) return;
      const c = this.#card(this.queue.splice(at, 1)[0]); c.slot = i; c.y = c.ty = slotY(i);
    });
    this.#slots();
    this.#next(0);
  }

  // Only a real change of shape (rotating, resizing a window) changes the sizes, not a browser bar sliding away.
  #fit() {
    const w = innerWidth, short = innerHeight < 760; if (this.w === w) return;
    this.w = w; size(short);
    this.el.classList.toggle("short", short);
    this.el.style.height = slotY(N) - GAP + "px";
    this.slots.forEach((s, i) => { s.style.top = slotY(i) + "px"; });
    for (const c of this.cards) { c.ty = c === this.waiting ? WAIT_Y : slotY(c.slot); if (!this.drag || this.drag.c !== c) c.y = c.ty; }
  }

  order() { return Array.from({ length: N }, (_, i) => (this.cards.find(c => c.slot === i) || {}).item || null); }

  #card({ item, who }) {
    const el = document.createElement("button");
    el.type = "button"; el.className = "row";
    el.innerHTML = '<span class="size" aria-hidden="true"><i></i></span><canvas class="face" aria-hidden="true"></canvas><span class="body"><span class="name"></span><span class="note"></span></span><span class="value"></span><span class="say" aria-hidden="true"></span>';
    el.querySelector(".name").textContent = item.name;
    const cv = el.querySelector("canvas"), d = Math.min(window.devicePixelRatio || 1, 2.5) * 1.6;
    cv.width = FACE_W * d; cv.height = FACE_H * d;
    const ctx = cv.getContext("2d"); ctx.scale(d, d);
    const c = { el, item, ctx, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, slot: -1, sayT: 0, z: .92,
      f: { c: who, i: this.cards.length, x: FACE_W / 2, u: 6.3, bob: Math.random() * 6, m: [...MOOD.idle], mood: "idle", lx: 0, ly: 0, lean: 0, blink: 1 + Math.random() * 3 } };
    this.cards.push(c); this.el.append(el);
    return c;
  }

  #next(wait = 240) {
    if (!this.queue.length) { this.el.classList.add("full"); this.#label(); return; }
    const run = this.run;
    setTimeout(() => {
      if (run !== this.run) return;
      const c = this.waiting = this.#card(this.queue.shift());
      c.el.classList.add("waiting"); c.ty = c.y = WAIT_Y; c.f.mood = "wait";
      c.x = reducedMotion() ? 0 : this.el.clientWidth + 60; c.hop = true;
      this.#label(); sound.arrive();
      this.say(c, "arrive", 420, 2600);
      this.announce(`${c.item.name}. Choose a spot, 1 is the top. ${this.queue.length ? this.queue.length + " more to come." : "Last one."}`);
    }, reducedMotion() ? 0 : wait);
  }

  #slots() { this.slots.forEach((s, i) => { const c = this.cards.find(k => k.slot === i); s.disabled = !!c || this.locked; s.setAttribute("aria-label", c ? `Spot ${i + 1}, ${c.item.name}` : `Spot ${i + 1}, empty`); }); }
  #label() {
    this.#slots();
    for (const c of this.cards) {
      const free = c === this.waiting || (this.el.classList.contains("full") && this.swaps > 0 && !this.locked);
      c.el.tabIndex = free && c !== this.waiting ? 0 : -1;
      c.el.setAttribute("aria-disabled", String(!free));
      if (c.slot >= 0 && !this.locked) c.el.setAttribute("aria-label", `${c.item.name}, spot ${c.slot + 1}${free ? ". Press to pick for the swap" : ""}`);
      else if (c === this.waiting) c.el.setAttribute("aria-label", `${c.item.name}, waiting`);
    }
  }

  say(c, kind, delay = 0, hold = 1500) {
    const run = this.run, b = c.el.querySelector(".say");
    setTimeout(() => { if (run !== this.run) return; b.textContent = pick(SAY[kind]); b.classList.add("on"); clearTimeout(c.sayT); c.sayT = setTimeout(() => b.classList.remove("on"), hold); }, delay);
  }

  #shove(slot, power = 230) {
    for (const c of this.cards) if (c.slot === slot - 1 || c.slot === slot + 1) c.vy += (c.slot < slot ? -1 : 1) * power;
  }

  place(i) {
    const c = this.waiting;
    if (!c || this.locked || this.cards.some(k => k.slot === i)) return false;
    this.waiting = null; c.slot = i; c.tx = 0; c.ty = slotY(i); c.hop = false; c.z = .8;
    c.el.classList.remove("waiting"); c.el.querySelector(".say").classList.remove("on");
    c.f.mood = "idle"; this.el.classList.add("used");
    haptic(12); sound.place(i);
    this.#shove(i);
    const near = this.cards.filter(k => k !== c && Math.abs(k.slot - i) === 1 && k.slot >= 0);
    if (near.length && Math.random() < .5) this.say(pick(near), "shoved", 90, 1100); else this.say(c, "placed", 260, 1100);
    this.#hot(-1); this.#label();
    this.announce(`${c.item.name} is in spot ${i + 1}.`);
    this.onPlace(this.order().map(x => x && x.name), this.queue.length === 0);
    this.#next();
    return true;
  }

  #swap(a, b) {
    if (this.swaps < 1 || a === b) return;
    this.swaps--; [a.slot, b.slot] = [b.slot, a.slot];
    for (const c of [a, b]) { c.tx = 0; c.ty = slotY(c.slot); c.z = .84; }
    a.el.classList.add("over"); setTimeout(() => a.el.classList.remove("over"), 500);
    haptic(14); sound.place(a.slot); this.say(b, "shoved", 60, 1200);
    this.#pick(null); this.#label();
    this.announce(`Swapped. ${a.item.name} is now in spot ${a.slot + 1}, ${b.item.name} in spot ${b.slot + 1}.`);
    this.onSwap(this.order().map(x => x.name));
  }
  #pick(c) {
    if (this.picked) this.picked.el.classList.remove("picked");
    this.picked = c;
    if (c) { c.el.classList.add("picked"); haptic(8); sound.tick(); this.announce(`${c.item.name} picked. Choose who to swap it with.`); }
  }
  #hot(i) { this.slots.forEach((s, k) => s.classList.toggle("hot", k === i)); this.cards.forEach(c => c.el.classList.toggle("hot", c.slot >= 0 && c.slot === i && c !== (this.drag && this.drag.c))); }

  // ── hands ──
  #down(e) {
    if (this.fast === false && this.locked && this.revealing) { this.fast = true; return; } // a tap hurries the reveal along
    const el = e.target.closest(".row"), c = el && this.cards.find(k => k.el === el);
    if (!c || this.locked || this.drag || (e.pointerType === "mouse" && e.button !== 0)) return;
    const full = this.el.classList.contains("full");
    if (c !== this.waiting && !(full && this.swaps > 0)) return;
    this.drag = { c, id: e.pointerId, ox: e.clientX - c.x, oy: e.clientY - c.y, sx: e.clientX, sy: e.clientY, far: false, trail: [{ t: e.timeStamp, x: c.x, y: c.y }] };
    el.setPointerCapture(e.pointerId);
    const move = ev => {
      const d = this.drag; if (!d || ev.pointerId !== d.id) return;
      if (!d.far && Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 6) return;
      if (!d.far) { d.far = true; el.classList.add("lift"); c.hop = false; haptic(8); el.querySelector(".say").classList.remove("on"); }
      const W = this.el.clientWidth, soft = v => (v * 90 * .55) / (90 + .55 * Math.abs(v));
      c.x = soft(ev.clientX - d.ox); const y = ev.clientY - d.oy, end = slotY(N - 1);
      c.y = y > end ? end + soft(y - end) : y < WAIT_Y ? WAIT_Y + soft(y - WAIT_Y) : y; c.vx = c.vy = 0;
      d.trail.push({ t: ev.timeStamp, x: c.x, y: c.y }); if (d.trail.length > 6) d.trail.shift();
      const at = this.#under(c); if (at !== d.at) { d.at = at; if (at >= 0) { sound.tick(); haptic(5); } } this.#hot(at);
      void W;
    };
    const up = ev => {
      if (ev.pointerId !== this.drag?.id) return;
      el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
      const d = this.drag; this.drag = null; el.classList.remove("lift"); this.#hot(-1);
      if (!d.far) return;
      d.ended = true; this.justDragged = true; setTimeout(() => { this.justDragged = false; }, 0);
      const a = d.trail[0], b = d.trail[d.trail.length - 1], dt = (b.t - a.t) / 1000;
      if (dt > 0 && ev.timeStamp - b.t < 80) { c.vx = clamp((b.x - a.x) / dt, -1800, 1800); c.vy = clamp((b.y - a.y) / dt, -2600, 2600); }
      const at = ev.type === "pointercancel" ? -1 : this.#under(c);
      if (at < 0) return; // springs back to where it was
      if (c === this.waiting) this.place(at); else { const o = this.cards.find(k => k.slot === at); if (o) this.#swap(c, o); }
    };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  }
  // the spot a dragged card would land in, or -1
  #under(c) {
    const i = Math.round((c.y - TOP) / STEP); if (i < 0 || i >= N || Math.abs(c.y - slotY(i)) > STEP * .62) { return -1; }
    const o = this.cards.find(k => k.slot === i);
    return c === this.waiting ? (o ? -1 : i) : o && o !== c ? i : -1;
  }
  tap(el) {
    if (this.justDragged || this.locked) return;
    const c = this.cards.find(k => k.el === el); if (!c) return;
    if (c === this.waiting) { c.vy = -330; this.say(c, "arrive", 0, 1600); sound.tick(); return; }
    if (!this.el.classList.contains("full")) { c.vy = -160; return; }
    if (this.swaps < 1) return;
    if (this.picked === c) this.#pick(null); else if (this.picked) this.#swap(this.picked, c); else this.#pick(c);
  }

  // ── the reveal: from the bottom spot up, each true owner takes their place and shows their size ──
  async reveal(correct, marks, { animate = true } = {}) {
    this.locked = true; this.#pick(null); this.#slots();
    const run = this.run, mark = new Map(marks.map(m => [m.name, m])), by = new Map(this.cards.map(c => [c.item.name, c]));
    const quick = !animate || reducedMotion(); this.fast = false; this.revealing = !quick;
    const wait = ms => new Promise(r => { const t0 = performance.now(), go = () => (this.fast || run !== this.run || performance.now() - t0 >= ms ? r() : setTimeout(go, 30)); go(); });
    this.el.classList.add("done");
    if (!quick) { this.cards.forEach(c => { c.f.mood = "tense"; }); await wait(520); }
    for (let i = N - 1; i >= 0; i--) {
      if (run !== this.run) return;
      const item = correct[i], c = by.get(item.name), m = mark.get(item.name), from = c.slot;
      if (from !== i) {
        const o = this.cards.find(k => k.slot === i); c.slot = i; if (o) { o.slot = from; o.ty = slotY(from); o.z = .8; }
        c.ty = slotY(i); c.z = .8; c.el.classList.add("over");
        if (!quick) { sound.tick(); await wait(250); }
      }
      if (quick) { c.y = c.ty; c.vy = 0; }
      const s = c.el, show = m.status !== "neutral";
      if (show) { s.classList.add(m.status); s.querySelector(".note").textContent = m.status === "exact" ? "Right spot" : `You said ${m.slot + 1}`; }
      s.querySelector(".value").textContent = item.display || "";
      if (this.scale && this.scale.kind !== "none") { s.classList.add(this.scale.kind); s.style.setProperty("--at", clamp(this.scale.at(item.value), 0, 1).toFixed(4)); if (!quick) s.offsetWidth; s.classList.add("sized"); }
      s.setAttribute("aria-label", `${i + 1}. ${item.name}, ${item.display || ""}. ${!show ? "" : m.status === "exact" ? "You had it right." : `You put it in spot ${m.slot + 1}.`}`);
      s.tabIndex = -1;
      const ok = m.status === "exact" || !show; c.f.mood = ok ? "happy" : m.status === "close" ? "sad" : "cross";
      if (!quick) {
        if (ok) { sound.right(i); c.vy = -300; haptic(14); } else { sound.wrong(); this.#shove(i, 150); haptic(7); }
        if (ok || m.status === "off") this.say(c, ok ? "right" : "wrong", 60, 820);
        await wait(i === 1 ? 980 : 760); // hold a little longer before the top spot
      }
      s.classList.remove("over");
    }
    this.revealing = false;
    if (run !== this.run) return;
    correct.forEach(it => this.el.append(by.get(it.name).el)); // read out in the right order from now on
    if (marks.every(m => m.status === "exact")) { this.el.classList.add("perfect"); if (!quick) this.cards.forEach((c, i) => setTimeout(() => { c.vy = -420; }, i * 70)); }
    setTimeout(() => { if (run === this.run) this.cards.forEach(c => { if (c.f.mood === "happy") c.f.mood = "smug"; }); }, 2600);
  }

  // ── one loop for everything that moves ──
  #frame(t) {
    requestAnimationFrame(n => this.#frame(n));
    const dt = Math.min(.034, Math.max(0, (t - this.last) / 1000)); this.last = t; this.now += dt; this.tock++;
    if (!this.cards.length || this.el.offsetParent === null) return;
    const calm = reducedMotion(), W = 2 * Math.PI / .4, seen = this.drag ? this.drag.c : this.waiting;
    let busy = !!this.drag;
    for (const c of this.cards) {
      const held = this.drag && this.drag.c === c && this.drag.far;
      if (!held) {
        if (calm) { c.x = c.tx; c.y = c.ty; c.vx = c.vy = 0; }
        else for (let r = dt; r > 0; r -= .004) { const h = Math.min(.004, r); c.vx += (W * W * (c.tx - c.x) * .55 - 2 * .95 * W * .74 * c.vx) * h; c.x += c.vx * h; c.vy += (W * W * (c.ty - c.y) - 2 * c.z * W * c.vy) * h; c.y += c.vy * h; }
        if (Math.abs(c.tx - c.x) < .2 && Math.abs(c.ty - c.y) < .2 && Math.hypot(c.vx, c.vy) < 6) { c.x = c.tx; c.y = c.ty; c.vx = c.vy = 0; c.hop = false; } else busy = true;
      } else busy = true;
      const hop = c.hop && !calm ? Math.abs(Math.sin(c.x / 26)) * 9 * clamp(Math.abs(c.vx) / 200, 0, 1) : 0;
      const trail = held ? this.drag.trail : null, v = trail && trail.length > 1 ? (trail[trail.length - 1].x - trail[0].x) : 0;
      c.r = (c.r || 0) + ((calm ? 0 : clamp(v * .12 + (c.hop ? Math.sin(c.x / 26) * 2 : 0), -4, 4)) - (c.r || 0)) * .2;
      c.el.style.transform = `translate3d(${c.x.toFixed(2)}px,${(c.y - hop).toFixed(2)}px,0) rotate(${c.r.toFixed(2)}deg)`;
    }
    if (!busy && this.tock % 3) return; // resting faces need only 20 frames a second
    const step = busy ? dt : dt * 3, K = 1 - Math.exp(-step * 10);
    for (const c of this.cards) {
      const f = c.f, m = MOOD[f.mood];
      for (let k = 0; k < 4; k++) f.m[k] += (m[k] - f.m[k]) * K;
      f.bob += step; f.blink -= step; if (f.blink < -.13) f.blink = 1.6 + Math.random() * 3;
      let lx = 0, ly = 0;
      if (seen && seen !== c) { lx = clamp((seen.x - c.x + 40) / 90, -1, 1); ly = clamp((seen.y - c.y) / 90, -1, 1); }
      else if (seen === c) { lx = .5; ly = this.drag ? .5 : 1; }
      else if (this.revealing) { const o = this.cards.find(k => k.el.classList.contains("over")); if (o && o !== c) ly = clamp((o.y - c.y) / 90, -1, 1); }
      f.lx += (lx - f.lx) * K; f.ly += (ly - f.ly) * K;
      f.lean += (clamp(c.vx / 1400, -.5, .5) - f.lean) * K;
      c.ctx.clearRect(0, 0, FACE_W, FACE_H);
      paintFriend(c.ctx, f, { cy: 31 + 11.2 * f.u, now: this.now, W: FACE_W });
    }
  }
}
