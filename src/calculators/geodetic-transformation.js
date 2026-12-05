import { formatDMS } from "../lib/angles.js";
import { runDocumentedTransformation } from "../lib/geodesy-core.js";
import { DATUM_SHIFTS, PROJECTIONS } from "../lib/geodetic-registry.js";

const PROJECTION_OPTIONS = Object.values(PROJECTIONS).map((p) => [p.id, `${p.epsg} — ${p.name}`]);
const SHIFT_OPTIONS = Object.values(DATUM_SHIFTS).map((s) => [s.id, `${s.name} [${s.status}]`]);

function parameterItemsFor(result) {
  const def = result.definition;
  const base = [
    ["Definition", `${def.name} (${def.epsg})`],
    ["Method", def.method],
    ["Source / Citation", `${def.source} (retrieved ${def.dateRetrieved})`],
    ["Area of use", def.areaOfUse],
    ["Stated accuracy", def.accuracy],
  ];
  if (result.ellipsoid) {
    base.push(["Ellipsoid", `${result.ellipsoid.name} (${result.ellipsoid.epsg}): a = ${result.ellipsoid.a} m, 1/f = ${result.ellipsoid.invF}`]);
  }
  if (result.sourceEllipsoid && result.targetEllipsoid) {
    base.push(["Source → Target datum", `${def.sourceDatum} (${result.sourceEllipsoid.name}) → ${def.targetDatum} (${result.targetEllipsoid.name})`]);
  }
  Object.entries(def.parameters || {}).forEach(([k, v]) => {
    base.push([`Param: ${k}`, String(v)]);
  });
  return base;
}

export const geodeticTransformationCalculator = {
  id: "geodetic-transformation",
  group: "Geodesy and projections",
  title: "Coordinate & datum transformation",
  hint: "Documented geographic ↔ projected (Nigeria belts, UTM) and Minna ↔ WGS 84 datum shifts with explicit parameters and verification gate.",
  example: {
    mode: "geo-to-proj",
    projectionId: "EPSG:26391",
    datumShiftId: "EPSG:1168",
    latDeg: "6.5244",
    lonDeg: "3.3792",
    h: "0",
    easting: "106766.498",
    northing: "279207.285",
    allowUnverified: false,
  },
  schema: [
    {
      name: "mode",
      label: "Transformation mode",
      type: "select",
      options: [
        ["geo-to-proj", "Geographic (lat, lon) → Projected (E, N)"],
        ["proj-to-geo", "Projected (E, N) → Geographic (lat, lon)"],
        ["datum-forward", "Datum shift forward (Minna → WGS 84)"],
        ["datum-inverse", "Datum shift inverse (WGS 84 → Minna)"],
      ],
    },
    { name: "projectionId", label: "Projected CRS definition", type: "select", options: PROJECTION_OPTIONS },
    { name: "datumShiftId", label: "Datum transformation definition", type: "select", options: SHIFT_OPTIONS },
    { name: "latDeg", label: "Latitude (° decimal, +N)", type: "number", optional: true },
    { name: "lonDeg", label: "Longitude (° decimal, +E)", type: "number", optional: true },
    { name: "h", label: "Ellipsoidal height (m, for datum shift)", type: "number", optional: true },
    { name: "easting", label: "Easting (m, for inverse projection)", type: "number", optional: true },
    { name: "northing", label: "Northing (m, for inverse projection)", type: "number", optional: true },
    { name: "allowUnverified", label: "Override verification gate (allow UNVERIFIED parameters)", type: "checkbox" },
  ],
  render: (renderField) => geodeticTransformationCalculator.schema.map(renderField).join(""),
  compute: (input) => runDocumentedTransformation({
    mode: input.mode,
    projectionId: input.projectionId,
    datumShiftId: input.datumShiftId,
    latDeg: input.latDeg,
    lonDeg: input.lonDeg,
    h: input.h || 0,
    easting: input.easting,
    northing: input.northing,
    allowUnverified: Boolean(input.allowUnverified),
  }),
  infoBlocks: (result) => [{
    title: "Explicit transformation definition & parameters",
    status: result.definition.status,
    note: `Units: ${result.definition.units}`,
    items: parameterItemsFor(result),
  }],
  summary: (result, fmt) => {
    if (result.mode === "geo-to-proj") {
      return [
        ["Easting", fmt.formatLength(result.easting)],
        ["Northing", fmt.formatLength(result.northing)],
        ["Grid convergence", `${fmt.formatNumber(result.convergenceDeg, 6)}° (${fmt.formatNumber(result.convergenceArcsec, 2)}″)`],
        ["Point scale factor (k)", fmt.formatNumber(result.pointScale, 8)],
      ];
    }
    if (result.mode === "proj-to-geo") {
      return [
        ["Latitude", `${fmt.formatNumber(result.latDeg, 8)}° (${formatDMS((result.latDeg * Math.PI) / 180, 4)})`],
        ["Longitude", `${fmt.formatNumber(result.lonDeg, 8)}° (${formatDMS((result.lonDeg * Math.PI) / 180, 4)})`],
        ["Grid convergence", `${fmt.formatNumber(result.convergenceDeg, 6)}°`],
        ["Point scale factor (k)", fmt.formatNumber(result.pointScale, 8)],
      ];
    }
    return [
      ["Shifted latitude", `${fmt.formatNumber(result.latDeg, 8)}° (${formatDMS((result.latDeg * Math.PI) / 180, 4)})`],
      ["Shifted longitude", `${fmt.formatNumber(result.lonDeg, 8)}° (${formatDMS((result.lonDeg * Math.PI) / 180, 4)})`],
      ["Shifted ellipsoidal h", fmt.formatLength(result.h)],
      ["Method executed", result.methodUsed],
    ];
  },
  working: (result) => [
    `Definition: ${result.definition.name} [${result.definition.epsg}] — Status: ${result.definition.status}`,
    `Source: ${result.definition.source} (retrieved ${result.definition.dateRetrieved})`,
    `Method: ${result.definition.method}; Area: ${result.definition.areaOfUse}`,
    ...(result.mode === "geo-to-proj"
      ? [`Krueger Transverse Mercator forward → E = ${result.easting.toFixed(4)} m, N = ${result.northing.toFixed(4)} m, k = ${result.pointScale.toFixed(8)}`]
      : result.mode === "proj-to-geo"
        ? [`Krueger Transverse Mercator inverse → φ = ${result.latDeg.toFixed(8)}°, λ = ${result.lonDeg.toFixed(8)}°`]
        : [`3D ECEF Helmert datum shift (${result.methodUsed}) → φ = ${result.latDeg.toFixed(8)}°, λ = ${result.lonDeg.toFixed(8)}°, h = ${result.h.toFixed(4)} m`]),
  ],
};
