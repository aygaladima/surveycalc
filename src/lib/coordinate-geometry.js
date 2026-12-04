import { formatQuadrantBearing } from "./angles.js";

export function coordinateGeometry(points) {
  if (!Array.isArray(points) || points.length < 2) throw new Error("Enter at least two coordinate points.");
  const normalized = points.map((point, index) => {
    const northing = Number(point.northing);
    const easting = Number(point.easting);
    if (![northing, easting].every(Number.isFinite)) throw new Error(`Point ${index + 1} has invalid coordinates.`);
    return { name: point.name || `P${index + 1}`, northing, easting };
  });
  const rows = normalized.slice(1).map((point, index) => {
    const from = normalized[index];
    const deltaN = point.northing - from.northing;
    const deltaE = point.easting - from.easting;
    const distance = Math.hypot(deltaN, deltaE);
    if (distance === 0) throw new Error(`${from.name} and ${point.name} have identical coordinates.`);
    const azimuth = (Math.atan2(deltaE, deltaN) + 2 * Math.PI) % (2 * Math.PI);
    return {
      from: from.name,
      to: point.name,
      deltaN,
      deltaE,
      distance,
      azimuthRadians: azimuth,
      azimuthDegrees: (azimuth * 180) / Math.PI,
      quadrantBearing: formatQuadrantBearing(azimuth),
    };
  });
  return { rows, totalDistance: rows.reduce((sum, row) => sum + row.distance, 0) };
}
