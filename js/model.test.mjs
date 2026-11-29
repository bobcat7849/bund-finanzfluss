/**
 * Tests der Modell-Schicht (#4 / [#1.3]) — FR-005, FR-007, FR-008.
 * Testdesign: QA-Kommentar auf Issue #4 (TC-4.1…TC-4.7). Eingabe ist ein im
 * Test gebautes Mini-Budget (kein Shipped-Data); `node --test`, keine
 * Dependencies (C-004).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { buildExpenseFocus, buildIncomeFocus, buildModel } from "./model.js";
import { round1 } from "./format.js";
import { STRINGS } from "./strings.js";

function rule(overrides) {
  return {
    anchor: "",
    base: "",
    baseValue: 0,
    amount: 0,
    binding: "Zweckbindung",
    rule: "",
    purpose: "",
    purposeLabel: "",
    expenseGroup: "",
    expenseChild: "",
    note: "",
    source: "EFV, Spezialfinanzierungen 2025 (SPEZ)",
    sourceUrl: "https://example.org/spez",
    legal: "Art. 130 Abs. 4 BV",
    legalUrl: "https://example.org/bv",
    ...overrides,
  };
}

/** Ausgeglichenes Mini-Budget aus dem QA-Testdesign (Pool 85, Bänder 5 + 10). */
function budgetFixture() {
  return {
    meta: { year: 2025, label: "Staatsrechnung 2025", unit: "Mio. CHF" },
    totals: { income: 100, expenses: 100, saldo: 0 },
    income: {
      name: "Einnahmen",
      total: 100,
      children: [
        {
          name: "Fiskaleinnahmen",
          value: 60,
          children: [
            { name: "Mehrwertsteuer", value: 30 },
            { name: "Tabaksteuer", value: 15 },
            { name: "Direkte Bundessteuer", value: 15 },
          ],
        },
        {
          name: "Übrige Einnahmen",
          value: 40,
          children: [{ name: "Beiträge", value: 40 }],
        },
      ],
    },
    expenses: {
      name: "Ausgaben",
      total: 100,
      children: [
        {
          name: "Soziale Wohlfahrt",
          value: 60,
          children: [
            { name: "Altersversicherung", value: 40 },
            { name: "Krankenversicherung", value: 20 },
          ],
        },
        {
          name: "Verkehr",
          value: 40,
          children: [
            { name: "Schienenverkehr und öffentlicher Verkehr", value: 25 },
            { name: "Strassenverkehr", value: 15 },
          ],
        },
      ],
    },
    earmarks: [
      rule({
        anchor: "Mehrwertsteuer",
        base: "Mehrwertsteuer",
        baseValue: 30,
        amount: 5,
        rule: "5 % des MWST-Satzes an die Krankenversicherung",
        purpose: "Krankenversicherung",
        purposeLabel: "Krankenversicherung / IPV (MWST 5 %)",
        expenseGroup: "Soziale Wohlfahrt",
        expenseChild: "Krankenversicherung",
      }),
      rule({
        anchor: "Tabaksteuer",
        base: "Tabaksteuer",
        baseValue: 15,
        amount: 10,
        rule: "100 % der Tabaksteuer an die AHV/IV",
        purpose: "AHV/IV",
        purposeLabel: "AHV/IV (Tabaksteuer)",
        expenseGroup: "Soziale Wohlfahrt",
        expenseChild: "Altersversicherung",
      }),
    ],
    earmarksTotal: 15,
  };
}

/** Ein-/Ausgangssummen je Knoten-ID aus den Kanten. */
function flowSums(model) {
  const inflow = new Map();
  const outflow = new Map();
  for (const edge of model.edges) {
    outflow.set(edge.source, round1((outflow.get(edge.source) || 0) + edge.value));
    inflow.set(edge.target, round1((inflow.get(edge.target) || 0) + edge.value));
  }
  return { inflow, outflow };
}

function edgeSum(model, filter) {
  return round1(model.edges.filter(filter).reduce((sum, edge) => sum + edge.value, 0));
}

test("TC-4.1 (FR-005) Band-Abzug ohne Doppelzählung", () => {
  const model = buildModel(budgetFixture());

  const toKv = model.bands.find(
    (band) => band.anchor === "Mehrwertsteuer" && band.child === "Krankenversicherung",
  );
  const toAv = model.bands.find(
    (band) => band.anchor === "Tabaksteuer" && band.child === "Altersversicherung",
  );
  assert.equal(toKv.amount, 5);
  assert.equal(toAv.amount, 10);

  const toBund = (name) =>
    model.edges.find((edge) => edge.source === "income:" + name && edge.target === "bund");
  assert.equal(toBund("Mehrwertsteuer").value, 25);
  assert.equal(toBund("Tabaksteuer").value, 5);
  assert.equal(toBund("Direkte Bundessteuer").value, 15);
  assert.equal(toBund("Übrige Einnahmen").value, 40);

  // Knoten-Bilanz: Bund ein = aus, Senken ein = Wert, Quellen aus = Wert.
  const { inflow, outflow } = flowSums(model);
  for (const node of model.nodes) {
    const incoming = inflow.get(node.id) || 0;
    const outgoing = outflow.get(node.id) || 0;
    if (node.kind === "bund") assert.equal(incoming, outgoing, "Bund");
    else if (node.kind === "expense") assert.equal(incoming, node.value, node.name);
    else assert.equal(outgoing, node.value, node.name);
  }
  assert.equal(outflow.get("bund"), 85);

  // Pool-Flüsse + Bänder = Knotenwert (keine Doppelzählung).
  for (const node of model.nodes.filter((item) => item.kind === "income")) {
    const pool = edgeSum(model, (edge) => edge.source === node.id && edge.kind === "pool");
    const banded = edgeSum(model, (edge) => edge.source === node.id && edge.kind === "band");
    assert.equal(round1(pool + banded), node.value, node.name);
  }
  for (const node of model.nodes.filter((item) => item.kind === "expense")) {
    const pool = edgeSum(model, (edge) => edge.target === node.id && edge.kind === "pool");
    const banded = edgeSum(model, (edge) => edge.target === node.id && edge.kind === "band");
    assert.equal(round1(pool + banded), node.value, node.name);
  }
});

test("TC-4.2 (FR-008) Ausgaben-Fokus filtert Einnahmen", () => {
  const social = buildModel(budgetFixture(), { side: "expense", name: "Soziale Wohlfahrt" });
  const taxes = social.nodes
    .filter((node) => node.kind === "income")
    .map((node) => node.name)
    .sort();
  assert.deepEqual(taxes, ["Mehrwertsteuer", "Tabaksteuer"]);

  const residual = social.nodes.find((node) => node.kind === "residual");
  assert.equal(residual.name, "Übrige Einnahmen");
  assert.equal(residual.value, 55);
  assert.equal(residual.value, 15 + 40); // DBST + Beiträge, je einmal gezählt.

  const traffic = buildModel(budgetFixture(), { side: "expense", name: "Verkehr" });
  assert.deepEqual(traffic.nodes.filter((node) => node.kind === "income"), []);
  assert.equal(traffic.nodes.find((node) => node.kind === "residual").value, 100);
});

test("TC-4.3 (FR-007) Ausschnitt-Balance über Restausgleich", () => {
  const cases = [
    ["Verkehr", 40, "40.0 %"],
    ["Soziale Wohlfahrt", 60, "60.0 %"],
  ];
  for (const [name, value, share] of cases) {
    const model = buildExpenseFocus(budgetFixture(), name);
    assert.equal(model.excerpt.value, value);
    assert.equal(model.excerpt.total, 100);
    assert.equal(model.excerpt.percent, share);

    // Sichtbare Ausgabenflüsse + unsichtbarer Restausgleich = Seitentotal.
    const visible = round1(
      model.nodes
        .filter((node) => node.kind === "expense")
        .reduce((sum, node) => sum + node.value, 0),
    );
    const hidden = model.nodes.find((node) => node.kind === "hidden");
    assert.equal(round1(visible + (hidden ? hidden.value : 0)), 100);

    assert.match(
      STRINGS.crumbFocus({
        side: "expense",
        name,
        value: model.excerpt.value,
        total: model.excerpt.total,
      }),
      new RegExp(String.raw`Ausschnitt ${value} von 100 · ${share.replace(".", String.raw`\.`)}`),
    );
  }
});

test("TC-4.4 (FR-007) Einnahmen-Fokus", () => {
  const model = buildIncomeFocus(budgetFixture(), "Mehrwertsteuer");
  const focus = model.nodes.find((node) => node.kind === "focus");
  const summary = model.nodes.find((node) => node.kind === "summary");

  assert.equal(focus.name, "Mehrwertsteuer");
  assert.equal(focus.value, 30);
  assert.equal(summary.value, 30);

  // Ausschnitt-Summe = Fokus-Ausfluss: Band 5 + Bund 25.
  assert.equal(model.flows.band, 5);
  assert.equal(model.flows.bund, 25);
  assert.equal(model.flows.band + model.flows.bund, summary.value);

  assert.equal(model.excerpt.value, 30);
  assert.equal(model.excerpt.total, 100);
  assert.equal(model.excerpt.percent, "30.0 %");
  assert.match(
    STRINGS.crumbFocus({
      side: "income",
      name: "Mehrwertsteuer",
      value: model.excerpt.value,
      total: model.excerpt.total,
    }),
    /Ausschnitt 30 von 100 · 30\.0 %/,
  );

  // Unterebene links: der fokussierte Knoten (Blatt) steht als Herkunft links.
  assert.deepEqual(
    model.nodes.filter((node) => node.kind === "income").map((node) => node.name),
    ["Mehrwertsteuer"],
  );
});

test("TC-4.5 (FR-005) Band-Labels pro Ziel / Tooltip-Daten", () => {
  const model = buildModel(budgetFixture());
  assert.equal(model.outBySource.Mehrwertsteuer, 5);
  assert.equal(model.outBySource.Tabaksteuer, 10);
  assert.deepEqual(model.byExpense.Altersversicherung, { value: 40, band: 10 });
  assert.deepEqual(model.byExpense.Krankenversicherung, { value: 20, band: 5 });

  assert.equal(model.bandGroups.length, 1);
  assert.equal(model.bandGroups[0].target, "Soziale Wohlfahrt");
  assert.equal(model.bandGroups[0].value, 15);
  assert.equal(model.bandGroups[0].items.length, 2);
  for (const item of model.bandGroups[0].items) {
    assert.equal(item.rules.length, 1);
    assert.match(item.rules[0].source, /^EFV/);
    assert.ok(item.rules[0].legal.length > 0);
  }
});

test("TC-4.6 (Vertrag) View-Modell-Typen", () => {
  const model = buildModel(budgetFixture());
  for (const node of model.nodes) {
    for (const field of ["id", "name", "value", "kind", "side"]) {
      assert.ok(field in node, "Knoten." + field);
    }
  }
  for (const edge of model.edges) {
    for (const field of ["source", "target", "value", "kind"]) {
      assert.ok(field in edge, "Kante." + field);
    }
  }
  const band = model.bands[0];
  for (const field of [
    "anchor",
    "target",
    "child",
    "amount",
    "purpose",
    "purposeLabel",
    "binding",
    "rules",
  ]) {
    assert.ok(field in band, "Band." + field);
  }
  for (const field of ["rule", "source", "sourceUrl", "legal", "legalUrl"]) {
    assert.ok(field in band.rules[0], "Regel." + field);
  }
  const label = model.labels[0];
  for (const field of ["kind", "name", "value", "amount", "side"]) {
    assert.ok(field in label, "Label." + field);
  }
  assert.equal(typeof label.amount, "string");

  // Fokus-Vertrag für [#1.4]/[#1.5].
  const focus = buildExpenseFocus(budgetFixture(), "Soziale Wohlfahrt");
  for (const field of ["side", "name", "value", "total"]) {
    assert.ok(field in focus.focus, "Fokus." + field);
  }
  for (const field of ["value", "total", "percent"]) {
    assert.ok(field in focus.excerpt, "Ausschnitt." + field);
  }
});

test("TC-4.7 (Reinheit) kein DOM/ECharts", () => {
  const source = readFileSync(new URL("./model.js", import.meta.url), "utf8");
  const lower = source.toLowerCase();
  for (const token of ["window", "document", "echarts"]) {
    assert.ok(!lower.includes(token), `js/model.js enthält «${token}»`);
  }
  const imports = Array.from(source.matchAll(/from\s+"([^"]+)"/g), (match) => match[1]);
  assert.ok(imports.length > 0);
  for (const specifier of imports) {
    assert.match(specifier, /^\.\/(format|model)\.js$/);
  }
});
