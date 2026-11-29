/**
 * Tests des Zahlenformats (#2 / [#1.1]) — FR-002.
 * Testdesign: QA-Kommentar auf Issue #2 (TC-2.1). Kein Shipped-Data;
 * `node --test`, keine Dependencies (C-004).
 *
 * TC-2.1 pinnt die genannten Formen; die Kontrakt-Lücken des Designs
 * (negativer Saldo, Mio./Mrd.-Schwelle) sind in format.js festgelegt und
 * werden hier mitgepinnt.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { amount, group, mio, percent, round1, signed, signedMio } from "./format.js";

test("TC-2.1 (FR-002) Tausendergruppierung mit Apostroph", () => {
  assert.equal(group(87829.2), "87'829.2");
  assert.equal(group(87569.9), "87'569.9");
  assert.equal(group(1234567.8), "1'234'567.8");
});

test("TC-2.1 (FR-002) Saldo mit Vorzeichen", () => {
  assert.equal(signed(259.3), "+259.3");
  assert.equal(signed(-259.3), "-259.3");
  assert.equal(signed(0), "0.0");
});

test("TC-2.1 (FR-002) Anteil in Prozent", () => {
  assert.equal(percent(34.3), "34.3 %");
  assert.equal(percent(68.6, 200), "34.3 %");
  assert.equal(percent(0, 0), "0.0 %");
});

test("TC-2.1 (FR-002) Rundung auf 0.1", () => {
  assert.equal(round1(34.25), 34.3);
  assert.equal(group(87829.24), "87'829.2");
  assert.equal(signed(-0.04), "0.0");
});

test("TC-2.1 (FR-002) Mio.-Betrag mit Einheit", () => {
  assert.equal(mio(87829.2), "87'829.2 Mio. CHF");
  assert.equal(signedMio(259.3), "+259.3 Mio. CHF");
});

test("TC-2.1 (FR-002) Mio./Mrd.-Schwelle nach Rundung", () => {
  assert.equal(amount(15420.7), "15.4 Mrd.");
  assert.equal(amount(982.3), "982.3 Mio.");
  assert.equal(amount(999.96), "1.0 Mrd.");
});
