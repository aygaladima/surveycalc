import { longitudinalSection } from "../lib/levelling-extras.js";
import { renderProfileSvg } from "../ui/svg.js";

function parseStations(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return lines.map((line, i) => {
    const cols = line.split(",").map((p) => p.trim());
    if (cols.length < 2) throw new Error(`Row ${i + 1} needs chainage, ground RL (or station, chainage, ground RL).`);
    const [station, chainage, groundRL] = cols.length >= 3 ? cols : [`CH ${cols[0]}`, cols[0], cols[1]];
    return { station, chainage, groundRL };
  });
}

export const longSectionCalculator = {
  id: "long-section",
  group: "Levelling and heights",
  title: "Longitudinal section & formation grade",
  hint: "Compute design formation levels along a gradient, and cut or fill depths at each chainage.",
  example: {
    startFormationRL: "102.500",
    gradePercent: "-1.25",
    stations: "CH0,0,103.10\nCH20,20,102.45\nCH40,40,101.80\nCH60,60,101.40\nCH80,80,101.95",
  },
  schema: [
    { name: "startFormationRL", label: "Starting formation RL (m)", type: "number" },
    { name: "gradePercent", label: "Design gradient (%)", type: "number" },
    { name: "stations", label: "Stations: station, chainage (m), ground RL (m)", type: "textarea" },
  ],
  csvImport: {
    targetField: "stations",
    targetLabel: "Longitudinal section stations",
    placeholder: "station,chainage,groundRL\nCH0,0,103.10",
    columns: [
      { key: "station", label: "Station", required: false, defaultValue: "CH", aliases: ["stn", "point", "station"] },
      { key: "chainage", label: "Chainage (m)", required: true, aliases: ["ch", "dist", "chainage"] },
      { key: "groundRL", label: "Ground RL (m)", required: true, aliases: ["rl", "elev", "ground"] },
    ],
  },
  render: (renderField) => longSectionCalculator.schema.map(renderField).join(""),
  compute: (input) => longitudinalSection({
    startFormationRL: input.startFormationRL,
    gradePercent: input.gradePercent,
    stations: parseStations(input.stations),
  }),
  summary: (result, fmt) => [
    ["Section length", fmt.formatLength(result.totalLength)],
    ["Design gradient", `${fmt.formatNumber(result.gradePercent)} %`],
    ["Maximum cut", fmt.formatLength(result.maxCut)],
    ["Maximum fill", fmt.formatLength(result.maxFill)],
  ],
  svg: (result) => renderProfileSvg({
    title: "Longitudinal section: ground (solid) vs formation (dashed)",
    series: [
      { points: result.rows.map((r) => ({ x: r.chainage, y: r.groundRL, label: r.station })), color: "var(--ink)" },
      { points: result.rows.map((r) => ({ x: r.chainage, y: r.formationRL })), color: "var(--accent)", dashed: true },
    ],
  }),
  working: (result) => result.rows.map((r) =>
    `${r.station} (CH ${r.chainage} m): Formation = ${r.formationRL.toFixed(4)} m, Ground = ${r.groundRL.toFixed(4)} m → ${r.status} ${Math.max(r.cut, r.fill).toFixed(4)} m`,
  ),
  table: {
    title: "Longitudinal section & cut/fill",
    columns: [
      ["station", "Station"], ["chainage", "Chainage", "length"], ["groundRL", "Ground RL", "length"],
      ["formationRL", "Formation RL", "length"], ["cut", "Cut", "length"], ["fill", "Fill", "length"], ["status", "Status"],
    ],
  },
};
