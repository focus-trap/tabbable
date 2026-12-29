# AGENTS.md

Guidance for coding agents working in this repository. See [CONTRIBUTING.md](CONTRIBUTING.md) for the contribution process and [README.md](README.md) for the full API and option semantics.

## Project overview

tabbable is a small, dependency-free browser library that finds the tabbable and focusable elements in a DOM container. Its [goals](README.md#goals) are accuracy, no dependencies, small size, and speed, so don't add runtime dependencies. [focus-trap](https://github.com/focus-trap/focus-trap) depends on it, so a change in results here changes behavior there.

| Path | Purpose |
| --- | --- |
| `src/index.js` | The entire implementation: plain JavaScript with JSDoc types |
| `index.d.ts` | Public type declarations, maintained by hand |
| `test/unit/` | Jest tests (jsdom, plus one Node-only SSR test) |
| `test/e2e/` | Cypress tests (real browsers) |
| `test/fixtures/` | HTML fixtures shared by the unit tests, E2E tests, and debug page |
| `dist/` | Build output, ignored by Git |

## Commands

There's no pinned Node version; CI uses the latest for everything but E2E. `npm ci` also runs a build, through the `prepare` script.

| Task | Command |
| --- | --- |
| Install | `npm ci` |
| Format / check formatting | `npm run format` / `npm run format:check` |
| Lint / autofix | `npm run lint` / `npm run lint -- --fix` |
| Check `index.d.ts` | `npm run test:types` |
| Unit tests | `npm run test:unit` |
| One unit test file | `npm run test:unit -- test/unit/unit.test.js` |
| Unit tests by name | `npm run test:unit -- -t "should throw with no input node"` |
| E2E tests | `npm run test:e2e` |
| One E2E spec | `npm run test:e2e -- --spec test/e2e/isTabbable.cy.js` |
| E2E in a given browser | `npm run test:e2e -- --browser chrome` (or `firefox`) |
| E2E with coverage | `BABEL_ENV=test npm run test:e2e -- --env coverage=true` |
| Formatting check, lint, types, unit, and E2E | `npm test` |
| Build all bundles | `npm run build` |

`npm start` (debug page) and `npm run test:e2e:dev` (interactive Cypress) are long-running. The debug page renders every fixture and logs the tabbable and focusable elements to the browser console.

Before finishing a source change, run `npm test` and `npm run build`. CI runs the same checks on every pull request, except that E2E runs in both Chrome and Firefox instead of Cypress's default browser.

## Architecture

`tabbable()` and `focusable()` search a container; `isTabbable()` and `isFocusable()` test one node. All four share the same filters, so check a behavior change against each of them:

1. **Find candidates** with `candidateSelectors`. Without the `getShadowRoot` option, `getCandidates()` runs one `querySelectorAll()`. With it, `getCandidatesIteratively()` walks the light DOM, slots, and shadow roots. Fixes often need to cover both paths.
2. **Filter** with `isNodeMatchingSelectorFocusable()` (disabled, hidden, disabled fieldset, `<details>` with a `<summary>`). `isNodeMatchingSelectorTabbable()` adds the radio group and negative tab index checks.
3. **Sort**, for `tabbable()` only, with `sortByOrder()`: positive tab indexes first in ascending order, then the rest in document order. Shadow hosts and slots are sorted as nested scopes. `focusable()` returns document order.

Behavior that's easy to get wrong:

- **Undisclosed shadows:** when a `getShadowRoot()` function returns `true`, the node has a closed shadow root that can't be inspected. The host's light DOM children are searched instead, and in the `full` modes, their visibility falls back to a non-zero-area check.
- **`displayCheck`:** see the [README](README.md#displaycheck-option) for each mode. Even `none` still excludes `visibility: hidden` / `collapse` and the hidden content of a closed `<details>`. Detached nodes are hidden in `full` mode but visible in `legacy-full`.
- **Inertness:** `tabbable()` and `focusable()` check it while going down from the container. `isTabbable()` and `isFocusable()` walk up the flat tree with `isInInertFlatTree()`, which crosses slots and shadow hosts and stops at an open modal `<dialog>`.
- **`contenteditable`:** keep the entries in `candidateSelectors` in sync with `isContentEditable()`.
- **`<iframe>`:** only `isFocusable()` accepts it. `focusable()` doesn't return iframes.

## Testing

- **Put behavior that depends on layout, visibility, or native focus rules in Cypress.** jsdom has no layout, so `displayCheck: 'none'` is the only mode that works there, so unit tests should pass it. jsdom also lacks `HTMLElement.inert`, `isContentEditable`, and `checkVisibility()`, which is why the source reads some attributes directly.
- **Tests import `src/index.js`**, not `dist/`, so no build is needed first.
- **Register new fixtures** in `test/fixtures/fixtures.js`, using the same literal `fs.readFileSync(path.join(__dirname, ...), 'utf8')` form as the others; the debug page's bundler inlines those calls. E2E tests load fixtures with `getFixtures()` from `test/e2e/e2e.helpers.js`.
- **Render shadow DOM fixtures** with `setupFixture()` from the same helpers, since `innerHTML` doesn't create declarative shadow roots.
- **Inertness specs are skipped in Firefox** (`{ browser: '!firefox' }`), so a passing Firefox run doesn't cover them.

## Code conventions

- **Browser support is [deliberately broad](README.md#browser-support).** Babel compiles syntax down to ES5 but adds no polyfills. Feature-detect newer DOM APIs and CSS selectors, and provide a fallback, as the code does for `checkVisibility()` and `:modal`.
- **The module must load without a DOM** for server-side rendering. Guard any browser global used at load time, as `NoElement` does. `test/unit/ssr.test.js` covers this.
- **Keep the module free of side effects.** `package.json` declares `sideEffects: false`, and top-level calls are marked `/* #__PURE__ */` for tree-shaking.
- **For API changes,** update the JSDoc, `index.d.ts`, and the README together. `npm run test:types` only checks that `index.d.ts` is valid, not that it matches the source. For changes to which elements match, update the lists at the top of the README.
- **Don't start comments with `DEBUG`, `FIXME`, or `HACK`;** lint rejects them.

## Changesets and releases

- Changes to the source or typings need a changeset; docs, test, and tooling changes don't. Run `npx changeset`, or, since it's interactive, add a uniquely named `.changeset/<name>.md`:

  ```md
  ---
  'tabbable': patch
  ---

  Describe the change for consumers.
  ```

- Never bump the version or edit `CHANGELOG.md` by hand, and don't run `npm run release`. On `master`, the [release workflow](.github/workflows/release.yml) maintains a "Version Packages" pull request from the pending changesets, and publishes to npm once it's merged.
- Fill in the [pull request template](.github/pull_request_template.md) and leave its checklist in place.

## Gotchas

- `npm run test:coverage` runs the E2E tests but doesn't collect coverage, because npm consumes its `--env` flag. Use the command in [Commands](#commands).
- `npm run format` doesn't cover Markdown, and `README.md` doesn't match the Prettier config, so don't reformat it as part of another change.
- The contributors table and badge in `README.md` are generated from `.all-contributorsrc`; don't edit them by hand.
