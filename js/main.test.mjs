/**
 * Tests der Fokus-Verdrahtung (#7 / [#1.6]) und der Legende/Fussnoten (#8 /
 * [#1.7]) — FR-005, FR-006, FR-007, FR-012. Testdesign: QA-Kommentare auf
 * Issue #7 (TC-7.1) und Issue #8 (TC-8.1, TC-8.3-Berechnung, TC-8.5); die
 * End-to-End-Fälle laufen headless in tests/acceptance/labels.test.mjs.
 * Reine Berechnung, kein DOM, `node --test`.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  applyOpenness,
  createFocusState,
  describeFocus,
  describeLegend,
  describeNotes,
  describeOriginNote,
} from "./main.js";
import { STRINGS } from "./strings.js";
import { bandTooltip } from "./tooltips.js";

test("TC-7.1 (FR-006) Fokus-Zustandsmaschine: Einstieg, eine Ebene, Rückweg", () => {
  const states = [];
  const focus = createFocusState((state) => states.push(state));

  assert.equal(focus.focus, null);

  const entered = focus.enter("expense", "Soziale Wohlfahrt", {
    value: 30033.7,
    total: 87569.9,
  });
  assert.deepEqual(entered, {
    side: "expense",
    name: "Soziale Wohlfahrt",
    value: 30033.7,
    total: 87569.9,
  });
  assert.equal(focus.focus, entered);
  assert.equal(states.length, 1);
  assert.equal(states[0], entered);

  // Eine Ebene tief: ein zweiter Einstieg ersetzt den laufenden Fokus nicht.
  const locked = focus.enter("income", "Mehrwertsteuer", { value: 1, total: 2 });
  assert.equal(locked, entered);
  assert.equal(focus.focus.name, "Soziale Wohlfahrt");
  assert.equal(states.length, 1);

  assert.equal(focus.leave(), null);
  assert.equal(focus.focus, null);
  assert.equal(states.length, 2);
  assert.equal(states[1], null);

  // Wiederholtes Verlassen emittiert nicht erneut.
  assert.equal(focus.leave(), null);
  assert.equal(states.length, 2);

  // Nach dem Rückweg ist ein neuer Einstieg möglich.
  focus.enter("income", "Mehrwertsteuer", { value: 20882.8, total: 87829.2 });
  assert.equal(focus.focus.side, "income");
  assert.equal(states.length, 3);
});

test("TC-7.1/7.3 (FR-006, FR-007) Brotkrume und Hinweis je Modus", () => {
  const overview = describeFocus(null);
  assert.equal(overview.crumb, "Ebene 1 · Aufgabengebiete und Einnahmearten");
  assert.equal(overview.hint, "Klick auf eine Einnahme oder Ausgabe = Fokus");
  assert.equal(overview.backHidden, true);

  const expense = describeFocus({
    side: "expense",
    name: "Soziale Wohlfahrt",
    value: 30033.7,
    total: 87569.9,
  });
  assert.equal(
    expense.crumb,
    "Ausgaben › Soziale Wohlfahrt · Ausschnitt 30'034 von 87'570 · 34.3 %",
  );
  assert.equal(expense.hint, "Klick auf den Knoten = zurück");
  assert.equal(expense.backHidden, false);

  const income = describeFocus({
    side: "income",
    name: "Mehrwertsteuer",
    value: 20882.8,
    total: 87829.2,
  });
  assert.equal(
    income.crumb,
    "Einnahmen › Mehrwertsteuer · Ausschnitt 20'883 von 87'829 · 23.8 %",
  );
  assert.equal(income.hint, "Klick auf den Knoten = zurück");

  // Ohne Betrag/Total bleibt die Ausschnitt-Angabe weg (keine erfundenen Werte).
  const bare = describeFocus({ side: "expense", name: "Verkehr" });
  assert.equal(bare.crumb, "Ausgaben › Verkehr");
});

test("TC-U4 (FR-015) Herkunfts-Hinweis: Text und Sichtbarkeit ohne DOM", () => {
  const origin = {
    mwst: { dataYear: 2024, source: "ESTV-MWST-Statistik", sourceUrl: "https://example.org/estv" },
    dbst: {
      dataYear: 2024,
      source: "BFS-VGR-Produktionskonto",
      sourceUrl: "https://example.org/bfs",
      method: "Schätzung",
    },
  };
  const income = { side: "income", name: "Mehrwertsteuer" };

  const visible = describeOriginNote(origin, income, true);
  assert.equal(visible.hidden, false);
  assert.equal(visible.text, STRINGS.originNote(2024, 2024));
  assert.match(visible.text, /ESTV-MWST-Statistik/);
  assert.match(visible.text, /BFS-VGR-Produktionskonto/);
  assert.match(visible.text, /Schätzung/);
  assert.match(visible.text, /Datenjahr 2024/);

  // Übersicht, Ausgaben-Fokus, Einnahme ohne Herkunft, fehlende Daten: verborgen.
  assert.equal(describeOriginNote(origin, null, true).hidden, true);
  assert.equal(
    describeOriginNote(origin, { side: "expense", name: "Verkehr" }, true).hidden,
    true,
  );
  assert.equal(
    describeOriginNote(origin, { side: "income", name: "Tabaksteuer" }, false).hidden,
    true,
  );
  // undefined (Fallback/Ausgaben-Fokus) und null verhalten sich gleich.
  assert.equal(describeOriginNote(undefined, income, true).hidden, true);
  assert.equal(describeOriginNote(null, income, true).hidden, true);
});

/** Fixture-BUDGET mit zwei Bändern (5 + 10), Einnahmen 100 (TC-8.1). */
function legendFixture() {
  return {
    meta: { year: 2025, label: "Staatsrechnung 2025", unit: "Mio. CHF" },
    totals: { income: 100, expenses: 100, saldo: 0 },
    earmarks: [
      { anchor: "Tabaksteuer", amount: 5 },
      { anchor: "Mehrwertsteuer", amount: 10 },
    ],
  };
}

test("TC-8.1 (FR-005) Legende: Gesamtbetrag, Anteil und Wortlaut aus strings.js", () => {
  const budget = legendFixture();
  const legend = describeLegend(budget);

  assert.equal(legend.total, 15);
  assert.equal(legend.income, 100);
  assert.equal(legend.share, "15.0 %");
  assert.equal(legend.text, STRINGS.legend(15, 100));
  assert.match(legend.text, /^15\.0 Mio\. CHF \(15\.0 % der Einnahmen\)/);
  assert.match(legend.text, /am Bundespool vorbei/);

  // Der deklarierte Gesamtbetrag der Datendatei hat Vorrang vor der Regelsumme.
  const declared = describeLegend({ ...budget, earmarksTotal: 20 });
  assert.equal(declared.total, 20);
  assert.match(declared.text, /20\.0 Mio\. CHF \(20\.0 % der Einnahmen\)/);
});

/** Fixture-Fussnoten mit allen vier Arten (TC-8.3). */
function notesFixture() {
  return {
    meta: { year: 2025, label: "Staatsrechnung 2025", unit: "Mio. CHF" },
    totals: { income: 100, expenses: 90, saldo: 10 },
    footnotes: [
      {
        kind: "smallPurposes",
        title: "Kleine Zweckbindungen unter 100 Mio. CHF",
        total: 7,
        items: [
          { purpose: "Abwasserabgabe", target: "Gewässerschutz", amount: 4 },
          { purpose: "Schlachtabgabe", target: "Viehabsatz", amount: 3 },
        ],
      },
      {
        kind: "offBudget",
        title: "Serafe (Radio- und Fernsehabgabe)",
        amount: 100,
        note: "Zweckgebunden, aber über Bilanzkonten ausserhalb der Erfolgsrechnung verbucht: kein Band.",
      },
      {
        kind: "openness",
        title: "MWST-Zweckbindungen",
        controlTotal: 200,
        components: 190,
        open: 10,
        note: "",
      },
      {
        kind: "zeroPaid",
        title: "Mineralölsteuer-Grundsteuer für den NAF",
        amount: 0,
        note: "Die 10 % waren rechtlich vorgesehen, sind aber null — aktuell nicht in den NAF eingelegt.",
      },
    ],
  };
}

test("TC-8.3 (FR-012) Fussnoten: vier Vermerke mit Werten aus BUDGET.footnotes", () => {
  const notes = describeNotes(notesFixture());

  assert.deepEqual(
    notes.map((note) => note.kind),
    ["smallPurposes", "offBudget", "openness", "zeroPaid"],
  );
  const [small, offBudget, openness, zero] = notes;

  assert.match(small.title, /Kleine Zweckbindungen/);
  assert.match(small.text, /2 Posten, zusammen 7\.0 Mio\. CHF/);
  assert.match(small.text, /Abwasserabgabe 4\.0 Mio\. CHF \(Gewässerschutz\)/);
  assert.match(small.text, /Schlachtabgabe 3\.0 Mio\. CHF \(Viehabsatz\)/);

  assert.match(offBudget.text, /^100\.0 Mio\. CHF/);
  assert.match(offBudget.text, /ausserhalb der Erfolgsrechnung/);
  assert.match(offBudget.text, /kein Band/);

  assert.match(openness.text, /Kontrolltotal 200\.0 Mio\. CHF/);
  assert.match(openness.text, /dargestellt 190\.0 Mio\. CHF/);
  assert.match(openness.text, /10\.0 Mio\. CHF bleiben offen ausgewiesen, nicht weggebucht/);

  assert.match(zero.text, /^2025: 0\.0 Mio\. CHF/);
  assert.match(zero.text, /nicht in den NAF eingelegt/);

  // Ohne Fussnoten bleibt der Block leer (Fokus/andere Datenstände).
  assert.deepEqual(describeNotes({}), []);
});

test("TC-8.5 (FR-012) MWST-Bänder nennen die Offenheit im Tooltip", () => {
  const budget = {
    totals: { income: 100, expenses: 90 },
    earmarks: [
      {
        anchor: "Mehrwertsteuer",
        base: "MWST (1,4 Pt.)",
        baseValue: 30,
        amount: 10,
        binding: "Zweckbindung",
        rule: "1,4 Punkte an die AHV",
        purpose: "AHV",
        purposeLabel: "AHV (MWST 1,4 Pt.)",
        source: "EFV, Spezialfinanzierungen 2025 (SPEZ)",
        sourceUrl: "https://example.org/spez",
        legal: "Art. 130 Abs. 3 BV",
        legalUrl: "https://example.org/bv",
      },
      {
        anchor: "Tabaksteuer",
        base: "Tabaksteuer",
        baseValue: 20,
        amount: 5,
        binding: "Zweckbindung",
        rule: "100 % an die AHV",
        purpose: "AHV",
        purposeLabel: "AHV (Tabaksteuer)",
        source: "EFV, Spezialfinanzierungen 2025 (SPEZ)",
        sourceUrl: "https://example.org/spez",
        legal: "Art. 112 Abs. 5 BV",
        legalUrl: "https://example.org/bv",
      },
    ],
    footnotes: [
      {
        kind: "openness",
        title: "MWST-Zweckbindungen",
        controlTotal: 200,
        components: 190,
        open: 10,
        note: "",
      },
    ],
  };

  const prepared = applyOpenness(budget);
  const mwst = prepared.earmarks.find((rule) => rule.anchor === "Mehrwertsteuer");
  const tabak = prepared.earmarks.find((rule) => rule.anchor === "Tabaksteuer");

  assert.match(mwst.rule, /Offen ausgewiesen: 10\.0 Mio\. CHF/);
  assert.match(mwst.rule, /Kontrolltotal 200\.0 Mio\. CHF/);
  assert.ok(!tabak.rule.includes("Offen ausgewiesen"), "Nicht-MWST-Band verändert");

  const html = bandTooltip(
    { binding: mwst.binding, purposeLabel: mwst.purposeLabel, amount: 10, rules: [mwst] },
    100,
  );
  assert.match(html, /Offen ausgewiesen: 10\.0 Mio\. CHF/);
  assert.match(html, /nicht weggebucht/);

  // Ohne Offenheits-Vermerk bleibt das Budget unverändert; das Original mutiert nie.
  const plain = { ...budget, footnotes: [] };
  assert.equal(applyOpenness(plain), plain);
  assert.equal(
    budget.earmarks.find((rule) => rule.anchor === "Mehrwertsteuer").rule,
    "1,4 Punkte an die AHV",
  );
});
