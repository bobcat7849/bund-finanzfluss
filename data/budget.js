// Automatisch erzeugt von scripts/build_data.py aus bundeshaushalt_de.csv – nicht von Hand bearbeiten.
const BUDGET = {
  "meta": {
    "year": 2025,
    "label": "Staatsrechnung 2025",
    "source": "EFV, Bundesfinanzen – Gesamthaushalt (Open Government Data)",
    "sourceUrl": "https://opendata.swiss/de/dataset/bundesfinanzen-gesamthaushalt",
    "unit": "Mio. CHF",
    "origin": {
      "mwst": {
        "dataYear": 2024,
        "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
        "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
      },
      "dbst": {
        "dataYear": 2024,
        "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
        "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master",
        "method": "Schätzung"
      }
    },
    "subsidies": {
      "definition": "Finanzielle Subventionen an die Privatwirtschaft (enge Definition; ohne Beiträge an Sozialversicherungen, Kantone, Fonds und öffentliche Institutionen)",
      "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
      "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/",
      "dataYear": 2025,
      "total": 3976.6
    }
  },
  "totals": {
    "income": 87829.2,
    "expenses": 87569.9,
    "saldo": 259.3
  },
  "income": {
    "name": "Einnahmen",
    "total": 87829.2,
    "children": [
      {
        "name": "Fiskaleinnahmen",
        "value": 81704.3,
        "children": [
          {
            "name": "Direkte Bundessteuer und Ergänzungssteuer",
            "value": 32102.9,
            "children": [
              {
                "name": "Direkte Bundessteuer natürliche Personen",
                "value": 14737.4,
                "origin": {
                  "kind": "official",
                  "dataYear": 2025,
                  "source": "EFV, Bundesfinanzen – Gesamthaushalt (Open Government Data)",
                  "sourceUrl": "https://opendata.swiss/de/dataset/bundesfinanzen-gesamthaushalt"
                }
              },
              {
                "name": "VERARBEITENDES GEWERBE/HERSTELLUNG VON WAREN",
                "value": 3637.0,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "HANDEL; INSTANDHALTUNG UND REPARATUR VON KRAFTFAHRZEUGEN",
                "value": 2794.9,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "ERBRINGUNG VON FINANZ- UND VERSICHERUNGSDIENSTLEISTUNGEN",
                "value": 1613.5,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "ERBRINGUNG VON FREIBERUFLICHEN, WISSENSCHAFTLICHEN UND TECHNISCHEN DIENSTLEISTUNGEN",
                "value": 1422.8,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "GESUNDHEITS- UND SOZIALWESEN",
                "value": 1391.0,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "GRUNDSTÜCKS- UND WOHNUNGSWESEN",
                "value": 1359.4,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "INFORMATION UND KOMMUNIKATION",
                "value": 899.6,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "BAUGEWERBE/BAU",
                "value": 854.4,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "ERZIEHUNG UND UNTERRICHT",
                "value": 791.1,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "VERKEHR UND LAGEREI",
                "value": 684.2,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "ERBRINGUNG VON SONSTIGEN WIRTSCHAFTLICHEN DIENSTLEISTUNGEN",
                "value": 663.7,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "GASTGEWERBE UND BEHERBERGUNG",
                "value": 340.7,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "ENERGIEVERSORGUNG",
                "value": 311.7,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "SONSTIGE DIENSTLEISTUNGEN",
                "value": 239.6,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "KUNST, UNTERHALTUNG UND ERHOLUNG",
                "value": 170.5,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "LANDWIRTSCHAFT, FORSTWIRTSCHAFT UND FISCHEREI",
                "value": 112.3,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              },
              {
                "name": "Übrige Branchen",
                "value": 79.1,
                "origin": {
                  "kind": "estimate",
                  "dataYear": 2024,
                  "source": "BFS, VGR-Produktionskonto nach Branchen (aggregiert nach Abschnitten), Datenjahr 2024",
                  "sourceUrl": "https://dam-api.bfs.admin.ch/hub/api/dam/assets/36813485/master"
                }
              }
            ]
          },
          {
            "name": "Mehrwertsteuer",
            "value": 27618.1,
            "children": [
              {
                "name": "HANDEL; INSTANDHALTUNG UND REPARATUR VON MOTORFAHRZEUGE",
                "value": 5560.0,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "ERBRINGUNG VON FREIBERUFLICHEN, WISSENSCHAFTLICHEN UND TECHNISCHEN DIENSTLEISTUNGEN",
                "value": 3806.2,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "BAUGEWERBE/BAU",
                "value": 3367.8,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "INFORMATION UND KOMMUNIKATION",
                "value": 2884.1,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "VERARBEITENDES GEWERBE/HERSTELLUNG VON WAREN",
                "value": 2765.2,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "ERBRINGUNG VON SONSTIGEN WIRTSCHAFTLICHEN DIENSTLEISTUNGEN",
                "value": 2016.4,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "ERBRINGUNG VON FINANZ- UND VERSICHERUNGSDIENSTLEISTUNGEN",
                "value": 1400.5,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "ENERGIEVERSORGUNG",
                "value": 1275.8,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "VERKEHR UND LAGEREI",
                "value": 1136.1,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "GASTGEWERBE/BEHERBERGUNG UND GASTRONOMIE",
                "value": 1087.0,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "GRUNDSTÜCKS- UND WOHNUNGSWESEN",
                "value": 749.2,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "ERBRINGUNG VON SONSTIGEN DIENSTLEISTUNGEN",
                "value": 402.5,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "WASSERVERSORGUNG; ABWASSER- UND ABFALLENTSORGUNG UND BESEITIGUNG VON UMWELTVERSCHMUTZUNGEN",
                "value": 289.4,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "KUNST, UNTERHALTUNG UND ERHOLUNG",
                "value": 284.4,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "GESUNDHEITS- UND SOZIALWESEN",
                "value": 224.8,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "Übrige Branchen",
                "value": 132.4,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "ERZIEHUNG UND UNTERRICHT",
                "value": 124.6,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              },
              {
                "name": "LAND- UND FORSTWIRTSCHAFT, FISCHEREI",
                "value": 111.8,
                "origin": {
                  "kind": "official",
                  "dataYear": 2024,
                  "source": "ESTV, Die Mehrwertsteuer in der Schweiz 2024 (MWST-Statistik), Blatt «T 4.1»",
                  "sourceUrl": "https://www.estv.admin.ch/dam/de/sd-web/z1pTXbIZmJ11/statistik-mwst-2024-de.xlsx"
                }
              }
            ]
          },
          {
            "name": "Übrige Verbrauchssteuern",
            "value": 8002.7
          },
          {
            "name": "Verrechnungssteuer",
            "value": 6128.1
          },
          {
            "name": "Verkehrsabgaben",
            "value": 2612.8
          },
          {
            "name": "Stempelabgaben",
            "value": 2568.0
          },
          {
            "name": "Lenkungsabgaben",
            "value": 1472.9
          },
          {
            "name": "Zölle",
            "value": 778.4
          },
          {
            "name": "Spielbankenabgabe",
            "value": 351.7
          },
          {
            "name": "Übrige Fiskaleinnahmen",
            "value": 68.6
          }
        ]
      },
      {
        "name": "Regalien und Konzessionen",
        "value": 1512.8,
        "children": [
          {
            "name": "Gewinnausschüttung SNB",
            "value": 1000.0
          },
          {
            "name": "Übrige Erträge aus Regalien und Konzessionen",
            "value": 346.6
          },
          {
            "name": "Konzessionsabgaben (inkl. Anteil am RG der EAV bis 2024)",
            "value": 166.2
          }
        ]
      },
      {
        "name": "Entgelte",
        "value": 1239.9,
        "children": [
          {
            "name": "Übrige Entgelte",
            "value": 548.1
          },
          {
            "name": "Gebühren",
            "value": 346.2
          },
          {
            "name": "Wehrpflichtersatzabgabe",
            "value": 155.6
          },
          {
            "name": "Verkäufe",
            "value": 117.3
          },
          {
            "name": "Entgelte für Benutzungen und Dienstleistungen",
            "value": 72.6
          }
        ]
      },
      {
        "name": "Verschiedene Einnahmen",
        "value": 1077.7,
        "children": [
          {
            "name": "Übrige verschiedene Einnahmen",
            "value": 593.1
          },
          {
            "name": "Liegenschafteneinnahmen",
            "value": 319.3
          },
          {
            "name": "Einnahmen aus Drittmitteln und Kofinanzierungen",
            "value": 165.3
          }
        ]
      },
      {
        "name": "Dividendeneinnahmen",
        "value": 683.3
      },
      {
        "name": "Kantonsbeiträge",
        "value": 640.9
      },
      {
        "name": "Finanzeinnahmen",
        "value": 621.3,
        "children": [
          {
            "name": "Zinseinnahmen",
            "value": 468.8
          },
          {
            "name": "Kursgewinne",
            "value": 134.2
          },
          {
            "name": "Verschiedene Finanzeinnahmen",
            "value": 18.3
          }
        ]
      },
      {
        "name": "Veräusserung von Verwaltungsvermögen",
        "value": 196.3
      },
      {
        "name": "Rückzahlung Darlehen",
        "value": 129.9
      },
      {
        "name": "Rückzahlung eigener Investitionsbeiträge",
        "value": 22.8
      }
    ]
  },
  "expenses": {
    "name": "Ausgaben",
    "total": 87569.9,
    "children": [
      {
        "name": "Soziale Wohlfahrt",
        "value": 30033.7,
        "children": [
          {
            "name": "Altersversicherung",
            "value": 16019.6
          },
          {
            "name": "Invalidenversicherung",
            "value": 4270.7
          },
          {
            "name": "Migration",
            "value": 3655.1
          },
          {
            "name": "Krankenversicherung",
            "value": 3613.7
          },
          {
            "name": "Ergänzungsleistungen",
            "value": 2146.2
          },
          {
            "name": "Militärversicherung",
            "value": 169.0
          },
          {
            "name": "Familienpolitik, Gleichstellung",
            "value": 83.3
          },
          {
            "name": "Arbeitslosenversicherung / Arbeitsvermittlung",
            "value": 40.5
          },
          {
            "name": "Sozialer Wohnungsbau / Wohnbauförderung",
            "value": 35.6
          }
        ]
      },
      {
        "name": "Finanzen und Steuern",
        "value": 14167.7,
        "children": [
          {
            "name": "Anteile an Bundeseinnahmen",
            "value": 9088.3
          },
          {
            "name": "Finanzausgleich",
            "value": 4190.6
          },
          {
            "name": "Geldbeschaffung, Vermögens- und Schuldenverwaltung",
            "value": 888.8
          }
        ]
      },
      {
        "name": "Verkehr",
        "value": 11675.9,
        "children": [
          {
            "name": "Schienenverkehr und öffentlicher Verkehr",
            "value": 8047.3
          },
          {
            "name": "Strassenverkehr",
            "value": 3447.8
          },
          {
            "name": "Luftfahrt",
            "value": 180.7
          }
        ]
      },
      {
        "name": "Bildung und Forschung",
        "value": 8867.8,
        "children": [
          {
            "name": "Grundlagenforschung",
            "value": 3446.5
          },
          {
            "name": "Hochschulen",
            "value": 2340.1
          },
          {
            "name": "Angewandte Forschung",
            "value": 2049.6
          },
          {
            "name": "Berufsbildung",
            "value": 976.7
          },
          {
            "name": "Übriges Bildungswesen",
            "value": 54.9
          }
        ]
      },
      {
        "name": "Sicherheit",
        "value": 7184.1,
        "children": [
          {
            "name": "Militärische Landesverteidigung",
            "value": 5994.1
          },
          {
            "name": "Polizei, Strafvollzug, Nachrichtendienst",
            "value": 590.2
          },
          {
            "name": "Grenzkontrollen",
            "value": 429.8
          },
          {
            "name": "Bevölkerungsschutz und Zivildienst",
            "value": 170.0
          }
        ]
      },
      {
        "name": "Institutionelle und finanzielle Voraussetzungen",
        "value": 3731.1,
        "children": [
          {
            "name": "Interne Dienstleistungen",
            "value": 1849.7
          },
          {
            "name": "Steuerpolitik",
            "value": 603.7
          },
          {
            "name": "Auswertung und Erhebung von Daten",
            "value": 369.5
          },
          {
            "name": "Unterstützung Legislative und Exekutive",
            "value": 348.6
          },
          {
            "name": "Gerichte und Strafverfolgung",
            "value": 294.2
          },
          {
            "name": "Ressourcen- und Verwaltungssteuerung",
            "value": 145.8
          },
          {
            "name": "Allgemeines Rechtswesen",
            "value": 119.6
          }
        ]
      },
      {
        "name": "Landwirtschaft und Ernährung",
        "value": 3674.2,
        "children": [
          {
            "name": "Landwirtschaft und Ernährung",
            "value": 3674.2
          }
        ]
      },
      {
        "name": "Beziehungen zum Ausland - Internationale Zusammenarbeit",
        "value": 3634.6,
        "children": [
          {
            "name": "Entwicklungshilfe (Süd- und Ostländer)",
            "value": 2810.0
          },
          {
            "name": "Politische Beziehungen",
            "value": 670.7
          },
          {
            "name": "Wirtschaftliche Beziehungen",
            "value": 153.9
          }
        ]
      },
      {
        "name": "Wirtschaft",
        "value": 2131.9,
        "children": [
          {
            "name": "Energie",
            "value": 1906.3
          },
          {
            "name": "Wirtschaftsordnung",
            "value": 143.3
          },
          {
            "name": "Standortförd., Regionalpolitik, wirtsch. Landesversorgung",
            "value": 82.4
          }
        ]
      },
      {
        "name": "Umwelt und Raumordnung",
        "value": 1516.1,
        "children": [
          {
            "name": "Umwelt",
            "value": 963.1
          },
          {
            "name": "Schutz vor Naturgefahren",
            "value": 328.8
          },
          {
            "name": "Naturschutz",
            "value": 206.1
          },
          {
            "name": "Raumordnung",
            "value": 18.1
          }
        ]
      },
      {
        "name": "Kultur und Freizeit",
        "value": 644.5,
        "children": [
          {
            "name": "Sport",
            "value": 274.7
          },
          {
            "name": "Kulturerhaltung",
            "value": 163.6
          },
          {
            "name": "Kulturförderung",
            "value": 143.4
          },
          {
            "name": "Medienpolitik",
            "value": 62.7
          }
        ]
      },
      {
        "name": "Gesundheit",
        "value": 308.2,
        "children": [
          {
            "name": "Gesundheit",
            "value": 308.2
          }
        ]
      }
    ]
  },
  "earmarks": [
    {
      "anchor": "Übrige Verbrauchssteuern",
      "base": "Tabaksteuer",
      "baseValue": 1981.5,
      "amount": 1932.0,
      "binding": "Zweckbindung",
      "rule": "100 % der Tabaksteuer an die AHV/IV",
      "purpose": "AHV/IV",
      "purposeLabel": "AHV/IV (Tabaksteuer)",
      "zielArt": "budget",
      "expenseGroup": "Soziale Wohlfahrt",
      "expenseChild": "Altersversicherung",
      "note": "Die Tabaksteuer ist vollständig der AHV/IV zugewiesen.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "Art. 112 Abs. 5 BV; TabG",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1999/404/de"
    },
    {
      "anchor": "Übrige Verbrauchssteuern",
      "base": "Netzzuschlag",
      "baseValue": 1228.0,
      "amount": 1228.0,
      "binding": "Zweckbindung",
      "rule": "Netzzuschlag vollständig in den Netzzuschlagsfonds",
      "purpose": "Netzzuschlagsfonds",
      "purposeLabel": "Netzzuschlagsfonds (Netzzuschlag)",
      "zielArt": "sonderrechnung",
      "expenseGroup": "Netzzuschlagsfonds",
      "expenseChild": "Netzzuschlagsfonds",
      "note": "Der Netzzuschlag finanziert den Netzzuschlagsfonds für erneuerbare Energien.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "EnG Art. 35, 37",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/2017/762/de"
    },
    {
      "anchor": "Lenkungsabgaben",
      "base": "CO₂-Abgabe",
      "baseValue": 1309.9,
      "amount": 1166.0,
      "binding": "Zweckbindung",
      "rule": "CO₂-Abgabe an Rückverteilung, Gebäudeprogramm und Technologiefonds",
      "purpose": "Klima",
      "purposeLabel": "Rückverteilung, Gebäudeprogramm, Technologiefonds",
      "zielArt": "sonderrechnung",
      "expenseGroup": "Rückverteilung / Gebäudeprogramm",
      "expenseChild": "Rückverteilung / Gebäudeprogramm",
      "note": "Der grösste Teil der CO₂-Abgabe fliesst zurück an Haushalte und Wirtschaft.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "CO₂-Gesetz Art. 33a–36, 37b",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/2012/855/de"
    },
    {
      "anchor": "Mehrwertsteuer",
      "base": "Mehrwertsteuer",
      "baseValue": 27618.1,
      "amount": 1099.0,
      "binding": "Zweckbindung",
      "rule": "5 % des MWST-Satzes an Krankenversicherung und IPV",
      "purpose": "Krankenversicherung / IPV",
      "purposeLabel": "Krankenversicherung / IPV (MWST 5 %)",
      "zielArt": "budget",
      "expenseGroup": "Soziale Wohlfahrt",
      "expenseChild": "Krankenversicherung",
      "note": "Der 5-Prozent-Satz der MWST ist für die Krankenversicherung und die Prämienverbilligung bestimmt.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "Art. 130 Abs. 4 BV",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1999/404/de"
    },
    {
      "anchor": "Verkehrsabgaben",
      "base": "Schwerverkehrsabgabe",
      "baseValue": 1696.0,
      "amount": 774.0,
      "binding": "Zweckbindung",
      "rule": "LSVA-Anteil an den BIF (Schienenverkehr)",
      "purpose": "BIF",
      "purposeLabel": "Bahninfrastruktur (LSVA)",
      "zielArt": "sonderrechnung",
      "expenseGroup": "BIF",
      "expenseChild": "BIF",
      "note": "Der Schienenanteil der LSVA speist den Bahninfrastrukturfonds.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "SVAG Art. 19 Abs. 2",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/2000/552/de"
    },
    {
      "anchor": "Mehrwertsteuer",
      "base": "Mehrwertsteuer",
      "baseValue": 27618.1,
      "amount": 758.0,
      "binding": "Zweckbindung",
      "rule": "0,1 Prozentpunkt der MWST an den BIF",
      "purpose": "BIF",
      "purposeLabel": "Bahninfrastruktur (MWST 0,1 Prozentpunkt)",
      "zielArt": "sonderrechnung",
      "expenseGroup": "BIF",
      "expenseChild": "BIF",
      "note": "Der für den BIF reservierte MWST-Punkt speist die Bahninfrastruktur.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "Art. 130 Abs. 3bis, 87a Abs. 2 BV",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1999/404/de"
    },
    {
      "anchor": "Verkehrsabgaben",
      "base": "Schwerverkehrsabgabe",
      "baseValue": 1696.0,
      "amount": 504.0,
      "binding": "Kantonsanteil",
      "rule": "⅓ der LSVA an die Kantone",
      "purpose": "Kantone",
      "purposeLabel": "Kantonsanteil LSVA",
      "zielArt": "budget",
      "expenseGroup": "Finanzen und Steuern",
      "expenseChild": "Anteile an Bundeseinnahmen",
      "note": "Die Kantone erhalten einen Drittel der LSVA für ihre Strassenaufgaben.",
      "source": "EFV, Staatsrechnung 2025, Band 1B, Finanzbericht",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/XLL9dGXACAmj/SR%20-%20Band%20Ib%20Finanzbericht%20DE.pdf",
      "legal": "SVAG Art. 19 Abs. 1, 3–4",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/2000/552/de"
    },
    {
      "anchor": "Verkehrsabgaben",
      "base": "Automobilsteuer",
      "baseValue": 481.3,
      "amount": 481.0,
      "binding": "Zweckbindung",
      "rule": "Automobilsteuer vollständig in den NAF",
      "purpose": "NAF",
      "purposeLabel": "Nationalstrassen (Automobilsteuer)",
      "zielArt": "sonderrechnung",
      "expenseGroup": "NAF",
      "expenseChild": "NAF",
      "note": "Die Automobilsteuer ist dem Nationalstrassen- und Agglomerationsverkehrsfonds zugewiesen.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "Art. 86 Abs. 2b BV; AStG",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1999/404/de"
    },
    {
      "anchor": "Verkehrsabgaben",
      "base": "Nationalstrassenabgabe",
      "baseValue": 435.5,
      "amount": 402.0,
      "binding": "Zweckbindung",
      "rule": "Nationalstrassenabgabe vollständig in den NAF",
      "purpose": "NAF",
      "purposeLabel": "Nationalstrassen (Nationalstrassenabgabe)",
      "zielArt": "sonderrechnung",
      "expenseGroup": "NAF",
      "expenseChild": "NAF",
      "note": "Die Vignette finanziert Bau und Unterhalt der Nationalstrassen über den NAF.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "Art. 85a, 86 Abs. 2a BV; NSAG",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1999/404/de"
    },
    {
      "anchor": "Direkte Bundessteuer und Ergänzungssteuer",
      "base": "Direkte Bundessteuer natürliche Personen",
      "baseValue": 14737.4,
      "amount": 296.0,
      "binding": "Zweckbindung",
      "rule": "2 % der DBST natürlicher Personen an den BIF",
      "purpose": "BIF",
      "purposeLabel": "Bahninfrastruktur (DBST 2 %)",
      "zielArt": "sonderrechnung",
      "expenseGroup": "BIF",
      "expenseChild": "BIF",
      "note": "Zwei Prozent der direkten Bundessteuer natürlicher Personen sind für den BIF bestimmt.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "Art. 87a Abs. 2c BV; BIFG",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1999/404/de"
    },
    {
      "anchor": "Verkehrsabgaben",
      "base": "Schwerverkehrsabgabe",
      "baseValue": 1696.0,
      "amount": 234.0,
      "binding": "Zweckbindung",
      "rule": "LSVA-Anteil für ungedeckte Kosten des Strassenverkehrs (IPV)",
      "purpose": "Krankenversicherung / IPV",
      "purposeLabel": "Unterdeckung Strassenverkehr (LSVA)",
      "zielArt": "budget",
      "expenseGroup": "Soziale Wohlfahrt",
      "expenseChild": "Krankenversicherung",
      "note": "Der Anteil deckt die ungedeckten Kosten des Strassenverkehrs und stützt die Prämienverbilligung.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "SVAG Art. 19 Abs. 2bis; Art. 130 Abs. 4 BV",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/2000/552/de"
    },
    {
      "anchor": "Übrige Verbrauchssteuern",
      "base": "Spirituosensteuer",
      "baseValue": 258.4,
      "amount": 214.0,
      "binding": "Zweckbindung",
      "rule": "100 % der Spirituosensteuer an die AHV/IV",
      "purpose": "AHV/IV",
      "purposeLabel": "AHV/IV (Spirituosensteuer)",
      "zielArt": "budget",
      "expenseGroup": "Soziale Wohlfahrt",
      "expenseChild": "Altersversicherung",
      "note": "Die Spirituosensteuer ist vollständig der AHV/IV zugewiesen.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "Art. 112 Abs. 5 BV; AlkG",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1999/404/de"
    },
    {
      "anchor": "Lenkungsabgaben",
      "base": "CO₂-Abgabe",
      "baseValue": 1309.9,
      "amount": 120.0,
      "binding": "Zweckbindung",
      "rule": "CO₂-Sanktion für leichte Motorfahrzeuge in den NAF",
      "purpose": "NAF",
      "purposeLabel": "Nationalstrassen (CO₂-Sanktion)",
      "zielArt": "sonderrechnung",
      "expenseGroup": "NAF",
      "expenseChild": "NAF",
      "note": "Für die Sanktion führt die OGD-CSV keine eigene Zeile; Basis ist die CO₂-Einnahme, der Betrag bleibt kuratiert.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "CO₂-Gesetz Art. 37",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/2012/855/de"
    },
    {
      "anchor": "Lenkungsabgaben",
      "base": "Lenkungsabgabe VOC",
      "baseValue": 112.9,
      "amount": 108.0,
      "binding": "Zweckbindung",
      "rule": "VOC-/HEL-Lenkungsabgabe an die Rückverteilung",
      "purpose": "Klima",
      "purposeLabel": "Rückverteilung (Lenkungsabgabe VOC/HEL)",
      "zielArt": "sonderrechnung",
      "expenseGroup": "Rückverteilung",
      "expenseChild": "Rückverteilung",
      "note": "Die Lenkungsabgabe auf VOC und Heizöl wird an die Bevölkerung zurückverteilt.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "USG Art. 35a, 35c",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1999/404/de"
    },
    {
      "anchor": "Mehrwertsteuer",
      "base": "Mehrwertsteuer",
      "baseValue": 27618.1,
      "amount": 4718.0,
      "binding": "Zweckbindung",
      "rule": "1,4 Prozentpunkte der MWST an die AHV",
      "purpose": "AHV",
      "purposeLabel": "AHV (MWST)",
      "zielArt": "budget",
      "expenseGroup": "Soziale Wohlfahrt",
      "expenseChild": "Altersversicherung",
      "note": "1,4 Prozentpunkte der MWST sind für die AHV bestimmt (1,0 seit 2000, 0,4 aus AHV 21).",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "Art. 130 Abs. 3 BV; AHVG Art. 103",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1999/404/de"
    },
    {
      "anchor": "Spielbankenabgabe",
      "base": "Spielbankenabgabe",
      "baseValue": 351.7,
      "amount": 351.7,
      "binding": "Zweckbindung",
      "rule": "100 % der Spielbankenabgabe an die AHV",
      "purpose": "AHV",
      "purposeLabel": "AHV (Spielbankenabgabe)",
      "zielArt": "budget",
      "expenseGroup": "Soziale Wohlfahrt",
      "expenseChild": "Altersversicherung",
      "note": "Die Abgabe geht an den AHV-Ausgleichsfonds; Kantonsanteile der B-Spielbanken laufen ausserhalb dieser Rechnung.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "Art. 106 BV; Art. 119 BGS",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/2018/795/de"
    },
    {
      "anchor": "Verrechnungssteuer",
      "base": "Verrechnungssteuer",
      "baseValue": 6128.1,
      "amount": 597.0,
      "binding": "Kantonsanteil",
      "rule": "10 % des Reinertrags an die Kantone",
      "purpose": "Kantone",
      "purposeLabel": "Kantone (Verrechnungssteuer)",
      "zielArt": "budget",
      "expenseGroup": "Finanzen und Steuern",
      "expenseChild": "Anteile an Bundeseinnahmen",
      "note": "Der Kantonsanteil an der Verrechnungssteuer beträgt 10 %.",
      "source": "EFV, Staatsrechnung 2025, Band 1B, Finanzbericht",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/XLL9dGXACAmj/SR%20-%20Band%20Ib%20Finanzbericht%20DE.pdf",
      "legal": "Art. 2 VStG",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1966/371_385_384/de"
    },
    {
      "anchor": "Direkte Bundessteuer und Ergänzungssteuer",
      "base": "Direkte Bundessteuer und Ergänzungssteuer",
      "baseValue": 32102.9,
      "amount": 6818.0,
      "binding": "Kantonsanteil",
      "rule": "21,2 % des Rohertrags an die Kantone",
      "purpose": "Kantone",
      "purposeLabel": "Kantone (DBST)",
      "zielArt": "budget",
      "expenseGroup": "Finanzen und Steuern",
      "expenseChild": "Anteile an Bundeseinnahmen",
      "note": "Der Kantonsanteil an der direkten Bundessteuer beträgt seit der Steuervorlage 17 (2020) 21,2 %.",
      "source": "EFV, Staatsrechnung 2025, Band 1B, Finanzbericht",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/XLL9dGXACAmj/SR%20-%20Band%20Ib%20Finanzbericht%20DE.pdf",
      "legal": "Art. 196 Abs. 1 DBG; Art. 128 Abs. 4 BV",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1991/1184_1184_1184/de"
    },
    {
      "anchor": "Übrige Verbrauchssteuern",
      "base": "Mineralölsteuer",
      "baseValue": 4433.4,
      "amount": 1264.0,
      "binding": "Zweckbindung",
      "rule": "Strassenanteil der Mineralölsteuer an die Spezialfinanzierung Strassenverkehr",
      "purpose": "Strassen",
      "purposeLabel": "Strassen (SFSV, Mineralölsteuer)",
      "zielArt": "budget",
      "expenseGroup": "Verkehr",
      "expenseChild": "Strassenverkehr",
      "note": "SFSV-Anteil (60 % der Grundsteuer) innerhalb des Gesamthaushalts; der NAF-Zuschlag von 1'672 ist ein separates Sonderrechnungs-Band.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "Art. 86 Abs. 3 BV; MinVG",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1985/834_834_834/de"
    },
    {
      "anchor": "Übrige Verbrauchssteuern",
      "base": "Mineralölsteuer",
      "baseValue": 4433.4,
      "amount": 1672.0,
      "binding": "Zweckbindung",
      "rule": "NAF-Zuschlag der Mineralölsteuer an den Nationalstrassenfonds",
      "purpose": "NAF",
      "purposeLabel": "Nationalstrassen (Mineralölsteuer-Zuschlag)",
      "zielArt": "sonderrechnung",
      "expenseGroup": "NAF",
      "expenseChild": "NAF",
      "note": "100 % des Zuschlags (1'672) an den NAF; die 10-%-Grundsteuer für den NAF ist 2025 null.",
      "source": "EFV, Spezialfinanzierungen 2025 (SPEZ)",
      "sourceUrl": "https://www.efv.admin.ch/dam/de/sd-web/yr-cd3WxLQn1/SPEZ%20F_DE.pdf",
      "legal": "Art. 86 Abs. 3 BV; MinVG",
      "legalUrl": "https://www.fedlex.admin.ch/eli/cc/1985/834_834_834/de"
    }
  ],
  "earmarksTotal": 24736.7,
  "sonderrechnungen": [
    {
      "name": "NAF",
      "note": "Sonderrechnung, nicht im Ausgaben-Total enthalten",
      "total": 2675.0
    },
    {
      "name": "BIF",
      "note": "Sonderrechnung, nicht im Ausgaben-Total enthalten",
      "total": 1828.0
    },
    {
      "name": "Netzzuschlagsfonds",
      "note": "Sonderrechnung, nicht im Ausgaben-Total enthalten",
      "total": 1228.0
    },
    {
      "name": "Rückverteilung / Gebäudeprogramm",
      "note": "Sonderrechnung, nicht im Ausgaben-Total enthalten",
      "total": 1166.0
    },
    {
      "name": "Rückverteilung",
      "note": "Sonderrechnung, nicht im Ausgaben-Total enthalten",
      "total": 108.0
    }
  ],
  "footnotes": [
    {
      "kind": "smallPurposes",
      "title": "Kleine Zweckbindungen unter 100 Mio. CHF",
      "total": 313.0,
      "items": [
        {
          "purpose": "Mineralölsteuer Fluganteil",
          "target": "Luftfahrt-Spezialfinanzierungen",
          "amount": 46.0
        },
        {
          "purpose": "Abwasserabgabe",
          "target": "Gewässerschutz",
          "amount": 66.0
        },
        {
          "purpose": "vorgezogene Entsorgungsgebühren (Batterien/Glas)",
          "target": "Entsorgung",
          "amount": 53.0
        },
        {
          "purpose": "Altlastenabgabe",
          "target": "Altlastensanierung",
          "amount": 50.0
        },
        {
          "purpose": "Wehrpflichtersatz",
          "target": "Kantonsanteil",
          "amount": 31.0
        },
        {
          "purpose": "LSVA",
          "target": "polizeiliche Kontrollen",
          "amount": 28.0
        },
        {
          "purpose": "Alkoholzehntel",
          "target": "Kantone / Suchtprävention",
          "amount": 24.0
        },
        {
          "purpose": "Tabakpräventionsfonds",
          "target": "Tabakprävention",
          "amount": 11.0
        },
        {
          "purpose": "Schlachtabgabe",
          "target": "Viehabsatz",
          "amount": 3.0
        },
        {
          "purpose": "Konzessionsabgabe",
          "target": "Medienforschung",
          "amount": 1.0
        }
      ]
    },
    {
      "kind": "offBudget",
      "title": "Serafe (Radio- und Fernsehabgabe)",
      "amount": 1467.0,
      "note": "Zweckgebunden, aber über Bilanzkonten ausserhalb der Erfolgsrechnung verbucht: nicht Teil der Einnahmen und kein Band."
    },
    {
      "kind": "openness",
      "title": "MWST-Zweckbindungen",
      "controlTotal": 6625.0,
      "components": 6575.0,
      "open": 50.0,
      "note": "EFV-Kontrolltotal 6'625 vs. Komponenten 4'718 + 1'099 + 758 = 6'575; 50 Mio. (0,8 %) bleiben offen ausgewiesen, nicht weggebucht."
    },
    {
      "kind": "zeroPaid",
      "title": "Mineralölsteuer-Grundsteuer für den NAF",
      "amount": 0.0,
      "note": "Die 10 % der Grundsteuer waren 2024–2028 rechtlich vorgesehen, sind aber null — aktuell nicht in den NAF eingelegt."
    },
    {
      "kind": "subsidiesSmall",
      "title": "Subventionen unter 100 Mio. CHF",
      "total": 399.8,
      "items": [
        {
          "expenseGroup": "Landwirtschaft und Ernährung",
          "expenseChild": "Landwirtschaft und Ernährung",
          "amount": 87.0,
          "note": "Beiträge an Strukturverbesserungen privater Landwirtschaftsbetriebe.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Landwirtschaft und Ernährung",
          "expenseChild": "Landwirtschaft und Ernährung",
          "amount": 71.7,
          "note": "Beihilfen an den privaten Pflanzenbau.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Landwirtschaft und Ernährung",
          "expenseChild": "Landwirtschaft und Ernährung",
          "amount": 67.9,
          "note": "Förderung von Qualität und Absatz landwirtschaftlicher Produkte privater Anbieter.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Landwirtschaft und Ernährung",
          "expenseChild": "Landwirtschaft und Ernährung",
          "amount": 44.6,
          "note": "Beiträge an private Pflanzen- und Tierzuchtorganisationen.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Landwirtschaft und Ernährung",
          "expenseChild": "Landwirtschaft und Ernährung",
          "amount": 15.7,
          "note": "Getreidezulage an private Verarbeiter.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Landwirtschaft und Ernährung",
          "expenseChild": "Landwirtschaft und Ernährung",
          "amount": 2.6,
          "note": "Beihilfen an die private Viehwirtschaft.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Landwirtschaft und Ernährung",
          "expenseChild": "Landwirtschaft und Ernährung",
          "amount": 2.0,
          "note": "Prämienverbilligung für Ernteversicherungen privater Betriebe.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Wirtschaft",
          "expenseChild": "Energie",
          "amount": 21.9,
          "note": "Förderprogramme von EnergieSchweiz für private Akteure.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 31.2,
          "note": "Filmförderung an private Produktions- und Verleihfirmen.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 11.7,
          "note": "Beiträge an private Kulturorganisationen für Verständigung und Austausch.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 10.6,
          "note": "Förderung der Filmkultur bei privaten Veranstaltern.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 7.5,
          "note": "Förderung der musikalischen Bildung privater Anbieter.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 5.2,
          "note": "Förderung von Kultur und Sprache in Graubünden durch private Träger.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 4.5,
          "note": "Leseförderung bei privaten Organisationen.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 3.5,
          "note": "Beiträge an private kulturelle Organisationen.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 3.0,
          "note": "Preise, Auszeichnungen und Ankäufe bei privaten Kulturschaffenden.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 2.4,
          "note": "Förderung von Kultur und Sprache im Tessin durch private Träger.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 1.9,
          "note": "Literaturförderung privater Autorinnen und Autoren.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 1.8,
          "note": "Förderung der kulturellen Teilhabe bei privaten Organisationen.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 1.4,
          "note": "Beiträge an private Organisationen der Jenischen, Sinti und nomadischen Lebensweise.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 1.0,
          "note": "Beiträge an die Ausbildung privater Programmschaffender.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        },
        {
          "expenseGroup": "Kultur und Freizeit",
          "expenseChild": "Kulturförderung",
          "amount": 0.7,
          "note": "Beiträge an private Kulturveranstaltungen und -projekte.",
          "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
          "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/"
        }
      ]
    }
  ],
  "subsidies": [
    {
      "expenseGroup": "Landwirtschaft und Ernährung",
      "expenseChild": "Landwirtschaft und Ernährung",
      "amount": 2810.4,
      "note": "Direktzahlungen an private Landwirtschaftsbetriebe.",
      "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
      "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/",
      "positionValue": 3674.2
    },
    {
      "expenseGroup": "Landwirtschaft und Ernährung",
      "expenseChild": "Landwirtschaft und Ernährung",
      "amount": 382.9,
      "note": "Zulagen an private Milchverarbeiter.",
      "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
      "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/",
      "positionValue": 3674.2
    },
    {
      "expenseGroup": "Wirtschaft",
      "expenseChild": "Energie",
      "amount": 239.4,
      "note": "Gebäudeprogramm: Förderung von Gebäudesanierungen und erneuerbaren Energien bei privaten Eigentümern und Unternehmen.",
      "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
      "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/",
      "positionValue": 1906.3
    },
    {
      "expenseGroup": "Wirtschaft",
      "expenseChild": "Energie",
      "amount": 144.1,
      "note": "Impulsprogramm für Heizungsersatz und Energieeffizienz bei privaten Gebäudeeigentümern.",
      "source": "EFV, Datenbank der Bundessubventionen (Staatsrechnung 2025)",
      "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/subventionen/",
      "positionValue": 1906.3
    }
  ],
  "subsidiesTotal": 3976.6,
  "state": {
    "year": 2024,
    "source": "EFV, Finanzstatistik 2024 (FS-Modell)",
    "sourceUrl": "https://www.data.finance.admin.ch/superset/dashboard/finanzstatistik_national/",
    "totals": {
      "income": 266196.6,
      "expenses": 262942.8
    },
    "levels": [
      {
        "id": "bund",
        "name": "Bund",
        "income": 86545.1,
        "expenses": 86385.4
      },
      {
        "id": "ktn",
        "name": "Kantone",
        "income": 109186.5,
        "expenses": 109595.2
      },
      {
        "id": "gdn",
        "name": "Gemeinden",
        "income": 59104.0,
        "expenses": 60855.6
      },
      {
        "id": "sv",
        "name": "Sozialversicherungen",
        "income": 77471.7,
        "expenses": 72217.5
      }
    ],
    "income": {
      "bund": {
        "Steuern und Beiträge": 80343.9,
        "Regalien, Gebühren und Entgelte": 2785.8,
        "Transfers von Privaten und Ausland": 260.9,
        "Übrige und Finanzeinnahmen": 2507.7
      },
      "ktn": {
        "Steuern und Beiträge": 56852.4,
        "Regalien, Gebühren und Entgelte": 9623.8,
        "Transfers von Privaten und Ausland": 548.7,
        "Übrige und Finanzeinnahmen": 4560.1
      },
      "gdn": {
        "Steuern und Beiträge": 36120.0,
        "Regalien, Gebühren und Entgelte": 10018.1,
        "Transfers von Privaten und Ausland": 1013.5,
        "Übrige und Finanzeinnahmen": 4169.5
      },
      "sv": {
        "Steuern und Beiträge": 55394.0,
        "Regalien, Gebühren und Entgelte": 985.7,
        "Transfers von Privaten und Ausland": 2.0,
        "Übrige und Finanzeinnahmen": 1010.5
      }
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
        "Finanzen und Steuern": 2488.7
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
        "Finanzen und Steuern": 1778.4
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
        "Finanzen und Steuern": 1503.6
      },
      "sv": {
        "Soziale Sicherheit": 71503.3,
        "Finanzen und Steuern": 235.4
      }
    },
    "transfers": [
      {
        "source": "bund",
        "target": "ktn",
        "value": 27873.6
      },
      {
        "source": "bund",
        "target": "gdn",
        "value": 0.1
      },
      {
        "source": "bund",
        "target": "sv",
        "value": 19833.2
      },
      {
        "source": "gdn",
        "target": "ktn",
        "value": 866.1
      },
      {
        "source": "sv",
        "target": "ktn",
        "value": 232.4
      }
    ]
  }
};
