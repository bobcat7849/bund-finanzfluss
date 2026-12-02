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
    zielArt: "budget",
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

/** Mini-Budget plus ein Sonderrechnungs-Band (DBST 5 → BIF). */
function budgetWithSonder() {
  const budget = budgetFixture();
  budget.earmarks = [
    ...budget.earmarks,
    rule({
      anchor: "Direkte Bundessteuer",
      base: "Direkte Bundessteuer",
      baseValue: 15,
      amount: 5,
      rule: "2 % der DBST an den BIF",
      purpose: "BIF",
      purposeLabel: "Bahninfrastruktur (Testband)",
      zielArt: "sonderrechnung",
      expenseGroup: "BIF",
      expenseChild: "BIF",
    }),
  ];
  budget.earmarksTotal = 20;
  budget.sonderrechnungen = [
    {
      name: "BIF",
      note: "Sonderrechnung, ausserhalb der Bundesrechnung",
      total: 5,
    },
  ];
  return budget;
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
  // FR-005: Bund-Höhe ist die Summe der nicht zweckgebundenen Pool-Flüsse.
  assert.equal(model.nodes.find((node) => node.kind === "bund").value, 85);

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

test("TC-4.5 (FR-005) Band-Gruppen als Auswertungsstruktur und Tooltip-Daten", () => {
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

/** Mini-Budget mit zwei Bändern von derselben Quelle zum selben Ziel. */
function budgetWithParallelBands() {
  return {
    meta: { year: 2025, label: "Staatsrechnung 2025", unit: "Mio. CHF" },
    totals: { income: 100, expenses: 100, saldo: 0 },
    income: {
      name: "Einnahmen",
      total: 100,
      children: [
        {
          name: "Fiskaleinnahmen",
          value: 20,
          children: [{ name: "Verkehrsabgaben", value: 20 }],
        },
        { name: "Übrige Einnahmen", value: 80, children: [] },
      ],
    },
    expenses: {
      name: "Ausgaben",
      total: 100,
      children: [
        {
          name: "Verkehr",
          value: 40,
          children: [{ name: "Strassenverkehr", value: 40 }],
        },
        {
          name: "Soziale Wohlfahrt",
          value: 60,
          children: [{ name: "Altersversicherung", value: 60 }],
        },
      ],
    },
    earmarks: [
      rule({
        anchor: "Verkehrsabgaben",
        base: "Verkehrsabgaben",
        baseValue: 20,
        amount: 7,
        rule: "Automobilsteuer an die Nationalstrassen",
        purpose: "Automobilsteuer",
        purposeLabel: "Nationalstrassen (Automobilsteuer)",
        expenseGroup: "Verkehr",
        expenseChild: "Strassenverkehr",
      }),
      rule({
        anchor: "Verkehrsabgaben",
        base: "Verkehrsabgaben",
        baseValue: 20,
        amount: 8,
        rule: "Nationalstrassenabgabe an die Nationalstrassen",
        purpose: "Nationalstrassenabgabe",
        purposeLabel: "Nationalstrassen (Nationalstrassenabgabe)",
        binding: "Kantonsanteil",
        expenseGroup: "Verkehr",
        expenseChild: "Strassenverkehr",
      }),
    ],
    earmarksTotal: 15,
  };
}

test("FR-003/FR-012c je Band-Fluss ein Label, auch bei gleicher Quelle und gleichem Ziel", () => {
  const model = buildModel(budgetWithParallelBands());
  const bandLabels = model.labels.filter((label) => label.kind === "band");
  const bandEdges = model.edges.filter((edge) => edge.kind === "band");

  assert.equal(bandLabels.length, 2, "eine Pille je Band statt je Ziel");
  assert.equal(bandEdges.length, 2);
  assert.equal(bandLabels[0].name, "Nationalstrassen (Automobilsteuer)");
  assert.equal(bandLabels[1].name, "Nationalstrassen (Nationalstrassenabgabe)");
  assert.equal(bandLabels[0].value, 7);
  assert.equal(bandLabels[1].value, 8);

  // Jede Kante trägt ihr eigenes Label; die Quelle-Ziel-Paare sind identisch.
  for (const edge of bandEdges) {
    assert.equal(edge.source, "income:Verkehrsabgaben");
    assert.equal(edge.target, "expense:Verkehr");
    assert.equal(edge.label, bandLabels[bandEdges.indexOf(edge)]);
  }

  // FR-005: Bund-Höhe = Poolsumme (20 − 15 Verkehrsabgaben + 80 übrige).
  assert.equal(model.nodes.find((node) => node.kind === "bund").value, 85);
});

test("P1 (FR-005) Sonderrechnungs-Band: eigener rechter Zielknoten, kein Doppelzählen", () => {
  const model = buildModel(budgetWithSonder());
  const sink = model.nodes.find((node) => node.kind === "sonderrechnung");

  assert.ok(sink, "Sonderrechnungs-Zielknoten fehlt");
  assert.equal(sink.id, "sonder:BIF");
  assert.equal(sink.name, "BIF");
  assert.equal(sink.value, 5);
  assert.equal(sink.side, "expense");
  assert.equal(sink.note, "Sonderrechnung, ausserhalb der Bundesrechnung");

  const band = model.edges.find((edge) => edge.target === "sonder:BIF");
  assert.equal(band.source, "income:Direkte Bundessteuer");
  assert.equal(band.kind, "band");
  assert.equal(band.value, 5);

  // Band-Label links, aber kein Label für den rechten Sonderrechnungs-Knoten.
  const label = model.labels.find((item) => item.kind === "band" && item.target === "BIF");
  assert.equal(label.name, "Bahninfrastruktur (Testband)");
  assert.ok(!model.labels.some((item) => item.kind === "expense" && item.name === "BIF"));

  // Das Band zählt nicht zum Ausgabenbaum und nicht in byExpense.
  assert.ok(!("BIF" in model.byExpense));
  assert.equal(model.byExpense.Altersversicherung.band, 10);
  assert.equal(model.byExpense.Krankenversicherung.band, 5);

  // Nur der Band-Zufluss speist die Senke; Bund bleibt über den Restausgleich bilanziert.
  const { inflow, outflow } = flowSums(model);
  assert.equal(inflow.get("sonder:BIF"), 5);
  assert.equal(outflow.get("sonder:BIF") || 0, 0);
  assert.equal(inflow.get("bund"), outflow.get("bund"));
  // FR-005: Poolsumme ohne die Sonderrechnungs-Bänder (100 − 20 = 80).
  assert.equal(model.nodes.find((node) => node.kind === "bund").value, 80);
  for (const edge of model.edges) assert.ok(edge.value >= 0, edge.kind);

  const rest = model.edges.find((edge) => edge.kind === "hidden");
  assert.equal(rest.source, "hidden:rest");
  assert.equal(rest.target, "bund");
  assert.equal(rest.value, 5);
});

test("P2 (FR-007) Fokus-Bilanz-Sweep: Bund ein = aus", () => {
  const budget = budgetWithSonder();
  const focuses = [
    { side: "expense", name: "Soziale Wohlfahrt" },
    { side: "expense", name: "Verkehr" },
    { side: "income", name: "Mehrwertsteuer" },
    { side: "income", name: "Tabaksteuer" },
    { side: "income", name: "Direkte Bundessteuer" },
    { side: "income", name: "Übrige Einnahmen" },
  ];

  for (const focus of [null, ...focuses]) {
    const model = buildModel(budget, focus);
    const label = focus ? `${focus.side}/${focus.name}` : "Übersicht";
    assert.ok(model, label);
    const { inflow, outflow } = flowSums(model);
    const center = model.mode === "income" ? "focus:" + focus.name : "bund";
    const incoming = inflow.get(center) || 0;
    const outgoing = outflow.get(center) || 0;
    assert.equal(round1(incoming), round1(outgoing), label);
    // FR-011-Toleranz: max(1 Mio., 0,1 %).
    const limit = Math.max(1, incoming * 0.001);
    assert.ok(Math.abs(incoming - outgoing) <= limit, label);
    for (const edge of model.edges) assert.ok(edge.value >= 0, `${label}: ${edge.kind}`);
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
    "zielArt",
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
