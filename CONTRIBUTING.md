# Contributing to SikhiToTheMax

First of all, thank you for taking the time to contribute!

The following is a set of guidelines for contributing to SikhiToTheMax and its packages, which are hosted in the [Khalis Foundation organization](https://github.com/khalisfoundation) on GitHub. These are mostly guidelines, not rules. Use your best judgment, and feel free to propose changes to this document in a pull request.

## Recommendation
* Always write code using functional components (hooks based) following latest react standards.
* Refactor existing class-based components to hooks based functional components in typescript.

## Env variables
All environment variables are documented in `.env.example`, which is **auto-generated** from the schema in `src/config/env.schema.mts` — run `npm run env:example` after changing the schema (do not edit `.env.example` by hand). Copy it to `.env` / `.env.local` and fill in the values (ask [amansingh](https://github.com/saintsoldierx) for secrets).

`dev`, `build` and `start` validate the environment first (`npm run env:check`) and refuse to start if anything is missing or malformed — listing every problem at once. Variables marked "required in production" fall back to a local default in dev but must be set for a production build.

## Styleguides

### Git Commit Messages

* We are currently following [conventional commit](https://www.conventionalcommits.org/en/v1.0.0/#specification) style
* Use the present tense ("Add feature" not "Added feature")
* Use the imperative mood ("Move cursor to..." not "Moves cursor to...")
* Limit the first line to 72 characters or less
* Reference issues and pull requests liberally after the first line
* When only changing documentation, include `[ci skip]` in the commit description

## JavaScript Styleguide

All JavaScript must adhere to our [ESLint](.eslintrc) and [Prettier](package.json) rules. We recommend using [VSCode](https://code.visualstudio.com/) with [Prettier](https://prettier.io/) [plugin](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode) installed to avoid linting errors. We anyway lint the code before pushing to repo.

## CSS Styleguide

All CSS must adhere to [Stylelint Config Standard](https://github.com/stylelint/stylelint-config-standard) with properties listed in alphabetical order.

## HTML Styleguide

See [.htmlhintrc](.htmlhintrc) for the HTMLHint rules.
