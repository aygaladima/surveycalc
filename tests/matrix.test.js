import test from "node:test";
import assert from "node:assert/strict";
import { cholesky, inverse, multiply, qr, transpose } from "../src/lib/matrix.js";

test("matrix multiplication, transpose, and inverse agree", () => {
  const matrix = [[4, 7], [2, 6]];
  assert.deepEqual(transpose([[1, 2, 3], [4, 5, 6]]), [[1, 4], [2, 5], [3, 6]]);
  const inverted = inverse(matrix);
  const identity = multiply(matrix, inverted);
  assert.ok(Math.abs(identity[0][0] - 1) < 1e-12);
  assert.ok(Math.abs(identity[1][1] - 1) < 1e-12);
  assert.ok(Math.abs(identity[0][1]) < 1e-12);
  assert.ok(Math.abs(identity[1][0]) < 1e-12);
});

test("Cholesky factor reconstructs a positive-definite matrix", () => {
  const matrix = [[4, 2], [2, 3]];
  const lower = cholesky(matrix);
  const reconstructed = multiply(lower, transpose(lower));
  assert.ok(Math.abs(reconstructed[0][0] - 4) < 1e-12);
  assert.ok(Math.abs(reconstructed[0][1] - 2) < 1e-12);
  assert.ok(Math.abs(reconstructed[1][1] - 3) < 1e-12);
});

test("QR decomposition returns orthogonal Q and reproduces the input", () => {
  const matrix = [[1, 1], [1, 0], [0, 1]];
  const { q, r } = qr(matrix);
  const product = multiply(q, r);
  product.forEach((row, i) => row.forEach((value, j) => assert.ok(Math.abs(value - matrix[i][j]) < 1e-12)));
  const orthogonal = multiply(transpose(q), q);
  assert.ok(Math.abs(orthogonal[0][0] - 1) < 1e-12);
  assert.ok(Math.abs(orthogonal[1][1] - 1) < 1e-12);
});

test("matrix operations report invalid dimensions and singular inputs", () => {
  assert.throws(() => multiply([[1, 2]], [[1, 2]]), /dimensions/);
  assert.throws(() => inverse([[1, 2], [2, 4]]), /singular/);
  assert.throws(() => cholesky([[1, 2], [2, 1]]), /positive-definite/);
});
