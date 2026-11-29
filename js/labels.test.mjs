/**
 * Tests der Label-Schicht (#6 / [#1.5]) — FR-003, FR-004, NFR-005, C-005.
 * Testdesign: QA-Kommentar auf Issue #6 (TC-6.1, TC-6.2, Gruppierung,
 * Tooltip-Daten). Reine Helfer laufen hier ohne DOM und ohne Dependencies;
 * Platzierung, Überlappung und Hover laufen headless
 * (tests/acceptance/labels.test.mjs).
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  LABEL_STEP,
  bandLabelGroups,
  groupTooltip,
  labelText,
  nodeTooltipData,
  stackLabels,
} from "./labels.js";
import { bandTooltip, esc, nodeTooltip } from "./tooltips.js";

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

test("FR-003 Band-Labels pro Ziel gruppiert, am Hauptband verankert", () => {
  const model = {
    mode: "overview",
    labels: [
      bandLabel({ target: "Altersversicherung", value: 10 }),
      bandLabel({
        target: "Altersversicherung",
        value: 25,
        binding: "Kantonsanteil",
        name: "Kantone",
        rules: [rule({ binding: "Kantonsanteil" })],
      }),
      bandLabel({ target: "Krankenversicherung", value: 5, name: "KV" }),
    ],
    edges: [
      {
        source: "income:Tabaksteuer",
        target: "expense:Soziale Wohlfahrt",
        value: 10,
        kind: "band",
        band: { target: "Altersversicherung", child: "Altersversicherung" },
      },
      {
        source: "income:Mehrwertsteuer",
        target: "expense:Soziale Wohlfahrt",
        value: 25,
        kind: "band",
        band: { target: "Altersversicherung", child: "Altersversicherung" },
      },
    ],
  };

  const groups = bandLabelGroups(model);
  assert.equal(groups.length, 2);
  const ahv = groups.find((group) => group.target === "Altersversicherung");
  assert.equal(ahv.amount, 35);
  assert.equal(ahv.labels.length, 2);
  assert.equal(ahv.mainValue, 25, "Hauptband ist das grösste Band");
  assert.equal(ahv.main.source, "income:Mehrwertsteuer");
  assert.equal(ahv.binding, "Zweckbindung, Kantonsanteil");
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
        note: "Sonderrechnung, ausserhalb der Bundesrechnung",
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

  const groups = bandLabelGroups(model);
  const tooltip = groupTooltip(model, groups[0]);
  assert.match(tooltip, /Sonderrechnung, ausserhalb der Bundesrechnung/);
  assert.match(tooltip, /Quelle/);
  assert.match(tooltip, /Rechtsgrund/);
});
