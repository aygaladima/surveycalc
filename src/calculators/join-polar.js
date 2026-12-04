import { joinPolar } from "../lib/cogo.js";

export const joinPolarCalculator = {
  id: "join-polar",
  group: "Coordinate geometry",
  title: "Join and polar",
  hint: "Compute a new point from a start coordinate, whole-circle or quadrant bearing, and distance.",
  example: {
    northing: "1000",
    easting: "1000",
    bearing: "45 30 15",
    distance: "125.4",
  },
  schema: [
    { name: "northing", label: "Start northing (m)", type: "number" },
    { name: "easting", label: "Start easting (m)", type: "number" },
    { name: "bearing", label: "Bearing", type: "text" },
    { name: "distance", label: "Distance (m)", type: "number" },
  ],
  render: (renderField) => joinPolarCalculator.schema.map(renderField).join(""),
  compute: joinPolar,
  working: (result) => [
    `ΔN = ${result.distance} × cos(${result.bearingDegrees}°) = ${result.deltaN} m`,
    `ΔE = ${result.distance} × sin(${result.bearingDegrees}°) = ${result.deltaE} m`,
    `N₂ = ${result.start.northing} + ${result.deltaN} = ${result.end.northing} m`,
    `E₂ = ${result.start.easting} + ${result.deltaE} = ${result.end.easting} m`,
  ],
};
