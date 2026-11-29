# ADR-0003: Veröffentlichung über einen GitHub-Actions-Workflow mit CI-Datenpforte statt gh-pages-Zweig

**Status:** Accepted
**Date:** 2026-11-29
**Requirements:** FR-014, C-001, C-006

## Context

FR-014 verlangt Veröffentlichung nach jedem Merge auf main ohne manuellen Schritt. C-001
fixiert eine rein statische Seite, C-006 GitHub Pages des Repos (zum Launch public).
Pushes auf das Repo sind für die Agenten der Flotte gesperrt — der Deploy muss daher durch
jeden Push auf main ausgelöst werden, nicht durch einen lokalen Veröffentlichungsbefehl.
Zusätzlich soll FR-011 (Summenprüfung) im Veröffentlichungspfad liegen, damit beschädigte
Daten nie live gehen.

## Decision

Ein Workflow (`.github/workflows/pages.yml`, Trigger `on: push` auf `main` plus
`workflow_dispatch`) baut die Seite und veröffentlicht sie: Checkout → Python (stdlib) →
`scripts/build_data.py` (Abbruch bei FR-011-Verletzung blockiert den Deploy) →
`upload-pages-artifact` → `actions/deploy-pages`; Pages-Quelle im Repo auf
«GitHub Actions» gestellt. Deploy aus dem CI-Neubau — CSV und kuratierte Regeln sind die
Quelle der Wahrheit; die committete `data/budget.js` dient nur der lokalen Entwicklung.
Einmaliger, menschlicher Launch-Schritt: Repository public stellen und die Pages-Quelle
setzen (Checkliste im README).

## Consequences

- Einfacher: kein manueller Auslieferungsschritt, kein Artefakt-Zweig; die Datenpforte
  läuft bei jedem Merge; Auslösung unabhängig davon, wer pusht.
- Schwerer: der Workflow hält Pages-Schreibrechte (üblich, eng gefasst); die Ersteinrichtung
  braucht den einmaligen UI-Schritt; jeder Dokumenten-Push auf main löst einen Deploy aus
  (unproblematisch — die Seite ändert sich nur mit Daten/JS).
- **Alternatives considered:** gh-pages-Zweig per Workflow befüllen (Zweig-Rauschen,
  Deploy-Artefakte im Repo, gleiche Auslösung, kein Mehrwert); direktes Deployen des
  Commits ohne CI-Neubau (verliert die FR-011-Pforte im Veröffentlichungspfad und erkennt
  Drift der committeten Datendatei nicht).
