# Build progress

## Current status

Phases 0 and 1 are complete and published to the public `main` branch. Phase 2 is in progress on the isolated worktree branch `aygaladima-surveycalc-pro-build`. The current public app is at `https://aygaladima.github.io/surveycalc/`.

## Completed

- Phase 0: plan, test approach, constants verification gates, A–N audit, and initial decisions recorded and pushed.
- Phase 1: modular app shell, schema renderer, theme/decimal settings, browser projects, CSV/copy/print exports, PWA shell, matrix utilities, MIT/license and documentation, tests, and Pages deployment.
- Current calculators: unit converter; join/polar; coordinate observations; Bowditch and Transit traverse adjustment; interior-angle closure; coordinate area; 2D similarity/affine transformation; rise-and-fall and height-of-instrument levelling.
- Phase 2 additions in the worktree: coordinate-pair reduction, Transit adjustment, interior-angle check with user-supplied tolerance, height-of-instrument reduction, planar common-point transformations, QR least-squares solver, and basic survey unit conversion.

## Verification

- Current local `npm test`: 22 tests pass, covering the registered examples, calculation edge cases, matrix operations, transformations, and unit conversions.
- All JavaScript files pass `node --check`; `git diff --check` passes.
- Phase 1 GitHub Actions tests and Pages deployment passed, and the live site and key app assets returned HTTP 200.
- Current Phase 2 changes have not yet been pushed or run in GitHub Actions.

## Remaining work and limits

- Phase 2 is not complete. Missing priority-core work includes CSV upload with column mapping and row-level preview, the full coordinate/traverse workflow and angular-observation integration, levelling closure tolerances and distance-based adjustment, and sourced geodetic/datum/projection transformations. Modules A–D are also only partially implemented.
- The planar common-point transformation is not a datum shift or projection. No geodetic constants or official tolerances are implemented.
- Tests use hand-calculated cases; specific textbook example numbers have not yet been cross-checked.
- No font files are bundled; system fallbacks are used with no external font requests. Visual canvas verification, the full accessibility audit, offline single-file bundle, Phases 3–8, and v1.0.0 release remain outstanding.

## Next step

Continue Phase 2 by implementing reusable CSV upload, column mapping, and row-by-row validation for coordinate, traverse, and level observations. Then complete the priority-core workflows and source-check their test examples before starting Phase 3.
