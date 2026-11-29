"""Statische Prüfung des Pages-Workflows (#10 / [#1.9]) — FR-011, FR-013,
FR-014, NFR-001, NFR-002, C-001, C-006, C-007.

Testdesign: QA-Kommentar auf Issue #10 (TC-10.1…TC-10.5, TC-10.9). TC-10.6 bis
TC-10.8 (Deploy-Zyklus, Live-Smoke, Ladezeit-Audit) sind manuelle E2E-/Smoke-
Prüfungen gegen die veröffentlichte Seite und laufen nicht in dieser Suite.

Stdlib only (C-007): der Workflow wird mit einem kleinen YAML-Teilparser
gelesen, der genau die Block-Maps/-Listen und Inline-Listen dieses Files
versteht (kein PyYAML).
"""

import unittest
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
WORKFLOW = ROOT / ".github" / "workflows" / "pages.yml"
README = ROOT / "README.md"


def _scalar(text: str) -> Any:
    text = text.strip()
    if text.startswith("[") and text.endswith("]"):
        inner = text[1:-1].strip()
        if not inner:
            return []
        return [_scalar(part) for part in inner.split(",")]
    if len(text) >= 2 and text[0] == text[-1] and text[0] in "\"'":
        return text[1:-1]
    if text == "true":
        return True
    if text == "false":
        return False
    return text


def _is_mapping_item(text: str) -> bool:
    return ": " in text or text.endswith(":")


def _parse_map(
    lines: list[tuple[int, str]], index: int, indent: int
) -> tuple[dict[str, Any], int]:
    result = {}
    while index < len(lines):
        line_indent, text = lines[index]
        if line_indent < indent:
            break
        if line_indent == indent and text.startswith("- "):
            break
        if line_indent > indent:
            raise ValueError(f"unerwarteter Einzug in Zeile {index}: {text}")
        key, separator, rest = text.partition(":")
        if not separator:
            raise ValueError(f"kein Mapping in Zeile {index}: {text}")
        key = key.strip()
        rest = rest.strip()
        index += 1
        if rest:
            result[key] = _scalar(rest)
        elif index < len(lines) and lines[index][0] > indent:
            result[key], index = _parse_block(lines, index, lines[index][0])
        else:
            result[key] = None
    return result, index


def _parse_seq(
    lines: list[tuple[int, str]], index: int, indent: int
) -> tuple[list[Any], int]:
    result = []
    while (
        index < len(lines)
        and lines[index][0] == indent
        and lines[index][1].startswith("- ")
    ):
        content = lines[index][1][2:].strip()
        if _is_mapping_item(content):
            lines[index] = (indent + 2, content)
            item, index = _parse_map(lines, index, indent + 2)
        else:
            item = _scalar(content)
            index += 1
        result.append(item)
    return result, index


def _parse_block(lines: list[tuple[int, str]], index: int, indent: int) -> Any:
    if lines[index][1].startswith("- "):
        return _parse_seq(lines, index, indent)
    return _parse_map(lines, index, indent)


def parse_yaml(text: str) -> Any:
    """Teilmenge von YAML: Block-Maps/-Listen, Inline-Listen, Skalare."""
    lines = []
    for raw in text.splitlines():
        stripped = raw.strip()
        if not stripped or stripped.startswith("#"):
            continue
        lines.append((len(raw) - len(raw.lstrip(" ")), stripped))
    if not lines:
        return {}
    value, index = _parse_block(lines, 0, lines[0][0])
    if index != len(lines):
        raise ValueError(f"nicht gelesener YAML-Rest ab Zeile {index}")
    return value


class PagesWorkflowTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.text = WORKFLOW.read_text(encoding="utf-8")
        cls.workflow = parse_yaml(cls.text)
        cls.build = cls.workflow["jobs"]["build"]
        cls.deploy = cls.workflow["jobs"]["deploy"]

    def test_tc_10_1_trigger_und_reihenfolge(self):
        """TC-10.1 (FR-014): Push auf main + workflow_dispatch, Job-Reihenfolge."""
        triggers = self.workflow["on"]
        self.assertEqual(triggers["push"]["branches"], ["main"])
        self.assertIn("workflow_dispatch", triggers)

        steps = self.build["steps"]
        self.assertEqual(steps[0]["uses"], "actions/checkout@v4")
        self.assertTrue(steps[1]["uses"].startswith("actions/setup-python@"))
        self.assertEqual(steps[2]["run"], "python3 scripts/build_data.py")
        self.assertTrue(steps[-1]["uses"].startswith("actions/upload-pages-artifact@"))
        self.assertEqual(self.deploy["needs"], "build")
        self.assertEqual(
            [step["uses"] for step in self.deploy["steps"]], ["actions/deploy-pages@v4"]
        )

    def test_tc_10_2_datenpforte_blockt_deploy(self):
        """TC-10.2 (FR-011/FR-014): Deploy nur nach erfolgreichem Build."""
        self.assertEqual(self.deploy["needs"], "build")
        for job in self.workflow["jobs"].values():
            self.assertNotEqual(job.get("if"), "always()")
        gate = self.build["steps"][2]["run"]
        self.assertEqual(gate, "python3 scripts/build_data.py")

    def test_tc_10_3_berechtigungen(self):
        """TC-10.3 (C-006): pages/id-token write, kein contents-write."""
        permissions = self.workflow["permissions"]
        self.assertEqual(permissions["pages"], "write")
        self.assertEqual(permissions["id-token"], "write")
        self.assertNotEqual(permissions.get("contents"), "write")

    def test_tc_10_4_build_ohne_pakete(self):
        """TC-10.4 (C-007): keine Python-Paketinstallation im Workflow."""
        self.assertNotIn("pip install", self.text)
        self.assertNotIn("pip3 install", self.text)
        for step in self.build["steps"]:
            self.assertNotIn("install", str(step.get("run", "")).lower())

    def test_tc_10_5_nur_statisches_artefakt(self):
        """TC-10.5 (C-001): Artefakt = HTML/CSS/JS/data/budget.js."""
        upload = self.build["steps"][-1]
        self.assertEqual(upload["with"]["path"], "_site")

        stage = next(
            step for step in self.build["steps"] if step["name"] == "Seite paketieren"
        )
        command = stage["run"]
        for asset in ("index.html", "css", "js/*.js", "data/budget.js"):
            self.assertIn(asset, command)
        for server_code in ("scripts/", "tests/", ".py", "data/raw"):
            self.assertNotIn(server_code, command)

    def test_tc_10_9_runbook(self):
        """TC-10.9 (FR-013/NFR-002/C-006): README dokumentiert Refresh und Launch."""
        readme = README.read_text(encoding="utf-8")
        for needle in (
            "Staatsrechnung",
            "März",
            "Voranschlag",
            "August",
            "14 Tage",
            "build_data.py",
            "GitHub Actions",
            "public",
            "python3 -m http.server",
        ):
            self.assertIn(needle, readme)


if __name__ == "__main__":
    unittest.main()
