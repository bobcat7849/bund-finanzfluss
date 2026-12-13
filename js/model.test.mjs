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

/** Mini-Budget mit Herkunfts-Kindern unter MWST und DBSt (FR-015/FR-018). */
function budgetWithOrigins() {
  const budget = budgetFixture();
  const fiscal = budget.income.children[0];
  const mwst = fiscal.children.find((child) => child.name === "Mehrwertsteuer");
  const dbst = fiscal.children.find((child) => child.name === "Direkte Bundessteuer");
  const mwstOrigin = {
    kind: "official",
    dataYear: 2024,
    source: "ESTV, MWST-Statistik 2024",
    sourceUrl: "https://example.org/estv.xlsx",
  };
  const dbstOrigin = {
    kind: "estimate",
    dataYear: 2024,
    source: "BFS, VGR-Produktionskonto 2024",
    sourceUrl: "https://example.org/bfs.xlsx",
  };
  mwst.children = [
    { name: "HANDEL", value: 18, origin: mwstOrigin },
    { name: "BAUGEWERBE", value: 12, origin: mwstOrigin },
  ];
  dbst.children = [
    {
      name: "Direkte Bundessteuer natürliche Personen",
      value: 5,
      origin: {
        kind: "official",
        dataYear: 2025,
        source: "EFV, Bundesfinanzen – Gesamthaushalt",
        sourceUrl: "https://example.org/efv.csv",
      },
    },
    { name: "VERARBEITENDES GEWERBE", value: 8, origin: dbstOrigin },
    { name: "Übrige Branchen", value: 2, origin: dbstOrigin },
  ];
  budget.meta.origin = {
    mwst: {
      dataYear: 2024,
      source: mwstOrigin.source,
      sourceUrl: mwstOrigin.sourceUrl,
    },
    dbst: {
      dataYear: 2024,
      source: dbstOrigin.source,
      sourceUrl: dbstOrigin.sourceUrl,
      method: "Schätzung",
    },
  };
  return budget;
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
      note: "Sonderrechnung, nicht im Ausgaben-Total enthalten",
      total: 5,
    },
  ];
  return budget;
}

/** Mini-Budget mit vollgebundener Einnahme, Poolrest und fünf Sonderrechnungen. */
function budgetWithLabelExceptions() {
  return {
    meta: { year: 2025, label: "Staatsrechnung 2025", unit: "Mio. CHF" },
    totals: { income: 100, expenses: 100, saldo: 0 },
    income: {
      name: "Einnahmen",
      total: 100,
      children: [
        {
          name: "Fiskaleinnahmen",
          value: 100,
          children: [
            { name: "Spielbankenabgabe", value: 20 },
            { name: "Verrechnungssteuer", value: 30 },
            { name: "Übrige Verbrauchssteuern", value: 10 },
            { name: "Lenkungsabgaben", value: 10 },
            { name: "Ausgleichseinnahme", value: 30 },
          ],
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
          children: [{ name: "Altersversicherung", value: 60 }],
        },
        {
          name: "Finanzen und Steuern",
          value: 20,
          children: [{ name: "Anteile an Bundeseinnahmen", value: 20 }],
        },
        {
          name: "Verkehr",
          value: 20,
          children: [{ name: "Strassenverkehr", value: 20 }],
        },
      ],
    },
    earmarks: [
      rule({
        anchor: "Spielbankenabgabe",
        base: "Spielbankenabgabe",
        baseValue: 20,
        amount: 20,
        rule: "100 % der Spielbankenabgabe an die AHV",
        purpose: "AHV",
        purposeLabel: "AHV (Spielbankenabgabe)",
        expenseGroup: "Soziale Wohlfahrt",
        expenseChild: "Altersversicherung",
      }),
      rule({
        anchor: "Verrechnungssteuer",
        base: "Verrechnungssteuer",
        baseValue: 30,
        amount: 5,
        rule: "Kantonsanteil der Verrechnungssteuer",
        purpose: "Kantone",
        purposeLabel: "Kantone (Verrechnungssteuer)",
        expenseGroup: "Finanzen und Steuern",
        expenseChild: "Anteile an Bundeseinnahmen",
      }),
      rule({
        anchor: "Übrige Verbrauchssteuern",
        base: "Übrige Verbrauchssteuern",
        baseValue: 10,
        amount: 1,
        rule: "Mineralölsteuer-Zuschlag an den NAF",
        purpose: "Nationalstrassen Mineralöl",
        purposeLabel: "Nationalstrassen (Mineralölsteuer-Zuschlag)",
        zielArt: "sonderrechnung",
        expenseGroup: "NAF",
        expenseChild: "NAF",
      }),
      rule({
        anchor: "Übrige Verbrauchssteuern",
        base: "Übrige Verbrauchssteuern",
        baseValue: 10,
        amount: 1,
        rule: "Automobilsteuer an den NAF",
        purpose: "Nationalstrassen Automobil",
        purposeLabel: "Nationalstrassen (Automobilsteuer)",
        zielArt: "sonderrechnung",
        expenseGroup: "NAF",
        expenseChild: "NAF",
      }),
      rule({
        anchor: "Übrige Verbrauchssteuern",
        base: "Übrige Verbrauchssteuern",
        baseValue: 10,
        amount: 3,
        rule: "Netzzuschlag an den Netzzuschlagsfonds",
        purpose: "Netzzuschlag",
        purposeLabel: "Netzzuschlagsfonds (Netzzuschlag)",
        zielArt: "sonderrechnung",
        expenseGroup: "Netzzuschlagsfonds",
        expenseChild: "Netzzuschlagsfonds",
      }),
      rule({
        anchor: "Lenkungsabgaben",
        base: "Lenkungsabgaben",
        baseValue: 10,
        amount: 2,
        rule: "Gebäudeprogramm aus den Lenkungsabgaben",
        purpose: "Gebäudeprogramm",
        purposeLabel: "Rückverteilung, Gebäudeprogramm, Technologiefonds",
        zielArt: "sonderrechnung",
        expenseGroup: "Rückverteilung / Gebäudeprogramm",
        expenseChild: "Rückverteilung / Gebäudeprogramm",
      }),
      rule({
        anchor: "Lenkungsabgaben",
        base: "Lenkungsabgaben",
        baseValue: 10,
        amount: 1,
        rule: "Rückverteilung VOC/HEL",
        purpose: "Rückverteilung",
        purposeLabel: "Rückverteilung (Lenkungsabgabe VOC/HEL)",
        zielArt: "sonderrechnung",
        expenseGroup: "Rückverteilung",
        expenseChild: "Rückverteilung",
      }),
      rule({
        anchor: "Lenkungsabgaben",
        base: "Lenkungsabgaben",
        baseValue: 10,
        amount: 1,
        rule: "CO₂-Sanktion an den NAF",
        purpose: "Nationalstrassen CO₂",
        purposeLabel: "Nationalstrassen (CO₂-Sanktion)",
        zielArt: "sonderrechnung",
        expenseGroup: "NAF",
        expenseChild: "NAF",
      }),
      rule({
        anchor: "Lenkungsabgaben",
        base: "Lenkungsabgaben",
        baseValue: 10,
        amount: 2,
        rule: "Bahninfrastruktur aus den Lenkungsabgaben",
        purpose: "Bahninfrastruktur Lenkungsabgaben",
        purposeLabel: "Bahninfrastruktur (Lenkungsabgaben)",
        zielArt: "sonderrechnung",
        expenseGroup: "BIF",
        expenseChild: "BIF",
      }),
      rule({
        anchor: "Übrige Verbrauchssteuern",
        base: "Übrige Verbrauchssteuern",
        baseValue: 10,
        amount: 1,
        rule: "Testband an den BIF",
        purpose: "Bahninfrastruktur Testband",
        purposeLabel: "Bahninfrastruktur (Testband)",
        zielArt: "sonderrechnung",
        expenseGroup: "BIF",
        expenseChild: "BIF",
      }),
    ],
    earmarksTotal: 37,
    sonderrechnungen: [
      { name: "NAF", note: "Sonderrechnung, nicht im Ausgaben-Total enthalten", total: 3 },
      { name: "BIF", note: "Sonderrechnung, nicht im Ausgaben-Total enthalten", total: 3 },
      {
        name: "Netzzuschlagsfonds",
        note: "Sonderrechnung, nicht im Ausgaben-Total enthalten",
        total: 3,
      },
      {
        name: "Rückverteilung / Gebäudeprogramm",
        note: "Sonderrechnung, nicht im Ausgaben-Total enthalten",
        total: 2,
      },
      {
        name: "Rückverteilung",
        note: "Sonderrechnung, nicht im Ausgaben-Total enthalten",
        total: 1,
      },
    ],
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

  // Knoten-Bilanz: Bund ein = aus, Ziele ein = Wert, Einnahmen aus = Wert.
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

test("TC-J1 (FR-015) Herkunfts-Kinder im Einnahmen-Fokus", () => {
  const model = buildIncomeFocus(budgetWithOrigins(), "Mehrwertsteuer");
  const incomes = model.nodes.filter((node) => node.kind === "income");
  assert.deepEqual(
    incomes.map((node) => [node.name, node.value, node.side]),
    [
      ["HANDEL", 18, "income"],
      ["BAUGEWERBE", 12, "income"],
    ],
  );
  const focus = model.nodes.find((node) => node.kind === "focus");
  const summary = model.nodes.find((node) => node.kind === "summary");
  assert.deepEqual(
    [focus.name, focus.value, focus.side],
    ["Mehrwertsteuer", 30, "center"],
  );
  assert.deepEqual(
    [summary.name, summary.value, summary.side],
    ["Ausgaben (Ausschnitt)", 30, "expense"],
  );

  // Jedes Kind fliesst exakt einmal in den Fokus-Knoten.
  for (const income of incomes) {
    const edge = model.edges.find((item) => item.source === income.id && item.target === focus.id);
    assert.ok(edge, `${income.name}: Fokus-Kante fehlt`);
    assert.equal(edge.value, income.value);
  }
  // Brotkrume und Ausschnitt-Angabe (FR-007) unverändert.
  assert.deepEqual(model.excerpt, { value: 30, total: 100, percent: "30.0 %" });
  assert.match(
    STRINGS.crumbFocus({
      side: "income",
      name: "Mehrwertsteuer",
      value: model.excerpt.value,
      total: model.excerpt.total,
    }),
    /Ausschnitt 30 von 100 · 30\.0 %/,
  );
});

test("TC-J2 (FR-015) origin-Felder an Knoten, Kanten und Labels", () => {
  const budget = budgetWithOrigins();
  const model = buildIncomeFocus(budget, "Direkte Bundessteuer");
  const incomeNodes = model.nodes.filter((node) => node.kind === "income");
  const byName = new Map(incomeNodes.map((node) => [node.name, node]));
  const focus = model.nodes.find((node) => node.kind === "focus");
  const labels = new Map(
    model.labels.filter((label) => label.kind === "income").map((label) => [label.name, label]),
  );

  const official = byName.get("Direkte Bundessteuer natürliche Personen");
  assert.deepEqual(official.origin, {
    kind: "official",
    dataYear: 2025,
    source: "EFV, Bundesfinanzen – Gesamthaushalt",
    sourceUrl: "https://example.org/efv.csv",
  });
  const estimate = byName.get("VERARBEITENDES GEWERBE");
  assert.deepEqual(estimate.origin, {
    kind: "estimate",
    dataYear: 2024,
    source: "BFS, VGR-Produktionskonto 2024",
    sourceUrl: "https://example.org/bfs.xlsx",
  });

  for (const node of incomeNodes) {
    const edge = model.edges.find((item) => item.source === node.id && item.target === focus.id);
    assert.deepEqual(edge.origin, node.origin, `${node.name}: Kanten-origin`);
    assert.deepEqual(labels.get(node.name).origin, node.origin, `${node.name}: Label-origin`);
  }
  // Schätzungs-Marker: Flag vorhanden bei estimate, falsch bei official.
  assert.equal(labels.get("VERARBEITENDES GEWERBE").estimate, true);
  assert.equal(labels.get("Übrige Branchen").estimate, true);
  assert.equal(labels.get("Direkte Bundessteuer natürliche Personen").estimate, false);
});

test("TC-J3 (FR-006) Übersicht ohne Herkunfts-Ebene", () => {
  const plain = buildModel(budgetFixture());
  const withOrigins = buildModel(budgetWithOrigins());
  assert.deepEqual(withOrigins.nodes, plain.nodes);
  assert.deepEqual(withOrigins.edges, plain.edges);
  assert.deepEqual(withOrigins.labels, plain.labels);
  assert.ok(!withOrigins.nodes.some((node) => "origin" in node));
});

test("TC-J4 (FR-008) Ausgaben-Fokus unverändert", () => {
  for (const name of ["Soziale Wohlfahrt", "Verkehr"]) {
    assert.deepEqual(
      buildExpenseFocus(budgetWithOrigins(), name),
      buildExpenseFocus(budgetFixture(), name),
      name,
    );
  }
});

test("TC-J6 (FR-007) Ausschnitt-Balance mit Herkunfts-Kindern", () => {
  const incomeSum = (model) =>
    round1(
      model.nodes
        .filter((node) => node.kind === "income")
        .reduce((sum, node) => sum + node.value, 0),
    );

  const mwst = buildIncomeFocus(budgetWithOrigins(), "Mehrwertsteuer");
  assert.equal(mwst.flows.band, 5);
  assert.equal(mwst.flows.bund, 25);
  assert.equal(mwst.flows.band + mwst.flows.bund, 30);
  assert.equal(incomeSum(mwst), 30);
  const mwstSums = flowSums(mwst);
  const mwstFocus = mwst.nodes.find((node) => node.kind === "focus");
  assert.equal(mwstSums.inflow.get(mwstFocus.id), 30);
  assert.equal(mwstSums.outflow.get(mwstFocus.id), 30);

  // DBSt hat kein Budget-Band: keine Band-Kante, Pool = ganzer Wert.
  const dbst = buildIncomeFocus(budgetWithOrigins(), "Direkte Bundessteuer");
  assert.equal(dbst.flows.band, 0);
  assert.equal(dbst.flows.bund, 15);
  assert.ok(!dbst.edges.some((edge) => edge.kind === "band"));
  assert.equal(incomeSum(dbst), 15);
});

test("TC-J7 (FR-015) Fallback auf die Übersicht", () => {
  assert.deepEqual(
    buildIncomeFocus(budgetWithOrigins(), "NichtDa"),
    buildModel(budgetWithOrigins()),
  );
});

test("TC-J8 (FR-015) Einnahme ohne Herkunfts-Kinder", () => {
  const model = buildIncomeFocus(budgetWithOrigins(), "Tabaksteuer");
  const incomes = model.nodes.filter((node) => node.kind === "income");
  assert.deepEqual(incomes.map((node) => [node.name, node.value]), [["Tabaksteuer", 15]]);
  assert.ok(!("origin" in incomes[0]));
  const label = model.labels.find((item) => item.kind === "income");
  assert.equal(label.name, "Tabaksteuer");
  assert.ok(!("estimate" in label));
});

test("TC-J9 (FR-015) meta.origin im View-Modell", () => {
  const budget = budgetWithOrigins();
  const model = buildIncomeFocus(budget, "Mehrwertsteuer");
  assert.deepEqual(model.origin, budget.meta.origin);
  assert.equal(buildIncomeFocus(budgetFixture(), "Mehrwertsteuer").origin, null);
});


test("FR-003 Ausnahme: vollgebundene Einnahme wird eine Bezeichnung, ihr Band entfällt", () => {
  const model = buildModel(budgetWithLabelExceptions());
  const merged = model.labels.filter((label) => label.kind === "income" && label.merged);

  assert.equal(merged.length, 1, "genau die vollgebundene Einnahme ist zusammengefasst");
  assert.equal(merged[0].name, "Spielbankenabgabe (AHV)");
  assert.equal(merged[0].value, 20);
  assert.equal(`${merged[0].name} ${merged[0].amount}`, "Spielbankenabgabe (AHV) 20.0 Mio.");
  assert.ok(
    !model.labels.some(
      (label) => label.kind === "band" && label.name === "AHV (Spielbankenabgabe)",
    ),
    "das Band erhält keine eigene Bezeichnung",
  );
  const spielband = model.edges.find(
    (edge) => edge.kind === "band" && edge.band.anchor === "Spielbankenabgabe",
  );
  assert.equal(spielband.label, null);

  // Nur ein Band, aber Poolrest: Einnahmen- und Band-Bezeichnung bleiben getrennt.
  const verrechnung = model.labels.find(
    (label) => label.kind === "income" && label.name === "Verrechnungssteuer",
  );
  assert.ok(verrechnung);
  assert.ok(!verrechnung.merged);
  assert.ok(
    model.labels.some(
      (label) => label.kind === "band" && label.name === "Kantone (Verrechnungssteuer)",
    ),
  );
  const kantonBand = model.edges.find(
    (edge) => edge.kind === "band" && edge.band.anchor === "Verrechnungssteuer",
  );
  assert.ok(kantonBand.label);
});

test("FR-003 Ausnahme: Ein-Band-Sonderrechnungen ohne Band-Bezeichnung, Sonderrechnungen rechts", () => {
  const model = buildModel(budgetWithLabelExceptions());
  const singleSink = ["Netzzuschlagsfonds", "Rückverteilung / Gebäudeprogramm", "Rückverteilung"];
  const multiSink = ["NAF", "BIF"];

  for (const name of singleSink) {
    assert.ok(
      !model.labels.some((label) => label.kind === "band" && label.target === name),
      `${name}: keine Band-Bezeichnung`,
    );
    const edge = model.edges.find((item) => item.kind === "band" && item.target === "sonder:" + name);
    assert.equal(edge.label, null);
  }
  for (const name of multiSink) {
    assert.ok(
      model.labels.some((label) => label.kind === "band" && label.target === name),
      `${name}: Band-Bezeichnung bleibt`,
    );
  }

  const sinks = model.labels.filter((label) => label.kind === "sonderrechnung");
  assert.equal(sinks.length, 5);
  assert.deepEqual(
    sinks.map((label) => label.name).sort(),
    [
      "BIF",
      "NAF",
      "Netzzuschlagsfonds",
      "Rückverteilung",
      "Rückverteilung / Gebäudeprogramm",
    ].sort(),
  );
  for (const label of sinks) {
    assert.equal(label.side, "right");
    const node = model.nodes.find((item) => item.id === label.id);
    assert.equal(label.value, node.value);
    assert.ok(node.note.length > 0, `${label.name}: Sonderrechnungs-Hinweis`);
  }
});

test("FR-003 Skip verengt auf Sonderrechnungen: budget-Ziel mit einem Band behält Bezeichnung", () => {
  const model = buildModel(budgetWithLabelExceptions());
  const band = model.labels.find(
    (label) => label.kind === "band" && label.target === "Finanzen und Steuern",
  );
  assert.ok(band, "budget-Ziel mit genau einem Band behält seine Band-Bezeichnung");
  assert.equal(band.name, "Kantone (Verrechnungssteuer)");
});

test("FR-003 Ausnahme gilt auch im Ausgaben-Fokus", () => {
  const model = buildModel(budgetWithLabelExceptions(), {
    side: "expense",
    name: "Soziale Wohlfahrt",
  });
  const merged = model.labels.filter((label) => label.kind === "income" && label.merged);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].name, "Spielbankenabgabe (AHV)");
  assert.ok(!model.labels.some((label) => label.kind === "band"));
  const band = model.edges.find(
    (edge) => edge.kind === "band" && edge.band.anchor === "Spielbankenabgabe",
  );
  assert.equal(band.label, null);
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

  assert.equal(bandLabels.length, 2, "eine Bezeichnung je Band statt je Ziel");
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

test("P1 (FR-005) Sonderrechnungs-Band: eigene rechte Sonderrechnung, kein Doppelzählen", () => {
  const model = buildModel(budgetWithSonder());
  const sink = model.nodes.find((node) => node.kind === "sonderrechnung");

  assert.ok(sink, "Sonderrechnung fehlt");
  assert.equal(sink.id, "sonder:BIF");
  assert.equal(sink.name, "BIF");
  assert.equal(sink.value, 5);
  assert.equal(sink.side, "expense");
  assert.equal(sink.note, "Sonderrechnung, nicht im Ausgaben-Total enthalten");

  const band = model.edges.find((edge) => edge.target === "sonder:BIF");
  assert.equal(band.source, "income:Direkte Bundessteuer");
  assert.equal(band.kind, "band");
  assert.equal(band.value, 5);

  // BIF empfängt hier genau ein Band: keine Band-Bezeichnung links, dafür die
  // Sonderrechnung rechts. Keine Ausgaben-Bezeichnung für BIF.
  assert.ok(!model.labels.some((item) => item.kind === "band" && item.target === "BIF"));
  const sinkLabel = model.labels.find(
    (item) => item.kind === "sonderrechnung" && item.id === "sonder:BIF",
  );
  assert.equal(sinkLabel.name, "BIF");
  assert.equal(sinkLabel.value, 5);
  assert.equal(sinkLabel.side, "right");
  assert.ok(!model.labels.some((item) => item.kind === "expense" && item.name === "BIF"));

  // Das Band zählt nicht zum Ausgabenbaum und nicht in byExpense.
  assert.ok(!("BIF" in model.byExpense));
  assert.equal(model.byExpense.Altersversicherung.band, 10);
  assert.equal(model.byExpense.Krankenversicherung.band, 5);

  // Nur der Band-Zufluss speist die Sonderrechnung; Bund bleibt über den Restausgleich bilanziert.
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
