/**
 * Statik- und Strukturprüfungen des Produktionsgerüsts (#2 / [#1.1]) —
 * FR-002, NFR-001, NFR-005, NFR-007, C-001, C-004, C-008.
 * Testdesign: QA-Kommentar auf Issue #2 (TC-2.2, TC-2.5, TC-2.6, TC-2.7).
 * TC-2.3 (CDN-Ausfall im Browser) und TC-2.4 (390 px/200 % Zoom) laufen im
 * Headless-Acceptance-Pass (#9). `node --test`, keine Dependencies (C-004).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

import { boot, readBudget } from "../js/main.js";
import { nodeTooltipData } from "../js/labels.js";
import { nodeTooltip } from "../js/tooltips.js";

function read(path) {
  return readFileSync(new URL(path, import.meta.url), "utf8");
}

const HTML = read("../index.html");

test("TC-2.5 (C-008/FR-002) Quellenzeile und Einheit", () => {
  assert.ok(HTML.includes('id="foot-source"'));
  assert.ok(HTML.includes("Quelle: EFV, Bundesfinanzen – Gesamthaushalt"));
  assert.ok(HTML.includes("Werte in Mio. CHF"));
});

test("TC-2.6 (Struktur) kein Prototyp-Chrome", () => {
  assert.ok(!HTML.toLowerCase().includes("prototyp"));
  assert.ok(!HTML.includes("variants/"));
  assert.ok(!HTML.includes("switcher"));
  assert.ok(!/noindex/i.test(HTML));
  assert.ok(!existsSync(new URL("../variants", import.meta.url)));
  assert.ok(!existsSync(new URL("../js/switcher.js", import.meta.url)));
  assert.ok(read("../README.md").includes("python3 -m http.server"));
});

test("TC-2.7 (NFR-001/C-004) keine Webfonts, Bilder oder blockierenden Scripts", () => {
  for (const css of ["../css/base.css", "../css/sankey.css"]) {
    const source = read(css);
    for (const token of ["@font-face", "@import", "url("]) {
      assert.ok(!source.includes(token), `${css} enthält «${token}»`);
    }
  }
  assert.ok(!/<img\b/i.test(HTML));
  assert.ok(!HTML.includes("fonts.googleapis"));
  assert.ok(!HTML.includes("fonts.gstatic"));

  const scripts = HTML.match(/<script\b[^>]*>/g) || [];
  assert.ok(scripts.length >= 3);
  for (const tag of scripts) {
    assert.ok(
      tag.includes("defer") || tag.includes('type="module"'),
      `synchrones Script: ${tag}`,
    );
  }
});

test("TC-2.7 (C-004/ADR-0001) ECharts gepinnt, budget.js klassisch", () => {
  assert.ok(HTML.includes("echarts@5.5.1/dist/echarts.min.js"));
  assert.ok(!/echarts@(latest|\d+(\.\d+)?\/)/.test(HTML));

  const budgetTag = (HTML.match(/<script\b[^>]*data\/budget\.js[^>]*>/g) || [])[0];
  assert.ok(budgetTag, "data/budget.js wird nicht geladen");
  assert.ok(!budgetTag.includes('type="module"'));

  const budgetSource = read("../data/budget.js");
  assert.match(budgetSource, /^const BUDGET = \{/m);
  assert.ok(!/^\s*export\b/m.test(budgetSource));
});

function docStub(defaultView) {
  const nodes = new Map();
  return {
    nodes,
    doc: {
      defaultView,
      getElementById(id) {
        if (!nodes.has(id)) {
          nodes.set(id, { id, textContent: "", hidden: true, addEventListener() {} });
        }
        return nodes.get(id);
      },
    },
  };
}

const BUDGET_FIXTURE = {
  meta: { year: 2025, label: "Staatsrechnung 2025", unit: "Mio. CHF" },
  totals: { income: 87829.2, expenses: 87569.9, saldo: 259.3 },
  earmarksTotal: 24736.7,
};

test("TC-2.2 (FR-002/NFR-005) Boot füllt Kopfzahlen, Legende, Fusszeile, Fallback", () => {
  assert.equal(readBudget({ BUDGET: BUDGET_FIXTURE }), BUDGET_FIXTURE);

  const { doc, nodes } = docStub(undefined);
  const result = boot(doc, BUDGET_FIXTURE);

  assert.equal(nodes.get("kpi-income").textContent, "87'829.2 Mio. CHF");
  assert.equal(nodes.get("kpi-expenses").textContent, "87'569.9 Mio. CHF");
  assert.equal(nodes.get("kpi-saldo").textContent, "+259.3 Mio. CHF");
  assert.equal(nodes.get("eyebrow").textContent, "Bundesfinanzen · Staatsrechnung 2025");
  assert.equal(
    nodes.get("foot-source").textContent,
    "Quelle: EFV, Bundesfinanzen – Gesamthaushalt · Staatsrechnung 2025 · Werte in Mio. CHF",
  );
  assert.ok(
    nodes.get("legend-text").textContent.includes("24'736.7 Mio. CHF (28.2 % der Einnahmen)"),
  );
  assert.equal(nodes.get("crumb").textContent, "Ebene 1 · Aufgabengebiete und Einnahmearten");
  assert.equal(nodes.get("hint").textContent, "Klick auf eine Einnahme oder Ausgabe = Fokus");

  // NFR-007: ohne ECharts bleibt das Fallback-Panel sichtbar.
  assert.equal(result.chartAvailable, false);
  assert.equal(nodes.get("chart-fallback").hidden, false);

  const withEcharts = docStub({ echarts: { init() {} } });
  const available = boot(withEcharts.doc, BUDGET_FIXTURE);
  assert.equal(available.chartAvailable, true);
  assert.equal(withEcharts.nodes.get("chart-fallback").hidden, true);
});

test("FR-004 Anteils-Wortlaut je Seitenart — Bund behauptet nie «der Einnahmen»", () => {
  const income = nodeTooltip({ name: "Mehrwertsteuer", kind: "income", value: 30, total: 100 });
  assert.match(income, /30\.0 % der Einnahmen/);

  const expense = nodeTooltip({ name: "Verkehr", kind: "expense", value: 40, total: 100 });
  assert.match(expense, /40\.0 % der Ausgaben/);

  // Bund: Anteil bezieht sich auf die sichtbare Pool-Höhe, die Kopfzeile
  // darunter nennt weiterhin die echten Einnahmen/Ausgaben/Zweckbindungen.
  const bundData = nodeTooltipData(
    { totals: { income: 100, expenses: 90 }, bands: [{ amount: 20 }, { amount: 10 }] },
    { name: "Bund", kind: "bund", value: 70 },
  );
  const bund = nodeTooltip(bundData);
  assert.match(bund, /70\.0 % des Bundeshaushalts/);
  assert.match(bund, /Einnahmen 100\.0 Mio\. CHF/);
  assert.match(bund, /Ausgaben 90\.0 Mio\. CHF/);
  assert.match(bund, /davon zweckgebunden 30\.0 Mio\. CHF/);
  assert.ok(!bund.includes("der Einnahmen"));
});
