/**
 * Tests der Fokus-Verdrahtung (#7 / [#1.6]) — FR-006, FR-007.
 * Testdesign: QA-Kommentar auf Issue #7 (TC-7.1); die End-to-End-Fälle
 * (TC-7.2…TC-7.7) laufen headless in tests/acceptance/focus.test.mjs.
 * Reiner Zustandsautomat, kein DOM, `node --test`.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { createFocusState, describeFocus } from "./main.js";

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
  assert.equal(overview.hint, "Klick auf einen Knoten = Fokus");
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
  assert.equal(expense.hint, "Klick auf den Mittelknoten = zurück");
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
  assert.equal(income.hint, "Klick auf den Mittelknoten = zurück");

  // Ohne Betrag/Total bleibt die Ausschnitt-Angabe weg (keine erfundenen Werte).
  const bare = describeFocus({ side: "expense", name: "Verkehr" });
  assert.equal(bare.crumb, "Ausgaben › Verkehr");
});
