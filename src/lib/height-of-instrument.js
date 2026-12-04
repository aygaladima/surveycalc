export function heightOfInstrument({ startRL, knownEndRL = "", readings }) {
  const initialRL = Number(startRL);
  if (!Number.isFinite(initialRL)) throw new Error("Starting reduced level must be a valid number.");
  if (!Array.isArray(readings) || readings.length < 2) throw new Error("Enter at least two staff readings.");
  if (readings[0].type !== "BS") throw new Error("The first reading must be a backsight (BS).");
  if (readings[readings.length - 1].type !== "FS") throw new Error("The final reading must be a foresight (FS).");
  let sumBS = 0;
  let sumFS = 0;
  let setupCount = 0;
  let completedSetups = 0;
  let currentRL = initialRL;
  let height = null;
  const rows = [];

  readings.forEach((reading, index) => {
    const staff = Number(reading.reading);
    if (!["BS", "IS", "FS"].includes(reading.type) || !Number.isFinite(staff) || staff < 0) {
      throw new Error(`Reading ${index + 1} must be a non-negative number booked as BS, IS, or FS.`);
    }

    if (reading.type === "BS") {
      if (index > 0) {
        const previous = readings[index - 1];
        if (previous.type !== "FS" || previous.station !== reading.station) {
          throw new Error(`Backsight at row ${index + 1} must follow a foresight on the same change point.`);
        }
      }
      setupCount += 1;
      sumBS += staff;
      height = currentRL + staff;
      rows.push({ ...reading, reading: staff, height, rl: currentRL, setupProgress: completedSetups, changePointBacksight: index > 0 });
      return;
    }

    if (height === null) throw new Error(`Reading ${index + 1} has no instrument height.`);
    currentRL = height - staff;
    if (reading.type === "FS") {
      sumFS += staff;
      completedSetups += 1;
    }
    rows.push({ ...reading, reading: staff, height, rl: currentRL, setupProgress: completedSetups });
  });

  const arithmeticDifference = sumBS - sumFS;
  const calculatedChange = currentRL - initialRL;
  if (Math.abs(arithmeticDifference - calculatedChange) > 1e-8) {
    throw new Error("Arithmetic check failed; verify the backsight and foresight booking order.");
  }

  const target = knownEndRL === "" || knownEndRL === null ? null : Number(knownEndRL);
  if (target !== null) {
    if (!Number.isFinite(target)) throw new Error("Known closing reduced level must be a valid number.");
    rows.forEach((row) => {
      row.adjustedRL = row.rl - (currentRL - target) * (row.setupProgress / setupCount);
    });
  }
  return {
    rows,
    startRL: initialRL,
    endRL: currentRL,
    knownEndRL: target,
    sumBS,
    sumFS,
    arithmeticDifference,
    calculatedChange,
    closingError: target === null ? null : currentRL - target,
    setupCount,
  };
}
