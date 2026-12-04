export function coordinateArea(points) {
  if (!Array.isArray(points) || points.length < 3) throw new Error("Enter at least three parcel points.");
  const normalized = points.map((point, index) => {
    const northing = Number(point.northing);
    const easting = Number(point.easting);
    if (![northing, easting].every(Number.isFinite)) {
      throw new Error(`Point ${index + 1} must have valid northing and easting values.`);
    }
    return { name: point.name || `P${index + 1}`, northing, easting };
  });

  const rows = normalized.map((point, index) => {
    const next = normalized[(index + 1) % normalized.length];
    return {
      from: point.name,
      to: next.name,
      eastNorth: point.easting * next.northing,
      northEast: point.northing * next.easting,
      distance: Math.hypot(next.northing - point.northing, next.easting - point.easting),
    };
  });
  const signedDoubleArea = rows.reduce((sum, row) => sum + row.eastNorth - row.northEast, 0);
  const area = Math.abs(signedDoubleArea) / 2;
  const selfIntersects = hasSelfIntersection(normalized);
  if (area === 0 && !selfIntersects) throw new Error("Parcel area is zero; check that the points are not collinear.");

  return {
    points: normalized,
    rows,
    signedArea: signedDoubleArea / 2,
    area,
    orientation: signedDoubleArea > 0 ? "Anticlockwise" : "Clockwise",
    perimeter: rows.reduce((sum, row) => sum + row.distance, 0),
    hectares: area / 10000,
    acres: area / 4046.8564224,
    selfIntersects,
  };
}

function hasSelfIntersection(points) {
  const count = points.length;
  const orient = (a, b, c) =>
    (b.easting - a.easting) * (c.northing - a.northing) -
    (b.northing - a.northing) * (c.easting - a.easting);
  const intersects = (a, b, c, d) => {
    const abC = orient(a, b, c);
    const abD = orient(a, b, d);
    const cdA = orient(c, d, a);
    const cdB = orient(c, d, b);
    return abC * abD < 0 && cdA * cdB < 0;
  };

  for (let i = 0; i < count; i += 1) {
    const nextI = (i + 1) % count;
    for (let j = i + 1; j < count; j += 1) {
      const nextJ = (j + 1) % count;
      if (i === j || nextI === j || nextJ === i) continue;
      if (intersects(points[i], points[nextI], points[j], points[nextJ])) return true;
    }
  }
  return false;
}
