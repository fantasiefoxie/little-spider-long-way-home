# World Design Pass 10 — Baseline Audit (Batch A)

Base: `ce07abd` (WD09 + human-standard evidence). Baseline: **79/79 tests**, build clean.

## Dependency map (who owns encounter behaviour)
- **Player:** `SpiderController` (grounded/jump vy=10.8, g=24 → apex 2.43u;
  `attachWeb`/`reel`), `Game` input (real KeyboardEvents; web shot via
  `_tryAttachWeb` aim raycast; wheel reel −1.6/tick), `Game._isPlayerHidden`
  (grounded + slow + pile/shrub spot).
- **Enemies:** `EnemyManager` fixed-step FSMs — scout
  patrol→telegraph→dive→recover (+investigate WD09), bramble
  patrol→telegraph→charge→recover (+investigate WD09), pounce-stun in
  `update()` pre-FSM (vy<−2.5, feet in [top−0.35, top+1.15], XZ<0.95).
  `Game._handleEnemyEvent`: hit→knockback+i-frames, stun→vy≥7 bounce.
- **Environment:** `WorldBuilder` colliders (platforms → bounce → steps →
  covers → ground last), `runtime.occluders` (trunks/canopy/branches —
  currently camera-only), `runtime.shrubHides`/`hidingSpots`,
  `anchorPoints` (+2 arch anchors).
- **Integration:** companions follow player position (Luma/Vesper flyers);
  save/checkpoints/quests untouched by ground play (WD09 verified).

## Pounce-miss root cause (probe evidence)
Analytic jump arc from 2.2u at walk speed 4.2u/s toward a ground bramble
(top = groundY+0.75): the spider crosses the bramble's XZ at t≈0.5s at
jump apex (feet 2.40u above ground = 1.65u above enemy top) — **above**
the pounce window (feet < top+1.15). It only enters the window around
t≈0.7s (dxz 0.74, feet 1.68, vy −6.0) for ~0.1s, while the bramble
patrols ±0.5u during the arc. Manager probe (`EnemyManager` stepped with
arc positions): 2.2u@4.2 → **no stun**; 2.2u@3.0 → stun; 1.2u@4.2 → stun;
drop-from-above → stun; grounded walk-in → no stun (by design).
**Cause: vertical window excludes the natural jump-arc crossing; the
horizontal window is narrower than patrol drift over the arc.** Not an
aim/coordinate bug — game and probe agree.

## Gaps vs WD10 acceptance
| Item | Status |
|---|---|
| Pounce reliability (jump arc) | **Bug** — window excludes apex crossing (above) |
| LOS / terrain obstruction detection | **Missing** — distance-only detection; occluders unused by AI |
| Elevation loss-of-target | **Partial** — bramble dyLim gates new detects, but an ongoing charge doesn't abort when the player gains elevation |
| Pursuit loop | Exists via charge→recover→re-detect cycles; investigate exists (WD09) |
| Stealth under active pursuit | Telegraph-abort + charge break-off exist; full live sequence to verify this pass |
| Environment roles | Verified WD09 (log stand, shrub hide, arch swing) |
| Recovery under pressure | Not yet demonstrated live (WD10 scenario) |
| Companion ground behaviour | Verified WD09 (Luma); Vesper revisit verified |

## WD10 fix plan
1. **Pounce window:** feet < top+2.0 (covers jump apex 1.68 above top),
   XZ < 1.25 (≈ combined body radii + arc tolerance). Falling-only
   (vy<−2.5) and enemy-top-relative terms unchanged.
2. **LOS:** bramble/scout detection gated by segment-vs-`occluders`
   raycast when occluders are present (analytic test runtimes unaffected).
3. **Elevation abort:** bramble charge aborts to recover when the player
   is >3.5u above/below enemy elevation (vertical escape works).
4. Human-rate scenarios: confrontation (pounce connects), failed attack
   (jump short → bramble charge → player knockback-free escape),
   stealth-under-pursuit, recovery-under-pressure — stage 13 (+27 spot).
