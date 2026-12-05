import { adjustTransit } from "../lib/traverse.js";
import { parseLegs } from "./parse-legs.js";
import { renderPlanSvg } from "../ui/svg.js";

export const transitCalculator = {
  id: "transit",
  group: "Traverse",
  title: "Transit traverse",
  hint: "Balance a closed traverse in proportion to absolute latitude and departure.",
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
  csvImport: {
    targetField: "legs",
    targetLabel: "Traverse legs",
    placeholder: "station,bearing,distance\nA,90 00 00,100.02",
    columns: [
      { key: "station", label: "Station", required: false, defaultValue: "S", aliases: ["stn", "point", "station"] },
      { key: "bearing", label: "Bearing", required: true, aliases: ["azimuth", "brg", "bearing"] },
      { key: "distance", label: "Distance (m)", required: true, aliases: ["dist", "length", "distance"] },
    ],
  },
  render: (renderField) => transitCalculator.schema.map(renderField).join(""),
  compute: (input) => adjustTransit({ ...input, legs: parseLegs(input.legs) }),
  summary: (result, fmt) => [
    ["Perimeter", fmt.formatLength(result.perimeter)],
    ["Northing misclosure", fmt.formatLength(result.misclosureN)],
    ["Easting misclosure", fmt.formatLength(result.misclosureE)],
    ["Closing error", fmt.formatLength(result.closingError)],
    ["Relative precision", `1 : ${fmt.formatNumber(result.precisionRatio, 0)}`],
    ["Adjusted close error", `${fmt.formatLength(result.closure.northing)} N, ${fmt.formatLength(result.closure.easting)} E`],
  ],
  svg: (result) => renderPlanSvg({
    title: "Adjusted Transit traverse",
    polygons: [{ points: [result.start, ...result.rows] }],
    points: [
      { ...result.start, label: "Start", fixed: true },
      ...result.rows.map((r) => ({ easting: r.easting, northing: r.northing, label: r.station })),
    ],
  }),
  working: (result) => [
    `ΣΔN = ${result.misclosureN} m; ΣΔE = ${result.misclosureE} m`,
    `Closing error = √(ΣΔN² + ΣΔE²) = ${result.closingError} m`,
    `Perimeter = ${result.perimeter} m; relative precision = 1 : ${result.precisionRatio}`,
    "Transit corrections scale by |ΔN| ÷ Σ|ΔN| and |ΔE| ÷ Σ|ΔE|.",
  ],
  table: {
    title: "Adjusted traverse (Transit)",
    columns: [
      ["station", "Station"], ["quadrantBearing", "Bearing"], ["distance", "Distance", "length"],
      ["latitude", "ΔN", "length"], ["departure", "ΔE", "length"], ["correctionN", "Corr. N", "length"],
      ["correctionE", "Corr. E", "length"], ["northing", "Adjusted N", "length"], ["easting", "Adjusted E", "length"],
    ],
    totals: (result) => ({
      station: "Totals",
      distance: result.perimeter,
      latitude: result.misclosureN,
      departure: result.misclosureE,
      correctionN: -result.misclosureN,
      correctionE: -result.misclosureE,
    }),
  },
};
