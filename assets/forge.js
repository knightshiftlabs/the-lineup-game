// The Game Forge: small helpers shared by the hub and every game. No libraries.

export const LAUNCH = "2026-06-04"; // The Lineup's Day 1

// A player's own calendar date, as YYYY-MM-DD. Each player's new puzzle appears at their own midnight.
export function localDate(d = new Date()) {
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(date, n) {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export function dayNumber(date) {
  const a = Date.parse(date + "T00:00:00Z"), b = Date.parse(LAUNCH + "T00:00:00Z");
  return Math.floor((a - b) / 86400000) + 1;
}

export const reducedMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

// Browser storage can be missing or throw (private windows, blocked site data). Never let that break the game.
export const store = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  },
  remove(key) { try { localStorage.removeItem(key); } catch {} },
};

export function haptic(ms = 10) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch {}
}

let toastTimer = 0;
export function toast(message) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

// Change what is on screen with a soft cross-fade when the browser can do it.
export function swap(change) {
  if (document.startViewTransition && !reducedMotion()) document.startViewTransition(change);
  else change();
}

// The Lineup keeps its stats under this key (unchanged, so existing players keep their streaks).
export const LINEUP_STATS_KEY = "tl_stats";

// Lets the site open offline. Never allowed to break the page if the browser refuses.
export function registerOffline() {
  try { if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); } catch {}
}
