/**
 * Tests der Tooltip-Bausteine (FR-004, C-005, C-008) — Rider aus dem
 * #5-Review: Sonderrechnungs-Hinweis (`node.note`) und verlinkte Quellen.
 * Rein, ohne DOM; `node --test`, keine Dependencies (C-004).
 */
import test from "node:test";
import assert from "node:assert/strict";

import { bandRulesTooltip, bandTooltip, nodeTooltip, sourceLines, legalLines } from "./tooltips.js";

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
    note: "",
    source: "EFV, Spezialfinanzierungen 2025 (SPEZ)",
    sourceUrl: "https://www.efv.admin.ch/spez",
    legal: "Art. 112 Abs. 5 BV",
    legalUrl: "https://www.fedlex.admin.ch/eli/cc/1999/404/de",
    ...overrides,
  };
}

test("Rider #5: node.note erscheint im Knoten-Tooltip (Sonderrechnung sichtbar)", () => {
  const html = nodeTooltip({
    name: "BIF",
    kind: "sonderrechnung",
    value: 1228,
    total: 87569.9,
    note: "Sonderrechnung, nicht im Ausgaben-Total enthalten",
  });
  assert.match(html, /Sonderrechnung, nicht im Ausgaben-Total enthalten/);
  assert.match(html, /1&#39;228\.0 Mio\. CHF/);
});

test("Rider #5: note wird maskiert, nie als Markup eingesetzt", () => {
  const html = nodeTooltip({
    name: "Ziel",
    kind: "sonderrechnung",
    value: 1,
    note: '<img src=x onerror="alert(1)">',
  });
  assert.ok(!html.includes("<img"));
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
});

test("TC-U2 (FR-015) Herkunfts-Tooltip: Quelle, Jahr, Schätzungsvermerk, Escaping", () => {
  const official = nodeTooltip({
    name: "HANDEL",
    kind: "income",
    value: 18,
    total: 100,
    origin: {
      kind: "official",
      dataYear: 2024,
      source: 'ESTV & <MWST> "T 4.1"',
      sourceUrl: "https://example.org/estv",
    },
  });
  assert.ok(official.includes("ESTV &amp; &lt;MWST&gt; &quot;T 4.1&quot;"));
  assert.match(official, /Datenjahr 2024/);
  assert.ok(!official.includes("Schätzung –"), "offizielle Herkunft ohne Schätzungsvermerk");

  const estimate = nodeTooltip({
    name: "BAU",
    kind: "income",
    value: 12,
    total: 100,
    origin: {
      kind: "estimate",
      dataYear: 2024,
      source: "BFS, VGR-Produktionskonto",
      sourceUrl: "https://example.org/bfs",
    },
  });
  assert.match(estimate, /Schätzung – BFS, VGR-Produktionskonto/);
  assert.match(estimate, /Datenjahr 2024/);
});

test("FR-004: Quelle und Rechtsgrund sind verlinkte https-Angaben", () => {
  const rules = [
    rule(),
    rule({
      source: "EFV, Staatsrechnung 2025, Band 1B",
      sourceUrl: "https://www.efv.admin.ch/finanzbericht",
      legal: "Art. 2 VStG",
      legalUrl: "https://www.fedlex.admin.ch/eli/cc/1966/371_385_384/de",
    }),
  ];

  const sources = sourceLines(rules);
  const legal = legalLines(rules);
  assert.equal((sources.match(/<a /g) || []).length, 2);
  assert.equal((legal.match(/<a /g) || []).length, 2);
  assert.match(sources, /href="https:\/\/www\.efv\.admin\.ch\/spez"/);
  assert.match(legal, /href="https:\/\/www\.fedlex\.admin\.ch\/eli\/cc\/1999\/404\/de"/);

  // Duplikate erscheinen nur einmal.
  assert.equal((sourceLines([rule(), rule()]).match(/<a /g) || []).length, 1);

  const html = bandTooltip(
    { binding: "Zweckbindung", purposeLabel: "AHV/IV", amount: 10, rules: [rule()] },
    100,
  );
  assert.match(html, /Quelle: <a /);
  assert.match(html, /Rechtsgrund: <a /);
});

test("FR-004 Band-Regeln: Bindungsart, Regeltext, Quelle, Rechtsgrund ohne Bandanteil", () => {
  const html = bandRulesTooltip({
    binding: "Zweckbindung",
    purposeLabel: "AHV/IV (Tabaksteuer)",
    rules: [rule()],
  });
  assert.match(html, /Zweckbindung: AHV\/IV \(Tabaksteuer\)/);
  assert.match(html, /100 % der Tabaksteuer an die AHV\/IV/);
  assert.match(html, /Quelle: <a /);
  assert.match(html, /Rechtsgrund: <a /);
  assert.ok(!html.includes("der Einnahmen"), "kein Anteil");
});
