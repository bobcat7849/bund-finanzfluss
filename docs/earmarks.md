# Zweckbindungsregeln (Earmarks) – Staatsrechnung 2025

Datenbasis für FR-012: kuratierte Regeln im Build-Skript (`scripts/build_data.py`).
Quellen: [SPEZ](https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf) (vollständige Darstellung je Spezialfinanzierung/Spezialfonds), [Finanzbericht Band 1B](https://www.efv.admin.ch/dam/de/sd-web/XLL9dGXACAmj/SR%20-%20Band%20Ib%20Finanzbericht%20DE.pdf) (FB 81/1: abschliessende Aufzählung der Zweckbindungen in 8 Familien), [Botschaft Band 1A](https://www.efv.admin.ch/dam/de/sd-web/0mttV95c1rEl/SR%20-%20Band%20Ia%20Botschaft%20DE.pdf), [EFD Band 2](https://www.efv.admin.ch/dam/de/sd-web/aXDituUe-1Oo/Staatsrechnung%202025%20%E2%80%93%20Band%20II%20%E2%80%93%20Dep-6%20EFD%20DE.pdf). Verifiziert am 29.11.2026. Alle Beträge Mio. CHF, Rechnung 2025.

## Band-Regeln (≥ 100 Mio.)

Zwei Zielarten: **budget** = Bandziel ist ein Konto der Bundesrechnung («Gruppe › Kind»
im Ausgabenbaum, Bandsumme je Kind ≤ Kindwert); **sonderrechnung** = Bandziel ist
eine Sonderrechnung ausserhalb der Bundesrechnung und damit nicht Teil der
Ausgaben von 87'569.9. Der Build prüft zusätzlich je Einnahme, von der Bänder
abzweigen, dass die Summe dieser Bänder den Wert dieser Einnahme nicht
übersteigt; beide Pforten nutzen die FR-011-Toleranz max(1 Mio. CHF, 0,1 %).

| # | Einnahme → Ziel | 2025 | Zielart | Ziel | Rechtsgrund | Quelle |
|---|---|---|---|---|---|---|
| 1 | Tabaksteuer → AHV/IV | 1'932 | budget | Soziale Wohlfahrt › Altersversicherung | BV 112/5 | SPEZ |
| 2 | Netzzuschlag → Netzzuschlagsfonds | 1'228 | sonderrechnung | Netzzuschlagsfonds | EnG Art. 35, 37 | SPEZ |
| 3 | CO2-Abgabe → Rückverteilung / Gebäudeprogramm / Technologiefonds | 1'166 | sonderrechnung | Rückverteilung / Gebäudeprogramm | CO2-Gesetz Art. 33a–36, 37b | SPEZ |
| 4 | MWST (5 %) → Krankenversicherung / IPV | 1'099 | budget | Soziale Wohlfahrt › Krankenversicherung | BV 130/4 | SPEZ |
| 5 | LSVA → BIF (Schienenverkehr) | 774 | sonderrechnung | BIF | SVAG 19/2 | SPEZ |
| 6 | MWST (0,1 Pt.) → BIF | 758 | sonderrechnung | BIF | BV 130/3bis, 87a/2b | SPEZ |
| 7 | LSVA → Kantone (⅓) | 504 | budget | Finanzen und Steuern › Anteile an Bundeseinnahmen | SVAG 19/1, 19/3–4 | Finanzbericht |
| 8 | Automobilsteuer → NAF | 481 | sonderrechnung | NAF | BV 86/2b; AStG | SPEZ |
| 9 | Nationalstrassenabgabe → NAF | 402 | sonderrechnung | NAF | BV 85a, 86/2a; NSAG | SPEZ |
| 10 | DBST natürliche Personen (2 %) → BIF | 296 | sonderrechnung | BIF | BV 87a/2c; BIFG | SPEZ |
| 11 | LSVA → ungedeckte Kosten Strassenverkehr (IPV) | 234 | budget | Soziale Wohlfahrt › Krankenversicherung | SVAG 19/2bis; BV 130/4 | SPEZ |
| 12 | Spirituosensteuer → AHV/IV | 214 | budget | Soziale Wohlfahrt › Altersversicherung | BV 112/5; AlkG | SPEZ |
| 13 | CO2-Sanktion leichte Motorfahrzeuge → NAF | 120 | sonderrechnung | NAF | CO2-Gesetz Art. 37 | SPEZ |
| 14 | VOC-/HEL-Lenkungsabgabe → Rückverteilung | 108 | sonderrechnung | Rückverteilung | USG Art. 35a/35c | SPEZ |
| 15 | MWST (1,4 Pt.) → AHV | 4'718 | budget | Soziale Wohlfahrt › Altersversicherung | BV 130/3; AHVG 103 | SPEZ |
| 16 | Spielbankenabgabe → AHV | 351.7 | budget | Soziale Wohlfahrt › Altersversicherung | BV 106; BGS 119 | SPEZ |
| 17 | Verrechnungssteuer (10 %) → Kantone | 597 | budget | Finanzen und Steuern › Anteile an Bundeseinnahmen | VStG 2 | Finanzbericht |
| 18 | DBST (21,2 %) → Kantone | 6'818 | budget | Finanzen und Steuern › Anteile an Bundeseinnahmen | DBG 196/1; BV 128/4 | Finanzbericht |
| 19 | Mineralölsteuer → SFSV (Strassenanteil) | 1'264 | budget | Verkehr › Strassenverkehr | BV 86/3; MinVG | SPEZ |
| 20 | Mineralölsteuer → NAF (Zuschlag) | 1'672 | sonderrechnung | NAF | BV 86/3; MinVG | SPEZ |

Total 20 Bänder = 19 recherchierte Regeln + Aufteilung der Mineralölsteuer
(1'264 SFSV + 1'672 NAF-Zuschlag = 2'936). Die fünf Sonderrechnungs-Ziele
heissen Sonderrechnungen: rechts mit Name und Betrag bezeichnet; der Tooltip
vermerkt «Sonderrechnung, nicht im Ausgaben-Total enthalten»; sie sind nicht
Teil der Ausgaben von 87'569.9.

## Kleine Zweckbindungen (< 100 Mio.) – Fussnote im Diagramm, keine Bänder

Mineralölsteuer Fluganteil → Luftfahrt-Spezialfinanzierungen 46; Abwasserabgabe 66; vorgezogene Entsorgungsgebühren (Batterien/Glas) 53; Altlastenabgabe 50; Wehrpflichtersatz → Kantone 31; LSVA → polizeiliche Kontrollen 28; Alkoholzehntel → Kantone/Suchtprävention 24; Tabakpräventionsfonds 11; Schlachtabgabe 3; Konzessionsabgabe Medienforschung 1. Total 313.

## Off-budget (kein Band, Vermerk)

Serafe (Radio-/Fernsehabgabe) 1'467 ist zweckgebunden, wird aber über Bilanzkonten **ausserhalb** der Erfolgsrechnung verbucht und ist nicht Teil der 87'829 — kein Band in der Finanzierungssicht; Hinweistext im Diagramm.

## Doppelzähl-Regeln (nie als eigene Einnahme verwenden)

- BIF-«Mineralölsteuer» 264 ist die Einlage des SFSV in den BIF (Transfer), keine zweite Einnahme.
- «Kantonsanteil Mineralölsteuer» 315 steckt bereits in den SFSV-Beiträgen an Strassenlasten.
- NAF-Kompensationsbeitrag Kantone 60 und BIF-Kantonsbeitrag 641 sind kantonales Geld.
- BIF (2'733) und NAF (2'835) sind Sonderrechnungen **ausserhalb** der Bundesrechnung; nur die sie speisenden Steuerzeilen sind Einnahmen.

## Präzisierungen zu den fünf Prototyp-Regeln

- Alle fünf Beträge bestätigt; Regeln: Verrechnungssteuer 10 % Rückverteilung, DBST 21,2 % Kantonsanteil.
- Mineralölsteuer 2'936 = Strassenanteil, aufgeteilt in zwei Bänder: SFSV 1'264 (budget, Verkehr › Strassenverkehr; SFSV ist Teil des Gesamthaushalts) + NAF-Zuschlag 1'672 (sonderrechnung, Ziel NAF). Der Fluganteil (46) ist separates Kleinst-Band. Die 10 %-Grundsteuer-Komponente für den NAF war 2025 rechtlich vorgesehen, aber null («aktuell nicht in den NAF eingelegt») — Chart soll das nicht als bezahlt zeigen.
- MWST-Zweckbindungen: EFV-Kontrolltotal 6'625 vs. drei Komponenten 4'718 + 1'099 + 758 = 6'575 — 50 Mio. (0,8 %) bleiben offen ausgewiesen, nicht weggebucht.
