# Little Spider — Art Direction

The visual contract for Quality Pass 03+. If a change contradicts this
document, either change the document (deliberately, in review) or change
the asset. Screenshots referenced below live in `docs/baseline/`.

## 1. Identity in one paragraph

A handcrafted miniature diorama you can walk through: a tiny spider in an
enormous, warm, storybook forest. Rounded organic forms, painterly canvas
textures, golden-hour warmth, deep green shade. Stardew Valley is the
*temperature* reference (warmth, invitation, cultivated nature) — never the
*form* reference. Everything is fully 3D, soft-shaded, and built from
procedural geometry; no pixel art, no copied assets, no external models.

## 2. Colour palette

Controlled, regional, mostly analogous (greens/golds) with one accent per
region. Foundation hues (hex are the in-code defaults; region themes tint):

| Role | Colour | Use |
|---|---|---|
| Leaf green (deep) | `#3f6b2f` | canopy shade, distant foliage |
| Leaf green (lit) | `#6fa84e` | grass tint base, lit canopy blobs |
| Moss | `#7fb84d` | platform moss caps, ferns |
| Bark brown | `#7a5a3a` (tinted per region via `trunkTint`) | trunks, branches, logs |
| Warm cream | `#f3e6cf` | mushroom stems, house wall, UI parchment |
| Amber light | `#ffc46b` | goal flower, porch lamp, evening sun |
| Sky morning | `#9fd4e8` → horizon `#d9eecb` | R1–R2 skies |
| Twilight violet | `#5b4a7a` | R6 sky/fog |
| Sunset orange | `#e8833a` | R9–R10 skies |
| Dew aqua | `#9fe8ff` | collectible glint, twilight glow accents |

Rules: saturation is spent on accents (collectibles, goal flower, glow
fungi), not on the environment. Greens stay below ~60% saturation in shade
so warm light reads as light, not neon.

## 3. Shape language

- **Rounded everything.** No sharp boxes except architecture (planks,
  porch, house) — and even those get jittered vertices and posts.
- **Squash & stretch proportions:** platforms are plump ellipsoids, logs are
  tapered cylinders, canopies are flattened overlapping blobs. Silhouettes
  should read at 100 px.
- **Asymmetry is handcrafted:** jittered vertices, offset canopy blobs,
  bent trunks (two-segment), randomised-but-seeded placement. Repetition is
  broken by scale/rotation/colour jitter, never by unique meshes.
- **Scale storytelling:** the spider (~0.9 u) vs fence posts, watering cans,
  coffee cups and the human (×20) sell the miniature world. Big things are
  background; traversal geometry stays in the spider's scale band.

## 4. Lighting principles

- One warm key (sun, per-region preset: morning/midday/afternoon/evening/
  twilight/night), sky/ground hemisphere fill, small ambient floor.
- Soft shadows only (PCFSoft); contact darkening faked with blob-shadow
  discs under trees so forms sit in the world.
- Fog is atmosphere, not concealment: near/far floors keep the playfield
  readable; presets deepen twilight/night without hiding platforms.
- Emissive is rationed: goal flower, glow fungi, porch lamp, dew sparkle.
  No bloom (perf + look already achieved with additive sprites).
- The spider must always read against its background during swings —
  warm rim from the fill light helps; never darken its materials.

## 5. Materials

- All textures are canvas-generated in `WorldBuilder` (bark streaks, wood
  planks, leaf gradient+veins, mushroom spots, stone mottle, log-end rings,
  water ripples) — zero external assets, zero licence surface.
- `MeshStandardMaterial`, roughness 0.4–0.95 (gloss only on water/dew/
  metal tools), bumpMap reuses the colour canvas at 0.25–0.5 scale.
- Materials are cached/shared; per-region variation comes from tint colours
  (`trunkTint`, `grassTint`, `canopyTint`, `waterColor`, `accentColor`),
  not from new programs.
- `flatShading` only on rocks (faceted mineral read); everything organic
  is smooth.

## 6. Vegetation guidelines

- **Layered depth:** foreground grass/flowers (bright), midground platforms
  with moss, background trees, far silhouette ring + hills.
- Grass/flowers/fungi scatter seeded per stage; density higher near
  platforms, cleared around spawn/goal so the spider is never obscured.
- Ferns fan at tree/anchor bases; shrubs sit at platform corners, never
  centre-stage. No vegetation may cover a landing surface or the swing
  corridor silhouette of an anchor branch.
- Wind: grass is static instanced (cheap); life comes from falling leaves,
  butterflies, flower-group sway, water scroll, firefly drift.

## 7. Character proportions (the spider)

- Abdomen:length ≈ 1.2× head width, plump sphere with painted bands —
  the readability anchor from behind (the camera's usual view).
- Head ≈ 0.6× abdomen width; two large eyes (expressive, blink) + four
  small eyes; blush + tiny smile; pedipalps as front feelers.
- Legs: two-segment IK, hip-to-tip ≈ body width ×2.2 so stance reads
  clearly; feet plant on the true surface (QP02 shapes).
- A single leaf sprout on the head — her garden keepsake; it wobbles with
  motion and is the character's silhouette signature from behind.

## 8. Regional identities (signature + supports)

| # | Region | Signature set-piece | Supporting cues |
|---|---|---|---|
| 1 | Garden Edge | Flower beds + picket fences on platforms | warm morning, pots, watering can |
| 2 | Mushroom Grove | Giant mushroom clusters, springy caps | side-mushroom colonies, dew |
| 3 | Deep Forest | Towels of hanging vines + decorative webs | towering trunks, shade layers |
| 4 | Fallen Woods | Fallen giant trunk spanning a gap | broken branch debris, amber light |
| 5 | Streamlands | Waterfall at the far bank | soft-edged ponds, wet dark stone clusters |
| 6 | Twilight Forest | Glowing fungi clusters | fireflies dense, violet fog, crickets |
| 7 | Ancient Forest | Monumental root flares + hollow trunk arch | old webs, golden-green canopy |
| 8 | Wild Canopy | Distant canopy islands below the route | bigger sky, faster leaf-fall, wind |
| 9 | Forest Boundary | Fence lines + giant tools (fork/shovel) | pots, cans, evening warmth |
| 10 | The Way Home | House, glowing window, porch, human | sunset, mug, lamp, familiar fence |

## 9. Screenshot references (existing project)

- `docs/baseline/stage-1.jpg` — pre-QP02 log burial (the bug we fixed)
- `docs/baseline/after-stage-1.jpg` — spider standing on the true log curve
- `docs/baseline/stage-51.jpg` / `after-stage-51.jpg` — twilight before/after
- `docs/baseline/after-finale.jpg` — homecoming two-shot
- `docs/baseline/stage-45.jpg` — Streamlands water (pre-softening reference)
- `docs/baseline/stage-90.jpg` — boundary sunset + horizon-band artifact (fixed by QP02 ground-disc enlargement)

## 10. Performance guardrails

Visual additions must reuse shared geometries/materials and instancing.
Budgets measured in-browser: < ~750 draw calls and < ~120k triangles on the
heaviest stage (100) including the shadow pass; no per-frame allocations in
hot loops; static matrices frozen except whitelisted animated roots.
