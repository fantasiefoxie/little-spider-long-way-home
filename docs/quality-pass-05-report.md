# Quality Pass 05 — Sign Variety & Full Live Stage-Load Matrix

Branch `quality-pass-05`, base `9c544dc` (NP03 tip). Scope: the two
deferred items from NP03 — sign repetition and stage coverage beyond the
deterministic validator. No gameplay, physics, or save changes.

## Changes

1. **Sign variety (data):** `SIGNS` expanded 3 → 6 unique lines per
   region (30 new environmental lines, existing lines kept, no new canon
   facts). Verbatim repeat within a region now needs 6+ sign reads on the
   same flower instead of 3.
2. **Sign selection fix:** `NarrativeDirector.interact` computed the line
   index as `(used + stageId) % lines.length` — `flowerIndex` was in the
   use-count key but not the index, so different flowers on one stage
   always showed the same line. Index is now
   `(used + stageId + flowerIndex) % lines.length`.

Files: `src/narrative/StoryData.js`, `src/narrative/NarrativeDirector.js`,
`tests/game.test.js` (+2 QP05 tests: ≥6 unique lines/region; different
flowers differ, repeats cycle).

## Live verification (dev server :5173)

- **All 100 stages loaded live** via `startStage(1..100)`: every stage
  reached `playing` state, zero exceptions, zero console errors captured.
  Enemy counts matched authored placements (21/75: 2 scouts; 70: 2;
  80: 3; singles at 18/26/31/35/44/45/55/60/65). NPC counts matched
  placements (11/17/30/35/40/44/45/51/55/60/85/89/95: 1; 65/75: 2; 90/100: 3).
- **Sign cycling live** (stage 5): flowers 0/1/2 showed three distinct
  lines; re-reading flower 0 advanced to the next line.

Honest scope note: stages were *loaded* and actor/quest spawns counted;
they were not each hand-traversed. Traversal reachability continues to
rest on the QP04 deterministic validator (0 unreachable / 798).

## Tests

`npm test` → **66/66 passed** (64 NP03 baseline + 2 QP05). Build passes.

## Known limitations (unchanged)

- Companion follow/goto authored-segment only; rock collision ellipsoid
  approximation; no hand-played full run yet (see NP03 report).
