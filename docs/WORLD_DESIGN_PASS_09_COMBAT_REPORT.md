# World Design Pass 09 — Combat Report (Batch F)

## Audit result
Existing interactions (no duplication added): enemy side-contact =
knockback + i-frames (never death); **pounce-stun** (WD07): falling
feet-first onto an enemy (vy < −2.5) within its top window stuns it 3s
and bounces the spider (vy ≥ 7) — the spider-scale silk restraint
(finishing with a white web-burst). No health, no weapons, no kills.

## WD09 changes to combat
- None to the core interaction (verified intact). Supporting changes:
  cover colliders give pounce set-ups elevated approaches (stand on a
  log, drop onto a patrol below); investigate/charge-break-off gives
  the defender (enemy) its own counterplay so pouncing isn't free —
  a mistimed pounce still eats knockback.

## Balance
| Approach | Upside | Downside |
|---|---|---|
| Pounce-stun | Creates escape window + height bounce | Must land on top; side contact = knockback |
| Hide & wait out | No contact risk | Slow; enemies investigate the area |
| Web/pad escape | Immediate vertical exit | Needs anchor/pad in reach |

## Verification
- Unit: stun event + state (WD07, retained).
- Live (stage 13): pounce onto ground bramble → `stunned`, bounce vy
  sampled at exactly 7.0 (event floor), consistent with design.
