# Branchen-Herkunft der Einnahmen – MWST 2024 und DBSt-Schlüssel 2024

Datenbasis für FR-015 (MWST nach Wirtschaftszweig) und FR-018 (geschätzte
Verteilung der direkten Bundessteuer juristischer Personen): kuratierte Auszüge
im Build-Skript (`scripts/build_data.py`). Bezugsdatum 13.12.2026; alle Werte
Mio. CHF. Die Kinder im Diagramm sind Anteile × Steuerwert der Staatsrechnung
(Anteils-Skalierung, ADR-0004), nicht Rohbeträge der Statistikjahre.

## MWST nach NOGA-Abschnitten (ESTV, Datenjahr 2024)

Quelle: ESTV, «Die Mehrwertsteuer in der Schweiz 2024» (MWST-Statistik),
Blatt «T 4.1 – Gliederung nach Wirtschaftszweigen», Stufe Abschnitt, Spalte
Netto-Steuerforderung, publiziert 21.09.2026,
[XLSX](https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx).
Total Netto-Steuerforderung 26'495.8. Anteil = Abschnitt ÷ Total × 100; die
Anteile stehen auf 6 Stellen in `MWST_SECTIONS`. Die Kinder unter
«Mehrwertsteuer» sind Anteil × 27'618.1 (Staatsrechnung 2025); Branchen unter
100 Mio. CHF laufen als «Übrige Branchen» zusammen.

| Abschnitt | Bezeichnung (ESTV) | Netto-Steuerforderung 2024 | Anteil % |
|---|---|---|---|
| A | LAND- UND FORSTWIRTSCHAFT, FISCHEREI | 107.277 | 0.404881 |
| B | BERGBAU UND GEWINNUNG VON STEINEN UND ERDEN | 55.197 | 0.208325 |
| C | VERARBEITENDES GEWERBE/HERSTELLUNG VON WAREN | 2'652.829 | 10.012260 |
| D | ENERGIEVERSORGUNG | 1'223.983 | 4.619534 |
| E | WASSERVERSORGUNG; ABWASSER- UND ABFALLENTSORGUNG UND BESEITIGUNG VON UMWELTVERSCHMUTZUNGEN | 277.617 | 1.047778 |
| F | BAUGEWERBE/BAU | 3'230.920 | 12.194082 |
| G | HANDEL; INSTANDHALTUNG UND REPARATUR VON MOTORFAHRZEUGE | 5'334.026 | 20.131587 |
| H | VERKEHR UND LAGEREI | 1'089.925 | 4.113577 |
| I | GASTGEWERBE/BEHERBERGUNG UND GASTRONOMIE | 1'042.794 | 3.935695 |
| J | INFORMATION UND KOMMUNIKATION | 2'766.923 | 10.442873 |
| K | ERBRINGUNG VON FINANZ- UND VERSICHERUNGSDIENSTLEISTUNGEN | 1'343.560 | 5.070839 |
| L | GRUNDSTÜCKS- UND WOHNUNGSWESEN | 718.793 | 2.712854 |
| M | ERBRINGUNG VON FREIBERUFLICHEN, WISSENSCHAFTLICHEN UND TECHNISCHEN DIENSTLEISTUNGEN | 3'651.489 | 13.781386 |
| N | ERBRINGUNG VON SONSTIGEN WIRTSCHAFTLICHEN DIENSTLEISTUNGEN | 1'934.489 | 7.301114 |
| O | ÖFFENTLICHE VERWALTUNG, VERTEIDIGUNG; SOZIALVERSICHERUNG | 70.645 | 0.266626 |
| P | ERZIEHUNG UND UNTERRICHT | 119.494 | 0.450992 |
| Q | GESUNDHEITS- UND SOZIALWESEN | 215.674 | 0.813991 |
| R | KUNST, UNTERHALTUNG UND ERHOLUNG | 272.833 | 1.029720 |
| S | ERBRINGUNG VON SONSTIGEN DIENSTLEISTUNGEN | 386.128 | 1.457316 |
| T | PRIVATE HAUSHALTE MIT HAUSPERSONAL; HERSTELLUNG VON WAREN UND ERBRINGUNG VON DIENSTLEISTUNGEN DURCH PRIVATE HAUSHALTE FÜR DEN EIGENBEDARF OHNE AUSGEPRÄGTEN SCHWERPUNKT | 0.000 | 0.000000 |
| U | EXTERRITORIALE ORGANISATIONEN UND KÖRPERSCHAFTEN | 0.000 | 0.000000 |
| Z | DIVERSES | 1.210 | 0.004568 |

Abschnitte T und U haben keine Netto-Steuerforderung (0 Mio.) und laufen über
die Zusammenfassung in «Übrige Branchen»; Z ist kein NOGA-Abschnitt, sondern
die ESTV-Restkategorie.

## DBSt juristische Personen: Verteilungsschlüssel (BFS-VGR, Datenjahr 2024)

Quelle: BFS, Volkswirtschaftliche Gesamtrechnung, «Produktionskonto nach
Branchen (aggregiert nach Abschnitten)», Bruttowertschöpfung (BWS) 2024,
BFS-Tabelle je-d-04.02.03.02 zum Diagramm gr-d-04.02.03.01-iwm, publiziert
25.08.2026,
[XLSX](https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master).
Die Ausgabe deckt den Zeitraum 1995–2025; der Schlüssel zieht bewusst das
Datenjahr 2024 (nicht 2025), analog zum MWST-Datenjahr, damit beide
Branchen-Herkünfte der Staatsrechnung 2025 dasselbe Datenjahr tragen und der
Refresh-Abgleich gegen diese Doc eindeutig bleibt (NFR-002).
Total BWS 839'351.1. Die Zeilen sind die NOGA-Abschnitte; im BFS-Blatt sind C
und K in Unterzeilen (19_20_21 / 10-18_22-33 bzw. 64 / 65 / 66) getrennt und
hier zu C und K summiert. `DBST_KEY` führt die Rohanteile an der totalen BWS;
`share` = BWS ÷ 839'351.1 × 100 (6 Stellen).

**Ausschlüsse (keine nennenswerte DBSt-jur-Zahlerbasis):**

- **O Öffentliche Verwaltung, Verteidigung; Sozialversicherung** (Rohanteil
  6.553101 %): Bund, Kantone, Gemeinden sowie Sozialversicherungs- und
  Fürsorgeeinrichtungen sind nach DBG Art. 56 von der direkten Bundessteuer
  befreit. Steuerpflichtige bundesnahe Unternehmen werden über ihre
  wirtschaftliche Tätigkeit anderen Abschnitten zugeordnet, nicht über O.
- **T Private Haushalte als Arbeitgeber und Hersteller von Waren**
  (0.303728 %): keine juristischen Personen, keine DBSt-Pflicht.

Die übrigen 18 Abschnitte werden auf 100 % renormalisiert: Schlüssel =
Rohanteil ÷ 93.1432 % × 100 (Nenner 781'798.2). Der Schlüssel ergibt vor
Renormalisierung 93.1432 % (Ausschlüsse), nach Renormalisierung 100 %. Der Build prüft doppelte
Branchennamen, die Rohsumme 100 % (Volkswirtschaft vollständig abgedeckt) und
die Schlüsselsumme 100 % nach Renormalisierung.

| Abschnitt | Bezeichnung (BFS) | BWS 2024 | Rohanteil % | Schlüssel % |
|---|---|---|---|---|
| A | Landwirtschaft, Forstwirtschaft und Fischerei | 5'053.834 | 0.602112 | 0.6464 |
| B | Bergbau und Gewinnung von Steinen und Erden | 763.459 | 0.090958 | 0.0977 |
| C | Verarbeitendes Gewerbe/Herstellung von Waren | 163'737.071 | 19.507578 | 20.9436 |
| D | Energieversorgung | 14'033.373 | 1.671931 | 1.7950 |
| E | Wasserversorgung, Beseitigung von Umweltverschmutzungen | 2'797.077 | 0.333243 | 0.3578 |
| F | Baugewerbe/Bau | 38'465.641 | 4.582783 | 4.9201 |
| G | Handel; Instandhaltung und Reparatur von Kraftfahrzeugen | 125'826.246 | 14.990895 | 16.0945 |
| H | Verkehr und Lagerei | 30'804.904 | 3.670086 | 3.9403 |
| I | Gastgewerbe und Beherbergung | 15'339.994 | 1.827602 | 1.9621 |
| J | Information und Kommunikation | 40'499.255 | 4.825067 | 5.1803 |
| K | Erbringung von Finanz- und Versicherungsdienstleistungen | 72'641.091 | 8.654434 | 9.2915 |
| L | Grundstücks- und Wohnungswesen | 61'202.545 | 7.291650 | 7.8284 |
| M | Erbringung von freiberuflichen, wissenschaftlichen und technischen Dienstleistungen | 64'053.466 | 7.631308 | 8.1931 |
| N | Erbringung von sonstigen wirtschaftlichen Dienstleistungen | 29'879.571 | 3.559842 | 3.8219 |
| O | Öffentliche Verwaltung | 55'003.529 | 6.553101 | ausgeschlossen |
| P | Erziehung und Unterricht | 35'614.753 | 4.243129 | 4.5555 |
| Q | Gesundheits- und Sozialwesen | 62'621.449 | 7.460698 | 8.0099 |
| R | Kunst, Unterhaltung und Erholung | 7'678.175 | 0.914775 | 0.9821 |
| S | Sonstige Dienstleistungen | 10'786.337 | 1.285080 | 1.3797 |
| T | Private Haushalte als Arbeitgeber und Hersteller von Waren | 2'549.345 | 0.303728 | ausgeschlossen |

**Kinder im Datensatz:** natürliche Personen als ein offizielles Kind
(`origin.kind "official"`, CSV-Zeile, Datenjahr 2025); je eingeschlossenem
Abschnitt ein Schätzungs-Kind (`origin.kind "estimate"`, Datenjahr 2024,
Quelle BFS) mit Wert = Schlüssel × 17'365.5 (DBSt juristische Personen 2025);
Branchen unter 100 Mio. CHF als «Übrige Branchen». Die Kinder-Summe erreicht
den DBSt-Wert 32'102.9 (Toleranz FR-011). `meta.origin.dbst` trägt Datenjahr,
Quelle und den Methodenvermerk «Schätzung».

## Refresh-Abgleich (NFR-002)

Bezugswertedokument für den Daten-Refresh im README (`Daten-Refresh`). Nach
jeder neuen Publikation beide Quellen prüfen und die Artefakte synchron
nachziehen:

1. **ESTV-MWST-Statistik**, Blatt «T 4.1», Stufe Abschnitt, Spalte
   Netto-Steuerforderung: Rohwerte und Anteile in der Tabelle oben und in
   `MWST_SECTIONS` (`scripts/build_data.py`) nachziehen; `meta.origin.mwst`
   (Datenjahr, Quelle) aktualisieren.
2. **BFS-VGR-Produktionskonto nach Branchen**, aggregiert nach Abschnitten
   (Tabelle je-d-04.02.03.02, Asset 36813485): BWS-Werte, Ausschlüsse O/T samt
   Begründung und Renormierung oben und in `DBST_KEY` nachziehen;
   `meta.origin.dbst` (Datenjahr, Quelle, Methodenvermerk) aktualisieren.
   Publikationsstand und bewusst gezogenes Datenjahr bleiben hier benannt.
3. **Abgleich:** Tabellen und Datenjahre in `meta.origin` zusammen aktualisieren
   und den statischen Fusszeilen-Fallback (`#foot-source`) gegen `meta.origin`
   (`dataYear`) abgleichen; `sourceLine` nur bei Änderungen des Quellen-Katalogs
   nachziehen. Publikationsstand und Übernahme-Datum hier vermerken. Abweichungen
   sind ein Befund, kein stiller Import — der Build prüft Anteilssummen,
   Basiszeilen und Kinder-Summen.

Nächster Prüfschritt: neueste ESTV- und BFS-Ausgabe gegen die Tabellen oben
abgleichen.
