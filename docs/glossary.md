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
| Staatsrechnung | Die Abrechnung des Bundes über ein abgeschlossenes Jahr; alleinige Datenbasis der Seite, veröffentlicht jeweils im März des Folgejahres. | |
| Voranschlag | Das vom Parlament genehmigte Budget für ein kommendes Jahr, veröffentlicht jeweils im August; in der CSV enthalten, in v1 nicht dargestellt. | |
| Bundespool | Der allgemeine Haushalt des Bundes, in dem ungebundene Einnahmen zusammenfliessen und über den frei verfügt wird; im Diagramm der mittlere Bund-Knoten. Gebundene Einnahmen fliessen an ihm vorbei. | Bund-Pool |
| Knoten | Der mittlere Bund-Knoten: dunkler Balken, der alle ungebundenen Flüsse vereint; seine Höhe entspricht der Summe der ungebundenen Flüsse. Alle anderen Einheiten (Einnahmen, Ausgaben, Sonderrechnungen, Gruppen) heissen nicht Knoten. | |
| Sonderrechnung | Eine Ausgabe, die allenfalls nicht zum Ausgaben-Total des Bundes zählt (derzeit NAF, BIF, Netzzuschlagsfonds, Rückverteilung, Rückverteilung / Gebäudeprogramm); im Diagramm rechts mit Name und Betrag bezeichnet; der Tooltip vermerkt «Sonderrechnung, nicht im Ausgaben-Total enthalten». | Spezialfonds (unspezifisch) |
| Besucher/in | Person der Öffentlichkeit, die die Seite ohne Anmeldung liest; einzige Rolle der Oberfläche. | |
| Betreuer/in | Person, die den Datenbuild ausführt, die Zweckbindungsregeln pflegt und die Veröffentlichung anstösst; keine Rolle der Oberfläche. | |
| Offenheit | Differenz zwischen einem EFV-Kontrolltotal und den Bandsummen der Zweckbindungen; im Diagramm ausgewiesen, nicht weggebucht. | Restposten |
