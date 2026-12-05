# Build progress

## Current status

Phase 2 is complete and verified (`29/29` Node tests passing). Proceeding directly to Phase 3 (Priority Core #6 reusable least-squares engine, Module F, and Module E).

## Completed

- **Phase 0 & 1:** Plan, decisions, modular shell, theme, projects, exports, matrix library, CI/Pages workflows, and initial 4 reference calculators live on `https://aygaladima.github.io/surveycalc/`.
- **Phase 2:**
  - Modular UI upgrade (`settings.js`, `renderer.js`, `csv-mapper.js`, `svg.js`, `export.js`, `app.js`) with global length unit (`m`, `ft`, `ftUS`, `chain`) and angle format (`DMS`, `deg`, `gon`) settings, self-hosted WOFF2 fonts (`Barlow Condensed` and `IBM Plex Mono`), SVG diagrams, multi-table support, and reusable CSV upload + column-mapping + row-by-row error preview.
  - Priority Core #1–5 + Modules A–D (23 calculators registered): unit converter, angle arithmetic/means/bearings, map scale & precision, join & polar, coordinate observations (coordinates or polar legs), COGO intersections (B-B, B-D, D-D, line-circle), offsets/chainage/line angles, shoelace area, DMD/Trapezoidal/Simpson areas, land subdivision, 2D common-point transformations, full traverse computation (closed-loop, closed-link, open; interior/exterior/deflection/bearing; `±c√n`; Bowditch/Transit/Crandall), omitted measurements, side shots, rise-and-fall & height-of-instrument levelling (setup/distance adjustment, `±c√K`), reciprocal & two-peg collimation test, curvature/refraction/horizon/trig heights/inaccessible object, longitudinal section & formation grade, and documented CRS/datum transformations (`EPSG:26391–26393`, `26331–26332`, `32631–32633`, `1168`, `1754`, `1821`) with explicit `VERIFIED` / `UNVERIFIED` refusal gate.

## Verification

- `node --test`: 29 tests pass, 0 failures.

## Remaining work and limits

- Phases 3–8 (Least-squares engine, Modules E–N, offline `scripts/bundle.mjs`, accessibility & offline test, v1.0.0 release).
- National 7-parameter Minna datum placeholder `UNVERIFIED_MINNA_NATIONAL_7P` remains `UNVERIFIED` and blocked unless explicitly overridden.

## Next step

Begin Phase 3: implement the reusable general least-squares adjustment engine (`src/lib/lsq.js`), Module F (weighted mean, error propagation, 1D/2D/3D network adjustment with chi-square test, Baarda data snooping, error ellipses, RMSE/CEP/DRMS, line/circle/plane fitting), and Module E (triangles, tape corrections, triangulation, trilateration, intersection & resection with danger-circle check).
