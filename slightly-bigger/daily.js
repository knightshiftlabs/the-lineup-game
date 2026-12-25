// Slightly Bigger: which pair belongs to which day. Small on purpose, so the hub can use it without the word list.
// LAUNCH is day 1. A day's pair comes only from its number, so there is no server and everyone gets the same one.
// Once days have been played in public, changing LAUNCH, LOWS or HIGHS rewrites them; tests/bigger.test.mjs fails if a day moves.
export const LAUNCH = [2026, 11, 25];
export const dayOf = d => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(...LAUNCH)) / 864e5) + 1), today = () => dayOf(new Date()), dateOf = n => new Date(LAUNCH[0], LAUNCH[1], LAUNCH[2] + n - 1, 12);
export const LOWS = ["grain of rice", "coin", "ant", "strawberry", "key", "ladybug", "button", "egg", "bee", "paper clip", "snail", "pea", "ring", "acorn", "pill", "cherry", "dice"];
export const HIGHS = ["moon", "blue whale", "mount everest", "earth", "eiffel tower", "jupiter", "statue of liberty", "sun", "titanic", "saturn", "burj khalifa", "mars", "australia"];
export const pair = n => [LOWS[(n - 1) * 5 % LOWS.length], HIGHS[(n - 1) * 4 % HIGHS.length]];
