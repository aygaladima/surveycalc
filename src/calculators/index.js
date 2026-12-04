import { bowditchCalculator } from "./bowditch.js";
import { angularClosureCalculator } from "./angular-closure.js";
import { coordinateAreaCalculator } from "./coordinate-area.js";
import { coordinateObservationsCalculator } from "./coordinate-observations.js";
import { coordinateTransformationCalculator } from "./coordinate-transformation.js";
import { heightOfInstrumentCalculator } from "./height-of-instrument.js";
import { joinPolarCalculator } from "./join-polar.js";
import { riseFallCalculator } from "./rise-fall.js";
import { transitCalculator } from "./transit.js";
import { unitConverterCalculator } from "./unit-converter.js";

export const calculators = [
  unitConverterCalculator,
  joinPolarCalculator,
  coordinateObservationsCalculator,
  angularClosureCalculator,
  bowditchCalculator,
  transitCalculator,
  coordinateAreaCalculator,
  coordinateTransformationCalculator,
  riseFallCalculator,
  heightOfInstrumentCalculator,
];

export const calculatorById = new Map(calculators.map((calculator) => [calculator.id, calculator]));
