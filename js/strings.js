/**
 * Alle deutschsprachigen Texte, die JavaScript rendert – der einzige Ort für
 * UI-Literale im JS. Sätze, die ohne JavaScript sichtbar sein müssen (H1,
 * Fallback-Panel, Fussnoten-Titel, Quellenzeile), stehen bewusst im
 * HTML-Skelett (NFR-005, NFR-007); alles Datenabhängige kommt aus diesem Modul.
 */
import { group, mio, percent } from "./format.js";

const SOURCE_CITATION =
  "EFV, Bundesfinanzen – Gesamthaushalt · ESTV-MWST-Statistik · BFS-VGR-Produktionskonto";
const UNIT = "Mio. CHF";
const ESTIMATE_MARKER = "≈";
const SUBSIDY_MARKER = "◆";

const SIDE_NAMES = Object.freeze({
  income: "Einnahmen",
  expense: "Ausgaben",
  bund: "Bund",
});

/**
 * Quelle plus Datenjahr, ohne ein bereits in der Quelle genanntes Jahr zu
 * wiederholen (FR-015/FR-018).
 * @param {string} source
 * @param {number|string} year
 * @returns {string}
 */
function sourceWithYear(source, year) {
  return String(source).includes(String(year)) ? `${source}` : `${source} · Datenjahr ${year}`;
}

const SHARE_SIDES = Object.freeze({
  income: "der Einnahmen",
  expense: "der Ausgaben",
  bund: "des Bundeshaushalts",
});

/**
 * Nominativ-Name einer Seite (Brotkrume); unbekannte Arten fallen auf «Einnahmen» zurück.
 * @param {"income"|"expense"|"bund"} side
 * @returns {string}
 */
function sideLabel(side) {
  return SIDE_NAMES[side] || SIDE_NAMES.income;
}

/**
 * Genitiv-Wendung für Anteils-Sätze (FR-004): «der Einnahmen», «der Ausgaben»,
 * «des Bundeshaushalts» — ein Bund-Knoten behauptet nie «der Einnahmen».
 * @param {"income"|"expense"|"bund"} side
 * @returns {string}
 */
function shareSide(side) {
  return SHARE_SIDES[side] || SHARE_SIDES.income;
}

export const STRINGS = Object.freeze({
  unit: UNIT,

  /** @param {string} label z. B. "Staatsrechnung 2025" */
  eyebrow: (label) => (label ? `Bundesfinanzen · ${label}` : "Bundesfinanzen"),

  /**
   * Quellenzeile der Fusszeile (FR-002, C-008).
   * @param {string} label
   * @param {string} [unit]
   */
  sourceLine: (label, unit = UNIT) =>
    `Quelle: ${SOURCE_CITATION}${label ? " · " + label : ""} · Werte in ${unit}`,

  crumbLevel1: "Ebene 1 · Aufgabengebiete und Einnahmearten",

  /**
   * Brotkrume im Fokus-Modus mit Ausschnitt-Angabe (FR-006, FR-007).
   * @param {{side: "income"|"expense", name: string, value?: number, total?: number}} focus
   */
  crumbFocus: (focus) => {
    const root = sideLabel(focus.side);
    const scope =
      Number.isFinite(focus.value) && Number.isFinite(focus.total)
        ? ` · Ausschnitt ${group(focus.value, 0)} von ${group(focus.total, 0)} · ${percent(focus.value, focus.total)}`
        : "";
    return `${root} › ${focus.name}${scope}`;
  },

  hint: "Klick auf eine Einnahme oder Ausgabe = Fokus",
  hintFocus: "Klick auf den Knoten = zurück",
  stateEyebrow: (year) =>
    `Finanzstatistik ${year} · Bund, Kantone, Gemeinden und Sozialversicherungen`,
  stateSourceLine: (year, unit = UNIT) =>
    `Quelle: EFV, Finanzstatistik ${year} (FS-Modell) · Transfermatrix · Werte in ${unit}`,
  stateHint:
    "Gesamtstaat: Transfers zwischen den Ebenen saldiert und nur einmal gezählt",

  /** Marker für Schätzungs-Bezeichnungen (FR-015/FR-018, ADR-0004). */
  estimate: Object.freeze({ marker: ESTIMATE_MARKER }),

  /** Marker für Gebiete mit Subventionsband (≥ 100 Mio., FR-016). */
  subsidy: Object.freeze({ marker: SUBSIDY_MARKER }),

  subsidyDefinition:
    "Finanzielle Subventionen an die Privatwirtschaft (enge Definition)",

  /**
   * Legende der Subventionen (FR-016): Definition, Gesamtbetrag, Anteil am
   * Ausgaben-Total.
   * @param {string} definition
   * @param {number} total
   * @param {number} expenses
   */
  legendSubsidies: (definition, total, expenses) =>
    `${definition} — ${mio(total)} (${percent(total, expenses)} der Ausgaben). Quellen in den Tooltips.`,

  /**
   * Hinweiszeile `#subsidy-note` im Ausgaben-Fokus (FR-016, NFR-002/005).
   * @param {number} amount
   * @param {string} source
   * @param {number|string} year
   */
  subsidyNote: (amount, source, year) =>
    `Dieses Aufgabengebiet enthält ${mio(amount)} Subventionen an die Privatwirtschaft (${source}; Datenjahr ${year}). In der Übersicht sind sie als Band bzw. Fussnote ausgewiesen.`,

  /**
   * Hinweiszeile `#origin-note` im Einnahmen-Fokus (FR-015, NFR-002/005).
   * @param {number|string} mwstYear
   * @param {number|string} dbstYear
   */
  originNote: (mwstYear, dbstYear) =>
    `Herkunft: MWST-Branchen aus der ESTV-MWST-Statistik (Datenjahr ${mwstYear}); DBSt juristischer Personen als Schätzung aus dem BFS-VGR-Produktionskonto (Datenjahr ${dbstYear}). Schätzungs-Branchen sind mit ${ESTIMATE_MARKER} markiert.`,

  /**
   * Legende der Zweckbindungen mit Gesamtbetrag und Anteil (FR-005).
   * @param {number} total
   * @param {number} income
   */
  legend: (total, income) =>
    `${mio(total)} (${percent(total, income)} der Einnahmen) fliessen gebunden direkt an ihre Zwecke – am Bundespool vorbei. Quellen in den Tooltips.`,

  /**
   * Fussnoten der Zweckbindungen aus `BUDGET.footnotes` (FR-012): kleine
   * Zwecke, Serafe off-budget, MWST-Offenheit, Mineralöl-Grundsteuer.
   */
  notes: Object.freeze({
    small: (count, total, items) => `${count} Posten, zusammen ${mio(total)}: ${items}.`,
    smallItem: (purpose, target, amount) =>
      `${purpose} ${mio(amount)}${target ? ` (${target})` : ""}`,
    offBudget: (amount, note) => `${mio(amount)}: ${note}`,
    openness: (controlTotal, components, open) =>
      `Kontrolltotal ${mio(controlTotal)}, dargestellt ${mio(components)} — ${mio(open)} bleiben offen ausgewiesen, nicht weggebucht.`,
    zeroPaid: (year, amount, note) => `${year}: ${mio(amount)}. ${note}`,
    subsidiesSmall: (count, total, items) =>
      `${count} Subventionen unter 100 Mio. CHF, zusammen ${mio(total)}: ${items}.`,
    subsidyItem: (group, child, amount, note) =>
      `${mio(amount)} ${group} › ${child}${note ? ` (${note})` : ""}`,
  }),

  tooltip: Object.freeze({
    /** @param {number} value @param {number} total @param {"income"|"expense"|"bund"} side */
    share: (value, total, side) => `${percent(value, total)} ${shareSide(side)}`,
    earmarked: (items) => `davon zweckgebunden: ${items}`,
    earmarkItem: (value, purpose) => `${mio(value)} an ${purpose}`,
    residual: "Summe der übrigen Einnahmearten",
    focus: "Klick: Fokus auf diese Einnahme oder Ausgabe",
    back: "Klick: zurück zur Übersicht",
    band: (binding, purposeLabel) => `${binding}: ${purposeLabel}`,
    bandShare: (value, income) => `${mio(value)} · ${percent(value, income)} der Einnahmen`,
    rule: (base, value, baseValue, ruleText) =>
      `${base} ${mio(value)}${Number.isFinite(baseValue) ? ` (${percent(value, baseValue)})` : ""} · ${ruleText}`,
    source: "Quelle",
    legal: "Rechtsgrund",
    subsidyTitle: "Subventionen an die Privatwirtschaft (enge Definition)",
    subsidyRule: (group, child, amount, note) =>
      `${mio(amount)} · ${group} › ${child}${note ? ` · ${note}` : ""}`,
    /** Herkunft eines offiziellen Kindes (FR-015, NFR-002). */
    originOfficial: (source, year) => sourceWithYear(source, year),
    /** Herkunft eines Schätzungs-Kindes (FR-018, ADR-0004). */
    originEstimate: (source, year) => `Schätzung – ${sourceWithYear(source, year)}`,
    openness: (open, controlTotal, components) =>
      `Offen ausgewiesen: ${mio(open)} (Kontrolltotal ${mio(controlTotal)}, dargestellt ${mio(components)}; nicht weggebucht)`,
    link: (source, target) => `${source} → ${target}`,
    bund: (income, expenses, earmarked) =>
      `Einnahmen ${mio(income)} · Ausgaben ${mio(expenses)} · davon zweckgebunden ${mio(earmarked)}`,
  }),
});
