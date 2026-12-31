# Working on sttm-next

Guidance for AI coding agents (Claude Code, Codex, Cursor, Copilot and others) and for people working with them.

## Checks

Run these before you call a change done:

- `npm run test:unit` runs the Jest unit tests.
- `npm run test:lint` runs eslint.
- `npx tsc --noEmit -p .` runs the type check.

The pre-commit hook runs the tests and lint too. Don't skip it with `--no-verify`.

## Tests guard behaviour, so don't bend them to fit the code

A test is only useful if it fails when the app breaks. A test changed to match new code no longer checks anything. That's how a copy bug once shipped while its tests passed: copied text lost the spaces between words. The tests were written against hand-made HTML that didn't match what the app renders.

**When an existing test fails**

- Treat it as a sign that your change broke something. Fix the code, not the test.
- Change or remove an existing assertion only when the behaviour it checks is meant to change, such as a feature removed on purpose or an agreed new design.
- In that case, say so in the PR description. Name the test and give the reason the old expectation is no longer right.
- If you're not sure whether the old behaviour should stay, stop and ask. Don't guess.
- Never delete, skip (`.skip`, `xit`) or loosen a test (for example `toBe` to `toContain`, or a removed assertion) just to make the suite pass.
- Don't regenerate snapshots (`jest -u`) without reading what changed in each one.

**When you write a new test**

- It must fail without your change. Run it against the code before your change, and say in the PR that it did.
- Check what the user gets: the text on screen, the copied text, the URL. Avoid checking internal details such as class names or call counts.
- Use the real `@khalisfoundation/sikhi-ui` components when the test is about rendered text or layout. A hand-written stand-in only repeats your assumptions about how the library renders.
- When a test needs page HTML, take it from what the app really renders, not from what you expect it to render.

## Protected tests

`e2e/core/` holds the core user-journey tests: search, opening a shabad, copy, share, display settings and the like. They check the basic features every release needs.

- **Agents must not create, edit, move or delete anything in `e2e/core/`**, by any means: editing tools, shell commands or scripts.
- If a change makes one of these tests fail, the change is what needs fixing. If the test itself really must change, stop and tell the person you're working with. A maintainer updates these tests by hand.
- `.claude/settings.json` blocks edits to this folder for Claude Code. Once `CODEOWNERS` and branch protection cover it, any change to it will need a maintainer's review.
