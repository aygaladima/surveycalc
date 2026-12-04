import { formatQuadrantBearing, parseBearing } from "./angles.js";

function prepareTraverse(northing, easting, legs) {
  const startN = Number(northing);
  const startE = Number(easting);
  if (![startN, startE].every(Number.isFinite)) throw new Error("Start coordinates must be valid numbers.");
  if (!Array.isArray(legs) || legs.length < 3) throw new Error("Enter at least three traverse legs.");
  return {
    startN,
    startE,
    rows: legs.map((leg, index) => {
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
    }),
  };
}

function adjustedResult(startN, startE, rows, correctionFor) {
  const perimeter = rows.reduce((sum, row) => sum + row.distance, 0);
  const misclosureN = rows.reduce((sum, row) => sum + row.latitude, 0);
  const misclosureE = rows.reduce((sum, row) => sum + row.departure, 0);
  const closingError = Math.hypot(misclosureN, misclosureE);
  let currentN = startN;
  let currentE = startE;
  const adjustedRows = rows.map((row) => {
    const [correctionN, correctionE] = correctionFor(row, rows, perimeter, misclosureN, misclosureE);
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

export function adjustBowditch({ northing, easting, legs }) {
  const { startN, startE, rows } = prepareTraverse(northing, easting, legs);
  return adjustedResult(startN, startE, rows, (row, _, perimeter, misclosureN, misclosureE) => [
    -misclosureN * (row.distance / perimeter),
    -misclosureE * (row.distance / perimeter),
  ]);
}

export function adjustTransit({ northing, easting, legs }) {
  const { startN, startE, rows } = prepareTraverse(northing, easting, legs);
  const sumAbsLatitude = rows.reduce((sum, row) => sum + Math.abs(row.latitude), 0);
  const sumAbsDeparture = rows.reduce((sum, row) => sum + Math.abs(row.departure), 0);
  const misclosureN = rows.reduce((sum, row) => sum + row.latitude, 0);
  const misclosureE = rows.reduce((sum, row) => sum + row.departure, 0);
  if (sumAbsLatitude === 0 && misclosureN !== 0) {
    throw new Error("Transit adjustment cannot distribute northing error when every latitude is zero.");
  }
  if (sumAbsDeparture === 0 && misclosureE !== 0) {
    throw new Error("Transit adjustment cannot distribute easting error when every departure is zero.");
  }
  return adjustedResult(startN, startE, rows, (row) => [
    sumAbsLatitude === 0 ? 0 : -misclosureN * (Math.abs(row.latitude) / sumAbsLatitude),
    sumAbsDeparture === 0 ? 0 : -misclosureE * (Math.abs(row.departure) / sumAbsDeparture),
  ]);
}
