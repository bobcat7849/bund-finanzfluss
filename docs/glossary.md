# Glossar – bund-finanzfluss

| Begriff | Definition | Vermeiden |
|---------|------------|-----------|
| zweckgebundene Einnahmen | Einnahmen, die per Gesetz für einen bestimmten Zweck bestimmt sind und am Bundespool vorbei direkt an ihr Ziel fliessen; im Diagramm als bernsteinfarbene Bänder dargestellt. Bindungsarten: Zweckbindung (z. B. MWST-Anteil an die AHV) und Kantonsanteil (z. B. an der direkten Bundessteuer). | zweckgebundene Steuern, Earmark |
| Band | Bernsteinfarbener Fluss zweckgebundener Einnahmen, direkt von der Einnahme, die ihn speist, zum Ziel (Ausgabe oder Sonderrechnung), ohne Umweg über den Knoten; mehrere kuratierte Regeln mit gleichem Ursprung, Zweck und Ziel bilden ein Band. Die Summe der Bänder einer Einnahme übersteigt den Wert dieser Einnahme nicht. | Senke |
| Teilband | Zweckgebundener Teil einer Gruppe, im Diagramm als Band sichtbar. | |
| Bezeichnung | Sichtbarer Text zu einer Einnahme, Ausgabe, Sonderrechnung oder einem Band. | Pille |
| Fokus-Modus | Ansicht, in der eine angeklickte Einnahme oder Ausgabe die Wurzel des Sankey bildet: links ihre Herkunft, rechts ihre Unterebene; Brotkrume und «← zurück» führen zur Gesamtansicht zurück. | Drilldown |
| Ausschnitt | Der im Fokus-Modus sichtbare Teil des Haushalts; die Brotkrume nennt «Ausschnitt \<Betrag\> von \<Total\>» mit Anteil. Nicht sichtbare Flüsse laufen in einen unsichtbaren Restausgleich. | |
| Aufgabengebiet | Gliederungsebene der Ausgaben im EFV-Datensatz «Ausgaben nach Aufgabengebiet» (z. B. Soziale Wohlfahrt, Verkehr); die Unterebene wird im Fokus-Modus sichtbar. | Ressort |
| Fiskaleinnahmen | Einnahmengruppe, die alle Steuerarten des Bundes zusammenfasst (z. B. Mehrwertsteuer, direkte Bundessteuer, Mineralölsteuer); nur Steuern dieser Gruppe können Bänder speisen; sie filtert die Einnahmen im Ausgaben-Fokus. | |
| Staatsrechnung | Die Abrechnung des Bundes über ein abgeschlossenes Jahr; Datenbasis der Bundesansicht — seit Issue #12 ergänzt um die ESTV-MWST-Statistik und die BFS-basierte Branchenschätzung für die Herkunfts-Sicht —, veröffentlicht jeweils im März des Folgejahres. | |
| Voranschlag | Das vom Parlament genehmigte Budget für ein kommendes Jahr, veröffentlicht jeweils im August; in der CSV enthalten, in v1 nicht dargestellt. | |
| Bundespool | Der allgemeine Haushalt des Bundes, in dem ungebundene Einnahmen zusammenfliessen und über den frei verfügt wird; im Diagramm der mittlere Bund-Knoten. Gebundene Einnahmen fliessen an ihm vorbei. | Bund-Pool |
| Knoten | Der mittlere Bund-Knoten: dunkler Balken, der alle ungebundenen Flüsse vereint; seine Höhe entspricht der Summe der ungebundenen Flüsse. Alle anderen Einheiten (Einnahmen, Ausgaben, Sonderrechnungen, Gruppen) heissen nicht Knoten. | |
| Sonderrechnung | Eine Ausgabe, die allenfalls nicht zum Ausgaben-Total des Bundes zählt (derzeit NAF, BIF, Netzzuschlagsfonds, Rückverteilung, Rückverteilung / Gebäudeprogramm); im Diagramm rechts mit Name und Betrag bezeichnet; der Tooltip vermerkt «Sonderrechnung, nicht im Ausgaben-Total enthalten». | Spezialfonds (unspezifisch) |
| Besucher/in | Person der Öffentlichkeit, die die Seite ohne Anmeldung liest; einzige Rolle der Oberfläche. | |
| Betreuer/in | Person, die den Datenbuild ausführt, die Zweckbindungsregeln pflegt und die Veröffentlichung anstösst; keine Rolle der Oberfläche. | |
| Offenheit | Differenz zwischen einem EFV-Kontrolltotal und den Bandsummen der Zweckbindungen; im Diagramm ausgewiesen, nicht weggebucht. | Restposten |
| Wirtschaftszweig | Branche der Einnahmen-Herkunft, klassifiziert nach NOGA-Sektion; Grundlage der Aufschlüsselung der Mehrwertsteuer (FR-015) und der Branchenschätzung der direkten Bundessteuer juristischer Personen (FR-018). | Industrie-Sektor |
| MWST-Statistik | Offizielle ESTV-Statistik der Mehrwertsteuer mit Branchentabellen nach NOGA; zweite Datenquelle neben der EFV-OGD-CSV, als dokumentierter Auszug im Build. | BAZG-Statistik |
| Branchenschätzung | Kuratierte Verteilung der direkten Bundessteuer juristischer Personen auf Wirtschaftszweige; der Verteilungsschlüssel stammt aus einer offiziellen BFS-Unternehmensstatistik, die Aufschlüsselung ist im Diagramm ausdrücklich als Schätzung gekennzeichnet (FR-018). | offizielle Branchenstatistik |
| Datenjahr | Jahr, auf das sich ein Statistikwert bezieht; darf bei der Herkunfts-Sicht vom Jahr der Staatsrechnung abweichen und wird im Diagramm benannt. | |
| Subvention | Finanzielle Subvention im engen Sinn: Zahlung des Bundes an die Privatwirtschaft ohne unmittelbare gleichwertige Gegenleistung; Betrag, Position und Quelle je Regel kuratiert (FR-017). Beiträge an Sozialversicherungen sind keine Subventionen dieser Seite. | Finanzhilfe (unspezifisch), Subvention im EFK-Breitsinn |
| Subventionsband | Farbiger Anteil innerhalb eines Aufgabengebiets, der als Subvention gilt; die Summe der Subventionsbänder eines Aufgabengebiets übersteigt dessen Wert nicht. | |
| Gesamtstaat | Bund, Kantone, Gemeinden und Sozialversicherungen zusammen; in der Gesamtstaat-Ansicht je ein Pool, Transfers zwischen ihnen nur einmal gezählt. | |
| Finanzstatistik | Jährliche EFV-Statistik über Bund, Kantone, Gemeinden und Sozialversicherungen; Datenbasis der Gesamtstaat-Ansicht, getrennt von der Staatsrechnung. | |
