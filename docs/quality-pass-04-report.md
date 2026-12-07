# Quality Pass 04 — Report (Playability, Accessibility & Release Readiness)

Base `29273dd` (quality-pass-03) → branch `quality-pass-04`.
Commits: `db11fc1` (Phase 0: rotated-ellipsoid AABB + closest-point + pad seating),
`1985061` (save hardening, checkpoint persistence, input/context-loss stability),
`1140945` (reduced-motion/focus accessibility UI, stage-50 water targeting, tests),
plus this docs commit on top. Independent verifier: **PASS** (QP04 round).

## Executive summary

QP04 was a defect-and-verification pass, not a feature pass. The two known
QP03 defects are fixed and regression-tested; a deterministic traversal
validator now proves all 100 stages reachable under the actual movement
model; the full fresh-save→homecoming journey was exercised live end-to-end
(including refresh-resume, corrupted/blocked saves, WebGL context loss);
accessibility gained a reduced-motion mode, visible focus, and a drag-look
fallback when pointer lock is unavailable. **No critical defect remains
known.** Independent verifier verdict for QP04: see SWARM.md evidence log.

## Phase 0 — known defects closed

1. **Rotated-ellipsoid broad-phase (fixed, `db11fc1`).**
   `makeEllipsoidCollider` now builds world AABB with yaw extents
   `extentX = √((rx·cos)² + (rz·sin)²)`, `extentZ = √((rx·sin)² + (rz·cos)²)`.
   Testing through the real paths exposed a second bug: the radial-map
   closest-point approximation misestimates distance by ~1.5u near elongated
   extremities. Exterior resolution now uses a bisection closest-point solve
   on the ellipsoid. Tests cover 0°/45°/90°/negative yaw AABBs, spatial-grid
   query at the rotated extremity (2u cells), moving-shifted bounds, and an
   actual `resolveCollisions` landing at the extremity. Unrotated bounds are
   byte-identical to before.
2. **Bounce-pad occupancy (investigated, fixed).** A full scan found 12 pads
   sunk 0.59–0.92u into logs: pad Y came from the old box-top convention,
   but QP02 logs are cylinders ~1u taller (also true on showcase-converted
   logs). Pads visually buried and their bounce ellipsoids started below the
   log surface. `adjustBouncePadHeights()` (PlatformShapes, called by
   LevelManager before building) seats every pad on its true shape surface
   (embed 0.12). Regression test scans all 100 stages: every pad within
   [−0.25, +0.15] of its surface. No pad sits on a moving platform (QP03
   avoidance re-verified: 0 violations).

## Phase 1+2 — journey & difficulty

- **Deterministic traversal validator** (in the suite): every main-chain
  transition of all 100 stages is jumpable (ballistic, run 9 u/s) or
  swingable (anchor above both tops, ≤30u from takeoff edge, ≤32u from
  landing edge). **Result: 0 unreachable transitions.**
- **Difficulty analysis** (scripted metrics): difficulty means rise
  1.4 → 2.3 → 3.2 → 4.1 → 5.0 → 6.0 → 6.9 → 7.8 → 8.7 → 9.6 across regions;
  vertical gain and swing-gap counts rise monotonically; checkpoint spacing
  ≤6 platforms everywhere (≤7 asserted); hazards concentrate where designed
  (R5 water 63, R4 thorns 11). The only ≥16u swing gaps are the intended
  gauntlet showcases (20/50/80/100), each with twin anchors + rest ledge.
  No late-game trivial stages; no adjustment to the curve was needed beyond
  documentation — the generator's seeded difficulty model was already smooth,
  and the validator now locks that in.
- **Live matrix**: 24 stages (every region first/last, all showcases, one
  per pattern/feature) — spawn grounded, jump, and web-attach verified live
  on all 24. Full matrix in `quality-pass-04-playtest-matrix.md`.

## Phase 3 — controls, onboarding, accessibility

- **Reduced motion** (new setting, persisted): disables camera shake,
  hit-stop, speed streaks and anchor pulsing; gentler FOV kick; CSS kills
  transforms under `prefers-reduced-motion` and a `.reduced-motion` class.
  Toggle in title Settings and pause menu, `aria-pressed` synced.
- **Focus**: visible `:focus-visible` outlines; all UI buttons blur after
  click; Space keyup is swallowed during play so a focused button can never
  fire mid-game; HUD pills are `aria-live="off"`; loading veil is a status role.
- **Drag-look fallback**: if pointer lock is unavailable, holding LMB and
  moving rotates the camera — the game stays playable instead of aim-dead.
- **Window blur** now pauses (in addition to pointer-lock loss / tab hide).
- Onboarding hints verified live on a fresh save in order
  move → jump → aim → swing → release (queued) → reattach, persisted across
  reload; the spawn-fall false trigger from QP03 is fixed.

## Phase 4 — browser & save stability

- **Save sanitization**: `sanitizeSave()` coerces any parsed JSON
  field-by-field (invalid ids dropped, not clamped into existence; unlocked
  self-heals from completed). Corrupt JSON boots to a fresh save; unit tests
  cover junk types, out-of-range values, and throwing storage.
- **Checkpoint persistence**: furthest checkpoint per stage is saved on
  activation and the player resumes there after refresh (verified live on
  stage 75); completion clears it for a clean replay. Save format is
  backward compatible (new fields default).
- **Blocked localStorage**: gameplay continues with in-memory progress
  (completion recorded, no throw) — verified live.
- **WebGL context loss**: controlled overlay explains and reloads on
  restore with progress intact — verified live with `WEBGL_lose_context`.
- **Resize/DPR**: pixel ratio is re-applied from the quality cap on resize
  (monitor moves); aspect handled as before.

## Phase 5 — performance (this environment: in-app Chromium, software GL)

Frame totals are render-bound in software rendering; game-side CPU costs are
tiny and unchanged from QP03 (physics ≤0.1 ms/step). Medians/p95 from the
in-game ring buffer, high quality, settling in `playing`:

| Stage | Median | p95 | Physics | Draw calls | Triangles |
|---|---|---|---|---|---|
| 1 (light) | 12.1 ms | 22.4 ms | 0.03 ms | 303 | 66k |
| 51 (dense twilight) | 13.9 ms | 21.1 ms | 0.10 ms | 593 | 101k |
| 90 (boundary) | 18.7 ms | 27.3 ms | 0.07 ms | 738 | 114k |
| 100 (homecoming) | 20.3 ms | 35.1 ms | 0.06 ms | 734 | 118k |

Low quality (DPR 1, 1024 shadows) was comparable in this software
environment (medians 11–19 ms) — no claim of a guaranteed 60 FPS is made
from software rendering; on QP03's GPU-backed in-app measurements the same
stages ran 5.6–12.4 ms totals. Memory: geometry/texture counts return to
identical values when revisiting stages (no leak growth over a 7-load cycle).

## Tests & build

- `npm test` → **40 passed** (31 QP03 + 4 rotated-AABB/grid/collision +
  1 pad-occupancy scan + 2 traversal validator + 2 save-corruption/load)
- `npm run build` → passes (chunk-size warning only)

## Known limitations

- Rock collision remains an ellipsoid approximation of the jittered mesh
  (by design; error bounded by the jitter, ~±17% of local radius).
- Glow-mushroom clusters sit at data-top height on curved platforms
  (decorative, may float/sink ~0.1–0.2u at edges).
- ~76 stages were validated by the deterministic model + spawn/jump/attach
  matrix subset rather than hand-played start-to-finish; a full human
  playthrough is still recommended before a public release announcement.
- Absolute FPS figures are software-rendering measurements; re-benchmark on
  target hardware for release notes.

## Remaining release blockers

None known. QP03's one unconfirmed checkpoint-sample anomaly could not be
reproduced in isolation in QP03 or QP04 probes (stable 0.11u respawn).
