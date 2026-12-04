# SurveyCalc Pro build plan

## Product and constraints

SurveyCalc Pro is a free, public, offline-capable surveying calculator for students and working surveyors. It uses vanilla HTML, CSS and JavaScript ES modules, with no runtime dependencies or server. The published site is hosted on GitHub Pages; calculations run locally in the browser. The app must remain usable on phones, keyboard accessible, and clear about the need for licensed professional verification.

The starter repository contains only a short README. The referenced `reference/surveycalc.html` prototype is not present, so the provided design and behavior specification is the source of truth until a reference is added.

## Repository layout

- `index.html`, `assets/`: application shell, styles, icons, and fonts when available.
- `src/lib/`: pure calculation and parsing functions, with no DOM access.
- `src/calculators/`: calculator metadata, examples, compute functions, and working.
- `src/ui/`: registry, rendering, settings, saved projects, and export behavior.
- `tests/`: Node built-in test runner coverage.
- `docs/`: sources, formulas, user guide, decisions, plan, and progress.
- `.github/workflows/`: test and Pages deployment workflows.

## Verification plan

1. Run `node --test` after every phase and add edge cases with each calculator.
2. Keep the mathematics in pure functions; test invalid inputs and numeric edge cases directly.
3. Check `git diff --check`, scan staged files for likely secrets and personal data, and flag oversized files before publishing.
4. Verify the Pages workflow configuration and, when GitHub permissions allow, verify the deployed URL.
5. Before release, test the offline bundle in a browser opened from disk and check phone-width layout, keyboard access, and accessibility contrast.

## Phase sequence

0. Record project decisions, repository layout, test plan, constants requiring authoritative verification, and a completeness audit of scope A–N.
1. Build the modular app foundation, registry, generic renderer, settings, projects, theme, PWA shell, matrix library, CI/Pages workflows, and the four prototype calculators (join/polar, Bowditch traverse, coordinate area, rise-and-fall levelling). Publish the first usable Pages version.
2. Build priority core items 1–5, then complete modules A–D.
3. Build the reusable least-squares engine, then modules F and E.
4. Build curve/alignment and earthworks/volume tools (G–H).
5. Build total station, tacheometry, EDM, and setting-out tools (I).
6. Build geodesy/projections and GNSS tools (J–K), using only verified parameter sets.
7. Build photogrammetry, hydrographic, cadastral, construction, mining, and astronomy tools (L–N).
8. Complete search, print layouts, accessibility and offline audits, user guide, screenshots, and v1.0.0 offline release.

## Scope completeness audit

The requested scope has no known omissions from the supplied minimum list. Keep the following modules represented in the registry and user documentation as they are implemented:

| Module | Required subject matter |
| --- | --- |
| A | Angle and unit conversion, scale, precision, accuracy classes |
| B | COGO, intersections, offsets, coordinate transformations, parcel subdivision |
| C | Traverse types, closures, adjustment methods, side shots, area, reports |
| D | Levelling methods, closure, reciprocal/trigonometric levelling, sections and gradients |
| E | Triangle solutions, triangulation, trilateration, intersection/resection and uncertainties |
| F | Error theory, weighted observations, reusable least squares, diagnostics and error ellipses |
| G | Horizontal, transition, vertical curves and alignment setting-out |
| H | Cross-sections, volumes, grids, TINs, mass haul, interpolation and terrain |
| I | Total station, tacheometry, EDM corrections, field observations and setting-out |
| J | Ellipsoids, geodetic computations, projections, datum transformations, Nigeria and batch conversion |
| K | GNSS vectors/networks, DOP, localization, NMEA and time systems |
| L | Photogrammetry, UAV planning, image geometry, LiDAR, indices and accuracy assessment |
| M | Hydrographic reductions, positioning, standards checks, volumes and discharge |
| N | Cadastral, construction, mining, deformation and optional astronomical work |

## Constants and verification gates

- Any ellipsoid, datum transformation, projection, official tolerance, geoid, or accuracy-class parameter must be traceable to EPSG, PROJ, NGA, another authoritative authority, or a named textbook before use.
- Record each definition's units, area of use, accuracy, source, retrieval date, and verification state. Mark unavailable values `UNVERIFIED` and refuse to apply them unless the user explicitly overrides.
- Do not infer official Nigerian tolerances or Minna datum transformation parameters.
- Phase 1 uses no geodetic constants. Surveying constants are a Phase 2+ verification gate.
