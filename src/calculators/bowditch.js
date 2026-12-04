import { adjustBowditch } from "../lib/traverse.js";

function parseLegs(text) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) throw new Error("Enter at least three traverse legs.");
  return lines.map((line, index) => {
    const columns = line.includes(",") ? line.split(",").map((part) => part.trim()) : line.split(/\s+/);
    if (columns.length < 2) throw new Error(`Traverse row ${index + 1} needs a bearing and distance.`);
    const [station, bearing, distance] = columns.length >= 3
      ? columns
      : [`Leg ${index + 1}`, columns[0], columns[1]];
    if (!station || !bearing || distance === undefined) throw new Error(`Traverse row ${index + 1} is incomplete.`);
    return { station, bearing, distance };
  });
}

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
