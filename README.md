# SurveyCalc Pro

**Free surveying calculators, available online at [aygaladima.github.io/surveycalc](https://aygaladima.github.io/surveycalc/).** Use the calculators without signing up; the calculations run in your browser. The service worker keeps the app shell available offline after the first visit. To download the source, choose **Code → Download ZIP** or clone this public repository.

SurveyCalc Pro is an open-source surveying calculator for students and working surveyors, starting in Nigeria and open to everyone. No account or server is used for calculations. Saved projects stay in your browser unless you explicitly export them.

## Available calculators

| Group | Calculator |
| --- | --- |
| Coordinate geometry | Join and polar: coordinates from a bearing and distance |
| Basics and units | Survey unit converter for length, area, and angle |
| Coordinate geometry | Coordinate observations between successive points |
| Traverse | Bowditch adjustment and closure report |
| Traverse | Transit adjustment and closure report |
| Traverse | Interior-angle closure and adjustment with a user-supplied tolerance |
| Coordinate geometry | 2D similarity and affine transformations from common points |
| Coordinate geometry | Parcel area and perimeter by coordinates |
| Levelling | Rise-and-fall and height-of-instrument reductions |

The planned A–N scope is recorded in [`docs/PLAN.md`](docs/PLAN.md). Only calculators listed above are currently available; the broader scope is not yet complete.

## Use

1. Choose a calculator from the left menu or search by name.
2. Edit the worked example or enter your own observations. Input formats are shown below each calculator.
3. Read the results and open **Show working** to see the formulas and values used.
4. Copy results, export the result table as CSV, print to PDF, or save a named project in this browser.

For traverse legs, enter one row per line as `station,bearing,distance`. For parcel points, enter `point,easting,northing`. For level observations, enter `station,BS/IS/FS,staff-reading`; a change-point foresight must be followed by its backsight on the same station. Coordinates, distances and levels are in metres. Bearings accept decimal degrees, DMS, or quadrant form.

## Run locally

No install or build step is needed for the website. Serve the repository root with any static file server, then open its local URL. ES modules do not load reliably from a `file://` URL. For example:

```sh
python -m http.server 8000
```

Open `http://localhost:8000`. Node.js 20 or newer is required to run tests:

```sh
npm test
```

## Technical notes

- Vanilla HTML, CSS and JavaScript ES modules; no runtime libraries.
- Pure calculation functions live in `src/lib/`; calculator metadata and examples are in `src/calculators/`.
- GitHub Actions runs tests on pushes and pull requests and publishes the site to GitHub Pages from `main`.
- Theme follows the device by default; select a light/dark override and output decimal precision in the interface.
- Font stacks request Barlow Condensed and IBM Plex Mono when already installed, with system fallbacks. Font files are not included and there are no external font requests.
- The standalone offline download is a Phase 8 deliverable and is not yet available.

## Source and accuracy

Surveying formulas and constants are being documented in [`docs/sources.md`](docs/sources.md) and [`docs/formulas.md`](docs/formulas.md). No geodetic datum or projection parameters are included in the current calculators. Do not treat the current tests as a substitute for checking work against an authoritative field procedure.

## Disclaimer

This tool is for education and checking. Professional or legal work must be verified by a licensed surveyor.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). Please include a test and an authoritative source for any new formula, constant, datum, projection or tolerance.
