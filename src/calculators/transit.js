import { adjustTransit } from "../lib/traverse.js";
import { parseLegs } from "./parse-legs.js";

export const transitCalculator = {
  id: "transit",
  group: "Traverse",
  title: "Transit traverse adjustment",
  hint: "Distribute coordinate misclosure in proportion to the absolute latitudes and departures of the legs.",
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
  render: (renderField) => transitCalculator.schema.map(renderField).join(""),
  compute: (input) => adjustTransit({ ...input, legs: parseLegs(input.legs) }),
  working: (result) => [
    `ΣΔN = ${result.misclosureN} m; ΣΔE = ${result.misclosureE} m; closing error = ${result.closingError} m.`,
    "Transit corrections are distributed by absolute latitude and absolute departure, respectively.",
    `Adjusted closure: N ${result.closure.northing} m, E ${result.closure.easting} m.`,
  ],
  table: {
    title: "Transit-adjusted traverse",
    columns: [
      ["station", "Station"], ["quadrantBearing", "Bearing"], ["distance", "Distance (m)"],
      ["latitude", "ΔN (m)"], ["departure", "ΔE (m)"], ["correctionN", "Corr. N (m)"],
      ["correctionE", "Corr. E (m)"], ["northing", "Adjusted N (m)"], ["easting", "Adjusted E (m)"],
    ],
    totals: (result) => ({
      station: "Totals", distance: result.perimeter, latitude: result.misclosureN, departure: result.misclosureE,
      correctionN: -result.misclosureN, correctionE: -result.misclosureE, adjustedLatitude: 0, adjustedDeparture: 0,
    }),
  },
};
