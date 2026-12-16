# Subventionen an die Privatwirtschaft – Staatsrechnung 2025

Datenbasis für FR-016 (Subventions-Bänder) und FR-017 (kuratierte Regeln):
kuratierte Auszüge im Build-Skript (`scripts/build_data.py`, `SUBSIDIES`).
Bezugsdatum 13.12.2026; alle Werte Mio. CHF, Rechnung 2025.

## Definition und Abgrenzung

Dargestellt werden **finanzielle Subventionen an die Privatwirtschaft (enge
Definition)**: direkte Finanzhilfen an private Unternehmen, Betriebe und
private Organisationen. Nicht dargestellt sind Beiträge an Sozialversicherungen,
Kantone und Gemeinden, Fonds-Einlagen, öffentlich-rechtliche Institutionen und
internationale Organisationen. Ausnahme: Energie-Regeln wie das Gebäudeprogramm
(A236.0116) und das Impulsprogramm (A236.0149) fliessen über kantonale
Zahlstellen — der Kanton ist nur Durchleitungsstelle, die Empfänger sind private
Gebäudeeigentümer und Betriebe, daher dargestellt; der Vollzugsanteil
(laufende Ausgaben, z. B. 17.6 Mio. in A236.0149) bleibt ausgeschlossen.
Die Breitdefinition der EFK (alle
Transferzahlungen des Bundes, inkl. Beiträge an Sozialversicherungen) ist
bewusster Benutzerentscheid vom 13.12.2026 kein Teil der Darstellung (FR-017).
Massstab der Abgrenzung: EFK-Bericht «Aufgaben- und Subventionsüberprüfung 2024».

Quelle der Einzelbeträge: [EFV, Datenbank der Bundessubventionen,
Staatsrechnung 2025](https://www.data.finance.admin.ch/superset/dashboard/subventionen/),
abgerufen am 13.12.2026. Die Datenbank weist je Subventionskredit Betrag,
Aufgabengebiet und Verwaltungseinheit aus. Quervergleich: Die Botschaft zur
Staatsrechnung 2025 nennt für die Direktzahlungen Landwirtschaft 2'810 Mio.
(übereinstimmend).

## Regeln

Position = Aufgabengebiet › Kind im dargestellten Ausgabenbaum. Regeln ab
100 Mio. CHF werden Bänder, Regeln darunter die Fussnote `subsidiesSmall`;
alle Regeln zählen in `subsidiesTotal`. Quelle je Zeile: EFV-Subventionsdatenbank
2025 (Link oben).

| Aufgabengebiet › Position | Zweck | Betrag | Darstellung |
|---|---|---:|---|
| Landwirtschaft und Ernährung › Landwirtschaft und Ernährung | Direktzahlungen an private Landwirtschaftsbetriebe | 2'810.4 | Band |
| Landwirtschaft und Ernährung › Landwirtschaft und Ernährung | Zulagen an private Milchverarbeiter | 382.9 | Band |
| Landwirtschaft und Ernährung › Landwirtschaft und Ernährung | Strukturverbesserungen privater Landwirtschaftsbetriebe | 87.0 | Fussnote |
| Landwirtschaft und Ernährung › Landwirtschaft und Ernährung | Beihilfen an den privaten Pflanzenbau | 71.7 | Fussnote |
| Landwirtschaft und Ernährung › Landwirtschaft und Ernährung | Qualitäts- und Absatzförderung privater Anbieter | 67.9 | Fussnote |
| Landwirtschaft und Ernährung › Landwirtschaft und Ernährung | Beiträge an private Pflanzen- und Tierzuchtorganisationen | 44.6 | Fussnote |
| Landwirtschaft und Ernährung › Landwirtschaft und Ernährung | Getreidezulage an private Verarbeiter | 15.7 | Fussnote |
| Landwirtschaft und Ernährung › Landwirtschaft und Ernährung | Beihilfen an die private Viehwirtschaft | 2.6 | Fussnote |
| Landwirtschaft und Ernährung › Landwirtschaft und Ernährung | Prämienverbilligung für Ernteversicherungen privater Betriebe | 2.0 | Fussnote |
| Wirtschaft › Energie | Gebäudeprogramm und erneuerbare Energien bei privaten Eigentümern und Unternehmen | 239.4 | Band |
| Wirtschaft › Energie | Impulsprogramm Heizungsersatz und Energieeffizienz bei privaten Gebäudeeigentümern | 144.1 | Band |
| Wirtschaft › Energie | Förderprogramme von EnergieSchweiz für private Akteure | 21.9 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Filmförderung an private Produktions- und Verleihfirmen | 31.2 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Verständigung und Austausch privater Kulturorganisationen | 11.7 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Filmkultur bei privaten Veranstaltern | 10.6 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Musikalische Bildung privater Anbieter | 7.5 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Kultur und Sprache in Graubünden (private Träger) | 5.2 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Leseförderung bei privaten Organisationen | 4.5 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Beiträge an private kulturelle Organisationen | 3.5 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Preise, Auszeichnungen und Ankäufe bei privaten Kulturschaffenden | 3.0 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Kultur und Sprache im Tessin (private Träger) | 2.4 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Literaturförderung privater Autorinnen und Autoren | 1.9 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Kulturelle Teilhabe bei privaten Organisationen | 1.8 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Jenische, Sinti und nomadische Lebensweise (private Organisationen) | 1.4 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Ausbildung privater Programmschaffender | 1.0 | Fussnote |
| Kultur und Freizeit › Kulturförderung | Private Kulturveranstaltungen und -projekte | 0.7 | Fussnote |

Total 3'976.6; davon Bänder 3'576.8 und Fussnote 399.8.

## Ausgeschlossene Positionen und Begründung

- **Landwirtschaft**: Familienzulagen Landwirtschaft 40.4 (Sozialversicherung),
  Forschungsbeiträge 17.1 (Forschung), Landwirtschaftliches Beratungswesen 11.2
  (öffentliche Beratung), Bekämpfungsmassnahmen 4.6 (kantonaler Vollzug).
- **Wirtschaft**: Einlage Netzzuschlagsfonds 1'228.0 und Einlage Technologiefonds
  25.0 sind Fonds-Einlagen, keine direkten Finanzhilfen; die übrigen
  Wirtschaftssubventionen (u. a. Bürgschaften, Tourismus, Exportförderung)
  richten sich an öffentlich-rechtliche oder gemischtwirtschaftliche Empfänger
  und sind nicht Teil der engen Definition.
- **Kultur**: Beitrag Pro Helvetia 44.3 und Schweizerisches Nationalmuseum 34.2
  (öffentlich-rechtliche Institutionen), Museen/Baukultur (Kulturerhaltung),
  Sport und Medienpolitik (andere Positionen) sowie internationale Programme
  sind nicht der Position «Kulturförderung» zugeordnet.
- **Weitere Aufgabengebiete**: Soziale Wohlfahrt (Beiträge an
  Sozialversicherungen), Verkehr (Abgeltungen an öffentliche und konzessionierte
  Transportunternehmen sowie Kantone), Bildung und Forschung (öffentliche
  Institutionen), Umwelt und Raumordnung (Kantone/Programmvereinbarungen),
  Beziehungen zum Ausland (internationale Zusammenarbeit) sind bewusst nicht
  kuratiert.

## Offenheit: amtliche Gesamtauskunft vs. kuratierte Summe

Die EFV-Subventionsdatenbank weist je Aufgabengebiet die **Breitdefinition**
aus. Die Differenz zur kuratierten engen Definition wird nicht weggebucht:

| Aufgabengebiet | EFV-Datenbank 2025 | kuratiert | Differenz |
|---|---:|---:|---:|
| Landwirtschaft und Ernährung | 3'558.2 | 3'484.8 | 73.4 |
| Wirtschaft | 1'880.8 | 405.4 | 1'475.4 |
| Kultur und Freizeit | 478.8 | 86.4 | 392.4 |

Die Differenzen sind die oben begründeten Ausschlüsse (Sozialversicherung,
Forschung/Vollzug, Fonds, öffentliche Empfänger, andere Positionen); sie bleiben
als Offenheit ausgewiesen (FR-012(e)-Analogie).

## Refresh-Abgleich (NFR-002)

Nach jeder neuen Staatsrechnung bzw. Aktualisierung der EFV-Datenbank:

1. **Neue Rechnungsjahr-Auswahl in der EFV-Datenbank** ([Link](https://www.data.finance.admin.ch/superset/dashboard/subventionen/)):
   Regeln in `SUBSIDIES` (`scripts/build_data.py`) und die Regeltabelle oben
   synchron nachziehen; `meta.subsidies.dataYear` folgt dem Rechnungsjahr.
   Querverweis gegen die Botschaft zur Staatsrechnung (z. B. Direktzahlungen
   Landwirtschaft) für die Plausibilität.
2. **Definition und Ausschlüsse:** Die enge Definition bleibt Massgabe; neue
   oder wegfallende Subventionskredite nur bei privater Empfängerbasis
   aufnehmen und Ausschlüsse begründen. Publikationsstand, Betragsjahr (derzeit
   2025) und Übernahme-Datum (Bezugsdatum oben) als Prüfposten festhalten.
3. **Offenheit:** Die Offenheits-Tabelle je Aufgabengebiet oben gegen die
   EFV-Datenbank aktualisieren. Einen Fussnoten-Eintrag `subsidiesOpenness`
   gibt es bewusst nicht: Es steht kein einzelnes amtliches Kontrolltotal der
   engen Definition zur Verfügung (Design-Entscheid #21, TC-SUB-307); die
   Differenz je Aufgabengebiet ist der dokumentierte Offenheits-Ausweis.
4. Der Build prüft Positionen, Schema und Bandsummen hart (FR-017/FR-011).
   Abweichungen sind ein Befund, kein stiller Import.
