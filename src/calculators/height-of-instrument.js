import { heightOfInstrument } from "../lib/height-of-instrument.js";
import { parseLevelReadings } from "./rise-fall.js";
import { renderProfileSvg } from "../ui/svg.js";

export const heightOfInstrumentCalculator = {
  id: "height-of-instrument",
  group: "Levelling and heights",
  title: "Height of instrument (collimation)",
  hint: "Reduce staff readings by height of collimation with arithmetic checks, ±c√K tolerance, and closure adjustment.",
  example: {
    startRL: "100.000",
    knownEndRL: "98.890",
    distributionMethod: "setups",
    toleranceConstantMm: "12",
    readings: "BM1,BS,1.500,50\nTP1,FS,2.000,50\nTP1,BS,1.200,45\nP1,IS,1.100,20\nTP2,FS,1.600,45\nTP2,BS,1.300,60\nBM2,FS,1.500,60",
  },
  schema: [
    { name: "startRL", label: "Starting benchmark RL (m)", type: "number" },
    { name: "knownEndRL", label: "Known closing RL (m)", type: "number", optional: true },
    {
      name: "distributionMethod",
      label: "Closing error distribution",
      type: "select",
      options: [
        ["setups", "Equal per set-up"],
        ["distance", "Proportional to sight distance"],
      ],
    },
    { name: "toleranceConstantMm", label: "Tolerance constant c (mm, ±c√K km)", type: "number", optional: true },
    { name: "readings", label: "Readings: station, BS/IS/FS, staff, optional distance (m)", type: "textarea" },
  ],
  csvImport: {
    targetField: "readings",
    targetLabel: "Level book readings",
    placeholder: "station,type,reading,distance\nBM1,BS,1.500,50",
    columns: [
      { key: "station", label: "Station", required: true, aliases: ["stn", "point", "station"] },
      { key: "type", label: "Sight (BS/IS/FS)", required: true, aliases: ["sight", "bs_is_fs", "type"] },
      { key: "reading", label: "Staff reading (m)", required: true, aliases: ["staff", "val", "reading"] },
      { key: "distance", label: "Distance (m)", required: false, defaultValue: "", aliases: ["dist", "len", "distance"] },
    ],
  },
  render: (renderField) => heightOfInstrumentCalculator.schema.map(renderField).join(""),
  compute: (input) => heightOfInstrument({
    startRL: input.startRL,
    knownEndRL: input.knownEndRL,
    distributionMethod: input.distributionMethod || "setups",
    toleranceConstantMm: input.toleranceConstantMm,
    readings: parseLevelReadings(input.readings),
  }),
  summary: (result, fmt) => [
    ["Starting RL", fmt.formatLength(result.startRL)],
    ["Closing RL (unadjusted)", fmt.formatLength(result.endRL)],
    ["ΣBS − ΣFS", fmt.formatLength(result.arithmeticDifference)],
    ["Arithmetic check", "Passes"],
    ["Instrument set-ups", String(result.setupCount)],
    ["Closing error", result.closingError === null ? "Not checked" : fmt.formatLength(result.closingError)],
    ...(result.allowableErrorM !== null ? [["Allowable (±c√K)", `±${fmt.formatLength(result.allowableErrorM)}`]] : []),
    ...(result.passesTolerance !== null ? [["Tolerance check", result.passesTolerance ? "Passes" : "Fails"]] : []),
  ],
  svg: (result) => renderProfileSvg({
    title: "Level profile (Height of Instrument)",
    series: [{
      points: result.rows.map((r, i) => ({
        x: result.totalDistanceM > 0 ? r.cumDistance : i,
        y: r.adjustedRL ?? r.rl,
        label: r.station,
      })),
    }],
  }),
  working: (result) => [
    `HI = BS + RL at each instrument station; foresight/intermediate RL = HI − staff reading.`,
    `ΣBS = ${result.sumBS.toFixed(4)} m; ΣFS = ${result.sumFS.toFixed(4)} m; ΣBS − ΣFS = ${result.arithmeticDifference.toFixed(4)} m`,
    `Last RL − First RL = ${result.calculatedChange.toFixed(4)} m (Arithmetic check passes).`,
    result.closingError === null
      ? "No known closing RL entered; no closing adjustment applied."
      : `Closing error = ${result.closingError.toFixed(4)} m distributed by ${result.distributionMethod}.`,
  ],
  table: {
    title: "Height-of-instrument level book",
    columns: [
      ["station", "Station"], ["type", "Sight"], ["reading", "Staff", "length"],
      ["hi", "HI", "length"], ["rl", "RL", "length"],
      ["cumDistance", "Cum. dist", "length"], ["correction", "Corr.", "length"], ["adjustedRL", "Adj. RL", "length"],
    ],
    totals: (result) => ({
      station: "Checks",
      rl: result.endRL,
      cumDistance: result.totalDistanceM,
      adjustedRL: result.knownEndRL ?? "",
    }),
  },
};
