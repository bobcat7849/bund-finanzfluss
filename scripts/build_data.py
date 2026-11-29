#!/usr/bin/env python3
"""PROTOTYPE: throwaway data builder for bund-finanzfluss.

Parses the EFV Open Government Data CSV (Bundesfinanzen - Gesamthaushalt)
into data/budget.js. Stdlib only. Values are converted to Mio. CHF.
"""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw" / "bundeshaushalt_de.csv"
OUT = ROOT / "data" / "budget.js"

YEAR = "2025"
TOPIC_INCOME = "Einnahmen"
TOPIC_EXPENSE = "Ausgaben nach Aufgabengebiet"


def load_rows():
    with RAW.open(encoding="utf-8") as fh:
        return [r for r in csv.DictReader(fh) if r["year"] == YEAR and r["unit"] == "CHF"]


def mio(value):
    return round(float(value) / 1_000_000, 1)


def build_side(rows, topic, level_group, level_item):
    """Build {name, total, children:[{name,value,children?}]} for one side."""
    side = [r for r in rows if r["topic"] == topic]
    total_rows = [r for r in side if r["category_level"] == "1" and r["category_level_1"]]
    if len(total_rows) != 1:
        raise SystemExit(f"{topic}: expected one total row, got {len(total_rows)}")
    total = mio(total_rows[0]["value"])

    groups = []
    index = {}
    for r in side:
        if r["category_level"] != str(level_group) or not r["value"]:
            continue
        node = {"name": r[f"category_level_{level_group}"], "value": mio(r["value"]), "children": []}
        groups.append(node)
        index[node["name"]] = node

    skipped = []
    for r in side:
        if r["category_level"] != str(level_item) or not r["value"]:
            continue
        parent_name = r[f"category_level_{level_group}"]
        if parent_name not in index:
            skipped.append(r[f"category_level_{level_item}"])
            continue
        index[parent_name]["children"].append(
            {"name": r[f"category_level_{level_item}"], "value": mio(r["value"])}
        )

    groups.sort(key=lambda n: n["value"], reverse=True)
    for g in groups:
        g["children"].sort(key=lambda n: n["value"], reverse=True)
        child_sum = round(sum(c["value"] for c in g["children"]), 1)
        if g["children"] and abs(child_sum - g["value"]) > max(0.5, g["value"] * 0.001):
            print(f"  ! {g['name']}: children {child_sum} != group {g['value']}")
        if not g["children"]:
            del g["children"]

    group_sum = round(sum(g["value"] for g in groups), 1)
    print(f"{topic}: total {total} Mio, groups {group_sum} Mio ({len(groups)}), skipped {skipped}")
    if abs(group_sum - total) > max(1.0, total * 0.001):
        raise SystemExit(f"{topic}: groups do not sum to total")

    return {"name": "Einnahmen" if topic == TOPIC_INCOME else "Ausgaben", "total": total, "children": groups}


EARMARKS = [
    {
        "tax": "Mehrwertsteuer",
        "purpose": "AHV",
        "purposeLabel": "AHV (Zweckbindung)",
        "binding": "Zweckbindung",
        "expense": "Altersversicherung",
        "amount": 4718.0,
        "base": "Mehrwertsteuer",
        "rule": "17,23 % des Mehrwertsteuer-Ertrags",
        "note": (
            "1,4 Prozentpunkte der MWST sind für die AHV bestimmt (1,0 seit 2000, "
            "0,4 aus AHV 21, in Kraft seit 2024). 2025 flossen 4'718 Mio. CHF an den AHV-Fonds."
        ),
        "source": "EFV, Spezialfinanzierungen 2025, Abschnitt AHV/IV",
        "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
        "legal": "Art. 130 Abs. 3 BV; SR 641.203.2; AHVG Art. 103",
        "legalUrl": "https://www.fedlex.admin.ch/eli/cc/2023/496/de",
    },
    {
        "tax": "Spielbankenabgabe",
        "purpose": "AHV",
        "purposeLabel": "AHV (Zweckbindung)",
        "binding": "Zweckbindung",
        "expense": "Altersversicherung",
        "amount": 351.7,
        "base": "Spielbankenabgabe",
        "rule": "100 % der Spielbankenabgabe",
        "note": (
            "Die Abgabe geht an den AHV-Ausgleichsfonds (2025: 364 Mio. CHF, mit zwei Jahren "
            "Verzögerung). Kantonsanteile der B-Spielbanken laufen ausserhalb dieser Rechnung."
        ),
        "source": "EFV, Spezialfinanzierungen 2025, Abschnitt Spielbankenabgabe",
        "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
        "legal": "Art. 106 BV; Art. 119 BGS",
        "legalUrl": "https://www.fedlex.admin.ch/eli/cc/2018/795/de",
    },
    {
        "tax": "Verrechnungssteuer",
        "purpose": "Kantone",
        "purposeLabel": "Kantone (Anteile)",
        "binding": "Kantonsanteil",
        "expense": "Anteile an Bundeseinnahmen",
        "amount": 597.0,
        "base": "Verrechnungssteuer",
        "rule": "10 % des Reinertrags",
        "note": "Der Kantonsanteil an der Verrechnungssteuer beträgt 10 %; 2025 zahlte der Bund 597 Mio. CHF an die Kantone.",
        "source": "EFV, Staatsrechnung 2025, Band 1B, Anhang 81/11",
        "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/XLL9dGXACAmj/SR%20-%20Band%20Ib%20Finanzbericht%20DE.pdf",
        "legal": "Art. 2 VStG",
        "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1966/371_385_384/de",
    },
    {
        "tax": "Direkte Bundessteuer und Ergänzungssteuer",
        "purpose": "Kantone",
        "purposeLabel": "Kantone (Anteile)",
        "binding": "Kantonsanteil",
        "expense": "Anteile an Bundeseinnahmen",
        "amount": 6818.0,
        "base": "Direkte Bundessteuer und Ergänzungssteuer",
        "rule": "21,2 % des Rohertrags",
        "note": (
            "Der Kantonsanteil an der direkten Bundessteuer beträgt seit der Steuervorlage 17 "
            "(2020) 21,2 % (Art. 196 DBG; die BV verlangt mindestens 17 %). 2025: 6'818 Mio. CHF."
        ),
        "source": "EFV, Staatsrechnung 2025, Band 1B, Anhang 81/11",
        "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/XLL9dGXACAmj/SR%20-%20Band%20Ib%20Finanzbericht%20DE.pdf",
        "legal": "Art. 196 Abs. 1 DBG; Art. 128 Abs. 4 BV",
        "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1991/1184_1184_1184/de",
    },
    {
        "tax": "Übrige Verbrauchssteuern",
        "base": "Mineralölsteuer",
        "purpose": "Strassen",
        "purposeLabel": "Strassen (Mineralöl)",
        "binding": "Zweckbindung",
        "expense": "Strassenverkehr",
        "amount": 2936.0,
        "rule": "60 % der Grundsteuer und 100 % des Zuschlags",
        "note": (
            "1'264 Mio. CHF gingen an die Spezialfinanzierung Strassenverkehr, 1'672 Mio. CHF "
            "an den NAF (Mineralölsteuerzuschlag). Die 10 % der Grundsteuer für den NAF sind "
            "2024–2028 im allgemeinen Haushalt einbehalten."
        ),
        "source": "EFV, Spezialfinanzierungen 2025, Abschnitte SFSV und NAF",
        "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
        "legal": "Art. 86 Abs. 3 BV; MinVG",
        "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1985/834_834_834/de",
    },
]


def tax_values(rows):
    """All level-4/5 income names -> Mio. CHF for the base values."""
    values = {}
    for r in rows:
        if r["topic"] != TOPIC_INCOME or not r["value"]:
            continue
        level = r["category_level"]
        if level in ("4", "5"):
            values[r[f"category_level_{level}"]] = mio(r["value"])
    return values


def attach_earmarks(budget, rows):
    values = tax_values(rows)
    for rule in EARMARKS:
        base = rule["base"]
        if base not in values:
            raise SystemExit(f"earmark base not found in CSV: {base}")
        rule["baseValue"] = values[base]
    budget["earmarks"] = EARMARKS
    budget["earmarksTotal"] = round(sum(r["amount"] for r in EARMARKS), 1)


def main():
    rows = load_rows()
    income = build_side(rows, TOPIC_INCOME, 3, 4)
    expenses = build_side(rows, TOPIC_EXPENSE, 2, 3)
    saldo = round(income["total"] - expenses["total"], 1)

    budget = {
        "meta": {
            "year": int(YEAR),
            "label": "Staatsrechnung 2025",
            "source": "EFV, Bundesfinanzen – Gesamthaushalt (Open Government Data)",
            "sourceUrl": "https://opendata.swiss/de/dataset/bundesfinanzen-gesamthaushalt",
            "unit": "Mio. CHF",
        },
        "totals": {"income": income["total"], "expenses": expenses["total"], "saldo": saldo},
        "income": income,
        "expenses": expenses,
    }
    attach_earmarks(budget, rows)

    OUT.write_text(
        "// PROTOTYPE: throwaway UI exploration for bund-finanzfluss\n"
        "// Generated by scripts/build_data.py from data/raw/bundeshaushalt_de.csv\n"
        f"const BUDGET = {json.dumps(budget, ensure_ascii=False, indent=2)};\n",
        encoding="utf-8",
    )
    print(f"wrote {OUT} — Einnahmen {income['total']} / Ausgaben {expenses['total']} / Saldo {saldo} Mio. CHF")


if __name__ == "__main__":
    main()
