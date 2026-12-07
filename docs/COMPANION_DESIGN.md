# Companion Design — Narrative Pass 02

Companions contribute through *traversal knowledge*, never through combat,
inventory, or mandatory escorts. Every companion action is optional colour
on top of a campaign that is fully completable solo (QP04 validator-verified).

## Moss — practical exploration & traversal help

- **Fantasy:** the cautious cartographer who notices what the spider misses.
- **Actions:** marks safe landings (idle gesture toward nearest anchor when
  player idles nearby), bridges one broken route with his own carried silk
  thread (stage 35 rescue glide — silk line visual while he crosses),
  signpost advice (17), map-fragment quest giver (11 → return at 44).
- **Movement:** walks on surfaces (groundHeightAt), glides only during
  authored beats; never follows beyond his authored platform neighbourhood.
- **Quest — The Missing Map:** recover 3 map fragments on optional branch
  platforms (stages 14, 23, 38), return to Moss (44). Reward: completed-map
  memory entry + friendship dialogue. Fragments sit on *optional* platforms
  so the main route never depends on them.

## Luma — light & discovery

- **Fantasy:** curiosity made of light; she notices what glows.
- **Actions:** reveals hidden anchors by proximity (stage 55 thread +
  quest light points each add a real, usable anchor), brightens concealed
  collectible trails (quest lights are visible once approached), leads
  through dark sections by hovering at the next anchor (75 guidance cameo).
- **Movement:** free flight (bobbing hover + slow orbit), glides between
  authored points; never blocks (no collision).
- **Quest — A Thousand Little Lights:** find and light 4 hidden light
  points on an abandoned path (stages 52, 56, 63, 68). Each lit point adds
  a usable anchor and a permanent glow. Return to Luma (85) for the
  completion scene. Lights are off the critical path; anchors are bonuses.

## Vesper — access, protection, reconciliation

- **Fantasy:** a captain learning trust; her help is permission-shaped.
- **Actions:** nest-route knowledge (45 warning), shadow-presence in the
  Canopy (75), led crossing at the Boundary (90: after reconciliation she
  flies point ahead of the spider through her former patrol airspace —
  purely presentational, scouts already stood down by story flag),
  nursery-route repair quest (92/96/99 silk points).
- **Movement:** flight with authored waypoints; never attacks player after
  reconciliation; scouts stand down in stages ≥90 (none authored there).
- **Quest — The Broken Nursery Route:** reconnect 3 silk points along the
  home stretch (stages 92, 96, 99 — touch within reach of the node while
  swinging/jumping past). Reward: nursery silk restoration visual at the
  porch in the finale + extra Vesper scene (100 cameo variant).

## Companion action system (NPCManager)

Per-actor behaviour modes driven by authored actions, all dt-based and
deterministic per stage:

- `idle` — species idle animation (antennae, glow pulse, wing sway).
- `moveTo(point, speed)` — walk (ground kinds, surface-clamped) or glide
  (flyers, parabolic arc), face travel direction.
- `follow(target, offset)` — authored segments only (Luma 51/75, Vesper 90):
  hover at target+offset, rubber-band glide if >14u behind (never teleports
  silently — flight catch-up is visible and in-character for flyers; Moss
  never follows beyond his platform).
- `lookAt(point)` — head/body yaw damp toward a point (Moss at spider,
  Luma at hidden anchors).
- `react(kind)` — moss: leg-wiggle + antenna burst; luma: glow flare;
  vesper: wing flare. Triggered by quest/dialogue beats.
- `glideTo(point, duration)` — the existing parabolic authored glide
  (Moss rescue), now with a sagging silk line visual during transit.

Companions have no collision with the player or world (except surface
following for walkers), stop during pause/dialogue/cutscenes (manager
updates are gated by Game state), and despawn cleanly on stage change.

## Quest framework (data-driven, StoryData.QUESTS)

Each quest: `{ id, giver, giverStage, objectives: [{id, stage, platform,
offset, type:'fragment'|'light'|'silk'}], returnTo?: {stage, npcRole},
memoryId }`. Progress lives in `save.story.quests` (sanitized, idempotent:
re-collecting a finished objective is a no-op). Objectives spawn as small
props resolved against the stage's shape surfaces at load; pickup/reveal
distances are generous (1.6u collect, 5u reveal for lights, 2.4u connect
for silk). Interruption-safe: leaving mid-quest keeps progress; returning
to a cleared objective stage spawns nothing.

## Forest Memories

A read-only storybook collection (title + pause menus). Entries unlock from
story flags (first meetings, quest completions, key scenes); locked entries
show a hint line, never spoilers. Purely narrative — no gameplay advantage.

## Relationship progression (no numbers shown)

Flags `mossFriend`, `mossMapComplete`, `lumaFriend`, `lumaLightsComplete`,
`vesperReconciled`, `vesperRouteComplete` modulate: greeting variants,
cameo presence, finale lines, and small environmental touches (porch silk
fans when the nursery route is restored). The campaign story is identical
for every player; optional actions change texture, not outcomes.
