/**
 * Einstieg der Seite (#1.1, FR-002, NFR-007).
 *
 * `describeLegend`, `describeNotes`, `applyOpenness`, `describeChrome`,
 * `describeFocus` und `createFocusState` sind rein und laufen ohne DOM unter
 * `node --test`. `fillChrome`/`fillNotes`/`fillFocus` schreiben nur
 * `textContent` und `hidden`, damit ein minimaler Dokument-Stub genügt.
 * `boot()` baut Chart (#1.4) und Label-Overlay (#1.5) und verdrahtet den
 * Fokus-Modus (#1.6): Klick auf Knoten/Label, Bund-Klick, «← zurück», Brotkrume
 * und Ausblenden von Legende/Fussnoten. Legende (#8) und Fussnoten-Block (#8)
 * kommen aus `BUDGET`, damit sie auch ohne CDN gefüllt bleiben (NFR-007).
 */
import { chartAvailable, createChart } from "./chart.js";
import { mio, percent, round1, signedMio } from "./format.js";
import { createLabels } from "./labels.js";
import { buildModel, buildStateOverview, computeSubsidies } from "./model.js";
import { STRINGS } from "./strings.js";

/** Einnahme der MWST-Zweckbindungen (FR-012). */
export const MWST_ANCHOR = "Mehrwertsteuer";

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
 * Legende der Zweckbindungen aus den Haushaltsdaten (FR-005): Gesamtbetrag der
 * gebundenen Einnahmen, Anteil am Einnahmen-Total und der Satz aus strings.js.
 * Der Betrag stammt aus der Datendatei (`earmarksTotal`, sonst Summe der Regeln).
 * @param {Record<string, any>} budget
 * @param {typeof STRINGS} [strings]
 * @returns {{total: number, income: number, share: string, text: string}}
 */
export function describeLegend(budget, strings = STRINGS) {
  const totals = (budget && budget.totals) || {};
  const income = Number(totals.income) || 0;
  const rules = Array.isArray(budget && budget.earmarks) ? budget.earmarks : [];
  const total =
    typeof budget.earmarksTotal === "number"
      ? budget.earmarksTotal
      : round1(rules.reduce((sum, rule) => sum + (Number(rule && rule.amount) || 0), 0));

  return { total, income, share: percent(total, income), text: strings.legend(total, income) };
}

/**
 * Legende der Subventionen (FR-016): Definition und Gesamtbetrag aus
 * `meta.subsidies`/`subsidiesTotal`, Anteil am Ausgaben-Total. Ohne
 * Subventionen `null` (kein Legende-Item, kein 0-Artefakt).
 * @param {Record<string, any>} budget
 * @param {typeof STRINGS} [strings]
 * @returns {{total: number, expenses: number, share: string, text: string} | null}
 */
export function describeSubsidies(budget, strings = STRINGS) {
  const totals = (budget && budget.totals) || {};
  const expenses = Number(totals.expenses) || 0;
  const meta = (budget && budget.meta && budget.meta.subsidies) || {};
  const total =
    typeof (budget && budget.subsidiesTotal) === "number"
      ? budget.subsidiesTotal
      : typeof meta.total === "number"
        ? meta.total
        : computeSubsidies(budget).total;
  if (!(total > 0)) return null;
  const definition = meta.definition || strings.subsidyDefinition;
  return {
    total,
    expenses,
    share: percent(total, expenses),
    text: strings.legendSubsidies(definition, total, expenses),
  };
}

/**
 * Fussnoten-Block aus `BUDGET.footnotes` (FR-012): vier Vermerke mit den
 * Beträgen der Datendatei, deutsche Wortlaute aus strings.js.
 * @param {Record<string, any>} budget
 * @param {typeof STRINGS} [strings]
 * @returns {Array<{kind: string, title: string, text: string}>}
 */
export function describeNotes(budget, strings = STRINGS) {
  const list = Array.isArray(budget && budget.footnotes) ? budget.footnotes : [];
  const notes = [];

  for (const footnote of list) {
    if (!footnote || !footnote.kind) continue;
    const kind = footnote.kind;
    const title = footnote.title || "";
    let text = "";

    if (kind === "smallPurposes") {
      const items = Array.isArray(footnote.items) ? footnote.items : [];
      const total =
        typeof footnote.total === "number"
          ? footnote.total
          : round1(items.reduce((sum, item) => sum + (Number(item && item.amount) || 0), 0));
      const parts = items.map((item) =>
        strings.notes.smallItem(item.purpose, item.target, item.amount),
      );
      text = strings.notes.small(items.length, total, parts.join(" · "));
    } else if (kind === "offBudget") {
      text = strings.notes.offBudget(footnote.amount, footnote.note || "");
    } else if (kind === "openness") {
      text = strings.notes.openness(footnote.controlTotal, footnote.components, footnote.open);
    } else if (kind === "zeroPaid") {
      const year = (budget.meta && budget.meta.year) || "";
      text = strings.notes.zeroPaid(year, footnote.amount, footnote.note || "");
    } else if (kind === "subsidiesSmall") {
      const items = Array.isArray(footnote.items) ? footnote.items : [];
      const total =
        typeof footnote.total === "number"
          ? footnote.total
          : round1(items.reduce((sum, item) => sum + (Number(item && item.amount) || 0), 0));
      const parts = items.map((item) =>
        strings.notes.subsidyItem(
          item.expenseGroup || "",
          item.expenseChild || "",
          item.amount,
          item.note || "",
        ),
      );
      text = strings.notes.subsidiesSmall(items.length, total, parts.join(" · "));
    } else {
      text = footnote.note || "";
    }

    if (title || text) notes.push({ kind, title, text });
  }

  return notes;
}

/**
 * MWST-Offenheit in die Band-Tooltips (TC-8.5): ergänzt den Regelsatz der
 * MWST-Bänder um den Offenheits-Vermerk aus `BUDGET.footnotes`. Liefert das
 * Budget unverändert, wenn keine Offenheit oder kein MWST-Band vorliegt.
 * @param {Record<string, any>} budget
 * @param {typeof STRINGS} [strings]
 * @returns {Record<string, any>}
 */
export function applyOpenness(budget, strings = STRINGS) {
  if (!budget) return budget;
  const footnotes = Array.isArray(budget.footnotes) ? budget.footnotes : [];
  const openness = footnotes.find((note) => note && note.kind === "openness");
  const earmarks = Array.isArray(budget.earmarks) ? budget.earmarks : [];
  if (!openness || !earmarks.some((rule) => rule && rule.anchor === MWST_ANCHOR)) return budget;

  const line = strings.tooltip.openness(openness.open, openness.controlTotal, openness.components);
  return {
    ...budget,
    earmarks: earmarks.map((rule) =>
      rule && rule.anchor === MWST_ANCHOR
        ? { ...rule, rule: rule.rule ? `${rule.rule} · ${line}` : line }
        : rule,
    ),
  };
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

  return {
    eyebrow: strings.eyebrow(label),
    income: mio(totals.income),
    expenses: mio(totals.expenses),
    saldo: signedMio(totals.saldo),
    legend: describeLegend(budget, strings).text,
    subsidyLegend: describeSubsidies(budget, strings),
    sourceLine: strings.sourceLine(label, meta.unit || strings.unit),
    crumb: strings.crumbLevel1,
    hint: strings.hint,
    backHidden: true,
  };
}

/**
 * Chrome der Gesamtstaat-Ansicht (FR-019): Jahr und Quelle der
 * EFV-Finanzstatistik, Werte in Mio. CHF.
 * @param {Record<string, any>} state
 * @param {typeof STRINGS} [strings]
 * @returns {Record<string, any>}
 */
export function describeStateChrome(state, strings = STRINGS) {
  const totals = (state && state.totals) || {};
  const income = Number(totals.income) || 0;
  const expenses = Number(totals.expenses) || 0;
  const year = (state && state.year) || "";
  return {
    eyebrow: strings.stateEyebrow(year),
    income: mio(income),
    expenses: mio(expenses),
    saldo: signedMio(round1(income - expenses)),
    sourceLine: strings.stateSourceLine(year, strings.unit),
    crumb: strings.crumbLevel1,
    hint: strings.stateHint,
    backHidden: true,
  };
}

/**
 * Herkunfts-Hinweis `#origin-note` (FR-015, NFR-002/005): sichtbar nur im
 * Einnahmen-Fokus mit Herkunfts-Kindern und vorhandenen meta.origin-Daten.
 * Liefert Text und Sichtbarkeit ohne DOM-Zugriff.
 * @param {Record<string, any> | null | undefined} origin `meta.origin` des Budgets
 * @param {{side: "income"|"expense", name: string} | null} focus
 * @param {boolean} [hasOrigins] enthält das aktuelle View-Modell Herkunfts-Knoten?
 * @param {typeof STRINGS} [strings]
 * @returns {{text: string, hidden: boolean}}
 */
export function describeOriginNote(origin, focus, hasOrigins = false, strings = STRINGS) {
  const mwst = origin && origin.mwst ? origin.mwst : null;
  const dbst = origin && origin.dbst ? origin.dbst : null;
  const visible = Boolean(
    focus && focus.side === "income" && hasOrigins && mwst && dbst,
  );
  return {
    hidden: !visible,
    text: visible ? strings.originNote(mwst.dataYear, dbst.dataYear) : "",
  };
}

/**
 * Subventions-Hinweis `#subsidy-note` (FR-016, NFR-002/005): sichtbar nur im
 * Ausgaben-Fokus eines Gebiets mit Subventionsanteil und vorhandenen
 * meta.subsidies-Daten. Liefert Text und Sichtbarkeit ohne DOM-Zugriff.
 * @param {Record<string, any> | null | undefined} meta `meta.subsidies` des Budgets
 * @param {{side: "income"|"expense", name: string} | null} focus
 * @param {number} [amount] Subventionsbetrag des fokussierten Gebiets (Mio. CHF)
 * @param {typeof STRINGS} [strings]
 * @returns {{text: string, hidden: boolean}}
 */
export function describeSubsidyNote(meta, focus, amount = 0, strings = STRINGS) {
  const visible = Boolean(
    focus && focus.side === "expense" && Number(amount) > 0 && meta && meta.source,
  );
  return {
    hidden: !visible,
    text: visible ? strings.subsidyNote(amount, meta.source, meta.dataYear || "") : "",
  };
}

/**
 * Summe der Subventionsregeln eines Aufgabengebiets (Bänder plus
 * Kleinstregeln aus der Fussnote `subsidiesSmall`), für `#subsidy-note`.
 * @param {Record<string, any>} budget
 * @param {string} groupName
 * @returns {number}
 */
export function subsidyAmountFor(budget, groupName) {
  // Bänder aus der gemeinsamen Modell-Aggregation; die Kleinstregeln stehen
  // nur in der Fussnote `subsidiesSmall` und werden hier bewusst lokal ergänzt.
  const area = computeSubsidies(budget).byGroup[groupName];
  let total = area ? area.amount : 0;
  const footnotes = Array.isArray(budget && budget.footnotes) ? budget.footnotes : [];
  for (const footnote of footnotes) {
    if (!footnote || footnote.kind !== "subsidiesSmall") continue;
    for (const item of footnote.items || []) {
      if (item && item.expenseGroup === groupName) total += Number(item.amount) || 0;
    }
  }
  return round1(total);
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
  const subsidy = chrome.subsidyLegend;
  write(elements.subsidyLegendText, subsidy ? subsidy.text : "");
  toggle(elements.subsidyLegendItem, !subsidy);
  fillFocus(elements, chrome);
}

/**
 * Füllt den Fussnoten-Block und schaltet ihn sichtbar (FR-012, NFR-005).
 * Ohne `createElement` (minimaler Dokument-Stub) bleibt der Text als Ganzes.
 * @param {Record<string, any>} elements
 * @param {Array<{title: string, text: string}>} notes
 * @param {Document | null} [doc]
 * @returns {number}
 */
export function fillNotes(elements, notes, doc) {
  const list = elements && elements.notesList;
  const section = elements && elements.notes;
  const items = Array.isArray(notes) ? notes : [];

  if (list) {
    if (doc && typeof doc.createElement === "function") {
      list.textContent = "";
      for (const note of items) {
        const entry = doc.createElement("li");
        if (note.title) {
          const title = doc.createElement("b");
          title.textContent = note.title;
          entry.appendChild(title);
          entry.appendChild(doc.createTextNode(" "));
        }
        entry.appendChild(doc.createTextNode(note.text));
        list.appendChild(entry);
      }
    } else {
      list.textContent = items.map((note) => `${note.title}: ${note.text}`).join(" ");
    }
  }
  toggle(section, items.length === 0);
  return items.length;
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
    viewBund: byId("view-bund"),
    viewState: byId("view-state"),
    ebeneNote: byId("ebene-note"),
    income: byId("kpi-income"),
    expenses: byId("kpi-expenses"),
    saldo: byId("kpi-saldo"),
    crumb: byId("crumb"),
    back: byId("back"),
    hint: byId("hint"),
    legendText: byId("legend-text"),
    subsidyLegendItem: byId("legend-subsidy-item"),
    subsidyLegendText: byId("legend-subsidy"),
    legend: byId("legend"),
    notes: byId("notes"),
    notesList: byId("notes-list"),
    chart: byId("chart"),
    labels: byId("chart-labels"),
    wrap: byId("chart-wrap"),
    tip: byId("chart-tip"),
    sourceLine: byId("foot-source"),
    originNote: byId("origin-note"),
    subsidyNote: byId("subsidy-note"),
    fallback: byId("chart-fallback"),
  };

  fillChrome(elements, describeChrome(budget, strings));
  fillNotes(elements, describeNotes(budget, strings), doc);
  const notesBaseHidden = Boolean(elements.notes && elements.notes.hidden);

  // Rider #5-A: der Boot-Pfad nutzt ausschliesslich `chartAvailable` aus
  // js/chart.js — inklusive `__echartsFailed` aus index.html.
  const scope = doc.defaultView || globalThis;
  const available = chartAvailable(scope);
  toggle(elements.fallback, available);

  // #8 besitzt Fussnoten-Inhalt und -Sichtbarkeit: der Fokus merkt sich die
  // Sichtbarkeit beim Eintritt und stellt sie beim Rückweg wieder her.
  let notesHiddenBeforeFocus = Boolean(elements.notes && elements.notes.hidden);
  let chart = null;
  let labels = null;
  // TC-8.5: MWST-Bänder nennen die Offenheit aus BUDGET.footnotes im Tooltip.
  const view = applyOpenness(budget, strings);
  const stateView = budget.state || null;
  let mode = "bund";
  let model = buildModel(view);

  const focus = createFocusState((state) => {
    if (mode === "state") return;
    fillFocus(elements, describeFocus(state, strings));
    toggle(elements.legend, Boolean(state));
    if (state) {
      notesHiddenBeforeFocus = Boolean(elements.notes && elements.notes.hidden);
      toggle(elements.notes, true);
    } else if (elements.notes) {
      elements.notes.hidden = notesHiddenBeforeFocus;
    }
    model = buildModel(view, state);
    const hasOrigins = Boolean(
      model && Array.isArray(model.nodes) && model.nodes.some((node) => node.origin),
    );
    const originNote = describeOriginNote(
      budget.meta && budget.meta.origin,
      state,
      hasOrigins,
      strings,
    );
    write(elements.originNote, originNote.text);
    toggle(elements.originNote, originNote.hidden);
    const subsidyAmount =
      state && state.side === "expense" ? subsidyAmountFor(budget, state.name) : 0;
    const subsidyNote = describeSubsidyNote(
      budget.meta && budget.meta.subsidies,
      state,
      subsidyAmount,
      strings,
    );
    write(elements.subsidyNote, subsidyNote.text);
    toggle(elements.subsidyNote, subsidyNote.hidden);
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
      // [#1.8] Touch: erster Tap auf einen Canvas-Knoten zeigt den Tooltip.
      if (labels) chart.onTapNode = (node, params) => labels.showNodeTip(node, params);
    }
  }

  /** @param {any} button @param {boolean} active */
  function press(button, active) {
    if (button && typeof button.setAttribute === "function") {
      button.setAttribute("aria-pressed", active ? "true" : "false");
    }
  }

  /** @param {"bund"|"state"} next */
  function showMode(next) {
    if (next === "state" && !stateView) return;
    if (next === mode) return;
    mode = next;
    const isState = mode === "state";
    if (isState) {
      if (focus.focus) focus.leave();
      toggle(elements.legend, true);
      toggle(elements.notes, true);
      toggle(elements.originNote, true);
      toggle(elements.subsidyNote, true);
      toggle(elements.ebeneNote, true);
      const chrome = describeStateChrome(stateView, strings);
      write(elements.eyebrow, chrome.eyebrow);
      write(elements.income, chrome.income);
      write(elements.expenses, chrome.expenses);
      write(elements.saldo, chrome.saldo);
      write(elements.sourceLine, chrome.sourceLine);
      write(elements.crumb, chrome.crumb);
      write(elements.hint, chrome.hint);
      toggle(elements.back, true);
      model = buildStateOverview(stateView) || model;
    } else {
      fillChrome(elements, describeChrome(budget, strings));
      toggle(elements.legend, false);
      toggle(elements.ebeneNote, false);
      if (elements.notes) elements.notes.hidden = notesBaseHidden;
      model = buildModel(view, null);
    }
    press(elements.viewBund, !isState);
    press(elements.viewState, isState);
    if (labels) labels.update(model);
    if (chart) chart.render(model);
  }

  if (!stateView) toggle(elements.viewState, true);
  if (elements.viewBund && typeof elements.viewBund.addEventListener === "function") {
    elements.viewBund.addEventListener("click", () => showMode("bund"));
  }
  if (elements.viewState && typeof elements.viewState.addEventListener === "function") {
    elements.viewState.addEventListener("click", () => showMode("state"));
  }

  return { budget, focus, chartAvailable: available, chart, labels };
}

if (typeof document !== "undefined") {
  boot(document, readBudget());
}
