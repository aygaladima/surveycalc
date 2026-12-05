import { assertVerifiedDefinition, DATUM_SHIFTS, ELLIPSOIDS, PROJECTIONS } from "./geodetic-registry.js";

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const ARCSEC_TO_RAD = Math.PI / (180 * 3600);

export function ellipsoidMetrics(ellipsoidIdOrParams) {
  const ell = typeof ellipsoidIdOrParams === "string"
    ? ELLIPSOIDS[ellipsoidIdOrParams]
    : ellipsoidIdOrParams;
  if (!ell) throw new Error("Unknown ellipsoid.");
  const a = Number(ell.a);
  const invF = Number(ell.invF);
  if (!Number.isFinite(a) || a <= 0 || !Number.isFinite(invF) || invF <= 1) {
    throw new Error("Ellipsoid semi-major axis and inverse flattening must be valid.");
  }
  const f = 1 / invF;
  const b = a * (1 - f);
  const e2 = 2 * f - f * f;
  const ep2 = e2 / (1 - e2);
  const n = f / (2 - f);
  return { ...ell, a, invF, f, b, e2, e: Math.sqrt(e2), ep2, n };
}

function kruegerCoefficients(n) {
  const n2 = n * n;
  const n3 = n2 * n;
  const n4 = n3 * n;
  const A = (1 + n2 / 4 + n4 / 64) / (1 + n);
  const alpha = [
    0,
    n / 2 - (2 / 3) * n2 + (5 / 16) * n3 + (41 / 180) * n4,
    (13 / 48) * n2 - (3 / 5) * n3 + (557 / 1440) * n4,
    (61 / 240) * n3 - (103 / 140) * n4,
    (49561 / 161280) * n4,
  ];
  const beta = [
    0,
    n / 2 - (2 / 3) * n2 + (37 / 96) * n3 - (1 / 360) * n4,
    (1 / 48) * n2 + (1 / 15) * n3 - (437 / 1440) * n4,
    (17 / 480) * n3 - (37 / 840) * n4,
    (4397 / 161280) * n4,
  ];
  return { A, alpha, beta };
}

function meridianRectifyingTerm(latRad, ell) {
  const { A, alpha } = kruegerCoefficients(ell.n);
  const sinPhi = Math.sin(latRad);
  const cosPhi = Math.cos(latRad);
  const tau = sinPhi / cosPhi;
  const sigma = Math.sinh(ell.e * Math.atanh((ell.e * tau) / Math.hypot(1, tau)));
  const tauPrime = tau * Math.hypot(1, sigma) - sigma * Math.hypot(1, tau);
  const xi = Math.atan2(tauPrime, 1);
  let sum = xi;
  for (let j = 1; j <= 4; j += 1) {
    sum += alpha[j] * Math.sin(2 * j * xi);
  }
  return ell.a * A * sum;
}

export function transverseMercatorForward({ latDeg, lonDeg, projection, allowUnverified = false }) {
  assertVerifiedDefinition(projection, allowUnverified);
  const lat = Number(latDeg);
  const lon = Number(lonDeg);
  if (!Number.isFinite(lat) || lat < -89.999 || lat > 89.999) {
    throw new Error("Latitude must be between -89.999° and 89.999°.");
  }
  if (!Number.isFinite(lon) || lon < -180 || lon > 360) {
    throw new Error("Longitude must be between -180° and 360°.");
  }

  const ell = ellipsoidMetrics(projection.ellipsoidId);
  const { lat0Deg, lon0Deg, k0, falseEasting, falseNorthing } = projection.parameters;
  const { A, alpha } = kruegerCoefficients(ell.n);
  const A_radius = ell.a * A;

  const phi = lat * DEG_TO_RAD;
  const dLam = ((lon - lon0Deg + 540) % 360 - 180) * DEG_TO_RAD;
  const tau = Math.tan(phi);
  const sigma = Math.sinh(ell.e * Math.atanh((ell.e * tau) / Math.hypot(1, tau)));
  const tauPrime = tau * Math.hypot(1, sigma) - sigma * Math.hypot(1, tau);

  const cosL = Math.cos(dLam);
  const sinL = Math.sin(dLam);
  const xiPrime = Math.atan2(tauPrime, cosL);
  const etaPrime = Math.asinh(sinL / Math.hypot(tauPrime, cosL));

  let xi = xiPrime;
  let eta = etaPrime;
  let pPrime = 1;
  let qPrime = 0;

  for (let j = 1; j <= 4; j += 1) {
    const s2x = Math.sin(2 * j * xiPrime);
    const c2x = Math.cos(2 * j * xiPrime);
    const sh2e = Math.sinh(2 * j * etaPrime);
    const ch2e = Math.cosh(2 * j * etaPrime);
    xi += alpha[j] * s2x * ch2e;
    eta += alpha[j] * c2x * sh2e;
    pPrime += 2 * j * alpha[j] * c2x * ch2e;
    qPrime += 2 * j * alpha[j] * s2x * sh2e;
  }

  const M0 = meridianRectifyingTerm(lat0Deg * DEG_TO_RAD, ell);
  const easting = falseEasting + k0 * A_radius * eta;
  const northing = falseNorthing + k0 * (A_radius * xi - M0);

  const convergenceRad = Math.atan2(tauPrime * Math.tan(dLam), Math.hypot(1, tauPrime)) +
    Math.atan2(qPrime, pPrime);
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const pointScale = k0 * (A_radius / ell.a) *
    Math.hypot(pPrime, qPrime) *
    (Math.hypot(tauPrime, cosL) / Math.hypot(1, tau)) *
    Math.sqrt(1 - ell.e2 * sinPhi * sinPhi) / Math.max(1e-15, cosPhi) *
    (cosPhi / Math.hypot(1, tau));
  // Exact scale: k0 * (A_radius / ell.a) * sqrt(1 - e2*sin^2 phi) * hypot(1, tau) / hypot(tauPrime, cosL) * hypot(pPrime, qPrime)
  const scaleExact = k0 * (A_radius / ell.a) *
    Math.sqrt(1 - ell.e2 * sinPhi * sinPhi) *
    (Math.hypot(1, tau) / Math.hypot(tauPrime, cosL)) *
    Math.hypot(pPrime, qPrime);

  void pointScale;
  return {
    easting,
    northing,
    convergenceDeg: convergenceRad * RAD_TO_DEG,
    convergenceArcsec: convergenceRad * RAD_TO_DEG * 3600,
    pointScale: scaleExact,
  };
}

export function transverseMercatorInverse({ easting, northing, projection, allowUnverified = false }) {
  assertVerifiedDefinition(projection, allowUnverified);
  const E = Number(easting);
  const N = Number(northing);
  if (!Number.isFinite(E) || !Number.isFinite(N)) {
    throw new Error("Easting and northing must be valid numbers.");
  }

  const ell = ellipsoidMetrics(projection.ellipsoidId);
  const { lat0Deg, lon0Deg, k0, falseEasting, falseNorthing } = projection.parameters;
  const { A, beta } = kruegerCoefficients(ell.n);
  const A_radius = ell.a * A;
  const M0 = meridianRectifyingTerm(lat0Deg * DEG_TO_RAD, ell);

  const xi = ((N - falseNorthing) / k0 + M0) / A_radius;
  const eta = (E - falseEasting) / (k0 * A_radius);

  let xiPrime = xi;
  let etaPrime = eta;
  let p = 1;
  let q = 0;

  for (let j = 1; j <= 4; j += 1) {
    const s2x = Math.sin(2 * j * xi);
    const c2x = Math.cos(2 * j * xi);
    const sh2e = Math.sinh(2 * j * eta);
    const ch2e = Math.cosh(2 * j * eta);
    xiPrime -= beta[j] * s2x * ch2e;
    etaPrime -= beta[j] * c2x * sh2e;
    p -= 2 * j * beta[j] * c2x * ch2e;
    q -= 2 * j * beta[j] * s2x * sh2e;
  }

  const sinhEta = Math.sinh(etaPrime);
  const sinXi = Math.sin(xiPrime);
  const cosXi = Math.cos(xiPrime);
  const tauPrime = sinXi / Math.hypot(sinhEta, cosXi);

  // Newton iteration for tau = tan(phi) from tauPrime
  let tau = tauPrime;
  for (let iter = 0; iter < 5; iter += 1) {
    const sigma = Math.sinh(ell.e * Math.atanh((ell.e * tau) / Math.hypot(1, tau)));
    const tauP = tau * Math.hypot(1, sigma) - sigma * Math.hypot(1, tau);
    const dTauP = (Math.hypot(1, tauP) * (1 - ell.e2) * Math.hypot(1, tau)) /
      Math.max(1e-15, 1 + (1 - ell.e2) * tau * tau);
    // Exact derivative from Karney (2011) eq. (21): d(tau')/d(tau) = sqrt(1 + tau'^2)*(1 - e^2)*sqrt(1 + tau^2) / (1 + (1 - e^2)*tau^2)
    tau -= (tauP - tauPrime) / Math.max(1e-15, dTauP);
  }

  const phi = Math.atan(tau);
  const dLam = Math.atan2(sinhEta, cosXi);
  const lonDeg = ((lon0Deg + dLam * RAD_TO_DEG + 540) % 360) - 180;
  const latDeg = phi * RAD_TO_DEG;

  const convergenceRad = Math.atan2(tauPrime * Math.tan(dLam), Math.hypot(1, tauPrime)) - Math.atan2(q, p);
  const sinPhi = Math.sin(phi);
  const scaleExact = k0 * (A_radius / ell.a) *
    Math.sqrt(1 - ell.e2 * sinPhi * sinPhi) *
    (Math.hypot(1, tau) / Math.hypot(tauPrime, Math.cos(dLam))) /
    Math.max(1e-15, Math.hypot(p, q));

  return {
    latDeg,
    lonDeg,
    convergenceDeg: convergenceRad * RAD_TO_DEG,
    convergenceArcsec: convergenceRad * RAD_TO_DEG * 3600,
    pointScale: scaleExact,
  };
}

export function geodeticToEcef({ latDeg, lonDeg, h = 0, ellipsoidId = "WGS84" }) {
  const lat = Number(latDeg) * DEG_TO_RAD;
  const lon = Number(lonDeg) * DEG_TO_RAD;
  const height = Number(h);
  if (![lat, lon, height].every(Number.isFinite)) throw new Error("Geodetic coordinates must be valid numbers.");
  const ell = ellipsoidMetrics(ellipsoidId);
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const N = ell.a / Math.sqrt(1 - ell.e2 * sinLat * sinLat);
  return {
    X: (N + height) * cosLat * Math.cos(lon),
    Y: (N + height) * cosLat * Math.sin(lon),
    Z: (N * (1 - ell.e2) + height) * sinLat,
  };
}

export function ecefToGeodetic({ X, Y, Z, ellipsoidId = "WGS84" }) {
  const x = Number(X);
  const y = Number(Y);
  const z = Number(Z);
  if (![x, y, z].every(Number.isFinite)) throw new Error("ECEF coordinates must be valid numbers.");
  const ell = ellipsoidMetrics(ellipsoidId);
  const p = Math.hypot(x, y);
  const lon = Math.atan2(y, x);
  // Bowring iterative method (converges to < 1e-12 rad in 3 iterations)
  let lat = Math.atan2(z, p * (1 - ell.e2));
  for (let i = 0; i < 6; i += 1) {
    const sinL = Math.sin(lat);
    const N = ell.a / Math.sqrt(1 - ell.e2 * sinL * sinL);
    lat = Math.atan2(z + ell.e2 * N * sinL, p);
  }
  const sinL = Math.sin(lat);
  const N = ell.a / Math.sqrt(1 - ell.e2 * sinL * sinL);
  const h = Math.abs(Math.cos(lat)) > 1e-10
    ? p / Math.cos(lat) - N
    : Math.abs(z) / Math.abs(sinL) - N * (1 - ell.e2);
  return { latDeg: lat * RAD_TO_DEG, lonDeg: lon * RAD_TO_DEG, h };
}

export function applyDatumShift({
  latDeg,
  lonDeg,
  h = 0,
  shiftDef,
  direction = "forward",
  methodOverride = null,
  allowUnverified = false,
}) {
  assertVerifiedDefinition(shiftDef, allowUnverified);
  const lat = Number(latDeg);
  const lon = Number(lonDeg);
  const height = Number(h);
  if (![lat, lon, height].every(Number.isFinite)) {
    throw new Error("Latitude, longitude, and ellipsoidal height must be valid numbers.");
  }
  const srcId = direction === "forward" ? shiftDef.sourceEllipsoidId : shiftDef.targetEllipsoidId;
  const tgtId = direction === "forward" ? shiftDef.targetEllipsoidId : shiftDef.sourceEllipsoidId;
  const srcEll = ellipsoidMetrics(srcId);
  const tgtEll = ellipsoidMetrics(tgtId);
  const sign = direction === "forward" ? 1 : -1;

  const { dx, dy, dz, rxArcsec = 0, ryArcsec = 0, rzArcsec = 0, dsPpm = 0 } = shiftDef.parameters;

  // Standard Molodensky approximation (if requested and 3-parameter)
  if (methodOverride === "molodensky") {
    const phi = lat * DEG_TO_RAD;
    const lam = lon * DEG_TO_RAD;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    const sinL = Math.sin(lam);
    const cosL = Math.cos(lam);
    const W = Math.sqrt(1 - srcEll.e2 * sinP * sinP);
    const Rm = (srcEll.a * (1 - srcEll.e2)) / (W ** 3);
    const Rn = srcEll.a / W;
    const da = tgtEll.a - srcEll.a;
    const df = tgtEll.f - srcEll.f;
    const bOa = 1 - srcEll.f;
    const aOb = 1 / bOa;
    const dX = sign * dx;
    const dY = sign * dy;
    const dZ = sign * dz;

    const dPhi = (-dX * sinP * cosL - dY * sinP * sinL + dZ * cosP +
      da * ((Rn * srcEll.e2 * sinP * cosP) / srcEll.a) +
      df * (Rm * aOb + Rn * bOa) * sinP * cosP) / (Rm + height);
    const dLam = (-dX * sinL + dY * cosL) / ((Rn + height) * cosP);
    const dH = dX * cosP * cosL + dY * cosP * sinL + dZ * sinP -
      da * (srcEll.a / Rn) + df * bOa * Rn * sinP * sinP;

    return {
      latDeg: lat + dPhi * RAD_TO_DEG,
      lonDeg: lon + dLam * RAD_TO_DEG,
      h: height + dH,
      methodUsed: "Standard Molodensky",
    };
  }

  // Exact 3D Geocentric Helmert (Position Vector or Coordinate Frame)
  const ecef = geodeticToEcef({ latDeg: lat, lonDeg: lon, h: height, ellipsoidId: srcId });
  const convSign = shiftDef.convention === "Coordinate Frame" ? -1 : 1;
  const rx = sign * convSign * rxArcsec * ARCSEC_TO_RAD;
  const ry = sign * convSign * ryArcsec * ARCSEC_TO_RAD;
  const rz = sign * convSign * rzArcsec * ARCSEC_TO_RAD;
  const s = 1 + sign * dsPpm * 1e-6;

  let X2, Y2, Z2;
  if (direction === "forward") {
    X2 = dx + s * (ecef.X - rz * ecef.Y + ry * ecef.Z);
    Y2 = dy + s * (rz * ecef.X + ecef.Y - rx * ecef.Z);
    Z2 = dz + s * (-ry * ecef.X + rx * ecef.Y + ecef.Z);
  } else {
    // Inverse Helmert (exact linear inverse of Bursa-Wolf linearized matrix)
    const x0 = ecef.X - dx;
    const y0 = ecef.Y - dy;
    const z0 = ecef.Z - dz;
    const sInv = 1 / (1 + dsPpm * 1e-6);
    const rx0 = convSign * rxArcsec * ARCSEC_TO_RAD;
    const ry0 = convSign * ryArcsec * ARCSEC_TO_RAD;
    const rz0 = convSign * rzArcsec * ARCSEC_TO_RAD;
    X2 = sInv * (x0 + rz0 * y0 - ry0 * z0);
    Y2 = sInv * (-rz0 * x0 + y0 + rx0 * z0);
    Z2 = sInv * (ry0 * x0 - rx0 * y0 + z0);
  }

  const out = ecefToGeodetic({ X: X2, Y: Y2, Z: Z2, ellipsoidId: tgtId });
  return {
    ...out,
    methodUsed: shiftDef.method,
  };
}

export function runDocumentedTransformation({
  mode,
  projectionId = "EPSG:26391",
  datumShiftId = "EPSG:1168",
  latDeg,
  lonDeg,
  h = 0,
  easting,
  northing,
  allowUnverified = false,
  customShift = null,
}) {
  if (mode === "geo-to-proj" || mode === "proj-to-geo") {
    const proj = PROJECTIONS[projectionId];
    if (!proj) throw new Error(`Unknown projection "${projectionId}".`);
    const ell = ELLIPSOIDS[proj.ellipsoidId];
    const result = mode === "geo-to-proj"
      ? transverseMercatorForward({ latDeg, lonDeg, projection: proj, allowUnverified })
      : transverseMercatorInverse({ easting, northing, projection: proj, allowUnverified });
    return {
      mode,
      definition: proj,
      ellipsoid: ell,
      ...result,
    };
  }

  if (mode === "datum-forward" || mode === "datum-inverse") {
    const shiftDef = customShift || DATUM_SHIFTS[datumShiftId];
    if (!shiftDef) throw new Error(`Unknown datum transformation "${datumShiftId}".`);
    const direction = mode === "datum-forward" ? "forward" : "inverse";
    const result = applyDatumShift({ latDeg, lonDeg, h, shiftDef, direction, allowUnverified });
    return {
      mode,
      definition: shiftDef,
      sourceEllipsoid: ELLIPSOIDS[shiftDef.sourceEllipsoidId],
      targetEllipsoid: ELLIPSOIDS[shiftDef.targetEllipsoidId],
      ...result,
    };
  }

  throw new Error(`Unsupported transformation mode "${mode}".`);
}
