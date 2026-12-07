# 🕷️ Little Spider — The Long Way Home

A charming 3D adventure platformer built with **Three.js**. You are a tiny spider,
separated from your human, crossing a vast sun-warmed forest one web-swing at a time.
100 stages. 10 regions. One long way home.

## Play

```bash
npm install
npm run dev      # development server (Vite)
npm run build    # production build into dist/
npm test         # unit tests (level data, swing physics, collision)
```

Open the printed URL in a desktop browser. Progress (unlocks, dew drops, settings)
is saved in `localStorage` and survives refreshes.

## Controls

| Input | Action |
|---|---|
| Click the game | Capture the mouse (camera look) |
| **W A S D** | Move / steer while swinging |
| **Mouse** | Aim the camera (and your web) |
| **Hold Left Mouse** | Shoot a web at the best anchor ahead & above |
| **Release Left Mouse** | Let go (momentum carries you) |
| **Space** | Jump (or spring off the web mid-swing) |
| **Shift** | Sprint / boost your swing pump |
| **Mouse wheel** | Reel the web in/out while swinging; zoom otherwise |
| **E** | Read the little carved signs |
| **Esc / P** | Pause |

Settings (title screen / pause) include sound, graphics quality, camera
sensitivity, and a **Reduced motion** toggle that disables camera shake,
hit-stop, speed streaks and pulsing effects. If pointer lock is unavailable,
hold Left Mouse and move to look around instead. Progress — including your
furthest checkpoint in the current stage — is saved automatically, so
refreshing mid-stage resumes where you left off.

## Story

A storm separated the spider from the garden by her human's house. The way
home crosses ten regions — and the storm broke more than her path: shelters,
silk routes and forest connections all need mending. Along the way she meets
**Moss** the beetle, **Luma** the firefly, and Vesper, captain of the wasps
whose ruined nest the spider is accused of tearing down further. Press **E**
to talk to allies and read carved signs; everything is skippable, and the
journey finishes on the porch in Stage 100. See `docs/NARRATIVE_BIBLE.md`.

## The journey — 10 regions × 10 stages

1. **The Garden Edge** — learn to walk, jump and swing.
2. **The Mushroom Grove** — bouncing caps and playful arcs.
3. **The Deep Forest** — long swings between giants.
4. **The Fallen Woods** — broken bridges and hollow shade.
5. **The Streamlands** — swing over bright, dangerous water.
6. **The Twilight Forest** — fireflies, glow caps, low light.
7. **The Ancient Forest** — vertical climbs among elders.
8. **The Wild Canopy** — high air, strong winds, big momentum.
9. **The Forest Boundary** — fences, tools, and signs of the human world.
10. **The Way Home** — everything at once, ending on a familiar porch.

Each stage ends at a glowing goal flower; mid-stage flowers are checkpoints.
Collect **dew drops** for optional bragging rights. Fall or splash, and you
wake at the last checkpoint flower.

Stages come in several traversal patterns — straight chains, curving arcs,
vertical climbs, branching detours with optional side platforms, and long
multi-anchor gauntlets — and later regions add moving platforms you can
ride. Stage 100 ends with a short homecoming sequence on the porch
(press any key or click to skip it).

Platforms have true curved collision (logs, rocks, mushroom caps and leaves
are cylinders/ellipsoids, not boxes), so the spider stands and walks on the
actual surfaces you see. The camera pulls in automatically when a trunk or
the house would block your view, and webs won't attach through solid trees.

## Tech notes

- **Rendering:** Three.js WebGL, ACES tone mapping, soft shadows that follow
  the player, instanced vegetation, fog + gradient skies per region.
- **Physics:** custom pendulum rope constraint (tangential momentum preserved),
  sphere-vs-AABB collision, coyote time + jump buffering.
- **Character:** fully procedural — 8-leg two-bone IK gait, squash & stretch,
  blinking, breathing, swing/fall/jump/victory poses. No baked animations.
- **World:** data-driven stage generation (seeded, same stage every visit),
  procedural trees/branches/mushrooms/water/webs, canvas-generated textures.
- **Audio:** entirely synthesized with WebAudio — per-region pentatonic music,
  wind, birdsong, and tension-reactive web sounds. No audio files.
- **UI:** DOM storybook interface — title, HUD, pause, level select (100 stages),
  settings (sound, quality, camera sensitivity).

Structure follows the suggested modular layout under `src/`:
`game/`, `player/`, `physics/`, `world/`, `levels/`, `camera/`, `ui/`, `audio/`.

Debug hooks: append `?autoplay=1&stage=24` to the URL to jump straight into a
stage; the game object is exposed as `window.__game` / `window.__littleSpider`.
