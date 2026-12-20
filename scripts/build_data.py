#!/usr/bin/env python3
"""Build data/budget.js from the EFV OGD CSV «Bundesfinanzen – Gesamthaushalt».

Stdlib only (C-007), values in Mio. CHF (C-003). Implements FR-009 (Datenbuild),
FR-010 (abgeleitetes Jahr), FR-011 (Summenprüfung), FR-012 (kuratierte
Zweckbindungsregeln), FR-013 (CSV-Stand prüfen), FR-015 (Herkunft der
Mehrwertsteuer nach NOGA-Abschnitten) und FR-018 (geschätzte DBSt-Verteilung
juristischer Personen, ADR-0004).

Der gezeigte Jahrgang wird aus der CSV **abgeleitet** (FR-010), nicht gepinnt:
das letzte abgeschlossene Rechnungsjahr ist das jüngste Jahr, für das die CSV
Bilanz-Zeilen enthält — Voranschlagsjahre haben keine Bilanz. Fehlt das Bilanz-
Topic (z. B. in Test-Fixtures), gilt das jüngste Jahr mit Total-Zeilen beider
Kern-Topics.

Doppelzähl-Kontrakt (docs/earmarks.md): Die Regeln referenzieren ausschliesslich
Steuerzeilen des Einnahmen-Topics (level 4/5). BIF-/NAF-Transferzeilen sind keine
Einnahmen und werden nirgends verwendet — BIF-«Mineralölsteuer» 264 (Einlage des
SFSV, Transfer), «Kantonsanteil Mineralölsteuer» 315 (steckt in den SFSV-
Beiträgen), NAF-Kompensationsbeitrag Kantone 60 und BIF-Kantonsbeitrag 641
(kantonales Geld). Die beiden Mineralölsteuer-Regeln (SFSV 1'264 budget, NAF
1'672 Sonderrechnung) nutzen deshalb die Einnahmen-Zeile «Mineralölsteuer»
(4'433), nicht die BIF-Einlage.

CSV-Pfad und Ausgabepfad sind injizierbar (CLI `--csv`/`--out`, Funktions-
signatur `build(csv_path, out_path)`), damit Tests mit Fixture-CSVs laufen.
"""

import argparse
import csv
import json
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CSV = ROOT / "data" / "raw" / "bundeshaushalt_de.csv"
DEFAULT_OUT = ROOT / "data" / "budget.js"

TOPIC_INCOME = "Einnahmen"
TOPIC_EXPENSE = "Ausgaben nach Aufgabengebiet"
TOPIC_BALANCE = "Bilanz"
UNIT = "CHF"
MILLION = 1_000_000

# FR-011: Toleranz max(1 Mio. CHF, 0,1 %) — beide Richtungen.
ABS_TOLERANCE = 1.0
REL_TOLERANCE = 0.001

REQUIRED_COLUMNS = {"topic", "unit", "year", "value", "category_level"} | {
    f"category_level_{level}" for level in range(1, 9)
}

# Sichtbare Ebenen der Bäume: Einnahmen gruppiert nach level 3 (Kinder level 4),
# Ausgaben gruppiert nach level 2 (Kinder level 3).
INCOME_GROUP_LEVEL = 3
INCOME_ITEM_LEVEL = 4
EXPENSE_GROUP_LEVEL = 2
EXPENSE_ITEM_LEVEL = 3

BINDINGS = ("Zweckbindung", "Kantonsanteil")
ZIELARTEN = ("budget", "sonderrechnung")
SONDERRECHNUNG_NOTE = "Sonderrechnung, nicht im Ausgaben-Total enthalten"

SPEZ = "EFV, Spezialfinanzierungen 2025 (SPEZ)"
SPEZ_URL = "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf"
FINANZBERICHT = "EFV, Staatsrechnung 2025, Band 1B, Finanzbericht"
FINANZBERICHT_URL = (
    "https://www.efv.admin.ch/dam/de/sd-web/XLL9dGXACAmj/"
    "SR%20-%20Band%20Ib%20Finanzbericht%20DE.pdf"
)
BV_URL = "https://www.fedlex.admin.ch/eli/cc/1999/404/de"

# FR-009: Quelle der CSV-Basiswerte (natürliche Personen der DBSt, Meta).
EFV_SOURCE = "EFV, Bundesfinanzen – Gesamthaushalt (Open Government Data)"
EFV_SOURCE_URL = "https://opendata.swiss/de/dataset/bundesfinanzen-gesamthaushalt"

# FR-015/FR-009 (ADR-0004): dokumentierter Auszug der ESTV-MWST-Statistik 2024,
# Blatt «T 4.1 – Gliederung nach Wirtschaftszweigen», Stufe Abschnitt, Spalte
# Netto-Steuerforderung. Datenjahr 2024, Total 26'495.8 Mio. CHF; die Anteile
# werden auf den MWST-Wert der Staatsrechnung skaliert (Summenkonsistenz).
# Die vollständige Wertetabelle ist in docs/branchen.md dokumentiert (wird mit
# Ticket #15 angelegt: Rohwerte und Bezugsdatum).
MWST_SOURCE = (
    "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»"
)
MWST_SOURCE_URL = (
    "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
)
MWST_DATA_YEAR = 2024
MWST_ANCHOR = "Mehrwertsteuer"
MWST_OTHER = "Übrige Branchen"
# FR-015: Branchen unter 100 Mio. CHF laufen als «Übrige Branchen» zusammen
# (Analogon zur Fussnoten-Logik FR-012(d)).
MWST_MIN_VALUE = 100.0
# Anteilstabelle in Prozent; Toleranz der Pforte «Anteilssumme 100 %» in
# Prozentpunkten (die kuratierten Anteile sind auf 6 Stellen gerundet).
MWST_SHARE_TOLERANCE = 0.001

# FR-018/FR-009 (ADR-0004): BFS-VGR-Produktionskonto «Produktionskonto nach
# Branchen (aggregiert nach Abschnitten)», Bruttowertschöpfungs-Anteile 2024.
# Die Tabelle je-d-04.02.03.02 gehört zum Diagramm gr-d-04.02.03.01-iwm
# (Datenstand 25.08.2026); die Werte stehen in docs/branchen.md.
DBST_SOURCE = (
    "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), "
    "Datenjahr 2024"
)
DBST_SOURCE_URL = "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
DBST_DATA_YEAR = 2024
DBST_ANCHOR = "Direkte Bundessteuer und Ergänzungssteuer"
DBST_NATURAL = "Direkte Bundessteuer natürliche Personen"
DBST_LEGAL = "Direkte Bundessteuer juristische Personen"
DBST_OTHER = "Übrige Branchen"
# FR-015: Branchen unter 100 Mio. CHF laufen als «Übrige Branchen» zusammen.
DBST_MIN_VALUE = 100.0
DBST_SHARE_TOLERANCE = 0.001

# FR-017/FR-016: finanzielle Subventionen an die Privatwirtschaft (enge
# Definition), Beträge der Staatsrechnung 2025 aus der offiziellen
# Subventionsdatenbank des Bundes; Werte und Abgrenzung in docs/subsidies.md.
SUBSIDY_SOURCE = "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)"
SUBSIDY_SOURCE_URL = (
    "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
)
SUBSIDY_DEFINITION = (
    "Finanzielle Subventionen an die Privatwirtschaft (enge Definition; ohne "
    "Beiträge an Sozialversicherungen, Kantone, Fonds und öffentliche Institutionen)"
)
SUBSIDY_BAND_MIN = 100.0

# FR-019/FR-011: dokumentierter Auszug der EFV-Finanzstatistik 2024 (FS-Modell),
# Werte in Mio. CHF; interne Transfers zwischen den Ebenen saldiert. Kontrolltotal
# «Staat»: Einnahmen 266'196.6 / Ausgaben 262'942.8.
STATE_SOURCE = "EFV, Finanzstatistik 2024 (FS-Modell)"
STATE_SOURCE_URL = (
    "https://www.data.finance.admin.ch/superset/dashboard/finanzstatistik_national/"
)
STATE = {
    "year": 2024,
    "source": STATE_SOURCE,
    "sourceUrl": STATE_SOURCE_URL,
    "totals": {"income": 266196.6, "expenses": 262942.8},
    "levels": [
        {"id": "bund", "name": "Bund", "income": 86545.1, "expenses": 86385.4},
        {"id": "ktn", "name": "Kantone", "income": 109186.5, "expenses": 109595.2},
        {"id": "gdn", "name": "Gemeinden", "income": 59104.0, "expenses": 60855.6},
        {
            "id": "sv",
            "name": "Sozialversicherungen",
            "income": 77471.7,
            "expenses": 72217.5,
        },
    ],
    "income": {
        "bund": {
            "Steuern und Beiträge": 80343.9,
            "Regalien, Gebühren und Entgelte": 2785.8,
            "Transfers von Privaten und Ausland": 260.9,
            "Übrige und Finanzeinnahmen": 2507.7,
        },
        "ktn": {
            "Steuern und Beiträge": 56852.4,
            "Regalien, Gebühren und Entgelte": 9623.8,
            "Transfers von Privaten und Ausland": 548.7,
            "Übrige und Finanzeinnahmen": 4560.1,
        },
        "gdn": {
            "Steuern und Beiträge": 36120.0,
            "Regalien, Gebühren und Entgelte": 10018.1,
            "Transfers von Privaten und Ausland": 1013.5,
            "Übrige und Finanzeinnahmen": 4169.5,
        },
        "sv": {
            "Steuern und Beiträge": 55394.0,
            "Regalien, Gebühren und Entgelte": 985.7,
            "Transfers von Privaten und Ausland": 2.0,
            "Übrige und Finanzeinnahmen": 1010.5,
        },
    },
    "expenses": {
        "bund": {
            "Allgemeine Verwaltung und Ausland": 6815.5,
            "Öffentliche Sicherheit und Verteidigung": 7163.3,
            "Bildung und Forschung": 4870.9,
            "Kultur, Sport und Freizeit": 2171.8,
            "Gesundheit": 291.9,
            "Soziale Sicherheit": 1707.4,
            "Verkehr und Nachrichten": 8696.0,
            "Umwelt und Raumordnung": 582.4,
            "Landwirtschaft, Energie und Wirtschaft": 3243.6,
            "Finanzen und Steuern": 2488.7,
        },
        "ktn": {
            "Allgemeine Verwaltung und Ausland": 5734.0,
            "Öffentliche Sicherheit und Verteidigung": 9531.2,
            "Bildung und Forschung": 29522.8,
            "Kultur, Sport und Freizeit": 2070.6,
            "Gesundheit": 16243.5,
            "Soziale Sicherheit": 23208.0,
            "Verkehr und Nachrichten": 6156.7,
            "Umwelt und Raumordnung": 1513.0,
            "Landwirtschaft, Energie und Wirtschaft": 5207.7,
            "Finanzen und Steuern": 1778.4,
        },
        "gdn": {
            "Allgemeine Verwaltung und Ausland": 6005.0,
            "Öffentliche Sicherheit und Verteidigung": 3397.2,
            "Bildung und Forschung": 13534.2,
            "Kultur, Sport und Freizeit": 4118.5,
            "Gesundheit": 2602.2,
            "Soziale Sicherheit": 8426.5,
            "Verkehr und Nachrichten": 4781.6,
            "Umwelt und Raumordnung": 5441.8,
            "Landwirtschaft, Energie und Wirtschaft": 2396.1,
            "Finanzen und Steuern": 1503.6,
        },
        "sv": {
            "Soziale Sicherheit": 71503.3,
            "Finanzen und Steuern": 235.4,
        },
    },
    "transfers": [
        {"source": "bund", "target": "ktn", "value": 27873.6},
        {"source": "bund", "target": "gdn", "value": 0.1},
        {"source": "bund", "target": "sv", "value": 19833.2},
        {"source": "gdn", "target": "ktn", "value": 866.1},
        {"source": "sv", "target": "ktn", "value": 232.4},
    ],
}


def _rule(
    anchor,
    base,
    amount,
    binding,
    rule,
    purpose,
    purpose_label,
    expense_group,
    expense_child,
    note,
    source,
    source_url,
    legal,
    legal_url,
    ziel_art="budget",
):
    return {
        "anchor": anchor,
        "base": base,
        "amount": amount,
        "binding": binding,
        "rule": rule,
        "purpose": purpose,
        "purposeLabel": purpose_label,
        "zielArt": ziel_art,
        "expenseGroup": expense_group,
        "expenseChild": expense_child,
        "note": note,
        "source": source,
        "sourceUrl": source_url,
        "legal": legal,
        "legalUrl": legal_url,
    }


def _subsidy(expense_group, expense_child, amount, note):
    return {
        "expenseGroup": expense_group,
        "expenseChild": expense_child,
        "amount": amount,
        "note": note,
        "source": SUBSIDY_SOURCE,
        "sourceUrl": SUBSIDY_SOURCE_URL,
    }


# FR-012: 20 kuratierte Bandregeln (docs/earmarks.md), Rechnung 2025.
# Feldschema je Regel: anchor (Einnahme, von der das Band abzweigt), base (exakte
# CSV-Zeile), amount, binding, rule, purpose/purposeLabel, zielArt, expenseGroup /
# expenseChild, note, source(+Url), legal(+Url).
# zielArt «budget»: Ziel ist ein Konto der Bundesrechnung (Gruppe › Kind im
# Ausgaben-Baum); es gilt die harte Prüfung Bandsumme je Kind ≤ Kindwert.
# zielArt «sonderrechnung»: Ziel ist eine Sonderrechnung ausserhalb der
# Bundesrechnung; expenseGroup/expenseChild tragen den Zielnamen und werden im
# Modell zu rechten Sonderrechnungen (nicht Teil des Ausgaben-Totals).
EARMARKS = [
    # 14 recherchierte Zweckbindungen ≥ 100 Mio.
    _rule(
        anchor="Übrige Verbrauchssteuern",
        base="Tabaksteuer",
        amount=1932.0,
        binding="Zweckbindung",
        rule="100 % der Tabaksteuer an die AHV/IV",
        purpose="AHV/IV",
        purpose_label="AHV/IV (Tabaksteuer)",
        expense_group="Soziale Wohlfahrt",
        expense_child="Altersversicherung",
        note="Die Tabaksteuer ist vollständig der AHV/IV zugewiesen.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="Art. 112 Abs. 5 BV; TabG",
        legal_url=BV_URL,
    ),
    _rule(
        anchor="Übrige Verbrauchssteuern",
        base="Netzzuschlag",
        amount=1228.0,
        binding="Zweckbindung",
        rule="Netzzuschlag vollständig in den Netzzuschlagsfonds",
        purpose="Netzzuschlagsfonds",
        purpose_label="Netzzuschlagsfonds (Netzzuschlag)",
        expense_group="Netzzuschlagsfonds",
        expense_child="Netzzuschlagsfonds",
        note="Der Netzzuschlag finanziert den Netzzuschlagsfonds für erneuerbare Energien.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="EnG Art. 35, 37",
        legal_url="https://www.fedlex.admin.ch/eli/cc/2017/762/de",
        ziel_art="sonderrechnung",
    ),
    _rule(
        anchor="Lenkungsabgaben",
        base="CO₂-Abgabe",
        amount=1166.0,
        binding="Zweckbindung",
        rule="CO₂-Abgabe an Rückverteilung, Gebäudeprogramm und Technologiefonds",
        purpose="Klima",
        purpose_label="Rückverteilung, Gebäudeprogramm, Technologiefonds",
        expense_group="Rückverteilung / Gebäudeprogramm",
        expense_child="Rückverteilung / Gebäudeprogramm",
        note="Der grösste Teil der CO₂-Abgabe fliesst zurück an Haushalte und Wirtschaft.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="CO₂-Gesetz Art. 33a–36, 37b",
        legal_url="https://www.fedlex.admin.ch/eli/cc/2012/855/de",
        ziel_art="sonderrechnung",
    ),
    _rule(
        anchor="Mehrwertsteuer",
        base="Mehrwertsteuer",
        amount=1099.0,
        binding="Zweckbindung",
        rule="5 % des MWST-Satzes an Krankenversicherung und IPV",
        purpose="Krankenversicherung / IPV",
        purpose_label="Krankenversicherung / IPV (MWST 5 %)",
        expense_group="Soziale Wohlfahrt",
        expense_child="Krankenversicherung",
        note="Der 5-Prozent-Satz der MWST ist für die Krankenversicherung und die Prämienverbilligung bestimmt.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="Art. 130 Abs. 4 BV",
        legal_url=BV_URL,
    ),
    _rule(
        anchor="Verkehrsabgaben",
        base="Schwerverkehrsabgabe",
        amount=774.0,
        binding="Zweckbindung",
        rule="LSVA-Anteil an den BIF (Schienenverkehr)",
        purpose="BIF",
        purpose_label="Bahninfrastruktur (LSVA)",
        expense_group="BIF",
        expense_child="BIF",
        note="Der Schienenanteil der LSVA speist den Bahninfrastrukturfonds.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="SVAG Art. 19 Abs. 2",
        legal_url="https://www.fedlex.admin.ch/eli/cc/2000/552/de",
        ziel_art="sonderrechnung",
    ),
    _rule(
        anchor="Mehrwertsteuer",
        base="Mehrwertsteuer",
        amount=758.0,
        binding="Zweckbindung",
        rule="0,1 Prozentpunkt der MWST an den BIF",
        purpose="BIF",
        purpose_label="Bahninfrastruktur (MWST 0,1 Prozentpunkt)",
        expense_group="BIF",
        expense_child="BIF",
        note="Der für den BIF reservierte MWST-Punkt speist die Bahninfrastruktur.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="Art. 130 Abs. 3bis, 87a Abs. 2 BV",
        legal_url=BV_URL,
        ziel_art="sonderrechnung",
    ),
    _rule(
        anchor="Verkehrsabgaben",
        base="Schwerverkehrsabgabe",
        amount=504.0,
        binding="Kantonsanteil",
        rule="⅓ der LSVA an die Kantone",
        purpose="Kantone",
        purpose_label="Kantonsanteil LSVA",
        expense_group="Finanzen und Steuern",
        expense_child="Anteile an Bundeseinnahmen",
        note="Die Kantone erhalten einen Drittel der LSVA für ihre Strassenaufgaben.",
        source=FINANZBERICHT,
        source_url=FINANZBERICHT_URL,
        legal="SVAG Art. 19 Abs. 1, 3–4",
        legal_url="https://www.fedlex.admin.ch/eli/cc/2000/552/de",
    ),
    _rule(
        anchor="Verkehrsabgaben",
        base="Automobilsteuer",
        amount=481.0,
        binding="Zweckbindung",
        rule="Automobilsteuer vollständig in den NAF",
        purpose="NAF",
        purpose_label="Nationalstrassen (Automobilsteuer)",
        expense_group="NAF",
        expense_child="NAF",
        note="Die Automobilsteuer ist dem Nationalstrassen- und Agglomerationsverkehrsfonds zugewiesen.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="Art. 86 Abs. 2b BV; AStG",
        legal_url=BV_URL,
        ziel_art="sonderrechnung",
    ),
    _rule(
        anchor="Verkehrsabgaben",
        base="Nationalstrassenabgabe",
        amount=402.0,
        binding="Zweckbindung",
        rule="Nationalstrassenabgabe vollständig in den NAF",
        purpose="NAF",
        purpose_label="Nationalstrassen (Nationalstrassenabgabe)",
        expense_group="NAF",
        expense_child="NAF",
        note="Die Vignette finanziert Bau und Unterhalt der Nationalstrassen über den NAF.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="Art. 85a, 86 Abs. 2a BV; NSAG",
        legal_url=BV_URL,
        ziel_art="sonderrechnung",
    ),
    _rule(
        anchor="Direkte Bundessteuer und Ergänzungssteuer",
        base="Direkte Bundessteuer natürliche Personen",
        amount=296.0,
        binding="Zweckbindung",
        rule="2 % der DBST natürlicher Personen an den BIF",
        purpose="BIF",
        purpose_label="Bahninfrastruktur (DBST 2 %)",
        expense_group="BIF",
        expense_child="BIF",
        note="Zwei Prozent der direkten Bundessteuer natürlicher Personen sind für den BIF bestimmt.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="Art. 87a Abs. 2c BV; BIFG",
        legal_url=BV_URL,
        ziel_art="sonderrechnung",
    ),
    _rule(
        anchor="Verkehrsabgaben",
        base="Schwerverkehrsabgabe",
        amount=234.0,
        binding="Zweckbindung",
        rule="LSVA-Anteil für ungedeckte Kosten des Strassenverkehrs (IPV)",
        purpose="Krankenversicherung / IPV",
        purpose_label="Unterdeckung Strassenverkehr (LSVA)",
        expense_group="Soziale Wohlfahrt",
        expense_child="Krankenversicherung",
        note="Der Anteil deckt die ungedeckten Kosten des Strassenverkehrs und stützt die Prämienverbilligung.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="SVAG Art. 19 Abs. 2bis; Art. 130 Abs. 4 BV",
        legal_url="https://www.fedlex.admin.ch/eli/cc/2000/552/de",
    ),
    _rule(
        anchor="Übrige Verbrauchssteuern",
        base="Spirituosensteuer",
        amount=214.0,
        binding="Zweckbindung",
        rule="100 % der Spirituosensteuer an die AHV/IV",
        purpose="AHV/IV",
        purpose_label="AHV/IV (Spirituosensteuer)",
        expense_group="Soziale Wohlfahrt",
        expense_child="Altersversicherung",
        note="Die Spirituosensteuer ist vollständig der AHV/IV zugewiesen.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="Art. 112 Abs. 5 BV; AlkG",
        legal_url=BV_URL,
    ),
    _rule(
        anchor="Lenkungsabgaben",
        base="CO₂-Abgabe",
        amount=120.0,
        binding="Zweckbindung",
        rule="CO₂-Sanktion für leichte Motorfahrzeuge in den NAF",
        purpose="NAF",
        purpose_label="Nationalstrassen (CO₂-Sanktion)",
        expense_group="NAF",
        expense_child="NAF",
        note="Für die Sanktion führt die OGD-CSV keine eigene Zeile; Basis ist die CO₂-Einnahme, der Betrag bleibt kuratiert.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="CO₂-Gesetz Art. 37",
        legal_url="https://www.fedlex.admin.ch/eli/cc/2012/855/de",
        ziel_art="sonderrechnung",
    ),
    _rule(
        anchor="Lenkungsabgaben",
        base="Lenkungsabgabe VOC",
        amount=108.0,
        binding="Zweckbindung",
        rule="VOC-/HEL-Lenkungsabgabe an die Rückverteilung",
        purpose="Klima",
        purpose_label="Rückverteilung (Lenkungsabgabe VOC/HEL)",
        expense_group="Rückverteilung",
        expense_child="Rückverteilung",
        note="Die Lenkungsabgabe auf VOC und Heizöl wird an die Bevölkerung zurückverteilt.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="USG Art. 35a, 35c",
        legal_url=BV_URL,
        ziel_art="sonderrechnung",
    ),
    # 5 im Prototyp bestätigte Regeln.
    _rule(
        anchor="Mehrwertsteuer",
        base="Mehrwertsteuer",
        amount=4718.0,
        binding="Zweckbindung",
        rule="1,4 Prozentpunkte der MWST an die AHV",
        purpose="AHV",
        purpose_label="AHV (MWST)",
        expense_group="Soziale Wohlfahrt",
        expense_child="Altersversicherung",
        note="1,4 Prozentpunkte der MWST sind für die AHV bestimmt (1,0 seit 2000, 0,4 aus AHV 21).",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="Art. 130 Abs. 3 BV; AHVG Art. 103",
        legal_url=BV_URL,
    ),
    _rule(
        anchor="Spielbankenabgabe",
        base="Spielbankenabgabe",
        amount=351.7,
        binding="Zweckbindung",
        rule="100 % der Spielbankenabgabe an die AHV",
        purpose="AHV",
        purpose_label="AHV (Spielbankenabgabe)",
        expense_group="Soziale Wohlfahrt",
        expense_child="Altersversicherung",
        note="Die Abgabe geht an den AHV-Ausgleichsfonds; Kantonsanteile der B-Spielbanken laufen ausserhalb dieser Rechnung.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="Art. 106 BV; Art. 119 BGS",
        legal_url="https://www.fedlex.admin.ch/eli/cc/2018/795/de",
    ),
    _rule(
        anchor="Verrechnungssteuer",
        base="Verrechnungssteuer",
        amount=597.0,
        binding="Kantonsanteil",
        rule="10 % des Reinertrags an die Kantone",
        purpose="Kantone",
        purpose_label="Kantone (Verrechnungssteuer)",
        expense_group="Finanzen und Steuern",
        expense_child="Anteile an Bundeseinnahmen",
        note="Der Kantonsanteil an der Verrechnungssteuer beträgt 10 %.",
        source=FINANZBERICHT,
        source_url=FINANZBERICHT_URL,
        legal="Art. 2 VStG",
        legal_url="https://www.fedlex.admin.ch/eli/cc/1966/371_385_384/de",
    ),
    _rule(
        anchor="Direkte Bundessteuer und Ergänzungssteuer",
        base="Direkte Bundessteuer und Ergänzungssteuer",
        amount=6818.0,
        binding="Kantonsanteil",
        rule="21,2 % des Rohertrags an die Kantone",
        purpose="Kantone",
        purpose_label="Kantone (DBST)",
        expense_group="Finanzen und Steuern",
        expense_child="Anteile an Bundeseinnahmen",
        note="Der Kantonsanteil an der direkten Bundessteuer beträgt seit der Steuervorlage 17 (2020) 21,2 %.",
        source=FINANZBERICHT,
        source_url=FINANZBERICHT_URL,
        legal="Art. 196 Abs. 1 DBG; Art. 128 Abs. 4 BV",
        legal_url="https://www.fedlex.admin.ch/eli/cc/1991/1184_1184_1184/de",
    ),
    # Mineralölsteuer 2'936 = SFSV 1'264 (budget) + NAF-Zuschlag 1'672 (Sonderrechnung).
    _rule(
        anchor="Übrige Verbrauchssteuern",
        base="Mineralölsteuer",
        amount=1264.0,
        binding="Zweckbindung",
        rule="Strassenanteil der Mineralölsteuer an die Spezialfinanzierung Strassenverkehr",
        purpose="Strassen",
        purpose_label="Strassen (SFSV, Mineralölsteuer)",
        expense_group="Verkehr",
        expense_child="Strassenverkehr",
        note="SFSV-Anteil (60 % der Grundsteuer) innerhalb des Gesamthaushalts; der NAF-Zuschlag von 1'672 ist ein separates Sonderrechnungs-Band.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="Art. 86 Abs. 3 BV; MinVG",
        legal_url="https://www.fedlex.admin.ch/eli/cc/1985/834_834_834/de",
    ),
    _rule(
        anchor="Übrige Verbrauchssteuern",
        base="Mineralölsteuer",
        amount=1672.0,
        binding="Zweckbindung",
        rule="NAF-Zuschlag der Mineralölsteuer an den Nationalstrassenfonds",
        purpose="NAF",
        purpose_label="Nationalstrassen (Mineralölsteuer-Zuschlag)",
        expense_group="NAF",
        expense_child="NAF",
        note="100 % des Zuschlags (1'672) an den NAF; die 10-%-Grundsteuer für den NAF ist 2025 null.",
        source=SPEZ,
        source_url=SPEZ_URL,
        legal="Art. 86 Abs. 3 BV; MinVG",
        legal_url="https://www.fedlex.admin.ch/eli/cc/1985/834_834_834/de",
        ziel_art="sonderrechnung",
    ),
]

# FR-017/FR-016: kuratierte Subventionsregeln (docs/subsidies.md), Rechnung
# 2025. Position = Aufgabengebiet-Gruppe › Kind des dargestellten
# Ausgabenbaums; mehrere Regeln dürfen auf derselben Position liegen.
SUBSIDIES = [
    # Landwirtschaft und Ernährung › Landwirtschaft und Ernährung (3'674.2)
    _subsidy(
        "Landwirtschaft und Ernährung",
        "Landwirtschaft und Ernährung",
        2810.4,
        "Direktzahlungen an private Landwirtschaftsbetriebe.",
    ),
    _subsidy(
        "Landwirtschaft und Ernährung",
        "Landwirtschaft und Ernährung",
        382.9,
        "Zulagen an private Milchverarbeiter.",
    ),
    _subsidy(
        "Landwirtschaft und Ernährung",
        "Landwirtschaft und Ernährung",
        87.0,
        "Beiträge an Strukturverbesserungen privater Landwirtschaftsbetriebe.",
    ),
    _subsidy(
        "Landwirtschaft und Ernährung",
        "Landwirtschaft und Ernährung",
        71.7,
        "Beihilfen an den privaten Pflanzenbau.",
    ),
    _subsidy(
        "Landwirtschaft und Ernährung",
        "Landwirtschaft und Ernährung",
        67.9,
        "Förderung von Qualität und Absatz landwirtschaftlicher Produkte privater Anbieter.",
    ),
    _subsidy(
        "Landwirtschaft und Ernährung",
        "Landwirtschaft und Ernährung",
        44.6,
        "Beiträge an private Pflanzen- und Tierzuchtorganisationen.",
    ),
    _subsidy(
        "Landwirtschaft und Ernährung",
        "Landwirtschaft und Ernährung",
        15.7,
        "Getreidezulage an private Verarbeiter.",
    ),
    _subsidy(
        "Landwirtschaft und Ernährung",
        "Landwirtschaft und Ernährung",
        2.6,
        "Beihilfen an die private Viehwirtschaft.",
    ),
    _subsidy(
        "Landwirtschaft und Ernährung",
        "Landwirtschaft und Ernährung",
        2.0,
        "Prämienverbilligung für Ernteversicherungen privater Betriebe.",
    ),
    # Wirtschaft › Energie (1'906.3)
    _subsidy(
        "Wirtschaft",
        "Energie",
        239.4,
        "Gebäudeprogramm: Förderung von Gebäudesanierungen und erneuerbaren Energien bei privaten Eigentümern und Unternehmen.",
    ),
    _subsidy(
        "Wirtschaft",
        "Energie",
        144.1,
        "Impulsprogramm für Heizungsersatz und Energieeffizienz bei privaten Gebäudeeigentümern.",
    ),
    _subsidy(
        "Wirtschaft",
        "Energie",
        21.9,
        "Förderprogramme von EnergieSchweiz für private Akteure.",
    ),
    # Kultur und Freizeit › Kulturförderung (143.4)
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        31.2,
        "Filmförderung an private Produktions- und Verleihfirmen.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        11.7,
        "Beiträge an private Kulturorganisationen für Verständigung und Austausch.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        10.6,
        "Förderung der Filmkultur bei privaten Veranstaltern.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        7.5,
        "Förderung der musikalischen Bildung privater Anbieter.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        5.2,
        "Förderung von Kultur und Sprache in Graubünden durch private Träger.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        4.5,
        "Leseförderung bei privaten Organisationen.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        3.5,
        "Beiträge an private kulturelle Organisationen.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        3.0,
        "Preise, Auszeichnungen und Ankäufe bei privaten Kulturschaffenden.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        2.4,
        "Förderung von Kultur und Sprache im Tessin durch private Träger.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        1.9,
        "Literaturförderung privater Autorinnen und Autoren.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        1.8,
        "Förderung der kulturellen Teilhabe bei privaten Organisationen.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        1.4,
        "Beiträge an private Organisationen der Jenischen, Sinti und nomadischen Lebensweise.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        1.0,
        "Beiträge an die Ausbildung privater Programmschaffender.",
    ),
    _subsidy(
        "Kultur und Freizeit",
        "Kulturförderung",
        0.7,
        "Beiträge an private Kulturveranstaltungen und -projekte.",
    ),
]

SUBSIDY_FIELDS = (
    "expenseGroup",
    "expenseChild",
    "amount",
    "note",
    "source",
    "sourceUrl",
)


RULE_FIELDS = (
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
)

# Fussnoten-Daten (FR-012): kleine Zweckbindungen, off-budget, Offenheiten, Nullposten.
FOOTNOTES = [
    {
        "kind": "smallPurposes",
        "title": "Kleine Zweckbindungen unter 100 Mio. CHF",
        "total": 313.0,
        "items": [
            {
                "purpose": "Mineralölsteuer Fluganteil",
                "target": "Luftfahrt-Spezialfinanzierungen",
                "amount": 46.0,
            },
            {"purpose": "Abwasserabgabe", "target": "Gewässerschutz", "amount": 66.0},
            {
                "purpose": "vorgezogene Entsorgungsgebühren (Batterien/Glas)",
                "target": "Entsorgung",
                "amount": 53.0,
            },
            {
                "purpose": "Altlastenabgabe",
                "target": "Altlastensanierung",
                "amount": 50.0,
            },
            {"purpose": "Wehrpflichtersatz", "target": "Kantonsanteil", "amount": 31.0},
            {"purpose": "LSVA", "target": "polizeiliche Kontrollen", "amount": 28.0},
            {
                "purpose": "Alkoholzehntel",
                "target": "Kantone / Suchtprävention",
                "amount": 24.0,
            },
            {
                "purpose": "Tabakpräventionsfonds",
                "target": "Tabakprävention",
                "amount": 11.0,
            },
            {"purpose": "Schlachtabgabe", "target": "Viehabsatz", "amount": 3.0},
            {
                "purpose": "Konzessionsabgabe",
                "target": "Medienforschung",
                "amount": 1.0,
            },
        ],
    },
    {
        "kind": "offBudget",
        "title": "Serafe (Radio- und Fernsehabgabe)",
        "amount": 1467.0,
        "note": (
            "Zweckgebunden, aber über Bilanzkonten ausserhalb der Erfolgsrechnung verbucht: "
            "nicht Teil der Einnahmen und kein Band."
        ),
    },
    {
        "kind": "openness",
        "title": "MWST-Zweckbindungen",
        "controlTotal": 6625.0,
        "components": 6575.0,
        "open": 50.0,
        "note": (
            "EFV-Kontrolltotal 6'625 vs. Komponenten 4'718 + 1'099 + 758 = 6'575; "
            "50 Mio. (0,8 %) bleiben offen ausgewiesen, nicht weggebucht."
        ),
    },
    {
        "kind": "zeroPaid",
        "title": "Mineralölsteuer-Grundsteuer für den NAF",
        "amount": 0.0,
        "note": (
            "Die 10 % der Grundsteuer waren 2024–2028 rechtlich vorgesehen, sind aber null — "
            "aktuell nicht in den NAF eingelegt."
        ),
    },
]


# FR-015/FR-009 (ADR-0004): Anteile der Netto-Steuerforderung 2024 je
# NOGA-Abschnitt in Prozent (Quelle MWST_SOURCE, Datenjahr MWST_DATA_YEAR).
# Reihenfolge und Schreibweise wie im ESTV-Blatt «T 4.1»; die Kinder im Budget
# sind Anteil × MWST-Wert der Staatsrechnung (Anteils-Skalierung).
MWST_SECTIONS = [
    {"name": "LAND- UND FORSTWIRTSCHAFT, FISCHEREI", "share": 0.404881},
    {"name": "BERGBAU UND GEWINNUNG VON STEINEN UND ERDEN", "share": 0.208325},
    {"name": "VERARBEITENDES GEWERBE/HERSTELLUNG VON WAREN", "share": 10.01226},
    {"name": "ENERGIEVERSORGUNG", "share": 4.619534},
    {
        "name": (
            "WASSERVERSORGUNG; ABWASSER- UND ABFALLENTSORGUNG UND BESEITIGUNG "
            "VON UMWELTVERSCHMUTZUNGEN"
        ),
        "share": 1.047778,
    },
    {"name": "BAUGEWERBE/BAU", "share": 12.194082},
    {
        "name": "HANDEL; INSTANDHALTUNG UND REPARATUR VON MOTORFAHRZEUGE",
        "share": 20.131587,
    },
    {"name": "VERKEHR UND LAGEREI", "share": 4.113577},
    {"name": "GASTGEWERBE/BEHERBERGUNG UND GASTRONOMIE", "share": 3.935695},
    {"name": "INFORMATION UND KOMMUNIKATION", "share": 10.442873},
    {
        "name": "ERBRINGUNG VON FINANZ- UND VERSICHERUNGSDIENSTLEISTUNGEN",
        "share": 5.070839,
    },
    {"name": "GRUNDSTÜCKS- UND WOHNUNGSWESEN", "share": 2.712854},
    {
        "name": (
            "ERBRINGUNG VON FREIBERUFLICHEN, WISSENSCHAFTLICHEN UND TECHNISCHEN "
            "DIENSTLEISTUNGEN"
        ),
        "share": 13.781386,
    },
    {
        "name": "ERBRINGUNG VON SONSTIGEN WIRTSCHAFTLICHEN DIENSTLEISTUNGEN",
        "share": 7.301114,
    },
    {
        "name": "ÖFFENTLICHE VERWALTUNG, VERTEIDIGUNG; SOZIALVERSICHERUNG",
        "share": 0.266626,
    },
    {"name": "ERZIEHUNG UND UNTERRICHT", "share": 0.450992},
    {"name": "GESUNDHEITS- UND SOZIALWESEN", "share": 0.813991},
    {"name": "KUNST, UNTERHALTUNG UND ERHOLUNG", "share": 1.02972},
    {"name": "ERBRINGUNG VON SONSTIGEN DIENSTLEISTUNGEN", "share": 1.457316},
    {
        "name": (
            "PRIVATE HAUSHALTE MIT HAUSPERSONAL; HERSTELLUNG VON WAREN UND "
            "ERBRINGUNG VON DIENSTLEISTUNGEN DURCH PRIVATE HAUSHALTE FÜR DEN "
            "EIGENBEDARF OHNE AUSGEPRÄGTEN SCHWERPUNKT"
        ),
        "share": 0.0,
    },
    {"name": "EXTERRITORIALE ORGANISATIONEN UND KÖRPERSCHAFTEN", "share": 0.0},
    {"name": "DIVERSES", "share": 0.004568},
]


# FR-018/FR-009 (ADR-0004): Bruttowertschöpfungs-Anteile 2024 je NOGA-Abschnitt
# in Prozent der totalen BWS (Quelle DBST_SOURCE, Datenjahr DBST_DATA_YEAR).
# `share` ist der Rohanteil; Einträge mit `excluded` fallen aus dem Schlüssel
# und die übrigen werden auf 100 % renormalisiert (Begründungen docs/branchen.md).
DBST_KEY = [
    {"name": "LANDWIRTSCHAFT, FORSTWIRTSCHAFT UND FISCHEREI", "share": 0.602112},
    {"name": "BERGBAU UND GEWINNUNG VON STEINEN UND ERDEN", "share": 0.090958},
    {
        "name": "VERARBEITENDES GEWERBE/HERSTELLUNG VON WAREN",
        "share": 19.507578,
    },
    {"name": "ENERGIEVERSORGUNG", "share": 1.671931},
    {
        "name": "WASSERVERSORGUNG, BESEITIGUNG VON UMWELTVERSCHMUTZUNGEN",
        "share": 0.333243,
    },
    {"name": "BAUGEWERBE/BAU", "share": 4.582783},
    {
        "name": "HANDEL; INSTANDHALTUNG UND REPARATUR VON KRAFTFAHRZEUGEN",
        "share": 14.990895,
    },
    {"name": "VERKEHR UND LAGEREI", "share": 3.670086},
    {"name": "GASTGEWERBE UND BEHERBERGUNG", "share": 1.827602},
    {"name": "INFORMATION UND KOMMUNIKATION", "share": 4.825067},
    {
        "name": "ERBRINGUNG VON FINANZ- UND VERSICHERUNGSDIENSTLEISTUNGEN",
        "share": 8.654434,
    },
    {"name": "GRUNDSTÜCKS- UND WOHNUNGSWESEN", "share": 7.29165},
    {
        "name": (
            "ERBRINGUNG VON FREIBERUFLICHEN, WISSENSCHAFTLICHEN UND TECHNISCHEN "
            "DIENSTLEISTUNGEN"
        ),
        "share": 7.631308,
    },
    {
        "name": "ERBRINGUNG VON SONSTIGEN WIRTSCHAFTLICHEN DIENSTLEISTUNGEN",
        "share": 3.559842,
    },
    {
        "name": "ÖFFENTLICHE VERWALTUNG",
        "share": 6.553101,
        "excluded": (
            "Öffentliche Hand und Sozialversicherungen sind von der direkten "
            "Bundessteuer befreit (DBG Art. 56); keine juristische Zahlerbasis."
        ),
    },
    {"name": "ERZIEHUNG UND UNTERRICHT", "share": 4.243129},
    {"name": "GESUNDHEITS- UND SOZIALWESEN", "share": 7.460698},
    {"name": "KUNST, UNTERHALTUNG UND ERHOLUNG", "share": 0.914775},
    {"name": "SONSTIGE DIENSTLEISTUNGEN", "share": 1.28508},
    {
        "name": "PRIVATE HAUSHALTE ALS ARBEITGEBER UND HERSTELLER VON WAREN",
        "share": 0.303728,
        "excluded": "Private Haushalte sind keine juristischen Steuerzahler.",
    },
]


class BuildError(RuntimeError):
    """Harte Build-Prüfung fehlgeschlagen (FR-011/FR-012/FR-013/FR-015/FR-018)."""


def mio(chf):
    """CHF-Wert -> Mio. CHF, auf 0.1 gerundet (C-003)."""
    return round(float(chf) / MILLION, 1)


def tolerance(base):
    """FR-011: Toleranz max(1 Mio. CHF, 0,1 %) für einen Summenvergleich."""
    return max(ABS_TOLERANCE, abs(base) * REL_TOLERANCE)


def require_sum(label, total, base):
    """FR-011: Summe `total` muss den Basiswert `base` innerhalb der Toleranz treffen."""
    limit = tolerance(base)
    if abs(total - base) > limit:
        raise BuildError(
            f"{label}: Summe {total} ≠ {base} Mio. CHF (Toleranz {limit:.1f})"
        )


def validate_state(state):
    """FR-011/FR-019: Gesamtstaat-Summen gegen das amtliche «Staat»-Total."""
    if not isinstance(state, dict):
        raise BuildError("Gesamtstaat: Daten fehlen")
    levels = state.get("levels") or []
    ids = [level.get("id") for level in levels]
    if len(ids) != 4 or len(set(ids)) != 4:
        raise BuildError("Gesamtstaat: vier Ebenen erwartet")
    totals = state.get("totals") or {}
    income = state.get("income") or {}
    expenses = state.get("expenses") or {}
    income_total = round(sum(sum(cat.values()) for cat in income.values()), 1)
    expense_total = round(sum(sum(cat.values()) for cat in expenses.values()), 1)
    require_sum("Gesamtstaat Einnahmen", income_total, totals.get("income", 0))
    require_sum("Gesamtstaat Ausgaben", expense_total, totals.get("expenses", 0))
    gross_income = round(sum(level.get("income", 0) for level in levels), 1)
    gross_expenses = round(sum(level.get("expenses", 0) for level in levels), 1)
    require_sum(
        "Gesamtstaat interne Transfers",
        round(gross_income - income_total, 1),
        round(gross_expenses - expense_total, 1),
    )
    for transfer in state.get("transfers") or []:
        source = transfer.get("source")
        target = transfer.get("target")
        if source not in ids or target not in ids or source == target:
            raise BuildError("Gesamtstaat: ungültiger Transfer")
        if not (transfer.get("value", 0) > 0):
            raise BuildError("Gesamtstaat: Transferbetrag muss positiv sein")
    return state


def load_chf_rows(csv_path):
    """Alle CHF-Zeilen mit Wert; leere Werte und andere Einheiten entfallen."""
    csv_path = Path(csv_path)
    if not csv_path.is_file():
        raise BuildError(f"CSV nicht gefunden: {csv_path}")
    with csv_path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        missing = REQUIRED_COLUMNS - set(reader.fieldnames or ())
        if missing:
            raise BuildError(f"CSV-Spalten fehlen: {', '.join(sorted(missing))}")
        rows = [row for row in reader if row["unit"] == UNIT and row["value"].strip()]
    if not rows:
        raise BuildError("CSV enthält keine CHF-Werte")
    return rows


def require_topics(rows):
    """FR-013: beide Kern-Topics müssen vorhanden sein."""
    topics = {row["topic"] for row in rows}
    for topic in (TOPIC_INCOME, TOPIC_EXPENSE):
        if topic not in topics:
            raise BuildError(f"Topic «{topic}» fehlt in der CSV")


def derive_year(rows):
    """FR-010: letztes abgeschlossenes Rechnungsjahr aus der CSV ableiten."""
    totals = {
        topic: {
            int(row["year"])
            for row in rows
            if row["topic"] == topic and row["category_level"] == "1"
        }
        for topic in (TOPIC_INCOME, TOPIC_EXPENSE)
    }
    complete = totals[TOPIC_INCOME] & totals[TOPIC_EXPENSE]
    if not complete:
        raise BuildError("CSV enthält kein Jahr mit Total-Zeilen beider Kern-Topics")
    balance_years = {int(row["year"]) for row in rows if row["topic"] == TOPIC_BALANCE}
    closed = balance_years & complete
    if closed:
        return max(closed)
    return max(complete)


def build_side(rows, topic, group_level, item_level):
    """Baum {name, total, children:[{name,value,children?}]} einer Seite."""
    side = [row for row in rows if row["topic"] == topic]
    total_rows = [row for row in side if row["category_level"] == "1"]
    if len(total_rows) != 1:
        raise BuildError(
            f"{topic}: genau eine Total-Zeile (level 1) erwartet, gefunden {len(total_rows)}"
        )
    total = mio(total_rows[0]["value"])

    groups = []
    index = {}
    for row in side:
        if row["category_level"] != str(group_level):
            continue
        name = row[f"category_level_{group_level}"]
        if name in index:
            raise BuildError(f"{topic}: Gruppe «{name}» doppelt vorhanden")
        node = {"name": name, "value": mio(row["value"]), "children": []}
        groups.append(node)
        index[name] = node

    for row in side:
        if row["category_level"] != str(item_level):
            continue
        name = row[f"category_level_{item_level}"]
        parent = row[f"category_level_{group_level}"]
        if parent not in index:
            raise BuildError(f"{topic}: «{name}» hat keine Gruppe «{parent}»")
        index[parent]["children"].append({"name": name, "value": mio(row["value"])})

    groups.sort(key=lambda node: node["value"], reverse=True)
    for group in groups:
        children = group["children"]
        children.sort(key=lambda node: node["value"], reverse=True)
        if not children:
            del group["children"]
            continue
        child_sum = round(sum(child["value"] for child in children), 1)
        limit = tolerance(group["value"])
        if abs(child_sum - group["value"]) > limit:
            raise BuildError(
                f"{topic}: Gruppe «{group['name']}»: Kinder {child_sum} ≠ Gruppe "
                f"{group['value']} Mio. CHF (Toleranz {limit:.1f})"
            )

    group_sum = round(sum(group["value"] for group in groups), 1)
    limit = tolerance(total)
    if abs(group_sum - total) > limit:
        raise BuildError(
            f"{topic}: Gruppen {group_sum} ≠ Total {total} Mio. CHF "
            f"(Toleranz {limit:.1f})"
        )

    name = "Einnahmen" if topic == TOPIC_INCOME else "Ausgaben"
    return {"name": name, "total": total, "children": groups}


def check_rule_schema(number, rule):
    """FR-012: jede Regel trägt das vollständige Schema."""
    missing = [
        field for field in RULE_FIELDS if field != "baseValue" and not rule.get(field)
    ]
    if missing:
        raise BuildError(
            f"Zweckbindungsregel {number}: Felder fehlen: {', '.join(missing)}"
        )
    if rule["binding"] not in BINDINGS:
        raise BuildError(
            f"Zweckbindungsregel {number}: Bindungsart «{rule['binding']}» unbekannt"
        )
    if rule["zielArt"] not in ZIELARTEN:
        raise BuildError(
            f"Zweckbindungsregel {number}: Zielart «{rule['zielArt']}» unbekannt"
        )
    if rule["zielArt"] == "sonderrechnung" and (
        rule["expenseGroup"] != rule["expenseChild"]
    ):
        raise BuildError(
            f"Zweckbindungsregel {number}: Sonderrechnungs-Ziel «{rule['expenseGroup']}» "
            f"muss in expenseGroup und expenseChild gleich heissen"
        )
    for field in ("sourceUrl", "legalUrl"):
        if not rule[field].startswith("https://"):
            raise BuildError(
                f"Zweckbindungsregel {number}: {field} ist keine https-URL"
            )


def collect_bases(income_rows):
    """FR-012: Basiszeilen nach Name einsammeln; doppelte Namen sind ein Fehler."""
    bases = {}
    for row in income_rows:
        level = row["category_level"]
        if level not in (str(INCOME_ITEM_LEVEL), str(INCOME_ITEM_LEVEL + 1)):
            continue
        name = row[f"category_level_{level}"]
        if name in bases:
            raise BuildError(
                f"Basiszeile «{name}» doppelt im Topic «{TOPIC_INCOME}» "
                f"({bases[name]} und {mio(row['value'])} Mio. CHF)"
            )
        bases[name] = mio(row["value"])
    return bases


def attach_earmarks(budget, rows):
    """FR-012: Einnahme, Basiszeile, Ziel und Bandsumme je Kind hart prüfen."""
    income_rows = [row for row in rows if row["topic"] == TOPIC_INCOME]
    bases = collect_bases(income_rows)
    visible = {
        row[f"category_level_{row['category_level']}"]
        for row in income_rows
        if row["category_level"] in (str(INCOME_GROUP_LEVEL), str(INCOME_ITEM_LEVEL))
    }
    targets = {
        (group["name"], child["name"]): child["value"]
        for group in budget["expenses"]["children"]
        for child in group.get("children", [])
    }

    rules = []
    band_by_child = {}
    band_by_anchor = {}
    sonder_totals = {}
    for number, rule in enumerate(EARMARKS, start=1):
        check_rule_schema(number, rule)
        if rule["base"] not in bases:
            raise BuildError(
                f"Zweckbindungsregel {number}: Basiszeile «{rule['base']}» fehlt "
                f"im Topic «{TOPIC_INCOME}»"
            )
        if rule["anchor"] not in visible:
            raise BuildError(
                f"Zweckbindungsregel {number}: Einnahme «{rule['anchor']}» ist keine "
                f"sichtbare Einnahme im Topic «{TOPIC_INCOME}»"
            )
        target = (rule["expenseGroup"], rule["expenseChild"])
        band_by_anchor[rule["anchor"]] = round(
            band_by_anchor.get(rule["anchor"], 0.0) + rule["amount"], 1
        )
        if rule["zielArt"] == "budget":
            if target not in targets:
                raise BuildError(
                    f"Zweckbindungsregel {number}: Ziel «{rule['expenseGroup']} › "
                    f"{rule['expenseChild']}» fehlt im Topic «{TOPIC_EXPENSE}»"
                )
            key = rule["expenseChild"]
            band_by_child[key] = round(band_by_child.get(key, 0.0) + rule["amount"], 1)
        else:
            name = rule["expenseGroup"]
            sonder_totals[name] = round(
                sonder_totals.get(name, 0.0) + rule["amount"], 1
            )
        values = dict(rule)
        values["baseValue"] = bases[rule["base"]]
        rules.append({field: values[field] for field in RULE_FIELDS})

    for (group, child), child_value in targets.items():
        band_sum = band_by_child.get(child, 0.0)
        if band_sum > child_value + tolerance(child_value):
            raise BuildError(
                f"Zweckbindungen: {group} › {child}: Bandsumme {band_sum} übersteigt "
                f"Kindwert {child_value} Mio. CHF"
            )

    anchor_values = {}
    for group in budget["income"]["children"]:
        anchor_values[group["name"]] = group["value"]
        for child in group.get("children", []):
            anchor_values[child["name"]] = child["value"]
    for anchor, band_sum in band_by_anchor.items():
        anchor_value = anchor_values.get(anchor, 0.0)
        if band_sum > anchor_value + tolerance(anchor_value):
            raise BuildError(
                f"Zweckbindungen: Einnahme «{anchor}»: Bandsumme {band_sum} übersteigt "
                f"den Wert der Einnahme {anchor_value} Mio. CHF"
            )

    budget["earmarks"] = rules
    budget["earmarksTotal"] = round(sum(rule["amount"] for rule in rules), 1)
    budget["sonderrechnungen"] = [
        {"name": name, "note": SONDERRECHNUNG_NOTE, "total": total}
        for name, total in sorted(
            sonder_totals.items(), key=lambda item: (-item[1], item[0])
        )
    ]


def attach_subsidies(budget):
    """FR-017/FR-016: Subventionsregeln prüfen und als Bänder/Fussnote ausgeben.

    Harte Pforten: vollständiges Schema, Position im dargestellten
    Aufgabengebiete-Baum, keine doppelte Regel (Position + Zweck), Bandsumme je
    Position ≤ Positionswert und je Aufgabengebiet ≤ Gebietswert (FR-011).
    Regeln unter 100 Mio. CHF werden keine Bänder, sondern die Fussnote
    `subsidiesSmall`; `subsidiesTotal` zählt alle Regeln.
    """
    if not SUBSIDIES:
        return
    targets = {
        (group["name"], child["name"]): child["value"]
        for group in budget["expenses"]["children"]
        for child in group.get("children", [])
    }
    group_values = {
        group["name"]: group["value"] for group in budget["expenses"]["children"]
    }
    seen = set()
    position_sums = {}
    group_sums = {}
    rules = []
    for number, rule in enumerate(SUBSIDIES, start=1):
        missing = [field for field in SUBSIDY_FIELDS if not rule.get(field)]
        if missing:
            raise BuildError(
                f"Subventionsregel {number}: Felder fehlen: {', '.join(missing)}"
            )
        if rule["amount"] <= 0:
            raise BuildError(f"Subventionsregel {number}: Betrag muss positiv sein")
        if not rule["sourceUrl"].startswith("https://"):
            raise BuildError(
                f"Subventionsregel {number}: sourceUrl ist keine https-URL"
            )
        target = (rule["expenseGroup"], rule["expenseChild"])
        if target not in targets:
            raise BuildError(
                f"Subventionsregel {number}: Position «{target[0]} › {target[1]}» "
                "fehlt im Ausgabenbaum"
            )
        # Bewusste Lesart: mehrere unterschiedliche Subventionskredite dürfen
        # auf derselben Position liegen (Aggregation zu einem Band); doppelt
        # ist eine Regel erst bei gleicher Position und gleichem Zweck.
        identity = target + (rule["note"],)
        if identity in seen:
            raise BuildError(
                f"Subventionsregel {number}: Position «{target[0]} › {target[1]}» "
                "mit gleichem Zweck doppelt vorhanden"
            )
        seen.add(identity)
        values = dict(rule)
        values["positionValue"] = targets[target]
        rules.append(values)
        position_sums[target] = round(
            position_sums.get(target, 0.0) + rule["amount"], 1
        )
        group_sums[target[0]] = round(
            group_sums.get(target[0], 0.0) + rule["amount"], 1
        )

    for (group, child), total in position_sums.items():
        base = targets[(group, child)]
        if total > base + tolerance(base):
            raise BuildError(
                f"Subventionen: {group} › {child}: Bandsumme {total} übersteigt "
                f"Kindwert {base} Mio. CHF"
            )
    for group, total in group_sums.items():
        base = group_values[group]
        if total > base + tolerance(base):
            raise BuildError(
                f"Subventionen: Aufgabengebiet «{group}»: Bandsumme {total} "
                f"übersteigt Gebietswert {base} Mio. CHF"
            )

    bands = [rule for rule in rules if rule["amount"] >= SUBSIDY_BAND_MIN]
    small = [rule for rule in rules if rule["amount"] < SUBSIDY_BAND_MIN]
    total = round(sum(rule["amount"] for rule in rules), 1)
    budget["subsidies"] = bands
    budget["subsidiesTotal"] = total
    budget["meta"]["subsidies"] = {
        "definition": SUBSIDY_DEFINITION,
        "source": SUBSIDY_SOURCE,
        "sourceUrl": SUBSIDY_SOURCE_URL,
        "dataYear": budget["meta"]["year"],
        "total": total,
    }
    if small:
        items = [
            {
                "expenseGroup": rule["expenseGroup"],
                "expenseChild": rule["expenseChild"],
                "amount": rule["amount"],
                "note": rule["note"],
                "source": rule["source"],
                "sourceUrl": rule["sourceUrl"],
            }
            for rule in small
        ]
        budget["footnotes"] = [
            *budget.get("footnotes", []),
            {
                "kind": "subsidiesSmall",
                "title": "Subventionen unter 100 Mio. CHF",
                "total": round(sum(rule["amount"] for rule in small), 1),
                "items": items,
            },
        ]


def attach_state(budget):
    """FR-019/FR-011: dokumentierten Finanzstatistik-Auszug prüfen und anhängen."""
    budget["state"] = validate_state(STATE)


def mwst_origin():
    """FR-015/NFR-002: Herkunfts-Angabe jedes MWST-Kindes."""
    return {
        "kind": "official",
        "dataYear": MWST_DATA_YEAR,
        "source": MWST_SOURCE,
        "sourceUrl": MWST_SOURCE_URL,
    }


def build_mwst_children(base):
    """FR-015 (ADR-0004): Anteile × MWST-Wert als origin-Kinder, kleine gemerged.

    Harte Pforten: Anteilssumme 100 %, keine doppelten Abschnittsnamen,
    Kinder-Summe = Steuerwert (FR-011), «Übrige Branchen» nicht als eigener
    Abschnitt neben dem Sammel-Kind.
    """
    names = [section["name"] for section in MWST_SECTIONS]
    duplicates = sorted({name for name in names if names.count(name) > 1})
    if duplicates:
        raise BuildError(f"MWST-Abschnitt «{duplicates[0]}» doppelt vorhanden")
    share_total = round(sum(section["share"] for section in MWST_SECTIONS), 6)
    check_share_total("MWST-Anteile", share_total, MWST_SHARE_TOLERANCE)

    children = []
    small = 0.0
    small_count = 0
    for section in MWST_SECTIONS:
        value = round(section["share"] / 100 * base, 1)
        if value < MWST_MIN_VALUE:
            small = round(small + value, 1)
            small_count += 1
            continue
        children.append(
            {"name": section["name"], "value": value, "origin": mwst_origin()}
        )
    if small_count:
        if any(child["name"] == MWST_OTHER for child in children):
            raise BuildError(
                f"MWST-Abschnitt «{MWST_OTHER}» ist als Sammel-Kind reserviert"
            )
        children.append({"name": MWST_OTHER, "value": small, "origin": mwst_origin()})

    children.sort(key=lambda child: (-child["value"], child["name"]))
    child_sum = round(sum(child["value"] for child in children), 1)
    require_sum("MWST-Branchen (Kinder)", child_sum, base)
    return children


def attach_mwst_origins(budget):
    """FR-015: MWST-Einnahme mit Herkunfts-Kindern und meta.origin versehen.

    Eine leere Anteilstabelle bedeutet «kein dokumentierter Auszug» und lässt
    den Baum unverändert (Test-Seam für den Vergleich mit/ohne Kinder).
    """
    if not MWST_SECTIONS:
        return
    matches = [
        child
        for group in budget["income"]["children"]
        for child in group.get("children", [])
        if child["name"] == MWST_ANCHOR
    ]
    if not matches:
        raise BuildError(
            f"Einnahme «{MWST_ANCHOR}» fehlt im Topic «{TOPIC_INCOME}» "
            "(Skalierungsbasis der Herkunfts-Kinder)"
        )
    if len(matches) > 1:
        raise BuildError(f"Einnahme «{MWST_ANCHOR}» doppelt im Topic «{TOPIC_INCOME}»")
    node = matches[0]
    node["children"] = build_mwst_children(node["value"])
    budget["meta"].setdefault("origin", {})["mwst"] = {
        "dataYear": MWST_DATA_YEAR,
        "source": MWST_SOURCE,
        "sourceUrl": MWST_SOURCE_URL,
    }


def dbst_origin():
    """FR-018/NFR-002: Herkunfts-Angabe jedes DBSt-Schätzungs-Kindes."""
    return {
        "kind": "estimate",
        "dataYear": DBST_DATA_YEAR,
        "source": DBST_SOURCE,
        "sourceUrl": DBST_SOURCE_URL,
    }


def check_share_total(label, total, tolerance=DBST_SHARE_TOLERANCE):
    """Summe muss 100 % ergeben (Toleranz in Prozentpunkten, FR-011-Analogon)."""
    if abs(total - 100.0) > tolerance:
        raise BuildError(f"{label}: Summe {total:g} % ≠ 100 %")


def normalize_dbst_key():
    """FR-018: ausgeschlossene Branchen entfernen, Rest auf 100 % renormalisieren."""
    names = [entry["name"] for entry in DBST_KEY]
    duplicates = sorted({name for name in names if names.count(name) > 1})
    if duplicates:
        raise BuildError(f"DBSt-Branche «{duplicates[0]}» doppelt vorhanden")
    raw_total = round(sum(entry["share"] for entry in DBST_KEY), 6)
    check_share_total("DBSt-Schlüssel (Rohanteile)", raw_total)

    included = [entry for entry in DBST_KEY if not entry.get("excluded")]
    if not included:
        raise BuildError("DBSt-Schlüssel: keine Branche eingeschlossen")
    included_total = sum(entry["share"] for entry in included)
    if included_total <= 0:
        raise BuildError("DBSt-Schlüssel: Summe der eingeschlossenen Anteile ist null")
    normalized = [
        {
            "name": entry["name"],
            "share": round(entry["share"] * 100 / included_total, 6),
        }
        for entry in included
    ]
    normalized_total = round(sum(entry["share"] for entry in normalized), 6)
    check_share_total("DBSt-Schlüssel (renormalisiert)", normalized_total)
    return normalized


def build_dbst_children(natural, legal, year):
    """FR-015/FR-018: natürliche Personen offiziell, jur-Branchen als Schätzung.

    Die natürliche-Personen-Herkunft ist eine offizielle CSV-Zeile und wird nie
    gemergt; die jur-Branchen unter 100 Mio. CHF laufen als «Übrige Branchen»
    zusammen. «Übrige Branchen» ist als eigener Branchenname reserviert.
    """
    children = [
        {
            "name": DBST_NATURAL,
            "value": natural,
            "origin": {
                "kind": "official",
                "dataYear": year,
                "source": EFV_SOURCE,
                "sourceUrl": EFV_SOURCE_URL,
            },
        }
    ]
    branches = []
    small = 0.0
    small_count = 0
    for entry in normalize_dbst_key():
        value = round(entry["share"] / 100 * legal, 1)
        if value < DBST_MIN_VALUE:
            small = round(small + value, 1)
            small_count += 1
            continue
        branches.append(
            {"name": entry["name"], "value": value, "origin": dbst_origin()}
        )
    if small_count:
        if any(child["name"] == DBST_OTHER for child in branches):
            raise BuildError(
                f"DBSt-Branche «{DBST_OTHER}» ist als Sammel-Kind reserviert"
            )
        branches.append({"name": DBST_OTHER, "value": small, "origin": dbst_origin()})

    branches.sort(key=lambda child: (-child["value"], child["name"]))
    return children + branches


def attach_dbst_origins(budget, rows):
    """FR-015/FR-018: DBSt-Einnahme mit Herkunfts-Kindern und meta.origin.

    Eine leere Schlüsseltabelle bedeutet «kein dokumentierter Auszug» und lässt
    den Baum unverändert (Test-Seam für den Vergleich mit/ohne Kinder).
    """
    if not DBST_KEY:
        return
    matches = [
        child
        for group in budget["income"]["children"]
        for child in group.get("children", [])
        if child["name"] == DBST_ANCHOR
    ]
    if not matches:
        raise BuildError(f"Einnahme «{DBST_ANCHOR}» fehlt im Topic «{TOPIC_INCOME}»")
    if len(matches) > 1:
        raise BuildError(f"Einnahme «{DBST_ANCHOR}» doppelt im Topic «{TOPIC_INCOME}»")
    bases = collect_bases([row for row in rows if row["topic"] == TOPIC_INCOME])
    for name in (DBST_NATURAL, DBST_LEGAL):
        if name not in bases:
            raise BuildError(
                f"DBSt-Schlüssel: Basiszeile «{name}» fehlt im Topic «{TOPIC_INCOME}»"
            )
    node = matches[0]
    node["children"] = build_dbst_children(
        bases[DBST_NATURAL], bases[DBST_LEGAL], budget["meta"]["year"]
    )
    child_sum = round(sum(child["value"] for child in node["children"]), 1)
    require_sum("DBSt-Herkunft (Kinder)", child_sum, node["value"])
    budget["meta"].setdefault("origin", {})["dbst"] = {
        "dataYear": DBST_DATA_YEAR,
        "source": DBST_SOURCE,
        "sourceUrl": DBST_SOURCE_URL,
        "method": "Schätzung",
    }


def build(csv_path, out_path):
    """CSV -> budget.js schreiben; gibt das Budget-Dict zurück."""
    rows = load_chf_rows(csv_path)
    require_topics(rows)
    year = derive_year(rows)
    year_rows = [row for row in rows if int(row["year"]) == year]

    income = build_side(year_rows, TOPIC_INCOME, INCOME_GROUP_LEVEL, INCOME_ITEM_LEVEL)
    expenses = build_side(
        year_rows, TOPIC_EXPENSE, EXPENSE_GROUP_LEVEL, EXPENSE_ITEM_LEVEL
    )
    saldo = round(income["total"] - expenses["total"], 1)

    budget: dict[str, Any] = {
        "meta": {
            "year": year,
            "label": f"Staatsrechnung {year}",
            "source": EFV_SOURCE,
            "sourceUrl": EFV_SOURCE_URL,
            "unit": "Mio. CHF",
        },
        "totals": {
            "income": income["total"],
            "expenses": expenses["total"],
            "saldo": saldo,
        },
        "income": income,
        "expenses": expenses,
    }
    attach_mwst_origins(budget)
    attach_dbst_origins(budget, year_rows)
    attach_earmarks(budget, year_rows)
    budget["footnotes"] = FOOTNOTES
    attach_subsidies(budget)
    attach_state(budget)

    write_output(budget, out_path, Path(csv_path).name)
    return budget


def write_output(budget, out_path, csv_name):
    """Klassisches Skript mit `const BUDGET` — deterministisch bytegleich."""
    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    text = (
        f"// Automatisch erzeugt von scripts/build_data.py aus {csv_name}"
        " – nicht von Hand bearbeiten.\n"
        f"const BUDGET = {json.dumps(budget, ensure_ascii=False, indent=2)};\n"
    )
    with out_path.open("w", encoding="utf-8", newline="\n") as handle:
        handle.write(text)


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="EFV-OGD-CSV -> data/budget.js (Mio. CHF, stdlib only)"
    )
    parser.add_argument("--csv", type=Path, default=DEFAULT_CSV, help="Eingabe-CSV")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="Ausgabe-JS")
    args = parser.parse_args(argv)

    try:
        budget = build(args.csv, args.out)
    except BuildError as exc:
        print(f"Build abgebrochen: {exc}", file=sys.stderr)
        return 1

    totals = budget["totals"]
    print(
        f"wrote {args.out} — Einnahmen {totals['income']} / Ausgaben "
        f"{totals['expenses']} / Saldo {totals['saldo']} Mio. CHF, "
        f"{len(budget['earmarks'])} Zweckbindungen, Total {budget['earmarksTotal']} Mio."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
