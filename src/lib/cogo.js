import { backBearing, formatDMS, formatQuadrantBearing, normalizeRadians, parseBearing, quadrantName } from "./angles.js";

const RAD_TO_DEG = 180 / Math.PI;

export function joinPolar({ northing, easting, bearing, distance }) {
  const startN = Number(northing);
  const startE = Number(easting);
  const dist = Number(distance);
  if (![startN, startE].every(Number.isFinite)) throw new Error("Start coordinates must be valid numbers.");
  if (!Number.isFinite(dist) || dist < 0) throw new Error("Distance must be zero or positive.");

  const azimuth = parseBearing(bearing);
  const deltaN = dist * Math.cos(azimuth);
  const deltaE = dist * Math.sin(azimuth);
  const backAzimuth = backBearing(azimuth);

  return {
    start: { northing: startN, easting: startE },
    azimuthRadians: azimuth,
    bearingDegrees: azimuth * RAD_TO_DEG,
    bearingDms: formatDMS(azimuth, 2),
    quadrantBearing: formatQuadrantBearing(azimuth),
    quadrant: quadrantName(azimuth),
    backAzimuthDegrees: backAzimuth * RAD_TO_DEG,
    backAzimuthDms: formatDMS(backAzimuth, 2),
    distance: dist,
    deltaN,
    deltaE,
    end: { northing: startN + deltaN, easting: startE + deltaE },
  };
}

export function intersectBearingBearing({ eastingA, northingA, bearingA, eastingB, northingB, bearingB }) {
  const eA = Number(eastingA);
  const nA = Number(northingA);
  const eB = Number(eastingB);
  const nB = Number(northingB);
  if (![eA, nA, eB, nB].every(Number.isFinite)) throw new Error("Station coordinates must be valid numbers.");
  const azA = parseBearing(bearingA);
  const azB = parseBearing(bearingB);
  const sinA = Math.sin(azA);
  const cosA = Math.cos(azA);
  const sinB = Math.sin(azB);
  const cosB = Math.cos(azB);

  // A + tA*(sinA, cosA) = B + tB*(sinB, cosB)
  const det = sinA * cosB - cosA * sinB;
  if (Math.abs(det) < 1e-10) throw new Error("Lines are parallel or collinear; no unique intersection.");

  const dE = eB - eA;
  const dN = nB - nA;
  const distA = (dE * cosB - dN * sinB) / det;
  const distB = (dE * cosA - dN * sinA) / det;

  return {
    stationA: { easting: eA, northing: nA, azimuthRadians: azA },
    stationB: { easting: eB, northing: nB, azimuthRadians: azB },
    intersection: {
      easting: eA + distA * sinA,
      northing: nA + distA * cosA,
    },
    distanceA: distA,
    distanceB: distB,
    intersectionAngleDeg: Math.abs(Math.asin(Math.max(-1, Math.min(1, det)))) * RAD_TO_DEG,
  };
}

export function intersectBearingDistance({ eastingA, northingA, bearingA, eastingC, northingC, distanceC }) {
  const eA = Number(eastingA);
  const nA = Number(northingA);
  const eC = Number(eastingC);
  const nC = Number(northingC);
  const r = Number(distanceC);
  if (![eA, nA, eC, nC].every(Number.isFinite)) throw new Error("Station coordinates must be valid numbers.");
  if (!Number.isFinite(r) || r <= 0) throw new Error("Radius / distance from station C must be positive.");

  const az = parseBearing(bearingA);
  const uE = Math.sin(az);
  const uN = Math.cos(az);
  const fE = eA - eC;
  const fN = nA - nC;
  const b = 2 * (fE * uE + fN * uN);
  const c = fE * fE + fN * fN - r * r;
  const disc = b * b - 4 * c;
  if (disc < -1e-10) throw new Error("Bearing ray does not intersect the distance circle.");
  const sqrtDisc = Math.sqrt(Math.max(0, disc));
  const t1 = (-b - sqrtDisc) / 2;
  const t2 = (-b + sqrtDisc) / 2;

  return {
    stationA: { easting: eA, northing: nA },
    centerC: { easting: eC, northing: nC, radius: r },
    tangent: Math.abs(disc) < 1e-10,
    solutions: [
      { label: "Solution 1", t: t1, easting: eA + t1 * uE, northing: nA + t1 * uN },
      { label: "Solution 2", t: t2, easting: eA + t2 * uE, northing: nA + t2 * uN },
    ],
  };
}

export function intersectDistanceDistance({ eastingA, northingA, distanceA, eastingB, northingB, distanceB }) {
  const eA = Number(eastingA);
  const nA = Number(northingA);
  const eB = Number(eastingB);
  const nB = Number(northingB);
  const rA = Number(distanceA);
  const rB = Number(distanceB);
  if (![eA, nA, eB, nB].every(Number.isFinite)) throw new Error("Station coordinates must be valid numbers.");
  if (!Number.isFinite(rA) || rA <= 0 || !Number.isFinite(rB) || rB <= 0) {
    throw new Error("Both distances must be greater than zero.");
  }
  const d = Math.hypot(eB - eA, nB - nA);
  if (d === 0) throw new Error("Stations A and B must have distinct coordinates.");
  if (d > rA + rB + 1e-9 || d < Math.abs(rA - rB) - 1e-9) {
    throw new Error("Circles do not intersect for the entered distances.");
  }

  const a = (rA * rA - rB * rB + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, rA * rA - a * a));
  const uE = (eB - eA) / d;
  const uN = (nB - nA) / d;
  const pE = eA + a * uE;
  const pN = nA + a * uN;

  return {
    stationA: { easting: eA, northing: nA, radius: rA },
    stationB: { easting: eB, northing: nB, radius: rB },
    baselineLength: d,
    solutions: [
      { label: "Left / Solution 1", easting: pE - h * uN, northing: pN + h * uE },
      { label: "Right / Solution 2", easting: pE + h * uN, northing: pN - h * uE },
    ],
  };
}

export function intersectLineCircle({ easting1, northing1, easting2, northing2, eastingC, northingC, radius }) {
  const e1 = Number(easting1);
  const n1 = Number(northing1);
  const e2 = Number(easting2);
  const n2 = Number(northing2);
  const eC = Number(eastingC);
  const nC = Number(northingC);
  const r = Number(radius);
  if (![e1, n1, e2, n2, eC, nC].every(Number.isFinite)) throw new Error("Coordinates must be valid numbers.");
  if (!Number.isFinite(r) || r <= 0) throw new Error("Radius must be greater than zero.");
  const d = Math.hypot(e2 - e1, n2 - n1);
  if (d === 0) throw new Error("Line endpoints must be distinct.");

  const bearingDeg = (normalizeRadians(Math.atan2(e2 - e1, n2 - n1))) * RAD_TO_DEG;
  return intersectBearingDistance({
    eastingA: e1,
    northingA: n1,
    bearingA: bearingDeg,
    eastingC: eC,
    northingC: nC,
    distanceC: r,
  });
}

export function offsetFromLine({ easting1, northing1, easting2, northing2, eastingP, northingP }) {
  const e1 = Number(easting1);
  const n1 = Number(northing1);
  const e2 = Number(easting2);
  const n2 = Number(northing2);
  const eP = Number(eastingP);
  const nP = Number(northingP);
  if (![e1, n1, e2, n2, eP, nP].every(Number.isFinite)) throw new Error("Coordinates must be valid numbers.");

  const dE = e2 - e1;
  const dN = n2 - n1;
  const length = Math.hypot(dE, dN);
  if (length === 0) throw new Error("Baseline endpoints must be distinct.");

  const uE = dE / length;
  const uN = dN / length;
  const vE = eP - e1;
  const vN = nP - n1;
  const chainage = vE * uE + vN * uN;
  // Positive offset = right of line A->B (surveyor's right-hand offset)
  const signedOffset = vE * uN - vN * uE;
  const footE = e1 + chainage * uE;
  const footN = n1 + chainage * uN;
  const azimuth = normalizeRadians(Math.atan2(dE, dN));

  return {
    lineStart: { easting: e1, northing: n1 },
    lineEnd: { easting: e2, northing: n2 },
    target: { easting: eP, northing: nP },
    foot: { easting: footE, northing: footN },
    lineLength: length,
    lineAzimuthRadians: azimuth,
    chainage,
    offset: Math.abs(signedOffset),
    signedOffset,
    side: Math.abs(signedOffset) < 1e-12 ? "On line" : signedOffset > 0 ? "Right of line" : "Left of line",
  };
}

export function pointAtChainageOffset({ easting1, northing1, easting2, northing2, chainage, offset }) {
  const e1 = Number(easting1);
  const n1 = Number(northing1);
  const e2 = Number(easting2);
  const n2 = Number(northing2);
  const ch = Number(chainage);
  const off = Number(offset);
  if (![e1, n1, e2, n2, ch, off].every(Number.isFinite)) throw new Error("All numeric inputs must be valid numbers.");

  const dE = e2 - e1;
  const dN = n2 - n1;
  const length = Math.hypot(dE, dN);
  if (length === 0) throw new Error("Baseline endpoints must be distinct.");

  const uE = dE / length;
  const uN = dN / length;
  // Right-hand perpendicular vector is (uN, -uE)
  const easting = e1 + ch * uE + off * uN;
  const northing = n1 + ch * uN - off * uE;

  return {
    lineStart: { easting: e1, northing: n1 },
    lineEnd: { easting: e2, northing: n2 },
    chainage: ch,
    offset: off,
    point: { easting, northing },
  };
}

export function angleBetweenLines({ eastingA, northingA, eastingV, northingV, eastingB, northingB }) {
  const eA = Number(eastingA);
  const nA = Number(northingA);
  const eV = Number(eastingV);
  const nV = Number(northingV);
  const eB = Number(eastingB);
  const nB = Number(northingB);
  if (![eA, nA, eV, nV, eB, nB].every(Number.isFinite)) throw new Error("Vertex and endpoint coordinates must be valid numbers.");

  const azVA = normalizeRadians(Math.atan2(eA - eV, nA - nV));
  const azVB = normalizeRadians(Math.atan2(eB - eV, nB - nV));
  const dVA = Math.hypot(eA - eV, nA - nV);
  const dVB = Math.hypot(eB - eV, nB - nV);
  if (dVA === 0 || dVB === 0) throw new Error("Vertex cannot coincide with A or B.");

  const clockwiseRadians = normalizeRadians(azVB - azVA);
  const interiorRadians = clockwiseRadians <= Math.PI ? clockwiseRadians : 2 * Math.PI - clockwiseRadians;
  const parallelDot = Math.abs(Math.cos(clockwiseRadians));

  return {
    azVA,
    azVB,
    clockwiseRadians,
    clockwiseDegrees: clockwiseRadians * RAD_TO_DEG,
    clockwiseDms: formatDMS(clockwiseRadians, 2),
    interiorRadians,
    interiorDegrees: interiorRadians * RAD_TO_DEG,
    interiorDms: formatDMS(interiorRadians, 2),
    deflectionRadians: interiorRadians,
    isParallel: parallelDot > 1 - 1e-10,
    isPerpendicular: parallelDot < 1e-10,
  };
}
