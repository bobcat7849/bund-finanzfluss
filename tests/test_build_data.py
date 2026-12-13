"""Tests für scripts/build_data.py (FR-009…FR-013, C-002, C-003, C-007).

Alle Tests fahren den Build mit Fixture-CSVs in einem temporären Verzeichnis;
Geschäftswerte aus data/raw werden nie geprüft. Einzige Ausnahme ist TC-3.11:
zwei Builds über die committete CSV müssen bytegleich sein (nur Determinismus).
Stdlib only (C-007), daher unittest.
"""

import ast
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "build_data.py"
COMMITTED_CSV = ROOT / "data" / "raw" / "bundeshaushalt_de.csv"

sys.path.insert(0, str(ROOT))
from scripts.build_data import SONDERRECHNUNG_NOTE

TOPIC_INCOME = "Einnahmen"
TOPIC_EXPENSE = "Ausgaben nach Aufgabengebiet"
TOPIC_BALANCE = "Bilanz"
HEADER = [
    "topic",
    "variable_id",
    "variable_name",
    "unit",
    "year",
    "value",
    "category_level",
    "category_level_1",
    "category_level_2",
    "category_level_3",
    "category_level_4",
    "category_level_5",
    "category_level_6",
    "category_level_7",
    "category_level_8",
    "path",
]

# Fixture-Bäume im EFV-Schema: Einnahmen mit Gruppen (level 3), Positionen
# (level 4) und Basiszeilen (level 5), Ausgaben mit Gruppen (level 2) und
# Kindern (level 3). Werte in Mio. CHF, der Writer schreibt CHF-Werte.
INCOME = {
    "Fiskaleinnahmen": {
        "Direkte Bundessteuer und Ergänzungssteuer": {
            "Direkte Bundessteuer natürliche Personen": 60.0,
            "Direkte Bundessteuer juristische Personen": 240.0,
        },
        "Mehrwertsteuer": {
            "MWST, Allgemeine Bundesmittel": 150.0,
            "Krankenversicherung 5%": 50.0,
        },
        "Übrige Verbrauchssteuern": {
            "Tabaksteuer": 1932.0415,
            "Spirituosensteuer": 214.0,
            "Mineralölsteuer": 100.0,
            "Netzzuschlag": 1228.0,
        },
        "Verkehrsabgaben": {
            "Automobilsteuer": 50.0,
            "Nationalstrassenabgabe": 50.0,
            "Schwerverkehrsabgabe": 50.0,
        },
        "Lenkungsabgaben": {
            "Lenkungsabgabe VOC": 20.0,
            "CO₂-Abgabe": 60.0,
            "Altlastenabgabe": 20.0,
        },
        "Verrechnungssteuer": 40.0,
        "Spielbankenabgabe": 10.0,
    }
}

# Kindwerte ×100 gegenüber den Einnahmen: die harte Bandsummen-Pforte (FR-012)
# verlangt, dass die kuratierten On-Budget-Bänder (absolute Mio.-Beträge) in
# ihre Kindknoten passen.
EXPENSES = {
    "Soziale Wohlfahrt": {
        "Altersversicherung": 40000.0,
        "Krankenversicherung": 10000.0,
    },
    "Verkehr": {
        "Strassenverkehr": 20000.0,
        "Schienenverkehr und öffentlicher Verkehr": 30000.0,
    },
    "Umwelt und Raumordnung": {"Umwelt": 5000.0},
    "Wirtschaft": {"Energie": 10000.0},
    "Landwirtschaft und Ernährung": {"Landwirtschaft und Ernährung": 5000.0},
    "Kultur und Freizeit": {"Kulturförderung": 500.0},
    "Finanzen und Steuern": {"Anteile an Bundeseinnahmen": 15000.0},
}

# Doppelzähl-Zeilen (docs/earmarks.md): nie als eigene Einnahme/Band verwenden.
DOUBLE_COUNT_ROWS = (
    "Kantonsanteil Mineralölsteuer",
    "Kompensationsbeitrag Kantone NAF",
    "BIF-Kantonsbeitrag",
)


def round_mio(value):
    return round(value, 1)


# Die Einnahmen-Fixture wird beim Schreiben ×100 skaliert, damit die harte
# Einnahme-Pforte (Bandsumme je Einnahme ≤ Wert der Einnahme, FR-011-Toleranz)
# realistische Grössenverhältnisse sieht. Die Tabaksteuer bleibt unskaliert,
# damit TC-3.10 die CHF→Mio-Rundung an 1'932.0415 prüfen kann.
INCOME_SCALE = 100
UNSCALED_INCOME = {"Tabaksteuer"}


def income_scaled(name, value):
    return value * (1 if name in UNSCALED_INCOME else INCOME_SCALE)


def income_item_value(name, item):
    if isinstance(item, dict):
        return round_mio(
            sum(income_scaled(leaf, value) for leaf, value in item.items())
        )
    return round_mio(income_scaled(name, item))


def income_group_value(group):
    return round_mio(
        sum(income_item_value(item, value) for item, value in INCOME[group].items())
    )


INCOME_CHILD_SUM = round_mio(
    sum(
        income_item_value(item, value)
        for item, value in INCOME["Fiskaleinnahmen"].items()
    )
)


def write_csv(
    path,
    *,
    income=None,
    expenses=None,
    years=(2025,),
    per_year_scale=None,
    bilanz_years=(),
    income_group_values=None,
    income_total_delta=0.0,
    extra_income_leaves=(),
):
    """Fixture-CSV im EFV-Schema schreiben; Summen werden konsistent gerechnet."""
    income = INCOME if income is None else income
    expenses = EXPENSES if expenses is None else expenses
    per_year_scale = per_year_scale or {}
    income_group_values = income_group_values or {}

    rows = []
    for year in years:
        scale = per_year_scale.get(year, 1.0)

        def add(topic, names, value, scale=scale, year=year):
            rows.append((topic, names, value * scale, year))

        groups = []
        for group, items in income.items():
            item_rows = []
            for item, leaves in items.items():
                if isinstance(leaves, dict):
                    for leaf, value in leaves.items():
                        add(
                            TOPIC_INCOME,
                            [TOPIC_INCOME, "Laufende Einnahmen", group, item, leaf],
                            income_scaled(leaf, value),
                        )
                    item_rows.append(
                        (
                            item,
                            round(
                                sum(
                                    income_scaled(leaf, value)
                                    for leaf, value in leaves.items()
                                ),
                                4,
                            ),
                        )
                    )
                else:
                    item_rows.append((item, income_scaled(item, leaves)))
            group_value = income_group_values.get(
                group, round(sum(v for _, v in item_rows), 4)
            )
            groups.append((group, group_value))
            for item, value in item_rows:
                add(
                    TOPIC_INCOME,
                    [TOPIC_INCOME, "Laufende Einnahmen", group, item],
                    value,
                )
            for leaf in (
                extra_income_leaves if group == "Übrige Verbrauchssteuern" else ()
            ):
                add(
                    TOPIC_INCOME, [TOPIC_INCOME, "Laufende Einnahmen", group, leaf], 1.0
                )
        if income:
            for group, value in groups:
                add(TOPIC_INCOME, [TOPIC_INCOME, "Laufende Einnahmen", group], value)
            group_sum = round(sum(value for _, value in groups), 4)
            add(TOPIC_INCOME, [TOPIC_INCOME, "Laufende Einnahmen"], group_sum)
            add(TOPIC_INCOME, [TOPIC_INCOME], round(group_sum + income_total_delta, 4))

        expense_groups = []
        if expenses:
            for group, children in expenses.items():
                for child, value in children.items():
                    add(TOPIC_EXPENSE, [TOPIC_EXPENSE, group, child], value)
                expense_groups.append((group, round(sum(children.values()), 4)))
            for group, value in expense_groups:
                add(TOPIC_EXPENSE, [TOPIC_EXPENSE, group], value)
            add(
                TOPIC_EXPENSE,
                [TOPIC_EXPENSE],
                round(sum(v for _, v in expense_groups), 4),
            )

        for bilanz_year in bilanz_years:
            if bilanz_year == year:
                add(TOPIC_BALANCE, [TOPIC_BALANCE], 1.0)

    lines = [",".join(HEADER)]
    for number, (topic, names, value, year) in enumerate(rows, start=1):
        levels = ["" for _ in range(8)]
        for index, name in enumerate(names):
            levels[index] = name
        fields = [
            topic,
            str(number),
            names[-1],
            "CHF",
            str(year),
            f"{value * 1_000_000:.2f}",
            str(len(names)),
            *levels,
            " > ".join(names) + " (CHF)",
        ]
        lines.append(",".join(_quote(field) for field in fields))
    Path(path).write_text("\n".join(lines) + "\n", encoding="utf-8")


def _quote(field):
    if any(char in field for char in (",", '"')):
        return '"' + field.replace('"', '""') + '"'
    return field


def run_build(csv_path, out_path):
    return subprocess.run(
        [sys.executable, str(SCRIPT), "--csv", str(csv_path), "--out", str(out_path)],
        capture_output=True,
        text=True,
        check=False,
    )


class BuildTestCase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp_path = Path(tmp.name)
        self.csv = self.tmp_path / "fixture.csv"
        self.out = self.tmp_path / "budget.js"

    def build(self, **kwargs):
        write_csv(self.csv, **kwargs)
        return run_build(self.csv, self.out)

    def assert_build_ok(self, **kwargs):
        result = self.build(**kwargs)
        self.assertEqual(result.returncode, 0, result.stderr)
        return read_budget(self.out)

    def assert_build_aborts(self, message_parts, **kwargs):
        result = self.build(**kwargs)
        self.assertNotEqual(result.returncode, 0, result.stdout)
        for part in message_parts:
            self.assertIn(part, result.stderr)
        self.assertFalse(self.out.exists())
        return result.stderr


def read_budget(path):
    text = Path(path).read_text(encoding="utf-8")
    assert "const BUDGET =" in text
    payload = text.split("const BUDGET =", 1)[1].strip().rstrip(";")
    return json.loads(payload)


class TestSumChecks(BuildTestCase):
    """FR-011: Kinder vs. Gruppe und Gruppen vs. Total, Toleranz max(1, 0.1 %)."""

    def test_tc_3_1_children_sum_abort(self):
        self.assert_build_aborts(
            ["Fiskaleinnahmen", "Kinder", "≠ Gruppe"],
            income_group_values={"Fiskaleinnahmen": INCOME_CHILD_SUM - 1000.0},
        )

    def test_tc_3_1_children_sum_within_tolerance(self):
        budget = self.assert_build_ok(
            income_group_values={"Fiskaleinnahmen": INCOME_CHILD_SUM - 0.5}
        )
        self.assertEqual(budget["meta"]["year"], 2025)

    def test_tc_3_2_groups_vs_total_abort(self):
        groups = round_mio(sum(income_group_value(group) for group in INCOME))
        self.assert_build_aborts(
            [f"{groups:.1f}", f"{groups - 1000.0:.1f}", "≠ Total"],
            income_total_delta=-1000.0,
        )

    def test_tc_3_2_groups_vs_total_within_tolerance(self):
        self.assert_build_ok(income_total_delta=-0.9)


class TestExistenceChecks(BuildTestCase):
    """FR-012: Basiszeile, Einnahme und Ziel müssen existieren (Abbruch statt Weglassung)."""

    def test_tc_3_3_missing_base_aborts(self):
        income = copy.deepcopy(INCOME)
        del income["Fiskaleinnahmen"]["Übrige Verbrauchssteuern"]["Tabaksteuer"]
        self.assert_build_aborts(["Tabaksteuer", "Basiszeile"], income=income)

    def test_tc_3_3_duplicate_base_aborts(self):
        """FR-012: doppelter Basiszeilen-Name bricht ab statt still zu überschreiben."""
        income = copy.deepcopy(INCOME)
        income["Fiskaleinnahmen"]["Verkehrsabgaben"]["Tabaksteuer"] = 10.0
        self.assert_build_aborts(["Tabaksteuer", "doppelt"], income=income)

    def test_tc_3_4_missing_anchor_aborts(self):
        income = copy.deepcopy(INCOME)
        items = income["Fiskaleinnahmen"]
        items["Sonstige Verbrauchssteuern"] = items.pop("Übrige Verbrauchssteuern")
        self.assert_build_aborts(
            ["Übrige Verbrauchssteuern", "Einnahme"], income=income
        )

    def test_tc_3_5_missing_target_aborts(self):
        expenses = copy.deepcopy(EXPENSES)
        del expenses["Soziale Wohlfahrt"]["Altersversicherung"]
        self.assert_build_aborts(
            ["Soziale Wohlfahrt", "Altersversicherung"], expenses=expenses
        )

    def test_tc_3_5_target_with_wrong_group_aborts(self):
        expenses = copy.deepcopy(EXPENSES)
        expenses["Wirtschaft"]["Altersversicherung"] = expenses[
            "Soziale Wohlfahrt"
        ].pop("Altersversicherung")
        self.assert_build_aborts(
            ["Soziale Wohlfahrt › Altersversicherung"], expenses=expenses
        )

    def test_tc_3_5_band_sum_exceeds_child_aborts(self):
        """FR-012: On-Budget-Bandsumme je Kind ≤ Kindwert (harte Pforte)."""
        expenses = copy.deepcopy(EXPENSES)
        expenses["Soziale Wohlfahrt"]["Altersversicherung"] = 1000.0
        self.assert_build_aborts(
            ["Soziale Wohlfahrt › Altersversicherung", "Bandsumme", "Kindwert"],
            expenses=expenses,
        )

    def test_tc_3_5_band_sum_exceeds_anchor_aborts(self):
        """FR-012: Bandsumme je Einnahme ≤ Wert der Einnahme (kein negativer toBund)."""
        income = copy.deepcopy(INCOME)
        income["Fiskaleinnahmen"]["Mehrwertsteuer"] = {
            "MWST, Allgemeine Bundesmittel": 1.0,
            "Krankenversicherung 5%": 1.0,
        }
        self.assert_build_aborts(
            ["Einnahme «Mehrwertsteuer»", "Bandsumme", "Wert der Einnahme"],
            income=income,
        )


class TestYearAndTopics(BuildTestCase):
    """FR-010/FR-013: Jahr aus der CSV ableiten, Topics müssen vorhanden sein."""

    def test_tc_3_6_two_years_use_latest(self):
        budget = self.assert_build_ok(years=(2024, 2025), per_year_scale={2024: 2.0})
        self.assertEqual(budget["meta"]["year"], 2025)
        self.assertEqual(budget["meta"]["label"], "Staatsrechnung 2025")
        self.assertEqual(budget["totals"]["income"], round_mio(INCOME_CHILD_SUM))

    def test_tc_3_6_derived_year_follows_balance_sheet(self):
        budget = self.assert_build_ok(
            years=(2024, 2025),
            per_year_scale={2025: 3.0},
            bilanz_years=(2024,),
        )
        self.assertEqual(budget["meta"]["year"], 2024)
        self.assertEqual(budget["totals"]["income"], round_mio(INCOME_CHILD_SUM))

    def test_tc_3_6_single_year_is_derived_not_pinned(self):
        budget = self.assert_build_ok(years=(2024,))
        self.assertEqual(budget["meta"]["year"], 2024)
        self.assertEqual(budget["meta"]["label"], "Staatsrechnung 2024")

    def test_tc_3_7_missing_income_topic_aborts(self):
        self.assert_build_aborts(["Topic «Einnahmen» fehlt"], income={})

    def test_tc_3_7_missing_expense_topic_aborts(self):
        self.assert_build_aborts(
            ["Topic «Ausgaben nach Aufgabengebiet» fehlt"], expenses={}
        )


class TestHappyPath(BuildTestCase):
    """FR-009/FR-012: 20 Regeln, Fussnoten, Einheiten und Schema-Vertrag."""

    def test_tc_3_8_twenty_rules_and_curated_values(self):
        budget = self.assert_build_ok()
        rules = budget["earmarks"]
        self.assertEqual(len(rules), 20)
        self.assertTrue(all("baseValue" in rule for rule in rules))

        by_amount = {rule["amount"]: rule for rule in rules}
        self.assertEqual(by_amount[1932.0]["base"], "Tabaksteuer")
        self.assertEqual(by_amount[1932.0]["expenseChild"], "Altersversicherung")
        self.assertEqual(by_amount[1932.0]["anchor"], "Übrige Verbrauchssteuern")
        self.assertEqual(by_amount[4718.0]["base"], "Mehrwertsteuer")
        self.assertEqual(by_amount[4718.0]["expenseChild"], "Altersversicherung")
        self.assertEqual(by_amount[6818.0]["expenseGroup"], "Finanzen und Steuern")
        self.assertEqual(
            by_amount[6818.0]["base"], "Direkte Bundessteuer und Ergänzungssteuer"
        )
        self.assertEqual(by_amount[1099.0]["expenseChild"], "Krankenversicherung")
        self.assertEqual(by_amount[774.0]["base"], "Schwerverkehrsabgabe")
        self.assertEqual(by_amount[774.0]["zielArt"], "sonderrechnung")
        self.assertEqual(by_amount[774.0]["expenseGroup"], "BIF")
        self.assertEqual(by_amount[1228.0]["base"], "Netzzuschlag")
        self.assertEqual(by_amount[1228.0]["expenseGroup"], "Netzzuschlagsfonds")
        # Mineralölsteuer 2'936: SFSV 1'264 (budget) + NAF-Zuschlag 1'672 (Sonderrechnung).
        self.assertEqual(by_amount[1264.0]["zielArt"], "budget")
        self.assertEqual(by_amount[1264.0]["expenseChild"], "Strassenverkehr")
        self.assertEqual(by_amount[1672.0]["zielArt"], "sonderrechnung")
        self.assertEqual(by_amount[1672.0]["expenseGroup"], "NAF")
        self.assertEqual(1264.0 + 1672.0, 2936.0)
        self.assertEqual(budget["earmarksTotal"], 24736.7)

    def test_tc_3_8_sonderrechnung_destinations(self):
        budget = self.assert_build_ok()
        destinations = {item["name"]: item for item in budget["sonderrechnungen"]}
        self.assertEqual(
            destinations["NAF"]["total"],
            481.0 + 402.0 + 120.0 + 1672.0,
        )
        self.assertEqual(destinations["BIF"]["total"], 774.0 + 758.0 + 296.0)
        self.assertEqual(destinations["Netzzuschlagsfonds"]["total"], 1228.0)
        for item in destinations.values():
            self.assertIn(SONDERRECHNUNG_NOTE, item["note"])

        # Sonderrechnungs-Ziele stehen ausserhalb des Ausgabenbaums.
        targets = {
            (group["name"], child["name"])
            for group in budget["expenses"]["children"]
            for child in group.get("children", [])
        }
        for name in destinations:
            self.assertNotIn((name, name), targets)

    def test_tc_3_9_footnotes(self):
        budget = self.assert_build_ok()
        footnotes = {entry["kind"]: entry for entry in budget["footnotes"]}

        small = footnotes["smallPurposes"]
        self.assertEqual(len(small["items"]), 10)
        self.assertEqual(small["total"], 313.0)
        self.assertEqual(
            round(sum(item["amount"] for item in small["items"]), 1), 313.0
        )

        self.assertEqual(footnotes["offBudget"]["amount"], 1467.0)
        self.assertIn("ausserhalb", footnotes["offBudget"]["note"])

        openness = footnotes["openness"]
        self.assertEqual(openness["controlTotal"], 6625.0)
        self.assertEqual(openness["components"], 6575.0)
        self.assertEqual(openness["open"], 50.0)
        self.assertNotEqual(openness["open"], 0.0)

        zero = footnotes["zeroPaid"]
        self.assertEqual(zero["amount"], 0.0)
        self.assertIn("aktuell nicht in den NAF eingelegt", zero["note"])

    def test_tc_3_10_chf_to_mio_rounding(self):
        budget = self.assert_build_ok()
        tabak = next(
            rule for rule in budget["earmarks"] if rule["base"] == "Tabaksteuer"
        )
        self.assertEqual(tabak["baseValue"], 1932.0)
        self.assertEqual(budget["meta"]["unit"], "Mio. CHF")
        self.assertEqual(
            budget["totals"]["income"], round(budget["totals"]["income"], 1)
        )
        self.assertEqual(
            budget["totals"]["expenses"], round(budget["totals"]["expenses"], 1)
        )
        self.assertEqual(
            budget["totals"]["saldo"],
            round(budget["totals"]["income"] - budget["totals"]["expenses"], 1),
        )

    def test_tc_3_13_double_count_rows_never_become_a_band(self):
        budget = self.assert_build_ok(extra_income_leaves=DOUBLE_COUNT_ROWS)
        self.assertEqual(len(budget["earmarks"]), 20)
        used = set()
        for rule in budget["earmarks"]:
            used.add(rule["base"])
            used.add(rule["anchor"])
        self.assertFalse(used & set(DOUBLE_COUNT_ROWS))

    def test_tc_3_14_rule_schema_contract(self):
        budget = self.assert_build_ok()
        targets = {
            (group["name"], child["name"])
            for group in budget["expenses"]["children"]
            for child in group.get("children", [])
        }
        for rule in budget["earmarks"]:
            self.assertEqual(
                {
                    "anchor",
                    "base",
                    "baseValue",
                    "amount",
                    "binding",
                    "rule",
                    "purpose",
                    "purposeLabel",
                    "zielArt",
                    "expenseGroup",
                    "expenseChild",
                    "note",
                    "source",
                    "sourceUrl",
                    "legal",
                    "legalUrl",
                }
                - set(rule),
                set(),
            )
            self.assertTrue(
                all(rule[field] for field in ("anchor", "base", "rule", "purposeLabel"))
            )
            self.assertIn(rule["binding"], {"Zweckbindung", "Kantonsanteil"})
            self.assertIn(rule["zielArt"], {"budget", "sonderrechnung"})
            self.assertTrue(rule["sourceUrl"].startswith("https://"))
            self.assertTrue(rule["legalUrl"].startswith("https://"))
            if rule["zielArt"] == "budget":
                self.assertIn((rule["expenseGroup"], rule["expenseChild"]), targets)
            else:
                self.assertEqual(rule["expenseGroup"], rule["expenseChild"])
                self.assertNotIn((rule["expenseGroup"], rule["expenseChild"]), targets)


class TestCommittedFeed(BuildTestCase):
    """TC-3.11: Determinismus über die committete CSV (nur Ausgabe-Reproduzierbarkeit)."""

    def test_tc_3_11_two_builds_are_byte_identical(self):
        self.assertTrue(COMMITTED_CSV.is_file(), COMMITTED_CSV)
        first = self.tmp_path / "first.js"
        second = self.tmp_path / "second.js"
        for target in (first, second):
            result = run_build(COMMITTED_CSV, target)
            self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(first.read_bytes(), second.read_bytes())


class TestStdlibOnly(unittest.TestCase):
    """TC-3.12: keine Drittabhängigkeiten im Build (C-007)."""

    def test_tc_3_12_imports_are_stdlib(self):
        tree = ast.parse(SCRIPT.read_text(encoding="utf-8"))
        modules = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                modules.update(alias.name.split(".")[0] for alias in node.names)
            elif isinstance(node, ast.ImportFrom) and node.module:
                modules.add(node.module.split(".")[0])
        self.assertTrue(modules)
        self.assertEqual(modules - set(sys.stdlib_module_names), set())


if __name__ == "__main__":
    unittest.main()
