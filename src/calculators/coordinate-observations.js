import { coordinateGeometry } from "../lib/coordinate-geometry.js";

function parsePoints(text) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error("Enter at least two coordinate points.");
  return lines.map((line, index) => {
    const columns = line.includes(",") ? line.split(",").map((part) => part.trim()) : line.split(/\s+/);
    if (columns.length < 2) throw new Error(`Point row ${index + 1} needs easting and northing.`);
    return columns.length >= 3
      ? { name: columns[0], easting: columns[1], northing: columns[2] }
      : { name: `P${index + 1}`, easting: columns[0], northing: columns[1] };
  });
}

export const coordinateObservationsCalculator = {
  id: "coordinate-observations",
  group: "Coordinate geometry",
  title: "Coordinate observations",
  hint: "Compute distance, whole-circle azimuth, quadrant bearing, latitude, and departure between successive points.",
  example: { points: "A,1000,1000\nB,1085.4,1070.2\nC,1120,990" },
  schema: [{ name: "points", label: "Points: name, easting, northing (one per line)", type: "textarea" }],
  render: (renderField) => coordinateObservationsCalculator.schema.map(renderField).join(""),
  compute: (input) => coordinateGeometry(parsePoints(input.points)),
  working: (result) => result.rows.map((row) =>
    `${row.from} → ${row.to}: ΔN = ${row.deltaN} m; ΔE = ${row.deltaE} m; distance = √(ΔN² + ΔE²) = ${row.distance} m; azimuth = ${row.azimuthDegrees}° (${row.quadrantBearing}).`,
  ),
  table: {
    title: "Coordinate differences",
    columns: [["from", "From"], ["to", "To"], ["deltaN", "ΔN (m)"], ["deltaE", "ΔE (m)"], ["azimuthDegrees", "Azimuth (°)"], ["quadrantBearing", "Quadrant bearing"], ["distance", "Distance (m)"]],
    totals: (result) => ({ from: "Totals", distance: result.totalDistance }),
  },
};
