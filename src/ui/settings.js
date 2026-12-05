import { formatAngleValue } from "../lib/angles.js";
import { convertLength } from "../lib/units.js";

export const STORAGE = {
  settings: "surveycalc.settings.v1",
  drafts: "surveycalc.drafts.v1",
  favorites: "surveycalc.favorites.v1",
  recent: "surveycalc.recent.v1",
  projects: "surveycalc.projects.v1",
};

const LENGTH_LABELS = {
  m: "m",
  ft: "ft",
  "US survey ft": "ftUS",
  chain: "ch",
};

export function readStorage(key, fallback) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "null");
    return parsed === null ? fallback : parsed;
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}

export function loadSettings() {
  const saved = readStorage(STORAGE.settings, {});
  return {
    theme: ["system", "light", "dark"].includes(saved.theme) ? saved.theme : "system",
    decimals: [2, 3, 4, 6].includes(Number(saved.decimals)) ? Number(saved.decimals) : 3,
    lengthUnit: ["m", "ft", "US survey ft", "chain"].includes(saved.lengthUnit) ? saved.lengthUnit : "m",
    angleFormat: ["dms", "deg", "gon"].includes(saved.angleFormat) ? saved.angleFormat : "dms",
  };
}

export function createFormatter(settings) {
  const decimals = Number(settings.decimals) || 3;
  const lengthUnit = settings.lengthUnit || "m";
  const angleFormat = settings.angleFormat || "dms";
  const lengthLabel = LENGTH_LABELS[lengthUnit] || "m";

  const formatNumber = (value, customDecimals = decimals) => {
    if (value === undefined || value === null || value === "") return "—";
    if (value === Infinity) return "∞";
    if (typeof value === "number") {
      return Number.isFinite(value) ? value.toFixed(customDecimals) : "—";
    }
    return String(value);
  };

  const formatLength = (metres, customDecimals = decimals) => {
    if (metres === undefined || metres === null || metres === "") return "—";
    const num = Number(metres);
    if (!Number.isFinite(num)) return "—";
    const converted = lengthUnit === "m" ? num : convertLength(num, "m", lengthUnit);
    return `${converted.toFixed(customDecimals)} ${lengthLabel}`;
  };

  const formatAngle = (radians) => {
    if (radians === undefined || radians === null || !Number.isFinite(Number(radians))) return "—";
    return formatAngleValue(Number(radians), angleFormat, decimals);
  };

  return {
    settings,
    decimals,
    lengthUnit,
    lengthLabel,
    angleFormat,
    formatNumber,
    formatLength,
    formatAngle,
  };
}
