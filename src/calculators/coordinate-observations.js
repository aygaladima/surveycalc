import { coordinateGeometry } from "../lib/coordinate-geometry.js";
import { joinPolar } from "../lib/cogo.js";
import { renderPlanSvg } from "../ui/svg.js";

function parsePoints(text) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error("Enter at least two points.");
  return lines.map((line, index) => {
    const columns = line.includes(",") ? line.split(",").map((part) => part.trim()) : line.split(/\s+/);
    if (columns.length < 2) throw new Error(`Row ${index + 1} needs easting and northing.`);
    const [name, easting, northing] = columns.length >= 3 ? columns : [`P${index + 1}`, columns[0], columns[1]];
    return { name, easting, northing };
  });
}

function parsePolarLegs(text, startN, startE) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) throw new Error("Enter at least one bearing and distance row.");
  let curN = Number(startN);
  let curE = Number(startE);
  if (!Number.isFinite(curN) || !Number.isFinite(curE)) {
    throw new Error("Start northing and easting must be valid numbers.");
  }
  const points = [{ name: "Start", easting: curE, northing: curN }];
  lines.forEach((line, index) => {
    const cols = line.split(",").map((p) => p.trim());
    if (cols.length < 2) throw new Error(`Polar row ${index + 1} needs station, bearing, distance (or bearing, distance).`);
    const [name, bearing, distance] = cols.length >= 3 ? cols : [`P${index + 1}`, cols[0], cols[1]];
    const jp = joinPolar({ northing: curN, easting: curE, bearing, distance });
    curN = jp.end.northing;
    curE = jp.end.easting;
    points.push({ name, easting: curE, northing: curN });
  });
  return coordinateGeometry(points);
}

export const coordinateObservationsCalculator = {
  id: "coordinate-observations",
  group: "Coordinate geometry",
  title: "Coordinate geometry (joins & polars)",
  hint: "Accept coordinates or bearing-distance legs; inspect ΔE, ΔN, distance, azimuth, quadrant and coordinates.",
  example: {
    mode: "coordinates",
    startNorthing: "1000",
    startEasting: "500",
    points: "A,100.000,200.000\nB,145.500,260.750\nC,210.250,245.000",
  },
  schema: [
    {
      name: "mode",
      label: "Input mode",
      type: "select",
      options: [
        ["coordinates", "Coordinates (point, easting, northing)"],
        ["polar", "Bearing & distance legs (station, bearing, distance)"],
      ],
    },
    { name: "startNorthing", label: "Start northing for polar mode (m)", type: "number", optional: true },
    { name: "startEasting", label: "Start easting for polar mode (m)", type: "number", optional: true },
    { name: "points", label: "Observations (one per line)", type: "textarea" },
  ],
  csvImport: {
    targetField: "points",
    targetLabel: "Coordinate / polar observations",
    placeholder: "name,easting,northing\nA,100,200\nB,145.5,260.75",
    columns: [
      { key: "name", label: "Point / Station", required: false, defaultValue: "P", aliases: ["point", "station", "id", "name"] },
      { key: "col2", label: "Easting or Bearing", required: true, aliases: ["easting", "e", "x", "bearing", "azimuth"] },
      { key: "col3", label: "Northing or Distance", required: true, aliases: ["northing", "n", "y", "distance", "dist"] },
    ],
  },
  render: (renderField) => coordinateObservationsCalculator.schema.map(renderField).join(""),
  compute: (input) => (
    input.mode === "polar"
      ? parsePolarLegs(input.points, input.startNorthing || 0, input.startEasting || 0)
      : coordinateGeometry(parsePoints(input.points))
  ),
  summary: (result, fmt) => [
    ["Legs computed", String(result.rows.length)],
    ["Total distance", fmt.formatLength(result.totalDistance)],
    ["Final station", `${result.points.at(-1).name}: ${fmt.formatLength(result.points.at(-1).easting)} E, ${fmt.formatLength(result.points.at(-1).northing)} N`],
  ],
  svg: (result) => renderPlanSvg({
    title: "Coordinate geometry traverse line",
    points: result.points.map((p, i) => ({ ...p, label: p.name, fixed: i === 0 })),
    lines: result.rows.map((r) => ({
      from: { easting: r.fromEasting, northing: r.fromNorthing },
      to: { easting: r.toEasting, northing: r.toNorthing },
      label: `${r.distance.toFixed(1)} m`,
    })),
  }),
  working: (result) => result.rows.map((row) =>
    `${row.from} → ${row.to}: ΔE = ${row.deltaE.toFixed(4)} m, ΔN = ${row.deltaN.toFixed(4)} m, D = ${row.distance.toFixed(4)} m, WCB = ${row.bearingDms} (${row.azimuthDegrees.toFixed(4)}°), ${row.quadrant}, Quad = ${row.quadrantBearing}`,
  ),
  table: {
    title: "Coordinate joins & bearings",
    columns: [
      ["from", "From"],
      ["to", "To"],
      ["deltaE", "ΔE", "length"],
      ["deltaN", "ΔN", "length"],
      ["distance", "Distance", "length"],
      ["bearingDms", "WCB (DMS)"],
      ["quadrantBearing", "Quad. bearing"],
      ["quadrant", "Quadrant"],
      ["toEasting", "To E", "length"],
      ["toNorthing", "To N", "length"],
    ],
    totals: (result) => ({ from: "Total", distance: result.totalDistance }),
  },
};
