import { angleBetweenLines, offsetFromLine, pointAtChainageOffset } from "../lib/cogo.js";
import { renderPlanSvg } from "../ui/svg.js";

export const cogoLinesOffsetsCalculator = {
  id: "cogo-lines-offsets",
  group: "Coordinate geometry",
  title: "Offsets, chainage & angle between lines",
  hint: "Find perpendicular offset and chainage from a line, compute coordinates at chainage/offset, or angle between lines.",
  example: {
    mode: "offset-from-line",
    easting1: "100.000",
    northing1: "100.000",
    easting2: "200.000",
    northing2: "100.000",
    easting3: "145.000",
    northing3: "122.500",
    chainage: "45.000",
    offset: "-22.500",
  },
  schema: [
    {
      name: "mode",
      label: "Calculation mode",
      type: "select",
      options: [
        ["offset-from-line", "Offset & chainage of point P from line A→B"],
        ["chainage-offset-to-point", "Point coordinates from chainage & right-hand offset along A→B"],
        ["angle-between-lines", "Angle between lines V→A and V→B (with parallel/perpendicular check)"],
      ],
    },
    { name: "easting1", label: "Point A (or Vertex V) easting (m)", type: "number" },
    { name: "northing1", label: "Point A (or Vertex V) northing (m)", type: "number" },
    { name: "easting2", label: "Point B (or A for angle) easting (m)", type: "number" },
    { name: "northing2", label: "Point B (or A for angle) northing (m)", type: "number" },
    { name: "easting3", label: "Target P (or B for angle) easting (m)", type: "number", optional: true },
    { name: "northing3", label: "Target P (or B for angle) northing (m)", type: "number", optional: true },
    { name: "chainage", label: "Chainage along A→B (m, for point mode)", type: "number", optional: true },
    { name: "offset", label: "Right-hand offset (+ right, − left, m)", type: "number", optional: true },
  ],
  render: (renderField) => cogoLinesOffsetsCalculator.schema.map(renderField).join(""),
  compute: (input) => {
    if (input.mode === "chainage-offset-to-point") {
      return {
        mode: input.mode,
        ...pointAtChainageOffset({
          easting1: input.easting1, northing1: input.northing1,
          easting2: input.easting2, northing2: input.northing2,
          chainage: input.chainage, offset: input.offset,
        }),
      };
    }
    if (input.mode === "angle-between-lines") {
      return {
        mode: input.mode,
        v: { easting: Number(input.easting1), northing: Number(input.northing1) },
        a: { easting: Number(input.easting2), northing: Number(input.northing2) },
        b: { easting: Number(input.easting3), northing: Number(input.northing3) },
        ...angleBetweenLines({
          eastingV: input.easting1, northingV: input.northing1,
          eastingA: input.easting2, northingA: input.northing2,
          eastingB: input.easting3, northingB: input.northing3,
        }),
      };
    }
    return {
      mode: "offset-from-line",
      ...offsetFromLine({
        easting1: input.easting1, northing1: input.northing1,
        easting2: input.easting2, northing2: input.northing2,
        eastingP: input.easting3, northingP: input.northing3,
      }),
    };
  },
  summary: (result, fmt) => {
    if (result.mode === "chainage-offset-to-point") {
      return [
        ["New point E", fmt.formatLength(result.point.easting)],
        ["New point N", fmt.formatLength(result.point.northing)],
        ["Chainage", fmt.formatLength(result.chainage)],
        ["Offset (+R / −L)", fmt.formatLength(result.offset)],
      ];
    }
    if (result.mode === "angle-between-lines") {
      return [
        ["Clockwise angle (VA→VB)", `${result.clockwiseDms} (${fmt.formatNumber(result.clockwiseDegrees)}°)`],
        ["Interior angle", `${result.interiorDms} (${fmt.formatNumber(result.interiorDegrees)}°)`],
        ["Geometry check", result.isParallel ? "Parallel" : result.isPerpendicular ? "Perpendicular (90°)" : "Oblique"],
      ];
    }
    return [
      ["Chainage from A", fmt.formatLength(result.chainage)],
      ["Perpendicular offset", fmt.formatLength(result.offset)],
      ["Side of line", result.side],
      ["Foot of perpendicular", `${fmt.formatLength(result.foot.easting)} E, ${fmt.formatLength(result.foot.northing)} N`],
    ];
  },
  svg: (result) => {
    if (result.mode === "offset-from-line") {
      return renderPlanSvg({
        title: "Chainage & perpendicular offset",
        points: [
          { ...result.lineStart, label: "A", fixed: true },
          { ...result.lineEnd, label: "B", fixed: true },
          { ...result.foot, label: "Foot" },
          { ...result.target, label: "P" },
        ],
        lines: [
          { from: result.lineStart, to: result.lineEnd },
          { from: result.foot, to: result.target, dashed: true, color: "var(--error)" },
        ],
      });
    }
    if (result.mode === "chainage-offset-to-point") {
      return renderPlanSvg({
        title: "Point from chainage & offset",
        points: [
          { ...result.lineStart, label: "A", fixed: true },
          { ...result.lineEnd, label: "B", fixed: true },
          { ...result.point, label: "P" },
        ],
        lines: [{ from: result.lineStart, to: result.lineEnd }],
      });
    }
    return renderPlanSvg({
      title: "Angle between lines V→A and V→B",
      points: [
        { ...result.v, label: "V", fixed: true },
        { ...result.a, label: "A" },
        { ...result.b, label: "B" },
      ],
      lines: [
        { from: result.v, to: result.a },
        { from: result.v, to: result.b },
      ],
    });
  },
  working: (result) => {
    if (result.mode === "chainage-offset-to-point") {
      return [
        `Unit direction along A→B: u = (ΔE/L, ΔN/L); right-hand normal = (uN, −uE).`,
        `P = A + ${result.chainage}·u + ${result.offset}·n = (${result.point.easting.toFixed(4)} E, ${result.point.northing.toFixed(4)} N).`,
      ];
    }
    if (result.mode === "angle-between-lines") {
      return [
        `Azimuth(V→A) = ${(result.azVA * 180 / Math.PI).toFixed(5)}°; Azimuth(V→B) = ${(result.azVB * 180 / Math.PI).toFixed(5)}°`,
        `Clockwise angle = ${result.clockwiseDms}; Interior angle = ${result.interiorDms}.`,
      ];
    }
    return [
      `Chainage = (P − A) · u = ${result.chainage.toFixed(4)} m`,
      `Signed right-hand offset = (P − A) × u = ${result.signedOffset.toFixed(4)} m (${result.side})`,
      `Foot of perpendicular = (${result.foot.easting.toFixed(4)} E, ${result.foot.northing.toFixed(4)} N)`,
    ];
  },
};
