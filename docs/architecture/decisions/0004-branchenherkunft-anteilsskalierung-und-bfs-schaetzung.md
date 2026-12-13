# ADR-0004: Branchen-Herkunft der Einnahmen über Anteils-Skalierung, DBSt juristische Personen als gekennzeichnete BFS-Schätzung

**Status:** Accepted
**Date:** 2026-12-13
**Requirements:** C-002, C-003, FR-009, FR-015, FR-018, NFR-002

## Context

FR-015 (docs/requirements.md, «Einnahmen nach Herkunft») verlangt die Mehrwertsteuer
nach NOGA-Sektionen aus der ESTV-MWST-Statistik und die direkte Bundessteuer nach
natürlichen/juristischen Personen; die juristischen Personen sind «als kuratierte
Schätzung» nach Wirtschaftszweig aufzuschlüsseln (FR-018). Das ist ein bewusster
Benutzerentscheid vom 13.12.2026 gegen die PM-Empfehlung, nachdem verifiziert war,
dass keine offizielle Branchenstatistik der DBSt juristischer Personen existiert
(ESTV-Kennzahlen, Steuerjahr 2022: ausschliesslich kantonale Blätter). C-002 erlaubt
seit Issue #12 zwei Ergänzungsquellen als dokumentierte Auszüge im Build
(ESTV-MWST-Statistik, offizielle BFS-Statistik), C-003 hält fest, dass diese Beträge
nicht in der EFV-OGD-CSV stehen — dasselbe Kuratierungs-Problem wie bei den
Zweckbindungen (ADR-0002). Beide Statistiken tragen ein anderes Datenjahr als die
Staatsrechnung (derzeit 2024 zu 2025); NFR-002 verlangt, dass die Datenjahre in der
Seite benannt werden. Das Sankey verlangt Summenkonsistenz: Die Herkunfts-Kinder
müssen exakt den Steuerwert der Staatsrechnung teilen, sonst bricht die Flussrechnung.

## Decision

Die Herkunfts-Kinder je Steuerart werden über **Anteils-Skalierung** erzeugt, nicht
über Rohbeträge der Statistikjahre: Die MWST-Kinder sind Netto-Steuerforderungs-Anteile
je NOGA-Abschnitt aus der ESTV-MWST-Statistik (Blatt «T 4.1», Stufe Abschnitt,
Datenjahr 2024), multipliziert mit dem MWST-Wert der Staatsrechnung. Die DBSt-Kinder
sind die natürlichen Personen aus der CSV-Level-5-Zeile (offiziell) plus die
juristischen Personen je Branche als Bruttowertschöpfungs-Anteile des BFS-VGR-
Produktionskontos nach Branchen (Datenjahr 2024, nach dokumentierten Ausschlüssen
renormalisiert), multipliziert mit dem jur-Basiswert. Branchen unter 100 Mio. CHF
laufen als «Übrige Branchen» zusammen (Analogon zur FR-012-Fussnoten-Logik).

Die Wortwahl «offizielle BFS-Unternehmensstatistik» in FR-018 und C-002 ist konkret
das **BFS-VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten)**, nicht
STATENT: STATENT erhebt Unternehmensbestand und Beschäftigte, aber keine
Wertschöpfung — ein schwächerer Gewinn-Proxy, der die Verteilung einer Gewinnsteuer
verzerrt und finanzlastige Branchen untergewichtet. Die VGR-Wertschöpfung enthält
den Finanzsektor und ist die übliche offizielle Wirtschaftsgewichtung.

Die Schätzung bleibt im Diagramm jederzeit als solche erkennbar, dreistufig
(FR-015: «ausdrücklich als «Schätzung» ... gekennzeichnet»): ein «≈»-Marker an jeder
Schätzungs-Bezeichnung, Tooltips mit Quelle und Datenjahr je Herkunfts-Eintrag und
eine Hinweiszeile (`#origin-note`, nur im Einnahmen-Fokus sichtbar) mit beiden
Datenjahren; Schätzungs-Kanten tragen eine eigene Palette-Farbe mit
NFR-006-Kontrastg ate.

Beide Tabellen leben als kuratierte Konstanten im Build-Skript (Muster ADR-0002) mit
harten Pforten: Anteilssummen 100 %, Existenz der CSV-Level-5-Zeilen
(FR-012(a)-Analogon), Kinder-Summe = Steuerwert (Toleranz FR-011). Methode, Werte,
Datenjahre und Quellen stehen in `docs/branchen.md` (Neuanlage nach dem Muster von
`docs/earmarks.md`). Die Herkunft erscheint ausschliesslich als Unterebene im
Einnahmen-Fokus (`buildIncomeFocus`); Übersicht und Ausgaben-Fokus (FR-008) bleiben
unberührt.

## Consequences

- Einfacher: Summenkonsistenz ist konstruktiv gegeben (Kinder-Summe = Steuerwert);
  das abweichende Datenjahr ist im Diagramm benannt statt versteckt; die Schätzung
  ist je Eintrag belegbar (Quelle, Methode, Datenjahr); der Refresh (FR-013,
  NFR-002) prüft ESTV- und BFS-Publikationen gegen `docs/branchen.md`.
- Schwerer: zwei weitere kuratierte Tabellen im Refresh-Zyklus; die DBst-Branchen-
  zahlen bleiben eine Approximation (Wertschöpfung ≠ steuerbarer Gewinn) — die
  dreistufige Kennzeichnung ist Pflicht, nicht Dekoration; VGR-Branchenaggregate
  brauchen eine dokumentierte NOGA-Zuordnung und begründete Ausschlüsse; `meta.origin`
  führt ein zweites und drittes Datenjahr im Datensatz.
- **Alternatives considered:** keine Branchen-Herkunft zeigen, nur die offiziellen
  MWST-Anteile (verworfen — Benutzerentscheid 13.12.2026 für die gekennzeichnete
  Schätzung, FR-018); Rohbeträge der Statistikjahre statt Anteils-Skalierung
  (verwirft die Summenkonsistenz und mischt Datenjahre in einer Fläche);
  STATENT-Beschäftigten- oder Bestandsschlüssel (kein Wertschöpfungs-Mass,
  schwächster Gewinn-Proxy); Schätzung im Frontend statt im Build (umgeht die
  Pforten aus FR-011/FR-018 — dieselbe Begründung wie ADR-0002 gegen
  Frontend-Hardkodierung).
