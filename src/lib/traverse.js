import { formatQuadrantBearing, parseBearing } from "./angles.js";

export function adjustBowditch({ northing, easting, legs }) {
  const startN = Number(northing);
  const startE = Number(easting);
  if (![startN, startE].every(Number.isFinite)) throw new Error("Start coordinates must be valid numbers.");
  if (!Array.isArray(legs) || legs.length < 3) throw new Error("Enter at least three traverse legs.");

  const rows = legs.map((leg, index) => {
    const distance = Number(leg.distance);
    if (!Number.isFinite(distance) || distance <= 0) {
      throw new Error(`Leg ${index + 1} distance must be greater than zero.`);
    }
    const azimuth = parseBearing(leg.bearing);
    return {
      station: leg.station || `Leg ${index + 1}`,
      bearing: leg.bearing,
      azimuth,
      distance,
      latitude: distance * Math.cos(azimuth),
      departure: distance * Math.sin(azimuth),
    };
  });

  const perimeter = rows.reduce((sum, row) => sum + row.distance, 0);
  const misclosureN = rows.reduce((sum, row) => sum + row.latitude, 0);
  const misclosureE = rows.reduce((sum, row) => sum + row.departure, 0);
  const closingError = Math.hypot(misclosureN, misclosureE);
  let currentN = startN;
  let currentE = startE;

  const adjustedRows = rows.map((row) => {
    const correctionN = -misclosureN * (row.distance / perimeter);
    const correctionE = -misclosureE * (row.distance / perimeter);
    const adjustedLatitude = row.latitude + correctionN;
    const adjustedDeparture = row.departure + correctionE;
    currentN += adjustedLatitude;
    currentE += adjustedDeparture;
    return {
      ...row,
      quadrantBearing: formatQuadrantBearing(row.azimuth),
      correctionN,
      correctionE,
      adjustedLatitude,
      adjustedDeparture,
      northing: currentN,
      easting: currentE,
    };
  });

  return {
    rows: adjustedRows,
    start: { northing: startN, easting: startE },
    perimeter,
    misclosureN,
    misclosureE,
    closingError,
    precisionRatio: closingError === 0 ? Infinity : perimeter / closingError,
    closure: { northing: currentN, easting: currentE },
  };
}
