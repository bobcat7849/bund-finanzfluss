/**
 * Modell-Schicht (#1.3 / #4): reine Funktionen für Bänder, Fokus-Ausschnitt und
 * Summen. Kein DOM-Zugriff, keine Chart-Bibliothek — nur Daten und Format-
 * Helfer, damit `node --test` das Modul ohne Browser lädt (C-004).
 *
 * FR-005: Bänder je Regel von der Einnahme, von der sie abzweigen, zum Ausgabenziel; der
 * Bandbetrag wird vom Steuer-→-Bund-Fluss abgezogen, nie doppelt gezählt.
 * Zwei Zielarten: «budget» (Konto der Bundesrechnung) und «sonderrechnung»
 * (Sonderrechnung ausserhalb des Ausgaben-Totals, nur Band-Zufluss).
 * FR-007: Ausschnitt-Summen samt Anteil; unsichtbarer Restausgleich.
 * FR-008: Im Ausgaben-Fokus nur beitragende Fiskalsteuern, übrige Einnahmen
 * als eine einzige Einnahme «Übrige Einnahmen».
 * FR-015: Im Einnahmen-Fokus erscheinen die Herkunfts-Kinder als abgeflachte
 * Unterebene; origin/estimate werden an Knoten, Kante und Bezeichnung
 * durchgereicht (Darstellung von Text, Marker und Farbe: #17).
 * FR-016: In der Übersicht wird je betroffenem Aufgabengebiet der
 * Subventionsanteil vom Bund-Zustrom abgezogen und als eigene Parallel-Kante
 * `kind: "subsidy"` Bund → Gebiet geführt (Pool + Subvention = bisheriger
 * Zustrom). Fehlt `budget.subsidies`, entstehen keine Subventionskanten.
 *
 * Datenschema v2 (`data/budget.js`): `income`/`expenses` sind Bäume;
 * `earmarks[]` trägt anchor, base, baseValue, amount, binding, rule, purpose,
 * purposeLabel, expenseGroup, expenseChild, note, source(+Url), legal(+Url).
 *
 * Einnahmen der Übersicht sind die Steuerarten der Fiskaleinnahmen
 * (Bänder, ADR-0002) plus jede übrige Einnahmengruppe als eine Einnahme.
 *
 * @typedef {Object} ModelNode
 * @property {string} id stabile Kanten-Referenz
 * @property {string} name Anzeigename
 * @property {number} value Mio. CHF
 * @property {"income"|"expense"|"bund"|"residual"|"focus"|"summary"|"sonderrechnung"|"hidden"} kind
 * @property {"income"|"center"|"expense"} side
 * @property {string} [note] Zusatz für Sonderrechnungs-Ziele (Tooltip)
 * @property {Object} [origin] Herkunft (FR-015: kind/dataYear/source/sourceUrl)
 *
 * @typedef {Object} ModelEdge
 * @property {string} source Knoten-ID
 * @property {string} target Knoten-ID
 * @property {number} value Mio. CHF
 * @property {"pool"|"band"|"focus"|"hidden"|"subsidy"} kind
 * @property {Object} [band] Band-Objekt bei kind "band"/"subsidy" (mit `rules`)
 * @property {Object} [label] Band-Bezeichnung bei kind "band" (eine Bezeichnung je Band)
 * @property {Object} [origin] Herkunft der Kante (FR-015)
 *
 * @typedef {Object} ModelBand
 * @property {string} anchor Einnahme, von der das Band abzweigt (Feldname)
 * @property {string} target Ausgaben-Ziel (Aufgabengebiet oder Sonderrechnung)
 * @property {string} child Ausgaben-Ziel (Unterebene oder Sonderrechnung)
 * @property {"budget"|"sonderrechnung"} zielArt Zielart
 * @property {string} purpose Zweck
 * @property {string} purposeLabel Bezeichnung des Zwecks
 * @property {string} binding Bindungsart
 * @property {number} amount Summe der Regeln (Mio. CHF)
 * @property {Array<Object>} rules die kuratierten Regeln (mit source/legal)
 *
 * @typedef {Object} ModelOrigin
 * @property {{dataYear: number, source: string, sourceUrl: string}} mwst
 * @property {{dataYear: number, source: string, sourceUrl: string, method?: string}} dbst
 *
 * @typedef {Object} ModelLabel
 * @property {"income"|"expense"|"band"|"residual"|"focus"|"summary"|"sonderrechnung"} kind
 * @property {string} name
 * @property {number} value
 * @property {string} amount formatierter Betrag
 * @property {"left"|"center"|"right"} side
 * @property {boolean} [merged] vollgebundene Einnahme mit Band in einer Bezeichnung
 * @property {Object} [band] Band der zusammengefassten Bezeichnung (Tooltip)
 * @property {Object} [origin] Herkunft der Bezeichnung (FR-015)
 * @property {boolean} [estimate] Schätzungs-Marker (FR-018; Text/Farbe in #17)
 * @property {boolean} [subsidy] Subventions-Marker der Gebiets-Bezeichnung (FR-016)
 * @property {number} [subsidyAmount] Subventionsanteil des Gebiets (FR-016)
 */

import { amount, percent, round1 } from "./format.js";

export const BUND = "Bund";
export const RESIDUAL_INCOME = "Übrige Einnahmen";
export const SUMMARY_EXPENSES = "Ausgaben (Ausschnitt)";
export const FISCAL_INCOME = "Fiskaleinnahmen";

const BUND_ID = "bund";
const SUMMARY_ID = "summary";
const HIDDEN_ID = "hidden:rest";
const INCOME_PREFIX = "income:";
const EXPENSE_PREFIX = "expense:";
const SONDER_PREFIX = "sonder:";
const FOCUS_PREFIX = "focus:";
const RESIDUAL_ID = INCOME_PREFIX + RESIDUAL_INCOME;
const FLOW_EPSILON = 0.05;
const SONDERRECHNUNG_NOTE = "Sonderrechnung, nicht im Ausgaben-Total enthalten";

/**
 * @param {Record<string, any> | null | undefined} node
 * @returns {Array<Record<string, any>>}
 */
function childrenOf(node) {
  return node && Array.isArray(node.children) ? node.children : [];
}

/**
 * @param {number} total
 * @param {number} value
 * @returns {number}
 */
function add(total, value) {
  return round1((total || 0) + value);
}

/**
 * @param {Array<Record<string, any>>} items
 * @param {(item: Record<string, any>) => number} [pick]
 * @returns {number}
 */
function sumBy(items, pick = (item) => item.value) {
  return round1(items.reduce((sum, item) => sum + pick(item), 0));
}

/**
 * @param {string} prefix
 * @param {string} name
 * @returns {string}
 */
function nodeId(prefix, name) {
  return prefix + name;
}

/**
 * @param {string} kind
 * @param {string} name
 * @param {number} value
 * @param {"left"|"center"|"right"} side
 * @param {Record<string, any>} [extra]
 * @returns {Record<string, any>}
 */
function makeLabel(kind, name, value, side, extra) {
  return Object.assign({ kind, name, value, amount: amount(value), side }, extra);
}

/**
 * Einnahmen der Übersicht: Steuerarten der Fiskaleinnahmen (Bänder)
 * plus jede übrige Gruppe als eine Einnahme.
 * @param {Record<string, any>} budget
 * @returns {Array<Record<string, any>>}
 */
function incomeNodes(budget) {
  const nodes = [];
  for (const group of childrenOf(budget.income)) {
    const children = childrenOf(group);
    if (group.name === FISCAL_INCOME && children.length) {
      for (const child of children) {
        nodes.push({
          id: nodeId(INCOME_PREFIX, child.name),
          name: child.name,
          value: child.value,
          kind: "income",
          side: "income",
          hasChildren: childrenOf(child).length > 0,
        });
      }
    } else {
      nodes.push({
        id: nodeId(INCOME_PREFIX, group.name),
        name: group.name,
        value: group.value,
        kind: "income",
        side: "income",
        hasChildren: children.length > 0,
      });
    }
  }
  return nodes;
}

/**
 * Bänder je Regel: Einnahme, von der sie abzweigen → Ausgaben-Ziel, gruppiert
 * nach Einnahme/Zweck/Ziel. Sonderrechnungs-Bänder zählen nur zu ihrer
 * Sonderrechnung, nie zu `byExpense`.
 * @param {Record<string, any>} budget
 * @returns {{bands: Array<Record<string, any>>, outBySource: Record<string, number>, byExpense: Record<string, {value: number, band: number}>, sonderByTarget: Record<string, number>, total: number}}
 */
export function computeBands(budget) {
  const bands = [];
  const index = new Map();
  const outBySource = {};
  const byExpense = {};
  const sonderByTarget = {};

  for (const group of childrenOf(budget.expenses)) {
    for (const child of childrenOf(group)) {
      byExpense[child.name] = { value: child.value, band: 0 };
    }
  }

  const rules = Array.isArray(budget.earmarks) ? budget.earmarks : [];
  for (const rule of rules) {
    const key = rule.anchor + "\u0000" + rule.purpose + "\u0000" + rule.expenseGroup;
    let band = index.get(key);
    if (!band) {
      band = {
        anchor: rule.anchor,
        target: rule.expenseGroup,
        child: rule.expenseChild,
        zielArt: rule.zielArt === "sonderrechnung" ? "sonderrechnung" : "budget",
        purpose: rule.purpose,
        purposeLabel: rule.purposeLabel,
        binding: rule.binding,
        amount: 0,
        rules: [],
      };
      index.set(key, band);
      bands.push(band);
    }
    band.amount = add(band.amount, rule.amount);
    band.rules.push(rule);
    outBySource[rule.anchor] = add(outBySource[rule.anchor], rule.amount);
    if (band.zielArt === "sonderrechnung") {
      sonderByTarget[band.target] = add(sonderByTarget[band.target], rule.amount);
      continue;
    }
    const expense = byExpense[rule.expenseChild] || { value: 0, band: 0 };
    expense.band = add(expense.band, rule.amount);
    byExpense[rule.expenseChild] = expense;
  }

  return {
    bands,
    outBySource,
    byExpense,
    sonderByTarget,
    total: sumBy(rules, (rule) => rule.amount),
  };
}

/**
 * Subventionsbänder aus `budget.subsidies` (FR-016): Regeln je Position zu
 * `{group, child, amount, rules}` aggregieren, dazu Maps je Position/Gebiet
 * und das Total. Leeres/fehlendes `subsidies` (keine Kuratierung) liefert
 * leere Bänder und Total 0 — die Übersicht verhält sich dann wie ohne Feature.
 * @param {Record<string, any>} budget
 * @returns {{bands: Array<Record<string, any>>, byPosition: Record<string, Record<string, Record<string, any>>>, byGroup: Record<string, Record<string, any>>, total: number}}
 */
export function computeSubsidies(budget) {
  const bands = [];
  const positionIndex = new Map();
  const byPosition = {};
  const byGroup = {};
  const rules = Array.isArray(budget && budget.subsidies) ? budget.subsidies : [];
  for (const rule of rules) {
    if (!rule) continue;
    const group = rule.expenseGroup || "";
    const child = rule.expenseChild || "";
    const amount = Number(rule.amount) || 0;
    const key = group + "\u0000" + child;
    let band = positionIndex.get(key);
    if (!band) {
      band = { group, child, amount: 0, rules: [] };
      positionIndex.set(key, band);
      bands.push(band);
      if (!byPosition[group]) byPosition[group] = {};
      byPosition[group][child] = band;
    }
    band.amount = add(band.amount, amount);
    band.rules.push(rule);
    let area = byGroup[group];
    if (!area) {
      area = { group, amount: 0, rules: [] };
      byGroup[group] = area;
    }
    area.amount = add(area.amount, amount);
    area.rules.push(rule);
  }
  return {
    bands,
    byPosition,
    byGroup,
    total: sumBy(rules, (rule) => Number(rule && rule.amount) || 0),
  };
}

/**
 * Bänder je Einnahme.
 * @param {Array<Record<string, any>>} bands
 * @returns {Map<string, Array<Record<string, any>>>}
 */
function bandsByAnchor(bands) {
  const map = new Map();
  for (const band of bands) {
    if (!map.has(band.anchor)) map.set(band.anchor, []);
    map.get(band.anchor).push(band);
  }
  return map;
}

/**
 * Zweck-Kurzform ohne den eingeklammerten Einnahmen-Zusatz, z. B.
 * «AHV (Spielbankenabgabe)» → «AHV».
 * @param {string} purposeLabel
 * @returns {string}
 */
function purposeShort(purposeLabel) {
  return String(purposeLabel || "")
    .replace(/\s*\([^()]*\)\s*$/, "")
    .trim();
}

/**
 * FR-003-Ausnahme: vollgebundene Einnahme als eine bernsteinfarbene Bezeichnung.
 * Text: `<Einnahme> (<Zweck-Kurzform>)`.
 * @param {Record<string, any>} node Einnahme
 * @param {Record<string, any>} band einziges Band dieser Einnahme
 * @returns {Record<string, any>}
 */
function mergedIncomeLabel(node, band) {
  const short = purposeShort(band.purposeLabel);
  const name = short ? `${node.name} (${short})` : node.name;
  return makeLabel("income", name, node.value, "left", { id: node.id, merged: true, band });
}

/**
 * Fliesst der gesamte Wert der Einnahme in genau dieses eine Band?
 * @param {Record<string, any>} node
 * @param {Array<Record<string, any>>} ownBands
 * @param {number} outBySource
 * @returns {boolean}
 */
function isFullyBound(node, ownBands, outBySource) {
  return (
    ownBands.length === 1 &&
    Math.abs(round1((outBySource || 0) - node.value)) <= FLOW_EPSILON
  );
}

/**
 * Bezeichnung einer Einnahme: Einnahme plus Band, wenn ihr gesamter Wert in
 * genau ein Band fliesst, sonst die reine Einnahmen-Bezeichnung.
 * @param {Record<string, any>} node
 * @param {Map<string, Array<Record<string, any>>>} byAnchor
 * @param {Record<string, number>} outBySource
 * @returns {{label: Record<string, any>, band: Record<string, any> | null}}
 */
function incomeBandLabel(node, byAnchor, outBySource) {
  const ownBands = byAnchor.get(node.name) || [];
  if (isFullyBound(node, ownBands, outBySource[node.name])) {
    return { label: mergedIncomeLabel(node, ownBands[0]), band: ownBands[0] };
  }
  return {
    label: makeLabel("income", node.name, node.value, "left", { id: node.id }),
    band: null,
  };
}

/**
 * Band-Gruppen je Ziel (Aufgabengebiet) als Auswertungs-/Teststruktur. Das
 * Bezeichnungs-Overlay platziert seit FR-003 je Band eine eigene Bezeichnung und
 * nutzt diese Gruppierung nicht mehr; Tooltips lesen `label.rules` bzw.
 * `model.bands` direkt.
 * @param {Array<Record<string, any>>} bands
 * @returns {Array<{target: string, value: number, items: Array<Record<string, any>>}>}
 */
function groupBands(bands) {
  const groups = new Map();
  for (const band of bands) {
    let group = groups.get(band.target);
    if (!group) {
      group = { target: band.target, value: 0, items: [] };
      groups.set(band.target, group);
    }
    group.value = add(group.value, band.amount);
    group.items.push({
      anchor: band.anchor,
      purpose: band.purpose,
      purposeLabel: band.purposeLabel,
      binding: band.binding,
      amount: band.amount,
      rules: band.rules,
    });
  }
  return Array.from(groups.values());
}

/**
 * Band-Bezeichnung je Band (FR-003; Übersicht und Ausgaben-Fokus teilen den
 * Aufbau).
 * @param {Record<string, any>} band
 * @param {string} target Anzeige-Ziel im Tooltip
 * @returns {Record<string, any>}
 */
function bandLabel(band, target) {
  return makeLabel("band", band.purposeLabel, band.amount, "left", {
    target,
    purpose: band.purpose,
    binding: band.binding,
    rules: band.rules,
  });
}

/**
 * Note je Sonderrechnungs-Ziel aus der Datendatei.
 * @param {Record<string, any>} budget
 * @returns {Map<string, string>}
 */
function sonderNotes(budget) {
  const notes = new Map();
  const list = Array.isArray(budget.sonderrechnungen) ? budget.sonderrechnungen : [];
  for (const item of list) {
    if (item && item.name) notes.set(item.name, item.note || SONDERRECHNUNG_NOTE);
  }
  return notes;
}

/**
 * FR-007: unsichtbarer Restausgleich der Mitte, damit Bund ein = aus bleibt.
 * @param {Array<Record<string, any>>} nodes
 * @param {Array<Record<string, any>>} edges
 * @returns {number} Betrag des Restausgleichs (0 wenn ausgeglichen)
 */
function balanceBund(nodes, edges) {
  let inflow = 0;
  let outflow = 0;
  for (const edge of edges) {
    if (edge.target === BUND_ID) inflow = add(inflow, edge.value);
    if (edge.source === BUND_ID) outflow = add(outflow, edge.value);
  }
  const diff = round1(inflow - outflow);
  if (Math.abs(diff) <= FLOW_EPSILON) return 0;

  const value = Math.abs(diff);
  nodes.push({
    id: HIDDEN_ID,
    name: "Restausgleich",
    value,
    kind: "hidden",
    side: diff > 0 ? "expense" : "income",
  });
  edges.push({
    source: diff > 0 ? BUND_ID : HIDDEN_ID,
    target: diff > 0 ? HIDDEN_ID : BUND_ID,
    value,
    kind: "hidden",
  });
  return value;
}

/**
 * Gesamtübersicht: Einnahmen links, Bund in der Mitte, Ausgaben rechts.
 * @param {Record<string, any>} budget
 * @returns {Record<string, any>}
 */
export function buildOverview(budget) {
  const { bands, outBySource, byExpense, sonderByTarget } = computeBands(budget);
  const { byGroup: subsidyByGroup } = computeSubsidies(budget);
  const notes = sonderNotes(budget);
  const byAnchor = bandsByAnchor(bands);
  const mergedBands = new Set();
  const sonderBandCount = {};
  for (const band of bands) {
    if (band.zielArt !== "sonderrechnung") continue;
    sonderBandCount[band.target] = (sonderBandCount[band.target] || 0) + 1;
  }
  const nodes = [];
  const edges = [];
  const labels = [];

  let bundValue = 0;
  for (const node of incomeNodes(budget)) {
    nodes.push(node);
    const toBund = round1(node.value - (outBySource[node.name] || 0));
    if (toBund > FLOW_EPSILON) {
      edges.push({ source: node.id, target: BUND_ID, value: toBund, kind: "pool" });
      bundValue = add(bundValue, toBund);
    }
    const info = incomeBandLabel(node, byAnchor, outBySource);
    labels.push(info.label);
    if (info.band) mergedBands.add(info.band);
  }

  // FR-005: der Bund führt nur die nicht zweckgebundenen Flüsse; seine Höhe
  // ist die Summe dieser Pool-Einflüsse, nicht das Einnahmen-Total.
  nodes.push({
    id: BUND_ID,
    name: BUND,
    value: bundValue,
    kind: "bund",
    side: "center",
  });

  const bandByExpense = {};
  for (const band of bands) {
    if (band.zielArt === "sonderrechnung") continue;
    bandByExpense[band.target] = add(bandByExpense[band.target], band.amount);
  }
  for (const group of childrenOf(budget.expenses)) {
    const id = nodeId(EXPENSE_PREFIX, group.name);
    // FR-006: echte Unterebene — einziges Kind mit gleichem Namen und ohne
    // beitragende Einnahmen (Bänder) zeigt im Fokus nichts Neues und ist
    // kein Fokus-Einstieg.
    const kids = childrenOf(group);
    const realChildren =
      kids.length !== 1 ||
      kids[0].name !== group.name ||
      bands.some(
        (band) => band.zielArt !== "sonderrechnung" && band.target === group.name,
      );
    nodes.push({
      id,
      name: group.name,
      value: group.value,
      kind: "expense",
      side: "expense",
      hasChildren: realChildren,
    });
    const subsidy = subsidyByGroup[group.name] || null;
    const subsidyAmount = subsidy ? subsidy.amount : 0;
    const hasSubsidy = subsidyAmount > FLOW_EPSILON;
    // FR-016: Der Subventionsanteil wird vom Pool-Zustrom abgezogen und als
    // zweite Kante Bund → Gebiet daneben geführt (Parallel-Kante, keine
    // Doppelzählung: Pool + Subvention = bisheriger fromBund).
    const fromBund = round1(
      group.value - (bandByExpense[group.name] || 0) - subsidyAmount,
    );
    if (fromBund > FLOW_EPSILON) {
      edges.push({ source: BUND_ID, target: id, value: fromBund, kind: "pool" });
    }
    if (hasSubsidy) {
      edges.push({
        source: BUND_ID,
        target: id,
        value: subsidyAmount,
        kind: "subsidy",
        band: subsidy,
      });
    }
    const extra = { id };
    if (hasSubsidy) {
      extra.subsidy = true;
      extra.subsidyAmount = subsidyAmount;
    }
    labels.push(makeLabel("expense", group.name, group.value, "right", extra));
  }

  for (const [name, value] of Object.entries(sonderByTarget)) {
    const id = nodeId(SONDER_PREFIX, name);
    nodes.push({
      id,
      name,
      value,
      kind: "sonderrechnung",
      side: "expense",
      note: notes.get(name) || SONDERRECHNUNG_NOTE,
    });
    // FR-003: Sonderrechnungen werden rechts beschriftet.
    labels.push(makeLabel("sonderrechnung", name, value, "right", { id }));
  }

  for (const band of bands) {
    const sonder = band.zielArt === "sonderrechnung";
    // Keine Band-Bezeichnung bei vollgebundener Einnahme (merged) oder bei einer
    // Sonderrechnung, die nur dieses eine Band empfängt (rechts beschriftet).
    const skip =
      mergedBands.has(band) || (sonder && sonderBandCount[band.target] === 1);
    const label = skip ? null : bandLabel(band, band.target);
    edges.push({
      source: nodeId(INCOME_PREFIX, band.anchor),
      target: nodeId(sonder ? SONDER_PREFIX : EXPENSE_PREFIX, band.target),
      value: band.amount,
      kind: "band",
      band,
      label,
    });
    if (label) labels.push(label);
  }

  const hiddenRest = balanceBund(nodes, edges);

  return {
    mode: "overview",
    focus: null,
    totals: { ...budget.totals },
    nodes,
    edges,
    bands,
    bandGroups: groupBands(bands),
    outBySource,
    byExpense,
    labels,
    excerpt: null,
    flows: null,
    residual: null,
    hiddenRest,
  };
}

/**
 * Ausgaben-Fokus (FR-008): nur Fiskalsteuern mit Beitrag zum Aufgabengebiet,
 * übrige Einnahmen als eine einzige Einnahme, unsichtbarer Restausgleich (FR-007).
 * @param {Record<string, any>} budget
 * @param {string} name Aufgabengebiet
 * @returns {Record<string, any>}
 */
export function buildExpenseFocus(budget, name) {
  const group = childrenOf(budget.expenses).find((item) => item.name === name);
  const children = childrenOf(group);
  if (!group || !children.length) return buildOverview(budget);

  const computed = computeBands(budget);
  const fiscal = childrenOf(budget.income).find((item) => item.name === FISCAL_INCOME);
  const rules = Array.isArray(budget.earmarks) ? budget.earmarks : [];
  const childNames = new Set(children.map((child) => child.name));

  const relevant = childrenOf(fiscal).filter((tax) =>
    rules.some(
      (rule) =>
        rule.anchor === tax.name &&
        rule.zielArt !== "sonderrechnung" &&
        rule.expenseGroup === group.name &&
        childNames.has(rule.expenseChild),
    ),
  );
  const relevantNames = new Set(relevant.map((tax) => tax.name));
  const focusBands = computed.bands.filter(
    (band) =>
      band.zielArt !== "sonderrechnung" &&
      relevantNames.has(band.anchor) &&
      band.target === group.name,
  );

  const outBySource = {};
  const childBands = {};
  for (const band of focusBands) {
    outBySource[band.anchor] = add(outBySource[band.anchor], band.amount);
    childBands[band.child] = add(childBands[band.child], band.amount);
  }
  const byAnchor = bandsByAnchor(focusBands);
  const mergedBands = new Set();

  const nodes = [];
  const edges = [];
  const labels = [];
  let bundIn = 0;

  for (const tax of relevant) {
    const id = nodeId(INCOME_PREFIX, tax.name);
    nodes.push({ id, name: tax.name, value: tax.value, kind: "income", side: "income" });
    const toBund = round1(tax.value - (outBySource[tax.name] || 0));
    if (toBund > FLOW_EPSILON) {
      edges.push({ source: id, target: BUND_ID, value: toBund, kind: "pool" });
      bundIn = add(bundIn, toBund);
    }
    const info = incomeBandLabel({ id, name: tax.name, value: tax.value }, byAnchor, outBySource);
    labels.push(info.label);
    if (info.band) mergedBands.add(info.band);
  }

  const residual = round1(budget.totals.income - sumBy(relevant));
  if (residual > FLOW_EPSILON) {
    nodes.push({
      id: RESIDUAL_ID,
      name: RESIDUAL_INCOME,
      value: residual,
      kind: "residual",
      side: "income",
    });
    edges.push({ source: RESIDUAL_ID, target: BUND_ID, value: residual, kind: "pool" });
    bundIn = add(bundIn, residual);
    labels.push(makeLabel("residual", RESIDUAL_INCOME, residual, "left", { id: RESIDUAL_ID }));
  }

  nodes.push({
    id: BUND_ID,
    name: BUND,
    value: bundIn,
    kind: "bund",
    side: "center",
  });

  for (const child of children) {
    const id = nodeId(EXPENSE_PREFIX, child.name);
    nodes.push({ id, name: child.name, value: child.value, kind: "expense", side: "expense" });
    const fromBund = round1(child.value - (childBands[child.name] || 0));
    if (fromBund > FLOW_EPSILON) {
      edges.push({ source: BUND_ID, target: id, value: fromBund, kind: "pool" });
    }
    labels.push(makeLabel("expense", child.name, child.value, "right", { id }));
  }

  for (const band of focusBands) {
    const label = mergedBands.has(band) ? null : bandLabel(band, band.child);
    edges.push({
      source: nodeId(INCOME_PREFIX, band.anchor),
      target: nodeId(EXPENSE_PREFIX, band.child),
      value: band.amount,
      kind: "band",
      band,
      label,
    });
    if (label) labels.push(label);
  }

  const focusPool = round1(group.value - sumBy(children, (child) => childBands[child.name] || 0));
  const hiddenRest = round1(bundIn - focusPool);
  if (hiddenRest > FLOW_EPSILON) {
    nodes.push({
      id: HIDDEN_ID,
      name: "Übrige Ausgaben (ausgeblendet)",
      value: hiddenRest,
      kind: "hidden",
      side: "expense",
    });
    edges.push({ source: BUND_ID, target: HIDDEN_ID, value: hiddenRest, kind: "hidden" });
  }

  const byExpense = {};
  for (const child of children) {
    byExpense[child.name] = { value: child.value, band: childBands[child.name] || 0 };
  }

  return {
    mode: "expense",
    focus: {
      side: "expense",
      name: group.name,
      value: group.value,
      total: round1(budget.totals.expenses),
    },
    totals: { ...budget.totals },
    nodes,
    edges,
    bands: focusBands,
    bandGroups: groupBands(focusBands),
    outBySource,
    byExpense,
    labels,
    excerpt: {
      value: group.value,
      total: round1(budget.totals.expenses),
      percent: percent(group.value, budget.totals.expenses),
    },
    flows: null,
    residual,
    hiddenRest,
  };
}

/**
 * Einnahmen-Fokus (FR-007): Unterebene links, Fokus-Knoten Mitte,
 * rechnerischer Ausgaben-Ausschnitt rechts.
 * @param {Record<string, any>} budget
 * @param {string} name Einnahme
 * @returns {Record<string, any>}
 */
export function buildIncomeFocus(budget, name) {
  const node = incomeNodes(budget).find((item) => item.name === name);
  if (!node) return buildOverview(budget);

  const { bands, byExpense } = computeBands(budget);
  const children = childrenOf(
    childrenOf(budget.income)
      .flatMap((group) => [group, ...childrenOf(group)])
      .find((item) => item.name === name),
  );
  const sublevel = children.length ? children : [node];
  const value = round1(node.value);
  const ownBands = bands.filter((band) => band.anchor === name);
  const bandTotal = sumBy(ownBands, (band) => band.amount);
  const toBund = round1(value - bandTotal);

  const focusId = nodeId(FOCUS_PREFIX, name);
  const nodes = [];
  const edges = [];
  const labels = [];

  for (const item of sublevel) {
    const id = nodeId(INCOME_PREFIX, item.name);
    const origin = item.origin || null;
    const child = { id, name: item.name, value: item.value, kind: "income", side: "income" };
    const edge = { source: id, target: focusId, value: item.value, kind: "focus" };
    const label = makeLabel("income", item.name, item.value, "left", { id });
    // FR-015: Herkunft je Kind an Knoten, Kante und Bezeichnung durchreichen;
    // Schätzungs-Kinder tragen den Marker als Flag (Text/Farbe in #17).
    if (origin) {
      child.origin = origin;
      edge.origin = origin;
      label.origin = origin;
      label.estimate = origin.kind === "estimate";
    }
    nodes.push(child);
    edges.push(edge);
    labels.push(label);
  }

  nodes.push({ id: focusId, name: node.name, value, kind: "focus", side: "center" });
  labels.push(makeLabel("focus", node.name, value, "center", { id: focusId }));

  nodes.push({
    id: SUMMARY_ID,
    name: SUMMARY_EXPENSES,
    value,
    kind: "summary",
    side: "expense",
  });
  labels.push(makeLabel("summary", SUMMARY_EXPENSES, value, "right", { id: SUMMARY_ID }));

  if (bandTotal > FLOW_EPSILON) {
    edges.push({ source: focusId, target: SUMMARY_ID, value: bandTotal, kind: "band" });
  }
  if (toBund > FLOW_EPSILON) {
    edges.push({ source: focusId, target: SUMMARY_ID, value: toBund, kind: "pool" });
  }

  return {
    mode: "income",
    focus: { side: "income", name: node.name, value, total: round1(budget.totals.income) },
    totals: { ...budget.totals },
    origin: (budget.meta && budget.meta.origin) || null,
    nodes,
    edges,
    bands: ownBands,
    bandGroups: groupBands(ownBands),
    outBySource: { [name]: bandTotal },
    byExpense,
    labels,
    excerpt: {
      value,
      total: round1(budget.totals.income),
      percent: percent(value, budget.totals.income),
    },
    flows: { band: bandTotal, bund: toBund, total: value },
    residual: null,
    hiddenRest: null,
  };
}

/**
 * Einstieg: Übersicht oder ein Fokus.
 * @param {Record<string, any>} budget
 * @param {{side: "income"|"expense", name: string} | null} [focus]
 * @returns {Record<string, any> | null}
 */
export function buildModel(budget, focus) {
  if (!budget || !budget.income || !budget.expenses || !budget.totals) return null;
  if (!focus || !focus.side) return buildOverview(budget);
  return focus.side === "expense"
    ? buildExpenseFocus(budget, focus.name)
    : buildIncomeFocus(budget, focus.name);
}

/**
 * FR-019: Gesamtstaat-Ansicht aus dem dokumentierten Finanzstatistik-Auszug.
 * Einnahmen und Ausgaben sind bereits um die Transfers zwischen den Ebenen
 * bereinigt; die saldierten Transfers werden je Ebenenpaar einmal als Kante
 * gezeichnet (aus dem «Staat»-Total abgestimmt, FR-011). Ebenen-Pools liegen
 * nach Transferrichtung gestaffelt, damit der Graph zyklusfrei bleibt.
 * @param {Record<string, any> | null | undefined} state
 * @returns {Record<string, any> | null}
 */
export function buildStateOverview(state) {
  if (!state || !Array.isArray(state.levels) || !state.levels.length) return null;
  const levels = state.levels;
  const income = state.income || {};
  const expenses = state.expenses || {};
  const transfers = Array.isArray(state.transfers) ? state.transfers : [];
  const nodes = [];
  const edges = [];
  const labels = [];
  const poolId = (id) => nodeId("state-pool:", id);
  const incomeId = (name) => nodeId("state-income:", name);
  const expenseId = (name) => nodeId("state-expense:", name);
  const incomeNames = [];
  const expenseNames = [];
  for (const level of levels) {
    for (const name of Object.keys(income[level.id] || {})) {
      if (!incomeNames.includes(name)) incomeNames.push(name);
    }
    for (const name of Object.keys(expenses[level.id] || {})) {
      if (!expenseNames.includes(name)) expenseNames.push(name);
    }
  }

  for (const name of incomeNames) {
    let total = 0;
    for (const level of levels) {
      const value = round1((income[level.id] || {})[name] || 0);
      if (value > FLOW_EPSILON) {
        edges.push({
          source: incomeId(name),
          target: poolId(level.id),
          value,
          kind: "state-flow",
        });
        total = add(total, value);
      }
    }
    if (total > FLOW_EPSILON) {
      nodes.push({
        id: incomeId(name),
        name,
        value: total,
        kind: "state-income",
        side: "income",
        depth: 0,
      });
      labels.push(makeLabel("state-income", name, total, "left", { id: incomeId(name) }));
    }
  }

  for (const name of expenseNames) {
    let total = 0;
    for (const level of levels) {
      const value = round1((expenses[level.id] || {})[name] || 0);
      if (value > FLOW_EPSILON) {
        edges.push({
          source: poolId(level.id),
          target: expenseId(name),
          value,
          kind: "state-flow",
        });
        total = add(total, value);
      }
    }
    if (total > FLOW_EPSILON) {
      nodes.push({
        id: expenseId(name),
        name,
        value: total,
        kind: "state-expense",
        side: "expense",
        depth: 3,
      });
      labels.push(makeLabel("state-expense", name, total, "right", { id: expenseId(name) }));
    }
  }

  const depth = {};
  for (const level of levels) depth[level.id] = 1;
  for (const transfer of transfers) {
    if (!(transfer && transfer.value > FLOW_EPSILON)) continue;
    edges.push({
      source: poolId(transfer.source),
      target: poolId(transfer.target),
      value: round1(transfer.value),
      kind: "transfer",
    });
  }
  for (let pass = 0; pass < levels.length; pass += 1) {
    for (const transfer of transfers) {
      if (!(transfer && transfer.value > FLOW_EPSILON)) continue;
      if (depth[transfer.source] && depth[transfer.target]) {
        depth[transfer.target] = Math.max(
          depth[transfer.target],
          depth[transfer.source] + 1,
        );
      }
    }
  }
  // FR-019: Kantone und Gemeinden stehen auf derselben Ebene (Bund links davor).
  for (const level of levels) depth[level.id] = Math.min(2, depth[level.id] || 1);

  const inflow = {};
  const outflow = {};
  for (const edge of edges) {
    outflow[edge.source] = add(outflow[edge.source] || 0, edge.value);
    inflow[edge.target] = add(inflow[edge.target] || 0, edge.value);
  }
  for (const level of levels) {
    const id = poolId(level.id);
    const value = round1(Math.max(inflow[id] || 0, outflow[id] || 0));
    nodes.push({
      id,
      name: level.name,
      value,
      kind: "pool",
      side: "center",
      depth: depth[level.id] || 1,
    });
    labels.push(makeLabel("pool", level.name, value, "center", { id }));
  }

  return {
    mode: "state",
    focus: null,
    totals: {
      income: round1(state.totals && state.totals.income),
      expenses: round1(state.totals && state.totals.expenses),
      saldo: round1(
        ((state.totals && state.totals.income) || 0) -
          ((state.totals && state.totals.expenses) || 0),
      ),
    },
    nodes,
    edges,
    bands: [],
    bandGroups: {},
    outBySource: {},
    byExpense: {},
    labels,
    excerpt: null,
    flows: null,
    residual: null,
    hiddenRest: 0,
  };
}
