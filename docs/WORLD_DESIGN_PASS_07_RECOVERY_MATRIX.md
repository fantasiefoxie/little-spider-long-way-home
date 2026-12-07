# World Design Pass 07 — Recovery Matrix

Recovery = ways from the ground layer back to elevated traversal.
Every stage has all applicable rows (ground collider + ≥1 pad + anchors
+ 2 stepping logs uniformly; see stage matrix).

| Route | Mechanism | Availability | Verification |
|---|---|---|---|
| Web swing to anchors | Existing `attachWeb` + pump/release (range 52u) | All stages (authored anchors + tree branches) | QP06 bot: hundreds of swing landings; WD07 reel-climb below |
| Reel-climb | Mouse-wheel `reel()` shortens rope while swinging | All stages | Live stage 1: ground → hang at y7.4 (above platform tops) |
| Ground bounce pad | Ellipsoid pad, strength 13 | All 100 stages (30 authored + 70 WD07 recovery pads) | Live stage 1: launch vy +12.4 from ground pad |
| Stepping logs | Jump hops: ground→step1 (nominal top +1.6u) verified; step2 nominal +3.4u standable | All stages (2 per stage, rooted) | Live: drops land on step cylinders (actual surface ~0.5u above nominal tops); ground→step1 jump ✓ 1st try |
| Step2 → route platform | Jump + web (anchor above platform) | All stages | **Partial:** bot failed final landing 9 attempts (anchor hangs 4.4u from platform centre; release timing at throttled sim). Mechanics individually verified; human check pending |

## Per-region representative evidence
| Region | Stage tested live | Fall survive | Ground enemy | Hide | Stun | Pad | Climb |
|---|---|---|---|---|---|---|---|
| 1 Garden Edge | 1 | ✓ (walk 16.3u, stage 13* analog) | — | — | — | ✓ vy12.4 | ✓ y7.4 hang |
| 2 Mushroom Grove | 13 | ✓ landed groundY | ✓ charge | ✓ hidden | ✓ stun+bounce | (authored) | via steps |
| 5 Streamlands | 50 | hazard lethal ✓ | — | spots ✓ | — | ✓ ride (QP06) | — |
| 9 Boundary | 90 | — | — | — | — | — | Vesper follow ✓ (regression) |

*Stage 13 is region 2; region-1 fall evidence is the stage-1 ground
start + walk/climb runs. Full-region live re-runs for every cell were
not performed — matrix rows above are the checks actually run.

## Traps check
- Ground collider is a square inset 0.92R vs the round visual disc
  (corners slightly beyond the rim, mid-edges short of it): falling off
  the collider → kill plane → checkpoint respawn (existing, verified
  QP06). No
  ground-level softlock found: player can always walk the disc, find a
  pad/anchor/step, or (worst case) walk off the edge to respawn.
- Quest objectives are on/above the route; ground layer holds no
  required collectibles, so falling never loses required progress.
