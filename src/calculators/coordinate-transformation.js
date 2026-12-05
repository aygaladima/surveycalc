import { fitAffine, fitSimilarity } from "../lib/transformations.js";
import { renderPlanSvg } from "../ui/svg.js";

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

function parseExtraPoints(text) {
  const lines = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lines.map((line, i) => {
    const cols = line.split(",").map((p) => p.trim());
    if (cols.length < 2) throw new Error(`Point to transform row ${i + 1} needs easting, northing.`);
    const [name, easting, northing] = cols.length >= 3 ? cols : [`Q${i + 1}`, cols[0], cols[1]];
    return { name, easting: Number(easting), northing: Number(northing) };
  });
}

export const coordinateTransformationCalculator = {
  id: "coordinate-transformation",
  group: "Coordinate geometry",
  title: "2D common-point transformation",
  hint: "Fit a 2D conformal (4-parameter) or affine (6-parameter) transformation from common points and transform coordinates.",
  example: {
    method: "similarity",
    points: "A,0,0,100,200\nB,10,0,100,210\nC,0,10,90,200",
    extraPoints: "P1,5,5",
  },
  schema: [
    {
      name: "method",
      label: "Transformation",
      type: "select",
      options: [
        ["similarity", "2D conformal / similarity (4-param)"],
        ["affine", "2D affine (6-param)"],
      ],
    },
    { name: "points", label: "Common points: name, source E, source N, target E, target N", type: "textarea" },
    { name: "extraPoints", label: "Points to transform: name, source E, source N", type: "textarea", optional: true, rows: 3 },
  ],
  csvImport: {
    targetField: "points",
    targetLabel: "Common control points",
    placeholder: "name,sourceE,sourceN,targetE,targetN\nA,0,0,100,200",
    columns: [
      { key: "name", label: "Name", required: false, defaultValue: "P", aliases: ["point", "id", "name"] },
      { key: "sourceE", label: "Source E", required: true, aliases: ["se", "src_e", "source_e"] },
      { key: "sourceN", label: "Source N", required: true, aliases: ["sn", "src_n", "source_n"] },
      { key: "targetE", label: "Target E", required: true, aliases: ["te", "tgt_e", "target_e"] },
      { key: "targetN", label: "Target N", required: true, aliases: ["tn", "tgt_n", "target_n"] },
    ],
  },
  render: (renderField) => coordinateTransformationCalculator.schema.map(renderField).join(""),
  compute: (input) => {
    const pairs = parsePairs(input.points);
    const extras = parseExtraPoints(input.extraPoints);
    const transform = input.method === "affine" ? fitAffine(pairs, extras) : fitSimilarity(pairs, extras);
    return { ...transform, rows: transform.residuals };
  },
  summary: (result, fmt) => [
    ["Method", result.method],
    ["Translation E", fmt.formatLength(result.translationE)],
    ["Translation N", fmt.formatLength(result.translationN)],
    ["Residual RMS", fmt.formatLength(result.rms)],
    ...(result.scale === undefined ? [] : [["Scale factor", fmt.formatNumber(result.scale, 6)]]),
    ...(result.rotationRadians === undefined ? [] : [["Rotation", fmt.formatAngle(result.rotationRadians)]]),
  ],
  svg: (result) => result.transformedPoints?.length
    ? renderPlanSvg({
        title: "Transformed points in target frame",
        points: result.transformedPoints.map((p) => ({ easting: p.easting, northing: p.northing, label: p.name })),
      })
    : "",
  working: (result) => [
    result.method.includes("similarity")
      ? `E₂ = tE + aE₁ − bN₁; N₂ = tN + bE₁ + aN₁; scale = ${result.scale}; rotation = ${result.rotationRadians} rad.`
      : `E₂ = tE + aE₁ + bN₁; N₂ = tN + cE₁ + dN₁; fitted matrix = [[${result.matrix[0].join(", ")}], [${result.matrix[1].join(", ")}]].`,
    `Translation: E ${result.translationE}; N ${result.translationN}.`,
    `Residual RMS per coordinate = ${result.rms}.`,
  ],
  tables: (result) => [
    {
      title: "Common-point residuals",
      rowsKey: "rows",
      columns: [["point", "Point"], ["residualE", "Residual E", "length"], ["residualN", "Residual N", "length"], ["magnitude", "Magnitude", "length"]],
      totals: (res) => ({ point: "RMS", magnitude: res.rms }),
    },
    ...(result.transformedPoints?.length
      ? [{
          title: "Transformed coordinates",
          rowsKey: "transformedPoints",
          columns: [["name", "Point"], ["sourceE", "Src E"], ["sourceN", "Src N"], ["easting", "Target E", "length"], ["northing", "Target N", "length"]],
        }]
      : []),
  ],
};
