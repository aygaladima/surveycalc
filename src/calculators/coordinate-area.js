import { coordinateArea } from "../lib/area.js";
import { renderPlanSvg } from "../ui/svg.js";

function parsePoints(text) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 3) throw new Error("Enter at least three parcel points.");
  return lines.map((line, index) => {
    const columns = line.includes(",") ? line.split(",").map((part) => part.trim()) : line.split(/\s+/);
    if (columns.length < 2) throw new Error(`Point row ${index + 1} needs easting and northing.`);
    const [name, easting, northing] = columns.length >= 3
      ? columns
      : [`P${index + 1}`, columns[0], columns[1]];
    return { name, easting, northing };
  });
}

export const coordinateAreaCalculator = {
  id: "coordinate-area",
  group: "Coordinate geometry",
  title: "Area by coordinates",
  hint: "Calculate parcel area and perimeter with the shoelace cross-product method; clockwise or anticlockwise.",
  example: {
    points: "A,0,0\nB,100,0\nC,100,80\nD,0,80",
  },
  schema: [
    { name: "points", label: "Points: name, easting, northing (one per line)", type: "textarea" },
  ],
  csvImport: {
    targetField: "points",
    targetLabel: "Parcel boundary points",
    placeholder: "name,easting,northing\nA,0,0\nB,100,0\nC,100,80\nD,0,80",
    columns: [
      { key: "name", label: "Point name", required: false, defaultValue: "P", aliases: ["point", "beacon", "id", "name"] },
      { key: "easting", label: "Easting (m)", required: true, aliases: ["e", "x", "easting"] },
      { key: "northing", label: "Northing (m)", required: true, aliases: ["n", "y", "northing"] },
    ],
    validateRow: (r) => {
      if (!Number.isFinite(Number(r.easting)) || !Number.isFinite(Number(r.northing))) {
        throw new Error("Easting and northing must be numeric.");
      }
    },
  },
  render: (renderField) => coordinateAreaCalculator.schema.map(renderField).join(""),
  compute: (input) => coordinateArea(parsePoints(input.points)),
  summary: (result, fmt) => [
    ["Area (m²)", `${fmt.formatNumber(result.area)} m²`],
    ["Hectares", `${fmt.formatNumber(result.hectares)} ha`],
    ["Acres", `${fmt.formatNumber(result.acres)} acres`],
    ["Perimeter", fmt.formatLength(result.perimeter)],
    ["Point order", result.orientation],
    ["Boundary check", result.selfIntersects ? "Self-intersection detected" : "Passes (no crossing)"],
  ],
  svg: (result) => renderPlanSvg({
    title: `Parcel polygon (${result.orientation})`,
    polygons: [{ points: result.points }],
    points: result.points.map((p) => ({ ...p, label: p.name })),
  }),
  working: (result) => [
    `Signed area = ½ × Σ(EᵢNᵢ₊₁ − NᵢEᵢ₊₁) = ${result.signedArea} m²`,
    `Area = |signed area| = ${result.area} m² (${result.hectares} ha; ${result.acres} acres)`,
    `Perimeter = sum of boundary lengths = ${result.perimeter} m`,
  ],
  warnings: (result) => result.selfIntersects ? ["Boundary crosses itself; the shoelace area may not represent the intended parcel."] : [],
  table: {
    title: "Shoelace cross-product working",
    columns: [
      ["from", "From"],
      ["to", "To"],
      ["eastNorth", "EᵢNᵢ₊₁"],
      ["northEast", "NᵢEᵢ₊₁"],
      ["diff", "EᵢNᵢ₊₁ − NᵢEᵢ₊₁"],
      ["distance", "Side", "length"],
    ],
    totals: (result) => ({
      from: "Totals",
      eastNorth: result.rows.reduce((sum, row) => sum + row.eastNorth, 0),
      northEast: result.rows.reduce((sum, row) => sum + row.northEast, 0),
      diff: result.signedArea * 2,
      distance: result.perimeter,
    }),
  },
};
