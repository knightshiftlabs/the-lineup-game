# The Game Forge

Small daily games, starting with **The Lineup**: five items, one correct order, a new puzzle every day. Play it at [thegameforge.win](https://thegameforge.win).

Published by KnightShift Labs. The code was written mostly by Claude (an AI assistant made by Anthropic) and is reviewed and released by KnightShift Labs. Licensed under the GNU AGPL-3.0-or-later (see `LICENSE`); the name, logos and puzzles are not covered by it.

## How it works

There is no server and no account. The site is plain files on GitHub Pages.

- A scheduled GitHub Action (`.github/workflows/daily-puzzle.yml`) runs `scripts/generate-lineup.mjs` every few hours. It makes sure puzzle files exist for the next two days, asks Google's Gemini model for a puzzle, has a second Gemini pass with Google Search check the facts, and commits the result to `lineup/puzzles/`.
- Each player's browser asks for the puzzle for **its own local date**, so the new puzzle appears at the player's own midnight. Puzzles are written two days ahead, so every time zone is covered and nobody ever waits for one to be generated.
- If a puzzle cannot be generated, a backup from `lineup/data/fallback.json` is committed instead, so a day is never empty.
- Stats and streaks live in the browser's local storage. Nothing about players is sent anywhere.

## What is in this repository

| Path | What it is |
| --- | --- |
| `index.html`, `assets/` | The hub and the shared design system (`forge.css`, `forge.js`) |
| `lineup/` | The Lineup: page, styles, board, scoring, sound |
| `lineup/puzzles/` | One JSON file per day, plus `index.json` (the archive list) |
| `scripts/` | The daily puzzle generator and its shared rules |
| `tests/` | Automated tests |
| `privacy.html`, `terms.html`, `status.html` | Privacy, terms, and a page that checks the puzzles are in place |
| `sw.js` | Service worker (lets the site open offline) |
| `fonts/` | Sora and Inter, hosted here (SIL Open Font License) |

## Setup (once)

1. Add a repository secret named `GEMINI_API_KEY` (Settings, Secrets and variables, Actions).
2. Optional: a repository variable `GEMINI_MODEL` to pick the first model to try. Without it a built-in list is tried in order.
3. Run the **Daily puzzle** workflow once by hand (Actions tab, Run workflow). After that it runs on its own.
4. Optional: set the variable `STRICT_VERIFY` to `1` to reject any puzzle the fact-check could not confirm, instead of publishing it unverified.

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
