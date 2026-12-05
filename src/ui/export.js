export function downloadFile(filename, contentText, type) {
  const blob = new Blob([contentText], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function csvEscape(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export function buildResultText(calculator, result, summaryItems) {
  const summary = summaryItems.map(([label, value]) => `${label}: ${value}`).join("\n");
  return `${calculator.title}\n${summary}`;
}

export function exportResultCsv(calculator, result, summaryItems, formatter) {
  const tables = calculator.tables ? calculator.tables(result) : (calculator.table ? [calculator.table] : []);
  const primary = tables.find((t) => Array.isArray(result[t.rowsKey || "rows"]));
  if (!primary) {
    const csv = `Result,Value\n${summaryItems.map(([key, value]) => `${csvEscape(key)},${csvEscape(value)}`).join("\n")}`;
    downloadFile(`${calculator.id}-results.csv`, csv, "text/csv");
    return;
  }
  const rowsData = result[primary.rowsKey || "rows"];
  const headers = primary.columns.map(([, label]) => csvEscape(label)).join(",");
  const rows = rowsData.map((row) =>
    primary.columns.map(([key, , kind]) => {
      const val = row[key];
      if (typeof val === "number" && kind === "length") return csvEscape(formatter.formatLength(val));
      if (typeof val === "number") return csvEscape(formatter.formatNumber(val));
      return csvEscape(val);
    }).join(","),
  );
  const totalRow = primary.totals ? primary.totals(result) : null;
  const totals = totalRow
    ? primary.columns.map(([key]) => csvEscape(typeof totalRow[key] === "number" ? formatter.formatNumber(totalRow[key]) : totalRow[key])).join(",")
    : null;
  downloadFile(`${calculator.id}-results.csv`, [headers, ...rows, ...(totals ? [totals] : [])].join("\n"), "text/csv");
}
