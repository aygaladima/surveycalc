import { curvatureAndRefraction, inaccessibleObjectHeight, trigonometricLevelling } from "../lib/levelling-extras.js";

export const trigCurvatureCalculator = {
  id: "trig-curvature",
  group: "Levelling and heights",
  title: "Curvature, refraction & trig heights",
  hint: "Compute curvature/refraction & horizon distance, single/reciprocal trigonometric heights, or height of an inaccessible object.",
  example: {
    mode: "trig-single",
    v1: "125.400",
    v2: "8 24 30",
    v3: "100.000",
    v4: "1.520",
    v5: "1.650",
    v6: "",
    v7: "6371000",
    v8: "0.13",
  },
  schema: [
    {
      name: "mode",
      label: "Calculation mode",
      type: "select",
      options: [
        ["trig-single", "Single-sight trigonometric height (vertical angle)"],
        ["trig-zenith", "Single-sight trigonometric height (zenith angle)"],
        ["trig-reciprocal", "Reciprocal trigonometric height"],
        ["curvature", "Curvature, refraction & distance to horizon"],
        ["inaccessible", "Height of inaccessible object (two vertical angles)"],
      ],
    },
    { name: "v1", label: "Slope distance (or Horizontal distance / Base b)", type: "number" },
    { name: "v2", label: "Vertical/Zenith angle 1 (or Observer height m for horizon)", type: "text", optional: true },
    { name: "v3", label: "Station RL (m)", type: "number", optional: true },
    { name: "v4", label: "Instrument height hi (or BM staff reading, m)", type: "number", optional: true },
    { name: "v5", label: "Target height ht (or hi for inaccessible, m)", type: "number", optional: true },
    { name: "v6", label: "Reverse angle / Elevation angle 2", type: "text", optional: true },
    { name: "v7", label: "Mean Earth radius R (m, default 6371000)", type: "number", optional: true },
    { name: "v8", label: "Refraction coefficient k (default 0.13)", type: "number", optional: true },
  ],
  render: (renderField) => trigCurvatureCalculator.schema.map(renderField).join(""),
  compute: (input) => {
    const r = input.v7 || 6371000;
    const k = input.v8 === "" ? 0.13 : input.v8;
    if (input.mode === "curvature") {
      return {
        mode: "curvature",
        ...curvatureAndRefraction({ distanceM: input.v1, earthRadiusM: r, refractionK: k, observerHeightM: input.v2 }),
      };
    }
    if (input.mode === "inaccessible") {
      return {
        mode: "inaccessible",
        ...inaccessibleObjectHeight({
          baseLength: input.v1, angle1: input.v2, angle2: input.v6,
          station1RL: input.v3 || 0, staffOnBM: input.v4 || 0, instrumentHeight1: input.v5 || 0,
        }),
      };
    }
    return {
      mode: input.mode,
      ...trigonometricLevelling({
        mode: input.mode === "trig-reciprocal" ? "reciprocal" : "single",
        stationRL: input.v3 || 0,
        instrumentHeight: input.v4 || 0,
        targetHeight: input.v5 || 0,
        slopeDistance: input.v1,
        angleInput: input.v2,
        angleKind: input.mode === "trig-zenith" ? "zenith" : "vertical",
        earthRadiusM: r,
        refractionK: k,
        reverseAngleInput: input.v6,
        reverseInstrumentHeight: input.v4 || 0,
        reverseTargetHeight: input.v5 || 0,
      }),
    };
  },
  summary: (result, fmt) => {
    if (result.mode === "curvature") {
      return [
        ["Curvature (c = d²/2R)", fmt.formatLength(result.curvature)],
        ["Refraction (r = k·c)", fmt.formatLength(result.refraction)],
        ["Combined (c − r)", fmt.formatLength(result.combinedCorrection)],
        ...(result.horizonDistanceM !== null ? [["Distance to horizon", fmt.formatLength(result.horizonDistanceM)]] : []),
      ];
    }
    if (result.mode === "inaccessible") {
      return [
        ["Horizontal dist. from near stn", fmt.formatLength(result.horizontalDistanceFromNear)],
        ["Height above instrument axis", fmt.formatLength(result.heightAboveAxis)],
        ["Top reduced level", fmt.formatLength(result.topRL)],
      ];
    }
    return [
      ["Horizontal distance", fmt.formatLength(result.horizontalDistance)],
      ["Curvature & refraction", fmt.formatLength(result.curvatureRefraction)],
      ["Height difference (ΔH)", fmt.formatLength(result.deltaH)],
      ["Target RL", fmt.formatLength(result.targetRL)],
    ];
  },
  working: (result) => {
    if (result.mode === "curvature") {
      return [
        `c = d² / (2R) = ${result.curvature.toFixed(5)} m`,
        `r = k × c = ${result.refractionK} × ${result.curvature.toFixed(5)} = ${result.refraction.toFixed(5)} m`,
        `Combined (c − r) = ${result.combinedCorrection.toFixed(5)} m`,
      ];
    }
    if (result.mode === "inaccessible") {
      return [
        `d₁ = b × tan(α₂) ÷ |tan(α₁) − tan(α₂)| = ${result.horizontalDistanceFromNear.toFixed(4)} m`,
        `H = d₁ × tan(α₁) = ${result.heightAboveAxis.toFixed(4)} m; Top RL = ${result.topRL.toFixed(4)} m`,
      ];
    }
    return [
      `Horizontal distance D = S cos(α) = ${result.horizontalDistance.toFixed(4)} m`,
      `Curvature & refraction = (1 − k) D² / (2R) = ${result.curvatureRefraction.toFixed(5)} m`,
      `ΔH = ${result.deltaH.toFixed(4)} m → Target RL = ${result.targetRL.toFixed(4)} m`,
    ];
  },
};
