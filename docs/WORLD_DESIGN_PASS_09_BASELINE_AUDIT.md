# World Design Pass 09 — Baseline Audit (Batch A)

Base: `f1951c0` (WD08). Baseline re-verified: **72/72 tests**, build clean.

## Feature status at WD09 start

| Capability (spec phase) | Status | Evidence |
|---|---|---|
| Normal ground survivable | **Implemented** (WD07) | Collidable ground at minTopY−7.5; live fall+walk stage 13; unit LevelManager test |
| Progress preserved on fall | **Implemented** | Nothing resets on landing; checkpoints/dew/quests untouched (QP06 flow) |
| Genuine hazards (water/kill plane) | **Implemented** | Hazard swept test + killY below disc; live stage 50 |
| Ground movement | **Implemented** | Existing controller on ground collider; live 16.3u walk |
| Ground enemies | **Partial** (WD07) | Ground brambles on 8/100 stages; patrol/charge verified live; no investigate/lose-player beyond telegraph abort |
| Hiding (leaf piles) | **Implemented** (WD07) | 3 authored piles/stage; detection ×0.35; unit+live verified. WD08 shrubs not yet hiding spots |
| Combat (pounce-stun) | **Implemented** (WD07) | Falling onto enemy → 3s stun + bounce; unit+live verified |
| Recovery routes | **Partial** (WD07) | Pads all stages, steps, reel-climb verified; final step2→platform hop bot-unverified |
| Fallen logs / rocks interactive | **Missing** | WD08 logs/rocks are visual-only (no colliders) |
| Root arches interactive | **Missing** | Visual only; not attachment points |
| Enemy investigate / lose-player | **Missing** | Telegraph abort exists; charge continues when hidden; no last-known investigation |
| Terrain obstruction for enemies | **Missing** | Bramble ignores cover objects (none collidable yet) |
| Companion ground coherence | **Implemented (by design)** | Luma/Vesper are flyers following player position (descend naturally); Moss walker has no follow segment. To verify live in WD09 |
| Camera both layers | **Implemented** (WD07) | Follow + ground clamp; live ground screenshot readable |

## WD09 implementation plan (selected, deliberate)
- **Batch C:** promote WD08 objects selectively — fallen logs (3/stage)
  and largest rock per cluster get ellipsoid `cover` colliders (standable,
  swing-safe off-line placement); ground shrubs become hiding spots
  (`runtime.shrubHides`, checked alongside leaf piles); first 2 root
  arches per stage become low web anchors. Grass/flowers/pebbles stay
  visual-only.
- **Batch D/E:** bramble/scout `investigate` state (move to last-known,
  pause, resume patrol); charge breaks off after 0.6s sustained hiding;
  bramble movement respects cover colliders (reverse/stop).
- **Batch G:** deterministic all-100 recovery validator (analytic:
  ground gap 7.5u, jump-chain rises ≤ jump apex 2.43u, ≥1 pad, anchors
  present) + live representative loop. (Corrected post-verification:
  root-arch anchors are low swing points, not reel-lifts.)
- **Batch H:** companion-at-ground live check (stage 51 Luma follows
  player down after a fall); hidden-state hint feedback.

## Constraints honoured
Collider order preserved (covers appended after bounce/steps, before
ground-last); stage data untouched; WD08 counts/determinism tests stay
green (shrubHides is additive; `hidingSpots` stays exactly 3 piles).
