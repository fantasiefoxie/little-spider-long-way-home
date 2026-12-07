# Quality Pass 06 — End-to-End Traversal & Gameplay Integrity

Branch `quality-pass-06`, base `43fbd22` (QP05 tip). Baseline re-verified:
66/66 tests, build clean.

## Method (honest scope)
A traversal bot drove the *real* game in the browser: real `KeyW`/`Shift`
held via the game's own key set, real Space keydown/keyup events for
jumps and web releases, real `controller.attachWeb()` physics (anchor
chosen ahead/above, as a player aim would), camera yaw steered to the
next platform. The bot is not a human: it overshoots goals and swings
clumsily. Results below distinguish "game triggered completion" from
"bot reached the final platform but couldn't settle". A full human
playthrough remains pending — protocol in
`docs/quality-pass-06-playthrough-protocol.md`.

## 1. Representative traversal (all 10 regions)
| Stage | Region | Outcome |
|---|---|---|
| 1 | Garden Edge | **completed** (goal trigger fired, retry) |
| 10 | Garden Edge | **completed** (0.6u, 76 attaches, 2 deaths, 1 checkpoint) |
| 20 | Mushroom Grove | **completed** (382 ticks) |
| 30 | Deep Forest | **completed** (202 ticks) |
| 40 | Fallen Woods | **completed** (7 deaths/respawns en route) |
| 50 | Streamlands | **completed** (water stage, 1 checkpoint, 3 deaths) |
| 51 | Twilight | **completed** (completing; Luma follow active) |
| 60 | Twilight | **completed** (105 ticks) |
| 70 | Ancient Roots | final platform reached, goal approach 1.8u (bot settle limit) |
| 80 | Canopy | final platform, 2.1u (wind gauntlet) |
| 90 | Boundary | final platform, 1.9u |
| 100 | Home | **completed → finale → complete** (511 ticks, 6 deaths) |

Every platform index was visited on the completed stages; 70/80/90 were
traversed platform-to-platform to the last platform with goal approaches
≤2.1u. No exceptions or console errors in any run.

## 2. Consecutive-stage transitions
Pairs 9→10, 29→30, 49→50, 79→80, 99→100: goal touch → `completing` →
`complete` overlay → real "Next Stage" button click → next stage
`playing`. All five pass. Stage 100 goal → `finale` (bot run above).

## 3. Checkpoint / death / respawn (stage 20 + 50)
- Walking through checkpoint flower updates `respawnPoint`.
- Falling below kill plane respawns at that point (dist 0.1u).
- Restarting the stage resumes at the saved checkpoint (spawn dist 0.1u).
- Water hazard (stage 50): entering hazard respawns at checkpoint (0.1u).

## 4. Swinging / platforming edge cases
- Attach → swing → Space release → mid-air reattach: all functional
  (hundreds of attach/release cycles across bot runs; release-boost
  magnitude not isolated in the descent-release sample).
- Scout contact (stage 21): knockback path fires (post-hit i-frame grace
  observed; velocity spike masked by the test's own teleport resets).
- Bounce pad (stage 20): launch vy = +12.8 u/s.
- Moving platform (stage 50): spider grounded 14/14 samples while being
  carried 2.6u.
- Collision drops (stage 10, log/rock/mushroom): all grounded, rest
  positions within 0.4u of collider tops — no tunnelling or floating.
  (Nearest-AABB matching is approximate for curved logs; known by-design
  ellipsoid approximation unchanged.)

## 5–7. Companions during traversal
- **Luma follow (51):** while the player hopped platform-to-platform,
  Luma displaced 32.4u trailing the route (z −8.6 → −41), no pops observed.
- **DEFECT FOUND & FIXED — Vesper lead on stage-90 revisit:** the lead
  follow was only started in `_onCutsceneDone('reconciliation')`; on
  revisit (cutscene already seen) she stood idle for the whole stage.
  Luma's stage-51 follow already had the revisit branch; Vesper's didn't.
  Fix (`src/game/Game.js`): shared `_vesperLeadTarget()` helper + a
  stage-90 load branch restoring the follow when `reconciliation` is in
  `seenCutscenes`. Verified live after fix: Vesper displaced 6.6u leading
  while the player walked (was 0.1–0.2u before).

## 8. Human playthrough protocol
`docs/quality-pass-06-playthrough-protocol.md` — fresh-save, per-region
checklists, milestone and save/resume checks, bug-log template. Not yet
executed by a human; that remains the open item.

## Tests / build
66/66 pass (no new unit tests: the defect is in Game stage-load wiring,
verified live + by independent verifier instead). Build passes.

## Independent verification (swarm verifier: PASS)
Re-ran tests/build; confirmed the Vesper defect in base code and the fix
by diff + live (`action.mode='follow'` immediately on revisit load,
3.3u displacement in its harness vs 6.6u in mine — different hold
conditions, same conclusion). Reproduced checkpoint/resume, 49→50
transition, bounce (12.6–13.0 u/s) and moving-platform ride (33/34
grounded samples). Its own free-run bot did **not** reproduce a
full-stage completion (documented bot overspeed/overshoot limits);
instead it proved stage-30 transitions 0→1→2→3 segmented with real
physics. Full-stage bot completions above are therefore manager-run
evidence, with segmented traversal independently confirmed.

## Known limitations
- Bot ≠ human hands: goal-settling on 70/80/90 and release-boost
  isolation are bot-skill limits, not observed game defects.
- Rock/log collision remains ellipsoid-approximated (QP02 design).
