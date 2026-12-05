export function riseAndFall({
  startRL,
  knownEndRL = "",
  readings,
  distributionMethod = "setups",
  toleranceConstantMm = "",
}) {
  const initialRL = Number(startRL);
  if (!Number.isFinite(initialRL)) throw new Error("Starting reduced level must be a valid number.");
  if (!Array.isArray(readings) || readings.length < 2) throw new Error("Enter at least two staff readings.");
  if (readings[0].type !== "BS") throw new Error("The first reading must be a backsight (BS).");
  if (readings[readings.length - 1].type !== "FS") throw new Error("The final reading must be a foresight (FS).");

  let previousReading = Number(readings[0].reading);
  if (!Number.isFinite(previousReading) || previousReading < 0) throw new Error("Staff readings must be non-negative numbers.");
  let previousRL = initialRL;

  const parseDist = (d, idx) => {
    if (d === undefined || d === null || String(d).trim() === "") return 0;
    const val = Number(d);
    if (!Number.isFinite(val) || val < 0) throw new Error(`Distance at row ${idx + 1} must be non-negative.`);
    return val;
  };

  let cumDist = parseDist(readings[0].distance, 0);
  const firstRow = {
    ...readings[0],
    distance: cumDist,
    cumDistance: cumDist,
    rl: initialRL,
    rise: 0,
    fall: 0,
    change: 0,
    setupProgress: 0,
  };
  const rows = [firstRow];
  let sumBS = previousReading;
  let sumFS = 0;
  let sumRise = 0;
  let sumFall = 0;
  let setupCount = 1;
  let completedSetups = 0;

  for (let i = 1; i < readings.length; i += 1) {
    const current = readings[i];
    const staffReading = Number(current.reading);
    if (!Number.isFinite(staffReading) || staffReading < 0) {
      throw new Error(`Reading ${i + 1} must be a non-negative number.`);
    }
    if (!["BS", "IS", "FS"].includes(current.type)) throw new Error(`Reading ${i + 1} must be BS, IS, or FS.`);
    const segDist = parseDist(current.distance, i);

    if (current.type === "BS") {
      if (readings[i - 1].type !== "FS" || current.station !== readings[i - 1].station) {
        throw new Error(`Backsight at row ${i + 1} must follow a foresight on the same change point.`);
      }
      cumDist += segDist;
      sumBS += staffReading;
      setupCount += 1;
      rows.push({
        ...current,
        distance: segDist,
        cumDistance: cumDist,
        rl: previousRL,
        rise: 0,
        fall: 0,
        change: 0,
        changePointBacksight: true,
        setupProgress: completedSetups,
      });
      previousReading = staffReading;
      continue;
    }

    cumDist += segDist;
    const change = previousReading - staffReading;
    const rise = Math.max(change, 0);
    const fall = Math.max(-change, 0);
    sumRise += rise;
    sumFall += fall;
    const rl = previousRL + change;
    if (current.type === "FS") {
      sumFS += staffReading;
      completedSetups += 1;
    }
    rows.push({
      ...current,
      distance: segDist,
      cumDistance: cumDist,
      rl,
      rise,
      fall,
      change,
      setupProgress: completedSetups,
    });
    previousReading = staffReading;
    previousRL = rl;
  }

  const arithmeticDifference = sumBS - sumFS;
  const riseFallDifference = sumRise - sumFall;
  const calculatedChange = previousRL - initialRL;
  if (Math.abs(arithmeticDifference - calculatedChange) > 1e-8 ||
      Math.abs(riseFallDifference - calculatedChange) > 1e-8) {
    throw new Error("Arithmetic check failed; verify the backsight and foresight booking order.");
  }

  let closingError = null;
  const target = knownEndRL === "" || knownEndRL === null ? null : Number(knownEndRL);
  if (target !== null) {
    if (!Number.isFinite(target)) throw new Error("Known closing reduced level must be a valid number.");
    closingError = previousRL - target;
    if (distributionMethod === "distance") {
      if (cumDist <= 0) {
        throw new Error("Distance-based level adjustment requires sight distances greater than zero.");
      }
      rows.forEach((row) => {
        row.correction = -closingError * (row.cumDistance / cumDist);
        row.adjustedRL = row.rl + row.correction;
      });
    } else {
      rows.forEach((row) => {
        row.correction = -closingError * (row.setupProgress / setupCount);
        row.adjustedRL = row.rl + row.correction;
      });
    }
  }

  let allowableErrorM = null;
  let passesTolerance = null;
  const totalDistanceKm = cumDist / 1000;
  if (String(toleranceConstantMm).trim() !== "") {
    const c = Number(toleranceConstantMm);
    if (!Number.isFinite(c) || c < 0) throw new Error("Tolerance constant c (mm) must be non-negative.");
    if (totalDistanceKm > 0) {
      allowableErrorM = (c * Math.sqrt(totalDistanceKm)) / 1000;
      if (closingError !== null) {
        passesTolerance = Math.abs(closingError) <= allowableErrorM + 1e-12;
      }
    }
  }

  return {
    rows,
    startRL: initialRL,
    endRL: previousRL,
    knownEndRL: target,
    sumBS,
    sumFS,
    sumRise,
    sumFall,
    arithmeticDifference,
    riseFallDifference,
    calculatedChange,
    closingError,
    setupCount,
    totalDistanceM: cumDist,
    totalDistanceKm,
    distributionMethod,
    allowableErrorM,
    passesTolerance,
  };
}
