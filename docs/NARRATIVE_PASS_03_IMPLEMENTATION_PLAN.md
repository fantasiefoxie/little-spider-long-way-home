# Narrative Pass 03 — Implementation Plan (as executed)

Findings classified from the Phase 0–5 audits (`NARRATIVE_PASS_03_BASELINE_AUDIT.md`
and companions). Each batch: scope, files, acceptance, tests.

## P0 — Critical (2 items)

| # | Finding | Fix | Files | Acceptance |
|---|---|---|---|---|
| P0-1 | Stage-35 bramble placed on goal platform → spawn guard silently suppresses it forever | Move placement to platform 2 | `StoryData.PLACEMENTS` | Live: bramble present on 35; unit scan: enemy placements >3u from start/goal |
| P0-2 | Six written-but-unread story flags (dead state) | Wire consumers or remove dead write (`mossStreamlands` effect removed; others consumed by memories/dialogue variants/finale lines) | `StoryData`, `NarrativeDirector`, `Game` (finale lines) | Integrity suite: written ⊆ read, zero dead |

## P1 — High (3 items)

| # | Finding | Fix | Files | Acceptance |
|---|---|---|---|---|
| P1-1 | Region finales 30/40 beat-less; Vesper absent 46→74 | Data-only cameos: Moss @30, Moss @40 (friend variant by flag), Vesper watch @89 + 3 short dialogue trees | `StoryData` | Placements spawn live; trees resolve in integrity suite |
| P1-2 | `mossMapStarted` written but ignored; offer could be missed forever | Signpost variant: Moss at 17 re-offers if not started — quest acceptance now has a reachable path from any state | `NarrativeDirector` variant | Variant-selection unit coverage (director interact paths) |
| P1-3 | Luma guide hint flag dead; stage-85 cameo always same tree | Cameo variant: guide-hint tree when lights outstanding | `NarrativeDirector` | Variant unit coverage |

## P2 — Medium (2 items)

| # | Finding | Fix |
|---|---|---|
| P2-1 | Opening beat had no Memories anchor | `the_storm` memory entry (flag `chapter1_seen`) |
| P2-2 | Vesper cameo beside goal could be pre-empted by finale trigger | Widened cameo offset (3.2, 3.2, −2.2) + goal-trigger guard while return dialogue pending |

## P3 — Polish

- Finale Vesper line now four-way variant (route complete / shown intent /
  confronted / default) so her arc is audible in the ending even when the
  optional quest was skipped.
- Sign repetition across flowers: documented, intentionally unchanged.

## Explicitly not doing (per rules)

- No new characters, quests, enemy types, or dialogue system changes.
- No flag renames or save migrations (all changes additive/back-compatible).
- No weakening of NP01.1/NP02 tests; suite grew 56 → 64.

## Verification gates per batch

Unit/integrity tests → build → live browser beat checks (install the
stage, trigger the beat, sample state/flags) → verifier round (PASS).
