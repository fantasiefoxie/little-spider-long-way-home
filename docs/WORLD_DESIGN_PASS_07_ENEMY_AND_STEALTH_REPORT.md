# World Design Pass 07 — Enemy & Stealth Report (Batches D + E)

All in `src/actors/EnemyManager.js` + `Game.js` wiring. No new enemy
archetypes, no health/weapons — spider-appropriate interactions only.

## Ground brambles (Batch D)
- Bramble placements with `role:'ground'` patrol a free ±6u box around
  their spawn point on the ground collider surface (surface Y follows
  the ground), instead of an authored platform footprint. Detection dy
  limit widened to 2.5u (player on the ground layer).
- Authored on 8 stages: 13, 27, 41, 54, 63, 74, 84, 94 (one per region,
  ~5u beside platform 3, >3u from start/goal per the existing guard).
- Flying scouts unchanged (they still clamp above surfaces; with the
  ground collider they now also respect the ground as their floor).
- Deterministic: seeded per-placement patrol (unit-tested: two fresh
  managers stepped 180× land at identical positions).

Live (stage 13): ground bramble spawns at groundY exactly, charges when
the spider stands near on the ground, patrol bounds ±6u confirmed.

## Hiding / stealth (Batch E)
- `Game._isPlayerHidden(rt)`: grounded within 1.2u of groundY, horizontal
  speed < 1.6 u/s, inside a leaf-pile radius (1.9u). Passed to
  `EnemyManager.update` as `playerHidden` each fixed step.
- Effect: detection radius ×0.35 (scout 6.5→2.3u, bramble 5→1.75u);
  a telegraphing enemy that loses sight of a hidden spider aborts to
  patrol. Not permanent invisibility — close/walking spiders are seen.
- Unit-tested: hidden spider at 4u → bramble stays in patrol for 90
  steps; visible spider at the same spot → telegraph fires.
- Live (stage 13): `_isPlayerHidden()` true standing in a leaf pile.

## Combat: pounce-stun (Batch E)
- If the spider falls feet-first onto an enemy (vy < −2.5, feet within
  ~1u of its top, XZ < 0.95u), the enemy enters `stunned` for 3s (wings
  droop / crouch wobble, no attacks) and a `stun` event bounces the
  spider up (vy ≥ 7 in `Game._handleEnemyEvent`, bounce sfx + burst).
- This is the existing eversion of contact: knockback on side contact,
  pounce-stun from above. No health bars, no weapons, no kills required.
- Unit-tested (event + state). Live (stage 13): pounce onto ground
  bramble → `stunned`, bounce vy +6.2 sampled (event sets ≥7 pre-gravity).

## Trade-offs as designed
| Approach | Advantage | Disadvantage |
|---|---|---|
| Pounce & escape | Direct opening, bounce gains height | Must get above it; contact risk if mistimed |
| Hide in leaves | Breaks detection, safe passage | Slow (must stay still-ish), route planning |
| Web/pad escape | Immediate vertical exit | Needs anchor/pad nearby |

## Partial / deferred
- Ground enemies authored on 8/100 stages only; the other 92 stages'
  lower layer is traversable but unguarded (documented in stage matrix).
- Scouts do not pursue across elevations (by design: ground is the
  bramble's domain, air is the scout's).
