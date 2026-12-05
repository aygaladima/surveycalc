import { areaByDMD, areaByOffsets } from "../lib/area.js";

function parseDmdLegs(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lines.map((line, i) => {
    const cols = line.split(",").map((p) => p.trim());
    if (cols.length < 2) throw new Error(`DMD row ${i + 1} needs line, latitude, departure.`);
    const [name, lat, dep] = cols.length >= 3 ? cols : [`L${i + 1}`, cols[0], cols[1]];
    return { line: name, latitude: lat, departure: dep };
  });
}

function parseOffsets(text) {
  return String(text)
    .split(/[\r\n,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export const areaDmdOffsetsCalculator = {
  id: "area-dmd-offsets",
  group: "Coordinate geometry",
  title: "Area by DMD, Trapezoidal & Simpson",
  hint: "Compute area by Double Meridian Distances (DMD) from closed latitudes/departures, or by Trapezoidal and Simpson's rules.",
  example: {
    mode: "offsets",
    spacing: "15",
    data: "0, 6.4, 8.2, 10.5, 9.8, 7.2, 0",
  },
  schema: [
    {
      name: "mode",
      label: "Area method",
      type: "select",
      options: [
        ["offsets", "Irregular boundary offsets (Trapezoidal & Simpson's 1/3)"],
        ["dmd", "Double Meridian Distances (line, latitude ΔN, departure ΔE)"],
      ],
    },
    { name: "spacing", label: "Uniform interval d (m, for offsets mode)", type: "number", optional: true },
    { name: "data", label: "Offsets (comma/space separated) OR DMD courses (line, ΔN, ΔE per line)", type: "textarea" },
  ],
  render: (renderField) => areaDmdOffsetsCalculator.schema.map(renderField).join(""),
  compute: (input) => {
    if (input.mode === "dmd") {
      return { mode: "dmd", ...areaByDMD(parseDmdLegs(input.data)) };
    }
    return {
      mode: "offsets",
      ...areaByOffsets({ spacing: input.spacing, offsets: parseOffsets(input.data) }),
    };
  },
  summary: (result, fmt) => result.mode === "dmd"
    ? [
        ["DMD Area (m²)", `${fmt.formatNumber(result.area)} m²`],
        ["Hectares", `${fmt.formatNumber(result.hectares)} ha`],
        ["Acres", `${fmt.formatNumber(result.acres)} acres`],
        ["Σ(DMD × ΔN)", fmt.formatNumber(result.doubleAreaSum)],
      ]
    : [
        ["Trapezoidal area", `${fmt.formatNumber(result.trapezoidalArea)} m²`],
        ["Simpson's 1/3 area", result.simpsonArea === null ? "N/A (<3 offsets)" : `${fmt.formatNumber(result.simpsonArea)} m²`],
        ["Baseline length", fmt.formatLength(result.totalLength)],
        ["Intervals", String(result.intervals)],
      ],
  warnings: (result) => result.simpsonNote ? [result.simpsonNote] : [],
  working: (result) => result.mode === "dmd"
    ? [
        "DMD₁ = ΔE₁; DMDᵢ = DMDᵢ₋₁ + ΔEᵢ₋₁ + ΔEᵢ",
        `2A = Σ(DMDᵢ × ΔNᵢ) = ${result.doubleAreaSum.toFixed(4)} → Area = ${result.area.toFixed(4)} m²`,
      ]
    : [
        `Trapezoidal: A = d × [½(O₀ + Oₙ) + ΣO_inner] = ${result.trapezoidalArea.toFixed(4)} m²`,
        ...(result.simpsonArea !== null
          ? [`Simpson's 1/3: A = (d/3) × [O₀ + Oₙ + 4·ΣO_odd + 2·ΣO_even] = ${result.simpsonArea.toFixed(4)} m²`]
          : []),
      ],
  table: {
    title: "Working table",
    columns: [["station", "Station"], ["line", "Line"], ["chainage", "Chainage", "length"], ["offset", "Offset", "length"], ["dmd", "DMD", "length"], ["doubleArea", "DMD × ΔN"]],
  },
};
