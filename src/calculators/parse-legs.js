export function parseLegs(text) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) throw new Error("Enter at least three traverse legs.");
  return lines.map((line, index) => {
    const columns = line.includes(",") ? line.split(",").map((part) => part.trim()) : line.split(/\s+/);
    if (columns.length < 2) throw new Error(`Traverse row ${index + 1} needs a bearing and distance.`);
    const [station, bearing, distance] = columns.length >= 3
      ? columns
      : [`Leg ${index + 1}`, columns[0], columns[1]];
    if (!station || !bearing || distance === undefined) throw new Error(`Traverse row ${index + 1} is incomplete.`);
    return { station, bearing, distance };
  });
}
