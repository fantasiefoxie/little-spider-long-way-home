# World Design Pass 09 — Vertical Recovery Report (Batch G)

## Routes (all stages, by construction)
1. **Web swing/reel-climb** to existing high anchors (range 52u):
   reeling a long rope in hoists the spider toward the anchor
   (WD07-verified: ground → y7.4 hanging below a canopy anchor).
2. **Root-arch anchors (new):** 2 low anchors/stage at groundY+1.5 —
   deliberate ground-level *swing* attachment points at arch landmarks
   (short pendulum hops onto steps/logs/platforms). They are **not**
   reel-lifts: rope slack detaches when grounded, and a 1.5u-high
   anchor has no rope to gain (verifier-measured ≤0.12u rise on pure
   reel; swing use verified parametrically).
3. **Bounce pads:** ≥1/stage (authored or WD07 recovery pad).
4. **Stepping logs:** jump hops ground→step1 (rise 1.6u < 2.43u apex).

## Verification
- **Deterministic validator (unit, all 100 stages):** ground gap 7.5u,
  step rises 1.6/1.8u within jump apex 2.43u (10.8²/48), ≥3 authored
  anchors/stage, ≥4 platforms (stepping-log construction rule).
- **Arch anchors (corrected after verifier round):** an earlier claim
  of an +8.8u reel-climb from a low arch anchor was a harness artifact
  (unrealistic reel-call rate while frame-pumping) and is withdrawn.
  Independent verification: grounded reel at arch anchors gains
  ≤0.12u (rope slack detaches); the anchors work as low swing points
  (pendulum to rope-min verified). Reel-hoist recovery remains the
  WD07 high-anchor route above.
- **Live stage 1 (WD07, retained):** pad launch vy+12.4, reel-climb to
  upper airspace, ground→step1 jump ✓.
- Step2→route-platform *landing hop* remains bot-unverified (precision
  landing from a climb at throttled sim-rate). The verified recovery
  chain is: ground → (pad launch | step hops | swing) → high-anchor
  reel-hoist into upper airspace (WD07) → ordinary swing-release
  landing (QP06-routine). Declared partial, human protocol covers it.

## Softlock analysis
Ground disc is a single flat walkable collider inset in the visual disc;
worst case the player walks off the collider edge → kill plane →
checkpoint respawn (existing). No enclosed ground traps exist; enemies
cannot seal pads/anchors (placement guards keep them >3u from start/goal
and patrols are bounded ±6u). Quest objectives sit on/above the route
and are unaffected by ground play.

## Companions (Batch H)
Luma/Vesper are flyers whose follow targets the player position, so they
descend naturally: live stage 51, Luma stayed in `follow`, descended
7.8u with the player to the ground layer and displaced 52.8u trailing
the ground walk. Moss has no follow segment (authored glides only) —
unchanged. No companion teleports were introduced.
