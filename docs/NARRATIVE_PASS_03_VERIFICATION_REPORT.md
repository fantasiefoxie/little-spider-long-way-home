# Narrative Pass 03 — Verification Report

Branch `narrative-pass-03`, base `630aec7` (NP02.1 tip).

## Automated verification

- `npm test` — **64 passed (64)**. Baseline 60 (NP02.1) + 4 new NP03
  integrity invariants:
  1. Every written story flag is consumed somewhere (no dead flags).
  2. Every dialogue tree is reachable (placements / director variants).
  3. Every memory condition is satisfiable from actual content.
  4. Enemy placements resolve >3u from start/goal platform centres.
- `npm run build` — passes (chunk-size warning only).

Pre-fix audit baseline (recomputed from live data): 24 trees / 75 nodes /
28 terminals at NP02.1; NP03 delta exactly +4 trees (`moss_deep30`,
`moss_fallen40`, `moss_friend40`, `vesper_watch89`), +9 nodes,
+4 terminals, +1 memory (`the_storm`), +3 placement stages (30/40/89).

## Live browser verification (dev server :5173, fresh stages via hooks)

| Check | Result |
|---|---|
| Stage 30 Moss cameo opens (`moss_deep30`) | PASS — "Deep Forest. Scouts above…" |
| Stage 35 bramble present after move to platform 2 | PASS — count = 1 (was silently suppressed on goal platform) |
| Stage 40 Moss friend variant with `mossFriend=true` | PASS — "Still telling people I only came along for the route?…" |
| Stage 89 Vesper watch opens (`vesper_watch89`) | PASS — "You walk my airspace like you built it." |

## Independent verification

Swarm verifier round: **PASS**. Independently re-ran tests (64/64) and
build; recomputed data counts vs `630aec7` (deltas match NP03 additions
exactly); confirmed all six formerly-dead flags have live consumers;
reproduced stage-35 bramble, 30/40/89 beats live; spot-checked protected
systems (terminal nodes, dual scouts 21/75/80, light anchor
collect+restore at 52, silk restore at 92, finale variants, Next Stage
flow, fresh-save locking at 99, corrupt-save boot).

## Full-stage matrix

`NARRATIVE_PASS_03_CONTINUITY_MATRIX.md` covers all 100 stages from live
`StoryData` + `LevelData` (NPCs, Vesper, enemies, quest objectives,
cutscene, checkpoints per stage). Stage-load / transition coverage for
quiet traversal stages rests on the deterministic QP04 validator plus
representative live loads, as in prior passes — not every stage was
hand-played start-to-finish. This limitation is unchanged from NP02.1.

## Console / performance

No new console errors observed in live checks. No per-frame narrative
processing added; all NP03 changes are data tables, variant selection
(on interact), and finale line selection (once per finale). No new
listeners, timers, or allocations in update paths.

## Remaining known limitations (unchanged by design)

- Signs cycle 3 lines per region and can repeat verbatim across a region
  (ambient flavour, documented P2, intentionally unchanged).
- Companion follow/goto remains authored-segment only.
- Rock collision approximates jittered rock meshes with ellipsoids.
