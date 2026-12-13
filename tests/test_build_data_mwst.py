"""Tests für die MWST-Herkunfts-Kinder in scripts/build_data.py (FR-015, FR-009,
FR-011, NFR-002, ADR-0004).

Alle Tests fahren den Build mit Fixture-CSV und gepatchter Anteilstabelle
(patchbare Modul-Konstante `MWST_SECTIONS`) in einem temporären Verzeichnis;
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

# Anteilstabelle im Design-Format: Prozentwerte, Summe 100 %. Der Fixture-MWST-
# Wert ist 20'000 Mio. CHF, also bleiben alle vier Kinder ≥ 100 Mio. CHF. Die
# Reihenfolge ist bewusst unsortiert: TC-M1 prüft die Sortierung der Kinder.
SECTIONS = [
    {"name": "Rest", "share": 5.0},
    {"name": "Baugewerbe", "share": 60.0},
    {"name": "Industrie", "share": 10.0},
    {"name": "Handel", "share": 25.0},
]


def mwst_node(budget):
    matches = [
        child
        for group in budget["income"]["children"]
        for child in group.get("children", [])
        if child["name"] == build_data.MWST_ANCHOR
    ]
    assert len(matches) == 1, matches
    return matches[0]


class MwstBuildCase(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.tmp_path = Path(tmp.name)
        self.csv = self.tmp_path / "fixture.csv"
        self.out = self.tmp_path / "budget.js"

    def build(self, sections, **kwargs):
        write_csv(self.csv, **kwargs)
        with mock.patch.object(build_data, "MWST_SECTIONS", sections):
            budget = build_data.build(self.csv, self.out)
        return budget

    def assert_build_aborts(self, message_parts, sections, **kwargs):
        write_csv(self.csv, **kwargs)
        with (
            mock.patch.object(build_data, "MWST_SECTIONS", sections),
            self.assertRaises(build_data.BuildError) as raised,
        ):
            build_data.build(self.csv, self.out)
        for part in message_parts:
            self.assertIn(part, str(raised.exception))
        self.assertFalse(self.out.exists())


class TestMwstOrigins(MwstBuildCase):
    """FR-015: Anteile × MWST-Wert als origin-Kinder, Schema und meta.origin."""

    def test_tc_m1_happy_path_and_schema(self):
        budget = self.build(SECTIONS)
        node = mwst_node(budget)
        self.assertEqual(node["value"], 20000.0)

        values = {child["name"]: child["value"] for child in node["children"]}
        self.assertEqual(
            values,
            {
                "Baugewerbe": 12000.0,
                "Handel": 5000.0,
                "Industrie": 2000.0,
                "Rest": 1000.0,
            },
        )
        self.assertEqual(round(sum(values.values()), 1), node["value"])
        self.assertEqual(
            [child["name"] for child in node["children"]],
            ["Baugewerbe", "Handel", "Industrie", "Rest"],
        )
        for child in node["children"]:
            self.assertEqual(set(child), {"name", "value", "origin"})
            self.assertEqual(
                child["origin"],
                {
                    "kind": "official",
                    "dataYear": 2024,
                    "source": build_data.MWST_SOURCE,
                    "sourceUrl": build_data.MWST_SOURCE_URL,
                },
            )
        mwst_meta = budget["meta"]["origin"]["mwst"]
        self.assertEqual(mwst_meta["dataYear"], 2024)
        self.assertEqual(mwst_meta["source"], build_data.MWST_SOURCE)
        self.assertEqual(mwst_meta["sourceUrl"], build_data.MWST_SOURCE_URL)

    def test_tc_m2_share_sum_must_be_100(self):
        self.assert_build_aborts(
            ["99.7", "100"],
            [
                {"name": "Baugewerbe", "share": 60.0},
                {"name": "Handel", "share": 25.0},
                {"name": "Industrie", "share": 10.0},
                {"name": "Rest", "share": 4.7},
            ],
        )
        self.assert_build_aborts(
            ["100.4", "100"],
            [
                {"name": "Baugewerbe", "share": 60.0},
                {"name": "Handel", "share": 25.0},
                {"name": "Industrie", "share": 10.0},
                {"name": "Rest", "share": 5.4},
            ],
        )

    def test_tc_m3_child_sum_gate_tolerance(self):
        # Toleranz max(1 Mio. CHF, 0,1 %): 1.0 bei Basis 1000.
        build_data.require_sum("Kinder", 1001.0, 1000.0)
        build_data.require_sum("Kinder", 999.0, 1000.0)
        with self.assertRaises(build_data.BuildError) as raised:
            build_data.require_sum("Kinder", 1001.1, 1000.0)
        self.assertIn("≠", str(raised.exception))
        self.assertIn("Toleranz", str(raised.exception))

        # Integration: die Pforte in build_mwst_children muss den Build
        # abbrechen, nicht nur require_sum direkt. 200 Abschnitte à 0,5 %
        # runden je Kind 35.045 → 35.0; die Summe 7'000.0 liegt 9.0 unter dem
        # Steuerwert 7'009.0 und damit über der Toleranz 7.009 (FR-011).
        income = copy.deepcopy(INCOME)
        income["Fiskaleinnahmen"]["Mehrwertsteuer"] = {
            "MWST A": 35.04,
            "MWST B": 35.05,
        }
        sections = [{"name": f"Branche {i}", "share": 0.5} for i in range(200)]
        self.assert_build_aborts(
            ["MWST-Branchen (Kinder)", "≠", "Toleranz"], sections, income=income
        )

    def test_tc_m4_duplicate_section_name_aborts(self):
        self.assert_build_aborts(
            ["Baugewerbe", "doppelt"],
            [
                {"name": "Baugewerbe", "share": 50.0},
                {"name": "Baugewerbe", "share": 50.0},
            ],
        )

    def test_tc_m5_small_sections_merge(self):
        # 0.4995 % von 20'000 = 99.9 → Merge; 0.5 % = 100.0 → kein Merge.
        budget = self.build(
            [
                {"name": "Grenzfall", "share": 0.5},
                {"name": "Klein", "share": 0.4995},
                {"name": "Rest", "share": 99.0005},
            ]
        )
        children = mwst_node(budget)["children"]
        by_name = {child["name"]: child["value"] for child in children}
        self.assertEqual(by_name["Grenzfall"], 100.0)
        self.assertNotIn("Klein", by_name)
        self.assertEqual(by_name[build_data.MWST_OTHER], 99.9)
        for child in children:
            if child["name"] != build_data.MWST_OTHER:
                self.assertGreaterEqual(child["value"], build_data.MWST_MIN_VALUE)

        # Alle Abschnitte unter 100 Mio. CHF → ein einziges «Übrige Branchen».
        income = copy.deepcopy(INCOME)
        income["Fiskaleinnahmen"]["Mehrwertsteuer"] = {
            "MWST A": 33.0,
            "MWST B": 37.0,
        }
        all_small = [{"name": f"Branche {i}", "share": 1.0} for i in range(100)]
        budget = self.build(all_small, income=income)
        children = mwst_node(budget)["children"]
        self.assertEqual(len(children), 1)
        self.assertEqual(children[0]["name"], build_data.MWST_OTHER)
        self.assertEqual(children[0]["value"], 7000.0)

    def test_tc_m9_reserved_merge_name_aborts(self):
        """FR-015: «Übrige Branchen» darf kein eigener Abschnitt neben dem
        Sammel-Kind sein (harte Pforte)."""
        self.assert_build_aborts(
            [build_data.MWST_OTHER, "reserviert"],
            [
                {"name": "Übrige Branchen", "share": 98.5},
                {"name": "Klein A", "share": 0.4},
                {"name": "Klein B", "share": 0.4},
                {"name": "Rest", "share": 0.7},
            ],
        )

    def test_tc_m6_double_build_is_byte_identical(self):
        write_csv(self.csv)
        first = self.tmp_path / "first.js"
        second = self.tmp_path / "second.js"
        with mock.patch.object(build_data, "MWST_SECTIONS", SECTIONS):
            build_data.build(self.csv, first)
            build_data.build(self.csv, second)
        self.assertEqual(first.read_bytes(), second.read_bytes())

    def test_tc_m7_tree_level_unchanged(self):
        # DBSt-Herkunft hier ausblenden, damit nur der MWST-Seam wirkt.
        with mock.patch.object(build_data, "DBST_KEY", []):
            with_origins = self.build(SECTIONS)
            without = self.build([])
        self.assertEqual(with_origins["totals"], without["totals"])
        self.assertNotIn("origin", without["meta"])

        def shape(budget):
            return [
                (
                    group["name"],
                    group["value"],
                    [
                        (child["name"], child["value"])
                        for child in group.get("children", [])
                    ],
                )
                for group in budget["income"]["children"]
            ]

        self.assertEqual(shape(with_origins), shape(without))
        with_children = {
            child["name"]
            for group in with_origins["income"]["children"]
            for child in group.get("children", [])
            if "children" in child
        }
        self.assertEqual(with_children, {build_data.MWST_ANCHOR})
        self.assertFalse(
            [
                child
                for group in without["income"]["children"]
                for child in group.get("children", [])
                if "children" in child
            ]
        )

    def test_tc_m8_missing_mwst_base_aborts(self):
        income = copy.deepcopy(INCOME)
        del income["Fiskaleinnahmen"]["Mehrwertsteuer"]
        self.assert_build_aborts(
            [build_data.MWST_ANCHOR, "fehlt"], SECTIONS, income=income
        )


if __name__ == "__main__":
    unittest.main()
