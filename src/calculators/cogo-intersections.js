import {
  intersectBearingBearing,
  intersectBearingDistance,
  intersectDistanceDistance,
  intersectLineCircle,
} from "../lib/cogo.js";
import { renderPlanSvg } from "../ui/svg.js";

export const cogoIntersectionsCalculator = {
  id: "cogo-intersections",
  group: "Coordinate geometry",
  title: "COGO intersections",
  hint: "Compute bearing-bearing, bearing-distance, distance-distance and line-circle intersections.",
  example: {
    mode: "bearing-bearing",
    eastingA: "1000.000",
    northingA: "2000.000",
    valA: "55 20 00",
    eastingB: "1250.000",
    northingB: "1980.000",
    valB: "320 15 00",
    easting2: "",
    northing2: "",
  },
  schema: [
    {
      name: "mode",
      label: "Intersection type",
      type: "select",
      options: [
        ["bearing-bearing", "Bearing – Bearing (from A & B)"],
        ["bearing-distance", "Bearing (from A) – Distance (from B)"],
        ["distance-distance", "Distance – Distance (from A & B)"],
        ["line-circle", "Line (A to P2) – Circle (center B, radius valB)"],
      ],
    },
    { name: "eastingA", label: "Station A easting (m)", type: "number" },
    { name: "northingA", label: "Station A northing (m)", type: "number" },
    { name: "valA", label: "Bearing from A (or Distance A in dist-dist)", type: "text" },
    { name: "eastingB", label: "Station / Center B easting (m)", type: "number" },
    { name: "northingB", label: "Station / Center B northing (m)", type: "number" },
    { name: "valB", label: "Bearing from B (or Distance / Radius from B)", type: "text" },
    { name: "easting2", label: "Line endpoint P2 easting (line-circle only)", type: "number", optional: true },
    { name: "northing2", label: "Line endpoint P2 northing (line-circle only)", type: "number", optional: true },
  ],
  render: (renderField) => cogoIntersectionsCalculator.schema.map(renderField).join(""),
  compute: (input) => {
    if (input.mode === "bearing-bearing") {
      const res = intersectBearingBearing({
        eastingA: input.eastingA, northingA: input.northingA, bearingA: input.valA,
        eastingB: input.eastingB, northingB: input.northingB, bearingB: input.valB,
      });
      return {
        ...res,
        mode: input.mode,
        rows: [{ label: "Intersection P", easting: res.intersection.easting, northing: res.intersection.northing, distanceA: res.distanceA, distanceB: res.distanceB }],
      };
    }
    if (input.mode === "bearing-distance") {
      const res = intersectBearingDistance({
        eastingA: input.eastingA, northingA: input.northingA, bearingA: input.valA,
        eastingC: input.eastingB, northingC: input.northingB, distanceC: input.valB,
      });
      return { ...res, mode: input.mode, rows: res.solutions };
    }
    if (input.mode === "distance-distance") {
      const res = intersectDistanceDistance({
        eastingA: input.eastingA, northingA: input.northingA, distanceA: input.valA,
        eastingB: input.eastingB, northingB: input.northingB, distanceB: input.valB,
      });
      return { ...res, mode: input.mode, rows: res.solutions };
    }
    const res = intersectLineCircle({
      easting1: input.eastingA, northing1: input.northingA,
      easting2: input.easting2, northing2: input.northing2,
      eastingC: input.eastingB, northingC: input.northingB, radius: input.valB,
    });
    return { ...res, mode: input.mode, rows: res.solutions };
  },
  summary: (result, fmt) => result.mode === "bearing-bearing"
    ? [
        ["Intersection E", fmt.formatLength(result.intersection.easting)],
        ["Intersection N", fmt.formatLength(result.intersection.northing)],
        ["Distance from A", fmt.formatLength(result.distanceA)],
        ["Distance from B", fmt.formatLength(result.distanceB)],
        ["Intersection angle", `${fmt.formatNumber(result.intersectionAngleDeg, 2)}°`],
      ]
    : [
        ["Solution 1 E, N", `${fmt.formatLength(result.solutions[0].easting)}, ${fmt.formatLength(result.solutions[0].northing)}`],
        ["Solution 2 E, N", `${fmt.formatLength(result.solutions[1].easting)}, ${fmt.formatLength(result.solutions[1].northing)}`],
      ],
  svg: (result) => {
    if (result.mode === "bearing-bearing") {
      return renderPlanSvg({
        title: "Bearing-bearing intersection",
        points: [
          { ...result.stationA, label: "A", fixed: true },
          { ...result.stationB, label: "B", fixed: true },
          { ...result.intersection, label: "P" },
        ],
        lines: [
          { from: result.stationA, to: result.intersection },
          { from: result.stationB, to: result.intersection },
        ],
      });
    }
    const c1 = result.stationA || { easting: 0, northing: 0 };
    const c2 = result.centerC || result.stationB;
    return renderPlanSvg({
      title: "COGO circle intersection",
      circles: [
        ...(c1.radius ? [{ ...c1 }] : []),
        ...(c2?.radius ? [{ ...c2 }] : []),
      ],
      points: [
        { ...c1, label: "A", fixed: true },
        { ...c2, label: "B", fixed: true },
        ...result.solutions.map((s, i) => ({ easting: s.easting, northing: s.northing, label: `P${i + 1}` })),
      ],
    });
  },
  working: (result) => result.rows.map((r) => `${r.label}: Easting = ${r.easting.toFixed(4)} m, Northing = ${r.northing.toFixed(4)} m`),
  table: {
    title: "Intersection solutions",
    columns: [["label", "Point"], ["easting", "Easting", "length"], ["northing", "Northing", "length"]],
  },
};
