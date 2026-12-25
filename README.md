# The Game Forge

Small daily games. **The Lineup**: five friends arrive one at a time, and you rank them without knowing who's next. **Cutting Chai**: two friends, two odd glasses, pour them the same chai. **Slightly Bigger**: how many things fit between a grain of rice and the Moon? All are new every day. Play them at [thegameforge.win](https://thegameforge.win).

Published by KnightShift Labs. The code was written mostly by Claude (an AI assistant made by Anthropic) and is reviewed and released by KnightShift Labs. Licensed under the GNU AGPL-3.0-or-later (see `LICENSE`); the names, logos and The Lineup's puzzles are not covered by it.

## How it works

There is no server and no account. The site is plain files on GitHub Pages.

### The Lineup

- A scheduled GitHub Action (`.github/workflows/daily-puzzle.yml`) runs `scripts/generate-lineup.mjs` every few hours. It makes sure puzzle files exist for the next two days, asks Google's Gemini model for a puzzle, has a second Gemini pass with Google Search check the facts, and commits the result to `lineup/puzzles/`.
- Each player's browser asks for the puzzle for **its own local date**, so the new puzzle appears at the player's own midnight. Puzzles are written two days ahead, so every time zone is covered and nobody ever waits for one to be generated.
- If a puzzle cannot be generated, a backup from `lineup/data/fallback.json` is committed instead, so a day is never empty.
- Stats and streaks live in the browser's local storage. Nothing about players is sent anywhere.

### Cutting Chai

- `cutting-chai/daily.js` turns the day number into five rounds with a seeded formula, so everyone gets the same day and nothing has to be generated or committed.
- Day 1 is `LAUNCH` in that file (months count from 0). Changing it, the glasses, the round formula or the pour timing rewrites days people have already played. `tests/chai-daily.test.mjs` fails if a day moves.
- Results, streaks and unlocks live in local storage under keys that start with `chai_`.

### Slightly Bigger

- `slightly-bigger/things.js` holds every thing the game knows: picture, longest side in metres, a number, then its names. In the number, 1 means the size is fixed (landmarks, planets, countries, standard sizes) and 2 means it is understood when typed but never suggested.
- Countries, US states and most cities are measured from [Natural Earth](https://www.naturalearthdata.com) maps. Everyday sizes are typical figures, shown with "about". Corrections are welcome: change the number, keep the list in order of size, and run the tests.
- `daily.js` turns the date into a pair. Day 1 is `LAUNCH` (months count from 0). Changing it, or either list in that file, rewrites days people have already played. `tests/bigger.test.mjs` fails if a day moves.
- `lib/three.js` is [three.js](https://threejs.org) 0.188.0 cut down to the parts the game uses. The pictures are Microsoft's [Fluent Emoji](https://github.com/microsoft/fluentui-emoji), enlarged with Real-ESRGAN. Licences are in `slightly-bigger/licences.txt`.
- Results live in local storage under keys that start with `sb_`.
- The stall's Holi and Diwali looks are dated per year in `FEST` in `game.js`, and are set for 2027 only.

## What is in this repository

| Path | What it is |
| --- | --- |
| `index.html`, `assets/` | The hub and the shared design system (`forge.css`, `forge.js`) |
| `assets/friends.js` | The cast both games share, and how to draw them |
| `lineup/` | The Lineup: page, styles, the queue (`line.js`), scoring, sound |
| `cutting-chai/` | Cutting Chai: page, styles, game, and the day generator |
| `slightly-bigger/` | Slightly Bigger: page, styles, game (`app.js`), 3D world (`world.js`), rules (`core.js`), word list (`things.js`), day (`daily.js`), pictures (`art/`) |
| `lineup/puzzles/` | One JSON file per day, plus `index.json` (the archive list) |
| `scripts/` | The daily puzzle generator and its shared rules |
| `tests/` | Automated tests |
| `privacy.html`, `terms.html`, `status.html` | Privacy, terms, and a page that checks today's games are in place |
| `sw.js` | Service worker (lets the site open offline) |
| `fonts/` | Inter, hosted here (SIL Open Font License). Apple devices use their own system font instead |

## Setup (once)

1. Add a repository secret named `GEMINI_API_KEY` (Settings, Secrets and variables, Actions).
2. Optional: a repository variable `GEMINI_MODEL` to pick the first model to try. Without it a built-in list is tried in order.
3. Run the **Daily puzzle** workflow once by hand (Actions tab, Run workflow). After that it runs on its own.
4. Optional: set the variable `STRICT_VERIFY` to `1` to reject any puzzle the fact-check could not confirm, instead of publishing it unverified.

## Changing a style or a script

Browsers and Cloudflare keep old copies of `.css` and `.js` files for a while. After changing one, run:

```
node scripts/stamp.mjs
```

It raises the `?v=` number on every link and import (and in `sw.js`), so everyone gets the new files at once. A test fails if the numbers don't match.

## Tests

Needs Node 20 or newer, nothing to install:

```
node --test tests/*.test.mjs
```

A browser test of the pages (needs Playwright installed once with `npm i -D playwright`) is in `tests/e2e.cjs`:

```
node tests/e2e.cjs
```

## Honest limits

AI writes and checks the puzzles, which lowers wrong facts but cannot remove them. The repository is public, so tomorrow's puzzle can be read in it up to two days early. GitHub may pause scheduled workflows after a long stretch with no repository activity.
