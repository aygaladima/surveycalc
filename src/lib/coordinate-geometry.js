import { backBearing, formatDMS, formatQuadrantBearing, normalizeRadians, quadrantName } from "./angles.js";

const RAD_TO_DEG = 180 / Math.PI;

export function coordinateGeometry(points) {
  if (!Array.isArray(points) || points.length < 2) {
    throw new Error("Enter at least two points.");
  }

  const normalized = points.map((point, index) => {
    const easting = Number(point.easting);
    const northing = Number(point.northing);
    if (!Number.isFinite(easting) || !Number.isFinite(northing)) {
      throw new Error(`Point ${index + 1} needs valid easting and northing coordinates.`);
    }
    return { name: point.name || `P${index + 1}`, easting, northing };
  });

  const rows = [];
  let totalDistance = 0;

  for (let i = 0; i < normalized.length - 1; i += 1) {
    const from = normalized[i];
    const to = normalized[i + 1];
    const deltaE = to.easting - from.easting;
    const deltaN = to.northing - from.northing;
    const distance = Math.hypot(deltaE, deltaN);
    if (distance === 0) {
      throw new Error(`Points ${from.name} and ${to.name} have identical coordinates.`);
    }
    const azimuth = normalizeRadians(Math.atan2(deltaE, deltaN));
    const back = backBearing(azimuth);
    totalDistance += distance;

    rows.push({
      from: from.name,
      to: to.name,
      fromEasting: from.easting,
      fromNorthing: from.northing,
      toEasting: to.easting,
      toNorthing: to.northing,
      deltaN,
      deltaE,
      distance,
      azimuthRadians: azimuth,
      azimuthDegrees: azimuth * RAD_TO_DEG,
      bearingDms: formatDMS(azimuth, 2),
      quadrantBearing: formatQuadrantBearing(azimuth),
      quadrant: quadrantName(azimuth),
      backAzimuthDms: formatDMS(back, 2),
    });
  }

  return { points: normalized, rows, totalDistance };
}
