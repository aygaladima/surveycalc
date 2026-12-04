import { solveLeastSquares } from "./matrix.js";

function validatePairs(pairs, minimum) {
  if (!Array.isArray(pairs) || pairs.length < minimum) {
    throw new Error(`Enter at least ${minimum} common point pairs.`);
  }
  return pairs.map((pair, index) => {
    const values = [pair.sourceE, pair.sourceN, pair.targetE, pair.targetN].map(Number);
    if (values.some((value) => !Number.isFinite(value))) throw new Error(`Common point ${index + 1} has invalid coordinates.`);
    return { sourceE: values[0], sourceN: values[1], targetE: values[2], targetN: values[3] };
  });
}

function residualStats(pairs, predict) {
  const residuals = pairs.map((pair, index) => {
    const computed = predict(pair);
    const residualE = pair.targetE - computed.easting;
    const residualN = pair.targetN - computed.northing;
    return { point: pair.name || `P${index + 1}`, residualE, residualN, magnitude: Math.hypot(residualE, residualN) };
  });
  const rms = Math.sqrt(residuals.reduce((sum, row) => sum + row.residualE ** 2 + row.residualN ** 2, 0) / (2 * residuals.length));
  return { residuals, rms };
}

export function fitSimilarity(pairs) {
  const points = validatePairs(pairs, 2);
  const means = points.reduce((mean, point) => ({
    sourceE: mean.sourceE + point.sourceE / points.length,
    sourceN: mean.sourceN + point.sourceN / points.length,
    targetE: mean.targetE + point.targetE / points.length,
    targetN: mean.targetN + point.targetN / points.length,
  }), { sourceE: 0, sourceN: 0, targetE: 0, targetN: 0 });
  const sourceScale = Math.sqrt(points.reduce((sum, point) =>
    sum + (point.sourceE - means.sourceE) ** 2 + (point.sourceN - means.sourceN) ** 2, 0) / points.length);
  if (sourceScale === 0) throw new Error("Common source points must not all have identical coordinates.");
  const design = [];
  const observations = [];
  points.forEach((point) => {
    const sourceE = (point.sourceE - means.sourceE) / sourceScale;
    const sourceN = (point.sourceN - means.sourceN) / sourceScale;
    design.push([sourceE, -sourceN], [sourceN, sourceE]);
    observations.push(point.targetE - means.targetE, point.targetN - means.targetN);
  });
  const [normalizedA, normalizedB] = solveLeastSquares(design, observations);
  const a = normalizedA / sourceScale;
  const b = normalizedB / sourceScale;
  const translationE = means.targetE - a * means.sourceE + b * means.sourceN;
  const translationN = means.targetN - b * means.sourceE - a * means.sourceN;
  const predict = (point) => ({
    easting: translationE + a * point.sourceE - b * point.sourceN,
    northing: translationN + b * point.sourceE + a * point.sourceN,
  });
  return {
    method: "2D similarity",
    translationE,
    translationN,
    scale: Math.hypot(a, b),
    rotationRadians: Math.atan2(b, a),
    ...residualStats(points, predict),
  };
}

export function fitAffine(pairs) {
  const points = validatePairs(pairs, 3);
  const means = points.reduce((mean, point) => ({
    sourceE: mean.sourceE + point.sourceE / points.length,
    sourceN: mean.sourceN + point.sourceN / points.length,
    targetE: mean.targetE + point.targetE / points.length,
    targetN: mean.targetN + point.targetN / points.length,
  }), { sourceE: 0, sourceN: 0, targetE: 0, targetN: 0 });
  const sourceScale = Math.sqrt(points.reduce((sum, point) =>
    sum + (point.sourceE - means.sourceE) ** 2 + (point.sourceN - means.sourceN) ** 2, 0) / points.length);
  if (sourceScale === 0) throw new Error("Common source points must not all have identical coordinates.");
  const design = [];
  const observations = [];
  points.forEach((point) => {
    const sourceE = (point.sourceE - means.sourceE) / sourceScale;
    const sourceN = (point.sourceN - means.sourceN) / sourceScale;
    design.push([sourceE, sourceN, 0, 0], [0, 0, sourceE, sourceN]);
    observations.push(point.targetE - means.targetE, point.targetN - means.targetN);
  });
  const [normalizedA, normalizedB, normalizedC, normalizedD] = solveLeastSquares(design, observations);
  const a = normalizedA / sourceScale;
  const b = normalizedB / sourceScale;
  const c = normalizedC / sourceScale;
  const d = normalizedD / sourceScale;
  const translationE = means.targetE - a * means.sourceE - b * means.sourceN;
  const translationN = means.targetN - c * means.sourceE - d * means.sourceN;
  const predict = (point) => ({
    easting: translationE + a * point.sourceE + b * point.sourceN,
    northing: translationN + c * point.sourceE + d * point.sourceN,
  });
  return {
    method: "2D affine",
    translationE,
    translationN,
    matrix: [[a, b], [c, d]],
    ...residualStats(points, predict),
  };
}
