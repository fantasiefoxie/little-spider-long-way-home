# Quality Pass 02 — Baseline (Phase A)

Recorded before any gameplay changes.

| Item | Value |
|---|---|
| Base commit | `a47230039cf63ea4c7f08e8b1876e1576f0ee209` (main) |
| Branch | `quality-pass-02` (created from main) |
| Install | `npm ci` (lockfile) — clean after stopping the old dev server (esbuild.exe lock) |
| `npm test` | **14 passed** (1 file) |
| `npm run build` | **passes** — chunk-size warning only (615→627 KB JS, mostly three.js) |
| Warnings | install-scripts notice (esbuild postinstall opt-in; vite still works via optional dep) |

## Baseline screenshots (`docs/baseline/`)

| Stage | File | Observations |
|---|---|---|
| 1 | stage-1.jpg | Spider visibly sunk into the start log (box top +0.4 vs visual cylinder top ~+1.4); legs buried. |
| 10 | stage-10.jpg | Same log burial; dew orb reads oversized next to spider. |
| 25 | stage-25.jpg | Green fog wash; cone-silhouette trees read as pyramids. |
| 45 | stage-45.jpg | Water hazards are hard-edged blue rectangles with ring texture — reads artificial. |
| 51 | stage-51.jpg | Twilight murky purple; silhouettes washed out, spider barely readable against ground. |
| 75 | stage-75.jpg | Bright canopy; plank platforms boxy but fine. |
| 90 | stage-90.jpg | Orange sky with a hard horizon band (ground disc edge vs fog); fence dressing present. |
| 100 | stage-100.jpg | Start mushroom platform; same horizon band. Porch/human verified in earlier passes. |

## Known fidelity gaps confirmed at baseline (input to Phase B)

1. **Log collision mismatch**: visual cylinder radius = `min(sx,sz)/2` (top ≈ pos.y + 1.4 for stage 1) vs AABB top at pos.y + 0.4 — spider stands ~1 unit inside the log mesh.
2. **Curved tops ignored**: rock/stone/mushroom caps/leaves are ellipsoids visually but boxes physically (invisible flat standing surfaces at edges).
3. **Camera**: AABB push-out only — no occlusion raycast against trunks/house (may clip through diagonal trunks).
4. **Web LOS**: scoring-only; can attach through trunks.
5. **Wheel input**: two listeners (camera zoom + Game reel via a `reelMode` timeout hack).
6. **Lighting**: `timeOfDay` strings vary ('dusk', 'golden evening'…) with a morning fallback in Game; fog/ambient floors mask regional mood; `trunkTint` unused.
