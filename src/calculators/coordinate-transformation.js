import { fitAffine, fitSimilarity } from "../lib/transformations.js";

function parsePairs(text) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines.map((line, index) => {
    const columns = line.split(",").map((part) => part.trim());
    if (columns.length < 5) throw new Error(`Common point row ${index + 1} needs name, source E/N, and target E/N.`);
    return {
      name: columns[0],
      sourceE: columns[1],
      sourceN: columns[2],
      targetE: columns[3],
      targetN: columns[4],
    };
  });
}

export const coordinateTransformationCalculator = {
  id: "coordinate-transformation",
  group: "Coordinate geometry",
  title: "2D common-point transformation",
  hint: "Fit a two-dimensional similarity or affine transformation from common control points and inspect residuals.",
  example: {
    method: "similarity",
    points: "A,0,0,100,200\nB,10,0,100,210\nC,0,10,90,200",
  },
  schema: [
    { name: "method", label: "Transformation", type: "select", options: [["similarity", "2D similarity"], ["affine", "2D affine"]] },
    { name: "points", label: "Points: name, source E, source N, target E, target N", type: "textarea" },
  ],
  render: (renderField) => coordinateTransformationCalculator.schema.map(renderField).join(""),
  compute: (input) => {
    const pairs = parsePairs(input.points);
    const transform = input.method === "affine" ? fitAffine(pairs) : fitSimilarity(pairs);
    return { ...transform, rows: transform.residuals };
  },
  working: (result) => [
    result.method === "2D similarity"
      ? `E₂ = tE + aE₁ − bN₁; N₂ = tN + bE₁ + aN₁; scale = ${result.scale}; rotation = ${result.rotationRadians} radians.`
      : `E₂ = tE + aE₁ + bN₁; N₂ = tN + cE₁ + dN₁; fitted matrix = [[${result.matrix[0].join(", ")}], [${result.matrix[1].join(", ")}]].`,
    `Translation: E ${result.translationE}; N ${result.translationN}.`,
    `Residual RMS per coordinate = ${result.rms}.`,
  ],
  table: {
    title: "Common-point residuals",
    columns: [["point", "Point"], ["residualE", "Residual E"], ["residualN", "Residual N"], ["magnitude", "Residual magnitude"]],
    totals: (result) => ({ point: "RMS", magnitude: result.rms }),
  },
};
