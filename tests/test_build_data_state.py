"""Tests der Gesamtstaat-Pforte (FR-019/FR-011), Fixture statt Shipped-Data."""

import copy
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from scripts import build_data


def fixture_state():
    return {
        "year": 2024,
        "totals": {"income": 190.0, "expenses": 190.0},
        "levels": [
            {"id": "bund", "name": "Bund", "income": 110.0, "expenses": 110.0},
            {"id": "ktn", "name": "Kantone", "income": 60.0, "expenses": 60.0},
            {"id": "gdn", "name": "Gemeinden", "income": 30.0, "expenses": 30.0},
        ],
        "income": {
            "bund": {"Steuern und Beiträge": 100.0},
            "ktn": {"Steuern und Beiträge": 60.0},
            "gdn": {"Steuern und Beiträge": 30.0},
        },
        "expenses": {
            "bund": {"Soziale Sicherheit": 100.0},
            "ktn": {"Bildung und Forschung": 60.0},
            "gdn": {"Bildung und Forschung": 30.0},
        },
        "transfers": [{"source": "bund", "target": "ktn", "value": 10.0}],
    }


class StateGateTests(unittest.TestCase):
    def test_valid_fixture_passes(self):
        state = fixture_state()
        self.assertIs(build_data.validate_state(state), state)

    def test_income_total_mismatch_aborts(self):
        state = fixture_state()
        state["totals"]["income"] = 200.0
        with self.assertRaises(build_data.BuildError):
            build_data.validate_state(state)

    def test_internal_transfer_mismatch_aborts(self):
        state = copy.deepcopy(fixture_state())
        state["levels"][0]["expenses"] += 5.0
        with self.assertRaises(build_data.BuildError):
            build_data.validate_state(state)

    def test_invalid_transfer_aborts(self):
        state = copy.deepcopy(fixture_state())
        state["transfers"].append({"source": "bund", "target": "bund", "value": 1.0})
        with self.assertRaises(build_data.BuildError):
            build_data.validate_state(state)

    def test_attach_state_appends_validated_state(self):
        budget = {}
        build_data.attach_state(budget)
        self.assertIn("state", budget)
        self.assertEqual(len(budget["state"]["levels"]), 3)


if __name__ == "__main__":
    unittest.main()
