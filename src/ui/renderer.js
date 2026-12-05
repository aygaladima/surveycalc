export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

export function fieldMarkup(field, currentInputs) {
  const value = currentInputs[field.name] ?? "";
  const optional = field.optional ? " (optional)" : "";
  const common = `id="field-${escapeHtml(field.name)}" name="${escapeHtml(field.name)}"`;
  if (field.type === "select") {
    return `<label class="field ${field.wide ? "field-wide" : ""}" for="field-${escapeHtml(field.name)}">${escapeHtml(field.label)}<select ${common}>${field.options.map(([optVal, label]) => `<option value="${escapeHtml(optVal)}" ${String(value) === String(optVal) ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}</select></label>`;
  }
  if (field.type === "checkbox") {
    const checked = value === true || value === "true" || value === "on";
    return `<label class="field field-wide checkbox-inline" for="field-${escapeHtml(field.name)}"><input ${common} type="checkbox" ${checked ? "checked" : ""}> <span>${escapeHtml(field.label)}</span></label>`;
  }
  if (field.type === "textarea") {
    return `<label class="field field-wide" for="field-${escapeHtml(field.name)}">${escapeHtml(field.label)}${optional}<textarea ${common} rows="${field.rows || 6}" spellcheck="false">${escapeHtml(value)}</textarea></label>`;
  }
  return `<label class="field ${field.wide ? "field-wide" : ""}" for="field-${escapeHtml(field.name)}">${escapeHtml(field.label)}${optional}<input ${common} type="${field.type === "number" ? "number" : "text"}" ${field.type === "number" ? 'step="any"' : ""} value="${escapeHtml(value)}"></label>`;
}

function formatCell(row, col, formatter) {
  const [key, , kind] = col;
  const val = row[key];
  if (val === undefined || val === null || val === "") return "—";
  if (typeof val === "number") {
    if (kind === "length") return formatter.formatLength(val);
    if (kind === "angle") return formatter.formatAngle(val);
    if (kind === "int") return String(Math.round(val));
    return formatter.formatNumber(val);
  }
  return String(val);
}

export function renderTableBlock(tableSpec, result, formatter) {
  const rowsKey = tableSpec.rowsKey || "rows";
  const rowsData = result[rowsKey];
  if (!Array.isArray(rowsData) || !rowsData.length) return "";
  const { columns, title } = tableSpec;
  const header = columns.map(([, label]) => `<th scope="col">${escapeHtml(label)}</th>`).join("");
  const rows = rowsData.map((row) =>
    `<tr>${columns.map((col) => `<td>${escapeHtml(formatCell(row, col, formatter))}</td>`).join("")}</tr>`,
  ).join("");
  const totalRow = tableSpec.totals ? tableSpec.totals(result) : null;
  const totals = totalRow
    ? `<tfoot><tr>${columns.map((col) => `<td>${escapeHtml(formatCell(totalRow, col, formatter))}</td>`).join("")}</tr></tfoot>`
    : "";
  return `<div class="table-wrap"><table><caption>${escapeHtml(title)}</caption><thead><tr>${header}</tr></thead><tbody>${rows}</tbody>${totals}</table></div>`;
}

export function renderInfoBlocks(calculator, result) {
  if (!calculator.infoBlocks) return "";
  const blocks = calculator.infoBlocks(result);
  if (!Array.isArray(blocks) || !blocks.length) return "";
  return blocks.map((block) => {
    const badgeClass = block.status === "VERIFIED" ? "badge-verified" : block.status === "UNVERIFIED" ? "badge-unverified" : "";
    const badge = block.status ? `<span class="status-badge ${badgeClass}">${escapeHtml(block.status)}</span>` : "";
    const items = (block.items || []).map(([k, v]) => `<div class="info-row"><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`).join("");
    return `<section class="info-card">
      <div class="info-card-head"><h3>${escapeHtml(block.title)}</h3>${badge}</div>
      ${block.note ? `<p class="info-note">${escapeHtml(block.note)}</p>` : ""}
      ${items ? `<dl class="info-list">${items}</dl>` : ""}
    </section>`;
  }).join("");
}

export function getSummaryItems(calculator, result, formatter) {
  if (typeof calculator.summary === "function") {
    return calculator.summary(result, formatter);
  }
  return [];
}

export function resultsMarkup(calculator, result, formatter) {
  if (!result) return `<p class="empty-note">Enter valid values to see the result.</p>`;
  const summary = getSummaryItems(calculator, result, formatter);
  const warnings = calculator.warnings ? calculator.warnings(result) : [];
  const infoHtml = renderInfoBlocks(calculator, result);
  const svgHtml = typeof calculator.svg === "function" ? calculator.svg(result) : "";
  const tables = typeof calculator.tables === "function"
    ? calculator.tables(result)
    : (calculator.table ? [calculator.table] : []);
  const tablesHtml = tables.map((t) => renderTableBlock(t, result, formatter)).join("");

  return `${warnings.map((w) => `<p class="warning" role="status">${escapeHtml(w)}</p>`).join("")}
    ${infoHtml}
    <dl class="result-grid">${summary.map(([label, value]) => {
      const cls = value === "Passes" ? "pass" : value === "Fails" ? "fail" : "";
      return `<div class="result-item"><dt>${escapeHtml(label)}</dt><dd class="${cls}">${escapeHtml(value)}</dd></div>`;
    }).join("")}</dl>
    ${svgHtml}
    ${tablesHtml}`;
}
