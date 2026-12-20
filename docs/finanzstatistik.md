# Finanzstatistik (Gesamtstaat-Ansicht, FR-019)

Datenbasis: EFV, Finanzstatistik (FS-Modell), Datenjahr 2024 (definitive
Publikation vom 27.08.2026). Open Government Data:
[Finanzstatistik-Dashboard](https://www.data.finance.admin.ch/superset/dashboard/finanzstatistik_national/);
verwendet werden `standardauswertung.csv` (Einnahmen, Ausgaben nach Funktion)
und die Transfermatrix `trn_fir-d.xlsx` bzw. `trn_ausgaben_funk-d.xlsx`.
Der Build nutzt den dokumentierten Auszug `STATE` in `scripts/build_data.py`
(Werte in Mio. CHF); die harte Pforte prüft die Summen gegen das amtliche
«Staat»-Total (FR-011).

Kontrolltotal 2024: Einnahmen 266'196.6, Ausgaben 262'942.8. Summe der Ebenen
332'307.3 / 329'053.7, davon 66'110.9 interne Transfers (beide Seiten gleich).

| Ebene | Einnahmen | Ausgaben |
|-------|-----------|----------|
| Bund | 86'545.1 | 86'385.4 |
| Kantone | 109'186.5 | 109'595.2 |
| Gemeinden | 59'104.0 | 60'855.6 |
| Sozialversicherungen | 77'471.7 | 72'217.5 |

Einnahmen nach Art: Steuern und Beiträge (40), Regalien/Gebühren/Entgelte
(41–42), Transfers von Privaten und Ausland (46/486/67 abzüglich erhaltener
Transfers anderer Ebenen), übrige und Finanzeinnahmen (Rest). Ausgaben nach
Funktion: zehn Gruppen nach Funktionscode (0–9), abzüglich der an andere
Ebenen geleisteten Transferausgaben. Transfers zwischen den Ebenen werden je
Ebenenpaar saldiert und einmal gezeigt (Bund→Kantone 27'873.6; Bund→Gemeinden
0.1; Bund→Sozialversicherungen 19'833.2; Gemeinden→Kantone 866.1;
Sozialversicherungen→Kantone 232.4).

Refresh: nach der definitiven Publikation im Sommer `STATE` und diese Tabelle
nachziehen; Abweichungen sind ein Befund (FR-013, NFR-002).
