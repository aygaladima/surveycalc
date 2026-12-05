import { subdivideParcel } from "../lib/area.js";
import { renderPlanSvg } from "../ui/svg.js";

function parsePoints(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lines.map((line, i) => {
    const cols = line.split(",").map((p) => p.trim());
    const [name, easting, northing] = cols.length >= 3 ? cols : [`P${i + 1}`, cols[0], cols[1]];
    return { name, easting, northing };
  });
}

export const landSubdivisionCalculator = {
  id: "land-subdivision",
  group: "Coordinate geometry",
  title: "Land subdivision",
  hint: "Cut off a target area or divide a parcel in a ratio, parallel to a side or through a fixed boundary vertex.",
  example: {
    mode: "parallel",
    targetArea: "3000",
    ratio: "1:2",
    sideIndex: "0",
    points: "A,0,0\nB,100,0\nC,100,80\nD,0,80",
  },
  schema: [
    {
      name: "mode",
      label: "Subdivision method",
      type: "select",
      options: [
        ["parallel", "Cut target area parallel to a side"],
        ["ratio", "Divide in a : b ratio parallel to a side"],
        ["through-vertex", "Cut target area through a fixed vertex"],
      ],
    },
    { name: "targetArea", label: "Target cut-off area (m², for parallel / vertex)", type: "number", optional: true },
    { name: "ratio", label: "Division ratio a:b (for ratio mode)", type: "text", optional: true },
    { name: "sideIndex", label: "Reference side or vertex index (0 = first point/side)", type: "number" },
    { name: "points", label: "Parcel corners: name, easting, northing", type: "textarea" },
  ],
  render: (renderField) => landSubdivisionCalculator.schema.map(renderField).join(""),
  compute: (input) => {
    const res = subdivideParcel({
      points: parsePoints(input.points),
      mode: input.mode,
      targetArea: input.targetArea,
      ratio: input.ratio,
      sideIndex: input.sideIndex,
      fixedVertexIndex: input.sideIndex,
    });
    return {
      ...res,
      rows: res.cutLine.map((p, i) => ({ point: `Cut ${i + 1}`, easting: p.easting, northing: p.northing })),
    };
  },
  summary: (result, fmt) => [
    ["Total parcel area", `${fmt.formatNumber(result.totalArea)} m²`],
    ["Cut-off Part 1 area", `${fmt.formatNumber(result.desiredArea)} m²`],
    ["Remainder Part 2 area", `${fmt.formatNumber(result.remainderArea)} m²`],
    ["Cut endpoint 1", `${fmt.formatLength(result.cutLine[0].easting)} E, ${fmt.formatLength(result.cutLine[0].northing)} N`],
    ["Cut endpoint 2", `${fmt.formatLength(result.cutLine[1].easting)} E, ${fmt.formatLength(result.cutLine[1].northing)} N`],
  ],
  svg: (result) => renderPlanSvg({
    title: "Parcel subdivision cut line",
    polygons: [
      { points: result.part1, fill: "color-mix(in srgb, var(--success) 16%, transparent)", stroke: "var(--success)" },
      { points: result.part2, fill: "color-mix(in srgb, var(--accent) 12%, transparent)", stroke: "var(--accent)" },
    ],
    lines: [{ from: result.cutLine[0], to: result.cutLine[1], color: "var(--error)", width: 2.5, dashed: true, label: "Cut line" }],
    points: [
      ...result.original.map((p) => ({ ...p, label: p.name })),
      ...result.cutLine.map((p, i) => ({ ...p, label: `C${i + 1}`, color: "var(--error)" })),
    ],
  }),
  working: (result) => [
    `Total area = ${result.totalArea.toFixed(4)} m².`,
    `Part 1 = ${result.desiredArea.toFixed(4)} m²; Part 2 = ${result.remainderArea.toFixed(4)} m².`,
    `Cut line connects (${result.cutLine[0].easting.toFixed(4)}, ${result.cutLine[0].northing.toFixed(4)}) to (${result.cutLine[1].easting.toFixed(4)}, ${result.cutLine[1].northing.toFixed(4)}).`,
  ],
  table: {
    title: "Cut line coordinates",
    columns: [["point", "Point"], ["easting", "Easting", "length"], ["northing", "Northing", "length"]],
  },
};
