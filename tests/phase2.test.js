import test from "node:test";
import assert from "node:assert/strict";
import { parseCsvText, detectHeaderRow, autoMapColumns, mapAndValidateCsv } from "../src/lib/csv.js";
import { computeAngleArithmetic, backBearing, parseBearing } from "../src/lib/angles.js";
import { computeMapScale, convertSurveyUnit, evaluatePrecision } from "../src/lib/units.js";
import {
  angleBetweenLines,
  intersectBearingBearing,
  intersectBearingDistance,
  intersectDistanceDistance,
  intersectLineCircle,
  offsetFromLine,
  pointAtChainageOffset,
} from "../src/lib/cogo.js";
import { areaByDMD, areaByOffsets, subdivideParcel } from "../src/lib/area.js";
import { adjustCrandall, computeFullTraverse, computeSideShots, solveOmittedMeasurements } from "../src/lib/traverse.js";
import { riseAndFall } from "../src/lib/levelling.js";
import { heightOfInstrument } from "../src/lib/height-of-instrument.js";
import {
  curvatureAndRefraction,
  inaccessibleObjectHeight,
  longitudinalSection,
  reciprocalLevelling,
  trigonometricLevelling,
  twoPegTest,
} from "../src/lib/levelling-extras.js";
import {
  applyDatumShift,
  ecefToGeodetic,
  geodeticToEcef,
  runDocumentedTransformation,
  transverseMercatorForward,
  transverseMercatorInverse,
} from "../src/lib/geodesy-core.js";
import { DATUM_SHIFTS, PROJECTIONS } from "../src/lib/geodetic-registry.js";

test("CSV parser, header detection, auto-mapping, and row-level validation work together", () => {
  const rows = parseCsvText('station,bearing,distance\n"A,1",90 00 00,100.5\nB,180 00 00,-5');
  assert.equal(rows.length, 3);
  assert.equal(rows[1][0], "A,1");
  assert.equal(detectHeaderRow(rows), true);

  const mapping = autoMapColumns(rows[0], [
    { key: "station", label: "Station", required: true },
    { key: "bearing", label: "Bearing", required: true },
    { key: "distance", label: "Distance", required: true },
  ]);
  assert.deepEqual(mapping, { station: 0, bearing: 1, distance: 2 });

  const mapped = mapAndValidateCsv(rows, {
    hasHeader: true,
    mapping,
    targetColumns: [
      { key: "station", label: "Station", required: true },
      { key: "bearing", label: "Bearing", required: true },
      { key: "distance", label: "Distance", required: true },
    ],
    validateRow: (r) => {
      if (Number(r.distance) <= 0) throw new Error("Distance must be positive.");
    },
  });
  assert.equal(mapped.validCount, 1);
  assert.equal(mapped.errorCount, 1);
  assert.match(mapped.preview[1].error, /positive/);
});

test("Module A: angle arithmetic, circular mean, slope units, map scale, and precision", () => {
  const circ = computeAngleArithmetic("359 59 50\n0 00 10", "circular-mean");
  assert.ok(Math.abs(circ.normalizedDegrees) < 1e-9 || Math.abs(circ.normalizedDegrees - 360) < 1e-9);
  assert.ok(Math.abs(backBearing(parseBearing("45")) - parseBearing("225")) < 1e-12);

  const slope = convertSurveyUnit({ quantity: "slope", value: "1:10", from: "ratio", to: "percent" });
  assert.ok(Math.abs(slope.value - 10) < 1e-12);

  const scale = computeMapScale({ scaleDenominator: "2500", mapDistanceMm: "40", groundAreaM2: "62500" });
  assert.equal(scale.computedGroundFromMapM, 100);
  assert.equal(scale.computedMapAreaFromGroundCm2, 100);

  const prec = evaluatePrecision({ misclosure: 0.02, distance: 200, minRatio: 5000 });
  assert.equal(prec.ratio, 10000);
  assert.equal(prec.passes, true);
});

test("Module B: COGO intersections, offsets, and angle between lines", () => {
  // Bearing-bearing 45° from (0,0) and 315° from (100,0) intersect at (50,50)
  const bb = intersectBearingBearing({
    eastingA: 0, northingA: 0, bearingA: "45",
    eastingB: 100, northingB: 0, bearingB: "315",
  });
  assert.ok(Math.abs(bb.intersection.easting - 50) < 1e-9);
  assert.ok(Math.abs(bb.intersection.northing - 50) < 1e-9);

  const bd = intersectBearingDistance({
    eastingA: 0, northingA: 0, bearingA: "90",
    eastingC: 50, northingC: 0, distanceC: 10,
  });
  assert.ok(Math.abs(bd.solutions[0].easting - 40) < 1e-9);
  assert.ok(Math.abs(bd.solutions[1].easting - 60) < 1e-9);

  // 3-4-5 triangle distance-distance intersection
  const dd = intersectDistanceDistance({
    eastingA: 0, northingA: 0, distanceA: 5,
    eastingB: 3, northingB: 0, distanceB: 4,
  });
  assert.ok(dd.solutions.some((s) => Math.abs(s.easting - 3) < 1e-9 && Math.abs(s.northing - 4) < 1e-9));

  const lc = intersectLineCircle({
    easting1: -10, northing1: 0, easting2: 10, northing2: 0,
    eastingC: 0, northingC: 0, radius: 5,
  });
  assert.ok(Math.abs(lc.solutions[0].easting + 5) < 1e-9);
  assert.ok(Math.abs(lc.solutions[1].easting - 5) < 1e-9);

  const off = offsetFromLine({
    easting1: 0, northing1: 0, easting2: 0, northing2: 100,
    eastingP: 15, northingP: 40,
  });
  assert.ok(Math.abs(off.chainage - 40) < 1e-9);
  assert.ok(Math.abs(off.offset - 15) < 1e-9);
  assert.equal(off.side, "Right of line");

  const pt = pointAtChainageOffset({
    easting1: 0, northing1: 0, easting2: 0, northing2: 100,
    chainage: 40, offset: 15,
  });
  assert.ok(Math.abs(pt.point.easting - 15) < 1e-9);
  assert.ok(Math.abs(pt.point.northing - 40) < 1e-9);

  const ang = angleBetweenLines({
    eastingV: 0, northingV: 0, eastingA: 0, northingA: 10, eastingB: 10, northingB: 0,
  });
  assert.ok(Math.abs(ang.clockwiseDegrees - 90) < 1e-9);
  assert.equal(ang.isPerpendicular, true);
});

test("Module B: DMD area, Trapezoidal/Simpson offsets, and land subdivision", () => {
  // Ghilani & Wolf Elementary Surveying (15th ed.) style closed rectangle 100x80
  const dmd = areaByDMD([
    { line: "AB", latitude: 0, departure: 100 },
    { line: "BC", latitude: 80, departure: 0 },
    { line: "CD", latitude: 0, departure: -100 },
    { line: "DA", latitude: -80, departure: 0 },
  ]);
  assert.equal(dmd.area, 8000);

  const off = areaByOffsets({ spacing: 10, offsets: [2, 4, 6, 4, 2] });
  assert.equal(off.trapezoidalArea, 160);
  assert.ok(Math.abs(off.simpsonArea - (10 / 3) * (2 + 2 + 4 * 8 + 2 * 6)) < 1e-12);

  const subParallel = subdivideParcel({
    points: [
      { name: "A", easting: 0, northing: 0 },
      { name: "B", easting: 100, northing: 0 },
      { name: "C", easting: 100, northing: 80 },
      { name: "D", easting: 0, northing: 80 },
    ],
    mode: "parallel",
    targetArea: 3000,
    sideIndex: 0,
  });
  assert.ok(Math.abs(subParallel.desiredArea - 3000) < 1e-6);
  assert.ok(Math.abs(subParallel.offsetDistance - 30) < 1e-6);

  const subVertex = subdivideParcel({
    points: [
      { name: "A", easting: 0, northing: 0 },
      { name: "B", easting: 100, northing: 0 },
      { name: "C", easting: 100, northing: 80 },
      { name: "D", easting: 0, northing: 80 },
    ],
    mode: "through-vertex",
    targetArea: 2000,
    fixedVertexIndex: 0,
  });
  assert.ok(Math.abs(subVertex.desiredArea - 2000) < 1e-6);
});

test("Module C: Full traverse, Crandall adjustment, omitted measurements, and side shots", () => {
  const trav = computeFullTraverse({
    traverseType: "closed-loop",
    angleMode: "interior",
    adjustmentMethod: "compare",
    startN: 1000,
    startE: 1000,
    startBearing: "90 00 00",
    toleranceC: "20",
    observations: [
      { station: "A", observation: "89 59 50", distance: 100.02 },
      { station: "B", observation: "90 00 10", distance: 99.98 },
      { station: "C", observation: "90 00 05", distance: 100.01 },
      { station: "D", observation: "89 59 55", distance: 100.00 },
    ],
  });
  assert.equal(trav.passesAngularTolerance, true);
  assert.ok(Math.abs(trav.closure.northing) < 1e-9);
  assert.ok(Math.abs(trav.closure.easting) < 1e-9);
  assert.ok(trav.transitComparisonRows.length === 4);
  assert.ok(Math.abs(trav.area - 10000) < 5);

  const crandall = adjustCrandall({
    northing: 0,
    easting: 0,
    legs: [
      { bearing: "90", distance: 100.05 },
      { bearing: "180", distance: 100.02 },
      { bearing: "270", distance: 100.00 },
      { bearing: "0", distance: 100.00 },
    ],
  });
  assert.ok(Math.abs(crandall.closure.northing) < 1e-9);
  assert.ok(Math.abs(crandall.closure.easting) < 1e-9);
  // Crandall holds bearings fixed: adjusted bearings match input azimuths
  assert.ok(Math.abs(Math.atan2(crandall.rows[0].adjustedDeparture, crandall.rows[0].adjustedLatitude) - Math.PI / 2) < 1e-12);

  const omitted1 = solveOmittedMeasurements({
    legs: [
      { station: "AB", bearing: "90", distance: "100" },
      { station: "BC", bearing: "180", distance: "80" },
      { station: "CD", bearing: "270", distance: "100" },
      { station: "DA", bearing: "?", distance: "?" },
    ],
  });
  assert.ok(Math.abs(omitted1.solutions[0].distance - 80) < 1e-9);
  assert.ok(Math.abs(omitted1.solutions[0].azimuth - 0) < 1e-9);

  const omitted2Len = solveOmittedMeasurements({
    legs: [
      { station: "AB", bearing: "90", distance: "100" },
      { station: "BC", bearing: "180", distance: "?" },
      { station: "CD", bearing: "270", distance: "?" },
      { station: "DA", bearing: "0", distance: "80" },
    ],
  });
  assert.ok(Math.abs(omitted2Len.solutions[0].distance - 80) < 1e-9);
  assert.ok(Math.abs(omitted2Len.solutions[1].distance - 100) < 1e-9);

  const shots = computeSideShots({
    stationN: 100, stationE: 200, backsightBearing: "0", observationMode: "angle",
    shots: [{ target: "P1", angle: "90", distance: 50 }],
  });
  assert.ok(Math.abs(shots.rows[0].easting - 250) < 1e-9);
  assert.ok(Math.abs(shots.rows[0].northing - 100) < 1e-9);
});

test("Module D: Distance-weighted levelling, ±c√K tolerance, two-peg, curvature, trig heights & long section", () => {
  const lvl = riseAndFall({
    startRL: 100,
    knownEndRL: 98.8,
    distributionMethod: "distance",
    toleranceConstantMm: "12",
    readings: [
      { station: "BM1", type: "BS", reading: 1.5, distance: 250 },
      { station: "TP1", type: "FS", reading: 2.0, distance: 250 },
      { station: "TP1", type: "BS", reading: 1.2, distance: 250 },
      { station: "END", type: "FS", reading: 1.5, distance: 250 },
    ],
  });
  assert.equal(lvl.totalDistanceKm, 1);
  assert.ok(Math.abs(lvl.allowableErrorM - 0.012) < 1e-12);
  assert.equal(lvl.passesTolerance, false);
  assert.ok(Math.abs(lvl.rows.at(-1).adjustedRL - 98.8) < 1e-12);

  const hi = heightOfInstrument({
    startRL: 100,
    knownEndRL: 98.8,
    distributionMethod: "distance",
    readings: [
      { station: "BM1", type: "BS", reading: 1.5, distance: 250 },
      { station: "TP1", type: "FS", reading: 2.0, distance: 250 },
      { station: "TP1", type: "BS", reading: 1.2, distance: 250 },
      { station: "END", type: "FS", reading: 1.5, distance: 250 },
    ],
  });
  assert.ok(Math.abs(hi.rows.at(-1).adjustedRL - 98.8) < 1e-12);

  const recip = reciprocalLevelling({ aFromA: 1.5, bFromA: 1.8, aFromB: 1.4, bFromB: 1.7, rlA: 50 });
  assert.ok(Math.abs(recip.rlB - 49.7) < 1e-12);

  // Schofield & Breach two-peg test style verification
  const peg = twoPegTest({ distAB: 60, distOffsetA: 5, a1: 1.425, b1: 1.685, a2: 1.512, b2: 1.790 });
  assert.ok(Math.abs(peg.trueHeightDiff - (-0.260)) < 1e-12);
  assert.ok(Math.abs(peg.collimationErrorOverD - (-0.018)) < 1e-12);

  const cr = curvatureAndRefraction({ distanceM: 1000, earthRadiusM: 6371000, refractionK: 0.13, observerHeightM: 2 });
  assert.ok(Math.abs(cr.curvature - 1e6 / (2 * 6371000)) < 1e-12);
  assert.ok(cr.horizonDistanceM > 5000);

  const trig = trigonometricLevelling({
    mode: "single", stationRL: 100, instrumentHeight: 1.5, targetHeight: 1.5,
    slopeDistance: 100, angleInput: "30 00 00",
  });
  assert.ok(Math.abs(trig.targetRL - (150 + trig.curvatureRefraction)) < 1e-9);

  const inacc = inaccessibleObjectHeight({
    baseLength: 40, angle1: "45", angle2: "30", station1RL: 10, staffOnBM: 1.2, instrumentHeight1: 0,
  });
  assert.ok(inacc.topRL > 11.2);

  const ls = longitudinalSection({
    startFormationRL: 100, gradePercent: 2,
    stations: [{ station: "A", chainage: 0, groundRL: 101 }, { station: "B", chainage: 50, groundRL: 100 }],
  });
  assert.equal(ls.rows[0].cut, 1);
  assert.equal(ls.rows[1].fill, 1);
});

test("Priority Core #5: EPSG Nigeria Belts, UTM round-trips (< 1 mm), datum shifts, and UNVERIFIED gate", () => {
  // Test round trip across all verified projections (Nigeria West/Mid/East, Minna UTM, WGS84 UTM)
  const testCoords = [
    ["EPSG:26391", 6.5244, 3.3792],
    ["EPSG:26392", 9.0765, 7.3986],
    ["EPSG:26393", 11.8333, 13.1500],
    ["EPSG:26331", 6.5244, 3.3792],
    ["EPSG:26332", 9.0765, 7.3986],
    ["EPSG:32631", 6.5244, 3.3792],
    ["EPSG:32632", 9.0765, 7.3986],
    ["EPSG:32633", 11.8333, 13.1500],
  ];

  for (const [epsg, lat, lon] of testCoords) {
    const proj = PROJECTIONS[epsg];
    const fwd = transverseMercatorForward({ latDeg: lat, lonDeg: lon, projection: proj });
    const inv = transverseMercatorInverse({ easting: fwd.easting, northing: fwd.northing, projection: proj });
    const latDiffMetres = Math.abs(inv.latDeg - lat) * 111320;
    const lonDiffMetres = Math.abs(inv.lonDeg - lon) * 111320 * Math.cos((lat * Math.PI) / 180);
    assert.ok(latDiffMetres < 1e-4, `${epsg} lat round-trip error ${latDiffMetres} m`);
    assert.ok(lonDiffMetres < 1e-4, `${epsg} lon round-trip error ${lonDiffMetres} m`);
  }

  // ECEF <-> Geodetic round trip
  const xyz = geodeticToEcef({ latDeg: 9.0765, lonDeg: 7.3986, h: 450, ellipsoidId: "WGS84" });
  const backGeo = ecefToGeodetic({ ...xyz, ellipsoidId: "WGS84" });
  assert.ok(Math.abs(backGeo.latDeg - 9.0765) < 1e-10);
  assert.ok(Math.abs(backGeo.lonDeg - 7.3986) < 1e-10);
  assert.ok(Math.abs(backGeo.h - 450) < 1e-6);

  // EPSG:1168 and EPSG:1754 Minna <-> WGS84 round trips
  const shifted1168 = applyDatumShift({ latDeg: 6.5, lonDeg: 3.4, h: 10, shiftDef: DATUM_SHIFTS["EPSG:1168"], direction: "forward" });
  const back1168 = applyDatumShift({ ...shifted1168, shiftDef: DATUM_SHIFTS["EPSG:1168"], direction: "inverse" });
  assert.ok(Math.abs(back1168.latDeg - 6.5) < 1e-9);
  assert.ok(Math.abs(back1168.lonDeg - 3.4) < 1e-9);

  const shifted1754 = applyDatumShift({ latDeg: 5.0, lonDeg: 6.5, h: 5, shiftDef: DATUM_SHIFTS["EPSG:1754"], direction: "forward" });
  const back1754 = applyDatumShift({ ...shifted1754, shiftDef: DATUM_SHIFTS["EPSG:1754"], direction: "inverse" });
  assert.ok(Math.abs(back1754.latDeg - 5.0) < 1e-9);
  assert.ok(Math.abs(back1754.lonDeg - 6.5) < 1e-9);

  // UNVERIFIED refusal gate test
  assert.throws(() => runDocumentedTransformation({
    mode: "datum-forward",
    datumShiftId: "UNVERIFIED_MINNA_NATIONAL_7P",
    latDeg: 6.5,
    lonDeg: 3.4,
    allowUnverified: false,
  }), /missing parameters|UNVERIFIED/);
});
