# WD10 — Environment Interaction Report (Batch E)

| Object | Interaction | Verified |
|---|---|---|
| Shrubs (10/stage) | Hiding spots (r1.35, still+grounded), detection ×0.35, exit restores exposure | Live stage 13/27 hide; unit detection suppression (WD07 pattern, retained) |
| Fallen logs (3/stage) | Standable cover ellipsoids (yaw-matched), stepping elevation, bramble movement blocked/reversed by them | Live stand at exact log top (stage 13); unit cover-blocked patrol |
| Rocks (largest/cluster) | Standable cover colliders where r≥0.4 (covers total 4–11/stage) | Live matrix counts; unit runtime presence |
| Root arches | First 2/stage = low swing anchors (reel-lift explicitly **not** claimed — verifier WD09) | Live attach/swing from ground zone (WD09); matrix anchor counts |
| Stepping logs (WD07) | Jump-chain rises 1.6/1.8u < 2.43u apex | Validator (all 100) + live ground→step1 (WD07) |
| Grass/flowers/pebbles/litter | Visual only, no colliders (by design) | Counts/determinism tests (WD08) |

Consistency: interaction rules are construction-uniform across stages
(same builder code/seeded rand); only authored ground-enemy placement
varies (8 stages). No per-stage special-casing was added in WD10.

## Performance
Cover colliders: +4–11 Box3s/stage (broadphase-tested with everything
else); LOS: 54–113 AABB slab tests per detection check per enemy
(occluder counts vary by stage; mean ~81);
hiding: ≤13 spot distance checks per fixed step. No per-frame scans of
detail meshes; no new draw calls in WD10 (colliders on existing meshes).
