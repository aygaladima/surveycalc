import { convertSurveyUnit } from "../lib/units.js";

const quantityOptions = [["length", "Length"], ["area", "Area"], ["angle", "Angle"]];
const unitOptions = [
  ["m", "metre"], ["ft", "foot"], ["US survey ft", "US survey foot"], ["chain", "chain"],
  ["link", "link"], ["yd", "yard"], ["m²", "square metre"], ["ha", "hectare"],
  ["acre", "acre"], ["ft²", "square foot"], ["degrees", "decimal degrees"],
  ["dms", "degrees-minutes-seconds"], ["gon", "gon"], ["radians", "radians"],
];

export const unitConverterCalculator = {
  id: "unit-converter",
  group: "Basics and units",
  title: "Survey unit converter",
  hint: "Convert common surveying length, area, and angle units. US survey foot is kept distinct from the international foot.",
  example: { quantity: "length", value: "100", from: "m", to: "chain" },
  schema: [
    { name: "quantity", label: "Quantity", type: "select", options: quantityOptions },
    { name: "value", label: "Value", type: "text" },
    { name: "from", label: "From unit", type: "select", options: unitOptions },
    { name: "to", label: "To unit", type: "select", options: unitOptions },
  ],
  render: (renderField) => unitConverterCalculator.schema.map(renderField).join(""),
  compute: (input) => ({
    input: input.value,
    inputUnit: input.from,
    result: convertSurveyUnit({ quantity: input.quantity, value: input.value, from: input.from, to: input.to }),
  }),
  working: (result) => [`${result.input} ${result.inputUnit} converted to ${result.result.value} ${result.result.unit}.`],
};
