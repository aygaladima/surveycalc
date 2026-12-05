const SQ_METRES_PER_HECTARE = 10000;
const SQ_METRES_PER_ACRE = 43560 * 0.3048 * 0.3048;

function orientation(a, b, c) {
  return (b.easting - a.easting) * (c.northing - a.northing) - (b.northing - a.northing) * (c.easting - a.easting);
}

function onSegment(a, b, p) {
  return Math.min(a.easting, b.easting) <= p.easting + 1e-12 && p.easting <= Math.max(a.easting, b.easting) + 1e-12 &&
    Math.min(a.northing, b.northing) <= p.northing + 1e-12 && p.northing <= Math.max(a.northing, b.northing) + 1e-12;
}

function segmentsCross(a, b, c, d) {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  if ((o1 > 0 && o2 < 0 || o1 < 0 && o2 > 0) && (o3 > 0 && o4 < 0 || o3 < 0 && o4 > 0)) return true;
  if (Math.abs(o1) <= 1e-12 && onSegment(a, b, c)) return true;
  if (Math.abs(o2) <= 1e-12 && onSegment(a, b, d)) return true;
  if (Math.abs(o3) <= 1e-12 && onSegment(c, d, a)) return true;
  if (Math.abs(o4) <= 1e-12 && onSegment(c, d, b)) return true;
  return false;
}

export function hasSelfIntersection(points) {
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsCross(points[i], points[(i + 1) % n], points[j], points[(j + 1) % n])) return true;
    }
  }
  return false;
}

function normalizePolygon(points) {
  if (!Array.isArray(points) || points.length < 3) {
    throw new Error("Enter at least three boundary points to compute an area.");
  }
  return points.map((point, index) => {
    const easting = Number(point.easting);
    const northing = Number(point.northing);
    if (!Number.isFinite(easting) || !Number.isFinite(northing)) {
      throw new Error(`Point ${index + 1} needs valid easting and northing coordinates.`);
    }
    return { name: point.name || `P${index + 1}`, easting, northing };
  });
}

export function coordinateArea(points) {
  const normalized = normalizePolygon(points);
  let doubleSigned = 0;
  let perimeter = 0;
  const rows = normalized.map((current, index) => {
    const next = normalized[(index + 1) % normalized.length];
    const eastNorth = current.easting * next.northing;
    const northEast = current.northing * next.easting;
    const distance = Math.hypot(next.easting - current.easting, next.northing - current.northing);
    doubleSigned += eastNorth - northEast;
    perimeter += distance;
    return {
      from: current.name,
      to: next.name,
      easting: current.easting,
      northing: current.northing,
      eastNorth,
      northEast,
      diff: eastNorth - northEast,
      distance,
    };
  });

  const signedArea = doubleSigned / 2;
  const area = Math.abs(signedArea);
  const selfIntersects = hasSelfIntersection(normalized);
  if (area === 0 && !selfIntersects) throw new Error("The parcel area is zero; check that points are not collinear.");

  return {
    points: normalized,
    rows,
    signedArea,
    area,
    perimeter,
    hectares: area / SQ_METRES_PER_HECTARE,
    acres: area / SQ_METRES_PER_ACRE,
    orientation: signedArea > 0 ? "Anticlockwise" : "Clockwise",
    selfIntersects,
  };
}

export function areaByDMD(legs) {
  if (!Array.isArray(legs) || legs.length < 3) {
    throw new Error("Enter at least three closed-traverse courses for DMD area.");
  }
  const parsed = legs.map((leg, i) => {
    const lat = Number(leg.latitude);
    const dep = Number(leg.departure);
    if (!Number.isFinite(lat) || !Number.isFinite(dep)) {
      throw new Error(`Course ${i + 1} requires numeric latitude (ΔN) and departure (ΔE).`);
    }
    return { line: leg.line || `L${i + 1}`, latitude: lat, departure: dep };
  });

  const sumLat = parsed.reduce((s, r) => s + r.latitude, 0);
  const sumDep = parsed.reduce((s, r) => s + r.departure, 0);
  if (Math.hypot(sumLat, sumDep) > 1e-4) {
    throw new Error("Traverse latitudes and departures must close (ΣΔN ≈ 0, ΣΔE ≈ 0) before DMD area.");
  }

  let prevDmd = 0;
  let prevDep = 0;
  let sumDoubleArea = 0;
  const rows = parsed.map((row, i) => {
    const dmd = i === 0 ? row.departure : prevDmd + prevDep + row.departure;
    const doubleArea = dmd * row.latitude;
    sumDoubleArea += doubleArea;
    prevDmd = dmd;
    prevDep = row.departure;
    return { ...row, dmd, doubleArea };
  });

  const area = Math.abs(sumDoubleArea) / 2;
  return {
    rows,
    doubleAreaSum: sumDoubleArea,
    area,
    hectares: area / SQ_METRES_PER_HECTARE,
    acres: area / SQ_METRES_PER_ACRE,
  };
}

export function areaByOffsets({ spacing, offsets, method = "both" }) {
  const d = Number(spacing);
  if (!Number.isFinite(d) || d <= 0) throw new Error("Offset interval d must be greater than zero.");
  if (!Array.isArray(offsets) || offsets.length < 2) {
    throw new Error("Enter at least two offset ordinates.");
  }
  const y = offsets.map((val, i) => {
    const num = Number(val);
    if (!Number.isFinite(num) || num < 0) throw new Error(`Offset ${i + 1} must be a non-negative number.`);
    return num;
  });

  const trapArea = d * ((y[0] + y[y.length - 1]) / 2 + y.slice(1, -1).reduce((s, v) => s + v, 0));

  let simpsonArea = null;
  let simpsonNote = "";
  if (y.length >= 3 && y.length % 2 === 1) {
    const oddSum = y.slice(1, -1).filter((_, idx) => idx % 2 === 0).reduce((s, v) => s + v, 0);
    const evenSum = y.slice(1, -1).filter((_, idx) => idx % 2 === 1).reduce((s, v) => s + v, 0);
    simpsonArea = (d / 3) * (y[0] + y[y.length - 1] + 4 * oddSum + 2 * evenSum);
  } else {
    simpsonNote = "Simpson's 1/3 rule requires an odd number of offsets (even number of intervals); trapezoidal rule used for the last strip if needed.";
    if (y.length >= 4) {
      const nEven = y.length - 1; // odd count -> last strip trapezoidal
      const sub = y.slice(0, -1);
      const oddSum = sub.slice(1, -1).filter((_, idx) => idx % 2 === 0).reduce((s, v) => s + v, 0);
      const evenSum = sub.slice(1, -1).filter((_, idx) => idx % 2 === 1).reduce((s, v) => s + v, 0);
      simpsonArea = (d / 3) * (sub[0] + sub[sub.length - 1] + 4 * oddSum + 2 * evenSum) +
        d * ((y[nEven - 1] + y[nEven]) / 2);
    }
  }

  const rows = y.map((val, i) => ({
    station: `O${i}`,
    chainage: i * d,
    offset: val,
    simpsonFactor: i === 0 || i === y.length - 1 ? 1 : (i % 2 === 1 ? 4 : 2),
  }));

  return {
    method,
    spacing: d,
    intervals: y.length - 1,
    totalLength: (y.length - 1) * d,
    trapezoidalArea: trapArea,
    simpsonArea,
    simpsonNote,
    area: method === "simpson" && simpsonArea !== null ? simpsonArea : trapArea,
    rows,
  };
}

function polygonSignedArea(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const j = (i + 1) % pts.length;
    s += pts[i].easting * pts[j].northing - pts[i].northing * pts[j].easting;
  }
  return s / 2;
}

function clipPolygonHalfPlane(pts, a, b) {
  // Keeps left side of directed line a -> b (orientation(a, b, p) >= 0)
  const out = [];
  for (let i = 0; i < pts.length; i += 1) {
    const curr = pts[i];
    const prev = pts[(i + pts.length - 1) % pts.length];
    const currIn = orientation(a, b, curr) >= -1e-11;
    const prevIn = orientation(a, b, prev) >= -1e-11;
    if (currIn !== prevIn) {
      const oPrev = orientation(a, b, prev);
      const oCurr = orientation(a, b, curr);
      const t = oPrev / (oPrev - oCurr);
      out.push({
        name: "Cut",
        easting: prev.easting + t * (curr.easting - prev.easting),
        northing: prev.northing + t * (curr.northing - prev.northing),
      });
    }
    if (currIn) out.push(curr);
  }
  return out;
}

export function subdivideParcel({ points, mode = "parallel", targetArea, ratio = "1:1", sideIndex = 0, fixedVertexIndex = 0 }) {
  const base = coordinateArea(points);
  if (base.selfIntersects) throw new Error("Cannot subdivide a self-intersecting polygon.");
  // Ensure anticlockwise orientation internally
  const poly = base.signedArea > 0 ? [...base.points] : [...base.points].reverse();
  const totalArea = base.area;

  let desiredArea;
  if (mode === "ratio") {
    const parts = String(ratio).split(":").map((s) => Number(s.trim()));
    if (parts.length !== 2 || parts.some((p) => !Number.isFinite(p) || p <= 0)) {
      throw new Error("Ratio must be formatted as a:b with positive numbers (e.g. 2:3).");
    }
    desiredArea = totalArea * (parts[0] / (parts[0] + parts[1]));
  } else {
    desiredArea = Number(targetArea);
    if (!Number.isFinite(desiredArea) || desiredArea <= 0 || desiredArea >= totalArea) {
      throw new Error(`Target area must be between 0 and total area (${totalArea.toFixed(3)} m²).`);
    }
  }

  if (mode === "through-vertex") {
    const vIdx = ((Number(fixedVertexIndex) || 0) % poly.length + poly.length) % poly.length;
    const pivot = poly[vIdx];
    const ordered = [...poly.slice(vIdx), ...poly.slice(0, vIdx)];
    let accum = 0;
    for (let i = 1; i < ordered.length - 1; i += 1) {
      const a = ordered[i];
      const b = ordered[i + 1];
      const triArea = Math.abs(orientation(pivot, a, b)) / 2;
      if (accum + triArea >= desiredArea - 1e-10) {
        const needed = desiredArea - accum;
        const t = triArea === 0 ? 0 : Math.min(1, Math.max(0, needed / triArea));
        const cutPoint = {
          name: "Cut",
          easting: a.easting + t * (b.easting - a.easting),
          northing: a.northing + t * (b.northing - a.northing),
        };
        const part1 = [...ordered.slice(0, i + 1), cutPoint];
        const part2 = [pivot, cutPoint, ...ordered.slice(i + 1)];
        return {
          totalArea,
          desiredArea,
          remainderArea: totalArea - desiredArea,
          cutLine: [pivot, cutPoint],
          part1,
          part2,
          original: poly,
        };
      }
      accum += triArea;
    }
    throw new Error("Could not find a cut line through the selected vertex.");
  }

  // Parallel to side (or ratio parallel to side)
  const sIdx = ((Number(sideIndex) || 0) % poly.length + poly.length) % poly.length;
  const p1 = poly[sIdx];
  const p2 = poly[(sIdx + 1) % poly.length];
  const dx = p2.easting - p1.easting;
  const dy = p2.northing - p1.northing;
  const sideLen = Math.hypot(dx, dy);
  if (sideLen === 0) throw new Error("Reference side has zero length.");
  const ux = dx / sideLen;
  const uy = dy / sideLen;
  // Inward normal for anticlockwise polygon: (-uy, ux)
  const nx = -uy;
  const ny = ux;

  const projections = poly.map((p) => (p.easting - p1.easting) * nx + (p.northing - p1.northing) * ny);
  let lo = Math.min(...projections);
  let hi = Math.max(...projections);

  const areaAtOffset = (d) => {
    const a = { easting: p1.easting + d * nx, northing: p1.northing + d * ny };
    const b = { easting: p2.easting + d * nx, northing: p2.northing + d * ny };
    // Right side of a->b is between side and offset d: clip with (b -> a)
    const clipped = clipPolygonHalfPlane(poly, b, a);
    return clipped.length >= 3 ? Math.abs(polygonSignedArea(clipped)) : 0;
  };

  for (let iter = 0; iter < 80; iter += 1) {
    const mid = (lo + hi) / 2;
    if (areaAtOffset(mid) < desiredArea) lo = mid;
    else hi = mid;
  }
  const dOpt = (lo + hi) / 2;
  const lineA = { easting: p1.easting + dOpt * nx, northing: p1.northing + dOpt * ny };
  const lineB = { easting: p2.easting + dOpt * nx, northing: p2.northing + dOpt * ny };
  const part1 = clipPolygonHalfPlane(poly, lineB, lineA);
  const part2 = clipPolygonHalfPlane(poly, lineA, lineB);

  // Extract segment endpoints where cut line intersects polygon
  const cutPts = part1.filter((p) => p.name === "Cut");
  const cutLine = cutPts.length >= 2 ? [cutPts[0], cutPts[1]] : [lineA, lineB];

  return {
    totalArea,
    desiredArea: Math.abs(polygonSignedArea(part1)),
    remainderArea: Math.abs(polygonSignedArea(part2)),
    offsetDistance: dOpt,
    cutLine,
    part1,
    part2,
    original: poly,
  };
}
