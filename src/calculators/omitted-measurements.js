import { solveOmittedMeasurements } from "../lib/traverse.js";

function parseOmittedLegs(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lines.map((line, i) => {
    const cols = line.split(",").map((p) => p.trim());
    if (cols.length < 3) throw new Error(`Row ${i + 1} needs station, bearing (or ?), distance (or ?).`);
    return { station: cols[0], bearing: cols[1], distance: cols[2] };
  });
}

export const omittedMeasurementsCalculator = {
  id: "omitted-measurements",
  group: "Traverse",
  title: "Omitted traverse measurements",
  hint: "Solve up to two missing measurements (1 length & bearing, 2 lengths, 2 bearings, or 1 length + 1 bearing) in a closed traverse.",
  example: {
    legs: "AB,90 00 00,100.00\nBC,180 00 00,80.00\nCD,270 00 00,100.00\nDA,?,?",
  },
  schema: [
    { name: "legs", label: "Legs: station, bearing (or ?), distance (or ?)", type: "textarea" },
  ],
  render: (renderField) => omittedMeasurementsCalculator.schema.map(renderField).join(""),
  compute: (input) => solveOmittedMeasurements({ legs: parseOmittedLegs(input.legs) }),
  summary: (result, fmt) => [
    ["Case solved", result.caseType],
    ...result.solutions.map((s) => [s.description, `${fmt.formatLength(s.distance)} @ ${s.bearingDms}`]),
  ],
  working: (result) => [
    `Condition for closed traverse: ΣΔN = 0 and ΣΔE = 0.`,
    ...result.solutions.map((s) => `${s.description}: distance = ${s.distance.toFixed(4)} m, bearing = ${s.bearingDms}`),
  ],
  table: {
    title: "Completed closed traverse",
    columns: [
      ["station", "Leg"], ["bearingDms", "Bearing (DMS)"], ["quadrantBearing", "Quad. bearing"],
      ["distance", "Distance", "length"], ["latitude", "ΔN", "length"], ["departure", "ΔE", "length"],
    ],
  },
};
