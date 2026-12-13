# Anforderungskatalog – bund-finanzfluss

Öffentliche, statische Webseite, die den Bundeshaushalt der Eidgenossenschaft
(ohne Kantone und Gemeinden) als Sankey-Diagramm zeigt: Einnahmen links,
Bundespool in der Mitte, Ausgaben rechts. Sprache der Oberfläche: Deutsch.

**Quellen und Rückverfolgung.** Grundlage sind die gesicherten Entscheidungen
der Grilling-Session (Issue #1) und der validierte UI-Prototyp auf dem Branch
`prototype/sankey-ui` (Variante A «Voll-Sankey»). Die Spalte «Herkunft» nennt:
**E1** Zweck und Scope · **E2** Datenquelle, Pipeline, angezeigtes Jahr,
Refresh · **E3** UI (validierte Variante A) · **E4** Nichtziele · **E5** Technik
und Hosting · **Prototyp** = Branch `prototype/sankey-ui` · **Auftrag** =
Vorgabe aus diesem Requirements-Auftrag · **#12/#13** = Grilling-Session
13.12.2026 zu Issue #11 (Erweiterung: Herkunft in #12, Subventionen in #13). Der Marker **(prototyp: bestätigt)**
kennzeichnet Anforderungen, deren Annahmekriterium der Prototyp bereits
demonstriert. Rollen: **Besucher/in** (Öffentlichkeit, ohne Anmeldung),
**Betreuer/in** (Datenpflege und Veröffentlichung). Vom Benutzer freigegeben am
29.11.2026 (Schwellenwerte und Annahmen übernommen; Repo wird zum Launch
public gestellt; Zweckbindungs-Vollständigkeit wird vor der Umsetzung
verifiziert, siehe FR-012). Erweiterung Issue #11 (aufgeteilt in die Tickets #12 und #13) vom Benutzer freigegeben
am 13.12.2026: ESTV-MWST-Statistik als zweite Quelle (C-002),
Branchenschätzung der direkten Bundessteuer juristischer Personen als
gekennzeichnete Ableitung aus offiziellen BFS-Daten, da keine offizielle
Branchenstatistik existiert (FR-018), kuratierte Subventionsregeln (FR-017)
und Subventions-Bänder analog FR-005 (FR-016); bei Reduktion des Umfangs
Vorrang für die Subventionen.

## Funktionale Anforderungen (FR)

| ID | Titel | User Story | Priorität | Status | Herkunft |
|----|-------|------------|-----------|--------|----------|
| FR-001 | Gesamtübersicht als Sankey | Als Besucher/in möchte ich den Bundeshaushalt als vollbreites Sankey-Diagramm sehen — Einnahmen links, ein Bund-Knoten in der Mitte, Ausgaben rechts —, damit ich auf einen Blick erkenne, wohin das Bundesgeld fliesst. | Hoch | Offen | E1, E3 (prototyp: bestätigt) |
| FR-002 | Kopf- und Fusszeile | Als Besucher/in möchte ich Einnahmen, Ausgaben und Saldo als Kopfzahlen, über dem Diagramm die Bezeichnung «Staatsrechnung \<Jahr\>» und im Fuss die Quellenzeile («Quelle: EFV, Bundesfinanzen – Gesamthaushalt; ESTV-MWST-Statistik; BFS-VGR-Produktionskonto» — Wortlaut-Basis EFV gemäss E3, ESTV/BFS ergänzt 13.12.2026, Issue #12; Herkunfts-Datenjahre stehen im statischen No-JS-Fallback, nicht in der dynamischen Zeile, Werte in Mio. CHF) lesen, damit ich die Zahlen einordnen und die Quellen prüfen kann. | Hoch | Offen | E3 (prototyp: bestätigt); Quellen-Erweiterung 13.12.2026 (Issue #12) |
| FR-003 | Einheitliche Bezeichnungs-Spalte | Als Besucher/in möchte ich alle Einnahmen- und Band-Bezeichnungen in einer Spalte am linken Rand und die Ausgaben-Bezeichnungen linksbündig am rechten Rand lesen — je Band eine Bezeichnung am eigenen Band verankert, ohne Pfeile, schlichter Textstil —, damit die Beschriftung ruhig bleibt und schnell scanbar ist. Ausnahmen: eine Einnahme, deren gesamter Fluss in ein Band mit derselben Zweckbindung abfliesst, trägt eine einzige Bezeichnung mit Einnahme und Zweck; ein Band, das direkt in eine Sonderrechnung läuft, die kein weiteres Band empfängt, trägt keine eigene Band-Bezeichnung, weil die Sonderrechnung rechts mit Name und Betrag bezeichnet ist; Sonderrechnungen sind rechts mit Name und Betrag bezeichnet. | Hoch | Offen | E3 (prototyp: bestätigt); je-Band-Labels 02.12.2026 (Auftrag); Label-Ausnahmen 03.12.2026 (Auftrag) |
| FR-004 | Tooltips auf jeder Bezeichnung | Als Besucher/in möchte ich zu jeder Bezeichnung einen Tooltip mit Name, Betrag und Anteil am Seiten-Total sehen — bei gebundenen Einnahmen zusätzlich Bindungsregel, Betrag, Quelle und Rechtsgrund; Bezeichnungen von Sonderrechnungen nennen Name, Betrag, Vermerk und Band-Regeln, aber keinen Anteil am Seiten-Total, weil die Sonderrechnung ausserhalb des Ausgaben-Totals liegt —, damit ich jede Zahl ohne Klick prüfen kann. | Hoch | Offen | E3 (prototyp: bestätigt); Sonderrechnungs-Tooltip 03.12.2026 (Auftrag) |
| FR-005 | Zweckbindungs-Bänder | Als Besucher/in möchte ich gebundene Einnahmen als direkte bernsteinfarbene Bänder von der Quelle zum Ziel sehen — ohne Umweg über den Knoten, ohne Doppelzählung (der Betrag wird vom Steuer-→-Bund-Fluss abgezogen) — und darüber eine Legende mit Gesamtbetrag und Anteil («am Bundespool vorbei»); der Bund-Knoten führt nur die nicht zweckgebundenen Flüsse zusammen, seine Höhe entspricht der Summe dieser Flüsse —, damit ich erkenne, welches Geld am Bundespool vorbeifliesst. | Hoch | Offen | E3 (prototyp: bestätigt); Bund-Knoten-Höhe 02.12.2026 (Auftrag) |
| FR-006 | Fokus-Modus | Als Besucher/in möchte ich per Klick auf eine Einnahme, eine Ausgabe oder ihre Bezeichnung in den Fokus-Modus wechseln: das Sankey wurzelt neu in dieser Einnahme oder Ausgabe (eine Ebene tief), übrige Seiteninhalte werden ausgeblendet, und Brotkrume plus «← zurück» (auch per Klick auf den Bund-Knoten) führen zurück, damit ich einen Bereich im Detail lesen kann. | Hoch | Offen | E3 (prototyp: bestätigt) |
| FR-007 | Ausschnitt-Balance | Als Besucher/in möchte ich im Fokus-Modus stimmige Summen: nicht sichtbare Flüsse laufen in einen unsichtbaren Restausgleich, und die Brotkrume nennt «Ausschnitt \<Betrag\> von \<Total\>» samt Anteil, damit der Ausschnitt nicht als ganzer Haushalt missverstanden wird. | Hoch | Offen | E3 (prototyp: bestätigt) |
| FR-008 | Ausgaben-Fokus filtert Einnahmen | Als Besucher/in möchte ich im Fokus auf ein Aufgabengebiet links nur die Steuerarten sehen, die zu diesem Gebiet beitragen (übrige Einnahmen als eine einzige Einnahme «Übrige Einnahmen»), damit der Fokus nicht von unbeteiligten Einnahmen überdeckt wird. | Hoch | Offen | E3 (prototyp: bestätigt) |
| FR-009 | Datenbuild aus den Datenquellen | Als Betreuer/in möchte ich mit einem Skript (scripts/build_data.py) die EFV-OGD-CSV, den dokumentierten Auszug der ESTV-MWST-Statistik (Branchentabellen, FR-015) und den dokumentierten Verteilungsschlüssel aus dem BFS-VGR-Produktionskonto (FR-018) in die Datendatei der Seite (data/budget.js, Werte in Mio. CHF) überführen, damit die Seite aus offiziellen Daten und klar gekennzeichneten Ableitungen entsteht. | Hoch | Offen | E2 (prototyp: bestätigt); Issue #12 13.12.2026 |
| FR-010 | Angezeigtes Jahr | Als Besucher/in möchte ich die Staatsrechnung des letzten abgeschlossenen Jahres sehen (derzeit Staatsrechnung 2025), damit ich verbindliche Ist-Zahlen statt Prognosen lese. | Hoch | Offen | E2 (prototyp: bestätigt) |
| FR-011 | Summenprüfung beim Build | Als Betreuer/in möchte ich, dass der Build abbricht, wenn die Summen einer Ebene nicht zum Total passen (Toleranz 0,1 % bzw. 1 Mio. CHF), damit beschädigte CSV-Daten nie veröffentlicht werden. | Mittel | Offen | E2, Prototyp (prototyp: bestätigt) |
| FR-012 | Kuratierte Zweckbindungsregeln | Als Betreuer/in möchte ich die Zweckbindungsregeln mit Betrag, Bindungsart, Rechtsgrund und Quelle im Build-Skript pflegen — vollständig verifiziert für die jeweils angezeigte Staatsrechnung (FR-010) gemäss `docs/earmarks.md`; je Band eine Zielart (`budget` = Bundesrechnungs-Konto, `sonderrechnung` = Sonderrechnung ausserhalb des Ausgaben-Totals) — und vom Build prüfen lassen, dass **(a)** jede Basissteuer und jede Einnahme, von der ein Band abzweigt (Feldname `anchor` im Datenschema), in der CSV existiert, damit jedes Band belegbar bleibt, und **(b)** die Bandsumme je Zielkind den Kindwert (Zielart `budget`) und je Einnahme, von der Bänder abzweigen, den Wert dieser Einnahme nicht übersteigt (Toleranz per FR-011). Dargestellt wird: **(c)** Regeln mit gleichem Ursprung, Zweck und Ziel als ein Band; **(d)** kleine Zwecke < 100 Mio. als Fussnote, ausserhalb der Erfolgsrechnung verbuchte Zwecke (derzeit Serafe) als Vermerk ohne Band, Doppelzähl-Regeln gemäss `docs/earmarks.md` beachtet; **(e)** Differenzen zwischen EFV-Kontrolltotalen und Bandsummen als Offenheit ausgewiesen, nicht weggebucht. | Hoch | Offen | E3, Recherche 29.11.2026, Zielart-Entscheid 29.11.2026 (Issue #4), Ebenen-Klarstellung 29.11.2026 (Issue #8) |
| FR-013 | Refresh-Rhythmus | Als Betreuer/in möchte ich zu jeder der beiden EFV-Publikationen (Staatsrechnung im März, Voranschlag im August) den Datensatz neu bauen und veröffentlichen, damit die Seite stets der letzten Staatsrechnung folgt und der Build geänderte CSV-Stände früh erkennt. | Hoch | Offen | E2 |
| FR-014 | Automatischer Deploy | Als Betreuer/in möchte ich nach einem Merge auf main per GitHub Actions automatisch nach GitHub Pages veröffentlichen, damit kein manueller Auslieferungsschritt nötig ist. | Mittel | Offen | E5 |
| FR-015 | Einnahmen nach Herkunft | Als Besucher/in möchte ich bei den Steuereinnahmen sehen, von wem sie kommen: die Mehrwertsteuer nach Wirtschaftszweig (NOGA-Sektionen, aus der ESTV-MWST-Statistik), die direkte Bundessteuer natürlicher Personen als eine Herkunft und die direkte Bundessteuer juristischer Personen nach Wirtschaftszweig als kuratierte Schätzung (FR-018) — im Diagramm ausdrücklich als «Schätzung» mit Datenjahr gekennzeichnet (das Datenjahr darf vom Rechnungsjahr abweichen, derzeit 2024 für die MWST-Branchen), Branchen unter 100 Mio. CHF als «Übrige Branchen», übrige Einnahmen ohne Herkunfts-Angabe —, damit ich erkenne, von wem das Geld kommt, und Schätzung und Teilabdeckung nicht als offizielle Branchenstatistik missverstehe. | Hoch | Offen | Issue #12 13.12.2026 |
| FR-016 | Subventions-Bänder | Als Besucher/in möchte ich Subventionen als farbige Bänder innerhalb der betroffenen Aufgabengebiete sehen, mit einer Legende, die Definition, Gesamtbetrag und Anteil am Ausgaben-Total nennt — Bänder unter 100 Mio. CHF als Fussnote, Tooltips nennen Position, Betrag und Quelle jeder Regel —, damit ich auf einen Blick erkenne, wohin Subventionen fliessen, ohne Doppelzählung: die Summe der Subventionsbänder eines Aufgabengebiets übersteigt dessen Wert nicht. | Hoch | Offen | Issue #13 13.12.2026 |
| FR-017 | Kuratierte Subventionsregeln | Als Betreuer/in möchte ich die Subventionsregeln — Position im Ausgabenbaum, Betrag, Quelle — im Build-Skript pflegen, vollständig verifiziert für die jeweils angezeigte Staatsrechnung (FR-010) gemäss docs/subsidies.md, und vom Build prüfen lassen, dass (a) jede Position in der CSV existiert und (b) die Bandsumme je Position den Positionswert nicht übersteigt (Toleranz per FR-011). Dargestellt werden finanzielle Subventionen an die Privatwirtschaft (enge Definition); die Breitdefinition der EFK (inkl. Beiträge an Sozialversicherungen) ist kein Teil der Darstellung. | Hoch | Offen | Issue #13 13.12.2026 |
| FR-018 | Kuratierte Branchenschätzung DBSt juristisch | Als Betreuer/in möchte ich den Verteilungsschlüssel der direkten Bundessteuer juristischer Personen je Wirtschaftszweig (NOGA-Sektionen) im Build-Skript pflegen — bezogen auf das offizielle BFS-VGR-Produktionskonto «Produktionskonto nach Branchen» (Bruttowertschöpfungs-Anteile, bewusster User-Entscheid 13.12.2026 statt der schwächeren STATENT-Basis), mit Quelle, Methode und Datenjahr dokumentiert gemäss docs/branchen.md, vollständig verifiziert für die jeweils angezeigte Staatsrechnung (FR-010) — und vom Build prüfen lassen, dass (a) der Schlüssel 100 % ergibt und (b) die Summe der Branchenbeträge den Wert der direkten Bundessteuer juristischer Personen aus der OGD-CSV erreicht (Toleranz per FR-011), damit die Schätzung nachvollziehbar bleibt und nie als offizielle Steuerstatistik ausgewiesen wird. | Hoch | Offen | Issue #12 13.12.2026 |

## Nicht-funktionale Anforderungen (NFR)

| ID | Titel | Anforderung | Kategorie | Priorität | Status | Herkunft |
|-----|-------|-------------|-----------|-----------|--------|----------|
| NFR-001 | Ladezeit | Bei 10 Mbit/s Anbindung und geleertem Browser-Cache ist die Seite in höchstens 2 Sekunden interaktionsbereit (Diagramm sichtbar, Klicks reagieren). | Performance | Hoch | Offen | Auftrag; 29.11.2026 freigegeben |
| NFR-002 | Datenfrische | Spätestens 14 Tage nach der EFV-Publikation der Staatsrechnung (jeweils im März) zeigt die Seite das neue Rechnungsjahr; spätestens 14 Tage nach der Voranschlags-Publikation (August) wurde der Datensatz neu gebaut. Das angezeigte Jahr wechselt ausschliesslich mit der Staatsrechnung. Die Branchen-Daten der Herkunfts-Sicht (FR-015) folgen der jeweils neuesten publizierten ESTV-MWST-Statistik und der für den Verteilungsschlüssel neuesten publizierten Ausgabe des BFS-VGR-Produktionskontos; ihre Datenjahre werden in der Seite benannt. | Maintainability | Hoch | Offen | E2; 29.11.2026 freigegeben; Issue #12 13.12.2026 |
| NFR-003 | Browserunterstützung | Die Seite ist voll funktionsfähig (Darstellung, Fokus-Modus, Tooltips) in den letzten zwei Hauptversionen von Chrome, Edge, Firefox und Safari am Desktop sowie in Mobile Safari (iOS) und Chrome (Android). | Portability | Hoch | Offen | Auftrag; 29.11.2026 freigegeben |
| NFR-004 | Mobil ab 390 px | Bis herab zu einer Ansichtsbreite von 390 px bleibt die Seite ohne horizontales Scrollen nutzbar; Bezeichnungen dürfen gekürzt sein, solange der Tooltip den vollen Namen nennt; Fokus-Modus, Tooltips und «← zurück» funktionieren. | Usability | Hoch | Offen | E3, Prototyp (390 px verifiziert) |
| NFR-005 | Text statt Canvas | Kopfzahlen, Brotkrumen, Bezeichnungen, Legende und Fusszeile sind HTML-Text, nicht nur Canvas-Pixel, und bleiben bei 200 % Browser-Zoom lesbar. | Usability | Hoch | Offen | E3, Prototyp |
| NFR-006 | Kontrast | Texte erreichen mindestens 4.5:1 Kontrast gegen ihren Hintergrund (WCAG 2.1 AA); die Zweckbindungs-Bänder heben sich von Nachbarflächen mit mindestens 3:1 ab (WCAG 2.1, 1.4.11). | Usability | Mittel | Offen | Auftrag; 29.11.2026 freigegeben |
| NFR-007 | CDN-Ausfall | Lädt die Chart-Bibliothek vom CDN nicht, erscheint eine erklärende Meldung; Kopfzahlen, Legende und Fusszeile bleiben sichtbar. | Availability | Mittel | Offen | Prototyp |

## Constraints (C)

| ID | Titel | Einschränkung | Kategorie | Quelle | Priorität | Status | Herkunft |
|----|-------|---------------|-----------|--------|-----------|--------|----------|
| C-001 | Statisch, kein Backend | Die Seite besteht ausschliesslich aus statischen Dateien (HTML, CSS, JS, generierte Datendatei); es gibt keinen Server, keine API und keine Datenbank. | Technical | | Hoch | Offen | E1, E5 |
| C-002 | Datenbasen EFV-OGD, ESTV, BFS | Datenbasen sind die EFV-Open-Government-Data-CSV «Bundesfinanzen – Gesamthaushalt» (opendata.swiss) für den Haushalt und seit Issue #12 die ESTV-MWST-Statistik (Branchentabellen nach NOGA) für die Herkunfts-Sicht der Einnahmen (FR-015) sowie das offizielle BFS-VGR-Produktionskonto «Produktionskonto nach Branchen» (Bruttowertschöpfungs-Anteile) als Grundlage der als Schätzung gekennzeichneten Branchenverteilung der direkten Bundessteuer juristischer Personen (FR-018); beide Ergänzungen treten als dokumentierte Auszüge in den Build (FR-009). Der direkte CSV-Link ist ein EFV-DAM-URL (derzeit https://www.efv.admin.ch/dam/de/sd-web/m9aWXSnsRvNO/bundeshaushalt_de.csv); die opendata.swiss-CKAN-API antwortet auf die Dataset-ID derzeit mit 404, und die Ressourcen-URL der Datensatzseite ist eine Landing Page. | Technical | | Hoch | Offen | E2; Issue #12 13.12.2026 |
| C-003 | CSV-Struktur | Ein CSV für alle Themen und Jahre: Werte in CHF (nicht Mio. CHF), Kategorien in den Spalten category_level_1…8, mehrere topics («Einnahmen», «Ausgaben nach Aufgabengebiet», …) und Jahre in einer Datei. Die Zweckbindungsbeträge stehen nicht in der CSV; sie werden im Build-Skript mit EFV-Quellen kuratiert (FR-012). Die Subventionsbeträge stehen ebenfalls nicht in der CSV; sie werden im Build-Skript mit offizieller Definition und Quelle kuratiert (FR-017). | Technical | | Hoch | Offen | E2, E3; Prototyp; Issue #13 13.12.2026 |
| C-004 | Frontend-Stack | Vanilla JS ohne Build-Step und ohne Bundler; Diagramm-Rendering mit Apache ECharts, eingebunden per CDN (aktuell v5.5.1). | Technical | | Hoch | Offen | E5 |
| C-005 | ECharts-Sankey-Labels | ECharts rendert Sankey-Labels als Canvas-Text und platziert sie nur in Kantenmitte; Label-Platzierung, Klick und Tooltips laufen deshalb über eine HTML-Overlay-Schicht über der Canvas. | Technical | | Hoch | Offen | E3; Prototyp |
| C-006 | Hosting und Repo | Veröffentlichung über GitHub Pages des Repos bobcat7849/bund-finanzfluss; das Repo wird zum Launch public gestellt (Benutzerentscheid 29.11.2026), weil GitHub Pages auf privaten Repos einen kostenpflichtigen Plan erfordert. | Operational | | Hoch | Offen | E5 |
| C-007 | Build-Skript stdlib | Der Datenbuild (scripts/build_data.py) läuft mit der Python-Standardbibliothek ohne Drittabhängigkeiten. | Technical | | Mittel | Offen | Prototyp |
| C-008 | Nutzungsbedingungen Daten | Die OGD-Nutzungsbedingungen «Freie Nutzung. Quellenangabe ist Pflicht.» (opendata.swiss, terms_by) verlangen die Quellenangabe der EFV-Daten; die Fusszeile (FR-002) erfüllt sie. | Regulatory | opendata.swiss, Nutzungsbedingungen terms_by | Hoch | Offen | Auftrag; Datensatzseite abgerufen 29.11.2026 |

## Nichtziele (v1)

- Keine Anmeldung, keine Benutzerkonten, kein Backend, keine von Nutzern
  eingegebenen Daten (C-001).
- Keine anderen Staatsebenen: Kantons- und Gemeindefinanzen werden nicht
  dargestellt. Kantonsanteile an Bundeseinnahmen bleiben als Bundesausgabe
  «Anteile an Bundeseinnahmen» Teil der dargestellten Flüsse.
- Nur Deutsch; andere Sprachen sind möglich, aber nicht Teil von v1.
- Kein Jahresvergleich über mehrere Jahre; möglich, aber nicht Teil von v1.
- Keine Darstellung des Voranschlags — angezeigt wird nur die Staatsrechnung.
- Keine Branchen-Darstellung für Steuerarten ohne Grundlage (direkte
  Bundessteuer natürlicher Personen, Stempel-/Verrechnungssteuer, übrige
  Fiskaleinnahmen); sie tragen keine Herkunfts-Angabe.

## Glossar

Siehe `docs/glossary.md`.
