/**
 * Tests der Label-Schicht (#6 / [#1.5]) — FR-003, FR-004, NFR-005, C-005.
 * Testdesign: QA-Kommentar auf Issue #6 (TC-6.1, TC-6.2, je-Band-Labels,
 * Tooltip-Daten). Reine Helfer laufen hier ohne DOM und ohne Dependencies;
 * Platzierung, Überlappung und Hover laufen headless
 * (tests/acceptance/labels.test.mjs).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  LABEL_STEP,
  bandAnchors,
  bandLabelTooltip,
  labelClassName,
  labelText,
  mergedLabelTooltip,
  nodeTooltipData,
  rightLabelStyle,
  stackLabels,
} from "./labels.js";
import { bandTooltip, esc, nodeTooltip } from "./tooltips.js";
import { STRINGS } from "./strings.js";

function rule(overrides = {}) {
  return {
    anchor: "Tabaksteuer",
    base: "Tabaksteuer",
    baseValue: 15,
    amount: 10,
    binding: "Zweckbindung",
    rule: "100 % der Tabaksteuer an die AHV/IV",
    purpose: "AHV/IV",
    purposeLabel: "AHV/IV (Tabaksteuer)",
    zielArt: "budget",
    expenseGroup: "Soziale Wohlfahrt",
    expenseChild: "Altersversicherung",
    note: "",
    source: "EFV, Spezialfinanzierungen 2025 (SPEZ)",
    sourceUrl: "https://www.efv.admin.ch/spez",
    legal: "Art. 112 Abs. 5 BV",
    legalUrl: "https://www.fedlex.admin.ch/eli/cc/1999/404/de",
    ...overrides,
  };
}

function bandLabel(overrides = {}) {
  return {
    kind: "band",
    name: "AHV/IV (Tabaksteuer)",
    value: 10,
    amount: "10.0 Mio.",
    side: "left",
    target: "Altersversicherung",
    binding: "Zweckbindung",
    rules: [rule()],
    ...overrides,
  };
}

test("TC-6.1 (C-005) Escaping: CSV-Namen und Regeltexte erreichen kein Markup", () => {
  const nasty = `<img src=x onerror="window.__xss=1">`;
  const html = bandTooltip(
    {
      binding: "Zweckbindung",
      purposeLabel: "AHV & IV",
      amount: 10,
      rules: [
        rule({
          base: nasty,
          rule: `A & B "Zitat" für <mehr>`,
          source: nasty,
          sourceUrl: "https://example.org/a?x=1&y=2",
          legal: `Recht & "Zitat" ${nasty}`,
          legalUrl: "https://example.org/b",
        }),
      ],
    },
    100,
  );

  assert.ok(html.includes("&lt;img src=x onerror=&quot;window.__xss=1&quot;&gt;"));
  assert.ok(!html.includes("<img"), "rohes <img> aus Datenstring");
  assert.ok(html.includes("A &amp; B &quot;Zitat&quot; für &lt;mehr&gt;"));
  assert.ok(html.includes('href="https://example.org/a?x=1&amp;y=2"'));

  // Label-Texte laufen über textContent; der reine Text bleibt lesbar.
  assert.equal(
    labelText({ name: "<b>Tabak</b>", amount: "10.0 Mio." }),
    "<b>Tabak</b> 10.0 Mio.",
  );
  assert.equal(esc(nasty), "&lt;img src=x onerror=&quot;window.__xss=1&quot;&gt;");
});

test("TC-6.2 (NFR-005) Anti-Kollision: Mindestabstand, Sortierung, Flächengrenze", () => {
  const entries = [
    { id: "c", y: 5 },
    { id: "a", y: 3 },
    { id: "e", y: 4 },
    { id: "b", y: 3 },
    { id: "d", y: 4 },
  ];
  const placed = stackLabels(entries, { step: 20, minY: 6, maxY: 200 });

  assert.deepEqual(
    placed.map((entry) => entry.id),
    ["a", "b", "e", "d", "c"],
  );
  assert.ok(placed[0].y >= 6);
  for (let index = 1; index < placed.length; index += 1) {
    assert.ok(
      placed[index].y - placed[index - 1].y >= 20,
      `Abstand ${index}: ${placed[index - 1].y} → ${placed[index].y}`,
    );
  }
  // Regression: der Min-Schritt ist nicht abschaltbar.
  assert.ok(placed[4].y - placed[3].y >= LABEL_STEP - 1);

  // Block am unteren Rand: nach oben schieben, statt unten herauszulaufen.
  const bottom = stackLabels(
    [
      { id: "x", y: 90 },
      { id: "y", y: 95 },
      { id: "z", y: 99 },
    ],
    { step: 20, minY: 6, maxY: 100 },
  );
  assert.equal(bottom[bottom.length - 1].y, 100);
  assert.ok(bottom.every((entry) => entry.y >= 6 && entry.y <= 100));
});

test("FR-003 (FR-012c) je Band-Fluss ein Label, eigene Kante trotz gleicher Quelle und gleichem Ziel", () => {
  const auto = bandLabel({
    target: "Verkehr",
    name: "Nationalstrassen (Automobilsteuer)",
    value: 7,
    amount: "7.0 Mio.",
  });
  const naf = bandLabel({
    target: "Verkehr",
    name: "Nationalstrassen (Nationalstrassenabgabe)",
    value: 8,
    amount: "8.0 Mio.",
    binding: "Kantonsanteil",
  });
  const bandAuto = { purpose: "Automobilsteuer", purposeLabel: auto.name };
  const bandNaf = { purpose: "Nationalstrassenabgabe", purposeLabel: naf.name };
  const model = {
    mode: "overview",
    labels: [auto, naf],
    edges: [
      {
        source: "income:Verkehrsabgaben",
        target: "expense:Verkehr",
        value: 7,
        kind: "band",
        band: bandAuto,
        label: auto,
      },
      {
        source: "income:Verkehrsabgaben",
        target: "expense:Verkehr",
        value: 8,
        kind: "band",
        band: bandNaf,
        label: naf,
      },
    ],
  };
  const graphEdges = [
    { dataIndex: 0, getLayout: () => ({ sy: 10, dy: 10 }) },
    { dataIndex: 1, getLayout: () => ({ sy: 100, dy: 10 }) },
  ];
  const layout = {
    info: { x: 40, y: 5 },
    nodes: new Map([
      ["income:Verkehrsabgaben", { center: 105, layout: { y: 0, dy: 200 } }],
    ]),
    edges: graphEdges,
    edgeData: null,
  };

  const anchors = bandAnchors(model, layout);
  assert.equal(anchors.length, 2, "eine Bezeichnung je Band statt je Ziel");
  assert.deepEqual(
    anchors.map((entry) => entry.label.name),
    ["Nationalstrassen (Automobilsteuer)", "Nationalstrassen (Nationalstrassenabgabe)"],
  );
  // Jede Kante trägt ihr eigenes Label; gleiche Quelle/Ziel bleiben getrennt.
  assert.equal(anchors[0].edge.band, bandAuto);
  assert.equal(anchors[1].edge.band, bandNaf);
  assert.equal(anchors[0].y, 5 + 0 + 10 + 10 / 2);
  assert.equal(anchors[1].y, 5 + 0 + 100 + 10 / 2);

  // ECharts-5.5.1-Identität über die Roh-Linkdaten (Graph.edgeData): die
  // Raw-Item-Reihenfolge widerspricht hier den dataIndex-Werten. Nur der
  // edgeData-Zweig ordnet die Bänder richtig zu; der Index-Rückfall würde
  // die Bezüge vertauschen.
  const swapped = {
    ...layout,
    edges: [
      { dataIndex: 1, getLayout: () => ({ sy: 100, dy: 10 }) },
      { dataIndex: 0, getLayout: () => ({ sy: 10, dy: 10 }) },
    ],
    edgeData: {
      getRawDataItem(index) {
        return index === 1 ? { band: bandAuto } : { band: bandNaf };
      },
    },
  };
  const byBand = bandAnchors(model, swapped);
  assert.equal(byBand[0].y, 5 + 0 + 100 + 10 / 2);
  assert.equal(byBand[1].y, 5 + 0 + 10 + 10 / 2);

  // Text ist der Zweck des Bandes, nicht der Zielname.
  assert.match(labelText(auto), /^Nationalstrassen \(Automob/);
  assert.ok(!labelText(auto).startsWith("Verkehr"));
  assert.equal(labelText({ name: "AHV (MWST)", amount: "4.7 Mrd." }), "AHV (MWST) 4.7 Mrd.");
});

test("TC-U1 (FR-015) ≈-Marker nur auf Schätzungs-Labels", () => {
  const marker = STRINGS.estimate.marker;
  assert.equal(
    labelText({ name: "HANDEL", amount: "18.0 Mio.", estimate: true }),
    `${marker} HANDEL 18.0 Mio.`,
  );
  assert.equal(
    labelText({ name: "BAU", amount: "12.0 Mio.", estimate: false }),
    "BAU 12.0 Mio.",
  );
  assert.equal(labelText({ name: "LAND", amount: "1.0 Mio." }), "LAND 1.0 Mio.");

  // Der Marker-Wortlaut lebt ausschliesslich in js/strings.js (TC-U7).
  const source = readFileSync(new URL("./labels.js", import.meta.url), "utf8");
  assert.ok(!source.includes(marker), "labels.js enthält den Marker als Literal");
});

test("FR-003 rechte Ausgaben-Pills: linksbündig an der rechten Knotenkante, im Wrapper", () => {
  const anchored = rightLabelStyle({
    nodeX: 780,
    nodeWidth: 14,
    wrapWidth: 1200,
    pillWidth: 150,
  });
  assert.equal(anchored.left, 780 + 14 + 6);
  assert.equal(anchored.textAlign, "left");

  // Breite Bezeichnung am 230-px-Limit läuft nicht über den Wrapper-Rand.
  const clamped = rightLabelStyle({
    nodeX: 800,
    nodeWidth: 14,
    wrapWidth: 1000,
    pillWidth: 230,
  });
  assert.ok(clamped.left + 230 <= 1000 - 6, `${clamped.left} + 230`);
  assert.equal(clamped.textAlign, "left");
});

test("FR-004 Tooltip-Daten: Anteil, gebundene Regeln und Sonderrechnungs-Hinweis", () => {
  const model = {
    mode: "overview",
    totals: { income: 100, expenses: 90 },
    bands: [{ anchor: "Tabaksteuer", amount: 10, rules: [rule()] }],
    nodes: [
      {
        id: "sonder:BIF",
        name: "BIF",
        kind: "sonderrechnung",
        note: "Sonderrechnung, nicht im Ausgaben-Total enthalten",
      },
    ],
    labels: [bandLabel({ target: "BIF", name: "Bahninfrastruktur" })],
    edges: [
      {
        source: "income:Tabaksteuer",
        target: "sonder:BIF",
        value: 10,
        kind: "band",
        band: { target: "BIF", child: "BIF" },
      },
    ],
  };

  const income = model.bands[0].anchor;
  const data = nodeTooltipData(model, {
    id: "income:" + income,
    name: income,
    kind: "income",
    value: 15,
  });
  assert.equal(data.earmarkRules.length, 1);
  const html = nodeTooltip(data);
  assert.match(html, /Tabaksteuer/);
  assert.match(html, /15\.0 Mio\. CHF/);
  assert.match(html, /15\.0 % der Einnahmen/);
  assert.match(html, /https:\/\/www\.efv\.admin\.ch\/spez/);

  const band = model.labels.find((label) => label.kind === "band");
  const tooltip = bandLabelTooltip(model, band);
  assert.match(tooltip, /Sonderrechnung, nicht im Ausgaben-Total enthalten/);
  assert.match(tooltip, /Quelle/);
  assert.match(tooltip, /Rechtsgrund/);
});

test("FR-003/FR-004 Bezeichnungs-Klassen: merged bernstein, Sonderrechnung gedämpft", () => {
  assert.equal(labelClassName({ kind: "income", merged: true }), "label label--band");
  assert.equal(
    labelClassName({ kind: "sonderrechnung", side: "right" }),
    "label label--right label--sonder",
  );
  assert.equal(labelClassName({ kind: "expense", side: "right" }), "label label--right");
  assert.equal(labelClassName({ kind: "band", side: "left" }), "label label--band");
  assert.equal(labelClassName({ kind: "income", side: "left" }), "label label--income");
  assert.equal(labelClassName({ kind: "focus", side: "center" }), "label label--center");
  assert.equal(labelClassName(null), "label");
});

test("FR-004 kombinierte Bezeichnung: Einnahmen-Tooltip plus Band-Regeln", () => {
  const band = {
    anchor: "Spielbankenabgabe",
    target: "Soziale Wohlfahrt",
    zielArt: "budget",
    binding: "Zweckbindung",
    purposeLabel: "AHV (Spielbankenabgabe)",
    amount: 10,
    rules: [rule({ anchor: "Spielbankenabgabe", purposeLabel: "AHV (Spielbankenabgabe)" })],
  };
  const model = {
    totals: { income: 100, expenses: 90 },
    nodes: [
      {
        id: "income:Spielbankenabgabe",
        name: "Spielbankenabgabe",
        kind: "income",
        value: 10,
      },
    ],
    bands: [band],
  };
  const label = {
    kind: "income",
    id: "income:Spielbankenabgabe",
    name: "Spielbankenabgabe (AHV)",
    amount: "10.0 Mio.",
    value: 10,
    side: "left",
    merged: true,
    band,
  };

  const html = mergedLabelTooltip(model, label);
  assert.match(html, /Spielbankenabgabe/);
  assert.match(html, /10\.0 % der Einnahmen/);
  assert.match(html, /Zweckbindung: AHV \(Spielbankenabgabe\)/);
  assert.match(html, /100 % der Tabaksteuer an die AHV\/IV/);
  assert.match(html, /Quelle/);
  assert.match(html, /Rechtsgrund/);
});

test("FR-004 Sonderrechnungs-Tooltip: Name, Betrag, Vermerk, Band-Regeln, kein Anteil", () => {
  const model = {
    totals: { income: 100, expenses: 90 },
    bands: [
      {
        anchor: "Übrige Verbrauchssteuern",
        target: "BIF",
        zielArt: "sonderrechnung",
        binding: "Zweckbindung",
        purposeLabel: "Bahninfrastruktur (Testband)",
        amount: 10,
        rules: [rule({ purposeLabel: "Bahninfrastruktur (Testband)" })],
      },
    ],
    nodes: [
      {
        id: "sonder:BIF",
        name: "BIF",
        kind: "sonderrechnung",
        value: 10,
        note: "Sonderrechnung, nicht im Ausgaben-Total enthalten",
      },
    ],
  };
  const node = model.nodes[0];

  const data = nodeTooltipData(model, node);
  assert.equal(data.total, undefined);
  const html = nodeTooltip(data);
  assert.match(html, /BIF/);
  assert.match(html, /10\.0 Mio\. CHF/);
  assert.match(html, /Sonderrechnung, nicht im Ausgaben-Total enthalten/);
  assert.match(html, /Zweckbindung: Bahninfrastruktur/);
  assert.match(html, /Quelle/);
  assert.match(html, /Rechtsgrund/);
  assert.ok(!html.includes("der Einnahmen"), "kein Anteil am Seiten-Total");
});

test("FR-004 Ausgaben-Knoten: Regeln aller einlaufenden Bänder im Tooltip", () => {
  const band = {
    anchor: "Verrechnungssteuer",
    target: "Finanzen und Steuern",
    child: "Anteile an Bundeseinnahmen",
    zielArt: "budget",
    binding: "Kantonsanteil",
    purpose: "Kantone",
    purposeLabel: "Anteile an Bundeseinnahmen",
    amount: 597,
    rules: [rule({ anchor: "Verrechnungssteuer", purposeLabel: "Anteile an Bundeseinnahmen" })],
  };
  const model = {
    mode: "overview",
    totals: { income: 100, expenses: 90 },
    bands: [band],
    nodes: [
      {
        id: "expense:Finanzen und Steuern",
        name: "Finanzen und Steuern",
        kind: "expense",
        value: 1000,
      },
    ],
  };

  const data = nodeTooltipData(model, model.nodes[0]);
  assert.equal(data.bandRules.length, 1);
  const html = nodeTooltip(data);
  assert.match(html, /Finanzen und Steuern/);
  assert.match(html, /Kantonsanteil: Anteile an Bundeseinnahmen/);
  assert.match(html, /Tabaksteuer 10\.0 Mio\. CHF \(66\.7 %\)/);
  assert.match(html, /Quelle/);
  assert.match(html, /Rechtsgrund/);

  // Im Fokus trägt das Kinder-Label dieselben Regeln (band.child).
  const childModel = {
    ...model,
    bands: [band],
    nodes: [
      {
        id: "expense:Anteile an Bundeseinnahmen",
        name: "Anteile an Bundeseinnahmen",
        kind: "expense",
        value: 700,
      },
    ],
  };
  const childData = nodeTooltipData(childModel, childModel.nodes[0]);
  assert.equal(childData.bandRules.length, 1);
  assert.ok(!nodeTooltipData(childModel, { ...childModel.nodes[0], name: "Finanzausgleich" }).bandRules);
});

test("TC-SUB-310 (FR-016) Subventions-Marker am Gebiets-Label", () => {
  const marker = STRINGS.subsidy.marker;
  assert.equal(
    labelText({ name: "Soziale Wohlfahrt", amount: "60.0 Mio.", subsidy: true }),
    `${marker} Soziale Wohlfahrt 60.0 Mio.`,
  );
  assert.equal(
    labelText({ name: "Verkehr", amount: "40.0 Mio." }),
    "Verkehr 40.0 Mio.",
  );
  assert.ok(!labelText({ name: "Verkehr", amount: "40.0 Mio." }).includes(marker));
  // Schwester des bestehenden Schätzungs-Markers; der Wortlaut lebt in strings.js.
  assert.equal(
    labelText({ name: "HANDEL", amount: "18.0 Mio.", estimate: true }),
    `${STRINGS.estimate.marker} HANDEL 18.0 Mio.`,
  );
  const source = readFileSync(new URL("./labels.js", import.meta.url), "utf8");
  assert.ok(!source.includes(marker), "Marker-Wortlaut nur in strings.js");
});

test("Review #21: kombinierter Marker ≈◆ bei estimate und subsidy", () => {
  const combined = labelText({
    name: "Gebiet",
    amount: "10.0 Mio.",
    estimate: true,
    subsidy: true,
  });
  assert.equal(
    combined,
    `${STRINGS.estimate.marker}${STRINGS.subsidy.marker} Gebiet 10.0 Mio.`,
  );
  assert.ok(combined.startsWith(`${STRINGS.estimate.marker}${STRINGS.subsidy.marker} `));
});
