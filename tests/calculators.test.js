import test from "node:test";
import assert from "node:assert/strict";
import { parseAngle, parseBearing, formatQuadrantBearing } from "../src/lib/angles.js";
import { joinPolar } from "../src/lib/cogo.js";
import { coordinateArea } from "../src/lib/area.js";
import { adjustBowditch } from "../src/lib/traverse.js";
import { adjustTransit } from "../src/lib/traverse.js";
import { riseAndFall } from "../src/lib/levelling.js";
import { heightOfInstrument } from "../src/lib/height-of-instrument.js";
import { coordinateGeometry } from "../src/lib/coordinate-geometry.js";
import { fitAffine, fitSimilarity } from "../src/lib/transformations.js";
import { adjustInteriorAngles } from "../src/lib/angular-closure.js";
import { convertSurveyUnit } from "../src/lib/units.js";
import { calculators } from "../src/calculators/index.js";

test("registered calculators expose metadata, a usable example, and working steps", () => {
  for (const calculator of calculators) {
    assert.ok(calculator.id && calculator.group && calculator.title && calculator.hint);
    assert.ok(Array.isArray(calculator.schema) && calculator.schema.length > 0);
    assert.equal(typeof calculator.render, "function");
    const result = calculator.compute({ ...calculator.example });
    assert.ok(calculator.working(result).length > 0);
    assert.equal(typeof calculator.render((field) => field.name), "string");
  }
});

test("angle parsing accepts decimal, DMS, and quadrant bearings", () => {
  assert.ok(Math.abs(parseAngle("45 30 15") - (45.50416666666667 * Math.PI) / 180) < 1e-12);
  assert.ok(Math.abs(parseAngle("45°30′15″") - parseAngle("45 30 15")) < 1e-12);
  assert.ok(Math.abs(parseBearing("N 45 30 E") - (45.5 * Math.PI) / 180) < 1e-12);
  assert.equal(formatQuadrantBearing(parseBearing("S 20 W")), "S 20 W");
});

test("angle parser rejects invalid DMS and bearings outside the circle", () => {
  assert.throws(() => parseAngle("20 75"), /minutes or seconds/);
  assert.throws(() => parseBearing("361"), /between 0 and 360/);
  assert.throws(() => parseBearing("-1"), /between 0 and 360/);
  assert.throws(() => parseBearing("N 91 E"), /between 0 and 90/);
  assert.equal(parseBearing("360"), 0);
  assert.ok(Math.abs(parseBearing("90") - Math.PI / 2) < 1e-12);
  assert.ok(Math.abs(parseBearing("180") - Math.PI) < 1e-12);
});

test("join and polar gives cardinal components without rounding intermediates", () => {
  const result = joinPolar({ northing: 10, easting: 20, bearing: "90", distance: 25 });
  assert.ok(Math.abs(result.deltaN) < 1e-12);
  assert.ok(Math.abs(result.deltaE - 25) < 1e-12);
  assert.ok(Math.abs(result.end.northing - 10) < 1e-12);
  assert.equal(result.end.easting, 45);
});

test("Bowditch adjustment closes an imperfect four-leg traverse", () => {
  const result = adjustBowditch({
    northing: 0,
    easting: 0,
    legs: [
      { bearing: "90", distance: 100.02 },
      { bearing: "180", distance: 99.98 },
      { bearing: "270", distance: 100.01 },
      { bearing: "0", distance: 100 },
    ],
  });
  assert.ok(result.closingError > 0);
  assert.ok(Math.abs(result.closure.northing) < 1e-10);
  assert.ok(Math.abs(result.closure.easting) < 1e-10);
  assert.equal(result.rows.length, 4);
});

test("Bowditch rejects zero-length legs and too few sides", () => {
  assert.throws(() => adjustBowditch({ northing: 0, easting: 0, legs: [] }), /at least three/);
  assert.throws(() => adjustBowditch({
    northing: 0, easting: 0,
    legs: [{ bearing: "0", distance: 1 }, { bearing: "90", distance: 0 }, { bearing: "180", distance: 1 }],
  }), /greater than zero/);
});

test("coordinate area returns perimeter, orientation and unit conversions", () => {
  const result = coordinateArea([
    { name: "A", easting: 0, northing: 0 },
    { name: "B", easting: 100, northing: 0 },
    { name: "C", easting: 100, northing: 80 },
    { name: "D", easting: 0, northing: 80 },
  ]);
  assert.equal(result.area, 8000);
  assert.equal(result.perimeter, 360);
  assert.equal(result.hectares, 0.8);
  assert.equal(result.orientation, "Anticlockwise");
  assert.equal(result.selfIntersects, false);
});

test("coordinate area detects crossing boundaries and degenerate inputs", () => {
  const crossing = coordinateArea([
    { easting: 0, northing: 0 },
    { easting: 10, northing: 10 },
    { easting: 0, northing: 10 },
    { easting: 10, northing: 0 },
  ]);
  assert.equal(crossing.selfIntersects, true);
  assert.throws(() => coordinateArea([{ easting: 0, northing: 0 }, { easting: 1, northing: 1 }]), /at least three/);
  assert.throws(() => coordinateArea([
    { easting: 0, northing: 0 }, { easting: 1, northing: 1 }, { easting: 2, northing: 2 },
  ]), /area is zero/);
});

test("rise and fall levelling computes reduced levels and arithmetic check", () => {
  const result = riseAndFall({
    startRL: 100,
    readings: [
      { station: "BM", type: "BS", reading: 1.5 },
      { station: "TP1", type: "FS", reading: 2.0 },
      { station: "TP1", type: "BS", reading: 1.2 },
      { station: "P1", type: "IS", reading: 1.1 },
      { station: "TP2", type: "FS", reading: 1.6 },
      { station: "TP2", type: "BS", reading: 1.3 },
      { station: "END", type: "FS", reading: 1.5 },
    ],
  });
  assert.ok(Math.abs(result.endRL - 98.9) < 1e-12);
  assert.equal(result.setupCount, 3);
  assert.ok(Math.abs(result.arithmeticDifference - result.calculatedChange) < 1e-12);
});

test("rise and fall distributes known closing error by point", () => {
  const result = riseAndFall({
    startRL: 100,
    knownEndRL: 98.8,
    readings: [
      { station: "BM", type: "BS", reading: 1.5 },
      { station: "TP1", type: "FS", reading: 2.0 },
      { station: "TP1", type: "BS", reading: 1.2 },
      { station: "P1", type: "IS", reading: 1.1 },
      { station: "TP2", type: "FS", reading: 1.6 },
      { station: "TP2", type: "BS", reading: 1.3 },
      { station: "END", type: "FS", reading: 1.5 },
    ],
  });
  assert.ok(Math.abs(result.closingError - 0.1) < 1e-12);
  assert.ok(Math.abs(result.rows.at(-1).adjustedRL - 98.8) < 1e-12);
  assert.ok(Math.abs(result.rows[1].adjustedRL - result.rows[2].adjustedRL) < 1e-12);
});

test("rise and fall rejects invalid change-point booking", () => {
  assert.throws(() => riseAndFall({
    startRL: 100,
    readings: [
      { station: "BM", type: "BS", reading: 1 },
      { station: "TP", type: "BS", reading: 1 },
      { station: "END", type: "FS", reading: 1 },
    ],
  }), /same change point/);
});

test("coordinate observations report deltas, distance, azimuth, and quadrant bearing", () => {
  const result = coordinateGeometry([
    { name: "A", easting: 10, northing: 20 },
    { name: "B", easting: 40, northing: 60 },
    { name: "C", easting: 40, northing: 50 },
  ]);
  assert.equal(result.rows[0].deltaN, 40);
  assert.equal(result.rows[0].deltaE, 30);
  assert.equal(result.rows[0].distance, 50);
  assert.equal(result.rows[0].quadrantBearing, "N 36.8699 E");
  assert.equal(result.rows[1].azimuthDegrees, 180);
});

test("Transit adjustment closes a traverse by coordinate-component weights", () => {
  const result = adjustTransit({
    northing: 0,
    easting: 0,
    legs: [
      { bearing: "90", distance: 100.02 },
      { bearing: "180", distance: 99.98 },
      { bearing: "270", distance: 100.01 },
      { bearing: "0", distance: 100 },
    ],
  });
  assert.ok(Math.abs(result.closure.northing) < 1e-10);
  assert.ok(Math.abs(result.closure.easting) < 1e-10);
  assert.ok(Math.abs(result.rows.reduce((sum, row) => sum + row.correctionN, 0) + result.misclosureN) < 1e-12);
});

test("Height-of-instrument method reduces the same booking and adjusts known closure", () => {
  const result = heightOfInstrument({
    startRL: 100,
    knownEndRL: 98.8,
    readings: [
      { station: "BM", type: "BS", reading: 1.5 },
      { station: "TP1", type: "FS", reading: 2 },
      { station: "TP1", type: "BS", reading: 1.2 },
      { station: "P1", type: "IS", reading: 1.1 },
      { station: "TP2", type: "FS", reading: 1.6 },
      { station: "TP2", type: "BS", reading: 1.3 },
      { station: "END", type: "FS", reading: 1.5 },
    ],
  });
  assert.ok(Math.abs(result.endRL - 98.9) < 1e-12);
  assert.ok(Math.abs(result.rows.at(-1).adjustedRL - 98.8) < 1e-12);
  assert.equal(result.setupCount, 3);
});

test("2D similarity and affine fits recover known transformations", () => {
  const similarityPairs = [
    { sourceE: 0, sourceN: 0, targetE: 100, targetN: 200 },
    { sourceE: 10, sourceN: 0, targetE: 100, targetN: 210 },
    { sourceE: 0, sourceN: 10, targetE: 90, targetN: 200 },
  ];
  const similarity = fitSimilarity(similarityPairs);
  assert.ok(Math.abs(similarity.scale - 1) < 1e-12);
  assert.ok(Math.abs(similarity.rotationRadians - Math.PI / 2) < 1e-12);
  assert.ok(similarity.rms < 1e-12);

  const affinePairs = [
    { sourceE: 0, sourceN: 0, targetE: 10, targetN: 20 },
    { sourceE: 1, sourceN: 0, targetE: 12, targetN: 19.75 },
    { sourceE: 0, sourceN: 1, targetE: 10.5, targetN: 23 },
  ];
  const affine = fitAffine(affinePairs);
  assert.ok(Math.abs(affine.matrix[0][0] - 2) < 1e-12);
  assert.ok(Math.abs(affine.matrix[0][1] - 0.5) < 1e-12);
  assert.ok(Math.abs(affine.matrix[1][0] + 0.25) < 1e-12);
  assert.ok(Math.abs(affine.matrix[1][1] - 3) < 1e-12);
  assert.ok(affine.rms < 1e-12);
});

test("affine transformation rejects collinear control points", () => {
  assert.throws(() => fitAffine([
    { sourceE: 0, sourceN: 0, targetE: 0, targetN: 0 },
    { sourceE: 1, sourceN: 1, targetE: 1, targetN: 1 },
    { sourceE: 2, sourceN: 2, targetE: 2, targetN: 2 },
  ]), /linearly dependent/);
});

test("interior-angle closure checks a user tolerance and distributes correction", () => {
  const result = adjustInteriorAngles([
    { station: "A", angle: "90 00 00" },
    { station: "B", angle: "90 00 00" },
    { station: "C", angle: "90 00 00" },
    { station: "D", angle: "90 00 10" },
  ], 1);
  assert.equal(result.expectedDegrees, 360);
  assert.ok(Math.abs(result.misclosureArcseconds - 10) < 1e-8);
  assert.equal(result.passesTolerance, false);
  assert.ok(Math.abs(result.rows.reduce((sum, row) => sum + row.adjustedDegrees, 0) - 360) < 1e-12);
});

test("unit conversions distinguish survey foot and support angular formats", () => {
  const chain = convertSurveyUnit({ quantity: "length", value: 100, from: "m", to: "chain" });
  assert.ok(Math.abs(chain.value - 100 / 20.1168) < 1e-12);
  const surveyFeet = convertSurveyUnit({ quantity: "length", value: 1, from: "US survey ft", to: "m" });
  assert.equal(surveyFeet.value, 1200 / 3937);
  assert.ok(Math.abs(convertSurveyUnit({ quantity: "angle", value: "90", from: "degrees", to: "gon" }).value - 100) < 1e-12);
  assert.ok(Math.abs(convertSurveyUnit({ quantity: "angle", value: Math.PI, from: "radians", to: "degrees" }).value - 180) < 1e-12);
  assert.ok(Math.abs(convertSurveyUnit({ quantity: "angle", value: "45 30 00", from: "dms", to: "degrees" }).value - 45.5) < 1e-12);
  assert.throws(() => convertSurveyUnit({ quantity: "length", value: 1, from: "m", to: "ha" }), /same supported quantity/);
});
