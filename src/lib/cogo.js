import { formatQuadrantBearing, parseBearing } from "./angles.js";

export function joinPolar({ northing, easting, bearing, distance }) {
  const n = Number(northing);
  const e = Number(easting);
  const length = Number(distance);
  if (![n, e, length].every(Number.isFinite)) throw new Error("Coordinates and distance must be valid numbers.");
  if (length < 0) throw new Error("Distance cannot be negative.");

  const azimuth = parseBearing(bearing);
  const deltaN = length * Math.cos(azimuth);
  const deltaE = length * Math.sin(azimuth);
  return {
    start: { northing: n, easting: e },
    bearingRadians: azimuth,
    bearingDegrees: (azimuth * 180) / Math.PI,
    quadrantBearing: formatQuadrantBearing(azimuth),
    distance: length,
    deltaN,
    deltaE,
    end: { northing: n + deltaN, easting: e + deltaE },
  };
}

export function parseLines(text, label) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) throw new Error(`Enter at least one ${label} line.`);
  return lines;
}
