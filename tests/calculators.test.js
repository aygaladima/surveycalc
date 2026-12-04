import test from "node:test";
import assert from "node:assert/strict";
import { parseAngle, parseBearing, formatQuadrantBearing } from "../src/lib/angles.js";
import { joinPolar } from "../src/lib/cogo.js";
import { coordinateArea } from "../src/lib/area.js";
import { adjustBowditch } from "../src/lib/traverse.js";
import { riseAndFall } from "../src/lib/levelling.js";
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
  assert.throws(() => parseBearing("N 91 E"), /between 0 and 90/);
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
