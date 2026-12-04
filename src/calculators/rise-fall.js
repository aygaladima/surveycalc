import { riseAndFall } from "../lib/levelling.js";

function parseReadings(text) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error("Enter at least two staff readings.");
  return lines.map((line, index) => {
    const columns = line.includes(",") ? line.split(",").map((part) => part.trim()) : line.split(/\s+/);
    if (columns.length < 3) throw new Error(`Level row ${index + 1} needs station, type, and staff reading.`);
    return { station: columns[0], type: columns[1].toUpperCase(), reading: columns[2] };
  });
}

export const riseFallCalculator = {
  id: "rise-fall",
  group: "Levelling",
  title: "Rise and fall levelling",
  hint: "Reduce a booked sequence of backsights, intermediate sights, and foresights and check the arithmetic.",
  example: {
    startRL: "100.000",
    knownEndRL: "",
    readings: "BM,BS,1.500\nTP1,FS,2.000\nTP1,BS,1.200\nP1,IS,1.100\nTP2,FS,1.600\nTP2,BS,1.300\nEND,FS,1.500",
  },
  schema: [
    { name: "startRL", label: "Starting reduced level (m)", type: "number" },
    { name: "knownEndRL", label: "Known closing reduced level (optional)", type: "number", optional: true },
    { name: "readings", label: "Readings: station, BS/IS/FS, staff reading (one per line)", type: "textarea" },
  ],
  render: (renderField) => riseFallCalculator.schema.map(renderField).join(""),
  compute: (input) => riseAndFall({ ...input, readings: parseReadings(input.readings) }),
  working: (result) => [
    `ΣBS − ΣFS = ${result.sumBS} − ${result.sumFS} = ${result.arithmeticDifference} m`,
    `Last RL − first RL = ${result.endRL} − ${result.startRL} = ${result.calculatedChange} m`,
    `Arithmetic check: ${Math.abs(result.arithmeticDifference - result.calculatedChange) < 1e-8 ? "Passes" : "Fails"}.`,
    result.closingError === null ? "No known closing reduced level was supplied; closure adjustment was not applied." : `Closing error = computed end RL − known end RL = ${result.closingError} m.`,
  ],
  table: {
    title: "Rise and fall booking",
    columns: [["station", "Station"], ["type", "Type"], ["reading", "Staff (m)"], ["rise", "Rise (m)"], ["fall", "Fall (m)"], ["rl", "RL (m)"], ["adjustedRL", "Adjusted RL (m)"]],
    totals: (result) => ({
      station: "Totals",
      type: "ΣBS − ΣFS",
      reading: `${result.sumBS} − ${result.sumFS}`,
      rise: result.rows.reduce((sum, row) => sum + row.rise, 0),
      fall: result.rows.reduce((sum, row) => sum + row.fall, 0),
      rl: result.endRL,
      adjustedRL: result.rows.at(-1).adjustedRL,
    }),
  },
};
