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
