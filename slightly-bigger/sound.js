// Slightly Bigger: every sound is made here, from scratch, as it is needed. No sound files.
let ac = null, out = null, on = true;
export const setSound = v => { on = v; };
export function wake() { // browsers only allow sound after a tap or a key press
  if (!on) return; try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const c = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = .5; out.connect(c); c.connect(ac.destination); } if (ac.state === "suspended") ac.resume(); } catch { ac = null; }
}
export function rest() { try { if (ac && ac.state === "running") ac.suspend(); } catch {} }
const ok = () => on && ac && ac.state === "running";
function tone(f, { t = 0, d = .2, v = .3, to = f, type = "sine", a = .004 } = {}) {
  if (!ok()) return; const T = ac.currentTime + t, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, T); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), T + d * .8);
  g.gain.setValueAtTime(.0001, T); g.gain.exponentialRampToValueAtTime(v, T + a); g.gain.exponentialRampToValueAtTime(.0001, T + d); o.connect(g); g.connect(out); o.start(T); o.stop(T + d + .03);
}
let hiss = null;
function air({ t = 0, d = .3, v = .2, f = 800, to = f, q = 1 } = {}) {
  if (!ok()) return; if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const b = hiss.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1; }
  const T = ac.currentTime + t, s = ac.createBufferSource(), p = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; s.loop = true; p.type = "bandpass"; p.Q.value = q; p.frequency.setValueAtTime(f, T); p.frequency.exponentialRampToValueAtTime(to, T + d);
  g.gain.setValueAtTime(.0001, T); g.gain.exponentialRampToValueAtTime(v, T + d * .3); g.gain.exponentialRampToValueAtTime(.0001, T + d); s.connect(p); p.connect(g); g.connect(out); s.start(T); s.stop(T + d + .03);
}
const NOTES = [0, 2, 4, 7, 9]; const note = n => 261.63 * 2 ** ((NOTES[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
export const sound = {
  // small things tick, big things thump; each right answer also climbs one note
  land(log, n) { const k = Math.max(0, Math.min(1, (log + 2.4) / 9)); tone(190 - 130 * k, { d: .14 + .34 * k, v: .22 + .3 * k, to: 60 - 25 * k }); air({ d: .06 + .16 * k, v: .06 + .1 * k, f: 2600 - 2200 * k, to: 500 - 380 * k }); tone(note(n), { t: .015, d: .34, v: .12, type: "triangle" }); tone(note(n) * 2, { t: .015, d: .2, v: .04 }); },
  leap(by) { air({ d: .55, v: .05 + Math.min(.12, Math.log10(by) * .03), f: 1400, to: 180, q: .8 }); },
  no() { tone(196, { d: .13, v: .13, to: 165, type: "triangle" }); tone(155, { t: .08, d: .16, v: .12, to: 130, type: "triangle" }); },
  ask() { tone(440, { d: .1, v: .1, type: "triangle" }); tone(587, { t: .09, d: .14, v: .1, type: "triangle" }); },
  tick(last) { tone(last ? 1320 : 990, { d: .05, v: last ? .1 : .06 }); },
  go() { tone(523, { d: .12, v: .1, type: "triangle" }); },
  time() { tone(392, { d: .5, v: .18, type: "triangle" }); tone(261.6, { t: .03, d: .7, v: .18 }); air({ t: .1, d: .9, v: .08, f: 300, to: 1800, q: .7 }); },
  pass(n) { tone(note(n), { d: .22, v: .1, type: "triangle" }); tone(note(n) / 2, { d: .16, v: .06 }); },
  end(top) { [0, 2, 4, top ? 7 : 5].forEach((n, i) => { tone(note(n), { t: i * .07, d: 1.1 - i * .1, v: .13, type: "triangle" }); tone(note(n) * 2, { t: i * .07, d: .5, v: .03 }); }); },
  tap() { tone(680, { d: .035, v: .05 }); },
};
