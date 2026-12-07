# WD10 — Recovery Under Pressure (Batch F)

## Scenario (stage 13, human-rate deterministic sim)
Bramble actively cycling (telegraph/charge) below → player pounces
(stun f1988) → stun expires → player jump + aim-shot swing + human-rate
reel → landed upper platform (`recovered@y=3.1`, bramble back to patrol
f2240) → traversal resumed → **stage completed**. Elevation abort (new):
once the player is >3.5u above the bramble, a charge in progress breaks
to recover — the canopy is unreachable to ground enemies by design.

Stage 27: recovery to upper layer succeeded (`recovered@y=4.2`) after a
missed pounce and repeated detection cycles; traversal continued to
0.8u of goal within budget.

## Missed attachment recovery
Aim servo + `_tryAttachWeb` misses (9/46 shots on stage 51 WD09 run)
leave the spider airborne/grounded with cooldown-only retry — no state
corruption observed across hundreds of shots in all runs (0 console
errors). Ground fallback remains: pads (≥1/stage), steps, arch swings.

## Anchors from the ground
High canopy anchors remain the reel-hoist route (WD07-verified,
unit-pinned WD09: grounded hoist rope 15.7→2.5). Arch anchors
(groundY+1.5) are swing points for short hops — not reel-lifts
(verifier-corrected WD09 round 1/2).

## Traps
None found: ground disc is one flat collider; worst case walk-off →
kill plane → checkpoint. Validator (all-100) + matrix re-run clean.
