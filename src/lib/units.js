import { parseAngle } from "./angles.js";

const LENGTH_TO_METRES = {
  m: 1,
  ft: 0.3048,
  "US survey ft": 1200 / 3937,
  chain: 20.1168,
  link: 0.201168,
  yd: 0.9144,
};

const AREA_TO_SQUARE_METRES = {
  "m²": 1,
  ha: 10000,
  acre: 4046.8564224,
  "ft²": 0.09290304,
};

const UNITS = {
  length: LENGTH_TO_METRES,
  area: AREA_TO_SQUARE_METRES,
};

function formatDms(degrees) {
  const sign = degrees < 0 ? "-" : "";
  const absolute = Math.abs(degrees);
  const wholeDegrees = Math.floor(absolute);
  const minutesValue = (absolute - wholeDegrees) * 60;
  const minutes = Math.floor(minutesValue);
  const seconds = Number(((minutesValue - minutes) * 60).toFixed(3));
  return `${sign}${wholeDegrees}°${minutes}′${seconds}″`;
}

function angleToDegrees(value, unit) {
  if (unit === "dms") return (parseAngle(value) * 180) / Math.PI;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new Error("Enter a valid angle.");
  if (unit === "degrees") return numeric;
  if (unit === "gon") return numeric * 0.9;
  if (unit === "radians") return (numeric * 180) / Math.PI;
  throw new Error("Choose a supported angle unit.");
}

export function convertSurveyUnit({ quantity, value, from, to }) {
  if (quantity === "angle") {
    const degrees = angleToDegrees(value, from);
    if (to === "degrees") return { value: degrees, unit: "°" };
    if (to === "dms") return { value: formatDms(degrees), unit: "" };
    if (to === "gon") return { value: degrees / 0.9, unit: "gon" };
    if (to === "radians") return { value: (degrees * Math.PI) / 180, unit: "rad" };
    throw new Error("Choose a supported angle unit.");
  }
  const conversionTable = UNITS[quantity];
  if (!conversionTable || !conversionTable[from] || !conversionTable[to]) {
    throw new Error("Choose units from the same supported quantity.");
  }
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new Error("Enter a valid value.");
  const baseValue = numeric * conversionTable[from];
  return { value: baseValue / conversionTable[to], unit: to };
}
