import { adjustBowditch } from "../lib/traverse.js";
import { parseLegs } from "./parse-legs.js";

export const bowditchCalculator = {
  id: "bowditch",
  group: "Traverse",
  title: "Bowditch traverse",
  hint: "Balance a closed traverse by distributing coordinate misclosure in proportion to leg length.",
  example: {
    northing: "1000",
    easting: "1000",
    legs: "A,90,100.02\nB,180,99.98\nC,270,100.01\nD,0,100.00",
  },
  schema: [
    { name: "northing", label: "Start northing (m)", type: "number" },
    { name: "easting", label: "Start easting (m)", type: "number" },
    { name: "legs", label: "Legs: station, bearing, distance (one per line)", type: "textarea" },
  ],
  render: (renderField) => bowditchCalculator.schema.map(renderField).join(""),
  compute: (input) => adjustBowditch({ ...input, legs: parseLegs(input.legs) }),
  working: (result) => [
    `ΣΔN = ${result.misclosureN} m; ΣΔE = ${result.misclosureE} m`,
    `Closing error = √(ΣΔN² + ΣΔE²) = ${result.closingError} m`,
    `Perimeter = ${result.perimeter} m; relative precision = 1 : ${result.precisionRatio}`,
    "Each Bowditch correction = −coordinate misclosure × leg length ÷ perimeter.",
  ],
  table: {
    title: "Adjusted traverse",
    columns: [
      ["station", "Station"], ["quadrantBearing", "Bearing"], ["distance", "Distance (m)"],
      ["latitude", "ΔN (m)"], ["departure", "ΔE (m)"], ["correctionN", "Corr. N (m)"],
      ["correctionE", "Corr. E (m)"], ["northing", "Adjusted N (m)"], ["easting", "Adjusted E (m)"],
    ],
    totals: (result) => ({
      station: "Totals",
      distance: result.perimeter,
      latitude: result.misclosureN,
      departure: result.misclosureE,
      correctionN: -result.misclosureN,
      correctionE: -result.misclosureE,
      adjustedLatitude: 0,
      adjustedDeparture: 0,
    }),
  },
};
