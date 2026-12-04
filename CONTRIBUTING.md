# Contributing

SurveyCalc Pro is built for students and working surveyors. Contributions should keep calculations transparent, testable, and independent of browser UI code.

## Before opening a change

- Use vanilla HTML, CSS and JavaScript ES modules; do not add runtime dependencies.
- Keep mathematics in pure functions under `src/lib/`. Put UI and browser APIs in `src/ui/`.
- Add a calculator module to the registry and provide an example, input schema, renderer, compute function, and working steps.
- Add focused tests under `tests/` and run `npm test`.
- Cite the source for every non-trivial formula and all geodetic, datum, projection, or tolerance parameters in `docs/sources.md`.
- Do not label an unsourced parameter as verified. Keep professional-use and privacy cautions intact.

## Tests

The project uses Node's built-in test runner. No package installation is needed; run `npm test`.

## License and disclaimer

Contributions are distributed under the MIT license. The tool is for education and checking; professional or legal work must be verified by a licensed surveyor.
