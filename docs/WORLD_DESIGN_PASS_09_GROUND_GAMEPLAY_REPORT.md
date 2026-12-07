# World Design Pass 09 — Ground Gameplay Report (Batches B + C)

## Player state on the ground layer (existing architecture, verified)
No new controller: the existing `SpiderController` grounded state on the
WD07 ground collider *is* the lower-layer state. Landing resolves via
the normal shape collision (no bounce/sink loop — verified by drop
tests landing at exact surface heights), progress/checkpoints/quests are
untouched by landing, and hazards remain distinct: water/hazard boxes
respawn (stage 50 live), the kill plane sits 16u below the disc edge.

WD09 verification this pass:
- Stage 13 fall from route height → grounded at groundY, walked 16.3u.
- Stage 13 drop onto fallen-log cover → grounded exactly at log top.
- No ground-triggered respawns observed anywhere (100-stage matrix).

## Environmental interaction (Batch C — newly promoted, selective)
| Object | WD09 gameplay role | Implementation |
|---|---|---|
| Fallen logs (3/stage) | Standable cover + elevation step | Ellipsoid `cover` colliders along log axis (yaw-matched), off-line placement |
| Largest rock/cluster (8 clusters) | Standable cover/obstruction | Ellipsoid `cover` collider when r ≥ 0.4 (total covers/stage 4–11) |
| Ground shrubs (10/stage) | Hiding spots | `runtime.shrubHides` (r=1.35) checked by `_isPlayerHidden` alongside leaf piles |
| Root arches (first 2/stage) | Low web anchors | Anchor points at groundY+1.5 added to `runtime.anchorPoints` |
| Grass/flowers/pebbles/litter | Visual only (unchanged) | No colliders, by design |

Cover colliders are appended after bounce pads/stepping logs and before
the ground (still last), preserving the `LevelManager` moving-platform
offset contract. Bramble patrol/charge now respect cover (Batch D).

## Partial / deferred
- Logs/rocks have no sideways-blocking beyond their ellipsoid (spider
  can jump/climb onto them — intended as cover steps, not walls).
- Flat terrain retained (no slopes); shrubs hide but don't block.
