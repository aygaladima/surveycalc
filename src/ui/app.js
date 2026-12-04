import { calculators } from "../calculators/index.js";

const STORAGE = {
  settings: "surveycalc.settings.v1",
  drafts: "surveycalc.drafts.v1",
  favorites: "surveycalc.favorites.v1",
  recent: "surveycalc.recent.v1",
  projects: "surveycalc.projects.v1",
};
const defaults = { theme: "system", decimals: 3 };
const savedSettings = readStorage(STORAGE.settings, {});
const settings = {
  theme: ["system", "light", "dark"].includes(savedSettings.theme) ? savedSettings.theme : defaults.theme,
  decimals: [2, 3, 4, 6].includes(Number(savedSettings.decimals)) ? Number(savedSettings.decimals) : defaults.decimals,
};
const savedFavorites = readStorage(STORAGE.favorites, []);
const favorites = new Set(Array.isArray(savedFavorites) ? savedFavorites : []);
const savedDrafts = readStorage(STORAGE.drafts, {});
const drafts = savedDrafts && typeof savedDrafts === "object" && !Array.isArray(savedDrafts) ? savedDrafts : {};
const savedProjects = readStorage(STORAGE.projects, []);
const projects = Array.isArray(savedProjects) ? savedProjects : [];
const savedRecent = readStorage(STORAGE.recent, []);
let recent = Array.isArray(savedRecent) ? savedRecent : [];
let filterMode = "all";
let query = "";
let activeId = calculators[0].id;
let activeTab = "results";
let currentResult;
let currentError = "";
let currentInputs;

const nav = document.querySelector("#calculator-nav");
const content = document.querySelector("#calculator-content");
const search = document.querySelector("#calculator-search");
const toast = document.querySelector("#toast");

function readStorage(key, fallback) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "null");
    return parsed === null ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function numberText(value) {
  if (value === undefined || value === null || value === "") return "—";
  if (value === Infinity) return "∞";
  if (typeof value === "number") return Number.isFinite(value) ? value.toFixed(Number(settings.decimals)) : "—";
  return String(value);
}

function currentCalculator() {
  return calculators.find((calculator) => calculator.id === activeId);
}

function getSummary(calculator, result) {
  switch (calculator.id) {
    case "join-polar":
      return [
        ["New northing", `${numberText(result.end.northing)} m`],
        ["New easting", `${numberText(result.end.easting)} m`],
        ["Whole-circle bearing", `${numberText(result.bearingDegrees)}°`],
        ["Quadrant bearing", result.quadrantBearing],
        ["Latitude (ΔN)", `${numberText(result.deltaN)} m`],
        ["Departure (ΔE)", `${numberText(result.deltaE)} m`],
      ];
    case "bowditch":
      return [
        ["Perimeter", `${numberText(result.perimeter)} m`],
        ["Northing misclosure", `${numberText(result.misclosureN)} m`],
        ["Easting misclosure", `${numberText(result.misclosureE)} m`],
        ["Closing error", `${numberText(result.closingError)} m`],
        ["Relative precision", `1 : ${numberText(result.precisionRatio)}`],
        ["Adjusted close", `${numberText(result.closure.northing)} N, ${numberText(result.closure.easting)} E`],
      ];
    case "transit":
      return [
        ["Perimeter", `${numberText(result.perimeter)} m`],
        ["Northing misclosure", `${numberText(result.misclosureN)} m`],
        ["Easting misclosure", `${numberText(result.misclosureE)} m`],
        ["Closing error", `${numberText(result.closingError)} m`],
        ["Relative precision", `1 : ${numberText(result.precisionRatio)}`],
        ["Adjusted close", `${numberText(result.closure.northing)} N, ${numberText(result.closure.easting)} E`],
      ];
    case "angular-closure":
      return [
        ["Observed sum", `${numberText(result.observedDegrees)}°`],
        ["Expected sum", `${numberText(result.expectedDegrees)}°`],
        ["Angular misclosure", `${numberText(result.misclosureArcseconds)}″`],
        ["Allowed tolerance", `±${numberText(result.toleranceArcseconds)}″`],
        ["Tolerance check", result.passesTolerance ? "Passes" : "Fails"],
      ];
    case "coordinate-observations":
      return [
        ["Coordinate legs", result.rows.length],
        ["Total distance", `${numberText(result.totalDistance)} m`],
      ];
    case "coordinate-transformation":
      return [
        ["Method", result.method],
        ["Translation E", numberText(result.translationE)],
        ["Translation N", numberText(result.translationN)],
        ["Residual RMS", numberText(result.rms)],
        ...(result.scale === undefined ? [] : [["Scale", numberText(result.scale)]]),
        ...(result.rotationRadians === undefined ? [] : [["Rotation", `${numberText(result.rotationRadians)} rad`]]),
      ];
    case "unit-converter":
      return [["Converted value", `${numberText(result.result.value)} ${result.result.unit}`]];
    case "coordinate-area":
      return [
        ["Area", `${numberText(result.area)} m²`],
        ["Hectares", `${numberText(result.hectares)} ha`],
        ["Acres", `${numberText(result.acres)} acres`],
        ["Perimeter", `${numberText(result.perimeter)} m`],
        ["Point order", result.orientation],
        ["Boundary check", result.selfIntersects ? "Self-intersection detected" : "No crossing detected"],
      ];
    case "rise-fall":
      return [
        ["Starting RL", `${numberText(result.startRL)} m`],
        ["Closing RL", `${numberText(result.endRL)} m`],
        ["ΣBS − ΣFS", `${numberText(result.arithmeticDifference)} m`],
        ["Arithmetic check", "Passes"],
        ["Set-ups", result.setupCount],
        ["Closing error", result.closingError === null ? "Not checked" : `${numberText(result.closingError)} m`],
      ];
    case "height-of-instrument":
      return [
        ["Starting RL", `${numberText(result.startRL)} m`],
        ["Closing RL", `${numberText(result.endRL)} m`],
        ["ΣBS − ΣFS", `${numberText(result.arithmeticDifference)} m`],
        ["Arithmetic check", "Passes"],
        ["Set-ups", result.setupCount],
        ["Closing error", result.closingError === null ? "Not checked" : `${numberText(result.closingError)} m`],
      ];
    default:
      return [];
  }
}

function renderTable(calculator, result) {
  if (!calculator.table || !Array.isArray(result.rows)) return "";
  const { columns, title } = calculator.table;
  const header = columns.map(([, label]) => `<th scope="col">${escapeHtml(label)}</th>`).join("");
  const rows = result.rows.map((row) =>
    `<tr>${columns.map(([key]) => `<td>${escapeHtml(numberText(row[key]))}</td>`).join("")}</tr>`,
  ).join("");
  const totalRow = calculator.table.totals ? calculator.table.totals(result) : null;
  const totals = totalRow
    ? `<tfoot><tr>${columns.map(([key]) => `<td>${escapeHtml(numberText(totalRow[key]))}</td>`).join("")}</tr></tfoot>`
    : "";
  return `<div class="table-wrap"><table><caption>${escapeHtml(title)}</caption><thead><tr>${header}</tr></thead><tbody>${rows}</tbody>${totals}</table></div>`;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove("visible"), 2600);
}

function renderNavigation() {
  const visible = calculators.filter((calculator) => {
    const matchesText = `${calculator.title} ${calculator.group} ${calculator.hint}`.toLowerCase().includes(query);
    const matchesFilter = filterMode === "all" ||
      (filterMode === "favorites" && favorites.has(calculator.id)) ||
      (filterMode === "recent" && recent.includes(calculator.id));
    return matchesText && matchesFilter;
  });
  const groups = [...new Set(visible.map((calculator) => calculator.group))];
  nav.innerHTML = groups.length
    ? groups.map((group) => `<section class="nav-group"><h2>${escapeHtml(group)}</h2>${visible
      .filter((calculator) => calculator.group === group)
      .map((calculator) => `<div class="nav-row"><button type="button" class="nav-item ${calculator.id === activeId ? "selected" : ""}" data-calculator="${escapeHtml(calculator.id)}">${escapeHtml(calculator.title)}</button><button type="button" class="favorite-button ${favorites.has(calculator.id) ? "favorited" : ""}" data-favorite="${escapeHtml(calculator.id)}" aria-label="${favorites.has(calculator.id) ? "Remove from" : "Add to"} favourites">${favorites.has(calculator.id) ? "★" : "☆"}</button></div>`).join("")}</section>`).join("")
    : `<p class="empty-note">No calculators match this filter.</p>`;
}

function fieldMarkup(field) {
  const value = currentInputs[field.name] ?? "";
  const optional = field.optional ? " (optional)" : "";
  const common = `id="field-${escapeHtml(field.name)}" name="${escapeHtml(field.name)}"`;
  if (field.type === "select") {
    return `<label class="field" for="field-${escapeHtml(field.name)}">${escapeHtml(field.label)}<select ${common}>${field.options.map(([value, label]) => `<option value="${escapeHtml(value)}" ${currentInputs[field.name] === value ? "selected" : ""}>${escapeHtml(label)}</option>`).join("")}</select></label>`;
  }
  if (field.type === "textarea") {
    return `<label class="field field-wide" for="field-${escapeHtml(field.name)}">${escapeHtml(field.label)}${optional}<textarea ${common} rows="6" spellcheck="false">${escapeHtml(value)}</textarea></label>`;
  }
  return `<label class="field" for="field-${escapeHtml(field.name)}">${escapeHtml(field.label)}${optional}<input ${common} type="${field.type === "number" ? "number" : "text"}" ${field.type === "number" ? 'step="any"' : ""} value="${escapeHtml(value)}"></label>`;
}

function resultsMarkup(calculator, result) {
  if (!result) return `<p class="empty-note">Enter valid values to see the result.</p>`;
  const summary = getSummary(calculator, result);
  const warnings = calculator.warnings ? calculator.warnings(result) : [];
  return `${warnings.map((warning) => `<p class="warning" role="status">${escapeHtml(warning)}</p>`).join("")}<dl class="result-grid">${summary.map(([label, value]) => `<div class="result-item"><dt>${escapeHtml(label)}</dt><dd class="${value === "Passes" ? "pass" : value === "Fails" ? "fail" : ""}">${escapeHtml(value)}</dd></div>`).join("")}</dl>${renderTable(calculator, result)}`;
}

function renderCalculator() {
  const calculator = currentCalculator();
  const errorMarkup = currentError ? `<p class="error-message" role="alert">${escapeHtml(currentError)}</p>` : "";
  renderNavigation();
  content.innerHTML = `<article class="calculator-card">
    <header class="calculator-header">
      <div><p class="eyebrow">${escapeHtml(calculator.group)}</p><h2>${escapeHtml(calculator.title)}</h2><p class="hint">${escapeHtml(calculator.hint)}</p></div>
      <button type="button" class="favorite-large ${favorites.has(calculator.id) ? "favorited" : ""}" data-favorite="${escapeHtml(calculator.id)}" aria-label="${favorites.has(calculator.id) ? "Remove from" : "Add to"} favourites">${favorites.has(calculator.id) ? "★" : "☆"}</button>
    </header>
    <div class="tabs" role="tablist" aria-label="${escapeHtml(calculator.title)} sections">
      <button type="button" role="tab" id="tab-inputs" aria-controls="panel-inputs" aria-selected="${activeTab === "inputs"}" data-tab="inputs">Inputs</button>
      <button type="button" role="tab" id="tab-results" aria-controls="panel-results" aria-selected="${activeTab === "results"}" data-tab="results">Results</button>
      <button type="button" role="tab" id="tab-working" aria-controls="panel-working" aria-selected="${activeTab === "working"}" data-tab="working">Show working</button>
    </div>
    <section class="tab-panel" id="panel-inputs" role="tabpanel" aria-labelledby="tab-inputs" ${activeTab !== "inputs" ? "hidden" : ""}>
      <form id="calculator-form" novalidate><div class="form-grid">${calculator.render(fieldMarkup)}</div>
      <div class="button-row"><button class="primary-button" type="submit">Compute</button><button class="secondary-button" type="button" data-action="example">Load example</button><button class="secondary-button" type="button" data-action="clear">Clear</button></div></form>
      <p class="error-message" id="calculation-error" role="alert">${escapeHtml(currentError)}</p>
    </section>
    <section class="tab-panel" id="panel-results" role="tabpanel" aria-labelledby="tab-results" ${activeTab !== "results" ? "hidden" : ""}>
      <div id="results-panel">${errorMarkup || resultsMarkup(calculator, currentResult)}</div>
      <div class="button-row output-actions"><button type="button" class="secondary-button" data-action="copy">Copy results</button><button type="button" class="secondary-button" data-action="csv">Export CSV</button><button type="button" class="secondary-button" data-action="print">Print / PDF</button></div>
    </section>
    <section class="tab-panel" id="panel-working" role="tabpanel" aria-labelledby="tab-working" ${activeTab !== "working" ? "hidden" : ""}>
      <ol class="working-list" id="working-panel">${currentResult ? calculator.working(currentResult).map((step) => `<li>${escapeHtml(step)}</li>`).join("") : ""}</ol>
    </section>
    <section class="project-tools" aria-label="Browser projects">
      <label for="project-name">Project name</label><input id="project-name" type="text" placeholder="e.g. Site traverse">
      <button type="button" class="secondary-button" data-action="save-project">Save project</button>
      <label for="project-select">Saved projects</label><select id="project-select"><option value="">Choose a project</option>${projects.map((project, index) => `<option value="${index}">${escapeHtml(project.name)}</option>`).join("")}</select>
      <button type="button" class="secondary-button" data-action="load-project">Load</button>
      <button type="button" class="secondary-button" data-action="export-projects">Export JSON</button>
      <label class="import-button secondary-button">Import JSON<input id="import-projects" type="file" accept="application/json,.json" hidden></label>
    </section>
  </article>`;
  bindCalculatorEvents();
}

function refreshOutput() {
  const calculator = currentCalculator();
  const resultsPanel = document.querySelector("#results-panel");
  const workingPanel = document.querySelector("#working-panel");
  const errorPanel = document.querySelector("#calculation-error");
  if (errorPanel) errorPanel.textContent = currentError;
  if (resultsPanel) resultsPanel.innerHTML = currentError
    ? `<p class="error-message" role="alert">${escapeHtml(currentError)}</p>`
    : resultsMarkup(calculator, currentResult);
  if (workingPanel) {
    workingPanel.innerHTML = currentError || !currentResult
      ? ""
      : calculator.working(currentResult).map((step) => `<li>${escapeHtml(step)}</li>`).join("");
  }
}

function readFormValues() {
  const values = {};
  currentCalculator().schema.forEach((field) => {
    values[field.name] = document.querySelector(`[name="${CSS.escape(field.name)}"]`).value.trim();
  });
  return values;
}

function calculate() {
  try {
    currentInputs = readFormValues();
    currentResult = currentCalculator().compute(currentInputs);
    currentError = "";
  } catch (error) {
    currentResult = null;
    currentError = error instanceof Error ? error.message : "The calculation could not be completed.";
  }
  drafts[activeId] = currentInputs;
  writeStorage(STORAGE.drafts, drafts);
  refreshOutput();
}

function setCalculator(id) {
  activeId = id;
  const calculator = currentCalculator();
  currentInputs = { ...calculator.example, ...(drafts[id] || {}) };
  recent = [id, ...recent.filter((recentId) => recentId !== id)].slice(0, 5);
  writeStorage(STORAGE.recent, recent);
  activeTab = "results";
  currentError = "";
  try {
    currentResult = calculator.compute(currentInputs);
  } catch (error) {
    currentResult = null;
    currentError = error instanceof Error ? error.message : "The example could not be calculated.";
  }
  renderCalculator();
}

function setTab(tab) {
  activeTab = tab;
  document.querySelectorAll(".tabs [role=tab]").forEach((button) => {
    const selected = button.dataset.tab === tab;
    button.setAttribute("aria-selected", String(selected));
    document.querySelector(`#panel-${button.dataset.tab}`).hidden = !selected;
  });
}

function resultText() {
  if (!currentResult || currentError) throw new Error(currentError || "There are no results to export.");
  const calculator = currentCalculator();
  const summary = getSummary(calculator, currentResult).map(([label, value]) => `${label}: ${value}`).join("\n");
  return `${calculator.title}\n${summary}`;
}

function downloadFile(filename, contentText, type) {
  const blob = new Blob([contentText], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvEscape(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function exportCsv() {
  const calculator = currentCalculator();
  if (!currentResult || currentError) throw new Error(currentError || "There are no results to export.");
  if (!calculator.table) {
    downloadFile(`${calculator.id}-results.csv`, `Result,Value\n${getSummary(calculator, currentResult).map(([key, value]) => `${csvEscape(key)},${csvEscape(value)}`).join("\n")}`, "text/csv");
    return;
  }
  const headers = calculator.table.columns.map(([, label]) => csvEscape(label)).join(",");
  const rows = currentResult.rows.map((row) => calculator.table.columns.map(([key]) => csvEscape(row[key])).join(","));
  const totalRow = calculator.table.totals ? calculator.table.totals(currentResult) : null;
  const totals = totalRow ? calculator.table.columns.map(([key]) => csvEscape(totalRow[key])).join(",") : null;
  downloadFile(`${calculator.id}-results.csv`, [headers, ...rows, ...(totals ? [totals] : [])].join("\n"), "text/csv");
}

function bindCalculatorEvents() {
  document.querySelector("#calculator-form").addEventListener("submit", (event) => {
    event.preventDefault();
    calculate();
    setTab("results");
  });
  document.querySelectorAll("#calculator-form input, #calculator-form textarea").forEach((field) => {
    field.addEventListener("input", calculate);
  });
}

function toggleFavorite(id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  writeStorage(STORAGE.favorites, [...favorites]);
  renderCalculator();
}

content.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.calculator) {
    setCalculator(button.dataset.calculator);
    document.querySelector("#sidebar").classList.remove("open");
    document.querySelector("#menu-button").setAttribute("aria-expanded", "false");
    return;
  }
  if (button.dataset.favorite) return toggleFavorite(button.dataset.favorite);
  if (button.dataset.tab) return setTab(button.dataset.tab);
  const action = button.dataset.action;
  if (!action) return;
  try {
    if (action === "example") {
      currentInputs = { ...currentCalculator().example };
      drafts[activeId] = currentInputs;
      writeStorage(STORAGE.drafts, drafts);
      currentError = "";
      currentResult = currentCalculator().compute(currentInputs);
      renderCalculator();
    } else if (action === "clear") {
      currentInputs = Object.fromEntries(currentCalculator().schema.map((field) => [field.name, ""]));
      drafts[activeId] = currentInputs;
      writeStorage(STORAGE.drafts, drafts);
      currentError = "Enter values to calculate a result.";
      currentResult = null;
      renderCalculator();
      setTab("inputs");
    } else if (action === "copy") {
      await navigator.clipboard.writeText(resultText());
      showToast("Results copied.");
    } else if (action === "csv") {
      exportCsv();
      showToast("CSV download started.");
    } else if (action === "print") {
      window.print();
    } else if (action === "save-project") {
      const name = document.querySelector("#project-name").value.trim();
      if (!name) throw new Error("Enter a name for this project.");
      const project = { name, calculatorId: activeId, inputs: { ...currentInputs }, savedAt: new Date().toISOString() };
      const existing = projects.findIndex((entry) => entry.name === name);
      if (existing >= 0) projects[existing] = project;
      else projects.push(project);
      writeStorage(STORAGE.projects, projects);
      renderCalculator();
      showToast("Project saved in this browser.");
    } else if (action === "load-project") {
      const index = Number(document.querySelector("#project-select").value);
      const project = projects[index];
      if (!project || !calculators.some((calculator) => calculator.id === project.calculatorId)) {
        throw new Error("Choose a valid saved project first.");
      }
      activeId = project.calculatorId;
      currentInputs = { ...project.inputs };
      drafts[activeId] = currentInputs;
      writeStorage(STORAGE.drafts, drafts);
      currentError = "";
      try {
        currentResult = currentCalculator().compute(currentInputs);
      } catch (error) {
        currentResult = null;
        currentError = error.message;
      }
      renderCalculator();
    } else if (action === "export-projects") {
      downloadFile("surveycalc-projects.json", JSON.stringify(projects, null, 2), "application/json");
    }
  } catch (error) {
    showToast(error instanceof Error ? error.message : "That action could not be completed.");
  }
});

document.querySelector("#import-projects").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const imported = JSON.parse(await file.text());
    if (!Array.isArray(imported) || imported.some((project) =>
      typeof project.name !== "string" || typeof project.calculatorId !== "string" || !project.inputs || typeof project.inputs !== "object",
    )) throw new Error("This file is not a valid SurveyCalc projects export.");
    imported.forEach((project) => {
      const index = projects.findIndex((existing) => existing.name === project.name);
      if (index >= 0) projects[index] = project;
      else projects.push(project);
    });
    writeStorage(STORAGE.projects, projects);
    renderCalculator();
    showToast("Projects imported.");
  } catch (error) {
    showToast(error instanceof Error ? error.message : "The project file could not be imported.");
  } finally {
    event.target.value = "";
  }
});

nav.addEventListener("click", (event) => {
  const favoriteButton = event.target.closest("button[data-favorite]");
  if (favoriteButton) return toggleFavorite(favoriteButton.dataset.favorite);
  const calculatorButton = event.target.closest("button[data-calculator]");
  if (calculatorButton) {
    setCalculator(calculatorButton.dataset.calculator);
    document.querySelector("#sidebar").classList.remove("open");
    document.querySelector("#menu-button").setAttribute("aria-expanded", "false");
  }
});

search.addEventListener("input", () => {
  query = search.value.trim().toLowerCase();
  renderNavigation();
});

document.querySelectorAll(".nav-filter").forEach((button) => {
  button.addEventListener("click", () => {
    filterMode = button.dataset.filter;
    document.querySelectorAll(".nav-filter").forEach((item) => item.classList.toggle("active", item === button));
    renderNavigation();
  });
});

document.querySelector("#theme-setting").value = settings.theme;
document.querySelector("#decimals-setting").value = String(settings.decimals);
document.querySelector("#theme-setting").addEventListener("change", (event) => {
  settings.theme = event.target.value;
  writeStorage(STORAGE.settings, settings);
  applyTheme();
});
document.querySelector("#decimals-setting").addEventListener("change", (event) => {
  settings.decimals = Number(event.target.value);
  writeStorage(STORAGE.settings, settings);
  renderCalculator();
});

function applyTheme() {
  document.documentElement.dataset.theme = settings.theme === "system" ? "" : settings.theme;
}

document.querySelector("#menu-button").addEventListener("click", (event) => {
  const sidebar = document.querySelector("#sidebar");
  const open = sidebar.classList.toggle("open");
  event.currentTarget.setAttribute("aria-expanded", String(open));
});

applyTheme();
setCalculator(activeId);
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("./sw.js").catch(() => showToast("Offline support could not be enabled."));
}
