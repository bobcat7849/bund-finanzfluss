# Finanzstatistik (Gesamtstaat-Ansicht, FR-019)

Datenbasis: EFV, Finanzstatistik (FS-Modell), Datenjahr 2024 (definitive
Publikation vom 27.08.2026), Ebenen Bund, Kantone und Gemeinden (ohne
Sozialversicherungen). Open Government Data:
[Finanzstatistik-Dashboard](https://www.data.finance.admin.ch/superset/dashboard/finanzstatistik_national/);
verwendet werden `standardauswertung.csv` (Einnahmen, Ausgaben nach Funktion
und Art) und die Transfermatrix `trn_fir-d.xlsx` bzw.
`trn_ausgaben_funk-d.xlsx`. Der Build nutzt den dokumentierten Auszug `STATE`
in `scripts/build_data.py` (Werte in Mio. CHF); die harte Pforte prüft die
Summen gegen das Kontrolltotal Bund/Kantone/Gemeinden (FR-011).

Kontrolltotal 2024: Einnahmen 209'283.1, Ausgaben 211'283.6. Summe der Ebenen
254'835.7 / 256'836.2, davon 45'552.6 interne Transfers.

| Ebene | Einnahmen | Ausgaben |
|-------|-----------|----------|
| Bund | 86'545.1 | 86'385.4 |
| Kantone | 109'186.5 | 109'595.2 |
| Gemeinden | 59'104.0 | 60'855.6 |

Einnahmen nach Art: Steuern und Beiträge (40), Regalien/Gebühren/Entgelte
(41–42), Transfers von aussen (46/486/67 abzüglich erhaltener Transfers
anderer Ebenen), übrige und Finanzeinnahmen (Rest). Ausgaben nach Funktion:
zehn Gruppen nach Funktionscode (0–9), abzüglich der an andere Ebenen
geleisteten Transferausgaben; separat ausgewiesen sind die Schuldzinsen
(Zinsausgaben 340: Bund 1'262.5, Kantone 547.8, Gemeinden 638.0) und die
Verteidigung (Funktion 16, ohne Transfers an andere Ebenen: Bund 5'926.2,
Kantone 246.9, Gemeinden 234.8). Transfers zwischen Bund, Kantonen und
Gemeinden werden je Ebenenpaar saldiert und einmal gezeigt (Bund→Kantone
27'873.6; Bund→Gemeinden 0.1; Gemeinden→Kantone 866.1).

Refresh: nach der definitiven Publikation im Sommer `STATE` und diese Tabelle
nachziehen; Abweichungen sind ein Befund (FR-013, NFR-002).
