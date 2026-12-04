# Build progress

## Current status

Phases 0 and 1 are complete and published to the public `main` branch. The repository is `https://github.com/aygaladima/surveycalc`; the live site is `https://aygaladima.github.io/surveycalc/`.

The worktree remains on isolated branch `aygaladima-surveycalc-pro-build`. GitHub Pages is enabled for Actions deployment. Repository description, website, and topics are configured.

## Completed

- Phase 0: plan, test approach, constants verification gates, A–N audit, and initial decisions recorded and pushed.
- Phase 1: responsive modular app shell, registry and schema renderer, theme/decimal settings, browser projects, CSV/copy/print actions, PWA shell, matrix utilities, test and Pages workflows, MIT license, contributor/source/formula/user documentation, and the first four calculators.
- Calculators available: join/polar; Bowditch traverse; coordinate area; rise-and-fall levelling.

## Verification

- Local and GitHub Actions `npm test`: all 15 tests pass.
- `node --check src\\ui\\app.js`: passes.
- `git diff --check`: passes.
- GitHub Actions test run [47337159724](https://github.com/aygaladima/surveycalc/actions/runs/47337159724) passed.
- Pages deployment [47337159727](https://github.com/aygaladima/surveycalc/actions/runs/47337159727) passed. The site, app module, and service worker each returned HTTP 200.
- Credential scan found no credentials; no files exceed 1 MiB. Contact-pattern matches were reviewed and are only CSS/formula/numeric values, not personal contact details.
- Local static server returned HTTP 200. The browser preview canvas could not be opened by the app, so interactive visual verification remains outstanding.

## Known gaps and verification gates

- The reference prototype is absent. System font fallbacks are used; no fonts are bundled and the app makes no external font requests.
- Length-unit and angle-format settings beyond decimal precision are not implemented yet.
- Calculator tests use transparent hand-calculated cases. Specific worked examples from the named textbooks have not yet been cross-checked or cited by example number.
- No geodetic constants or official tolerances are implemented.
- The standalone offline HTML file, comprehensive modules A–N, and v1.0.0 release are not complete.
- No accessibility audit or double-click offline-bundle test has been done.

## Next step

Begin Phase 2: complete the priority core calculators and expand modules A–D, verifying every added formula and parameter before it is marked complete.
