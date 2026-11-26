// The hub shows, for each game, whether today's puzzle has been played. Everything comes from this device.
import { localDate, store, registerOffline, LINEUP_STATS_KEY } from "/assets/forge.js";

const s = store.get(LINEUP_STATS_KEY, null);
const state = document.getElementById("lineup-state");
if (state && s && s.lastPlayed === localDate() && Array.isArray(s.lastCorrect) && Array.isArray(s.lastPlayerOrder)) {
  const right = s.lastPlayerOrder.filter((n, i) => (n && n.name || n) === (s.lastCorrect[i] && s.lastCorrect[i].name || s.lastCorrect[i])).length;
  state.textContent = `Played today: ${right} of 5. Come back tomorrow. We've got plans.`;
  state.classList.add("done");
}

registerOffline();
