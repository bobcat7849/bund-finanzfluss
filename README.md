# bund-finanzfluss — PROTOTYPE

PROTOTYPE: throwaway UI exploration. Not production code.

Swiss federal budget (Staatsrechnung 2025) as a Sankey page, three radically
different UI variants switchable with `?variant=A|B|C`.

## Run

```sh
python3 -m http.server 8123 --directory /home/vnls/projects/bund-finanzfluss
```

Open <http://localhost:8123/> (variant A), <http://localhost:8123/?variant=B>,
<http://localhost:8123/?variant=C>. The floating pill at the bottom switches
variants; ← / → work too.

## Variants

- **A — Voll-Sankey**: full-width Sankey, income left, "Bund" centre, expenses
  right. Labels are plain text (no pills); income labels sit in a far-left
  column and are clickable like their bars. Earmark bands run in a single curve
  from the left node to their destination at the far right, with no intermediate
  node; each band destination gets one left label (merged when several bands end
  there), anchored at the main band's source. Click a node to focus its subtree
  (breadcrumb
  "← zurück" returns to the full view); an expense focus keeps only the taxes
  that contribute to that area and hides the rest behind an invisible residual.
  Rules and 2025 amounts in `BUDGET.earmarks`.
- **B — Kontenblick**: accounting sheet. Compact static Sankey on the left,
  detail panel on the right with the sub-levels as bar lists.
- **C — Storytelling**: mobile-first vertical story, three headline numbers,
  simplified Sankey (top 6 + Übrige), "Details einblenden" for level 2.

## Data

`data/raw/bundeshaushalt_de.csv` is the EFV Open Government Data CSV
(bundesfinanzen_gesamthaushalt). `scripts/build_data.py` (stdlib only) turns the
2025 rows into `data/budget.js` (values in Mio. CHF):

```sh
python3 scripts/build_data.py
```

Source: <https://opendata.swiss/de/dataset/bundesfinanzen-gesamthaushalt>
