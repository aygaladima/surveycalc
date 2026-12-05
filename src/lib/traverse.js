import { formatDMS, formatQuadrantBearing, normalizeRadians, parseAngle, parseBearing } from "./angles.js";
import { coordinateArea } from "./area.js";

const RAD_TO_DEG = 180 / Math.PI;

function prepareTraverse(northing, easting, legs, minLegs = 3) {
  const startN = Number(northing);
  const startE = Number(easting);
  if (![startN, startE].every(Number.isFinite)) throw new Error("Start coordinates must be valid numbers.");
  if (!Array.isArray(legs) || legs.length < minLegs) throw new Error(`Enter at least ${minLegs} traverse legs.`);
  return {
    startN,
    startE,
    rows: legs.map((leg, index) => {
      const distance = Number(leg.distance);
      if (!Number.isFinite(distance) || distance <= 0) {
        throw new Error(`Leg ${index + 1} distance must be greater than zero.`);
      }
      const azimuth = leg.azimuth !== undefined ? normalizeRadians(leg.azimuth) : parseBearing(leg.bearing);
      return {
        station: leg.station || `Leg ${index + 1}`,
        bearing: leg.bearing ?? formatDMS(azimuth, 2),
        azimuth,
        bearingDegrees: azimuth * RAD_TO_DEG,
        bearingDms: formatDMS(azimuth, 2),
        distance,
        latitude: distance * Math.cos(azimuth),
        departure: distance * Math.sin(azimuth),
      };
    }),
  };
}

function adjustedResult(startN, startE, rows, correctionFor, targetN = startN, targetE = startE) {
  const perimeter = rows.reduce((sum, row) => sum + row.distance, 0);
  const sumLat = rows.reduce((sum, row) => sum + row.latitude, 0);
  const sumDep = rows.reduce((sum, row) => sum + row.departure, 0);
  const expectedLat = targetN - startN;
  const expectedDep = targetE - startE;
  const misclosureN = sumLat - expectedLat;
  const misclosureE = sumDep - expectedDep;
  const closingError = Math.hypot(misclosureN, misclosureE);
  let currentN = startN;
  let currentE = startE;
  const adjustedRows = rows.map((row) => {
    const [correctionN, correctionE] = correctionFor(row, rows, perimeter, misclosureN, misclosureE);
    const adjustedLatitude = row.latitude + correctionN;
    const adjustedDeparture = row.departure + correctionE;
    const adjustedDistance = Math.hypot(adjustedLatitude, adjustedDeparture);
    const adjustedAzimuth = normalizeRadians(Math.atan2(adjustedDeparture, adjustedLatitude));
    currentN += adjustedLatitude;
    currentE += adjustedDeparture;
    return {
      ...row,
      quadrantBearing: formatQuadrantBearing(row.azimuth),
      adjustedBearingDms: formatDMS(adjustedAzimuth, 2),
      adjustedDistance,
      correctionN,
      correctionE,
      adjustedLatitude,
      adjustedDeparture,
      northing: currentN,
      easting: currentE,
    };
  });
  return {
    rows: adjustedRows,
    start: { northing: startN, easting: startE },
    target: { northing: targetN, easting: targetE },
    perimeter,
    misclosureN,
    misclosureE,
    closingError,
    precisionRatio: closingError === 0 ? Infinity : perimeter / closingError,
    closure: { northing: currentN - targetN, easting: currentE - targetE },
    endCoordinates: { northing: currentN, easting: currentE },
  };
}

export function adjustBowditch({ northing, easting, legs, targetNorthing, targetEasting }) {
  const isLoop = targetNorthing === undefined && targetEasting === undefined;
  if (isLoop && (!Array.isArray(legs) || legs.length < 3)) {
    throw new Error("Enter at least three traverse legs.");
  }
  const { startN, startE, rows } = prepareTraverse(northing, easting, legs, isLoop ? 3 : 2);
  const tN = targetNorthing !== undefined && targetNorthing !== "" ? Number(targetNorthing) : startN;
  const tE = targetEasting !== undefined && targetEasting !== "" ? Number(targetEasting) : startE;
  return adjustedResult(startN, startE, rows, (row, _, perimeter, misclosureN, misclosureE) => [
    -misclosureN * (row.distance / perimeter),
    -misclosureE * (row.distance / perimeter),
  ], tN, tE);
}

export function adjustTransit({ northing, easting, legs, targetNorthing, targetEasting }) {
  const isLoop = targetNorthing === undefined && targetEasting === undefined;
  if (isLoop && (!Array.isArray(legs) || legs.length < 3)) {
    throw new Error("Enter at least three traverse legs.");
  }
  const { startN, startE, rows } = prepareTraverse(northing, easting, legs, isLoop ? 3 : 2);
  const tN = targetNorthing !== undefined && targetNorthing !== "" ? Number(targetNorthing) : startN;
  const tE = targetEasting !== undefined && targetEasting !== "" ? Number(targetEasting) : startE;
  const sumAbsLatitude = rows.reduce((sum, row) => sum + Math.abs(row.latitude), 0);
  const sumAbsDeparture = rows.reduce((sum, row) => sum + Math.abs(row.departure), 0);
  const misclosureN = rows.reduce((sum, row) => sum + row.latitude, 0) - (tN - startN);
  const misclosureE = rows.reduce((sum, row) => sum + row.departure, 0) - (tE - startE);
  if (sumAbsLatitude === 0 && misclosureN !== 0) {
    throw new Error("Transit adjustment cannot distribute northing error when every latitude is zero.");
  }
  if (sumAbsDeparture === 0 && misclosureE !== 0) {
    throw new Error("Transit adjustment cannot distribute easting error when every departure is zero.");
  }
  return adjustedResult(startN, startE, rows, (row) => [
    sumAbsLatitude === 0 ? 0 : -misclosureN * (Math.abs(row.latitude) / sumAbsLatitude),
    sumAbsDeparture === 0 ? 0 : -misclosureE * (Math.abs(row.departure) / sumAbsDeparture),
  ], tN, tE);
}

export function adjustCrandall({ northing, easting, legs, targetNorthing, targetEasting }) {
  const { startN, startE, rows } = prepareTraverse(northing, easting, legs, 2);
  const tN = targetNorthing !== undefined && targetNorthing !== "" ? Number(targetNorthing) : startN;
  const tE = targetEasting !== undefined && targetEasting !== "" ? Number(targetEasting) : startE;
  const misclosureN = rows.reduce((sum, row) => sum + row.latitude, 0) - (tN - startN);
  const misclosureE = rows.reduce((sum, row) => sum + row.departure, 0) - (tE - startE);

  let a11 = 0;
  let a12 = 0;
  let a22 = 0;
  for (const row of rows) {
    a11 += (row.latitude * row.latitude) / row.distance;
    a12 += (row.latitude * row.departure) / row.distance;
    a22 += (row.departure * row.departure) / row.distance;
  }
  const det = a11 * a22 - a12 * a12;
  if (Math.abs(det) < 1e-12) {
    throw new Error("Crandall adjustment requires legs in at least two distinct directions.");
  }
  const k1 = (-misclosureN * a22 + misclosureE * a12) / det;
  const k2 = (misclosureN * a12 - misclosureE * a11) / det;

  return adjustedResult(startN, startE, rows, (row) => {
    const vd = k1 * row.latitude + k2 * row.departure;
    return [vd * Math.cos(row.azimuth), vd * Math.sin(row.azimuth)];
  }, tN, tE);
}

export function computeFullTraverse({
  traverseType = "closed-loop",
  angleMode = "bearing",
  adjustmentMethod = "bowditch",
  startN,
  startE,
  endN = "",
  endE = "",
  startBearing = "",
  closingBearing = "",
  toleranceC = "",
  observations,
}) {
  if (!Array.isArray(observations) || observations.length < 2) {
    throw new Error("Enter at least two traverse legs / observations.");
  }
  const sN = Number(startN);
  const sE = Number(startE);
  if (!Number.isFinite(sN) || !Number.isFinite(sE)) {
    throw new Error("Start northing and easting must be valid numbers.");
  }
  if (traverseType === "closed-loop" && observations.length < 3) {
    throw new Error("A closed-loop traverse requires at least three legs.");
  }

  let angularMisclosureRad = null;
  let toleranceArcsec = null;
  let passesAngularTolerance = null;
  const n = observations.length;

  const parsedObs = observations.map((obs, idx) => {
    const dist = Number(obs.distance);
    if (!Number.isFinite(dist) || dist <= 0) {
      throw new Error(`Row ${idx + 1} distance must be greater than zero.`);
    }
    const rawAngle = obs.observation ?? obs.angle ?? obs.bearing;
    return {
      station: obs.station || `S${idx + 1}`,
      rawAngle,
      distance: dist,
    };
  });

  let legAzimuths;
  let correctedAngles = parsedObs.map(() => null);
  let observedAnglesRad = parsedObs.map(() => null);

  if (angleMode === "bearing") {
    legAzimuths = parsedObs.map((o) => parseBearing(o.rawAngle));
  } else {
    const startAz = parseBearing(startBearing);
    observedAnglesRad = parsedObs.map((o) => parseAngle(o.rawAngle));
    const sumObs = observedAnglesRad.reduce((s, a) => s + a, 0);

    if (traverseType === "closed-loop") {
      let expectedSum;
      if (angleMode === "interior") expectedSum = (n - 2) * Math.PI;
      else if (angleMode === "exterior") expectedSum = (n + 2) * Math.PI;
      else if (angleMode === "deflection") expectedSum = 2 * Math.PI;
      else throw new Error("Closed-loop angular closure supports interior, exterior, deflection, or bearing mode.");

      // For interior/exterior, check whether sum is closer to (n-2)*180 or (n+2)*180; deflection can be +-360
      if (angleMode === "deflection") {
        const target = sumObs >= 0 ? 2 * Math.PI : -2 * Math.PI;
        angularMisclosureRad = sumObs - target;
      } else {
        angularMisclosureRad = sumObs - expectedSum;
      }
      const perAngleCorr = -angularMisclosureRad / n;
      correctedAngles = observedAnglesRad.map((a) => a + perAngleCorr);
    } else if (traverseType === "closed-link") {
      if (String(closingBearing).trim() === "") {
        throw new Error("Closed-link traverse with observed angles requires a known closing bearing.");
      }
      const closeAz = parseBearing(closingBearing);
      // Propagate unadjusted azimuths through angles-to-right or deflection
      let az = startAz;
      for (let i = 0; i < n; i += 1) {
        if (i > 0 || angleMode !== "bearing") {
          if (angleMode === "deflection") {
            az = normalizeRadians(az + observedAnglesRad[i]);
          } else {
            // Standard clockwise angle to the right: forward Az = backAz + angle = az + 180 + angle
            az = normalizeRadians(az + Math.PI + observedAnglesRad[i]);
          }
        }
      }
      let diff = normalizeRadians(az - closeAz);
      if (diff > Math.PI) diff -= 2 * Math.PI;
      angularMisclosureRad = diff;
      const perAngleCorr = -angularMisclosureRad / n;
      correctedAngles = observedAnglesRad.map((a) => a + perAngleCorr);
    } else {
      correctedAngles = [...observedAnglesRad];
    }

    if (angularMisclosureRad !== null && String(toleranceC).trim() !== "") {
      const c = Number(toleranceC);
      if (!Number.isFinite(c) || c < 0) throw new Error("Tolerance constant c must be non-negative.");
      toleranceArcsec = c * Math.sqrt(n);
      passesAngularTolerance = Math.abs((angularMisclosureRad * RAD_TO_DEG) * 3600) <= toleranceArcsec + 1e-9;
    }

    legAzimuths = [];
    let currentAz = startAz;
    for (let i = 0; i < n; i += 1) {
      if (i === 0 && traverseType === "closed-loop") {
        // Leg 0 uses startAz directly as reference bearing of first course, then angles turn subsequent legs
        legAzimuths.push(currentAz);
        continue;
      }
      if (angleMode === "interior" || angleMode === "right") {
        currentAz = normalizeRadians(currentAz + Math.PI - (angleMode === "interior" ? correctedAngles[i] : -correctedAngles[i]));
      } else if (angleMode === "exterior" || angleMode === "left") {
        currentAz = normalizeRadians(currentAz + Math.PI + (angleMode === "exterior" ? correctedAngles[i] : -correctedAngles[i]));
      } else if (angleMode === "deflection") {
        currentAz = normalizeRadians(currentAz + correctedAngles[i]);
      } else {
        currentAz = normalizeRadians(currentAz + Math.PI + correctedAngles[i]);
      }
      legAzimuths.push(currentAz);
    }
  }

  const legs = parsedObs.map((o, i) => ({
    station: o.station,
    azimuth: legAzimuths[i],
    bearing: formatDMS(legAzimuths[i], 2),
    distance: o.distance,
  }));

  let targetN = sN;
  let targetE = sE;
  if (traverseType === "closed-link") {
    targetN = Number(endN);
    targetE = Number(endE);
    if (!Number.isFinite(targetN) || !Number.isFinite(targetE)) {
      throw new Error("Closed-link traverse requires valid target end northing and easting.");
    }
  }

  if (traverseType === "open") {
    const prep = prepareTraverse(sN, sE, legs, 1);
    let curN = sN;
    let curE = sE;
    const rows = prep.rows.map((r) => {
      curN += r.latitude;
      curE += r.departure;
      return {
        ...r,
        quadrantBearing: formatQuadrantBearing(r.azimuth),
        correctionN: 0,
        correctionE: 0,
        adjustedLatitude: r.latitude,
        adjustedDeparture: r.departure,
        northing: curN,
        easting: curE,
      };
    });
    return {
      traverseType,
      angleMode,
      adjustmentMethod: "open (unadjusted)",
      start: { northing: sN, easting: sE },
      endCoordinates: { northing: curN, easting: curE },
      perimeter: rows.reduce((s, r) => s + r.distance, 0),
      misclosureN: null,
      misclosureE: null,
      closingError: null,
      precisionRatio: null,
      angularMisclosureArcsec: angularMisclosureRad === null ? null : (angularMisclosureRad * RAD_TO_DEG) * 3600,
      toleranceArcsec,
      passesAngularTolerance,
      area: null,
      rows,
    };
  }

  const runMethod = (m) => {
    const opts = { northing: sN, easting: sE, legs, targetNorthing: targetN, targetEasting: targetE };
    if (m === "transit") return adjustTransit(opts);
    if (m === "crandall") return adjustCrandall(opts);
    return adjustBowditch(opts);
  };

  const primary = runMethod(adjustmentMethod === "compare" ? "bowditch" : adjustmentMethod);
  const transitAlt = adjustmentMethod === "compare" ? runMethod("transit") : null;

  let areaInfo = null;
  if (traverseType === "closed-loop" && primary.rows.length >= 3) {
    try {
      areaInfo = coordinateArea(primary.rows.map((r) => ({ name: r.station, easting: r.easting, northing: r.northing })));
    } catch {
      areaInfo = null;
    }
  }

  return {
    ...primary,
    traverseType,
    angleMode,
    adjustmentMethod,
    angularMisclosureArcsec: angularMisclosureRad === null ? null : (angularMisclosureRad * RAD_TO_DEG) * 3600,
    toleranceArcsec,
    passesAngularTolerance,
    transitComparisonRows: transitAlt ? transitAlt.rows : null,
    area: areaInfo ? areaInfo.area : null,
    hectares: areaInfo ? areaInfo.hectares : null,
  };
}

export function solveOmittedMeasurements({ legs }) {
  if (!Array.isArray(legs) || legs.length < 3) {
    throw new Error("Enter at least three legs in a closed traverse.");
  }

  const missingIndices = [];
  const parsed = legs.map((leg, i) => {
    const hasBearing = String(leg.bearing ?? "").trim() !== "" && String(leg.bearing).trim() !== "?";
    const hasDist = String(leg.distance ?? "").trim() !== "" && String(leg.distance).trim() !== "?";
    if (!hasBearing || !hasDist) missingIndices.push(i);
    return {
      index: i,
      station: leg.station || `L${i + 1}`,
      hasBearing,
      hasDist,
      azimuth: hasBearing ? parseBearing(leg.bearing) : null,
      distance: hasDist ? Number(leg.distance) : null,
    };
  });

  for (const leg of parsed) {
    if (leg.hasDist && (!Number.isFinite(leg.distance) || leg.distance <= 0)) {
      throw new Error(`Leg ${leg.station} distance must be greater than zero.`);
    }
  }

  const missingCount = parsed.reduce((c, l) => c + (l.hasBearing ? 0 : 1) + (l.hasDist ? 0 : 1), 0);
  if (missingCount === 0) throw new Error("Mark one or two missing values with '?' or leave them blank.");
  if (missingCount > 2) throw new Error("At most two scalar measurements (e.g. length and bearing of one leg, or two values across two legs) can be omitted.");

  let sumLat = 0;
  let sumDep = 0;
  for (const l of parsed) {
    if (l.hasBearing && l.hasDist) {
      sumLat += l.distance * Math.cos(l.azimuth);
      sumDep += l.distance * Math.sin(l.azimuth);
    }
  }

  // Case 1: One leg missing both distance and bearing
  if (missingIndices.length === 1) {
    const idx = missingIndices[0];
    const reqLat = -sumLat;
    const reqDep = -sumDep;
    const dist = Math.hypot(reqLat, reqDep);
    if (dist === 0) throw new Error("Known legs already close; omitted leg would have zero length.");
    const az = normalizeRadians(Math.atan2(reqDep, reqLat));
    parsed[idx].distance = dist;
    parsed[idx].azimuth = az;
    parsed[idx].solved = true;
    return {
      caseType: "Single leg (length and bearing omitted)",
      solutions: [{
        description: `Leg ${parsed[idx].station}`,
        distance: dist,
        azimuth: az,
        bearingDms: formatDMS(az, 2),
        quadrantBearing: formatQuadrantBearing(az),
      }],
      rows: parsed.map((l) => ({
        station: l.station,
        bearingDms: formatDMS(l.azimuth, 2),
        quadrantBearing: formatQuadrantBearing(l.azimuth),
        distance: l.distance,
        latitude: l.distance * Math.cos(l.azimuth),
        departure: l.distance * Math.sin(l.azimuth),
      })),
    };
  }

  // Case 2: Two legs each missing one value
  const [iA, iB] = missingIndices;
  const legA = parsed[iA];
  const legB = parsed[iB];

  // Subcase 2a: Both bearings known, both distances missing
  if (legA.hasBearing && legB.hasBearing && !legA.hasDist && !legB.hasDist) {
    const det = Math.cos(legA.azimuth) * Math.sin(legB.azimuth) - Math.sin(legA.azimuth) * Math.cos(legB.azimuth);
    if (Math.abs(det) < 1e-10) throw new Error("The two legs are parallel; distances cannot be uniquely resolved.");
    const dA = (-sumLat * Math.sin(legB.azimuth) + sumDep * Math.cos(legB.azimuth)) / det;
    const dB = (Math.cos(legA.azimuth) * (-sumDep) - Math.sin(legA.azimuth) * (-sumLat)) / det;
    if (dA <= 0 || dB <= 0) throw new Error("Computed distances are not positive; check the entered bearings.");
    legA.distance = dA;
    legB.distance = dB;
    return {
      caseType: "Two lengths omitted",
      solutions: [
        { description: `Leg ${legA.station} length`, distance: dA, azimuth: legA.azimuth, bearingDms: formatDMS(legA.azimuth, 2) },
        { description: `Leg ${legB.station} length`, distance: dB, azimuth: legB.azimuth, bearingDms: formatDMS(legB.azimuth, 2) },
      ],
      rows: parsed.map((l) => ({
        station: l.station,
        bearingDms: formatDMS(l.azimuth, 2),
        quadrantBearing: formatQuadrantBearing(l.azimuth),
        distance: l.distance,
        latitude: l.distance * Math.cos(l.azimuth),
        departure: l.distance * Math.sin(l.azimuth),
      })),
    };
  }

  // Subcase 2b: Both lengths known, both bearings missing
  if (!legA.hasBearing && !legB.hasBearing && legA.hasDist && legB.hasDist) {
    const reqN = -sumLat;
    const reqE = -sumDep;
    const c = Math.hypot(reqN, reqE);
    const a = legA.distance;
    const b = legB.distance;
    if (c === 0) throw new Error("Known legs already close; omitted bearings are indeterminate.");
    if (c > a + b + 1e-9 || c < Math.abs(a - b) - 1e-9) {
      throw new Error("Triangle inequality violated: the two omitted leg lengths cannot close the remaining gap.");
    }
    const baseAz = Math.atan2(reqE, reqN);
    const cosAlpha = Math.max(-1, Math.min(1, (a * a + c * c - b * b) / (2 * a * c)));
    const alpha = Math.acos(cosAlpha);
    // Two mirror solutions
    const azA1 = normalizeRadians(baseAz + alpha);
    const azB1 = normalizeRadians(Math.atan2(reqE - a * Math.sin(azA1), reqN - a * Math.cos(azA1)));
    const azA2 = normalizeRadians(baseAz - alpha);
    const azB2 = normalizeRadians(Math.atan2(reqE - a * Math.sin(azA2), reqN - a * Math.cos(azA2)));
    legA.azimuth = azA1;
    legB.azimuth = azB1;
    return {
      caseType: "Two bearings omitted (two geometric solutions)",
      solutions: [
        { description: `Solution 1 — ${legA.station} / ${legB.station}`, distance: a, azimuth: azA1, bearingDms: `${formatDMS(azA1, 2)} / ${formatDMS(azB1, 2)}` },
        { description: `Solution 2 — ${legA.station} / ${legB.station}`, distance: b, azimuth: azA2, bearingDms: `${formatDMS(azA2, 2)} / ${formatDMS(azB2, 2)}` },
      ],
      rows: parsed.map((l) => ({
        station: l.station,
        bearingDms: formatDMS(l.azimuth, 2),
        quadrantBearing: formatQuadrantBearing(l.azimuth),
        distance: l.distance,
        latitude: l.distance * Math.cos(l.azimuth),
        departure: l.distance * Math.sin(l.azimuth),
      })),
    };
  }

  // Subcase 2c: One length missing (legL) and one bearing missing (legB)
  const legMissingLen = !legA.hasDist ? legA : legB;
  const legMissingBrg = !legA.hasBearing ? legA : legB;
  const azL = legMissingLen.azimuth;
  const rB = legMissingBrg.distance;
  // dL * (cos azL, sin azL) + rB * (cos azB, sin azB) = (-sumLat, -sumDep)
  // => ||(-sumLat, -sumDep) - dL * u||^2 = rB^2
  const uN = Math.cos(azL);
  const uE = Math.sin(azL);
  const fN = sumLat;
  const fE = sumDep;
  const bCoef = 2 * (fN * uN + fE * uE);
  const cCoef = fN * fN + fE * fE - rB * rB;
  const disc = bCoef * bCoef - 4 * cCoef;
  if (disc < -1e-9) throw new Error("No real solution exists for the omitted length and bearing.");
  const sq = Math.sqrt(Math.max(0, disc));
  const candidates = [(-bCoef + sq) / 2, (-bCoef - sq) / 2].filter((d) => d > 0);
  if (!candidates.length) throw new Error("No positive-length solution exists.");
  const chosenD = candidates[0];
  const azB = normalizeRadians(Math.atan2(-sumDep - chosenD * uE, -sumLat - chosenD * uN));
  legMissingLen.distance = chosenD;
  legMissingBrg.azimuth = azB;

  return {
    caseType: "Length on one leg and bearing on another omitted",
    solutions: candidates.map((d, k) => {
      const bAz = normalizeRadians(Math.atan2(-sumDep - d * uE, -sumLat - d * uN));
      return {
        description: `Solution ${k + 1} (${legMissingLen.station} dist, ${legMissingBrg.station} brg)`,
        distance: d,
        azimuth: bAz,
        bearingDms: formatDMS(bAz, 2),
      };
    }),
    rows: parsed.map((l) => ({
      station: l.station,
      bearingDms: formatDMS(l.azimuth, 2),
      quadrantBearing: formatQuadrantBearing(l.azimuth),
      distance: l.distance,
      latitude: l.distance * Math.cos(l.azimuth),
      departure: l.distance * Math.sin(l.azimuth),
    })),
  };
}

export function computeSideShots({ stationN, stationE, backsightBearing = "", observationMode = "bearing", shots }) {
  const sN = Number(stationN);
  const sE = Number(stationE);
  if (!Number.isFinite(sN) || !Number.isFinite(sE)) {
    throw new Error("Occupied station coordinates must be valid numbers.");
  }
  if (!Array.isArray(shots) || !shots.length) {
    throw new Error("Enter at least one side shot.");
  }
  const bsAz = observationMode === "angle" ? parseBearing(backsightBearing) : 0;

  const rows = shots.map((shot, i) => {
    const dist = Number(shot.distance);
    if (!Number.isFinite(dist) || dist < 0) {
      throw new Error(`Side shot ${i + 1} distance must be zero or positive.`);
    }
    const az = observationMode === "angle"
      ? normalizeRadians(bsAz + parseAngle(shot.angle))
      : parseBearing(shot.angle);
    const dN = dist * Math.cos(az);
    const dE = dist * Math.sin(az);
    return {
      target: shot.target || `SS${i + 1}`,
      azimuth: az,
      bearingDms: formatDMS(az, 2),
      quadrantBearing: formatQuadrantBearing(az),
      distance: dist,
      deltaN: dN,
      deltaE: dE,
      northing: sN + dN,
      easting: sE + dE,
    };
  });

  return {
    occupied: { northing: sN, easting: sE },
    rows,
  };
}
