import { bowditchCalculator } from "./bowditch.js";
import { coordinateAreaCalculator } from "./coordinate-area.js";
import { joinPolarCalculator } from "./join-polar.js";
import { riseFallCalculator } from "./rise-fall.js";

export const calculators = [
  joinPolarCalculator,
  bowditchCalculator,
  coordinateAreaCalculator,
  riseFallCalculator,
];

export const calculatorById = new Map(calculators.map((calculator) => [calculator.id, calculator]));
