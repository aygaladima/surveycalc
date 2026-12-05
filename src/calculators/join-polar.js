import { joinPolar } from "../lib/cogo.js";
import { renderPlanSvg } from "../ui/svg.js";

export const joinPolarCalculator = {
  id: "join-polar",
  group: "Coordinate geometry",
  title: "Join and polar",
  hint: "Compute ΔN, ΔE, quadrant, whole-circle and quadrant bearings, back bearing, and new coordinates.",
  example: { northing: "1000.000", easting: "500.000", bearing: "45 30 15", distance: "120.500" },
  schema: [
    { name: "northing", label: "Start northing (m)", type: "number" },
    { name: "easting", label: "Start easting (m)", type: "number" },
    { name: "bearing", label: "Bearing (DMS, decimal°, or N 45 30 E)", type: "text" },
    { name: "distance", label: "Horizontal distance (m)", type: "number" },
  ],
  render: (renderField) => joinPolarCalculator.schema.map(renderField).join(""),
  compute: (input) => joinPolar(input),
  summary: (result, fmt) => [
    ["New northing", fmt.formatLength(result.end.northing)],
    ["New easting", fmt.formatLength(result.end.easting)],
    ["Latitude (ΔN)", fmt.formatLength(result.deltaN)],
    ["Departure (ΔE)", fmt.formatLength(result.deltaE)],
    ["Whole-circle bearing", `${fmt.formatNumber(result.bearingDegrees)}° (${result.bearingDms})`],
    ["Quadrant & bearing", `${result.quadrant} · ${result.quadrantBearing}`],
    ["Back bearing", `${fmt.formatNumber(result.backAzimuthDegrees)}° (${result.backAzimuthDms})`],
    ["Distance", fmt.formatLength(result.distance)],
  ],
  svg: (result) => renderPlanSvg({
    title: "Polar radiation vector",
    points: [
      { ...result.start, label: "Start", fixed: true },
      { ...result.end, label: "New" },
    ],
    lines: [{ from: result.start, to: result.end, label: `${result.distance.toFixed(2)} m` }],
  }),
  working: (result) => [
    `Azimuth α = ${result.bearingDegrees.toFixed(6)}° (${result.bearingDms}); Quadrant: ${result.quadrant} (${result.quadrantBearing})`,
    `ΔN = D × cos(α) = ${result.distance} × cos(${result.bearingDegrees.toFixed(6)}°) = ${result.deltaN} m`,
    `ΔE = D × sin(α) = ${result.distance} × sin(${result.bearingDegrees.toFixed(6)}°) = ${result.deltaE} m`,
    `New Northing = ${result.start.northing} + (${result.deltaN}) = ${result.end.northing} m`,
    `New Easting = ${result.start.easting} + (${result.deltaE}) = ${result.end.easting} m`,
    `Back bearing = (α + 180°) mod 360° = ${result.backAzimuthDms}`,
  ],
};
