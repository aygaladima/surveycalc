function assertMatrix(matrix, name = "Matrix") {
  if (!Array.isArray(matrix) || matrix.length === 0 || !Array.isArray(matrix[0]) || matrix[0].length === 0) {
    throw new Error(`${name} must be a non-empty rectangular array.`);
  }
  const width = matrix[0].length;
  if (matrix.some((row) => !Array.isArray(row) || row.length !== width || row.some((value) => !Number.isFinite(value)))) {
    throw new Error(`${name} must contain finite values and have equal row lengths.`);
  }
}

export function transpose(matrix) {
  assertMatrix(matrix);
  return matrix[0].map((_, column) => matrix.map((row) => row[column]));
}

export function multiply(left, right) {
  assertMatrix(left, "Left matrix");
  assertMatrix(right, "Right matrix");
  if (left[0].length !== right.length) throw new Error("Matrix dimensions do not allow multiplication.");
  return left.map((row) =>
    right[0].map((_, column) => row.reduce((sum, value, index) => sum + value * right[index][column], 0)),
  );
}

export function inverse(matrix) {
  assertMatrix(matrix);
  if (matrix.length !== matrix[0].length) throw new Error("Only square matrices can be inverted.");
  const size = matrix.length;
  const augmented = matrix.map((row, index) => [
    ...row,
    ...Array.from({ length: size }, (_, column) => (index === column ? 1 : 0)),
  ]);
  for (let column = 0; column < size; column += 1) {
    let pivot = column;
    for (let row = column + 1; row < size; row += 1) {
      if (Math.abs(augmented[row][column]) > Math.abs(augmented[pivot][column])) pivot = row;
    }
    if (Math.abs(augmented[pivot][column]) <= Number.EPSILON) throw new Error("Matrix is singular and cannot be inverted.");
    [augmented[column], augmented[pivot]] = [augmented[pivot], augmented[column]];
    const divisor = augmented[column][column];
    augmented[column] = augmented[column].map((value) => value / divisor);
    for (let row = 0; row < size; row += 1) {
      if (row === column) continue;
      const factor = augmented[row][column];
      augmented[row] = augmented[row].map((value, index) => value - factor * augmented[column][index]);
    }
  }
  return augmented.map((row) => row.slice(size));
}

export function cholesky(matrix) {
  assertMatrix(matrix);
  if (matrix.length !== matrix[0].length) throw new Error("Cholesky decomposition requires a square matrix.");
  const size = matrix.length;
  const lower = Array.from({ length: size }, () => Array(size).fill(0));
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column <= row; column += 1) {
      const value = matrix[row][column] -
        lower[row].slice(0, column).reduce((sum, entry, index) => sum + entry * lower[column][index], 0);
      if (row === column) {
        if (value <= 0) throw new Error("Cholesky decomposition requires a positive-definite matrix.");
        lower[row][column] = Math.sqrt(value);
      } else {
        if (Math.abs(matrix[row][column] - matrix[column][row]) > 1e-12) {
          throw new Error("Cholesky decomposition requires a symmetric matrix.");
        }
        lower[row][column] = value / lower[column][column];
      }
    }
  }
  return lower;
}

export function qr(matrix) {
  assertMatrix(matrix);
  const rowCount = matrix.length;
  const columnCount = matrix[0].length;
  if (rowCount < columnCount) throw new Error("QR decomposition requires at least as many rows as columns.");
  const columns = transpose(matrix);
  const qColumns = [];
  const r = Array.from({ length: columnCount }, () => Array(columnCount).fill(0));
  const scale = Math.max(...columns.map((column) => Math.hypot(...column)));
  const rankTolerance = Number.EPSILON * Math.max(rowCount, columnCount) * scale * 100;
  for (let column = 0; column < columnCount; column += 1) {
    let vector = [...columns[column]];
    for (let prior = 0; prior < column; prior += 1) {
      const projection = qColumns[prior].reduce((sum, value, index) => sum + value * vector[index], 0);
      r[prior][column] = projection;
      vector = vector.map((value, index) => value - projection * qColumns[prior][index]);
    }
    const norm = Math.hypot(...vector);
    if (norm <= rankTolerance) throw new Error("Matrix columns are linearly dependent.");
    r[column][column] = norm;
    qColumns.push(vector.map((value) => value / norm));
  }
  return { q: transpose(qColumns), r };
}

export function solveLeastSquares(matrix, observations) {
  assertMatrix(matrix);
  if (!Array.isArray(observations) || observations.length !== matrix.length || observations.some((value) => !Number.isFinite(value))) {
    throw new Error("Observation vector must match the matrix row count and contain finite values.");
  }
  const { q, r } = qr(matrix);
  const projected = multiply(transpose(q), observations.map((value) => [value])).map((row) => row[0]);
  const solution = Array(r.length).fill(0);
  for (let row = r.length - 1; row >= 0; row -= 1) {
    if (Math.abs(r[row][row]) <= Number.EPSILON) throw new Error("Least-squares design matrix is rank deficient.");
    const known = r[row].slice(row + 1).reduce((sum, value, index) => sum + value * solution[row + index + 1], 0);
    solution[row] = (projected[row] - known) / r[row][row];
  }
  return solution;
}
