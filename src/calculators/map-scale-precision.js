import { computeMapScale, evaluatePrecision } from "../lib/units.js";

export const mapScalePrecisionCalculator = {
  id: "map-scale-precision",
  group: "Basics and units",
  title: "Map scale & precision ratio",
  hint: "Convert map and ground distances/areas from representative fraction, and check linear precision 1:n and ppm.",
  example: {
    scaleDenominator: "2500",
    mapDistanceMm: "42.5",
    groundDistanceM: "250",
    mapAreaCm2: "16",
    groundAreaM2: "",
    misclosure: "0.035",
    traverseLength: "420.5",
    minRatio: "5000",
  },
  schema: [
    { name: "scaleDenominator", label: "Scale denominator N (for 1 : N)", type: "number" },
    { name: "mapDistanceMm", label: "Map distance (mm)", type: "number", optional: true },
    { name: "groundDistanceM", label: "Ground distance (m)", type: "number", optional: true },
    { name: "mapAreaCm2", label: "Map area (cm²)", type: "number", optional: true },
    { name: "groundAreaM2", label: "Ground area (m²)", type: "number", optional: true },
    { name: "misclosure", label: "Linear misclosure (m)", type: "number", optional: true },
    { name: "traverseLength", label: "Total survey distance (m)", type: "number", optional: true },
    { name: "minRatio", label: "Required precision denominator (1 : N)", type: "number", optional: true },
  ],
  render: (renderField) => mapScalePrecisionCalculator.schema.map(renderField).join(""),
  compute: (input) => {
    const scale = computeMapScale(input);
    const hasPrec = String(input.misclosure || "").trim() !== "" && String(input.traverseLength || "").trim() !== "";
    const precision = hasPrec
      ? evaluatePrecision({ misclosure: input.misclosure, distance: input.traverseLength, minRatio: input.minRatio })
      : null;
    return { scale, precision };
  },
  summary: (result, fmt) => [
    ["Representative fraction", result.scale.representativeFraction],
    ["Ground per 1 cm on map", fmt.formatLength(result.scale.mPerCm)],
    ...(result.scale.computedGroundFromMapM !== null ? [["Ground dist. from map", fmt.formatLength(result.scale.computedGroundFromMapM)]] : []),
    ...(result.scale.computedMapFromGroundMm !== null ? [["Map dist. from ground", `${fmt.formatNumber(result.scale.computedMapFromGroundMm)} mm`]] : []),
    ...(result.scale.computedGroundAreaFromMapM2 !== null ? [["Ground area from map", `${fmt.formatNumber(result.scale.computedGroundAreaFromMapM2)} m² (${fmt.formatNumber(result.scale.computedGroundAreaFromMapHa, 4)} ha)`]] : []),
    ...(result.scale.computedMapAreaFromGroundCm2 !== null ? [["Map area from ground", `${fmt.formatNumber(result.scale.computedMapAreaFromGroundCm2)} cm²`]] : []),
    ...(result.precision ? [
      ["Relative precision", `1 : ${fmt.formatNumber(result.precision.ratio, 0)} (${fmt.formatNumber(result.precision.ppm, 1)} ppm)`],
      ...(result.precision.passes !== null ? [["Precision check", result.precision.passes ? "Passes" : "Fails"]] : []),
    ] : []),
  ],
  working: (result) => [
    `RF = 1 : ${result.scale.scaleDenominator}; Ground length = Map length × ${result.scale.scaleDenominator}.`,
    `Ground area = Map area × (${result.scale.scaleDenominator})².`,
    ...(result.precision
      ? [`Relative precision = Distance ÷ Misclosure = ${result.precision.distance} ÷ ${result.precision.misclosure} = 1 : ${result.precision.ratio.toFixed(1)} (${result.precision.ppm.toFixed(2)} ppm).`]
      : []),
  ],
};
