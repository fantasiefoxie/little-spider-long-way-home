# World Design Pass 08 — Forest Detailing Report

Branch `world-design-pass-08`, base `8dc37d6` (WD07). All changes in
`src/world/WorldBuilder.js` (+ counts on runtime, tests). Stage data,
physics, colliders and gameplay are untouched — dressing is visual-only,
seeded from the existing per-stage rand, and biased to tree bases /
stage edges so the playable lines stay readable.

## Added
| Element | Count/stage | Implementation |
|---|---|---|
| Grass tufts | 900 | Instanced cones, per-instance greens, denser near trees |
| Flower heads | 140 | Instanced spheres, 5 colours, half-buried in grass |
| Ground shrubs | 10 | Blob triples at tree bases / edges (shared blob geo) |
| Fallen logs | 3 | Horizontal bark cylinders off the main line |
| Rock clusters | 8 clusters (8–24 rocks) | Jittered icosahedra, flat-shaded, edges |
| Root arches | 6 | Half-torus roots at tree bases |
| Litter (existing) | 170 → 260 | Instanced fallen leaves |
| Pebbles (existing) | 36 → 54 | Instanced |

Counts exposed deterministically on `runtime.forestDetail`
(grass/flowers/shrubs/logs/rocks/roots/litter) — unit-tested for
presence on stages 1/13/50/100 and rebuild-identical counts.

## Performance
Two extra instanced draw calls (grass, flowers) + ~55 individual meshes
(shrub blobs, logs, rocks, root arches); grass/flowers cast no shadows.
No new colliders, no per-frame costs, disposal follows the existing
tracked-material/traversal patterns. Note: the block consumes the shared
stage rand stream, so WD07 stepping-log *positions* shift slightly vs
WD07 (mesh, collider and runtime entry stay mutually consistent;
authored route/platforms unchanged) — verifier-confirmed.

## Verified
- `npm test` → **72/72** (71 + WD08 detail-set/determinism test).
- Build passes.
- Live: stage 13 ground-level screenshot shows the new dressing in
  context (grass field, fallen log, shrub, rocks, litter, flowers,
  rooted trunks); spot loads 1/13/50/75/100 all `playing` with detail
  counts present and zero console errors; fall-to-ground still lands
  grounded at groundY.

## Deferred
- Hanging vines/moss strands from canopy limbs.
- Slope-placed dressing on any future heightfield terrain.
- Per-region palette variants for the new elements (they reuse the
  stage canopy/moss palettes already).
