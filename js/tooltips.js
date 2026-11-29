/**
 * Reine HTML-Bausteine der Tooltip-Schicht (FR-004, ADR-0001).
 * Kein DOM-Zugriff: die Bausteine liefern Markup, das Overlay aus #1.5 setzt es.
 * Jede datengetriebene Zeichenfolge läuft durch esc(); die Wortlaute kommen aus
 * strings.js, die Zahlen aus format.js.
 */
import { mio } from "./format.js";
import { STRINGS } from "./strings.js";

const ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Maskiert HTML-Sonderzeichen in Texten und Attributwerten.
 * @param {unknown} value
 * @returns {string}
 */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ESCAPES[character]);
}

/** @param {string} text */
function bold(text) {
  return `<b>${esc(text)}</b>`;
}

/** @param {string} text */
function muted(text) {
  return `<span class="tip__muted">${esc(text)}</span>`;
}

/** @param {string} html */
function small(html) {
  return `<span class="tip__small">${html}</span>`;
}

/**
 * Eindeutige Quellen- oder Rechtsgrund-Verweise, je Quelle eine Zeile.
 * @param {Array<Record<string, unknown>>} rules
 * @param {string} labelKey
 * @param {string} urlKey
 * @returns {string}
 */
function uniqueRefs(rules, labelKey, urlKey) {
  const seen = new Set();
  const lines = [];
  for (const rule of rules) {
    const label = rule && rule[labelKey] ? String(rule[labelKey]) : "";
    if (!label || seen.has(label)) continue;
    seen.add(label);
    const url = rule[urlKey];
    lines.push(
      url
        ? `<a class="tip__ref" href="${esc(url)}" target="_blank" rel="noopener" title="${esc(url)}" style="color:inherit;text-decoration:none">${esc(label)}</a>`
        : esc(label),
    );
  }
  return lines.join("<br>");
}

/**
 * Quellenangaben der Zweckbindungsregeln (C-008).
 * @param {Array<Record<string, unknown>>} rules
 * @returns {string}
 */
export function sourceLines(rules) {
  return uniqueRefs(Array.isArray(rules) ? rules : [], "source", "sourceUrl");
}

/**
 * Rechtsgrundangaben der Zweckbindungsregeln.
 * @param {Array<Record<string, unknown>>} rules
 * @returns {string}
 */
export function legalLines(rules) {
  return uniqueRefs(Array.isArray(rules) ? rules : [], "legal", "legalUrl");
}

/**
 * Tooltip eines Knotens: Name, Betrag, Anteil am Seiten-Total; bei gebundenen
 * Einnahmen zusätzlich Zweckbindung, Betrag, Quelle und Rechtsgrund (FR-004).
 * @param {Record<string, any>} node
 * @param {typeof STRINGS} [strings]
 * @returns {string}
 */
export function nodeTooltip(node, strings = STRINGS) {
  if (!node) return "";
  const lines = [];
  const name = node.disp || node.name;
  if (name) lines.push(bold(name));

  if (Number.isFinite(node.value)) {
    lines.push(esc(mio(node.value)));
    if (Number.isFinite(node.total)) {
      lines.push(muted(strings.tooltip.share(node.value, node.total, node.kind)));
    }
  }

  if (node.kind === "bund" && Number.isFinite(node.income)) {
    lines.push(muted(strings.tooltip.bund(node.income, node.expenses, node.earmarked)));
    lines.push(muted(strings.tooltip.back));
  }

  const rules = Array.isArray(node.earmarkRules) ? node.earmarkRules : [];
  if (rules.length) {
    const items = rules.map((rule) =>
      strings.tooltip.earmarkItem(rule.amount, rule.purposeLabel || rule.purpose || ""),
    );
    lines.push(muted(strings.tooltip.earmarked(items.join(", "))));
    lines.push(small(`${esc(strings.tooltip.source)}: ${sourceLines(rules)}`));
  }

  if (node.residual) lines.push(muted(strings.tooltip.residual));
  if (node.note) lines.push(muted(node.note));
  if (node.hasChildren) lines.push(muted(strings.tooltip.focus));

  return lines.join("<br>");
}

/**
 * Tooltip eines Zweckbindungs-Bands: Bindungsart, Zweck, Betrag, Anteil je Regel
 * und die Quellen (FR-004, FR-005).
 * @param {Record<string, any>} band
 * @param {number} incomeTotal Einnahmen-Total des Haushalts
 * @param {typeof STRINGS} [strings]
 * @returns {string}
 */
export function bandTooltip(band, incomeTotal, strings = STRINGS) {
  if (!band) return "";
  const rules = Array.isArray(band.rules) ? band.rules : [];
  const lines = [bold(strings.tooltip.band(band.binding || "", band.purposeLabel || band.purpose || ""))];

  if (Number.isFinite(band.amount)) {
    lines.push(esc(strings.tooltip.bandShare(band.amount, incomeTotal)));
  }

  for (const rule of rules) {
    lines.push(muted(strings.tooltip.rule(rule.base || "", rule.amount, rule.baseValue, rule.rule || "")));
  }

  if (rules.length) {
    lines.push(small(`${esc(strings.tooltip.source)}: ${sourceLines(rules)}`));
    const legal = legalLines(rules);
    if (legal) lines.push(small(`${esc(strings.tooltip.legal)}: ${legal}`));
  }

  return lines.join("<br>");
}

/**
 * Tooltip eines Flusses: bei Bändern der Band-Tooltip, sonst Quelle → Ziel.
 * @param {Record<string, any>} link
 * @param {number} incomeTotal
 * @param {typeof STRINGS} [strings]
 * @returns {string}
 */
export function edgeTooltip(link, incomeTotal, strings = STRINGS) {
  if (!link) return "";
  if (link.band) return bandTooltip(link.band, incomeTotal, strings);
  const lines = [];
  if (link.source && link.target) {
    lines.push(muted(strings.tooltip.link(link.source, link.target)));
  }
  if (Number.isFinite(link.value)) lines.push(esc(mio(link.value)));
  return lines.join("<br>");
}
