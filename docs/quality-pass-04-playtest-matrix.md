# Quality Pass 04 — Playtest Matrix

Live browser runs (in-app Chromium via the browser harness, dev server :5173)
plus the deterministic validator in `tests/game.test.js`. Base: `29273dd`
(QP03) → branch `quality-pass-04`.

## Region coverage (live: spawn grounded + jump + web attach)

| Region | First | Last | Result |
|---|---|---|---|
| 1 Garden Edge | 1 ✓ | 10 ✓ (showcase branch) | grounded, jump, attach |
| 2 Mushroom Grove | 11 ✓ | 20 ✓ (showcase gauntlet) | grounded, jump, attach |
| 3 Deep Forest | 21 ✓ | 30 ✓ (showcase vertical) | grounded, jump, attach |
| 4 Fallen Woods | 31 ✓ (thorns rep) | 40 ✓ (showcase branch) | grounded, jump, attach |
| 5 Streamlands | 41 ✓ (water rep) | 50 ✓ (showcase gauntlet) | grounded, jump, attach |
| 6 Twilight Forest | 51 ✓ | 60 ✓ (showcase branch) | grounded, jump, attach |
| 7 Ancient Forest | 61 ✓ | 70 ✓ (showcase vertical) | grounded, jump, attach |
| 8 Wild Canopy | 71 ✓ | 80 ✓ (showcase gauntlet) | grounded, jump, attach |
| 9 Forest Boundary | 81 ✓ | 90 ✓ (showcase branch) | grounded, jump, attach |
| 10 The Way Home | 91 ✓ | 100 ✓ (+ finale) | grounded, jump, attach |

## Pattern / feature coverage (live)

| Feature | Stage(s) | Check |
|---|---|---|
| arc | 16 | spawn/jump/attach ✓ |
| vertical | 18 | spawn/jump/attach ✓ |
| branch | 10 | spawn/jump/attach ✓ |
| gauntlet | 20 | spawn/jump/attach ✓ |
| moving platform | 38 | ride: spider x-range tracks platform (0.91u), grounded throughout ✓ (QP03) + sync diff 0.000 (QP04) |
| bounce pads | 11 | pad seating gap scan all stages (see below) |
| water hazards | 41, 50 | spawn/jump/attach ✓; swept catch at −20 m/s (QP03) |
| thorn hazards | 31 | spawn/jump/attach ✓ |
| multiple checkpoints | 52 | spawn/jump/attach ✓; checkpoint respawn probed on 75/100 |
| finale | 100 | finale state → walk to rest → wave → skip → complete ✓ |

## Full-journey flows (live)

| Flow | Result |
|---|---|
| Fresh launch → title → Play | ✓ (corrupt-save boot also ✓) |
| Onboarding sequence (fresh save) | move → aim (post-jump) → swing → queued release flush ✓ |
| Checkpoint activation → death → respawn | ✓ (QP03 + QP04 resume) |
| Refresh mid-stage after checkpoint | respawns at checkpoint (75: saved cp0, spawn at cp pos after reload) ✓ |
| Collectible pickup + persistence | ✓ (dew counts persist; QP03) |
| Stage completion → Next Stage button | ✓ playing stage 2 |
| Pause (Esc / P / window blur) → resume | ✓ all three triggers |
| Pointer-lock loss → pause overlay | ✓ (QP01–03; blur added QP04) |
| Wheel routing (zoom vs reel) | ✓ single listener (QP03 verifier) |
| WebGL context loss → message → restore → reload | ✓ overlay shown, game back after restore |
| Blocked localStorage during completion | no throw; in-memory completion recorded ✓ |
| Stage 100 homecoming + skip | ✓ |

## Deterministic validator (all 100 stages, in the test suite)

- **Traversal**: every main-chain transition is jumpable (ballistic model:
  run 9 u/s, jump 10.8, g 24) or swingable (usable anchor: above both
  tops +2.5, ≤30u from takeoff edge, ≤32u from landing edge). **0 unreachable.**
- **Checkpoint spacing**: ≤7 platforms between respawns on every stage.
- **Support**: shape-aware surface exists under start and goal; checkpoints
  inside main-platform footprints; hazards never on start/goal platforms.
- **Bounce pads**: after `adjustBouncePadHeights`, every pad seats within
  [−0.25, +0.15] of its true surface (12 sunk pads on logs found & fixed).
- **Patterns/moving**: chain 52 / arc 17 / vertical 17 / branch 10 /
  gauntlet 4 (showcase-forced stages included in counts per QP03);
  moving ≤1 per stage, plank/log only, mid-chain, ≥3.5u from pads.

## Failure cases found during QP04 (all fixed & retested)

1. Rotated-ellipsoid AABB used unrotated radii → broadphase could miss
   long-axis extremities. Fixed with yaw extents; closest-point resolution
   upgraded (radial-map approximation was wrong by ~1.5u at extremities).
2. 12 bounce pads sunk 0.6–0.9u into logs (box-top placement vs cylinder
   surface). Fixed via `adjustBouncePadHeights` at the data→world boundary.
3. (QP03 carry-overs re-verified fixed in QP04: spawn camera inside canopy
   blob → occluder volume push-out; gaze self-subtraction; hint queue.)

## Not live-verified (honest gaps)

- The remaining ~76 stages were not hand-played start-to-finish live; they
  are covered by the deterministic validator (geometry/movement model) plus
  spawn/jump/attach live checks on the 24-stage matrix above. A full
  100-stage manual playthrough remains a human QA task.
- Mid-stage interiors of showcase stages were verified by validator +
  spawn-state checks, not by full traversal swings (except gauntlet entry
  attach on 20/50/80/90 via matrix runs).
- Real-hardware GPU frame times: all measurements here are software-GL
  (in-app/headless Chromium); see report §Performance.
