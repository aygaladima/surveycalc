import { heightOfInstrument } from "../lib/height-of-instrument.js";

function parseReadings(text) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error("Enter at least two staff readings.");
  return lines.map((line, index) => {
    const columns = line.includes(",") ? line.split(",").map((part) => part.trim()) : line.split(/\s+/);
    if (columns.length < 3) throw new Error(`Level row ${index + 1} needs station, type, and staff reading.`);
    return { station: columns[0], type: columns[1].toUpperCase(), reading: columns[2] };
  });
}

export const heightOfInstrumentCalculator = {
  id: "height-of-instrument",
  group: "Levelling",
  title: "Height of instrument",
  hint: "Reduce a booking by the height-of-collimation method and check the arithmetic closure.",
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
  render: (renderField) => heightOfInstrumentCalculator.schema.map(renderField).join(""),
  compute: (input) => heightOfInstrument({ ...input, readings: parseReadings(input.readings) }),
  working: (result) => [
    "HI = known reduced level + backsight.",
    "Reduced level = HI − intermediate sight or foresight.",
    `ΣBS − ΣFS = ${result.sumBS} − ${result.sumFS} = ${result.arithmeticDifference} m; change in RL = ${result.calculatedChange} m.`,
    result.closingError === null ? "No known closing RL was supplied." : `Closing error = ${result.closingError} m; correction is distributed by instrument set-up.`,
  ],
  table: {
    title: "Height-of-instrument booking",
    columns: [["station", "Station"], ["type", "Type"], ["reading", "Staff (m)"], ["height", "HI (m)"], ["rl", "RL (m)"], ["adjustedRL", "Adjusted RL (m)"]],
    totals: (result) => ({
      station: "Totals",
      type: "ΣBS − ΣFS",
      reading: `${result.sumBS} − ${result.sumFS}`,
      rl: result.endRL,
      adjustedRL: result.rows.at(-1).adjustedRL,
    }),
  },
};
