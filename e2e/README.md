# Browser tests

Playwright tests that drive the real app in Chromium and check what a reader gets: the text on screen, the text copied, the link shared.

## Running them

```sh
npm --prefix e2e install            # once; Playwright only, no app dependencies
npx --prefix e2e playwright install chromium   # once per Playwright version
npm run e2e:core                    # from the repo root
```

They start `next dev` on port 3000, or use a server already running there. To test a deployment instead, set `E2E_BASE_URL`, for example `E2E_BASE_URL=https://dev.sikhitothemax.org npm run e2e:core`.

On every pull request into `dev` or `main`, the **Core browser tests** workflow (`.github/workflows/e2e-core.yml`) runs `core/` against a production build of the pull request. If it fails, its traces and the app's log are attached to the run. It skips draft pull requests (it runs once one is marked ready) and pull requests that only change docs, and a newer push cancels the run already going.

## What `core/` covers

| File | Journeys |
| --- | --- |
| `search.spec.ts` | First-letter, full-word (Gurmukhi), English translation and Ang searches; what a result shows; no matches; the Gurmukhi keyboard |
| `shabad.spec.ts` | Opening a search result at its line; copying a selected line; the Copy and Share buttons |
| `reading.spec.ts` | A shabad's lines, transliteration, translation and source; its Ang link; Next/Previous shabad and Ang; related shabads |
| `settings.spec.ts` | Larivaar, Unicode font, text size, transliterations, English and Punjabi translations, dark mode, and that each survives a reload |
| `browse.spec.ts` | Hukamnama (and the day before), Sundar Gutka (list, search, Japji Sahib), the Bani Index, the Sri Guru Granth Sahib and Amrit Keertan indexes, Rehat Maryada |
| `multiview.spec.ts` | Adding shabads from search and showing them together |
| `navigation.spec.ts` | Home page shortcuts, unknown addresses, and the home and shabad pages on a phone |
| `sync.spec.ts` | Sangat Sync and Bani Controller code entry (letters only, all 6), without connecting |

`core/app.ts` holds the shared pieces: a `test` that blocks analytics and the support widget, and helpers for what a reader does. The tests read live data from BaniDB and the STTM API, so they need a network connection.

## `core/` is maintainer-owned

`core/` holds the journeys every release must keep working. People write and update these tests, not AI agents (see `AGENTS.md`), and `CODEOWNERS` names who reviews changes to them.

- If a core test fails after a change, fix the change.
- When a journey really does change, a maintainer updates its test by hand, and says why in the PR.
- Expected Gurbani comes from BaniDB verbatim (`core/banidb-fixtures.ts`), never typed by hand.
