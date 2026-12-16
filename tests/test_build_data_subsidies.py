"""Tests für die kuratierten Subventionsregeln in scripts/build_data.py
(FR-016, FR-017, FR-011, docs/subsidies.md).

Alle Tests fahren den Build mit Fixture-CSV und gepatchter Regelliste
(patchbare Modul-Konstante `SUBSIDIES`) in einem temporären Verzeichnis;
Geschäftswerte aus data/raw oder data/budget.js werden nie geprüft.
Stdlib only (C-007), daher unittest.
"""

import copy
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent

sys.path.insert(0, str(ROOT))
from scripts import build_data  # noqa: E402
from tests.test_build_data import EXPENSES, write_csv  # noqa: E402


def subsidy(expense_group, expense_child, amount, note="Testzweck"):
    return {
        "expenseGroup": expense_group,
        "expenseChild": expense_child,
        "amount": amount,
        "note": note,
        "source": "EFV, Datenbank der Bundessubventionen (Test)",
        "sourceUrl": "https://example.org/subventionen",
    }


class SubsidyBuildCase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp_path = Path(tmp.name)
        self.csv = self.tmp_path / "fixture.csv"
        self.out = self.tmp_path / "budget.js"

    def build(self, rules, **kwargs):
        write_csv(self.csv, **kwargs)
        with mock.patch.object(build_data, "SUBSIDIES", rules):
            budget = build_data.build(self.csv, self.out)
        return budget

    def assert_build_aborts(self, message_parts, rules, **kwargs):
        write_csv(self.csv, **kwargs)
        self.out.unlink(missing_ok=True)
        with (
            mock.patch.object(build_data, "SUBSIDIES", rules),
            self.assertRaises(build_data.BuildError) as raised,
        ):
            build_data.build(self.csv, self.out)
        for part in message_parts:
            self.assertIn(part, str(raised.exception))
        self.assertFalse(self.out.exists())


class TestSubsidies(SubsidyBuildCase):
    """FR-017/FR-016: Positionen, Summen, Fussnoten und Schema."""

    def test_tc_sub_101_happy_path(self):
        rules = [
            subsidy("Soziale Wohlfahrt", "Altersversicherung", 200.0),
            subsidy("Verkehr", "Strassenverkehr", 300.0),
        ]
        budget = self.build(rules)
        self.assertEqual(len(budget["subsidies"]), 2)
        self.assertEqual(
            [rule["positionValue"] for rule in budget["subsidies"]], [40000.0, 20000.0]
        )
        self.assertEqual(budget["subsidiesTotal"], 500.0)
        meta = budget["meta"]["subsidies"]
        self.assertEqual(meta["definition"], build_data.SUBSIDY_DEFINITION)
        self.assertEqual(meta["source"], build_data.SUBSIDY_SOURCE)
        self.assertEqual(meta["sourceUrl"], build_data.SUBSIDY_SOURCE_URL)
        self.assertEqual(meta["dataYear"], 2025)
        self.assertEqual(meta["total"], 500.0)

        baseline = self.build([])
        self.assertEqual(budget["expenses"], baseline["expenses"])

    def test_tc_sub_102_missing_position_aborts(self):
        self.assert_build_aborts(
            ["Subventionsregel 1", "Soziale Wohlfahrt › Unbekannt", "fehlt"],
            [subsidy("Soziale Wohlfahrt", "Unbekannt", 200.0)],
        )

    def test_tc_sub_103_transfer_container_is_no_target(self):
        self.assert_build_aborts(
            [
                "Transferausgaben › Beiträge an Kantone und Gemeinden",
                "fehlt im Ausgabenbaum",
            ],
            [subsidy("Transferausgaben", "Beiträge an Kantone und Gemeinden", 200.0)],
        )

    def test_tc_sub_104_position_sum_aborts(self):
        self.assert_build_aborts(
            ["Soziale Wohlfahrt › Altersversicherung", "Bandsumme", "Kindwert"],
            [
                subsidy("Soziale Wohlfahrt", "Altersversicherung", 20100.0, "Teil A"),
                subsidy("Soziale Wohlfahrt", "Altersversicherung", 20000.0, "Teil B"),
            ],
        )

    def test_tc_sub_105_position_tolerance(self):
        # (a) exakt am Kindwert: zulässig (≤ inklusiv).
        budget = self.build(
            [
                subsidy("Soziale Wohlfahrt", "Altersversicherung", 20000.0, "Teil A"),
                subsidy("Soziale Wohlfahrt", "Altersversicherung", 20000.0, "Teil B"),
            ]
        )
        self.assertEqual(budget["subsidiesTotal"], 40000.0)
        # (b) Toleranz + ε: Abbruch (Toleranz max(1, 0,1 %) = 40).
        self.assert_build_aborts(
            ["Bandsumme", "Kindwert"],
            [
                subsidy("Soziale Wohlfahrt", "Altersversicherung", 20020.0, "Teil A"),
                subsidy("Soziale Wohlfahrt", "Altersversicherung", 20021.0, "Teil B"),
            ],
        )

    def test_tc_sub_106_group_sum_aborts(self):
        expenses = copy.deepcopy(EXPENSES)
        expenses["Testgebiet"] = {"A": 500.0, "B": 1000.0}
        self.assert_build_aborts(
            ["Testgebiet", "Bandsumme", "Gebietswert"],
            [
                subsidy("Testgebiet", "A", 501.0),
                subsidy("Testgebiet", "B", 1001.0),
            ],
            expenses=expenses,
        )

    def test_tc_sub_107_duplicate_rule_aborts(self):
        rule = subsidy("Soziale Wohlfahrt", "Altersversicherung", 200.0)
        self.assert_build_aborts(["doppelt"], [rule, dict(rule)])

    def test_tc_sub_108_small_rule_becomes_footnote(self):
        budget = self.build([subsidy("Soziale Wohlfahrt", "Altersversicherung", 99.9)])
        self.assertEqual(budget["subsidies"], [])
        note = next(
            item for item in budget["footnotes"] if item["kind"] == "subsidiesSmall"
        )
        self.assertEqual(note["total"], 99.9)
        self.assertEqual([item["amount"] for item in note["items"]], [99.9])
        self.assertEqual(budget["subsidiesTotal"], 99.9)

    def test_tc_sub_109_threshold_is_strict(self):
        budget = self.build([subsidy("Soziale Wohlfahrt", "Altersversicherung", 100.0)])
        self.assertEqual([rule["amount"] for rule in budget["subsidies"]], [100.0])
        self.assertFalse(
            [item for item in budget["footnotes"] if item["kind"] == "subsidiesSmall"]
        )

    def test_tc_sub_110_double_build_is_byte_identical(self):
        write_csv(self.csv)
        first = self.tmp_path / "first.js"
        second = self.tmp_path / "second.js"
        rules = [
            subsidy("Soziale Wohlfahrt", "Altersversicherung", 200.0),
            subsidy("Verkehr", "Strassenverkehr", 99.9),
        ]
        with mock.patch.object(build_data, "SUBSIDIES", rules):
            build_data.build(self.csv, first)
            build_data.build(self.csv, second)
        self.assertEqual(first.read_bytes(), second.read_bytes())

    def test_tc_sub_111_schema_required(self):
        complete = subsidy("Soziale Wohlfahrt", "Altersversicherung", 200.0)
        for field in (
            "amount",
            "source",
            "note",
            "expenseGroup",
            "expenseChild",
            "sourceUrl",
        ):
            broken = dict(complete)
            del broken[field]
            self.assert_build_aborts(["Felder fehlen", field], [broken])

    def test_tc_sub_113_amount_must_be_positive(self):
        self.assert_build_aborts(
            ["Betrag muss positiv"],
            [subsidy("Soziale Wohlfahrt", "Altersversicherung", -5.0)],
        )

    def test_tc_sub_114_source_url_must_be_https(self):
        rule = subsidy("Soziale Wohlfahrt", "Altersversicherung", 200.0)
        rule["sourceUrl"] = "http://example.org/subventionen"
        self.assert_build_aborts(["keine https-URL"], [rule])

    def test_tc_sub_115_empty_subsidies_is_noop(self):
        budget = self.build([])
        self.assertNotIn("subsidies", budget)
        self.assertNotIn("subsidiesTotal", budget)
        self.assertNotIn("subsidies", budget["meta"])
        self.assertFalse(
            [item for item in budget["footnotes"] if item["kind"] == "subsidiesSmall"]
        )

    def test_tc_sub_112_small_rules_count_in_total(self):
        budget = self.build(
            [
                subsidy("Soziale Wohlfahrt", "Altersversicherung", 200.0),
                subsidy("Verkehr", "Strassenverkehr", 99.9),
            ]
        )
        self.assertEqual(budget["subsidiesTotal"], 299.9)
        note = next(
            item for item in budget["footnotes"] if item["kind"] == "subsidiesSmall"
        )
        self.assertEqual(note["total"], 99.9)


if __name__ == "__main__":
    unittest.main()
