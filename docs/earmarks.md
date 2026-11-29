# Zweckbindungsregeln (Earmarks) – Staatsrechnung 2025

Datenbasis für FR-012: kuratierte Regeln im Build-Skript (`scripts/build_data.py`).
Quellen: [SPEZ](https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf) (vollständige Darstellung je Spezialfinanzierung/Spezialfonds), [Finanzbericht Band 1B](https://www.efv.admin.ch/dam/de/sd-web/XLL9dGXACAmj/SR%20-%20Band%20Ib%20Finanzbericht%20DE.pdf) (FB 81/1: abschliessende Aufzählung der Zweckbindungen in 8 Familien), [Botschaft Band 1A](https://www.efv.admin.ch/dam/de/sd-web/0mttV95c1rEl/SR%20-%20Band%20Ia%20Botschaft%20DE.pdf), [EFD Band 2](https://www.efv.admin.ch/dam/de/sd-web/aXDituUe-1Oo/Staatsrechnung%202025%20%E2%80%93%20Band%20II%20%E2%80%93%20Dep-6%20EFD%20DE.pdf). Verifiziert am 29.11.2026. Alle Beträge Mio. CHF, Rechnung 2025.

## Band-Regeln (≥ 100 Mio.)

| # | Einnahme → Ziel | 2025 | Zielknoten (Aufgabengebiet) | Rechtsgrund |
|---|---|---|---|---|
| 1 | Tabaksteuer → AHV/IV | 1'932 | Soziale Wohlfahrt › Altersversicherung | BV 112/5 |
| 2 | Netzzuschlag → Netzzuschlagsfonds | 1'228 | Wirtschaft › Energie | EnG Art. 35, 37 |
| 3 | CO2-Abgabe → Rückverteilung / Gebäudeprogramm / Technologiefonds | 1'166 | Umwelt und Raumordnung › Umwelt | CO2-Gesetz Art. 33a–36, 37b |
| 4 | MWST (5 %) → Krankenversicherung / IPV | 1'099 | Soziale Wohlfahrt › Krankenversicherung | BV 130/4 |
| 5 | LSVA → BIF (Schienenverkehr) | 774 | Verkehr › Schienenverkehr und öffentlicher Verkehr | SVAG 19/2 |
| 6 | MWST (0,1 Pt.) → BIF | 758 | Verkehr › Schienenverkehr und öffentlicher Verkehr | BV 130/3bis, 87a/2b |
| 7 | LSVA → Kantone (⅓) | 504 | Finanzen und Steuern › Anteile an Bundeseinnahmen | SVAG 19/1, 19/3–4 |
| 8 | Automobilsteuer → NAF | 481 | Verkehr › Strassenverkehr | BV 86/2b; AStG |
| 9 | Nationalstrassenabgabe → NAF | 402 | Verkehr › Strassenverkehr | BV 85a, 86/2a; NSAG |
| 10 | DBST natürliche Personen (2 %) → BIF | 296 | Verkehr › Schienenverkehr und öffentlicher Verkehr | BV 87a/2c; BIFG |
| 11 | LSVA → ungedeckte Kosten Strassenverkehr (IPV) | 234 | Soziale Wohlfahrt › Krankenversicherung | SVAG 19/2bis; BV 130/4 |
| 12 | Spirituosensteuer → AHV/IV | 214 | Soziale Wohlfahrt › Altersversicherung | BV 112/5; AlkG |
| 13 | CO2-Sanktion leichte Motorfahrzeuge → NAF | 120 | Verkehr › Strassenverkehr | CO2-Gesetz Art. 37 |
| 14 | VOC-/HEL-Lenkungsabgabe → Rückverteilung | 108 | Umwelt und Raumordnung › Umwelt | USG Art. 35a/35c |

## Kleine Zweckbindungen (< 100 Mio.) – Fussnote im Diagramm, keine Bänder

Mineralölsteuer Fluganteil → Luftfahrt-Spezialfinanzierungen 46; Abwasserabgabe 66; vorgezogene Entsorgungsgebühren (Batterien/Glas) 53; Altlastenabgabe 50; Wehrpflichtersatz → Kantone 31; LSVA → polizeiliche Kontrollen 28; Alkoholzehntel → Kantone/Suchtprävention 24; Tabakpräventionsfonds 11; Schlachtabgabe 3; Konzessionsabgabe Medienforschung 1. Total 313.

## Off-budget (kein Band, Vermerk)

Serafe (Radio-/Fernsehabgabe) 1'467 ist zweckgebunden, wird aber über Bilanzkonten **ausserhalb** der Erfolgsrechnung verbucht und ist nicht Teil der 87'829 — keine Band in der Finanzierungssicht; Hinweistext im Diagramm.

## Doppelzähl-Regeln (nie als eigene Einnahme verwenden)

- BIF-«Mineralölsteuer» 264 ist die Einlage des SFSV in den BIF (Transfer), keine zweite Einnahme.
- «Kantonsanteil Mineralölsteuer» 315 steckt bereits in den SFSV-Beiträgen an Strassenlasten.
- NAF-Kompensationsbeitrag Kantone 60 und BIF-Kantonsbeitrag 641 sind kantonales Geld.
- BIF (2'733) und NAF (2'835) sind Sonderrechnungen **ausserhalb** der Bundesrechnung; nur die sie speisenden Steuerzeilen sind Einnahmen.

## Präzisierungen zu den fünf Prototyp-Regeln

- Alle fünf Beträge bestätigt; Regeln: Verrechnungssteuer 10 % Rückverteilung, DBST 21,2 % Kantonsanteil.
- Mineralölsteuer 2'936 = Strassenanteil (SFSV 1'264 + NAF-Zuschlag 1'672); der Fluganteil (46) ist separates Kleinst-Band. Die 10 %-Grundsteuer-Komponente für den NAF war 2025 rechtlich vorgesehen, aber null («aktuell nicht in den NAF eingelegt») — Chart soll das nicht als bezahlt zeigen.
- MWST-Zweckbindungen: EFV-Kontrolltotal 6'625 vs. drei Komponenten 4'718 + 1'099 + 758 = 6'575 — 50 Mio. (0,8 %) bleiben offen ausgewiesen, nicht weggebucht.
