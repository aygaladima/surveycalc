import { angleSummary, computeAngleArithmetic, parseAngleByUnit } from "../lib/angles.js";

export const angleArithmeticCalculator = {
  id: "angle-arithmetic",
  group: "Basics and units",
  title: "Angle arithmetic, means & bearings",
  hint: "Convert DMS, decimal degrees, gon, radians and mils; compute forward/back bearings and angle sums or means.",
  example: {
    mode: "mean",
    inputUnit: "dms",
    angles: "45 30 12\n45 30 16\n45 30 14\n45 30 18",
  },
  schema: [
    {
      name: "mode",
      label: "Operation",
      type: "select",
      options: [
        ["mean", "Arithmetic mean (with residuals & std dev)"],
        ["circular-mean", "Circular mean (for bearings near 0°/360°)"],
        ["sum", "Sum of angles"],
        ["difference", "Sequential difference (A − B − …)"],
        ["convert", "Convert single angle / bearing"],
      ],
    },
    {
      name: "inputUnit",
      label: "Input angle format",
      type: "select",
      options: [
        ["dms", "DMS or decimal degrees"],
        ["gon", "Gradians (gon)"],
        ["radians", "Radians"],
        ["mils", "NATO mils (6400)"],
      ],
    },
    { name: "angles", label: "Angles (one per line)", type: "textarea" },
  ],
  render: (renderField) => angleArithmeticCalculator.schema.map(renderField).join(""),
  compute: (input) => {
    const lines = String(input.angles || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) throw new Error("Enter at least one angle.");
    if (input.inputUnit && input.inputUnit !== "dms") {
      const converted = lines.map((l) => (parseAngleByUnit(l, input.inputUnit) * 180) / Math.PI).join("\n");
      if (input.mode === "convert") {
        const rad = parseAngleByUnit(lines[0], input.inputUnit);
        return { mode: "convert", count: 1, resultRadians: rad, ...angleSummary(rad), stdDevArcsec: 0, stdErrArcsec: 0, rows: [] };
      }
      return computeAngleArithmetic(converted, input.mode);
    }
    if (input.mode === "convert") {
      const rad = parseAngleByUnit(lines[0], "dms");
      return { mode: "convert", count: 1, resultRadians: rad, ...angleSummary(rad), stdDevArcsec: 0, stdErrArcsec: 0, rows: [] };
    }
    return computeAngleArithmetic(input.angles, input.mode);
  },
  summary: (result, fmt) => [
    ["Result (DMS)", result.dms],
    ["Result (Decimal °)", `${fmt.formatNumber(result.degrees, 6)}°`],
    ["Result (Gon)", `${fmt.formatNumber(result.gon, 4)} gon`],
    ["Result (Radians)", `${fmt.formatNumber(result.radians, 6)} rad`],
    ["Result (NATO mils)", `${fmt.formatNumber(result.mils, 3)} mils`],
    ["Quadrant bearing", result.quadrantBearing],
    ["Back bearing (DMS)", result.backAzimuthDms],
    ...(result.count > 1 ? [["Std. dev. (s)", `${fmt.formatNumber(result.stdDevArcsec, 2)}″`], ["Std. error (s/√n)", `${fmt.formatNumber(result.stdErrArcsec, 2)}″`]] : []),
  ],
  working: (result) => [
    `Operation: ${result.mode} across ${result.count} observation(s).`,
    `Result = ${result.dms} = ${result.degrees.toFixed(6)}° = ${result.gon.toFixed(5)} gon = ${result.radians.toFixed(7)} rad`,
    `Back bearing = (normalized azimuth + 180°) mod 360° = ${result.backAzimuthDms}`,
  ],
  table: {
    title: "Observations & residuals from mean",
    columns: [["index", "#", "int"], ["input", "Input"], ["dms", "DMS"], ["gon", "Gon"], ["residualArcsec", "Residual (″)"]],
  },
};
