# ADR-0002: Zweckbindungsregeln werden im Build-Skript kuratiert, nicht aus der CSV abgeleitet

**Status:** Accepted
**Date:** 2026-11-29
**Requirements:** C-002, C-003, FR-012, NFR-002

## Context

C-003 stellt fest: Die Zweckbindungsbeträge stehen nicht in der EFV-OGD-CSV; sie liegen in
den EFV-Publikationen (SPEZ, Finanzbericht Band 1B, Botschaft). FR-005 verlangt gleichwohl
Bänder mit belegbarem Betrag, Bindungsart, Rechtsgrund und Quelle — FR-012 daher die Vorgabe,
die Regeln im Build-Skript zu pflegen und gegen die CSV prüfen zu lassen. Die
Doppelzähl-Fälle (BIF-/NAF-Zeilen, Kantonsanteil Mineralölsteuer) machen eine naive
Ableitung zusätzlich gefährlich. FR-011 und der Refresh-Rhythmus (FR-013, NFR-002)
verlangen, dass veraltete Namen früh und hart erkannt werden.

## Decision

Die 20 Bandregeln der Staatsrechnung 2025 (14 recherchierte gemäss docs/earmarks.md plus
5 bestätigte Prototyp-Regeln) stehen als kuratierte Datentabelle in scripts/build_data.py.
Je Regel: Einnahme, von der das Band abzweigt (Feldname `anchor`), Basis-CSV-Zeile, Betrag, Bindungsart,
Regeltext, Zweck-Feld (`purposeLabel`), Ziel als «Gruppe › Kind», Quelle mit URL, Rechtsgrund mit URL.
Der Build prüft hart: jede Basis-CSV-Zeile, jede Einnahme, von der ein Band abzweigt, und jedes Ziel muss in den
aus der CSV gebauten Bäumen existieren — Abbruch statt stiller Weglassung. Fussnoten-Daten
(kleine Zweckbindungen < 100 Mio., Serafe off-budget, MWST-Offenheit 50 Mio.,
null eingelegte Mineralölsteuer-Grundsteuer) werden alongside kuratiert und mitgeliefert.

## Consequences

- Einfacher: jedes Band ist zitierbar (FR-004-Tooltips); Doppelzähl-Regeln sind konstruktiv
  erfüllt, weil Regeln nur Steuer-Zeilen referenzieren; der Build-Gate erkennt beim Refresh
  umbenannte CSV-Zeilen früh und hart (z. B. «CO₂-Abgabe» tiefgestellt).
- Schwerer: jeder Refresh (März/August) braucht eine kuratierte Prüfrunde gegen die neuen
  EFV-Publikationen — im 14-Tage-Budget von NFR-002 enthalten; Beträge sind handgeführt und
  können von CSV-Kontrolltotalen abweichen (Offenheiten werden ausgewiesen, nicht weggebucht,
  siehe MWST-Vermerk).
- **Alternatives considered:** Ableitung aus der CSV (unmöglich — die Daten fehlen in der
  CSV, C-003); Bänder weglassen (verletzt FR-005); Regeln im Frontend hardkodieren (verstösst
  gegen FR-009s einzelnes Datensartefakt und umgeht die Build-Prüfung aus FR-011/FR-012).
