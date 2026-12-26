/**
 * Tests der Chart-Schicht (#5 / [#1.4]) — FR-001, FR-006, NFR-001, NFR-007,
 * C-004, C-005. Testdesign: QA-Kommentar auf Issue #5 (TC-5.1…TC-5.7).
 * Eingabe ist ein im Test gebautes Mini-Budget (kein Shipped-Data); `node --test`,
 * keine Dependencies (C-004). Die Bootstrap-Fälle laufen mit einem ECharts-Stub.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import {
  ECHARTS_VERSION,
  PALETTE,
  buildOptions,
  chartAvailable,
  clickAction,
  createChart,
  hoverTarget,
  nodeGapFor,
} from "./chart.js";
import { buildModel } from "./model.js";
import { round1 } from "./format.js";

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

/**
 * Mini-Budget aus dem QA-Testdesign: Einnahmen 100, Bund-Pool 85, Ausgaben 100,
 * zwei Bänder (5 + 10). `income` überschreibt das Einnahmen-Total für den
 * Saldo-Fall.
 */
function budgetFixture(income = 100, sonder = false) {
  const rest = round1(income - 60);
  const earmarks = [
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
  ];
  if (sonder) {
    earmarks.push(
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
    );
  }
  return {
    meta: { year: 2025, label: "Staatsrechnung 2025", unit: "Mio. CHF" },
    totals: { income, expenses: 100, saldo: round1(income - 100) },
    income: {
      name: "Einnahmen",
      total: income,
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
          value: rest,
          children: [{ name: "Beiträge", value: rest }],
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
    earmarks,
    earmarksTotal: sonder ? 20 : 15,
    sonderrechnungen: sonder
      ? [
          {
            name: "BIF",
            note: "Sonderrechnung, nicht im Ausgaben-Total enthalten",
            total: 5,
          },
        ]
      : [],
  };
}

/** Ein-/Ausgangssummen je Knoten-ID aus den Option-Kanten. */
function flowSums(links) {
  const inflow = new Map();
  const outflow = new Map();
  for (const link of links) {
    outflow.set(link.source, round1((outflow.get(link.source) || 0) + link.value));
    inflow.set(link.target, round1((inflow.get(link.target) || 0) + link.value));
  }
  return { inflow, outflow };
}

function series(option) {
  return option.series[0];
}

function nodeOf(option, id) {
  return series(option).data.find((node) => node.name === id);
}

test("TC-5.1 (FR-001) Gesamtansicht: drei Spalten, Bänder, ausgeglichene Mitte", () => {
  const model = buildModel(budgetFixture());
  const option = buildOptions(model);

  assert.ok(option);
  assert.equal(series(option).type, "sankey");
  assert.equal(option.tooltip.show, false);

  // Drei Spalten über die Tiefe: Einnahmen links, Bund Mitte, Ausgaben rechts.
  const depth = new Map(series(option).data.map((node) => [node.name, node.depth]));
  assert.equal(depth.get("income:Mehrwertsteuer"), 0);
  assert.equal(depth.get("income:Übrige Einnahmen"), 0);
  assert.equal(depth.get("bund"), 1);
  assert.equal(depth.get("expense:Soziale Wohlfahrt"), 2);
  assert.equal(depth.get("expense:Verkehr"), 2);

  // Bänder: zwei bernsteinfarbene Direktkanten am Bund vorbei (FR-005).
  const bandLinks = series(option).links.filter((link) => link.kind === "band");
  assert.equal(bandLinks.length, 2);
  for (const link of bandLinks) {
    assert.equal(link.lineStyle.color, PALETTE.band);
    assert.notEqual(link.source, "bund");
    assert.notEqual(link.target, "bund");
  }
  for (const link of series(option).links.filter((item) => item.kind === "pool")) {
    assert.notEqual(link.lineStyle.color, PALETTE.band);
  }

  // Summen: die Mitte gleicht aus, Einnahmen und Ziele tragen ihren Wert.
  const { inflow, outflow } = flowSums(series(option).links);
  for (const node of series(option).data) {
    if (node.kind === "bund") {
      assert.equal(inflow.get(node.name), outflow.get(node.name), "Bund");
      assert.equal(inflow.get(node.name), 85);
      assert.equal(node.value, 85, "FR-005: Bund-Höhe = Poolsumme");
    } else if (node.kind === "expense") {
      assert.equal(inflow.get(node.name), node.value, node.name);
    } else {
      assert.equal(outflow.get(node.name), node.value, node.name);
    }
  }
  // Kantensumme: Einnahmen→Bund 85 + Bund→Ausgaben 85 + Bänder 15.
  assert.equal(round1(series(option).links.reduce((sum, link) => sum + link.value, 0)), 185);

  // Ausgeglichene Fixture braucht keinen Restausgleich.
  assert.equal(series(option).data.filter((node) => node.kind === "hidden").length, 0);
});

test("TC-5.1 (FR-007) Saldo: unsichtbarer Restausgleich hält die Mitte im Gleichgewicht", () => {
  const option = buildOptions(buildModel(budgetFixture(110)));
  const rest = series(option).data.find((node) => node.kind === "hidden");

  assert.ok(rest, "Restausgleich für den Saldo fehlt");
  assert.equal(rest.itemStyle.opacity, 0);
  assert.equal(rest.silent, true);
  assert.equal(rest.depth, 2);
  assert.equal(rest.value, 10);

  const restLink = series(option).links.find((link) => link.kind === "hidden");
  assert.ok(restLink, "Restausgleich-Kante fehlt");
  assert.equal(restLink.source, "bund");
  assert.equal(restLink.target, rest.name);
  assert.equal(restLink.value, 10);
  assert.equal(restLink.lineStyle.opacity, 0);

  const { inflow, outflow } = flowSums(series(option).links);
  assert.equal(inflow.get("bund"), outflow.get("bund"));
  assert.equal(inflow.get("bund"), 95);
  assert.equal(nodeOf(option, "bund").value, 95, "FR-005: Bund-Höhe = Poolsumme");
});

test("TC-5.1 (FR-005) Sonderrechnung am rechten Rand", () => {
  const option = buildOptions(buildModel(budgetFixture(100, true)));
  const sink = nodeOf(option, "sonder:BIF");

  assert.ok(sink, "Sonderrechnungs-Knoten fehlt");
  assert.equal(sink.kind, "sonderrechnung");
  assert.equal(sink.depth, 2);
  assert.notEqual(sink.itemStyle.opacity, 0, "Sonderrechnung ist sichtbar");
  assert.equal(sink.display, "BIF");

  const link = series(option).links.find((item) => item.target === "sonder:BIF");
  assert.equal(link.kind, "band");
  assert.equal(link.value, 5);
  assert.equal(link.lineStyle.color, PALETTE.band);

  // Der Pool bleibt über den unsichtbaren Restausgleich bilanziert.
  const rest = series(option).data.find((node) => node.kind === "hidden");
  assert.ok(rest);
  assert.equal(rest.itemStyle.opacity, 0);
  const restLink = series(option).links.find((item) => item.kind === "hidden");
  assert.equal(restLink.source, rest.name);
  assert.equal(restLink.target, "bund");
  assert.equal(restLink.value, 5);

  const { inflow, outflow } = flowSums(series(option).links);
  assert.equal(inflow.get("bund"), outflow.get("bund"));
  assert.equal(nodeOf(option, "bund").value, 80, "FR-005: ohne Sonderrechnungs-Band");
});

test("TC-5.2 (FR-006) Ausgaben-Fokus: gefilterte Einnahmen, Rest unsichtbar", () => {
  const model = buildModel(budgetFixture(), { side: "expense", name: "Verkehr" });
  const option = buildOptions(model);

  // Wurzel «Verkehr»: nur Ausgaben-Unterebene rechts, keine beitragende Steuer.
  const expenses = series(option)
    .data.filter((node) => node.kind === "expense")
    .map((node) => node.name)
    .sort();
  assert.deepEqual(expenses, [
    "expense:Schienenverkehr und öffentlicher Verkehr",
    "expense:Strassenverkehr",
  ]);
  assert.equal(nodeOf(option, "bund").depth, 1);
  for (const name of expenses) assert.equal(nodeOf(option, name).depth, 2);

  // Einnahmeseite: eine einzige Einnahme «Übrige Einnahmen» (100 in der Fixture).
  const income = series(option).data.filter((node) => node.kind === "income");
  assert.deepEqual(income, []);
  const residual = series(option).data.find((node) => node.kind === "residual");
  assert.equal(residual.name, "income:Übrige Einnahmen");
  assert.equal(residual.value, 100);
  assert.equal(residual.depth, 0);

  // Unsichtbarer Restausgleich: Bund → ausgeblendete Ausgaben (60).
  const rest = series(option).data.find((node) => node.kind === "hidden");
  assert.equal(rest.itemStyle.opacity, 0);
  const restLink = series(option).links.find((link) => link.kind === "hidden");
  assert.deepEqual({ source: restLink.source, target: restLink.target }, { source: "bund", target: rest.name });
  assert.equal(restLink.value, 60);
  assert.equal(restLink.lineStyle.opacity, 0);

  const { inflow, outflow } = flowSums(series(option).links);
  assert.equal(inflow.get("bund"), 100);
  assert.equal(outflow.get("bund"), 100);
  assert.equal(nodeOf(option, "bund").value, 100, "FR-005: Bund-Höhe = Poolsumme");
});

test("TC-5.2 (FR-006) Einnahmen-Fokus: Unterebene links, Fokus Mitte, Ausschnitt rechts", () => {
  const model = buildModel(budgetFixture(), { side: "income", name: "Mehrwertsteuer" });
  const option = buildOptions(model);

  const focus = nodeOf(option, "focus:Mehrwertsteuer");
  const summary = nodeOf(option, "summary");
  assert.equal(focus.depth, 1);
  assert.equal(summary.depth, 2);
  assert.equal(nodeOf(option, "income:Mehrwertsteuer").depth, 0);

  const links = series(option).links;
  assert.deepEqual(
    links
      .filter((link) => link.target === "focus:Mehrwertsteuer")
      .map((link) => [link.source, link.value]),
    [["income:Mehrwertsteuer", 30]],
  );
  const out = links.filter((link) => link.source === "focus:Mehrwertsteuer");
  assert.equal(round1(out.reduce((sum, link) => sum + link.value, 0)), 30);
  const band = out.find((link) => link.kind === "band");
  assert.equal(band.value, 5);
  assert.equal(band.lineStyle.color, PALETTE.band);
  assert.equal(round1(out.reduce((sum, link) => sum + link.value, 0)), summary.value);

  const { inflow, outflow } = flowSums(links);
  assert.equal(inflow.get("focus:Mehrwertsteuer"), outflow.get("focus:Mehrwertsteuer"));
  assert.equal(inflow.get("summary"), summary.value);
});

test("TC-5.3 (C-005) keine Label-Texte in der Canvas", () => {
  for (const focus of [null, { side: "expense", name: "Verkehr" }, { side: "income", name: "Mehrwertsteuer" }]) {
    const option = buildOptions(buildModel(budgetFixture(), focus));
    for (const item of option.series) {
      assert.equal(item.label.show, false);
      assert.equal(item.emphasis.label.show, false);
      for (const node of item.data) assert.equal(node.label.show, false);
    }
    // Kein Formatter irgendwo im Option-Objekt: Labels macht [#1.5] als HTML.
    assert.ok(!JSON.stringify(option).includes("formatter"));
  }
});

test("TC-5.4 (C-004/ADR-0001) ECharts 5.5.1 exakt gepinnt", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const url = (html.match(/src="([^"]*echarts[^"]*)"/) || [])[1];

  assert.equal(ECHARTS_VERSION, "5.5.1");
  assert.ok(url, "ECharts-URL fehlt in index.html");
  assert.ok(url.includes(`echarts@${ECHARTS_VERSION}/dist/echarts.min.js`));
  assert.ok(!/[\^~]|latest|@\d+(\.\d+)?\//.test(url), `nicht exakt gepinnt: ${url}`);
  assert.ok(html.includes("__echartsFailed = true"));
});

test("TC-5.5 (NFR-007) Bootstrap-Wächter: fehlende Bibliothek → kein Chart", () => {
  assert.equal(chartAvailable({}), false);
  assert.equal(chartAvailable(null), false);
  assert.equal(chartAvailable({ echarts: { init() {} }, __echartsFailed: true }), false);
  assert.equal(chartAvailable({ echarts: { init() {} } }), true);

  const missing = { getElementById() {} };
  assert.equal(createChart(missing, buildModel(budgetFixture())), null);
});

test("TC-5.6 (FR-001) Bootstrap, notMerge-Rebuild, Klick und Resize", () => {
  const calls = { init: [], setOption: [], resize: 0, dispatchAction: [] };
  const handlers = new Map();
  const instance = {
    setOption(option, opts) {
      calls.setOption.push({ option, opts });
    },
    resize() {
      calls.resize += 1;
    },
    on(event, handler) {
      handlers.set(event, handler);
    },
    off() {},
    dispatchAction(action) {
      calls.dispatchAction.push(action);
    },
    dispose() {},
  };
  const observed = [];
  class Observer {
    constructor(callback) {
      this.callback = callback;
    }
    observe() {
      observed.push(true);
    }
    disconnect() {}
  }
  const scope = { echarts: { init: (...args) => (calls.init.push(args), instance) }, ResizeObserver: Observer };
  const focus = {
    entered: [],
    leaves: 0,
    enter(side, name, extra) {
      this.entered.push({ side, name, extra });
    },
    leave() {
      this.leaves += 1;
    },
  };
  const finished = [];
  const element = { id: "chart" };
  const overview = buildModel(budgetFixture());
  const chart = createChart(element, overview, { scope, focus, onFinished: (model) => finished.push(model) });

  assert.ok(chart);
  assert.equal(calls.init.length, 1);
  assert.equal(calls.init[0][0], element);
  assert.deepEqual(calls.init[0][2], { renderer: "canvas" });
  assert.equal(observed.length, 1, "ResizeObserver beobachtet den Container");
  assert.equal(calls.setOption.length, 1);
  assert.deepEqual(calls.setOption[0].opts, { notMerge: true });
  assert.equal(calls.setOption[0].option.series[0].type, "sankey");

  // Fokus-Wechsel: vollständiger Neuaufbau ohne Merge (FR-006).
  const traffic = buildModel(budgetFixture(), { side: "expense", name: "Verkehr" });
  chart.render(traffic);
  assert.equal(calls.setOption.length, 2);
  assert.deepEqual(calls.setOption[1].opts, { notMerge: true });
  assert.ok(calls.setOption[1].option.series[0].data.some((node) => node.name === "income:Übrige Einnahmen"));

  // Klick-Mapping: Bund = zurück, Einnahmen/Ausgaben = Fokus.
  handlers.get("click")({ dataType: "node", data: { name: "bund", node: overview.nodes.find((n) => n.kind === "bund") } });
  assert.equal(focus.leaves, 1);
  const incomeNode = overview.nodes.find((node) => node.kind === "income" && node.hasChildren);
  handlers.get("click")({ dataType: "node", data: { name: incomeNode.id, node: incomeNode } });
  assert.deepEqual(focus.entered[0], {
    side: "income",
    name: incomeNode.name,
    extra: { value: incomeNode.value, total: 100 },
  });
  // FR-006: Einnahme ohne Unterebene (Mehrwertsteuer im Fixture) ist kein Einstieg.
  const leaf = overview.nodes.find(
    (node) => node.kind === "income" && node.name === "Mehrwertsteuer",
  );
  handlers.get("click")({ dataType: "node", data: { name: leaf.id, node: leaf } });
  assert.equal(focus.entered.length, 1);
  const expenseNode = overview.nodes.find((node) => node.kind === "expense" && node.hasChildren);
  handlers.get("click")({ dataType: "node", data: { name: expenseNode.id, node: expenseNode } });
  assert.equal(focus.entered[1].side, "expense");
  assert.equal(focus.entered[1].name, expenseNode.name);
  assert.equal(focus.entered[1].extra.total, 100);

  handlers.get("click")({ dataType: "edge", data: { source: "a", target: "b" } });
  assert.equal(focus.entered.length, 2);

  // `finished` kommt nach dem Neuaufbau aus ECharts und trägt das aktuelle Modell.
  handlers.get("finished")();
  assert.equal(finished.length, 1);
  assert.equal(finished[0], traffic);

  chart.resize();
  assert.equal(calls.resize, 1);
  chart.destroy();
});

test("TC-5.7 (Highlight-Weiterleitung) Canvas-Hover und dispatchAction", () => {
  const handlers = new Map();
  const dispatched = [];
  const instance = {
    setOption() {},
    resize() {},
    on(event, handler) {
      handlers.set(event, handler);
    },
    off() {},
    dispatchAction(action) {
      dispatched.push(action);
    },
    dispose() {},
  };
  const scope = { echarts: { init: () => instance } };
  const highlighted = [];
  const downplayed = [];
  const overview = buildModel(budgetFixture());
  const chart = createChart({ id: "chart" }, overview, {
    scope,
    onHighlight: (target) => highlighted.push(target),
    onDownplay: (target) => downplayed.push(target),
  });

  const node = overview.nodes.find((item) => item.kind === "income");
  handlers.get("mouseover")({ dataType: "node", data: { name: node.id, node } });
  assert.equal(highlighted.length, 1);
  assert.equal(highlighted[0].type, "node");
  assert.equal(highlighted[0].id, node.id);
  assert.equal(highlighted[0].node, node);

  handlers.get("mouseover")({ dataType: "edge", data: { source: "a", target: "b", value: 1 } });
  assert.equal(highlighted[1].type, "edge");
  assert.equal(highlighted[1].id, "a→b");

  handlers.get("mouseout")({ dataType: "node", data: { name: node.id, node } });
  assert.equal(downplayed.length, 1);

  // Umgekehrt: Label-Hover ([#1.5]) hebt den Canvas-Knoten hervor.
  chart.highlight(node.id);
  assert.deepEqual(dispatched[0], {
    type: "highlight",
    seriesIndex: 0,
    dataIndex: 0,
  });
  chart.downplay(node.id);
  assert.equal(dispatched[1].type, "downplay");
  chart.highlight("gibt:es:nicht");
  assert.equal(dispatched.length, 2);
});

test("Rider #5-S1 (FR-007) Restausgleich direkt: unsichtbarer Knoten hält die Mitte", () => {
  // Handgebautes, unbalanciertes View-Modell (an buildModel vorbei): der
  // insert-Zweig von balanceCenter muss beide Richtungen abdecken.
  const cases = [
    {
      edge: { source: "income:x", target: "bund", value: 90 },
      extraOut: 0,
      depth: 2,
      source: "bund",
      target: "hidden:rest:bund",
      value: 90,
    },
    {
      edge: { source: "income:x", target: "bund", value: 90 },
      extraOut: 110,
      depth: 0,
      source: "hidden:rest:bund",
      target: "bund",
      value: 20,
    },
  ];

  for (const item of cases) {
    const model = {
      nodes: [
        { id: "income:x", name: "X", value: 100, kind: "income", side: "income" },
        { id: "bund", name: "Bund", value: 100, kind: "bund", side: "center" },
      ],
      edges: [{ ...item.edge, kind: "pool" }],
      totals: { income: 100, expenses: 100 },
    };
    if (item.extraOut > 0) {
      model.edges.push({ source: "bund", target: "expense:y", value: item.extraOut, kind: "pool" });
      model.nodes.push({ id: "expense:y", name: "Y", value: 110, kind: "expense", side: "expense" });
    }

    const option = buildOptions(model);
    const rest = series(option).data.find((node) => node.kind === "hidden");
    assert.ok(rest, "Restausgleich fehlt");
    assert.equal(rest.itemStyle.opacity, 0);
    assert.equal(rest.silent, true);
    assert.equal(rest.depth, item.depth);
    assert.equal(rest.value, item.value);

    const link = series(option).links.find((candidate) => candidate.kind === "hidden");
    assert.ok(link, "Restausgleich-Kante fehlt");
    assert.deepEqual(
      { source: link.source, target: link.target, value: link.value },
      { source: item.source, target: item.target, value: item.value },
    );
    assert.equal(link.lineStyle.opacity, 0);

    const { inflow, outflow } = flowSums(series(option).links);
    assert.equal(inflow.get("bund"), outflow.get("bund"));
  }
});

test("Klick-Ziel reiner Helfer (FR-006)", () => {
  const totals = { income: 100, expenses: 90 };
  assert.equal(clickAction(null), null);
  assert.deepEqual(clickAction({ kind: "bund", name: "Bund" }), { type: "leave" });
  assert.deepEqual(clickAction({ kind: "focus", name: "Mehrwertsteuer" }), { type: "leave" });
  assert.deepEqual(clickAction({ kind: "summary", name: "Ausgaben" }), null);
  assert.deepEqual(clickAction({ kind: "hidden", name: "x" }), null);
  // Rider #6-B: «Übrige Einnahmen» ist kein Fokus-Einstieg.
  assert.equal(clickAction({ kind: "residual", name: "Übrige Einnahmen", value: 40 }, totals), null);
  assert.deepEqual(
    clickAction({ kind: "expense", name: "Verkehr", value: 40, hasChildren: true }, totals),
    {
      type: "enter",
      side: "expense",
      name: "Verkehr",
      extra: { value: 40, total: 90 },
    },
  );
  // FR-006: Knoten ohne Unterebene sind kein Fokus-Einstieg.
  assert.equal(
    clickAction({ kind: "expense", name: "Verkehr", value: 40, hasChildren: false }, totals),
    null,
  );
  assert.equal(clickAction({ kind: "income", name: "Zölle", value: 40 }, totals), null);
  // Im Fokus bleibt nur der Rückweg, kein Einstieg in eine zweite Ebene.
  assert.deepEqual(
    clickAction({ kind: "expense", name: "Verkehr", value: 40, hasChildren: true }, totals, {
      allowEnter: false,
    }),
    null,
  );
  assert.deepEqual(clickAction({ kind: "bund", name: "Bund" }, totals, { allowEnter: false }), {
    type: "leave",
  });
});

test("TC-J5 (FR-015) Herkunfts-Knoten im Fokus ohne Einstieg", () => {
  const totals = { income: 100, expenses: 90 };
  const node = {
    kind: "income",
    name: "HANDEL",
    value: 18,
    hasChildren: true,
    origin: {
      kind: "estimate",
      dataYear: 2024,
      source: "BFS",
      sourceUrl: "https://example.org",
    },
  };
  // Im Fokus blockt allowEnter den Einstieg (eine Ebene tief, FR-006).
  assert.equal(clickAction(node, totals, { allowEnter: false }), null);
  // Ausserhalb des Fokus wäre derselbe Knoten ein normaler Einstieg.
  assert.deepEqual(clickAction(node, totals), {
    type: "enter",
    side: "income",
    name: "HANDEL",
    extra: { value: 18, total: 100 },
  });
  // Der Fokus-Knoten selbst führt zurück.
  assert.deepEqual(
    clickAction({ kind: "focus", name: "Mehrwertsteuer" }, totals, { allowEnter: false }),
    { type: "leave" },
  );
});

test("TC-U8 (FR-015) Schätzungs-Kanten nutzen das eigene Token", () => {
  const model = {
    nodes: [
      { id: "income:A", name: "A", value: 10, kind: "income", side: "income" },
      { id: "focus:X", name: "X", value: 10, kind: "focus", side: "center" },
      { id: "summary", name: "Ausgaben (Ausschnitt)", value: 10, kind: "summary", side: "expense" },
    ],
    edges: [
      {
        source: "income:A",
        target: "focus:X",
        value: 10,
        kind: "focus",
        origin: {
          kind: "estimate",
          dataYear: 2024,
          source: "BFS, VGR-Produktionskonto",
          sourceUrl: "https://example.org/bfs",
        },
      },
      { source: "focus:X", target: "summary", value: 10, kind: "pool" },
    ],
    totals: { income: 10, expenses: 10 },
  };
  const links = series(buildOptions(model)).links;
  assert.equal(links[0].lineStyle.color, PALETTE.estimate);
  assert.equal(links[1].lineStyle.color, PALETTE.link);
});

test("TC-SUB-210 (FR-016) Hover-Kennung unterscheidet Parallel-Kanten", () => {
  const base = { source: "bund", target: "expense:Soziale Wohlfahrt" };
  const pool = hoverTarget({ dataType: "edge", data: { ...base, kind: "pool" } });
  const subsidy = hoverTarget({
    dataType: "edge",
    data: { ...base, kind: "subsidy", band: { group: "Soziale Wohlfahrt" } },
  });
  assert.notEqual(pool.id, subsidy.id);
  assert.ok(pool.id.includes("pool"));
  assert.ok(subsidy.id.includes("subsidy"));
  assert.equal(pool.kind, "pool");
  assert.equal(subsidy.kind, "subsidy");
  assert.equal(subsidy.band.group, "Soziale Wohlfahrt");
});

test("TC-SUB-212 (FR-016) Smoke: parallele Ribbons im gepinnten ECharts 5.5.1", () => {
  // Vendored aus der in index.html gepinnten CDN-URL (5.5.1), als .cjs für
  // Node require; C-004 gilt für die Seite, nicht fürs Test-Fixture.
  const require = createRequire(import.meta.url);
  const echarts = require("../tests/fixtures/echarts-5.5.1.min.cjs");
  const chart = echarts.init(null, null, {
    renderer: "svg",
    ssr: true,
    width: 400,
    height: 300,
  });
  chart.setOption({
    animation: false,
    series: [
      {
        type: "sankey",
        layoutIterations: 24,
        data: [
          { name: "bund", value: 100 },
          { name: "G1", value: 100 },
        ],
        links: [
          {
            source: "bund",
            target: "G1",
            value: 60,
            kind: "pool",
            lineStyle: { color: "#b9c8cb", opacity: 1, curveness: 0.5 },
          },
          {
            source: "bund",
            target: "G1",
            value: 40,
            kind: "subsidy",
            lineStyle: { color: "#6a4c93", opacity: 1, curveness: 0.5 },
          },
        ],
      },
    ],
  });
  const svg = chart.renderToSVGString();
  chart.dispose();
  const ribbon = (color) =>
    svg.match(new RegExp(`<path[^>]*fill="${color}"[^>]*>`, "gi")) || [];
  const pool = ribbon("#b9c8cb");
  const subsidy = ribbon("#6a4c93");
  assert.equal(pool.length, 1, "Pool-Ribbon fehlt");
  assert.equal(subsidy.length, 1, "Subventions-Ribbon fehlt");
  assert.notEqual(pool[0], subsidy[0], "beide Ribbons brauchen eigene Geometrie");
});

test("TC-SUB-309 (FR-016) Subventions-Kante nutzt PALETTE.subsidy, Band behält Vorrang", () => {
  const model = {
    nodes: [
      { id: "bund", name: "Bund", value: 10, kind: "bund", side: "center" },
      { id: "expense:G1", name: "G1", value: 15, kind: "expense", side: "expense" },
      { id: "income:X", name: "X", value: 5, kind: "income", side: "income" },
    ],
    edges: [
      {
        source: "bund",
        target: "expense:G1",
        value: 10,
        kind: "subsidy",
        band: { group: "G1", amount: 10, rules: [] },
      },
      {
        source: "income:X",
        target: "expense:G1",
        value: 5,
        kind: "band",
        band: { anchor: "X", amount: 5, rules: [] },
      },
    ],
    totals: { income: 5, expenses: 15 },
  };
  const links = series(buildOptions(model)).links;
  assert.equal(links.find((link) => link.kind === "subsidy").lineStyle.color, PALETTE.subsidy);
  assert.equal(links.find((link) => link.kind === "band").lineStyle.color, PALETTE.band);
});

test("Palette spiegelt die CSS-Tokens aus css/base.css (NFR-006)", () => {
  const css = readFileSync(new URL("../css/base.css", import.meta.url), "utf8");
  const token = (name) => (css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`)) || [])[1];
  assert.equal(PALETTE.income, token("accent"));
  assert.equal(PALETTE.bund, token("ink"));
  assert.equal(PALETTE.expense, token("muted"));
  assert.equal(PALETTE.band, token("earmark-band"));
  assert.equal(PALETTE.subsidy, token("subsidy-band"));
  assert.equal(PALETTE.link, token("flow"));
});

test("nodeGapFor: Abstand wächst mit der Höhe, Mobile-Mass bleibt (FR-001)", () => {
  assert.equal(nodeGapFor(null), 16, "ohne Messung");
  assert.equal(nodeGapFor(0), 16, "Höhe 0");
  assert.equal(nodeGapFor(380), 16, "Mobile-Fall wie bisher");
  assert.equal(nodeGapFor(800), 27);
  assert.equal(nodeGapFor(2000), 36, "Obergrenze");
  assert.equal(nodeGapFor(200), 16, "Untergrenze");
});
