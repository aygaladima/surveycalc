export function riseAndFall({ startRL, knownEndRL = "", readings }) {
  const initialRL = Number(startRL);
  if (!Number.isFinite(initialRL)) throw new Error("Starting reduced level must be a valid number.");
  if (!Array.isArray(readings) || readings.length < 2) throw new Error("Enter at least two staff readings.");
  if (readings[0].type !== "BS") throw new Error("The first reading must be a backsight (BS).");
  if (readings[readings.length - 1].type !== "FS") throw new Error("The final reading must be a foresight (FS).");

  let previousReading = Number(readings[0].reading);
  if (!Number.isFinite(previousReading) || previousReading < 0) throw new Error("Staff readings must be non-negative numbers.");
  let previousRL = initialRL;
  const firstRow = { ...readings[0], rl: initialRL, rise: 0, fall: 0, change: 0, setupProgress: 0 };
  const rows = [firstRow];
  let sumBS = previousReading;
  let sumFS = 0;
  let setupCount = 1;
  let completedSetups = 0;

  for (let i = 1; i < readings.length; i += 1) {
    const current = readings[i];
    const staffReading = Number(current.reading);
    if (!Number.isFinite(staffReading) || staffReading < 0) {
      throw new Error(`Reading ${i + 1} must be a non-negative number.`);
    }
    if (!["BS", "IS", "FS"].includes(current.type)) throw new Error(`Reading ${i + 1} must be BS, IS, or FS.`);

    if (current.type === "BS") {
      if (readings[i - 1].type !== "FS" || current.station !== readings[i - 1].station) {
        throw new Error(`Backsight at row ${i + 1} must follow a foresight on the same change point.`);
      }
      sumBS += staffReading;
      setupCount += 1;
      rows.push({
        ...current,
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

    const change = previousReading - staffReading;
    const rl = previousRL + change;
    if (current.type === "FS") {
      sumFS += staffReading;
      completedSetups += 1;
    }
    rows.push({
      ...current,
      rl,
      rise: Math.max(change, 0),
      fall: Math.max(-change, 0),
      change,
      setupProgress: completedSetups,
    });
    previousReading = staffReading;
    previousRL = rl;
  }

  const arithmeticDifference = sumBS - sumFS;
  const calculatedChange = previousRL - initialRL;
  if (Math.abs(arithmeticDifference - calculatedChange) > 1e-8) {
    throw new Error("Arithmetic check failed; verify the backsight and foresight booking order.");
  }

  let closingError = null;
  const target = knownEndRL === "" || knownEndRL === null ? null : Number(knownEndRL);
  if (target !== null) {
    if (!Number.isFinite(target)) throw new Error("Known closing reduced level must be a valid number.");
    closingError = previousRL - target;
    rows.forEach((row) => {
      row.adjustedRL = row.rl - closingError * (row.setupProgress / setupCount);
    });
  }

  return {
    rows,
    startRL: initialRL,
    endRL: previousRL,
    knownEndRL: target,
    sumBS,
    sumFS,
    arithmeticDifference,
    calculatedChange,
    closingError,
    setupCount,
  };
}
