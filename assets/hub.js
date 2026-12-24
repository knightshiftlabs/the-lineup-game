// The hub shows, for each game, whether today's puzzle has been played. Everything comes from this device.
import { localDate, store, registerOffline, LINEUP_STATS_KEY } from "/assets/forge.js?v=4";
import { today as chaiDay, ROUNDS } from "/cutting-chai/daily.js?v=4";

const s = store.get(LINEUP_STATS_KEY, null);
const state = document.getElementById("lineup-state");
if (state && s && s.lastPlayed === localDate() && Array.isArray(s.lastCorrect) && Array.isArray(s.lastPlayerOrder)) {
  const right = s.lastPlayerOrder.filter((n, i) => (n && n.name || n) === (s.lastCorrect[i] && s.lastCorrect[i].name || s.lastCorrect[i])).length;
  state.textContent = `Played today: ${right} of 5. Come back tomorrow. We've got plans.`;
  state.classList.add("done");
}

const chai = document.getElementById("chai-state");
const saved = store.get("chai_days", null), cup = saved && saved[chaiDay()];
if (chai && cup && Array.isArray(cup.o) && cup.o.length > 0 && cup.o.every(Number.isFinite)) {
  if (cup.o.length >= ROUNDS) {
    chai.textContent = `Played today: ${cup.o.reduce((a, b) => a + b, 0)} ml off. Fresh chai tomorrow.`;
    chai.classList.add("done");
  } else chai.textContent = `Today's chai is half poured: round ${cup.o.length + 1} of ${ROUNDS}.`;
}

registerOffline();

// Cutting Chai has its own stylesheet and does not join in the soft page-to-page fade, so skip it when going there.
addEventListener("pageswap", e => {
  const to = e.activation && e.activation.entry && e.activation.entry.url;
  if (e.viewTransition && to && new URL(to).pathname.startsWith("/cutting-chai/")) e.viewTransition.skipTransition();
});
