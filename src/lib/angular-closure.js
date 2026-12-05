import { formatDMS, parseAngle } from "./angles.js";

const RAD_TO_DEG = 180 / Math.PI;
const ARCSECONDS_PER_RADIAN = (180 * 3600) / Math.PI;

export function adjustInteriorAngles(angles, toleranceConstantArcseconds, angleType = "interior") {
  if (!Array.isArray(angles) || angles.length < 3) {
    throw new Error("Enter at least three traverse angles.");
  }
  const constant = Number(toleranceConstantArcseconds);
  if (!Number.isFinite(constant) || constant < 0) {
    throw new Error("Tolerance constant must be zero or positive.");
  }

  const parsed = angles.map((entry, index) => ({
    station: entry.station || `S${index + 1}`,
    radians: parseAngle(entry.angle),
  }));
  const count = parsed.length;
  const observedRadians = parsed.reduce((sum, entry) => sum + entry.radians, 0);
  const expectedRadians = angleType === "exterior"
    ? (count + 2) * Math.PI
    : angleType === "deflection"
      ? (observedRadians >= 0 ? 2 * Math.PI : -2 * Math.PI)
      : (count - 2) * Math.PI;

  const misclosureRadians = observedRadians - expectedRadians;
  const correctionRadians = -misclosureRadians / count;
  const misclosureArcseconds = misclosureRadians * ARCSECONDS_PER_RADIAN;
  const toleranceArcseconds = constant * Math.sqrt(count);

  return {
    angleType,
    observedDegrees: observedRadians * RAD_TO_DEG,
    observedDms: formatDMS(observedRadians, 2),
    expectedDegrees: expectedRadians * RAD_TO_DEG,
    expectedDms: formatDMS(expectedRadians, 2),
    misclosureRadians,
    misclosureArcseconds,
    toleranceArcseconds,
    passesTolerance: Math.abs(misclosureArcseconds) <= toleranceArcseconds + 1e-9,
    correctionPerAngleArcseconds: correctionRadians * ARCSECONDS_PER_RADIAN,
    rows: parsed.map((entry) => {
      const adjustedRadians = entry.radians + correctionRadians;
      return {
        station: entry.station,
        observedDegrees: entry.radians * RAD_TO_DEG,
        observedDms: formatDMS(entry.radians, 2),
        correctionArcseconds: correctionRadians * ARCSECONDS_PER_RADIAN,
        adjustedDegrees: adjustedRadians * RAD_TO_DEG,
        adjustedDms: formatDMS(adjustedRadians, 2),
      };
    }),
  };
}
