// Pure RFC-4180-compatible CSV parser, column mapper, and row validator.

export function parseCsvText(text) {
  const input = String(text ?? "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(cell.trim());
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
      cell = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell.trim());
      if (row.some((v) => v !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v !== "")) rows.push(row);
  if (inQuotes) throw new Error("CSV contains an unclosed quoted field.");
  return rows;
}

export function detectHeaderRow(rows) {
  if (!rows.length) return false;
  const first = rows[0];
  const numericCount = first.filter((cell) => cell !== "" && Number.isFinite(Number(cell))).length;
  return numericCount < first.length / 2;
}

export function autoMapColumns(headers, targetColumns) {
  const mapping = {};
  const normalizedHeaders = headers.map((h, i) => ({
    index: i,
    text: String(h || "").toLowerCase().replace(/[^a-z0-9]/g, ""),
  }));

  for (const col of targetColumns) {
    const aliases = [col.key, col.label, ...(col.aliases || [])]
      .map((a) => String(a).toLowerCase().replace(/[^a-z0-9]/g, ""));
    let matched = normalizedHeaders.find((h) => aliases.includes(h.text));
    if (!matched) {
      matched = normalizedHeaders.find((h) => aliases.some((a) => a && h.text.includes(a)));
    }
    mapping[col.key] = matched ? matched.index : -1;
  }
  return mapping;
}

export function mapAndValidateCsv(rows, { hasHeader = true, mapping, targetColumns, validateRow }) {
  if (!Array.isArray(rows) || !rows.length) {
    throw new Error("CSV data is empty.");
  }
  const dataRows = hasHeader ? rows.slice(1) : rows;
  if (!dataRows.length) {
    throw new Error("CSV has a header row but no data rows.");
  }

  const preview = [];
  const validLines = [];

  dataRows.forEach((rawRow, idx) => {
    const rowNumber = hasHeader ? idx + 2 : idx + 1;
    const record = {};
    for (const col of targetColumns) {
      const colIndex = mapping[col.key];
      record[col.key] = colIndex !== undefined && colIndex >= 0 && colIndex < rawRow.length
        ? rawRow[colIndex]
        : (col.defaultValue ?? "");
    }
    let error = "";
    try {
      for (const col of targetColumns) {
        if (col.required && String(record[col.key] ?? "").trim() === "") {
          throw new Error(`Missing ${col.label}.`);
        }
      }
      if (validateRow) validateRow(record, idx);
    } catch (err) {
      error = err instanceof Error ? err.message : "Invalid row.";
    }
    preview.push({ rowNumber, record, error, valid: !error });
    if (!error) {
      validLines.push(targetColumns.map((col) => record[col.key]).join(","));
    }
  });

  return {
    preview,
    validCount: validLines.length,
    errorCount: preview.length - validLines.length,
    text: validLines.join("\n"),
  };
}
