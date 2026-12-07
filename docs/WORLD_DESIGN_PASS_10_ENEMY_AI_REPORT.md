# WD10 — Enemy AI Report (Batch C)

## Loop verified: patrol → detection → investigate/pursuit → attack →
## loss-of-target → search → patrol

| Stage | Behaviour | Evidence |
|---|---|---|
| Patrol | Bramble ±6u ground bounds (ground role), scout A↔B flight | Unit determinism (WD07/09) + live timelines |
| Detection | Radius + **LOS gate (new)** + hidden ×0.35 + elevation dyLim | Unit: wall occluder blocks telegraph, clear line detects. Live stage 13: telegraph after approach |
| Investigation | Last-known position set on detect, refreshed while visible; move→pause→resume | Unit cycle test; live stage 13/27 timelines (charge→recover→patrol on loss) |
| Pursuit | Bramble charge (5.2u/s, cover-respecting), scout dive | Live timelines f413→f448 etc. |
| Attack | Charge/dive hit → knockback+i-frames (existing); pounce-stun counterplay | WD09/10 live |
| Loss of target | Sustained hiding breaks charge (0.6s); elevation >3.5u aborts charge (new); telegraph aborts to investigate | Unit tests both; live stage 27 retreat sequence |
| Return to patrol | Recover→patrol in all observed cycles; scout 4s investigate cap (new) prevents pinning | Unit timeout test + live timelines |

## LOS implementation
Detection segment (enemy eye → player centre) tested against cached
world AABBs of `runtime.occluders` (computed once per spawn via
`Box3.setFromObject` after refreshing the scene graph's `matrixWorld` —
verifier round 1 caught ancestor-local boxes when this step was missing).
Manual slab test in `EnemyManager.js` (`_losBlocked`, no
`Ray.intersectsBox` dependence). Analytic test runtimes without
occluders behave exactly as before.

## Elevation rules
Brambles: detect only within dy<2.5 (ground role); charge aborts when
player is >3.5u away vertically → canopy is safe from ground pursuit by
design. Scouts remain airborne-capable (their dy is unrestricted but
they clamp above surfaces including cover tops).

## Remaining partial
- No pathfinding around cover beyond reverse/stop (patrol reversal +
  charge stop + investigate give-up) — deliberate lightweight model.
- Ground brambles authored on 8/100 stages (unchanged).
