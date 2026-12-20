# bund-finanzfluss

Visualisierung des Schweizer Bundeshaushalts (Einnahmen links, Ausgaben rechts) als Sankey-Diagramm, basierend auf den offiziellen EFV-Open-Government-Daten.

## Lokal starten

```sh
python3 -m http.server 8123
```

Dann <http://localhost:8123/> öffnen. Die Seite braucht keinen Build-Schritt: `index.html`, `css/`, `js/` und der Datenstand `data/budget.js` werden direkt ausgeliefert.

## Veröffentlichung

Jeder Push auf `main` baut die Daten neu und veröffentlicht die Seite über GitHub Actions (`.github/workflows/pages.yml`, ADR-0003). Schlägt die Summenprüfung des Builds fehl (FR-011), wird nichts veröffentlicht.

Launch-Checkliste (einmalig, menschlich):

1. Repository `bobcat7849/bund-finanzfluss` public stellen (C-006).
2. Settings → Pages → Source auf «GitHub Actions» setzen.
3. Workflow einmal über Actions → Pages → Run workflow starten.

## Daten-Refresh

Die Seite zeigt die letzte Staatsrechnung (FR-010, NFR-002). Nach beiden EFV-Publikationen neu bauen und veröffentlichen, spätestens 14 Tage danach:

- **März – Staatsrechnung** des Vorjahres: `data/raw/bundeshaushalt_de.csv` neu laden, `python3 scripts/build_data.py`, kuratierte Prüfrunde von `docs/earmarks.md` gegen die neue EFV-Publikation, `data/budget.js` neu bauen und committen. Das Deploy läuft automatisch.
- **August – Voranschlag**: gleicher Ablauf; das angezeigte Jahr wechselt erst mit der Staatsrechnung im März.
- **ESTV-MWST-Statistik** (jährlich): neueste Ausgabe prüfen — Blatt «T 4.1», Stufe Abschnitt, Spalte Netto-Steuerforderung. `MWST_SECTIONS` in `scripts/build_data.py` und die Rohwerte-Tabelle in `docs/branchen.md` nachziehen, `meta.origin.mwst.dataYear` setzen. Das Datenjahr darf vom Rechnungsjahr abweichen (NFR-002).
- **BFS-VGR-Produktionskonto** (jährlich, FR-018): neueste Ausgabe von «Produktionskonto nach Branchen (aggregiert nach Abschnitten)» prüfen (verifiziert: Tabelle je-d-04.02.03.02, Asset 36813485). Bruttowertschöpfungs-Anteile, Ausschlüsse O/T samt Begründung und Renormierung in `DBST_KEY` und `docs/branchen.md` nachziehen, `meta.origin.dbst.dataYear` setzen. Die Ausgabe deckt 1995–2025; gezogen wird derzeit bewusst das mit der MWST konsistente Datenjahr 2024.
- **EFV-Finanzstatistik** (jährlich, FR-019): definitive Publikation im Sommer prüfen; `STATE` in `scripts/build_data.py` und `docs/finanzstatistik.md` nachziehen; der Build prüft gegen das amtliche «Staat»-Total (FR-011).
- **EFV-Datenbank der Bundessubventionen** (jährlich, FR-017): Rechnungsjahr in der [Subventionsdatenbank](https://www.data.finance.admin.ch/superset/dashboard/subventionen/) auswählen und prüfen; `SUBSIDIES` in `scripts/build_data.py` und die Regeltabelle in `docs/subsidies.md` nachziehen, `meta.subsidies.dataYear` setzen. Querverweis gegen die Botschaft zur Staatsrechnung (z. B. Direktzahlungen Landwirtschaft) für die Plausibilität; Definition und Abgrenzung (enge Definition, EFK-Aufgaben- und Subventionsüberprüfung) sowie die Prüfliste stehen in `docs/subsidies.md`. Die Subventionsquelle bleibt in Legende und Tooltips; `#foot-source`/`sourceLine` werden nur bei Änderung des Quellen-Katalogs nachgezogen. Abweichungen sind ein Befund, kein stiller Import — der Build prüft Positionen, Schema und Bandsummen hart (FR-017/FR-011).
- **Abgleich**: die Prüfliste «Refresh-Abgleich» in `docs/branchen.md` listet die nachzuziehenden Artefakte und das Übernahme-Datum; der Build bleibt die harte Pforte.

Vor jedem Daten-Commit `data/budget.js` neu bauen und mit `git diff data/budget.js` prüfen.

Beim Jahreswechsel zusätzlich den statischen Fusszeilen-Jahrgang in `index.html` (`#foot-source`) nachziehen — inklusive der Herkunfts-Datenjahre (ESTV-MWST und BFS-VGR, derzeit 2024) — und gegen `meta.origin` (`dataYear`) abgleichen; die dynamische Quellenzeile (`sourceLine`) nennt bewusst nur die Quellen und wird nur bei Änderungen des Quellen-Katalogs nachgezogen.

## Ladezeit-Audit

NFR-001: bei 10 Mbit/s und leerem Cache in höchstens 2 s interaktionsbereit. Die Seite lädt eine gepinnte ECharts-Version vom CDN (5.5.1), keine blockierenden Assets, Systemfonts und nur eine Chart-Bibliothek. Die Messung (Lighthouse/DevTools, gedrosselt) ist ein einmaliger manueller Schritt vor dem Launch und wird bei jedem Daten-Refresh wiederholt.

## Geräte- und Browserpass (NFR-003/004/005/006)

Manueller Pass (die Chromium-Akzeptanzsuite wurde auf Wunsch entfernt): 390/800 px ohne horizontalen Scroll, Touch-Tooltip-then-Focus, Tooltips bei Tastaturfokus/Esc/Aussenklick, 200 % Zoom und ein Kontrast-Audit aus den effektiven Computed Styles. Automatisiert bleiben nur die Unit-Tests (`node --test js tests/structure.test.mjs`).

Kontrast (gemessen, WCAG 2.1 AA):

| Paar | Verhältnis |
| --- | --- |
| Fliesstext `--ink` auf `--paper` | 14.81:1 |
| Nebentext `--muted` auf `--paper` (Legende, Fussnoten, Brotkrume, Fusszeile) | 5.21:1 |
| Saldo `--accent` auf `--paper` | 6.61:1 |
| Band-Bezeichnung `--earmark` auf Weiss | 6.92:1 |
| Bezeichnungen `--ink` auf Weiss | 16.06:1 |
| Sonderrechnungs-Bezeichnung `--muted` auf Weiss | 5.65:1 |
| Tooltip weiss auf `#0d1f26` (auch `tip__muted`/`tip__small`) | 10.64:1 |
| Bernstein-Band auf Chart-Fläche (Deckkraft 1,0) | 6.15:1 |
| Bernstein-Band auf grauem Fluss `--flow` (Deckkraft 1,0) | 3.57:1 |
| Schätzungs-Fluss `--estimate-flow` auf Chart-Fläche (Deckkraft 1,0) | 6.85:1 |
| Schätzungs-Fluss `--estimate-flow` auf grauem Fluss `--flow` (Deckkraft 1,0) | 3.97:1 |
| Subventionsband `--subsidy-band` auf Chart-Fläche (Deckkraft 1,0) | 6.44:1 |
| Subventionsband `--subsidy-band` auf grauem Fluss `--flow` (Deckkraft 1,0) | 3.74:1 |

Manueller Gerätepass vor dem Launch (nicht CI-fähig, braucht Safari/WebKit und echte Geräte; ohne Safari-Zugang als `needs-human` melden):

- [ ] Letzte zwei Hauptversionen Chrome, Edge, Firefox und Safari (Desktop): Darstellung, Fokus-Modus, Tooltips, «← zurück».
- [ ] Mobile Safari (iOS) und Chrome (Android): erster Tap zeigt den Tooltip, zweiter Tap auf dasselbe Element den Fokus; Band-Bezeichnungen zeigen nur den Tooltip.
- [ ] 390 px auf einem echten Gerät (oder DevTools-Gerätemulation): kein horizontales Scrollen, lesbar, fingerbreite Ziele.

## Status

- Produktionsgerüst: statisches Skelett (`index.html`), Design-Tokens (`css/base.css`, `css/sankey.css`), ES-Module (`js/`) mit CDN-Fallback für ECharts, Sankey-Chart, HTML-Label-Overlay mit Tooltips, Fokus-Modus sowie Legende und Fussnoten der Zweckbindungen aus `data/budget.js`.
- UI-Prototyp validiert: Variante A «Voll-Sankey» (Branch `prototype/sankey-ui`) mit Fokus-Modus, zweckgebundenen Steuerflüssen und einheitlicher Bezeichnungs-Spalte links.
- Umsetzung läuft über den Issue-Workflow in diesem Repo.
