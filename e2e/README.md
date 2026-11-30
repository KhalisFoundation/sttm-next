# Browser tests

Playwright tests that drive the real app in Chromium and check what a reader gets: the text on screen, the text copied, the link shared.

## Running them

```sh
npm --prefix e2e install            # once; Playwright only, no app dependencies
npx --prefix e2e playwright install chromium   # once per Playwright version
npm run e2e:core                    # from the repo root
```

They start `next dev` on port 3000, or use a server already running there. To test a deployment instead, set `E2E_BASE_URL`, for example `E2E_BASE_URL=https://dev.sikhitothemax.org npm run e2e:core`.

## `core/` is maintainer-owned

`core/` holds the journeys every release must keep working. People write and update these tests, not AI agents (see `AGENTS.md`), and `CODEOWNERS` names who reviews changes to them.

- If a core test fails after a change, fix the change.
- When a journey really does change, a maintainer updates its test by hand, and says why in the PR.
- Expected Gurbani comes from BaniDB verbatim (`core/banidb-fixtures.ts`), never typed by hand.
