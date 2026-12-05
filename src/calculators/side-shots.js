import { computeSideShots } from "../lib/traverse.js";
import { renderPlanSvg } from "../ui/svg.js";

function parseShots(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lines.map((line, i) => {
    const cols = line.split(",").map((p) => p.trim());
    if (cols.length < 3) throw new Error(`Side shot ${i + 1} needs target, angle/bearing, distance.`);
    return { target: cols[0], angle: cols[1], distance: cols[2] };
  });
}

export const sideShotsCalculator = {
  id: "side-shots",
  group: "Traverse",
  title: "Side shots & radiation",
  hint: "Compute detail-point coordinates radiating from an occupied station by direct bearing or backsight + clockwise angle.",
  example: {
    observationMode: "angle",
    stationN: "1000.000",
    stationE: "500.000",
    backsightBearing: "0 00 00",
    shots: "Corner1,45 15 00,32.50\nTree2,118 40 20,24.80\nFence3,235 10 00,41.20",
  },
  schema: [
    {
      name: "observationMode",
      label: "Angle mode",
      type: "select",
      options: [
        ["angle", "Clockwise angle from backsight bearing"],
        ["bearing", "Direct bearing / azimuth"],
      ],
    },
    { name: "stationN", label: "Occupied station northing (m)", type: "number" },
    { name: "stationE", label: "Occupied station easting (m)", type: "number" },
    { name: "backsightBearing", label: "Backsight bearing (if using angles)", type: "text", optional: true },
    { name: "shots", label: "Shots: target, angle/bearing, distance (m)", type: "textarea" },
  ],
  render: (renderField) => sideShotsCalculator.schema.map(renderField).join(""),
  compute: (input) => computeSideShots({ ...input, shots: parseShots(input.shots) }),
  summary: (result, fmt) => [
    ["Occupied station", `${fmt.formatLength(result.occupied.easting)} E, ${fmt.formatLength(result.occupied.northing)} N`],
    ["Side shots computed", String(result.rows.length)],
  ],
  svg: (result) => renderPlanSvg({
    title: "Side shots & radiation from occupied station",
    points: [
      { ...result.occupied, label: "Stn", fixed: true },
      ...result.rows.map((r) => ({ easting: r.easting, northing: r.northing, label: r.target })),
    ],
    lines: result.rows.map((r) => ({ from: result.occupied, to: r, dashed: true })),
  }),
  working: (result) => result.rows.map((r) =>
    `${r.target}: Azimuth = ${r.bearingDms}, ΔN = ${r.deltaN.toFixed(4)} m, ΔE = ${r.deltaE.toFixed(4)} m → (${r.easting.toFixed(4)} E, ${r.northing.toFixed(4)} N)`,
  ),
  table: {
    title: "Radiated point coordinates",
    columns: [
      ["target", "Target"], ["bearingDms", "Bearing"], ["distance", "Distance", "length"],
      ["deltaN", "ΔN", "length"], ["deltaE", "ΔE", "length"], ["northing", "Northing", "length"], ["easting", "Easting", "length"],
    ],
  },
};
