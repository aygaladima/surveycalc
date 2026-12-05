import { autoMapColumns, detectHeaderRow, mapAndValidateCsv, parseCsvText } from "../lib/csv.js";

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[ch]);
}

export function openCsvMapper({ container, config, onApply }) {
  const state = {
    rows: [],
    hasHeader: true,
    mapping: {},
    previewResult: null,
    error: "",
  };

  function recomputePreview() {
    state.error = "";
    if (!state.rows.length) {
      state.previewResult = null;
      return;
    }
    try {
      state.previewResult = mapAndValidateCsv(state.rows, {
        hasHeader: state.hasHeader,
        mapping: state.mapping,
        targetColumns: config.columns,
        validateRow: config.validateRow,
      });
    } catch (err) {
      state.previewResult = null;
      state.error = err instanceof Error ? err.message : "Could not map CSV rows.";
    }
  }

  function loadRawText(text) {
    state.error = "";
    try {
      const parsed = parseCsvText(text);
      if (!parsed.length) throw new Error("No rows found in the CSV input.");
      state.rows = parsed;
      state.hasHeader = detectHeaderRow(parsed);
      const headerLabels = state.hasHeader
        ? parsed[0]
        : parsed[0].map((_, idx) => `Column ${idx + 1}`);
      state.mapping = autoMapColumns(headerLabels, config.columns);
      recomputePreview();
    } catch (err) {
      state.rows = [];
      state.previewResult = null;
      state.error = err instanceof Error ? err.message : "Could not parse CSV.";
    }
    render();
  }

  function render() {
    const headers = state.rows.length
      ? (state.hasHeader ? state.rows[0] : state.rows[0].map((_, i) => `Column ${i + 1}`))
      : [];
    const mappingHtml = headers.length
      ? `<div class="csv-mapping-grid">
          ${config.columns.map((col) => `
            <label class="field">${esc(col.label)}${col.required ? " *" : ""}
              <select data-csv-map="${esc(col.key)}">
                <option value="-1">${col.required ? "— Select column —" : "— Omit / default —"}</option>
                ${headers.map((h, idx) => `<option value="${idx}" ${state.mapping[col.key] === idx ? "selected" : ""}>${esc(h)} (col ${idx + 1})</option>`).join("")}
              </select>
            </label>
          `).join("")}
        </div>
        <label class="checkbox-inline"><input type="checkbox" data-csv-header ${state.hasHeader ? "checked" : ""}> First row contains column headers</label>`
      : "";

    const previewHtml = state.previewResult
      ? `<p class="csv-summary">Valid rows: <strong>${state.previewResult.validCount}</strong> · Errors: <strong>${state.previewResult.errorCount}</strong></p>
         <div class="table-wrap"><table>
           <thead><tr><th>Row</th>${config.columns.map((c) => `<th>${esc(c.label)}</th>`).join("")}<th>Status</th></tr></thead>
           <tbody>
             ${state.previewResult.preview.slice(0, 50).map((item) => `
               <tr class="${item.valid ? "" : "row-error"}">
                 <td>${item.rowNumber}</td>
                 ${config.columns.map((c) => `<td>${esc(item.record[c.key])}</td>`).join("")}
                 <td class="${item.valid ? "pass" : "fail"}">${item.valid ? "Valid" : esc(item.error)}</td>
               </tr>
             `).join("")}
           </tbody>
         </table></div>`
      : "";

    container.innerHTML = `<div class="csv-mapper-panel" role="region" aria-label="CSV import and column mapping">
      <div class="csv-mapper-header">
        <strong>Import CSV into ${esc(config.targetLabel || "observations")}</strong>
        <button type="button" class="secondary-button" data-csv-close>Close</button>
      </div>
      <div class="csv-source-row">
        <label class="secondary-button import-button">Choose CSV file<input type="file" accept=".csv,.txt,text/csv,text/plain" data-csv-file hidden></label>
        <button type="button" class="secondary-button" data-csv-parse-paste>Preview pasted CSV</button>
      </div>
      <label class="field field-wide">Or paste raw CSV text
        <textarea rows="4" data-csv-paste placeholder="${esc(config.placeholder || "station,bearing,distance\nA,90 00 00,100.00")}"></textarea>
      </label>
      ${mappingHtml}
      ${state.error ? `<p class="error-message" role="alert">${esc(state.error)}</p>` : ""}
      ${previewHtml}
      <div class="button-row">
        <button type="button" class="primary-button" data-csv-apply ${!state.previewResult || state.previewResult.validCount === 0 ? "disabled" : ""}>Apply valid rows</button>
      </div>
    </div>`;

    container.querySelector("[data-csv-close]").addEventListener("click", () => {
      container.innerHTML = "";
    });
    container.querySelector("[data-csv-file]").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      loadRawText(await file.text());
    });
    container.querySelector("[data-csv-parse-paste]").addEventListener("click", () => {
      const text = container.querySelector("[data-csv-paste]").value;
      loadRawText(text);
    });
    const headerCheck = container.querySelector("[data-csv-header]");
    if (headerCheck) {
      headerCheck.addEventListener("change", (e) => {
        state.hasHeader = e.target.checked;
        recomputePreview();
        render();
      });
    }
    container.querySelectorAll("[data-csv-map]").forEach((sel) => {
      sel.addEventListener("change", (e) => {
        state.mapping[e.target.dataset.csvMap] = Number(e.target.value);
        recomputePreview();
        render();
      });
    });
    const applyBtn = container.querySelector("[data-csv-apply]");
    if (applyBtn) {
      applyBtn.addEventListener("click", () => {
        if (state.previewResult && state.previewResult.validCount > 0) {
          onApply(state.previewResult.text);
          container.innerHTML = "";
        }
      });
    }
  }

  render();
}
