/**
 * Schweizer Zahlenformat (FR-002): Apostroph als Tausendertrenner, Punkt als
 * Dezimaltrenner, Rundung auf 0.1; ab 1000 Mio. kompakt in Mrd.; Prozent und
 * Kürzung. Reines Modul ohne DOM, damit `node --test` es ohne Dependencies
 * laden kann (C-004).
 */

const APOSTROPHE = "'";
const EPSILON = Number.EPSILON;

/**
 * Rundet auf die gewünschte Anzahl Nachkommastellen und behält das Vorzeichen.
 * @param {number} value
 * @param {number} decimals
 * @returns {{negative: boolean, magnitude: string}}
 */
function fixed(value, decimals) {
  const number = Number(value);
  const safe = Number.isFinite(number) ? number : 0;
  const factor = 10 ** decimals;
  const scaled = Math.round((safe + Math.sign(safe) * EPSILON) * factor) / factor;
  return { negative: scaled < 0, magnitude: Math.abs(scaled).toFixed(decimals) };
}

/**
 * Rundet auf eine Nachkommastelle (Vermeidet -0).
 * @param {number} value
 * @returns {number}
 */
export function round1(value) {
  const { negative, magnitude } = fixed(value, 1);
  return Number(magnitude) * (negative ? -1 : 1);
}

/**
 * Gruppiert mit Apostroph: 87829.2 → "87'829.2".
 * @param {number} value
 * @param {number} [decimals] Nachkommastellen, Standard 1
 * @returns {string}
 */
export function group(value, decimals = 1) {
  const { negative, magnitude } = fixed(value, decimals);
  const [integer, fraction] = magnitude.split(".");
  let grouped = "";
  for (let index = 0; index < integer.length; index += 1) {
    if (index > 0 && (integer.length - index) % 3 === 0) grouped += APOSTROPHE;
    grouped += integer[index];
  }
  return (negative ? "-" : "") + grouped + (fraction === undefined ? "" : "." + fraction);
}

/**
 * Betrag in Mio. CHF: 87829.2 → "87'829.2 Mio. CHF".
 * @param {number} value
 * @param {number} [decimals]
 * @returns {string}
 */
export function mio(value, decimals = 1) {
  return group(value, decimals) + " Mio. CHF";
}

/**
 * Kompakter Betrag für Labels: 15420.7 → "15.4 Mrd.", 982.3 → "982.3 Mio.".
 * Der Schwellwert greift nach der Rundung auf 0.1.
 * @param {number} value
 * @param {number} [decimals]
 * @returns {string}
 */
export function amount(value, decimals = 1) {
  const rounded = round1(value);
  if (Math.abs(rounded) >= 1000) return group(rounded / 1000, decimals) + " Mrd.";
  return group(rounded, decimals) + " Mio.";
}

/**
 * Vorzeichenbehafteter Betrag: 259.3 → "+259.3", -259.3 → "-259.3".
 * @param {number} value
 * @param {number} [decimals]
 * @returns {string}
 */
export function signed(value, decimals = 1) {
  const rounded = round1(value);
  const sign = rounded > 0 ? "+" : rounded < 0 ? "-" : "";
  return sign + group(Math.abs(rounded), decimals);
}

/**
 * Vorzeichenbehafteter Betrag mit Einheit: 259.3 → "+259.3 Mio. CHF".
 * @param {number} value
 * @returns {string}
 */
export function signedMio(value) {
  return signed(value) + " Mio. CHF";
}

/**
 * Prozentwert mit einer Nachkommastelle und Leerzeichen: 34.3 → "34.3 %".
 * Mit zwei Argumenten wird der Anteil berechnet: (30034, 87570) → "34.3 %".
 * @param {number} value Prozentwert oder Zähler
 * @param {number} [whole] Nenner; fehlt er, ist value bereits der Prozentwert
 * @returns {string}
 */
export function percent(value, whole) {
  let share = Number(value);
  if (whole !== undefined && whole !== null) {
    share = Number(whole) === 0 ? 0 : (Number(value) / Number(whole)) * 100;
  }
  return round1(share).toFixed(1) + " %";
}

/**
 * Kürzt auf höchstens max Zeichen und setzt ein Auslassungszeichen.
 * @param {string} text
 * @param {number} max
 * @returns {string}
 */
export function truncate(text, max) {
  const value = String(text ?? "");
  if (!Number.isFinite(max) || max <= 0) return "";
  return value.length > max ? value.slice(0, Math.max(0, max - 1)) + "…" : value;
}
