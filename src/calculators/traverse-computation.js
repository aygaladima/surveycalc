import { computeFullTraverse } from "../lib/traverse.js";
import { renderPlanSvg } from "../ui/svg.js";

function parseObservations(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error("Enter at least two traverse rows.");
  return lines.map((line, i) => {
    const cols = line.split(",").map((p) => p.trim());
    if (cols.length < 3) throw new Error(`Row ${i + 1} needs station, angle/bearing, distance.`);
    return { station: cols[0], observation: cols[1], distance: cols[2] };
  });
}

export const traverseComputationCalculator = {
  id: "traverse-computation",
  group: "Traverse",
  title: "Traverse computation & adjustment",
  hint: "Full closed-loop, closed-link, or open traverse with angular ±c√n check, Bowditch, Transit and Crandall adjustments, CSV import, and area.",
  example: {
    traverseType: "closed-loop",
    angleMode: "interior",
    adjustmentMethod: "compare",
    startN: "1000.000",
    startE: "1000.000",
    endN: "",
    endE: "",
    startBearing: "90 00 00",
    closingBearing: "",
    toleranceC: "20",
    observations: "A,89 59 50,100.02\nB,90 00 10,99.98\nC,90 00 05,100.01\nD,89 59 55,100.00",
  },
  schema: [
    {
      name: "traverseType",
      label: "Traverse type",
      type: "select",
      options: [
        ["closed-loop", "Closed loop"],
        ["closed-link", "Closed link (between known stations)"],
        ["open", "Open traverse (unadjusted)"],
      ],
    },
    {
      name: "angleMode",
      label: "Angle / bearing input",
      type: "select",
      options: [
        ["bearing", "Direct bearings / azimuths"],
        ["interior", "Interior angles (polygon)"],
        ["exterior", "Exterior angles (polygon)"],
        ["deflection", "Deflection angles (+R / −L)"],
      ],
    },
    {
      name: "adjustmentMethod",
      label: "Adjustment method",
      type: "select",
      options: [
        ["compare", "Bowditch + Transit comparison"],
        ["bowditch", "Bowditch (compass rule)"],
        ["transit", "Transit rule"],
        ["crandall", "Crandall rule (bearings fixed)"],
      ],
    },
    { name: "toleranceC", label: "Angular tolerance constant c (″, ±c√n)", type: "number", optional: true },
    { name: "startN", label: "Start northing (m)", type: "number" },
    { name: "startE", label: "Start easting (m)", type: "number" },
    { name: "startBearing", label: "Reference / first leg bearing (if using angles)", type: "text", optional: true },
    { name: "closingBearing", label: "Closing bearing (closed-link with angles)", type: "text", optional: true },
    { name: "endN", label: "Known end northing (m, closed-link)", type: "number", optional: true },
    { name: "endE", label: "Known end easting (m, closed-link)", type: "number", optional: true },
    { name: "observations", label: "Observations: station, angle/bearing, distance (m)", type: "textarea" },
  ],
  csvImport: {
    targetField: "observations",
    targetLabel: "Traverse observations",
    placeholder: "station,angle_or_bearing,distance\nA,89 59 50,100.02",
    columns: [
      { key: "station", label: "Station", required: true, aliases: ["stn", "point", "station"] },
      { key: "observation", label: "Angle or Bearing", required: true, aliases: ["angle", "bearing", "azimuth", "obs"] },
      { key: "distance", label: "Distance (m)", required: true, aliases: ["dist", "length", "distance"] },
    ],
    validateRow: (r) => {
      if (!Number.isFinite(Number(r.distance)) || Number(r.distance) <= 0) throw new Error("Distance must be > 0.");
    },
  },
  render: (renderField) => traverseComputationCalculator.schema.map(renderField).join(""),
  compute: (input) => computeFullTraverse({
    ...input,
    observations: parseObservations(input.observations),
  }),
  summary: (result, fmt) => [
    ["Traverse type", `${result.traverseType} (${result.adjustmentMethod})`],
    ["Perimeter / total length", fmt.formatLength(result.perimeter)],
    ...(result.angularMisclosureArcsec !== null ? [
      ["Angular misclosure", `${fmt.formatNumber(result.angularMisclosureArcsec, 2)}″`],
      ...(result.toleranceArcsec !== null ? [
        ["Angular tolerance (±c√n)", `±${fmt.formatNumber(result.toleranceArcsec, 2)}″`],
        ["Angular check", result.passesAngularTolerance ? "Passes" : "Fails"],
      ] : []),
    ] : []),
    ...(result.closingError !== null ? [
      ["Linear misclosure (ΔN, ΔE)", `${fmt.formatLength(result.misclosureN)}, ${fmt.formatLength(result.misclosureE)}`],
      ["Closing error", fmt.formatLength(result.closingError)],
      ["Relative precision", `1 : ${fmt.formatNumber(result.precisionRatio, 0)}`],
    ] : []),
    ...(result.area !== null ? [
      ["Enclosed area", `${fmt.formatNumber(result.area)} m² (${fmt.formatNumber(result.hectares, 4)} ha)`],
    ] : []),
  ],
  svg: (result) => renderPlanSvg({
    title: `Traverse plan (${result.traverseType})`,
    polygons: result.traverseType === "closed-loop" ? [{ points: [result.start, ...result.rows] }] : [],
    lines: result.traverseType !== "closed-loop"
      ? result.rows.map((r, i) => ({
          from: i === 0 ? result.start : result.rows[i - 1],
          to: r,
        }))
      : [],
    points: [
      { ...result.start, label: "Start", fixed: true },
      ...result.rows.map((r) => ({ easting: r.easting, northing: r.northing, label: r.station })),
    ],
  }),
  working: (result) => [
    ...(result.angularMisclosureArcsec !== null
      ? [`Angular misclosure = ${result.angularMisclosureArcsec.toFixed(2)}″${result.toleranceArcsec !== null ? ` vs ±${result.toleranceArcsec.toFixed(2)}″ (${result.passesAngularTolerance ? "Passes" : "Fails"})` : ""}`]
      : ["Bearings entered directly; no angular closure applied."]),
    ...(result.closingError !== null
      ? [
          `ΣΔN misclosure = ${result.misclosureN.toFixed(4)} m; ΣΔE misclosure = ${result.misclosureE.toFixed(4)} m`,
          `Linear closing error = ${result.closingError.toFixed(4)} m; Precision = 1 : ${result.precisionRatio.toFixed(0)}`,
        ]
      : ["Open traverse: coordinates propagated without closure adjustment."]),
    ...(result.area !== null ? [`Adjusted enclosed area = ${result.area.toFixed(4)} m² (${result.hectares.toFixed(4)} ha)`] : []),
  ],
  tables: (result) => [
    {
      title: `Adjusted coordinates (${result.adjustmentMethod === "compare" ? "Bowditch" : result.adjustmentMethod})`,
      rowsKey: "rows",
      columns: [
        ["station", "Station"], ["bearingDms", "Corr. Bearing"], ["distance", "Dist.", "length"],
        ["latitude", "ΔN", "length"], ["departure", "ΔE", "length"],
        ["correctionN", "Corr N", "length"], ["correctionE", "Corr E", "length"],
        ["northing", "Adj. N", "length"], ["easting", "Adj. E", "length"],
      ],
      totals: (res) => ({
        station: "Totals",
        distance: res.perimeter,
        latitude: res.misclosureN ?? 0,
        departure: res.misclosureE ?? 0,
        correctionN: res.misclosureN ? -res.misclosureN : 0,
        correctionE: res.misclosureE ? -res.misclosureE : 0,
      }),
    },
    ...(result.transitComparisonRows
      ? [{
          title: "Transit rule comparison",
          rowsKey: "transitComparisonRows",
          columns: [
            ["station", "Station"], ["correctionN", "Transit Corr N", "length"],
            ["correctionE", "Transit Corr E", "length"], ["northing", "Transit N", "length"], ["easting", "Transit E", "length"],
          ],
        }]
      : []),
  ],
};
