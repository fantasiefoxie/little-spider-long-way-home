# WD10 — Combat Verification (Batch B)

## Root cause of the WD09 stage-13 pounce miss (probe-proven)
Jump arc from 2.2u at walk speed 4.2u/s: spider crosses bramble XZ at
apex (feet 2.40u above ground = 1.65u above enemy top) — **above** the
old pounce window (feet < top+1.15). Window held only ~0.1s at t≈0.7s
while the bramble patrols. Manager probe vs live `EnemyManager`:
2.2u@4.2 → no stun (old), 2.2u@3.0 → stun, drop-from-above → stun,
grounded walk-in → no stun (intended).

## Fix (evidence-sized, not blind radius++)
`EnemyManager` pounce window: feet < top+2.0 (covers apex crossing
1.68u above top), XZ < 1.25u (≈ combined body radii + patrol drift over
the arc). Falling-only (vy<−2.5) and grounded exclusion unchanged.
Post-fix probe: 2.2u@4.2 **stuns** (step 34), drop stuns step 7,
grounded walk-in still never stuns.

## Human-rate outcomes
- **Connect (stage 13):** approach → telegraph → player jump → bramble
  `charge` f1981 → **`stunned` f1988** (7 frames after charge start,
  before any knockback) → recover f2170 → patrol f2240. Bounce vy=7.0
  event-verified in WD09 harness.
- **Miss (stage 27):** jump launched during telegraph; outcome sample
  bramble=`charge` (no stun) — player recovered via swing anyway; no
  stuck states, no duplicate stun registration (unit: exactly 1 stun
  event per successful arc; stunned enemies can't re-trigger).
- **Counterplay:** side contact still knockback via existing hit path;
  charge breaks on hiding/elevation (below), so misses stay recoverable.

## Tests (WD10 suite)
Jump-arc connects once + clean recovery; lateral miss → 0 stuns and
normal FSM cycling; (WD07) drop-pounce + stun event retained.
**83/83 suite.**
