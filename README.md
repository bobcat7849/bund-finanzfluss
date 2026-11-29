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

Vor jedem Daten-Commit `data/budget.js` neu bauen und mit `git diff data/budget.js` prüfen.

Beim Jahreswechsel zusätzlich den statischen Fusszeilen-Jahrgang in `index.html` (`#foot-source`) nachziehen — `js/main.js` überschreibt die Zeile beim Laden aus `meta`, der No-JS-Fallback muss aber zum Datenstand passen.

## Ladezeit-Audit

NFR-001: bei 10 Mbit/s und leerem Cache in höchstens 2 s interaktionsbereit. Die Seite lädt eine gepinnte ECharts-Version vom CDN (5.5.1), keine blockierenden Assets, Systemfonts und nur eine Chart-Bibliothek. Die Messung (Lighthouse/DevTools, gedrosselt) ist ein einmaliger manueller Schritt vor dem Launch und wird bei jedem Daten-Refresh wiederholt.

## Status

- Produktionsgerüst: statisches Skelett (`index.html`), Design-Tokens (`css/base.css`, `css/sankey.css`), ES-Module (`js/`) mit CDN-Fallback für ECharts, Sankey-Chart, HTML-Label-Overlay mit Tooltips, Fokus-Modus sowie Legende und Fussnoten der Zweckbindungen aus `data/budget.js`.
- UI-Prototyp validiert: Variante A «Voll-Sankey» (Branch `prototype/sankey-ui`) mit Fokus-Drilldown, zweckgebundenen Steuerflüssen und einheitlicher Label-Spalte links.
- Umsetzung läuft über den Issue-Workflow in diesem Repo.
