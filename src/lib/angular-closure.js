import { parseAngle } from "./angles.js";

export function adjustInteriorAngles(observations, toleranceConstant) {
  if (!Array.isArray(observations) || observations.length < 3) {
    throw new Error("A closed polygon needs at least three interior angles.");
  }
  const c = Number(toleranceConstant);
  if (!Number.isFinite(c) || c <= 0) throw new Error("Enter a positive angular tolerance constant in arcseconds.");
  const angles = observations.map((observation, index) => {
    const radians = parseAngle(observation.angle);
    const degrees = (radians * 180) / Math.PI;
    if (degrees <= 0 || degrees >= 360) throw new Error(`Angle at ${observation.station || `station ${index + 1}`} must be between 0 and 360 degrees.`);
    return { station: observation.station || `Station ${index + 1}`, observedDegrees: degrees };
  });
  const expectedDegrees = 180 * (angles.length - 2);
  const observedDegrees = angles.reduce((sum, angle) => sum + angle.observedDegrees, 0);
  const misclosureArcseconds = (observedDegrees - expectedDegrees) * 3600;
  const toleranceArcseconds = c * Math.sqrt(angles.length);
  const correctionDegrees = -misclosureArcseconds / (3600 * angles.length);
  return {
    rows: angles.map((angle) => ({
      ...angle,
      correctionDegrees,
      adjustedDegrees: angle.observedDegrees + correctionDegrees,
    })),
    count: angles.length,
    expectedDegrees,
    observedDegrees,
    misclosureArcseconds,
    toleranceArcseconds,
    correctionDegrees,
    passesTolerance: Math.abs(misclosureArcseconds) <= toleranceArcseconds,
  };
}
