import { adjustInteriorAngles } from "../lib/angular-closure.js";

function parseAngles(text) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 3) throw new Error("Enter at least three traverse angles.");
  return lines.map((line, index) => {
    const columns = line.includes(",") ? line.split(",").map((part) => part.trim()) : [line];
    const [station, angle] = columns.length >= 2 ? columns : [`S${index + 1}`, columns[0]];
    return { station, angle };
  });
}

export const angularClosureCalculator = {
  id: "angular-closure",
  group: "Traverse",
  title: "Angular closure & tolerance",
  hint: "Check observed polygon angles (interior, exterior, or deflection) against ±c√n and distribute correction.",
  example: {
    angleType: "interior",
    toleranceConstant: "10",
    angles: "A,89 59 50\nB,90 00 10\nC,90 00 05\nD,89 59 55",
  },
  schema: [
    {
      name: "angleType",
      label: "Angle type",
      type: "select",
      options: [
        ["interior", "Interior angles: (n − 2) × 180°"],
        ["exterior", "Exterior angles: (n + 2) × 180°"],
        ["deflection", "Deflection angles: ±360°"],
      ],
    },
    { name: "toleranceConstant", label: "Tolerance constant c (arcseconds, ±c√n)", type: "number" },
    { name: "angles", label: "Angles: station, angle (one per line)", type: "textarea" },
  ],
  csvImport: {
    targetField: "angles",
    targetLabel: "Observed traverse angles",
    placeholder: "station,angle\nA,89 59 50",
    columns: [
      { key: "station", label: "Station", required: false, defaultValue: "S", aliases: ["stn", "point", "station"] },
      { key: "angle", label: "Angle", required: true, aliases: ["observed", "ang", "angle"] },
    ],
  },
  render: (renderField) => angularClosureCalculator.schema.map(renderField).join(""),
  compute: (input) => adjustInteriorAngles(parseAngles(input.angles), input.toleranceConstant, input.angleType),
  summary: (result, fmt) => [
    ["Observed sum", `${fmt.formatNumber(result.observedDegrees)}° (${result.observedDms})`],
    ["Expected sum", `${fmt.formatNumber(result.expectedDegrees)}° (${result.expectedDms})`],
    ["Angular misclosure", `${fmt.formatNumber(result.misclosureArcseconds)}″`],
    ["Correction per station", `${fmt.formatNumber(result.correctionPerAngleArcseconds)}″`],
    ["Allowed tolerance", `±${fmt.formatNumber(result.toleranceArcseconds)}″`],
    ["Tolerance check", result.passesTolerance ? "Passes" : "Fails"],
  ],
  working: (result) => [
    `Angle mode: ${result.angleType}; expected sum = ${result.expectedDms}.`,
    `Observed sum = ${result.observedDms}; misclosure = ${result.misclosureArcseconds.toFixed(2)}″.`,
    `Allowable misclosure = ±c√n = ±${result.toleranceArcseconds.toFixed(2)}″ (${result.passesTolerance ? "Passes" : "Fails"}).`,
    `Uniform correction per angle = ${result.correctionPerAngleArcseconds.toFixed(2)}″.`,
  ],
  table: {
    title: "Adjusted angles",
    columns: [
      ["station", "Station"],
      ["observedDms", "Observed (DMS)"],
      ["observedDegrees", "Observed (°)"],
      ["correctionArcseconds", "Correction (″)"],
      ["adjustedDms", "Adjusted (DMS)"],
      ["adjustedDegrees", "Adjusted (°)"],
    ],
    totals: (result) => ({
      station: "Totals",
      observedDegrees: result.observedDegrees,
      correctionArcseconds: -result.misclosureArcseconds,
      adjustedDegrees: result.expectedDegrees,
    }),
  },
};
