/**
 * Einstieg der Seite (#1.1, FR-002, NFR-007).
 *
 * `describeChrome`, `describeFocus` und `createFocusState` sind rein und laufen
 * ohne DOM unter `node --test`. `fillChrome`/`fillFocus` schreiben nur
 * `textContent` und `hidden`, damit ein minimaler Dokument-Stub genügt.
 * Die Chart-Schicht (#1.4) und die Label-/Fokus-Verdrahtung (#1.6) bauen auf
 * `boot()` auf.
 */
import { mio, signedMio } from "./format.js";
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
 * Ist die Chart-Bibliothek nutzbar? (NFR-007)
 * @param {Record<string, any>} [scope]
 * @returns {boolean}
 */
export function hasEcharts(scope = globalThis) {
  return Boolean(scope && scope.echarts && typeof scope.echarts.init === "function");
}

/**
 * Boot: Chrome füllen, Fallback-Panel schalten, Fokus-Verdrahtung aufsetzen.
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
    sourceLine: byId("foot-source"),
    fallback: byId("chart-fallback"),
  };

  fillChrome(elements, describeChrome(budget, strings));

  const chartAvailable = hasEcharts(doc.defaultView || globalThis);
  toggle(elements.fallback, chartAvailable);

  const focus = createFocusState((state) => fillFocus(elements, describeFocus(state, strings)));
  if (elements.back && typeof elements.back.addEventListener === "function") {
    elements.back.addEventListener("click", () => focus.leave());
  }

  return { budget, focus, chartAvailable };
}

if (typeof document !== "undefined") {
  boot(document, readBudget());
}
