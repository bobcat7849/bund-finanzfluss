/**
 * Einstieg der Seite (#1.1, FR-002, NFR-007).
 *
 * `describeChrome`, `describeFocus` und `createFocusState` sind rein und laufen
 * ohne DOM unter `node --test`. `fillChrome`/`fillFocus` schreiben nur
 * `textContent` und `hidden`, damit ein minimaler Dokument-Stub genügt.
 * `boot()` baut Chart (#1.4) und Label-Overlay (#1.5) und verdrahtet den
 * Fokus-Modus (#1.6): Klick auf Knoten/Label, Bund-Klick, «← zurück», Brotkrume
 * und Ausblenden von Legende/Fussnoten.
 */
import { chartAvailable, createChart } from "./chart.js";
import { mio, signedMio } from "./format.js";
import { createLabels } from "./labels.js";
import { buildModel } from "./model.js";
import { STRINGS } from "./strings.js";

/**
 * Liest die Datendatei: `window.BUDGET` (Test-Fixture) oder die globale
 * Konstante `BUDGET` aus data/budget.js (klassisches Script, Schema v2 aus [#1.2]).
 * @param {Record<string, any>} [scope]
 * @returns {Record<string, any> | null}
 */
export function readBudget(scope = globalThis) {
  if (scope && scope.BUDGET) return scope.BUDGET;
  if (typeof BUDGET !== "undefined") return BUDGET;
  return null;
}

/**
 * Alle Chrome-Texte aus den Haushaltsdaten (FR-002, FR-005).
 * @param {Record<string, any>} budget
 * @param {typeof STRINGS} [strings]
 * @returns {Record<string, any>}
 */
export function describeChrome(budget, strings = STRINGS) {
  const totals = budget.totals || {};
  const meta = budget.meta || {};
  const label = meta.label || "";
  const earmarksTotal = Number(budget.earmarksTotal) || 0;

  return {
    eyebrow: strings.eyebrow(label),
    income: mio(totals.income),
    expenses: mio(totals.expenses),
    saldo: signedMio(totals.saldo),
    legend: strings.legend(earmarksTotal, totals.income),
    sourceLine: strings.sourceLine(label, meta.unit || strings.unit),
    crumb: strings.crumbLevel1,
    hint: strings.hint,
    backHidden: true,
  };
}

/**
 * Brotkrumen-Leiste und Zurück-Schaltfläche für einen Fokus-Zustand (FR-006).
 * @param {{side: "income"|"expense", name: string, value?: number, total?: number} | null} focus
 * @param {typeof STRINGS} [strings]
 */
export function describeFocus(focus, strings = STRINGS) {
  if (!focus) {
    return { crumb: strings.crumbLevel1, hint: strings.hint, backHidden: true };
  }
  return { crumb: strings.crumbFocus(focus), hint: strings.hintFocus, backHidden: false };
}

/**
 * Fokus-Zustandsmaschine: genau ein Fokus oder die Gesamtansicht (FR-006).
 * @param {(focus: Record<string, any> | null) => void} [onChange]
 */
export function createFocusState(onChange) {
  let focus = null;

  function emit() {
    if (typeof onChange === "function") onChange(focus);
  }

  return {
    get focus() {
      return focus;
    },
    /**
     * @param {"income"|"expense"} side
     * @param {string} name
     * @param {Record<string, any>} [extra] Betrag/Total für die Ausschnitt-Angabe (FR-007)
     */
    enter(side, name, extra) {
      // Eine Ebene tief (FR-006): ein laufender Fokus wird nicht ersetzt.
      if (focus) return focus;
      focus = Object.assign({ side, name }, extra || {});
      emit();
      return focus;
    },
    leave() {
      if (!focus) return null;
      focus = null;
      emit();
      return null;
    },
  };
}

/**
 * @param {any} element
 * @param {string} text
 */
function write(element, text) {
  if (element && typeof text === "string" && text) element.textContent = text;
}

/**
 * @param {any} element
 * @param {boolean} hidden
 */
function toggle(element, hidden) {
  if (element) element.hidden = hidden;
}

/**
 * Schreibt Brotkrumen-Leiste und Zurück-Schaltfläche.
 * @param {Record<string, any>} elements
 * @param {{crumb: string, hint: string, backHidden: boolean}} view
 */
export function fillFocus(elements, view) {
  write(elements.crumb, view.crumb);
  write(elements.hint, view.hint);
  toggle(elements.back, view.backHidden);
}

/**
 * Füllt Kopfzahlen, Legende und Quellenzeile (FR-002, NFR-005).
 * @param {Record<string, any>} elements
 * @param {Record<string, any>} chrome
 */
export function fillChrome(elements, chrome) {
  write(elements.eyebrow, chrome.eyebrow);
  write(elements.income, chrome.income);
  write(elements.expenses, chrome.expenses);
  write(elements.saldo, chrome.saldo);
  write(elements.sourceLine, chrome.sourceLine);
  write(elements.legendText, chrome.legend);
  fillFocus(elements, chrome);
}

/**
 * Boot: Chrome füllen, Fallback-Panel schalten, Chart und Label-Overlay bauen
 * und die Fokus-Verdrahtung aufsetzen (FR-006, FR-007, NFR-007).
 * @param {Document | null} [doc]
 * @param {Record<string, any> | null} [budget]
 * @param {typeof STRINGS} [strings]
 */
export function boot(
  doc = typeof document === "undefined" ? null : document,
  budget = readBudget(),
  strings = STRINGS,
) {
  if (!doc || !budget || !budget.totals) return null;

  const byId = (id) => (typeof doc.getElementById === "function" ? doc.getElementById(id) : null);
  const elements = {
    eyebrow: byId("eyebrow"),
    income: byId("kpi-income"),
    expenses: byId("kpi-expenses"),
    saldo: byId("kpi-saldo"),
    crumb: byId("crumb"),
    back: byId("back"),
    hint: byId("hint"),
    legendText: byId("legend-text"),
    legend: byId("legend"),
    notes: byId("notes"),
    chart: byId("chart"),
    labels: byId("chart-labels"),
    wrap: byId("chart-wrap"),
    tip: byId("chart-tip"),
    sourceLine: byId("foot-source"),
    fallback: byId("chart-fallback"),
  };

  fillChrome(elements, describeChrome(budget, strings));

  // Rider #5-A: der Boot-Pfad nutzt ausschliesslich `chartAvailable` aus
  // js/chart.js — inklusive `__echartsFailed` aus index.html.
  const scope = doc.defaultView || globalThis;
  const available = chartAvailable(scope);
  toggle(elements.fallback, available);

  // #8 besitzt Fussnoten-Inhalt und -Sichtbarkeit: der Fokus merkt sich die
  // Sichtbarkeit beim Eintritt und stellt sie beim Rückweg wieder her.
  let notesHiddenBeforeFocus = true;
  let chart = null;
  let labels = null;
  let model = buildModel(budget);

  const focus = createFocusState((state) => {
    fillFocus(elements, describeFocus(state, strings));
    toggle(elements.legend, Boolean(state));
    if (state) {
      notesHiddenBeforeFocus = Boolean(elements.notes && elements.notes.hidden);
      toggle(elements.notes, true);
    } else if (elements.notes) {
      elements.notes.hidden = notesHiddenBeforeFocus;
    }
    model = buildModel(budget, state);
    if (labels) labels.update(model);
    if (chart) chart.render(model);
  });

  if (elements.back && typeof elements.back.addEventListener === "function") {
    elements.back.addEventListener("click", () => focus.leave());
  }

  if (available && elements.chart) {
    chart = createChart(elements.chart, model, { scope, focus });
    if (chart) {
      labels = createLabels({
        wrap: elements.wrap,
        container: elements.labels,
        tip: elements.tip,
        chart,
        focus,
        model,
        strings,
        doc,
      });
    }
  }

  return { budget, focus, chartAvailable: available, chart, labels };
}

if (typeof document !== "undefined") {
  boot(document, readBudget());
}
