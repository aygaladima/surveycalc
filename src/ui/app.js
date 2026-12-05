import { calculators } from "../calculators/index.js";
import { openCsvMapper } from "./csv-mapper.js";
import { buildResultText, downloadFile, exportResultCsv } from "./export.js";
import { escapeHtml, fieldMarkup, getSummaryItems, resultsMarkup } from "./renderer.js";
import { createFormatter, loadSettings, readStorage, STORAGE, writeStorage } from "./settings.js";

const settings = loadSettings();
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

function formatter() {
  return createFormatter(settings);
}

function currentCalculator() {
  return calculators.find((calculator) => calculator.id === activeId) || calculators[0];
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

function renderCalculator() {
  const calculator = currentCalculator();
  const fmt = formatter();
  const errorMarkup = currentError ? `<p class="error-message" role="alert">${escapeHtml(currentError)}</p>` : "";
  const preRunInfo = !currentResult && calculator.preRunInfo ? calculator.preRunInfo(currentInputs) : "";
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
      <form id="calculator-form" novalidate><div class="form-grid">${calculator.render((field) => fieldMarkup(field, currentInputs))}</div>
      <div class="button-row">
        <button class="primary-button" type="submit">Compute</button>
        <button class="secondary-button" type="button" data-action="example">Load example</button>
        <button class="secondary-button" type="button" data-action="clear">Clear</button>
        ${calculator.csvImport ? `<button class="secondary-button" type="button" data-action="import-csv">Import CSV</button>` : ""}
      </div></form>
      <div id="csv-mapper-slot"></div>
      <p class="error-message" id="calculation-error" role="alert">${escapeHtml(currentError)}</p>
    </section>
    <section class="tab-panel" id="panel-results" role="tabpanel" aria-labelledby="tab-results" ${activeTab !== "results" ? "hidden" : ""}>
      <div id="results-panel">${errorMarkup || resultsMarkup(calculator, currentResult, fmt)}${preRunInfo}</div>
      <div class="button-row output-actions"><button type="button" class="secondary-button" data-action="copy">Copy results</button><button type="button" class="secondary-button" data-action="csv">Export CSV</button><button type="button" class="secondary-button" data-action="print">Print / PDF</button></div>
    </section>
    <section class="tab-panel" id="panel-working" role="tabpanel" aria-labelledby="tab-working" ${activeTab !== "working" ? "hidden" : ""}>
      <ol class="working-list" id="working-panel">${currentResult ? calculator.working(currentResult, fmt).map((step) => `<li>${escapeHtml(step)}</li>`).join("") : ""}</ol>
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
  const fmt = formatter();
  const resultsPanel = document.querySelector("#results-panel");
  const workingPanel = document.querySelector("#working-panel");
  const errorPanel = document.querySelector("#calculation-error");
  if (errorPanel) errorPanel.textContent = currentError;
  if (resultsPanel) {
    resultsPanel.innerHTML = currentError
      ? `<p class="error-message" role="alert">${escapeHtml(currentError)}</p>`
      : resultsMarkup(calculator, currentResult, fmt);
  }
  if (workingPanel) {
    workingPanel.innerHTML = currentError || !currentResult
      ? ""
      : calculator.working(currentResult, fmt).map((step) => `<li>${escapeHtml(step)}</li>`).join("");
  }
}

function readFormValues() {
  const values = {};
  currentCalculator().schema.forEach((field) => {
    const el = document.querySelector(`[name="${CSS.escape(field.name)}"]`);
    if (!el) return;
    values[field.name] = field.type === "checkbox" ? Boolean(el.checked) : el.value.trim();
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
  recent = [id, ...recent.filter((recentId) => recentId !== id)].slice(0, 6);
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

function bindCalculatorEvents() {
  document.querySelector("#calculator-form").addEventListener("submit", (event) => {
    event.preventDefault();
    calculate();
    setTab("results");
  });
  document.querySelectorAll("#calculator-form input, #calculator-form textarea, #calculator-form select").forEach((field) => {
    const eventName = field.tagName === "SELECT" || field.type === "checkbox" ? "change" : "input";
    field.addEventListener(eventName, calculate);
  });
  const importInput = document.querySelector("#import-projects");
  if (importInput) {
    importInput.addEventListener("change", async (event) => {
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
  }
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
  const calculator = currentCalculator();
  const fmt = formatter();
  try {
    if (action === "example") {
      currentInputs = { ...calculator.example };
      drafts[activeId] = currentInputs;
      writeStorage(STORAGE.drafts, drafts);
      currentError = "";
      currentResult = calculator.compute(currentInputs);
      renderCalculator();
    } else if (action === "clear") {
      currentInputs = Object.fromEntries(calculator.schema.map((field) => [
        field.name,
        field.type === "select" ? (field.options[0]?.[0] ?? "") : field.type === "checkbox" ? false : "",
      ]));
      drafts[activeId] = currentInputs;
      writeStorage(STORAGE.drafts, drafts);
      currentError = "Enter values to calculate a result.";
      currentResult = null;
      renderCalculator();
      setTab("inputs");
    } else if (action === "import-csv" && calculator.csvImport) {
      const slot = document.querySelector("#csv-mapper-slot");
      openCsvMapper({
        container: slot,
        config: calculator.csvImport,
        onApply: (mappedText) => {
          const fieldName = calculator.csvImport.targetField;
          const fieldEl = document.querySelector(`[name="${CSS.escape(fieldName)}"]`);
          if (fieldEl) {
            fieldEl.value = mappedText;
            calculate();
            showToast("CSV rows imported.");
          }
        },
      });
    } else if (action === "copy") {
      if (!currentResult || currentError) throw new Error(currentError || "There are no results to copy.");
      const summaryItems = getSummaryItems(calculator, currentResult, fmt);
      await navigator.clipboard.writeText(buildResultText(calculator, currentResult, summaryItems));
      showToast("Results copied.");
    } else if (action === "csv") {
      if (!currentResult || currentError) throw new Error(currentError || "There are no results to export.");
      const summaryItems = getSummaryItems(calculator, currentResult, fmt);
      exportResultCsv(calculator, currentResult, summaryItems, fmt);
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
      const selectEl = document.querySelector("#project-select");
      if (selectEl.value === "") throw new Error("Choose a valid saved project first.");
      const index = Number(selectEl.value);
      const project = projects[index];
      if (!project || !calculators.some((c) => c.id === project.calculatorId)) {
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

function bindGlobalSelect(selector, key, onChange) {
  const el = document.querySelector(selector);
  if (!el) return;
  el.value = String(settings[key]);
  el.addEventListener("change", (event) => {
    settings[key] = key === "decimals" ? Number(event.target.value) : event.target.value;
    writeStorage(STORAGE.settings, settings);
    onChange();
  });
}

function applyTheme() {
  document.documentElement.dataset.theme = settings.theme === "system" ? "" : settings.theme;
}

bindGlobalSelect("#theme-setting", "theme", applyTheme);
bindGlobalSelect("#decimals-setting", "decimals", renderCalculator);
bindGlobalSelect("#length-unit-setting", "lengthUnit", renderCalculator);
bindGlobalSelect("#angle-format-setting", "angleFormat", renderCalculator);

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
