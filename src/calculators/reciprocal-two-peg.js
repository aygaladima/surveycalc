import { reciprocalLevelling, twoPegTest } from "../lib/levelling-extras.js";

export const reciprocalTwoPegCalculator = {
  id: "reciprocal-two-peg",
  group: "Levelling and heights",
  title: "Reciprocal levelling & two-peg test",
  hint: "Eliminate collimation, curvature and refraction by reciprocal sights, or determine level collimation error via two-peg test.",
  example: {
    mode: "two-peg",
    v1: "60",
    v2: "5",
    v3: "1.425",
    v4: "1.685",
    v5: "1.512",
    v6: "1.790",
    rlA: "100.000",
  },
  schema: [
    {
      name: "mode",
      label: "Method",
      type: "select",
      options: [
        ["two-peg", "Two-peg collimation test"],
        ["reciprocal", "Reciprocal levelling across river / obstacle"],
      ],
    },
    { name: "v1", label: "Peg spacing D (m, two-peg only)", type: "number", optional: true },
    { name: "v2", label: "Setup 2 offset outside A (m, two-peg only)", type: "number", optional: true },
    { name: "v3", label: "Reading on A from setup 1 (m)", type: "number" },
    { name: "v4", label: "Reading on B from setup 1 (m)", type: "number" },
    { name: "v5", label: "Reading on A from setup 2 (m)", type: "number" },
    { name: "v6", label: "Reading on B from setup 2 (m)", type: "number" },
    { name: "rlA", label: "Known RL of A (m, for reciprocal)", type: "number", optional: true },
  ],
  render: (renderField) => reciprocalTwoPegCalculator.schema.map(renderField).join(""),
  compute: (input) => {
    if (input.mode === "reciprocal") {
      return {
        mode: "reciprocal",
        ...reciprocalLevelling({
          aFromA: input.v3, bFromA: input.v4, aFromB: input.v5, bFromB: input.v6, rlA: input.rlA || 0,
        }),
      };
    }
    return {
      mode: "two-peg",
      ...twoPegTest({
        distAB: input.v1, distOffsetA: input.v2 || 0,
        a1: input.v3, b1: input.v4, a2: input.v5, b2: input.v6,
      }),
    };
  },
  summary: (result, fmt) => result.mode === "reciprocal"
    ? [
        ["True height diff (A→B)", fmt.formatLength(result.trueHeightDifference)],
        ["RL of station B", fmt.formatLength(result.rlB)],
        ["Apparent ΔH from A", fmt.formatLength(result.diffFromA)],
        ["Apparent ΔH from B", fmt.formatLength(result.diffFromB)],
        ["Combined error (e)", fmt.formatLength(result.combinedError)],
      ]
    : [
        ["True ΔH (A − B)", fmt.formatLength(result.trueHeightDiff)],
        ["Apparent ΔH (setup 2)", fmt.formatLength(result.apparentHeightDiff2)],
        ["Collimation error over D", fmt.formatLength(result.collimationErrorOverD)],
        ["Collimation slope", `${fmt.formatNumber(result.collimationErrorMmPer100m, 2)} mm / 100 m`],
        ["Collimation angle", `${fmt.formatNumber(result.collimationAngleArcsec, 2)}″`],
        ["Line of sight", result.tiltDirection],
        ["Corrected reading on B", fmt.formatLength(result.correctedB2)],
      ],
  working: (result) => result.mode === "reciprocal"
    ? [
        `ΔH₁ = a₁ − b₁ = ${result.diffFromA.toFixed(4)} m; ΔH₂ = a₂ − b₂ = ${result.diffFromB.toFixed(4)} m`,
        `True ΔH = (ΔH₁ + ΔH₂) / 2 = ${result.trueHeightDifference.toFixed(4)} m`,
        `RL(B) = RL(A) + ΔH = ${result.rlB.toFixed(4)} m`,
      ]
    : [
        `Setup 1 (midpoint): True ΔH = a₁ − b₁ = ${result.trueHeightDiff.toFixed(4)} m`,
        `Setup 2: Apparent ΔH₂ = a₂ − b₂ = ${result.apparentHeightDiff2.toFixed(4)} m`,
        `Collimation error over D = ΔH₂ − ΔH₁ = ${result.collimationErrorOverD.toFixed(4)} m (${result.collimationErrorMmPer100m.toFixed(2)} mm per 100 m, ${result.collimationAngleArcsec.toFixed(2)}″)`,
      ],
};
