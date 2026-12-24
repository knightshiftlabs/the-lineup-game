// The sortable board: five rows the player drags (or moves with the keyboard) into order, then a reveal that slides
// every row to its true place. Rows are positioned absolutely, so moving one is just changing a number.
import { haptic, reducedMotion } from "/assets/forge.js?v=3";
import * as sound from "./sound.js?v=3";

export const ROW_H = 68;
export const GAP = 8;
const STEP = ROW_H + GAP;
const N = 5;

// past either end the row follows less and less, like stretching something
const soft = d => (d * 120 * .55) / (120 + .55 * d);
const speed = trail => { const a = trail[0], b = trail[trail.length - 1]; return b.t > a.t ? (b.y - a.y) / (b.t - a.t) * 1000 : 0; };

export class Board {
  constructor(el, { onChange = () => {}, announce = () => {} } = {}) {
    this.el = el;
    this.onChange = onChange;
    this.announce = announce;
    this.rows = [];       // row elements in their current order
    this.items = new Map(); // row element -> item
    this.locked = false;
    this.drag = null;
    this.flight = null; // a released row still springing home
    this.grabbed = null;
    el.style.setProperty("--row-h", ROW_H + "px");
    el.style.height = N * ROW_H + (N - 1) * GAP + "px";
    el.addEventListener("pointerdown", e => this.#down(e));
    el.addEventListener("keydown", e => this.#key(e));
  }

  // items: the five items in the order to show them. Names and values go in as text, never as markup.
  load(items, { enter = false } = {}) {
    this.#land();
    this.el.replaceChildren();
    this.rows = []; this.items.clear(); this.locked = false; this.drag = null; this.grabbed = null;
    this.el.classList.remove("done", "perfect");
    items.forEach((item, i) => {
      const li = document.createElement("li");
      li.className = "row";
      li.tabIndex = 0;
      li.setAttribute("aria-roledescription", "sortable item");
      li.style.setProperty("--n", String(i));
      li.innerHTML = '<span class="rank"></span><span class="body"><span class="name"></span><span class="note"></span></span><span class="value"></span><span class="grip" aria-hidden="true"></span>';
      li.querySelector(".name").textContent = item.name;
      li.title = item.name;
      this.rows.push(li); this.items.set(li, item);
      this.el.appendChild(li);
    });
    this.el.classList.toggle("enter", enter && !reducedMotion());
    this.#layout(false);
  }

  order() { return this.rows.map(r => this.items.get(r)); }

  #layout(skip = null) {
    this.rows.forEach((row, i) => {
      if (row !== skip) row.style.setProperty("--y", i * STEP + "px");
      row.querySelector(".rank").textContent = String(i + 1);
      row.setAttribute("aria-label", `${this.items.get(row).name}, position ${i + 1} of ${N}`);
    });
  }

  #move(from, to) {
    if (to < 0 || to >= N || from === to) return false;
    const [r] = this.rows.splice(from, 1);
    this.rows.splice(to, 0, r);
    return true;
  }

  // ── pointer ──
  #down(e) {
    if (this.locked || this.drag || (e.pointerType === "mouse" && e.button !== 0)) return;
    const row = e.target.closest(".row");
    if (!row || !this.items.has(row)) return;
    e.preventDefault();
    const idx = this.rows.indexOf(row);
    const caught = this.flight && this.flight.row === row ? this.flight.y : idx * STEP; // pick it up where it is, even mid-flight
    this.#land(false);
    this.el.classList.remove("enter");
    this.drag = { row, id: e.pointerId, startY: e.clientY, base: caught, y: caught, idx, from: idx, trail: [{ t: e.timeStamp, y: caught }] };
    row.style.setProperty("--y", caught + "px");
    row.setPointerCapture(e.pointerId);
    row.classList.add("lift");
    row.focus({ preventScroll: true, focusVisible: false });
    haptic(8); sound.tick();
    const move = ev => this.#moved(ev), up = ev => { row.removeEventListener("pointermove", move); row.removeEventListener("pointerup", up); row.removeEventListener("pointercancel", up); this.#up(ev); };
    row.addEventListener("pointermove", move);
    row.addEventListener("pointerup", up);
    row.addEventListener("pointercancel", up);
  }

  #moved(e) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return;
    const raw = d.base + (e.clientY - d.startY), max = (N - 1) * STEP;
    const y = raw < 0 ? -soft(-raw) : raw > max ? max + soft(raw - max) : raw;
    d.y = y;
    d.trail.push({ t: e.timeStamp, y }); if (d.trail.length > 6) d.trail.shift();
    d.row.style.setProperty("--y", y + "px");
    if (!reducedMotion()) d.row.style.setProperty("--tilt", Math.max(-1.4, Math.min(1.4, speed(d.trail) / 900)) + "deg");
    const target = Math.min(N - 1, Math.max(0, Math.round(y / STEP)));
    if (target !== d.idx) {
      this.#move(d.idx, target); d.idx = target;
      this.#layout(d.row);
      haptic(6); sound.tick();
    }
  }

  #up(e) {
    const d = this.drag; if (!d) return;
    this.drag = null;
    d.row.classList.remove("lift");
    d.row.style.setProperty("--tilt", "0deg");
    this.#fly(d.row, d.y, e.timeStamp - d.trail[d.trail.length - 1].t > 80 ? 0 : speed(d.trail), d.idx * STEP);
    this.#layout(this.flight ? d.row : false);
    if (d.idx !== d.from) { sound.drop(); haptic(12); this.announce(`${this.items.get(d.row).name} moved to position ${d.idx + 1} of ${N}.`); this.onChange(); }
  }

  // Carry the finger's speed into a spring that settles the row into its slot.
  #fly(row, y, v, to) {
    if (reducedMotion()) return;
    row.classList.add("free");
    const f = this.flight = { row, y, v, to, raf: 0 };
    const w = 2 * Math.PI / .38, z = Math.abs(v) > 250 ? .82 : 1;
    let last = performance.now();
    const step = now => {
      let dt = Math.min(.032, Math.max(0, (now - last) / 1000)); last = now;
      for (; dt > 0; dt -= .004) { const h = Math.min(.004, dt); f.v += (w * w * (f.to - f.y) - 2 * z * w * f.v) * h; f.y += f.v * h; }
      if (Math.abs(f.to - f.y) < .3 && Math.abs(f.v) < 8) { this.#land(); return; }
      row.style.setProperty("--y", f.y + "px");
      f.raf = requestAnimationFrame(step);
    };
    f.raf = requestAnimationFrame(step);
  }
  #land(place = true) {
    const f = this.flight; if (!f) return;
    this.flight = null; cancelAnimationFrame(f.raf);
    if (place) f.row.style.setProperty("--y", f.to + "px");
    f.row.classList.remove("free");
  }

  // ── keyboard: Space picks a row up, arrows move it, Space drops it, Escape puts it back ──
  #key(e) {
    const row = e.target.closest(".row"); if (!row || this.locked || !this.items.has(row)) return;
    this.#land();
    const idx = this.rows.indexOf(row), name = this.items.get(row).name;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (this.grabbed && this.grabbed.row === row) {
        this.grabbed = null; row.removeAttribute("data-grab");
        this.announce(`${name} dropped at position ${idx + 1} of ${N}.`); sound.drop();
      } else {
        this.grabbed = { row, from: idx }; row.setAttribute("data-grab", "");
        this.announce(`${name} picked up, position ${idx + 1} of ${N}. Use the up and down arrow keys to move it, then press space to drop it.`);
      }
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const to = idx + (e.key === "ArrowUp" ? -1 : 1);
      if (this.grabbed && this.grabbed.row === row) {
        if (this.#move(idx, to)) { this.#layout(false); row.focus({ preventScroll: true }); this.announce(`Position ${to + 1} of ${N}.`); sound.tick(); haptic(6); this.onChange(); }
      } else if (this.rows[to]) this.rows[to].focus();
    } else if (e.key === "Escape" && this.grabbed && this.grabbed.row === row) {
      e.preventDefault();
      this.#move(idx, this.grabbed.from); this.#layout(false);
      row.removeAttribute("data-grab"); this.grabbed = null; row.focus({ preventScroll: true });
      this.announce(`Cancelled. ${name} is back at position ${this.rows.indexOf(row) + 1}.`);
    }
  }

  // ── the reveal ──
  // correct: items in the true order. marks: grade() marks (one per slot in the player's order).
  // Slides every row to its true place, one after another, then colours it and shows its value.
  // Resolves when the last row has landed.
  reveal(correct, marks, { animate = true } = {}) {
    this.locked = true;
    this.#land();
    if (this.grabbed) { this.grabbed.row.removeAttribute("data-grab"); this.grabbed = null; }
    const markByName = new Map(marks.map(m => [m.name, m]));
    const quick = !animate || reducedMotion();
    const SLIDE = 560, STAGGER = 110;
    this.el.classList.remove("enter");
    this.el.classList.add("done");
    const byName = new Map([...this.items].map(([row, item]) => [item.name, row]));
    const done = [];

    correct.forEach((item, ci) => {
      const row = byName.get(item.name), m = markByName.get(item.name);
      const settle = () => {
        row.querySelector(".rank").textContent = String(ci + 1);
        row.querySelector(".value").textContent = item.display || "";
        if (m.status === "neutral") { row.setAttribute("aria-label", `${item.name}, correct position ${ci + 1}. ${item.display || ""}`); return; }
        row.classList.add(m.status);
        row.querySelector(".note").textContent = m.status === "exact" ? "Right place" : `You put this at #${m.slot + 1}`;
        row.setAttribute("aria-label", `${item.name}, correct position ${ci + 1}. ${m.status === "exact" ? "You had it right." : `You put it at ${m.slot + 1}.`} ${item.display || ""}`);
      };
      row.style.setProperty("--y", ci * STEP + "px");
      if (quick) { row.style.setProperty("transition-delay", "0ms"); settle(); done.push(Promise.resolve()); return; }
      row.style.setProperty("--slide", SLIDE + "ms");
      row.style.setProperty("transition-delay", ci * STAGGER + "ms");
      done.push(new Promise(res => setTimeout(() => { settle(); row.classList.add("land"); haptic(m.status === "exact" ? 14 : 6); res(); }, ci * STAGGER + SLIDE * 0.8)));
    });
    this.rows = correct.map(it => byName.get(it.name));
    return Promise.all(done).then(() => {
      if (correct.every((c, i) => markByName.get(c.name).status === "exact")) this.el.classList.add("perfect");
      this.rows.forEach(r => r.style.removeProperty("transition-delay"));
    });
  }
}
