# Project decisions

## Phase 0

- The repository is already `aygaladima/surveycalc`, public, and has `main` as its default branch; no rename or visibility change is necessary.
- The checkout is a clean worktree. The repository has only a minimal README, so there is no existing application or user work to preserve.
- `reference/surveycalc.html` is absent. Follow the design and behavior specification in the Master Build Prompt; do not invent reference-specific details.
- Implement the four specified reference calculators first, using original code and formulas. Keep all mathematics in pure modules and cover it with Node's built-in tests.
- No font files are present. Use the specified font families when installed and provide system fallbacks; do not add remote font requests or runtime network dependencies.
- Keep the requested broad A–N scope visible in the plan, but mark only tested, implemented tools as available. Do not claim completeness before the phase tests and release checks pass.
- Do not invent geodetic/projection constants or official tolerances. Parameterized calculations remain unavailable until their values and sources are verified.

## Later decisions

Add dated entries here when a requirement is underspecified and a concrete implementation choice is needed. State the reason and any effect on accuracy or compatibility.

- **2026-12-05 (Phase 2):** Self-hosted Latin WOFF2 subsets of Barlow Condensed (500, 700) and IBM Plex Mono (400) in `assets/fonts/` from Fontsource (SIL OFL 1.1) so typography matches the design spec offline with zero external network requests.
- **2026-12-05 (Phase 2):** Refactored `src/ui/` into modular ES modules (`settings.js`, `renderer.js`, `csv-mapper.js`, `svg.js`, `export.js`, `app.js`) where each calculator exports its own `summary`, `tables`, `svg`, `infoBlocks`, and `csvImport` metadata. Internal calculations remain strictly in metres and radians; global length/angle display settings format output views cleanly.
- **2026-12-05 (Phase 2):** Added `SurveyCalc Pro Master Build Prompt*.md` to `.gitignore` so the local prompt document is not pushed to the public repository.
