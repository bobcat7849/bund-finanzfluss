"""Tests für die DBSt-Herkunfts-Kinder in scripts/build_data.py (FR-015,
FR-018, FR-009, FR-011, NFR-002, ADR-0004).

Alle Tests fahren den Build mit Fixture-CSV und gepatchter Schlüsseltabelle
(patchbare Modul-Konstante `DBST_KEY`) in einem temporären Verzeichnis;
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
from tests.test_build_data import INCOME, write_csv  # noqa: E402

# Fixture-Basiswerte: natürliche Personen 6'000, juristische Personen 24'000
# Mio. CHF (die Fixture skaliert die Einnahmen ×100), DBSt-Total 30'000.
NATURAL = 6000.0
LEGAL = 24000.0

KEY_60_40 = [
    {"name": "Baugewerbe", "share": 60.0},
    {"name": "Handel", "share": 40.0},
]


def dbst_node(budget):
    matches = [
        child
        for group in budget["income"]["children"]
        for child in group.get("children", [])
        if child["name"] == build_data.DBST_ANCHOR
    ]
    assert len(matches) == 1, matches
    return matches[0]


class DbstBuildCase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp_path = Path(tmp.name)
        self.csv = self.tmp_path / "fixture.csv"
        self.out = self.tmp_path / "budget.js"

    def build(self, key, **kwargs):
        write_csv(self.csv, **kwargs)
        with mock.patch.object(build_data, "DBST_KEY", key):
            budget = build_data.build(self.csv, self.out)
        return budget

    def assert_build_aborts(self, message_parts, key, **kwargs):
        write_csv(self.csv, **kwargs)
        self.out.unlink(missing_ok=True)
        with (
            mock.patch.object(build_data, "DBST_KEY", key),
            self.assertRaises(build_data.BuildError) as raised,
        ):
            build_data.build(self.csv, self.out)
        for part in message_parts:
            self.assertIn(part, str(raised.exception))
        self.assertFalse(self.out.exists())


class TestDbstOrigins(DbstBuildCase):
    """FR-015/FR-018: offizielle natürliche Personen + geschätzte Branchen."""

    def test_tc_d1_happy_path_and_schema(self):
        budget = self.build(KEY_60_40)
        node = dbst_node(budget)
        self.assertEqual(node["value"], NATURAL + LEGAL)

        children = node["children"]
        self.assertEqual(children[0]["name"], build_data.DBST_NATURAL)
        self.assertEqual(children[0]["value"], NATURAL)
        self.assertEqual(
            children[0]["origin"],
            {
                "kind": "official",
                "dataYear": 2025,
                "source": build_data.EFV_SOURCE,
                "sourceUrl": build_data.EFV_SOURCE_URL,
            },
        )
        self.assertEqual(
            [(child["name"], child["value"]) for child in children[1:]],
            [("Baugewerbe", 14400.0), ("Handel", 9600.0)],
        )
        for child in children[1:]:
            self.assertEqual(set(child), {"name", "value", "origin"})
            self.assertEqual(
                child["origin"],
                {
                    "kind": "estimate",
                    "dataYear": 2024,
                    "source": build_data.DBST_SOURCE,
                    "sourceUrl": build_data.DBST_SOURCE_URL,
                },
            )
        self.assertEqual(
            round(sum(child["value"] for child in children), 1), node["value"]
        )
        meta = budget["meta"]["origin"]["dbst"]
        self.assertEqual(meta["dataYear"], 2024)
        self.assertEqual(meta["source"], build_data.DBST_SOURCE)
        self.assertEqual(meta["sourceUrl"], build_data.DBST_SOURCE_URL)
        self.assertIn("Schätzung", meta["method"])

    def test_tc_d2_missing_level5_row_aborts(self):
        for name in (
            build_data.DBST_NATURAL,
            build_data.DBST_LEGAL,
        ):
            income = copy.deepcopy(INCOME)
            del income["Fiskaleinnahmen"]["Direkte Bundessteuer und Ergänzungssteuer"][
                name
            ]
            self.assert_build_aborts([name, "fehlt"], KEY_60_40, income=income)

    def test_tc_d3_renormalization(self):
        key = [
            {"name": "Baugewerbe", "share": 60.0},
            {"name": "Handel", "share": 30.0},
            {"name": "Ausgeschlossen", "share": 10.0, "excluded": "Test"},
        ]
        budget = self.build(key)
        children = {child["name"]: child for child in dbst_node(budget)["children"]}
        self.assertEqual(children["Baugewerbe"]["value"], 16000.0)
        self.assertEqual(children["Handel"]["value"], 8000.0)
        self.assertNotIn("Ausgeschlossen", children)
        self.assertEqual(
            round(sum(child["value"] for child in children.values()), 1),
            NATURAL + LEGAL,
        )

    def test_tc_d4_key_sum_must_be_100(self):
        # Direkte Pforte «nach Renormalisierung».
        build_data.check_share_total("DBSt-Schlüssel (renormalisiert)", 100.0)
        with self.assertRaises(build_data.BuildError) as raised:
            build_data.check_share_total("DBSt-Schlüssel (renormalisiert)", 90.0)
        self.assertIn("90", str(raised.exception))
        self.assertIn("100", str(raised.exception))

        # Integration: die kuratierte Tabelle muss die Volkswirtschaft abdecken
        # (Rohanteile inkl. Ausschlüsse = 100 %); 60/30 ist unvollständig.
        self.assert_build_aborts(
            ["90", "100"],
            [
                {"name": "Baugewerbe", "share": 60.0},
                {"name": "Handel", "share": 30.0},
            ],
        )
        self.assert_build_aborts(
            ["Baugewerbe", "doppelt"],
            [
                {"name": "Baugewerbe", "share": 50.0},
                {"name": "Baugewerbe", "share": 50.0},
            ],
        )

    def test_tc_d5_child_sum_gate_tolerance(self):
        # Toleranz max(1 Mio. CHF, 0,1 %): 1.0 bei Basis 1000.
        build_data.require_sum("Kinder", 1001.0, 1000.0)
        build_data.require_sum("Kinder", 999.0, 1000.0)
        with self.assertRaises(build_data.BuildError) as raised:
            build_data.require_sum("Kinder", 1001.1, 1000.0)
        self.assertIn("≠", str(raised.exception))
        self.assertIn("Toleranz", str(raised.exception))

    def test_tc_d6_small_branches_merge_natural_stays(self):
        income = copy.deepcopy(INCOME)
        income["Fiskaleinnahmen"]["Direkte Bundessteuer und Ergänzungssteuer"] = {
            "Direkte Bundessteuer natürliche Personen": 70.0,
            "Direkte Bundessteuer juristische Personen": 200.0,
        }
        key = [
            {"name": "Grenzfall", "share": 0.5},
            {"name": "Klein", "share": 0.4995},
            {"name": "Rest", "share": 99.0005},
        ]
        budget = self.build(key, income=income)
        children = {child["name"]: child for child in dbst_node(budget)["children"]}
        self.assertEqual(children[build_data.DBST_NATURAL]["value"], 7000.0)
        self.assertEqual(children["Grenzfall"]["value"], 100.0)
        self.assertNotIn("Klein", children)
        self.assertEqual(children[build_data.DBST_OTHER]["value"], 99.9)
        for child in children.values():
            if child["name"] not in (build_data.DBST_NATURAL, build_data.DBST_OTHER):
                self.assertGreaterEqual(child["value"], build_data.DBST_MIN_VALUE)

        # «Übrige Branchen» ist als eigener Branchenname neben dem Sammel-Kind
        # reserviert (harte Pforte).
        self.assert_build_aborts(
            [build_data.DBST_OTHER, "reserviert"],
            [
                {"name": "Übrige Branchen", "share": 98.5},
                {"name": "Klein A", "share": 0.4},
                {"name": "Klein B", "share": 0.4},
                {"name": "Rest", "share": 0.7},
            ],
        )

    def test_tc_d7_double_build_is_byte_identical(self):
        write_csv(self.csv)
        first = self.tmp_path / "first.js"
        second = self.tmp_path / "second.js"
        with mock.patch.object(build_data, "DBST_KEY", KEY_60_40):
            build_data.build(self.csv, first)
            build_data.build(self.csv, second)
        self.assertEqual(first.read_bytes(), second.read_bytes())

    def test_tc_d8_excluded_branches_create_no_children(self):
        key = [
            {"name": "Branche A", "share": 98.0},
            {"name": "Branche B", "share": 1.0},
            {"name": "Ausgeschlossen", "share": 1.0, "excluded": "Test"},
        ]
        budget = self.build(key)
        children = {child["name"]: child for child in dbst_node(budget)["children"]}
        self.assertNotIn("Ausgeschlossen", children)
        self.assertEqual(children["Branche A"]["value"], 23757.6)
        self.assertEqual(children["Branche B"]["value"], 242.4)
        self.assertEqual(children[build_data.DBST_NATURAL]["value"], NATURAL)
        self.assertFalse(
            [child for child in children.values() if child["value"] == 0.0]
        )


if __name__ == "__main__":
    unittest.main()
