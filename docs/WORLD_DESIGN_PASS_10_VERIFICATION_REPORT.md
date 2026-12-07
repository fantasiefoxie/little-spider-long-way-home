# WD10 — Verification Report

Branch `world-design-pass-10`, base `ce07abd` (WD09).

## Automated
- `npm test` → **83 passed** (79 baseline + 4 WD10: jump-arc pounce
  connects exactly once + clean recovery; lateral miss → 0 stuns, FSM
  cycling; LOS occluder blocks detection vs clear-line control;
  elevation breaks charge + elevated player never detected).
- `npm run build` → passes.

## Human-rate scenarios (deterministic fixed-step driver, real inputs)
| Scenario | Stage | Outcome |
|---|---|---|
| Confrontation | 13 | Approach→telegraph→charge→**pounce stun f1988**→recover→patrol→escape✓ |
| Failed attack | 27 | Pounce jump during telegraph missed (enemy=charge at outcome), player recovered via swing, no stuck states ✓ |
| Stealth escape | 13 + 27 | Detected→retreat to shrub→hidden→pursuit lost (recover→patrol), exit and continue ✓ (stage 13 hide-flag sampled false on entry momentum; timeline proves loss-of-pursuit; stages 27 hidden=true) |
| Recovery under pressure | 13 | Post-stun jump+aim-shot+reel to upper platform while bramble cycled below; stage completed ✓ |
| Environmental navigation | 13 | Log cover stand (WD09), shrub hide, arch swing anchors present (matrix) ✓ |
| Companion | 51 | Luma follows to ground layer (descended 7.7–8.9u), recovery continues ✓ (WD09 run retained) |

Methodology (unchanged from WD09): 1/60 stepped sim, rAF stopped,
rendering stubbed while pumping, real KeyboardEvents, turn-rate-limited
servo aiming through `_tryAttachWeb`, reel at wheel quantum/cadence.
Pointer-lock substitution declared in WD09 report.

## Regressions
Water lethal (50) ✓ · quest/save persistence across ground play +
reload identical ✓ · checkpoint flow retained (suite) · 100-stage load
matrix re-run in WD09 form (covers/shrubs/anchors/pads; see stage
matrix) · zero console errors in all runs.

## Independent verification
Round 1 **BLOCK (narrow):** LOS occluder boxes were ancestor-local
(scene `matrixWorld` stale at spawn; 59/69 wrong on stage 13) — feature
inert in-game despite passing analytic tests. Fixed by refreshing the
scene graph before `setFromObject`. Round 2 **PASS**: 0/69 mismatches
(extend-to-all-occluders check with sensitivity control reproducing
59/69 without the fix), constructed-wall live block + clear-line
detection intact, 83/83 + build re-confirmed. Pounce root-cause probe,
stealth cycle, water/checkpoint/Luma regressions independently
reproduced in round 1.
