import { formatDMS, parseAngle } from "./angles.js";

const RAD_TO_DEG = 180 / Math.PI;
const ARCSEC_PER_RAD = (180 * 3600) / Math.PI;

export function reciprocalLevelling({ aFromA, bFromA, aFromB, bFromB, rlA }) {
  const vals = [aFromA, bFromA, aFromB, bFromB, rlA].map(Number);
  if (vals.some((v) => !Number.isFinite(v))) {
    throw new Error("All staff readings and station A RL must be valid numbers.");
  }
  const [a1, b1, a2, b2, startRL] = vals;
  const diffFromA = a1 - b1;
  const diffFromB = a2 - b2;
  const trueDiff = (diffFromA + diffFromB) / 2;
  const combinedError = (diffFromA - diffFromB) / 2;
  return {
    diffFromA,
    diffFromB,
    trueHeightDifference: trueDiff,
    rlA: startRL,
    rlB: startRL + trueDiff,
    combinedError,
  };
}

export function twoPegTest({ distAB, distOffsetA = 0, a1, b1, a2, b2 }) {
  const d = Number(distAB);
  const dOff = Number(distOffsetA);
  const [rA1, rB1, rA2, rB2] = [a1, b1, a2, b2].map(Number);
  if (!Number.isFinite(d) || d <= 0) throw new Error("Distance between pegs A and B must be positive.");
  if (![dOff, rA1, rB1, rA2, rB2].every(Number.isFinite)) {
    throw new Error("Peg readings and offset distance must be valid numbers.");
  }
  // Setup 1 at midpoint: true dH = a1 - b1 (error cancels because sight lengths are equal)
  const trueDiff = rA1 - rB1;
  // Setup 2 near A (distance dOff from A, and d + dOff from B; or if inside, dOff from A and d - dOff from B;
  // standard textbook places setup 2 near A at distance d1 from A, d2 from B where d2 - d1 = d or d - 2*d1).
  // Here: collimation error per metre = (apparentDiff2 - trueDiff) / (d2 - d1).
  // When setup 2 is at peg A (dOff = 0) or outside A by dOff: d2 - d1 = d (regardless of dOff outside A!).
  const apparentDiff2 = rA2 - rB2;
  const errorOverD = apparentDiff2 - trueDiff;
  const errorPerMetre = errorOverD / d; // + means line of sight tilts UPWARDS
  const errorArcsec = Math.atan(errorPerMetre) * ARCSEC_PER_RAD;
  const correctedB2 = rB2 - errorPerMetre * (d + dOff);
  const correctedA2 = rA2 - errorPerMetre * dOff;

  return {
    trueHeightDiff: trueDiff,
    apparentHeightDiff2: apparentDiff2,
    collimationErrorOverD: errorOverD,
    collimationErrorPerMetre: errorPerMetre,
    collimationErrorMmPer100m: errorPerMetre * 100000,
    collimationAngleArcsec: errorArcsec,
    tiltDirection: Math.abs(errorOverD) < 1e-9 ? "Level (no collimation error)" : errorOverD > 0 ? "Line of sight inclines upwards" : "Line of sight inclines downwards",
    correctedA2,
    correctedB2,
  };
}

export function curvatureAndRefraction({ distanceM, earthRadiusM = 6371000, refractionK = 0.13, observerHeightM = "" }) {
  const d = Number(distanceM);
  const r = Number(earthRadiusM);
  const k = Number(refractionK);
  if (!Number.isFinite(d) || d < 0) throw new Error("Sight distance must be zero or positive.");
  if (!Number.isFinite(r) || r <= 0) throw new Error("Earth radius must be positive.");
  if (!Number.isFinite(k)) throw new Error("Refraction coefficient k must be a valid number.");

  const curvature = (d * d) / (2 * r);
  const refraction = k * curvature;
  const combined = curvature - refraction;

  let horizonDistanceM = null;
  if (String(observerHeightM).trim() !== "") {
    const h = Number(observerHeightM);
    if (!Number.isFinite(h) || h < 0) throw new Error("Observer height must be zero or positive.");
    if (1 - k <= 0) throw new Error("1 − k must be positive to compute horizon distance.");
    horizonDistanceM = Math.sqrt((2 * r * h) / (1 - k));
  }

  return {
    distanceM: d,
    earthRadiusM: r,
    refractionK: k,
    curvature,
    refraction,
    combinedCorrection: combined,
    horizonDistanceM,
  };
}

export function trigonometricLevelling({
  mode = "single",
  stationRL,
  instrumentHeight,
  targetHeight,
  slopeDistance,
  angleInput,
  angleKind = "vertical",
  earthRadiusM = 6371000,
  refractionK = 0.13,
  reverseAngleInput = "",
  reverseInstrumentHeight = "",
  reverseTargetHeight = "",
}) {
  const rlA = Number(stationRL);
  const hiA = Number(instrumentHeight);
  const htA = Number(targetHeight);
  const s = Number(slopeDistance);
  if (![rlA, hiA, htA, s].every(Number.isFinite) || s <= 0) {
    throw new Error("Station RL, instrument/target heights, and positive slope distance are required.");
  }
  const r = Number(earthRadiusM);
  const k = Number(refractionK);
  if (!Number.isFinite(r) || r <= 0 || !Number.isFinite(k)) {
    throw new Error("Earth radius and refraction coefficient must be valid numbers.");
  }

  const toVertRad = (str) => {
    const rad = parseAngle(str);
    return angleKind === "zenith" ? (Math.PI / 2 - rad) : rad;
  };

  const alphaA = toVertRad(angleInput);
  const horizDist = s * Math.cos(alphaA);
  const cr = ((1 - k) * horizDist * horizDist) / (2 * r);
  const dH_AtoB = s * Math.sin(alphaA) + hiA - htA + cr;

  if (mode === "reciprocal") {
    const alphaB = toVertRad(reverseAngleInput);
    const hiB = Number(reverseInstrumentHeight);
    const htB = Number(reverseTargetHeight);
    if (![hiB, htB].every(Number.isFinite)) {
      throw new Error("Reciprocal mode requires instrument and target heights at station B.");
    }
    const dH_BtoA = s * Math.sin(alphaB) + hiB - htB + ((1 - k) * (s * Math.cos(alphaB)) ** 2) / (2 * r);
    const trueDH = (dH_AtoB - dH_BtoA) / 2;
    return {
      mode,
      horizontalDistance: horizDist,
      curvatureRefraction: cr,
      deltaHForward: dH_AtoB,
      deltaHReverse: -dH_BtoA,
      deltaH: trueDH,
      targetRL: rlA + trueDH,
    };
  }

  return {
    mode,
    verticalAngleDms: formatDMS(alphaA, 2),
    horizontalDistance: horizDist,
    curvatureRefraction: cr,
    deltaH: dH_AtoB,
    targetRL: rlA + dH_AtoB,
  };
}

export function inaccessibleObjectHeight({
  baseLength,
  angle1,
  angle2,
  station1RL,
  staffOnBM = 0,
  instrumentHeight1 = 0,
}) {
  const b = Number(baseLength);
  const rl1 = Number(station1RL);
  const sbm = Number(staffOnBM);
  const hi1 = Number(instrumentHeight1);
  if (!Number.isFinite(b) || b <= 0) throw new Error("Baseline length between stations must be positive.");
  if (![rl1, sbm, hi1].every(Number.isFinite)) throw new Error("Station RL and staff/instrument heights must be valid.");

  const a1 = parseAngle(angle1);
  const a2 = parseAngle(angle2);
  if (a1 <= 0 || a1 >= Math.PI / 2 || a2 <= 0 || a2 >= Math.PI / 2) {
    throw new Error("Elevation angles must be between 0° and 90°.");
  }
  if (Math.abs(a1 - a2) < 1e-7) throw new Error("Elevation angles must differ to solve the distance.");

  const tan1 = Math.tan(a1);
  const tan2 = Math.tan(a2);
  // Same vertical plane: station 1 closer (angle1 > angle2) or station 2 closer
  const d1 = (b * tan2) / Math.abs(tan1 - tan2);
  const heightAboveAxis = d1 * tan1;
  const instrumentAxisRL = rl1 + sbm + hi1;
  const topRL = instrumentAxisRL + heightAboveAxis;

  return {
    baseLength: b,
    horizontalDistanceFromNear: d1,
    heightAboveAxis,
    instrumentAxisRL,
    topRL,
  };
}

export function longitudinalSection({ startFormationRL, gradePercent, stations }) {
  const fStart = Number(startFormationRL);
  const grade = Number(gradePercent);
  if (!Number.isFinite(fStart) || !Number.isFinite(grade)) {
    throw new Error("Starting formation RL and grade (%) must be valid numbers.");
  }
  if (!Array.isArray(stations) || stations.length < 2) {
    throw new Error("Enter at least two chainage stations.");
  }
  const parsed = stations.map((s, i) => {
    const ch = Number(s.chainage);
    const gl = Number(s.groundRL);
    if (!Number.isFinite(ch) || !Number.isFinite(gl)) {
      throw new Error(`Station ${i + 1} needs numeric chainage and ground RL.`);
    }
    return { station: s.station || `CH ${ch}`, chainage: ch, groundRL: gl };
  });

  const ch0 = parsed[0].chainage;
  const slope = grade / 100;
  let totalCutMax = 0;
  let totalFillMax = 0;

  const rows = parsed.map((s) => {
    const formationRL = fStart + slope * (s.chainage - ch0);
    const diff = s.groundRL - formationRL; // + = cut, - = fill
    const cut = Math.max(0, diff);
    const fill = Math.max(0, -diff);
    totalCutMax = Math.max(totalCutMax, cut);
    totalFillMax = Math.max(totalFillMax, fill);
    return {
      ...s,
      formationRL,
      cut,
      fill,
      status: Math.abs(diff) < 1e-6 ? "Grade" : diff > 0 ? "Cut" : "Fill",
    };
  });

  return {
    startChainage: ch0,
    endChainage: parsed[parsed.length - 1].chainage,
    totalLength: parsed[parsed.length - 1].chainage - ch0,
    gradePercent: grade,
    maxCut: totalCutMax,
    maxFill: totalFillMax,
    rows,
  };
}
