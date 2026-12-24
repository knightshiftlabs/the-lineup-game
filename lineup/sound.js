// Small sound effects made with the browser's own audio. Off until the player switches it on (remembered on the device).
import { store } from "/assets/forge.js?v=3";

const KEY = "forge_sound";
let ctx = null;

export const soundOn = () => store.get(KEY, false) === true;
export function setSound(on) { store.set(KEY, !!on); if (on) { audio(); tick(); } }

function audio() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; try { ctx = new A(); } catch { return null; } }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function beep(freq, dur, { type = "sine", gain = 0.06, at = 0, slide = 0 } = {}) {
  if (!soundOn()) return;
  const c = audio(); if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}

export const tick = () => beep(620, 0.05, { type: "triangle", gain: 0.05 });
export const drop = () => beep(300, 0.09, { type: "sine", gain: 0.07, slide: -90 });
export function reveal(perfect) {
  [440, 554, 659].forEach((f, i) => beep(f, 0.14, { at: i * 0.09, gain: 0.05 }));
  if (perfect) [880, 1109].forEach((f, i) => beep(f, 0.3, { at: 0.34 + i * 0.1, gain: 0.05 }));
}
