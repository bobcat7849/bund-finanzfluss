# ADR-0001: ECharts rendert die Flüsse, alle Bezeichnungen und Tooltips laufen über ein HTML-Overlay

**Status:** Accepted
**Date:** 2026-11-29
**Requirements:** C-004, C-005, NFR-005, NFR-007

## Context

C-004 schreibt Apache ECharts per CDN ohne Build-Step vor; C-005 schreibt vor, dass
Label-Platzierung, Klick und Tooltips über eine HTML-Schicht über der Canvas laufen,
weil ECharts Sankey-Labels als Canvas-Text nur in Kantenmitte platziert. Die Anforderungen
FR-003 (eine Bezeichnungs-Spalte am linken Rand, je Band eine Bezeichnung am eigenen Band verankert, Ausgaben-Bezeichnungen linksbündig),
FR-004 (Tooltip auf jeder Bezeichnung) und NFR-005 (Text bei 200 % Zoom lesbar) sind mit den
ECharts-eigenen Label-Mechanismen nicht erreichbar. Der validierte Prototyp (Variante A,
Branch prototype/sankey-ui) hat das Overlay-Muster bereits demonstriert.

## Decision

ECharts (per CDN, Version exakt gepinnt, derzeit 5.5.1) rendert ausschliesslich Diagramm-Elemente,
Flüsse und Geometrie. Sämtliche Beschriftung — Einnahmen-Spalte, Band-Bezeichnungen, Ausgaben-Bezeichnungen —
sowie alle Tooltips und Klick-Ziele der Bezeichnungen leben in einer HTML-Overlay-Schicht (`js/labels.js`,
`js/tooltips.js`), die ihre Positionen aus der berechneten ECharts-Layout-Geometrie ableitet
(`finished`-Event, `getGraph()`, `getItemLayout`, `layoutInfo`). Einziger Canvas-Klick:
der zentrale Bund-Knoten als «zurück»-Ziel des Fokus-Modus (FR-006). Die Interaktion wird
Overlay-first geführt; der Canvas liefert Geometrie und Fluss-Darstellung. Fällt das CDN aus,
bleiben die statischen Kopfzahlen, Legende und Fusszeile sichtbar (NFR-007).

## Consequences

- Einfacher: volle HTML-Kontrolle über Text (Zoom-Lesbarkeit, Kontrast nach NFR-006,
  Tooltips nach FR-004), kein eigener Renderer, kein Layout-Neubau.
- Schwerer: Kopplung an ECharts-interne Layout-APIs, die nicht Teil der öffentlichen
  Vertragsoberfläche sind — die Version wird gepinnt; Upgrades nur mit Overlay-Regression
  (Platzierung nach Resize/Fokuswechsel). Overlay-Code muss nach jedem `setOption`
  neu platzieren (requestAnimationFrame).
- **Alternatives considered:** d3-sankey oder eigener SVG-Renderer (volle Kontrolle über
  Layout-API, aber Neubau von Kurven, Justify-Layout, Resize, Emphasis und Tooltip-Logik,
  Aufwand übersteigt den Nutzen für eine statische Content-Seite; C-004 fixiert zudem
  ECharts); ECharts-native Labels (Canvas-Text, Platzierung nur in Kantenmitte, keine
  Spalten-Anordnung, zoom-kritisch — durch C-005 ausgeschlossen).
