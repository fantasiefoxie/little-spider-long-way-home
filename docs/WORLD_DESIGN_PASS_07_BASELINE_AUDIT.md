# World Design Pass 07 — Baseline Audit (Batch A)

Base: `606d0c7` (QP06). Baseline re-verified: 66/66 tests, build clean.
Target branch: `world-design-pass-07`.

## Existing world architecture (evidence)

| System | Source | Behaviour |
|---|---|---|
| Stage data | `src/levels/LevelData.js` `getStageData` | Seeded platforms (log/rock/leaf/mushroom/stone/plank/porch), start/goal/checkpoints, anchors, hazards, bouncePads (present in only 30/100 stages), collectibles, wind |
| World build | `src/world/WorldBuilder.js` `buildStage` | Visual ground = flat circle disc at `groundY = minTopY - 14`; giant trees rooted at that disc (heights `rr(13,19)`, 8–11 per stage); silhouette ring trees at `groundY`; ferns/AO discs at tree bases; anchor branches on 7.5u trunk stubs that **end mid-air**; platform meshes per kind |
| Runtime colliders | `WorldBuilder` → `LevelManager.load` | Platform shape colliders + bounce ellipsoids only. **The ground disc has NO collider.** |
| Death plane | `LevelManager`: `killY = lowestTop - 16`; `Game` respawn check | Falling off platforms = falling through the visual ground to `killY` → respawn at checkpoint/start. Ground contact never happens. |
| Hazards | stage `hazards[]` (water/bramble patches) → swept segment test in `SpiderController` | Water/hazard contact → respawn (with i-frame grace). Genuine hazards, preserved by WD07. |
| Ground movement | `SpiderController` collides with any collider top | Would work on a ground collider if one existed — currently unreachable. |
| Enemies | `EnemyManager` scout (flying patrol A↔B between platform tops) + bramble (platform-footprint patrol, surface-following Y) | Bramble already follows surface height at its XZ — a ground role is a small extension. No ground placements exist; authored brambles sit on platforms. |
| Web anchors | `anchorPoints` from stage data + tree/branch generation, range 52u in `findBestAnchor` | Reachable from below; swing-up recovery is mechanically available once a survivable ground exists. |
| Camera | `CamCtrl` smoothed follow + occlusion pull-in vs canopy occluders | Follows player position (would descend with a fall); no explicit ground clamp. |
| Checkpoints | `save.checkpoints[stageId]` → respawn + stage-restart resume (QP06-verified) | Independent of death plane; unaffected by ground survival. |

## Answers to the Phase-0 questions
1. **Ground height:** visual-only disc, `minTopY - 14` (WorldBuilder line 1319); no heightfield.
2. **Floating platforms:** yes — authored platforms have no supports except kinds with intrinsic stems (mushroom); plank/leaf/log platforms hang in air. Anchor-branch trunks are 7.5u stubs ending mid-air — the most visible "suspended" tell besides the 14u-deep void under the route.
3. **Trees:** rooted at the disc (roots cones exist in `_makeTree`), heights uniform band 13–19 (×0.78 region 0), placed off-platform.
4. **Ground contact today:** impossible — no collider; falling = kill-plane respawn.
5. **Ground-capable enemies:** bramble FSM follows surface Y at its XZ (ready); scout is airborne-only.
6. **Horizontal ground navigation:** not currently possible (no ground collider).
7. **Cross-elevation pursuit:** none (scout clamps above surfaces; bramble confined to platform footprint).
8. **Checkpoints vs death:** independent (QP04/06 verified).

## WD07 design (implemented in Batches B–G)
- **B Grounded environment:** ground disc raised to `minTopY - 7.5`; **ground collider added** (kind `'ground'`, appended after bounce pads so moving-platform collider offsets are untouched); `killY` becomes `groundY - 16` automatically via existing `lowestTop` computation → only falling *off the disc edge* (or into authored water/hazards) respawns. Tree height bands (short/medium/tall). Anchor trunks extended to `groundY`. Silk suspension strands on plank/leaf/porch platforms. One **recovery bounce pad** added at ground level on the 70 stages with no authored pads. `groundY` + `hidingSpots` (3 leaf piles/stage, deterministic) exposed on runtime.
- **C Falling:** landing on ground = normal grounded state; progress/checkpoints/collectibles untouched (nothing resets). First-landing hint. `playerHidden` computed (grounded on ground layer + inside a hiding spot + slow) and passed to enemies.
- **D/E Enemies:** bramble `role:'ground'` (centre ±6u ground patrol, surface Y from ground collider) placed on 8 stages (one per region-ish: 13/27/41/54/63/74/84/94). Hidden player: detection radius ×0.35; sustained hiding breaks off telegraph/charge. **Pounce:** falling onto an enemy (vy<−2.5, feet within 1u of its top) stuns it 3s and bounces the spider (vy≥7) via a `stun` event — spider-appropriate combat, no weapons/health.
- **F Recovery:** web swing to anchors (existing) + ground bounce pad (new, all stages) + jump from pad/pad-bounce chain. Verified live per representative stage.
- **G Camera:** clamp camera Y ≥ `groundY + 0.5` so ground play never clips under the disc.

## Risks / constraints honoured
- Deterministic stage data untouched (validator/QP04 results stand); WD07 additions are runtime-side in WorldBuilder.
- Collider order contract preserved (platforms → bounce → ground last).
- Existing summarised protections (QP06) untouched; 66-test baseline must stay green.
