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

import { boot, describeStateChrome, readBudget } from "../js/main.js";
import { nodeTooltipData } from "../js/labels.js";
import { nodeTooltip } from "../js/tooltips.js";
import { PALETTE } from "../js/chart.js";
import { STRINGS } from "../js/strings.js";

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
    "Quelle: EFV, Bundesfinanzen – Gesamthaushalt · ESTV-MWST-Statistik · BFS-VGR-Produktionskonto · Staatsrechnung 2025 · Werte in Mio. CHF",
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

/** Fixture-Budget mit Herkunfts-Kindern unter der MWST (TC-U3). */
function originBudget() {
  return {
    meta: {
      year: 2025,
      label: "Staatsrechnung 2025",
      unit: "Mio. CHF",
      origin: {
        mwst: {
          dataYear: 2024,
          source: "ESTV-MWST-Statistik",
          sourceUrl: "https://example.org/estv",
        },
        dbst: {
          dataYear: 2024,
          source: "BFS-VGR-Produktionskonto",
          sourceUrl: "https://example.org/bfs",
          method: "Schätzung",
        },
      },
    },
    totals: { income: 100, expenses: 100, saldo: 0 },
    income: {
      name: "Einnahmen",
      total: 100,
      children: [
        {
          name: "Fiskaleinnahmen",
          value: 100,
          children: [
            {
              name: "Mehrwertsteuer",
              value: 60,
              children: [
                {
                  name: "HANDEL",
                  value: 60,
                  origin: {
                    kind: "official",
                    dataYear: 2024,
                    source: "ESTV-MWST-Statistik",
                    sourceUrl: "https://example.org/estv",
                  },
                },
              ],
            },
            { name: "Tabaksteuer", value: 40 },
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
          value: 100,
          children: [{ name: "Altersversicherung", value: 100 }],
        },
      ],
    },
    earmarks: [],
  };
}

test("TC-U3 (FR-015) #origin-note: Struktur und Sichtbarkeit im Fokus", () => {
  const tag = (HTML.match(/<p[^>]*id="origin-note"[^>]*>/) || [])[0];
  assert.ok(tag, "#origin-note fehlt");
  assert.ok(tag.includes("hidden"), "Hinweis startet verborgen");
  assert.ok(
    HTML.indexOf('id="origin-note"') > HTML.indexOf('id="chart-wrap"'),
    "Hinweis steht nach dem Chart",
  );
  assert.ok(read("../css/sankey.css").includes(".origin-note"));

  const { doc, nodes } = docStub(undefined);
  const result = boot(doc, originBudget());
  const note = nodes.get("origin-note");
  assert.equal(note.hidden, true, "Übersicht zeigt keinen Hinweis");

  result.focus.enter("income", "Mehrwertsteuer", { value: 60, total: 100 });
  assert.equal(note.hidden, false, "Einnahmen-Fokus mit Herkunft zeigt den Hinweis");
  assert.match(note.textContent, /ESTV-MWST-Statistik/);
  assert.match(note.textContent, /BFS-VGR-Produktionskonto/);
  assert.match(note.textContent, /Datenjahr 2024/);
  assert.match(note.textContent, /Schätzung/);

  result.focus.leave();
  assert.equal(note.hidden, true, "Rückkehr zur Übersicht verbirgt den Hinweis");

  result.focus.enter("expense", "Soziale Wohlfahrt", { value: 100, total: 100 });
  assert.equal(note.hidden, true, "Ausgaben-Fokus zeigt keinen Hinweis");

  result.focus.leave();
  result.focus.enter("income", "Tabaksteuer", { value: 40, total: 100 });
  assert.equal(note.hidden, true, "Einnahme ohne Herkunft zeigt keinen Hinweis");
});

function channel(value) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const n = hex.replace("#", "");
  return (
    0.2126 * channel(parseInt(n.slice(0, 2), 16)) +
    0.7152 * channel(parseInt(n.slice(2, 4), 16)) +
    0.0722 * channel(parseInt(n.slice(4, 6), 16))
  );
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("TC-U5 (NFR-006) Schätzungs-Token: PALETTE, Kontrast, README-Tabelle", () => {
  const css = read("../css/base.css");
  const token = (css.match(/--estimate-flow:\s*(#[0-9a-f]{6})/) || [])[1];
  assert.ok(token, "--estimate-flow fehlt");
  assert.equal(PALETTE.estimate, token, "PALETTE und CSS-Token weichen ab");
  assert.ok(contrast(token, "#ffffff") >= 3, "Kontrast gegen Chart-Fläche < 3:1");
  assert.ok(contrast(token, "#b9c8cb") >= 3, "Kontrast gegen Fluss-Grau < 3:1");
  assert.match(read("../README.md"), /\| Schätzungs-Fluss `--estimate-flow` auf Chart-Fläche/);
  assert.match(read("../README.md"), /\| Schätzungs-Fluss `--estimate-flow` auf grauem Fluss/);
});

test("TC-U6 (FR-015/C-008) Quellenzeile nennt EFV, ESTV und BFS", () => {
  const fallback = (HTML.match(/<p id="foot-source">([^<]*)<\/p>/) || [])[1] || "";
  for (const name of ["EFV", "ESTV", "BFS"]) {
    assert.ok(fallback.includes(name), `#foot-source nennt ${name} nicht`);
  }
  const line = STRINGS.sourceLine("Staatsrechnung 2025", "Mio. CHF");
  for (const name of ["EFV", "ESTV", "BFS"]) {
    assert.ok(line.includes(name), `sourceLine nennt ${name} nicht`);
  }
  assert.ok(fallback.includes("2024"), "#foot-source nennt den Datenstand nicht");
});

test("TC-U7 (FR-015) UI-Literale nur in js/strings.js", () => {
  const literals = [STRINGS.estimate.marker, "Herkunft:", "Datenjahr", "Schätzung –"];
  for (const file of ["../js/labels.js", "../js/tooltips.js", "../js/main.js", "../js/chart.js"]) {
    const source = read(file);
    for (const literal of literals) {
      assert.ok(!source.includes(literal), `${file} enthält «${literal}»`);
    }
  }
});

/** Fixture-Budget mit Subventionsband und Kleinst-Fussnote (FR-016). */
function subsidyBudget() {
  return {
    meta: {
      year: 2025,
      label: "Staatsrechnung 2025",
      unit: "Mio. CHF",
      subsidies: {
        definition:
          "Finanzielle Subventionen an die Privatwirtschaft (enge Definition; Test)",
        source: "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
        sourceUrl: "https://example.org/subventionen",
        dataYear: 2025,
        total: 20,
      },
    },
    totals: { income: 100, expenses: 100, saldo: 0 },
    income: {
      name: "Einnahmen",
      total: 100,
      children: [
        {
          name: "Fiskaleinnahmen",
          value: 100,
          children: [{ name: "Mehrwertsteuer", value: 100 }],
        },
      ],
    },
    expenses: {
      name: "Ausgaben",
      total: 100,
      children: [
        {
          name: "Landwirtschaft und Ernährung",
          value: 60,
          children: [{ name: "Landwirtschaft und Ernährung", value: 60 }],
        },
        {
          name: "Verkehr",
          value: 40,
          children: [{ name: "Strassenverkehr", value: 40 }],
        },
      ],
    },
    earmarks: [],
    subsidies: [
      {
        expenseGroup: "Landwirtschaft und Ernährung",
        expenseChild: "Landwirtschaft und Ernährung",
        amount: 20,
        note: "Direktzahlungen",
        source: "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
        sourceUrl: "https://example.org/subventionen",
        positionValue: 60,
      },
    ],
    subsidiesTotal: 20,
    footnotes: [
      {
        kind: "subsidiesSmall",
        title: "Subventionen unter 100 Mio. CHF",
        total: 10,
        items: [
          {
            expenseGroup: "Kultur und Freizeit",
            expenseChild: "Kulturförderung",
            amount: 10,
            note: "Filmförderung",
          },
        ],
      },
    ],
  };
}

test("TC-SUB-303 (FR-016) Struktur-Skelett: Legende, Swatch, #subsidy-note", () => {
  const item = (HTML.match(/<span[^>]*id="legend-subsidy-item"[^>]*>/) || [])[0];
  assert.ok(item, "drittes Legenden-Item fehlt");
  assert.ok(HTML.includes('class="legend__subsidy"'), "Farb-Swatch fehlt");
  assert.ok(HTML.includes('id="legend-subsidy"'), "Legenden-Textziel fehlt");
  const note = (HTML.match(/<p[^>]*id="subsidy-note"[^>]*>/) || [])[0];
  assert.ok(note, "#subsidy-note fehlt");
  assert.ok(note.includes("hidden"), "#subsidy-note startet verborgen");
  assert.ok(
    HTML.indexOf('id="subsidy-note"') > HTML.indexOf('id="origin-note"'),
    "#subsidy-note steht hinter #origin-note",
  );
  const css = read("../css/base.css");
  assert.match(css, /--subsidy-band:\s*#[0-9a-f]{6}/);
  assert.match(css, /\.legend__subsidy\s*\{/);
  assert.match(read("../css/sankey.css"), /\.subsidy-note/);
});

test("TC-SUB-308/311 (FR-016) #subsidy-note und Legende im Fokus", () => {
  const { doc, nodes } = docStub(undefined);
  const result = boot(doc, subsidyBudget());
  assert.equal(nodes.get("legend-subsidy-item").hidden, false);
  assert.match(nodes.get("legend-subsidy").textContent, /20\.0 Mio\. CHF/);
  assert.equal(nodes.get("subsidy-note").hidden, true);

  result.focus.enter("income", "Mehrwertsteuer", { value: 100, total: 100 });
  assert.equal(nodes.get("subsidy-note").hidden, true);
  assert.equal(nodes.get("legend").hidden, true, "Legende im Fokus ausgeblendet");
  result.focus.leave();
  assert.equal(nodes.get("legend").hidden, false, "Legende nach Rückweg sichtbar");

  result.focus.enter("expense", "Landwirtschaft und Ernährung", { value: 60, total: 100 });
  assert.equal(nodes.get("subsidy-note").hidden, false);
  assert.match(nodes.get("subsidy-note").textContent, /20\.0 Mio\. CHF/);
  assert.match(nodes.get("subsidy-note").textContent, /Datenjahr 2025/);
  assert.equal(nodes.get("legend").hidden, true);
  result.focus.leave();

  result.focus.enter("expense", "Verkehr", { value: 40, total: 100 });
  assert.equal(nodes.get("subsidy-note").hidden, true);
});

test("TC-SUB-309 (NFR-006) Subventions-Token: PALETTE, Kontrast, README", () => {
  const css = read("../css/base.css");
  const token = (css.match(/--subsidy-band:\s*(#[0-9a-f]{6})/) || [])[1];
  assert.ok(token, "--subsidy-band fehlt");
  assert.equal(PALETTE.subsidy, token, "PALETTE und CSS-Token weichen ab");
  assert.ok(contrast(token, "#ffffff") >= 3, "Kontrast gegen Chart-Fläche < 3:1");
  assert.ok(contrast(token, "#b9c8cb") >= 3, "Kontrast gegen Fluss-Grau < 3:1");
  const band = (css.match(/--earmark-band:\s*(#[0-9a-f]{6})/) || [])[1];
  assert.notEqual(token.toLowerCase(), band.toLowerCase());
  const readme = read("../README.md");
  assert.match(readme, /\| Subventionsband `--subsidy-band` auf Chart-Fläche/);
  assert.match(readme, /\| Subventionsband `--subsidy-band` auf grauem Fluss/);
});

test("FR-019 (Gesamtstaat) Umschalter, Hinweis und Chrome", () => {
  assert.ok(HTML.includes('id="view-bund"'), "Bund-Umschalter fehlt");
  assert.ok(HTML.includes('id="view-state"'), "Gesamtstaat-Umschalter fehlt");
  assert.ok(HTML.includes('id="ebene-note"'), "Ebenen-Hinweis fehlt");
  assert.ok(
    HTML.includes("Bundesebene — Kantone, Gemeinden und Sozialversicherungen nicht dargestellt"),
  );
  const chrome = describeStateChrome({
    year: 2024,
    totals: { income: 266196.6, expenses: 262942.8 },
  });
  assert.match(chrome.eyebrow, /Finanzstatistik 2024/);
  assert.match(chrome.sourceLine, /EFV, Finanzstatistik 2024/);
  assert.equal(chrome.income, "266'196.6 Mio. CHF");
  assert.equal(chrome.expenses, "262'942.8 Mio. CHF");
  assert.equal(chrome.saldo, "+3'253.8 Mio. CHF");
});

test("FR-019 (Gesamtstaat) Umschalten zeigt Finanzstatistik-Chrome", () => {
  const nodes = new Map();
  const doc = {
    defaultView: undefined,
    getElementById(id) {
      if (!nodes.has(id)) {
        nodes.set(id, {
          id,
          textContent: "",
          hidden: true,
          attrs: {},
          handlers: {},
          addEventListener(type, fn) {
            this.handlers[type] = fn;
          },
          setAttribute(key, value) {
            this.attrs[key] = value;
          },
        });
      }
      return nodes.get(id);
    },
  };
  const state = {
    year: 2024,
    totals: { income: 200, expenses: 190 },
    levels: [
      { id: "bund", name: "Bund", income: 100, expenses: 90 },
      { id: "ktn", name: "Kantone", income: 60, expenses: 65 },
      { id: "gdn", name: "Gemeinden", income: 25, expenses: 20 },
      { id: "sv", name: "Sozialversicherungen", income: 15, expenses: 15 },
    ],
    income: { bund: { "Steuern und Beiträge": 100 } },
    expenses: { bund: { "Soziale Sicherheit": 90 } },
    transfers: [{ source: "bund", target: "ktn", value: 10 }],
  };
  boot(doc, { ...BUDGET_FIXTURE, state });
  nodes.get("view-state").handlers.click();
  assert.equal(
    nodes.get("eyebrow").textContent,
    "Finanzstatistik 2024 · Bund, Kantone, Gemeinden und Sozialversicherungen",
  );
  assert.equal(nodes.get("kpi-income").textContent, "200.0 Mio. CHF");
  assert.equal(
    nodes.get("foot-source").textContent,
    "Quelle: EFV, Finanzstatistik 2024 (FS-Modell) · Transfermatrix · Werte in Mio. CHF",
  );
  assert.equal(nodes.get("ebene-note").hidden, true);
  nodes.get("view-bund").handlers.click();
  assert.equal(nodes.get("eyebrow").textContent, "Bundesfinanzen · Staatsrechnung 2025");
  assert.equal(nodes.get("ebene-note").hidden, false);
});

test("TC-SUB-312 (FR-016/C-008) Quellenzeile unangetastet", () => {
  const fallback = (HTML.match(/<p id="foot-source">([^<]*)<\/p>/) || [])[1] || "";
  const line = STRINGS.sourceLine("Staatsrechnung 2025", "Mio. CHF");
  for (const text of [fallback, line]) {
    assert.ok(!/subvention/i.test(text), "Subventionsquelle gehört nicht in die Fusszeile");
    for (const name of ["EFV", "ESTV", "BFS"]) {
      assert.ok(text.includes(name), `Quellenzeile nennt ${name} nicht`);
    }
  }
});

test("TC-SUB-313 (FR-016) neue UI-Literale nur in strings.js", () => {
  const literals = [
    STRINGS.subsidy.marker,
    "Subventionen an die Privatwirtschaft",
    "der Ausgaben",
    "Datenjahr",
  ];
  for (const file of ["../js/main.js", "../js/tooltips.js", "../js/labels.js", "../js/chart.js"]) {
    const source = read(file);
    for (const literal of literals) {
      assert.ok(!source.includes(literal), `${file} enthält «${literal}»`);
    }
  }
});
