# bund-finanzfluss

Visualisierung des Schweizer Bundeshaushalts (Einnahmen links, Ausgaben rechts) als Sankey-Diagramm, basierend auf den offiziellen EFV-Open-Government-Daten.

## Lokal starten

```sh
python3 -m http.server 8123
```

Dann <http://localhost:8123/> öffnen. Die Seite braucht keinen Build-Schritt: `index.html`, `css/`, `js/` und der Datenstand `data/budget.js` werden direkt ausgeliefert.

## Status

- Produktionsgerüst: statisches Skelett (`index.html`), Design-Tokens (`css/base.css`, `css/sankey.css`), ES-Module (`js/`) mit CDN-Fallback für ECharts; das Diagramm folgt mit [#1.4].
- UI-Prototyp validiert: Variante A «Voll-Sankey» (Branch `prototype/sankey-ui`) mit Fokus-Drilldown, zweckgebundenen Steuerflüssen und einheitlicher Label-Spalte links.
- Umsetzung läuft über den Issue-Workflow in diesem Repo.
