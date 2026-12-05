import { angleArithmeticCalculator } from "./angle-arithmetic.js";
import { angularClosureCalculator } from "./angular-closure.js";
import { areaDmdOffsetsCalculator } from "./area-dmd-offsets.js";
import { bowditchCalculator } from "./bowditch.js";
import { cogoIntersectionsCalculator } from "./cogo-intersections.js";
import { cogoLinesOffsetsCalculator } from "./cogo-lines-offsets.js";
import { coordinateAreaCalculator } from "./coordinate-area.js";
import { coordinateObservationsCalculator } from "./coordinate-observations.js";
import { coordinateTransformationCalculator } from "./coordinate-transformation.js";
import { geodeticTransformationCalculator } from "./geodetic-transformation.js";
import { heightOfInstrumentCalculator } from "./height-of-instrument.js";
import { joinPolarCalculator } from "./join-polar.js";
import { landSubdivisionCalculator } from "./land-subdivision.js";
import { longSectionCalculator } from "./long-section.js";
import { mapScalePrecisionCalculator } from "./map-scale-precision.js";
import { omittedMeasurementsCalculator } from "./omitted-measurements.js";
import { reciprocalTwoPegCalculator } from "./reciprocal-two-peg.js";
import { riseFallCalculator } from "./rise-fall.js";
import { sideShotsCalculator } from "./side-shots.js";
import { transitCalculator } from "./transit.js";
import { traverseComputationCalculator } from "./traverse-computation.js";
import { trigCurvatureCalculator } from "./trig-curvature.js";
import { unitConverterCalculator } from "./unit-converter.js";

export const calculators = [
  // A. Basics and units
  unitConverterCalculator,
  angleArithmeticCalculator,
  mapScalePrecisionCalculator,

  // B. Coordinate geometry (COGO)
  joinPolarCalculator,
  coordinateObservationsCalculator,
  cogoIntersectionsCalculator,
  cogoLinesOffsetsCalculator,
  coordinateAreaCalculator,
  areaDmdOffsetsCalculator,
  landSubdivisionCalculator,
  coordinateTransformationCalculator,

  // C. Traverses
  traverseComputationCalculator,
  bowditchCalculator,
  transitCalculator,
  angularClosureCalculator,
  omittedMeasurementsCalculator,
  sideShotsCalculator,

  // D. Levelling and heights
  riseFallCalculator,
  heightOfInstrumentCalculator,
  reciprocalTwoPegCalculator,
  trigCurvatureCalculator,
  longSectionCalculator,

  // J / Priority Core #5. Coordinate transformation
  geodeticTransformationCalculator,
];

export const calculatorById = new Map(calculators.map((calculator) => [calculator.id, calculator]));
