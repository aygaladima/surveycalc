import { adjustInteriorAngles } from "../lib/angular-closure.js";

function parseAngles(text) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines.map((line, index) => {
    const columns = line.includes(",") ? line.split(",").map((part) => part.trim()) : line.split(/\s+/);
    if (columns.length < 2) throw new Error(`Angle row ${index + 1} needs a station and angle.`);
    return { station: columns[0], angle: columns.slice(1).join(" ") };
  });
}

export const angularClosureCalculator = {
  id: "angular-closure",
  group: "Traverse",
  title: "Interior-angle closure",
  hint: "Check and equally adjust the interior-angle sum of a closed polygon using a user-supplied tolerance constant.",
  example: {
    tolerance: "30",
    angles: "A,90 00 10\nB,89 59 50\nC,90 00 20\nD,89 59 40",
  },
  schema: [
    { name: "tolerance", label: "Tolerance constant c (arcseconds per √n)", type: "number" },
    { name: "angles", label: "Angles: station, DMS or decimal angle (one per line)", type: "textarea" },
  ],
  render: (renderField) => angularClosureCalculator.schema.map(renderField).join(""),
  compute: (input) => adjustInteriorAngles(parseAngles(input.angles), input.tolerance),
  working: (result) => [
    `Expected interior-angle sum = 180° × (n − 2) = ${result.expectedDegrees}°.`,
    `Observed sum = ${result.observedDegrees}°; angular misclosure = ${result.misclosureArcseconds}″.`,
    `Allowed tolerance = ±c√n = ±${result.toleranceArcseconds}″; check ${result.passesTolerance ? "Passes" : "Fails"}.`,
    `Equal correction per angle = ${result.correctionDegrees}°.`,
  ],
  table: {
    title: "Interior-angle adjustments",
    columns: [["station", "Station"], ["observedDegrees", "Observed (°)"], ["correctionDegrees", "Correction (°)"], ["adjustedDegrees", "Adjusted (°)"]],
    totals: (result) => ({
      station: "Totals",
      observedDegrees: result.observedDegrees,
      correctionDegrees: result.correctionDegrees * result.count,
      adjustedDegrees: result.expectedDegrees,
    }),
  },
};
