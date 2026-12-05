import { formatDMS, parseAngle } from "./angles.js";

const LENGTH_TO_METRES = {
  m: 1,
  mm: 0.001,
  km: 1000,
  ft: 0.3048,
  "US survey ft": 1200 / 3937,
  yd: 0.9144,
  chain: 66 * 0.3048,
  link: 0.66 * 0.3048,
};

const AREA_TO_SQ_METRES = {
  m2: 1,
  ha: 10000,
  km2: 1000000,
  acre: 43560 * 0.3048 * 0.3048,
  ft2: 0.3048 * 0.3048,
};

function parseAngleToRadians(value, unit) {
  if (unit === "dms" || unit === "degrees") return parseAngle(value);
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new Error("Angle value must be a valid number.");
  if (unit === "gon") return (numeric * Math.PI) / 200;
  if (unit === "radians") return numeric;
  if (unit === "mils") return (numeric * 2 * Math.PI) / 6400;
  throw new Error(`Unsupported angle unit "${unit}".`);
}

function formatRadiansToAngle(radians, unit) {
  if (unit === "degrees") return (radians * 180) / Math.PI;
  if (unit === "gon") return (radians * 200) / Math.PI;
  if (unit === "radians") return radians;
  if (unit === "mils") return (radians * 6400) / (2 * Math.PI);
  if (unit === "dms") return formatDMS(radians, 3);
  throw new Error(`Unsupported angle unit "${unit}".`);
}

function parseSlopeToGradient(value, unit) {
  const text = String(value).trim();
  if (unit === "ratio") {
    const match = text.match(/^1\s*:\s*(\d+(?:\.\d+)?)$/);
    const n = match ? Number(match[1]) : Number(text);
    if (!Number.isFinite(n) || n === 0) throw new Error("Slope ratio 1:n must have a non-zero n.");
    return 1 / n;
  }
  const numeric = Number(text);
  if (!Number.isFinite(numeric)) throw new Error("Slope value must be a valid number.");
  if (unit === "percent") return numeric / 100;
  if (unit === "permille") return numeric / 1000;
  if (unit === "deg") {
    if (Math.abs(numeric) >= 90) throw new Error("Slope angle must be strictly between -90° and 90°.");
    return Math.tan((numeric * Math.PI) / 180);
  }
  throw new Error(`Unsupported slope unit "${unit}".`);
}

function formatGradientToSlope(gradient, unit) {
  if (unit === "percent") return gradient * 100;
  if (unit === "permille") return gradient * 1000;
  if (unit === "deg") return (Math.atan(gradient) * 180) / Math.PI;
  if (unit === "ratio") {
    if (gradient === 0) return "Flat (0)";
    return `1 : ${(1 / gradient).toFixed(3)}`;
  }
  throw new Error(`Unsupported slope unit "${unit}".`);
}

export function convertLength(value, from, to) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new Error("Length value must be a valid number.");
  if (!(from in LENGTH_TO_METRES) || !(to in LENGTH_TO_METRES)) {
    throw new Error("Length units must be valid.");
  }
  return (numeric * LENGTH_TO_METRES[from]) / LENGTH_TO_METRES[to];
}

export function convertSurveyUnit({ quantity, value, from, to }) {
  if (quantity === "angle") {
    if (!["degrees", "dms", "gon", "radians", "mils"].includes(from) ||
      !["degrees", "dms", "gon", "radians", "mils"].includes(to)) {
      throw new Error("Choose units from the same supported quantity.");
    }
    const radians = parseAngleToRadians(value, from);
    return { quantity, from, to, value: formatRadiansToAngle(radians, to), radians };
  }

  if (quantity === "slope") {
    if (!["percent", "permille", "ratio", "deg"].includes(from) ||
      !["percent", "permille", "ratio", "deg"].includes(to)) {
      throw new Error("Choose units from the same supported quantity.");
    }
    const gradient = parseSlopeToGradient(value, from);
    return {
      quantity,
      from,
      to,
      value: formatGradientToSlope(gradient, to),
      gradient,
      percent: gradient * 100,
      degrees: (Math.atan(gradient) * 180) / Math.PI,
    };
  }

  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new Error("Enter a valid numeric value to convert.");

  if (quantity === "length") {
    if (!(from in LENGTH_TO_METRES) || !(to in LENGTH_TO_METRES)) {
      throw new Error("Choose units from the same supported quantity.");
    }
    const metres = numeric * LENGTH_TO_METRES[from];
    return { quantity, from, to, value: metres / LENGTH_TO_METRES[to], metres };
  }

  if (quantity === "area") {
    if (!(from in AREA_TO_SQ_METRES) || !(to in AREA_TO_SQ_METRES)) {
      throw new Error("Choose units from the same supported quantity.");
    }
    const squareMetres = numeric * AREA_TO_SQ_METRES[from];
    return { quantity, from, to, value: squareMetres / AREA_TO_SQ_METRES[to], squareMetres };
  }

  throw new Error(`Unsupported quantity "${quantity}".`);
}

export function computeMapScale({ scaleDenominator, mapDistanceMm = "", groundDistanceM = "", mapAreaCm2 = "", groundAreaM2 = "" }) {
  const denom = Number(String(scaleDenominator).replace(/^1\s*:\s*/i, "").trim());
  if (!Number.isFinite(denom) || denom <= 0) {
    throw new Error("Scale denominator (1 : N) must be greater than zero.");
  }

  const hasMapDist = String(mapDistanceMm).trim() !== "";
  const hasGroundDist = String(groundDistanceM).trim() !== "";
  const hasMapArea = String(mapAreaCm2).trim() !== "";
  const hasGroundArea = String(groundAreaM2).trim() !== "";

  let computedGroundFromMapM = null;
  let computedMapFromGroundMm = null;
  let computedGroundAreaFromMapM2 = null;
  let computedMapAreaFromGroundCm2 = null;

  if (hasMapDist) {
    const md = Number(mapDistanceMm);
    if (!Number.isFinite(md) || md < 0) throw new Error("Map distance must be a non-negative number.");
    computedGroundFromMapM = (md / 1000) * denom;
  }
  if (hasGroundDist) {
    const gd = Number(groundDistanceM);
    if (!Number.isFinite(gd) || gd < 0) throw new Error("Ground distance must be a non-negative number.");
    computedMapFromGroundMm = (gd / denom) * 1000;
  }
  if (hasMapArea) {
    const ma = Number(mapAreaCm2);
    if (!Number.isFinite(ma) || ma < 0) throw new Error("Map area must be a non-negative number.");
    computedGroundAreaFromMapM2 = (ma / 10000) * denom * denom;
  }
  if (hasGroundArea) {
    const ga = Number(groundAreaM2);
    if (!Number.isFinite(ga) || ga < 0) throw new Error("Ground area must be a non-negative number.");
    computedMapAreaFromGroundCm2 = (ga / (denom * denom)) * 10000;
  }

  return {
    scaleDenominator: denom,
    representativeFraction: `1 : ${denom}`,
    cmPerKm: 100000 / denom,
    mPerCm: denom / 100,
    computedGroundFromMapM,
    computedMapFromGroundMm,
    computedGroundAreaFromMapM2,
    computedGroundAreaFromMapHa: computedGroundAreaFromMapM2 === null ? null : computedGroundAreaFromMapM2 / 10000,
    computedMapAreaFromGroundCm2,
  };
}

export function evaluatePrecision({ misclosure, distance, minRatio = "" }) {
  const err = Math.abs(Number(misclosure));
  const dist = Number(distance);
  if (!Number.isFinite(err) || err < 0) throw new Error("Misclosure must be a non-negative number.");
  if (!Number.isFinite(dist) || dist <= 0) throw new Error("Total distance must be greater than zero.");

  const ratio = err === 0 ? Infinity : dist / err;
  const ppm = (err / dist) * 1e6;
  const minR = String(minRatio).trim() === "" ? null : Number(minRatio);
  if (minR !== null && (!Number.isFinite(minR) || minR <= 0)) {
    throw new Error("Required minimum precision denominator must be positive.");
  }

  return {
    misclosure: err,
    distance: dist,
    ratio,
    ppm,
    requiredRatio: minR,
    passes: minR === null ? null : ratio >= minR,
  };
}
