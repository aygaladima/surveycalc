# Build progress

## Current status

Phase 0 is published to the public `main` branch. Phase 1 implementation is complete locally and ready to publish; its test and Pages workflow runs must be confirmed after the code push. The repository is `https://github.com/aygaladima/surveycalc`; GitHub Pages is enabled for Actions deployment at `https://aygaladima.github.io/surveycalc/`.

The worktree is on the isolated branch `aygaladima-surveycalc-pro-build`. The repository metadata now has the requested description, website, and topics.

## Completed

- Phase 0: plan, test approach, constants verification gates, A–N audit, and initial decisions recorded and pushed.
- Phase 1 implementation: responsive modular app shell, registry and schema renderer, theme/decimal settings, browser projects, CSV/copy/print actions, PWA shell, matrix utilities, test and Pages workflows, MIT license, contributor/source/formula/user documentation, and the first four calculators.
- Calculators available: join/polar; Bowditch traverse; coordinate area; rise-and-fall levelling.

## Verification

- `npm test`: 15 tests pass, covering the four calculators, worked examples, angle edge cases, levelling closure, traverse closure, and matrix operations.
- `node --check src\\ui\\app.js`: passes.
- `git diff --check`: passes.
- Local static server returned HTTP 200 for `index.html`. The browser preview canvas could not be opened by the app, so interactive visual verification remains outstanding.
- Secret-pattern scan found no credentials, and no files exceed 1 MiB. The contact-pattern scan matched only CSS/formula/numeric data; manual review confirmed no personal contact details.

## Known gaps and verification gates

- The reference prototype is absent. System font fallbacks are used; no fonts are bundled and the app makes no external font requests.
- Unit/angle display preferences beyond decimal precision are not implemented yet.
- Calculator tests use transparent hand-calculated cases. Specific worked examples from the named textbooks have not yet been cross-checked or cited by example number.
- No geodetic constants or official tolerances are implemented.
- The standalone offline HTML file, comprehensive modules A–N, and v1.0.0 release are not complete.
- Pages workflow deployment has not run yet; the online site must be checked after publishing Phase 1.

## Next step

Run the final Phase 1 checks and safety scans, commit and push the implementation to `main`, verify CI and the live Pages site, then begin Phase 2.
