# Little Spider — swarm state

Manager: primary agent. Workers own disjoint files; verifier reviews after integration.
Freeze edits during final verification run.

## Nodes
| Node | Owner | Files | Status |
|---|---|---|---|
| LevelData (100 stages) | swarm-worker A | `src/levels/LevelData.js` | done (integrated; regionIndex normalised 1-based→0-based in LevelManager) |
| WorldBuilder (forest art) | swarm-worker B | `src/world/WorldBuilder.js` | done (manager polish pass: grass/fern/pollen/shaft sizing, spawn clearance) |
| UI + CSS | swarm-worker C | `src/ui/UI.js`, `src/styles/main.css` | done (`onBackFromLevels` wired by manager) |
| Core: game/player/physics/camera/audio/main | manager | `package.json`,`index.html`,`src/main.js`,`src/game/*`,`src/player/*`,`src/physics/*`,`src/camera/*`,`src/audio/*`,`src/levels/LevelManager.js`,`tests/*`,`README.md` | done |
| Verification | swarm-verifier | read-only | **PASS** (round 1: B1 Next-Stage load race + M1 aim-degrees bug found & fixed, re-verified live) |

## SHARED CONTRACTS (all workers must follow exactly)

Coordinate convention: stage starts near origin, progresses toward **-Z**. +Y up.
Positions are plain `[x,y,z]` arrays in data; `THREE.Vector3` at runtime in WorldBuilder output.

### LevelData.js exports
- `REGIONS`: array of 10 `{ index, name, tagline, theme }`
- `getStageData(stageId)` → fresh object (1..100), deterministic per id:
```js
{
  id, name, regionIndex, regionName, difficulty (1-10),
  start: { position:[x,y,z], yaw },
  goal: { position:[x,y,z] },
  checkpoints: [{ position:[x,y,z] }],          // mid-stage respawns (may be [])
  platforms: [{ position:[x,y,z], size:[sx,sy,sz], kind, rotY }],
  anchors:   [{ position:[x,y,z] }],
  hazards:   [{ position:[x,y,z], size:[sx,sy,sz], kind:'water'|'thorns' }],
  bouncePads:[{ position:[x,y,z], size:[sx,sy,sz], strength }],
  collectibles:[{ position:[x,y,z], kind:'dew'|'berry'|'seed' }],
  wind: { x, z },                                // may be {x:0,z:0}
  length,                                        // |goal.z|
  theme: { skyColor, fogColor, fogNear, fogFar, sunColor, sunIntensity,
           ambientIntensity, hemisphereSky, hemisphereGround,
           timeOfDay, waterColor, grassTint, trunkTint, canopyTint, accentColor }
}
```
Colors are hex numbers. Platform kinds: `'log'|'rock'|'mushroom'|'leaf'|'plank'|'stone'|'porch'`.
Layout rules: first platform contains `start`; last contains `goal`; successive platform
top surfaces differ by ≤2.5 in Y (≤4 in canopy region 8); edge-to-edge gaps 3..15 (grow with
difficulty/region); at least one anchor above every gap wider than 5, at the gap midpoint
(lateral ±3), Y = max(topA,topB)+7..13; collectibles mostly above gaps (swing arcs);
Stage 1 hand-tuned gentle tutorial (small gaps, low anchors, no hazards/bounce);
Stage 100 ends on a `'porch'` platform facing the home (WorldBuilder draws house+human).

Region themes: 1 Garden Edge (morning), 2 Mushroom Grove (warm), 3 Deep Forest (green shade),
4 Fallen Woods (amber), 5 Streamlands (bright blue, water hazards under gaps),
6 Twilight Forest (dusk purple, glowing accents), 7 Ancient Forest (deep green/gold),
8 Wild Canopy (high, windy, bright), 9 Forest Boundary (late afternoon, fences/planks),
10 The Way Home (golden evening → warm porch light).

### WorldBuilder.js exports
```js
export class WorldBuilder {
  constructor(scene)
  buildStage(stage) -> {
    group, colliders: [{min:Vector3, max:Vector3, kind:'solid'|'bounce', strength?}],
    hazards: [{min:Vector3, max:Vector3, kind}],
    collectibles: [{mesh, position:Vector3, kind, taken:false}],
    checkpoints: [{position:Vector3, mesh, activated:false}],
    goal: { position:Vector3, mesh },
    anchorPoints: [Vector3],
    startPosition: Vector3, startYaw,
    occluders: [Object3D],       // meshes camera should avoid
  }
  update(dt, elapsed, playerPosition)
  dispose()
}
```
Requirements: sets `scene.background`/`scene.fog` from theme; builds each platform in its
`kind` (rounded organic: tapered cylinders for logs, squashed displaced spheres for rocks/
mushroom caps, flattened spheres for leaves, boxes with bevel-look for planks/stone/porch);
a visible branch passes through EVERY anchor point (tapered cylinder + leaf cluster, trunk
at one end); big trees with canopy clusters scattered (not on platforms); instanced grass
(≥1200 blades) + flowers; decorative webs (line fans) between trees; falling leaves;
fireflies/pollen Points; butterflies; light-shaft cones (additive, subtle); water planes for
water hazards (animated); glowing mushrooms in twilight; fences/tools/pots in regions 9-10;
stage 100: house wall, glowing window, door, porch, and a gentle seated human figure reachable
at the goal (expose nothing special — Game just needs goal position). Reuse geometries/materials
where practical; dispose() removes group and disposes generated geometries. `update` animates
water, fireflies, leaves, butterflies, flower sway, mushroom idle bob, goal flower pulse.

### UI.js exports
```js
export class UI {
  constructor(callbacks) // { onPlay, onContinue, onSelectStage, onRestart, onResume,
                         //   onQuitToTitle, onNextStage, onReplayStage, onOpenLevels,
                         //   onSetMuted(bool), onSetQuality(q), onSetSensitivity(v) }
  showTitle(save)        // save: { unlockedStage, completed:[], lastStage, muted, quality, sensitivity }
  showHUD()
  hideAll()
  updateHUD({ stageId, totalStages, regionName, dew, stageDew, stageDewTotal })
  toast(title, subtitle?)       // center fading message
  showPause()
  hidePause()
  showComplete({ stageId, isFinal, dewCollected, dewTotal })
  showLevelSelect(save)         // grid 1..100 grouped by region; locked if id > unlockedStage
  hideLevelSelect()
  setMuted(bool)
  promptInteraction(text|null)  // bottom-center `[E] text` hint
}
```
All DOM built inside `#ui-root`. Style in `src/styles/main.css` (warm cream/amber/leaf-green
storybook look, serif display font stack). Title screen: big title
“LITTLE SPIDER”, subtitle “— THE LONG WAY HOME —”, buttons Play / Continue / Level Select /
Settings (mute toggle, quality select, sensitivity slider). HUD: top-left stage+region pill,
top-right dew counter. Pause: Resume / Restart / Levels / Title. Level select: 10 region
sections × 10 buttons, states completed(gold)/unlocked(cream)/locked(dim), click → onSelectStage(id).

### Core (manager) public APIs workers may rely on
- Save shape: `{ unlockedStage, completed:number[], dew:{[stageId]:number[]}, totalDew, lastStage, muted, quality:'high'|'medium'|'low', sensitivity }` in localStorage `little-spider-save-v1`.
- AudioManager (manager-owned): `new AudioManager()`, `.init()` (first gesture), `.setMuted(b)`, `.setRegion(i)`, `.sfx(name)` names: jump, land, webShoot, webAttach, webRelease, collect, checkpoint, bounce, splash, victory, click, swing (looping tension, call `.setSwing(speed01)`).

## Quality Pass 02 (branch `quality-pass-02`, base `a472300`)

Baseline: `docs/quality-pass-02-baseline.md` (14/14 tests, build ok, 8 stage screenshots).

### New contracts (Phase B–E)

- **`src/physics/PlatformShapes.js`** (manager-owned): `platformColliders(p)` → array of `{min,max,kind,shape?}` matching WorldBuilder meshes exactly:
  - log → `{type:'cylinder', a:V3, b:V3, ra, rb}` (a = fat end +axis, ra=rad*1.04; b thin, rb=rad*0.62; axis yaw = rotY + (alongX?0:π/2))
  - rock/stone/leaf/default → `{type:'ellipsoid', center:V3, radii:V3}` radii=(sx/2, sy/2, sz/2)
  - mushroom → stem box + cap ellipsoid (center y = pos.y −sy/2 + stemH −0.02, radii (sx/2, sy*0.38, sz/2))
  - plank/porch → box (rotY-expanded extents as before)
  - `makeEllipsoidCollider(center, radii, kind, strength)` helper for bounce pads.
  - `surfaceHeightAt(box, x, z)` → top Y or null (used by CollisionSystem.groundHeightAt + foot planting).
- **CollisionSystem**: shape-aware resolution (sphere-vs-cylinder-segment, sphere-vs-ellipsoid approx via unit-sphere map + gradient normal); boxes unchanged. Result gains `groundBox`. Walkable threshold `normal.y > 0.7` retained.
- **SpiderController**: stores `groundBox`; at update start applies `groundBox.moveDelta` carry (moving platforms) to position+prevPosition.
- **LevelManager**: wraps colliders into Box3 (shape cloned), builds grid excluding moving colliders, exposes `runtime.movingPlatforms` [{group, collider, base, axis, amp, speed, phase, delta}] and `runtime.platformGroups`, `runtime.human` passthrough.
- **Game**: single wheel listener (reel if swinging else camera zoom — camera's own wheel listener removed); moving platforms updated inside the fixed-step loop; lighting presets keyed by canonical `timeOfDay` (morning/midday/afternoon/evening/twilight/night) adjusting sun/hemi/fog multipliers; stage-100 finale state machine (skip-able, reuses completing→complete path).
- **Camera**: `update(dt,target,vel,colliders,occluders?)` — raycast from smoothed target toward desired pos against occluder meshes, shrink distance (min 2.2) before AABB push-out.
- **SwingPhysics.findBestAnchor(..., isBlocked?)**: candidates scored as before, then first unblocked wins. Game supplies LOS closure (Raycaster vs occluders + shrunk-Box3 ray tests).
- **LevelData (worker C)**: adds `pattern` per stage ('chain'|'arc'|'vertical'|'branch'|'gauntlet'), optional side platforms flagged `optional:true`, `moving:{axis,amplitude,speed,phase}` on some plank/log platforms (regions ≥3), canonical region `timeOfDay` presets. Stage 1 handcrafted layout unchanged.
- **WorldBuilder (worker B)**: emits colliders via PlatformShapes, adds branch meshes to occluders, exposes `platformGroups` + `human` (incl. `armR`) in return, trunkTint application, bump maps, soft-edged water + R5 waterfall, AO blob shadows under trees, region dressing (R1 garden props, R3/R7 vines, R7 bigger roots, R8 faster leaves, R2 more side mushrooms), smaller dew orbs.

## Quality Pass 03 (branch `quality-pass-03`, base `f5d6f9e`)

- **Phase 0 (committed `e73bacb`)**: moving-platform groups unfrozen + explicit `updateMatrix()` in Game (rendered/collider/carry sync proven by unit test + live diff 0.000); ellipsoid shapes are yaw-aware and rock/stone/leaf mesh spin removed so visuals match collision; 30 tests green incl. new sync/yaw tests.
- **Phase 1**: `ART_DIRECTION.md` (palette, shape language, lighting, materials, vegetation, character proportions, regional signatures, screenshot references).
- **Phase 2+4 (WorldBuilder worker)**: tree archetypes per region (young/tall/twisted/canopy), trunk moss, blob-pair silhouette trees (cones gone), corner shrubs, instanced ground litter/acorns/pebbles, cocoons on branch tips, 3 wandering beetles (unfrozen), landmarks: fallen trunk spanning a gap (R4), hollow-trunk arch (R7), canopy islands (R8), shovel (R9), wet rocks (R5), deep-forest web density.
- **Phase 5 (LevelData worker)**: curated showcase stages 10/20/30/40/50/60/70/80/90 (forced patterns + kind remaps + stage-50 water guarantee + stage-80 wind boost, seeded streams only, stage 1/100 untouched); moving-platform selection now avoids bounce-pad footprints (3.5u).
- **Phase 6 (Spider)**: head-group restructure; gaze tracking toward nearest dew/goal, idle curiosity wander + downward glances, pedipalp sniff/wiggle, landing anticipation (brace pitch + Game `landingSoon`), checkpoint celebration hop, post-swing relaxation breathing.
- **Phase 7 (web feedback)**: pulsing anchor highlight (best unblocked anchor / engaged anchor while swinging), web strand warms + thickens with tension, attach/release bursts, speed streak particles >15 u/s.
- **Phase 8 (onboarding)**: staged contextual hints (move→jump→aim→swing→release→reattach→checkpoint), persisted in save (`hints[]`, back-compatible), rate-limited toasts; HUD hint line retained.
- **Phase 9 (audio)**: music-bus crossfades on region change, regional wind levels (canopy strongest), Streamlands water loop, twilight crickets, Way-Home clock tick, finale quiets ambience.
- **Phase 10 (finale)**: shared `_updateFinaleCamera` used by finale + stage-100 completion (wide two-shot persists through overlay), arm wave on shoulder-pivoted `armR`.
- **Manager integration fixes**: canopy blobs added to camera occluders + local-bounding-box volume push-out in camera (stage-85 spawn-inside-canopy bug found by screenshot, fixed, re-shot `after-stage-85.jpg`); web LOS near-origin grace (1.2u) so falling past a ledge doesn't veto the rescue web; glow caps toned (emissive 1.7→1.05, smaller, off spawn platform); twilight preset lifted (floor 0.58).
- **Measurements (in-app browser)**: frame totals S1 5.6ms / S51 10.4 / S90 12.4 / S100 9.0 (physics ≤0.06ms); draw calls 301–738, tris ≤118k incl. shadow pass. Screenshots: `docs/baseline/after-stage-{1,10,35,51,65,85}.jpg`, `after-finale.jpg`.
- **QP03 verifier round 6: PASS** (after one repair round: gaze self-subtraction bug, aim-hint-at-spawn, release-hint queue, stage-50 final-gap water — all fixed and independently reproduced live/node; 31/31 tests).
- **QP04 (branch `quality-pass-04`, base `29273dd`)**: Phase 0 rotated-ellipsoid AABB extents + bisection closest-point (radial-map was wrong at extremities) and bounce-pad seating fix (12 pads sunk in logs) — `db11fc1`. Deterministic traversal validator: **0 unreachable transitions / 798**, checkpoint spacing ≤6, difficulty means monotonic 1.4→9.6. Save sanitization + checkpoint persistence/resume + blocked/corrupt storage handling; blur-pause, drag-look fallback, DPR-on-resize, WebGL context-loss overlay+reload; reduced-motion setting (shake/hit-stop/streaks/pulses gated) + focus-visible/blur-after-click/ARIA contrast UI pass; frame-time ring buffer (median/p95). **Verifier round 7: PASS** (40/40 tests; live matrix 24 stages; corrupt/blocked/context-loss/resume all reproduced). Docs: `docs/quality-pass-04-report.md`, `docs/quality-pass-04-playtest-matrix.md`.

## Narrative Pass 01 (branch `narrative-pass-01`, base `91e26f0`)

- **Architecture**: `src/narrative/` (StoryData/NarrativeState/DialogueRunner/CutsceneDirector/NarrativeDirector), `src/actors/` (ActorFactory/NPCManager/EnemyManager), `src/ui/DialogueUI.js`; Game states `dialogue`/`cutscene` with generalized pause (pre-pause state restored); story persists sanitized in `save.story`.
- **Content**: opening storm cutscene, Moss (11 intro dialogue w/ choices, 17 signpost, 35 rescue+glide, 44, 65, 90, 100 cameo), Luma (51 intro, 55 hidden-anchor reveal, 65, 75 guide, 85, 90, 95, 100), Vesper arc (45 nest, 75 confrontation, 90 reconciliation, 100 cameo), scout/bramble enemy FSMs (telegraph→attack→recover, knockback+i-frames, no health system), 17 dialogue trees + 9 cutscenes data-driven.
- **Spider expression**: gaze tracking, idle curiosity, pedipalp sniffing, landing anticipation, checkpoint celebrate, post-swing relax breathing.
- **Verifier round 8: PASS** — fresh-save slice (opening→Moss→scout hit→rescue) and all chapter beats reproduced live; one repair round (gaze aliasing bug, spawn-hint timing, hint queue, stage-50 water) closed with regression tests. Suite 44/44.

## Narrative Pass 01.1 (branch `narrative-pass-01.1`, base `3ae4eea`)

- **Terminal-node fix**: `DialogueRunner._enter()` no longer finishes on `end:true` — terminal lines (22 nodes) now display and stay open until the player advances; effects fire once, `onEnd` once, invalid choices are no-ops. Regression tests pin all of it; live `moss_grove1` close node verified visible pre-advance.
- **Enemy identity fix**: dedupe keyed on authored id (`'scout'`) silently dropped the 2nd scout on stages 21/75/80. Instances now get unique ids (`scout-0`, `scout-1`) seeded per placement; dedupe only rejects exact duplicate placements (kind+platform+offset). NPCManager explicitly skips scout/bramble placements. Stage-load cleanup kills stale dialogue/cutscene state (restart-during-dialogue bug).
- **Tests**: 51/51 (terminal suite, enemy spawn counts 21/75/80, FSM independence, bramble cycle, lifecycle/disposal/no-duplicate-loads, no-spawn-near-start/goal scan). **Verifier: PASS.**

## Narrative Pass 02 (branch `narrative-pass-02`, base `b7e0ea9`)

- **Companion actions** (NPCManager): `setFollow` (flyer glide/walker surface-clamped, rubber-band >14u), `gotoPoint` (queued behind glides), `lookAtPoint`, `react` (perk/flare), `clearAction`; silk-line visual during authored glides. Stage segments: Luma follow (51), Luma goto hidden anchor (55), Vesper lead (90 post-reconciliation).
- **Quests** (`QuestManager` + StoryData.QUESTS): Missing Map fragments (14/23/38 → return 44), Thousand Little Lights (52/56/63/68, reveal→kindle→adds anchor), Broken Nursery Route silk points (92/96/99, strand visuals). Idempotent recording into sanitized `story.quests`; nothing gates the campaign.
- **Forest Memories**: 9 entries w/ hint-only locked cards, title+pause entry points, persisted in `story.memories`, unlocked via flags/cutscenes/dialogues at every story write.
- **Relationships**: variant dialogues by flag (map return/offer, lights return, route return, home variants), finale lines composed conditionally from quest flags; no scores, one canonical ending.
- **Tests**: 56/56 (quest sanitize/idempotent recording, fragment collect-once/no-respawn, light reveal→lit, silk connect+strand, strengthened scout independence). Live: fragment/light/silk flows, Luma follow (moved 1.93u trailing), Vesper lead (2.25u), conditional finale line ("The nursery line holds…").

## Narrative Pass 02.1 (branch `narrative-pass-02.1`, base `97cb859`)

- **Terminal nodes**: `DialogueRunner._enter()` no longer finishes on `end:true` — terminal lines (28 nodes) display and stay open until advance; effects once, `onEnd` once. Live-verified on `moss_grove1` close node.
- **Enemy identity**: dedupe keyed on authored id hid the 2nd scout on 21/75/80. Instances now `${kind}-${index}` (unique patrols/phases), dedupe only exact duplicate placements. Strengthened independence test (engaged scout never perturbs the other's patrol).
- **Quest completion circle broken**: Vesper return selected by `questProgress.complete` (not the flag it writes); completing it sets both flags + memory. Moss/Luma flows audited consistent.
- **Light anchors real**: kindling registers a usable anchor (deduped), restored kindled + anchor on revisit; sleeping/revealed/kindled visuals distinct. Silk strands reconstructed on revisit; fragments stay gone.
- **Companion control**: `NPCManager.update(..., {actionsFrozen, cutsceneOwnedIds})` — actions freeze in dialogue, cutscene owns transforms, resume without jumps; Luma 51 follow starts only after intro; clearAction/stage-change cleanup tested.
- **Disposal**: shared vs owned resources tracked; spy-verified exactly-once disposal, idempotent clear/dispose.
- **Activation rule** (documented): objectives are early discoveries gated on meeting the ally; offer/accept dialogues gate *return* conversations.
- **Verifier: PASS** (60/60 tests; live dual-scout stages, light→anchor attach, vesper return flow, finale variants). Cameo/goal corridor guard added post-verification (finale no longer pre-empts Vesper's return dialogue; cameo offset widened) and live-checked.

## Narrative Pass 03 (branch `narrative-pass-03`, base `630aec7`)

- **Audit-first**: full data recomputation (trees/nodes/flags/placements/quests/memories) + 100-stage continuity matrix generated from live StoryData/LevelData. Deliverables: `docs/NARRATIVE_PASS_03_{BASELINE_AUDIT,CONTINUITY_MATRIX,COMPANION_AUDIT,QUEST_INTEGRITY_REPORT,PACING_AND_DISCOVERY_REPORT,IMPLEMENTATION_PLAN,VERIFICATION_REPORT}.md` + NP02 report addendum.
- **P0 fixes**: stage-35 bramble moved off goal platform (platform 6→2; was silently suppressed by near-goal spawn guard every load); six dead flags eliminated (consumers wired in NarrativeDirector variants, Game finale lines, `the_storm` memory; one dead write removed).
- **P1/P2 (data-only)**: Moss cameos at stages 30/40 (friend variant by `mossFriend`), Vesper watch cameo at 89 closing her 46→74 gap, signpost re-offer variant, Luma guide-hint variant at 85 cameo, `the_storm` opening memory. No new systems, flags additive/back-compatible, no save migration.
- **Tests**: 64/64 (4 new NP03 invariants: no dead flags, every tree reachable, memory conditions satisfiable, enemy placements >3u from start/goal). Build passes. Live-verified 30/35/40/89 beats.
- **Verifier: PASS** (independent data recomputation vs `630aec7`, live dead-flag consumers, protected-system spot checks: terminal nodes, dual scouts, light anchors, silk restore, finale variants, locking, corrupt boot).

## Quality Pass 05 (branch `quality-pass-05`, base `9c544dc`)

- **Sign variety**: `SIGNS` 3→6 unique lines/region (30 new flavour lines, no new canon); fixed sign index ignoring `flowerIndex` (different flowers on a stage now show different lines). `NarrativeDirector` one-line change.
- **Full live load matrix**: all 100 stages loaded via `startStage` in-browser — all reached `playing`, zero exceptions/console errors; enemy + NPC counts match authored placements everywhere (incl. NP03 additions 30/40/89, dual scouts 21/75/80).
- **Tests**: 66/66 (+2 sign invariants). Build passes. Report: `docs/quality-pass-05-report.md`. Stages loaded/counted live, not hand-traversed (QP04 validator still owns reachability).

## Quality Pass 06 (branch `quality-pass-06`, base `43fbd22`)

- **Traversal bot** (real keys/Space events/attachWeb physics): stages 1/10/20/30/40/50/51/60/100 completed end-to-end across all 10 regions (100 → finale → complete); 70/80/90 traversed to final platform (goal ≤2.1u, bot settle limit). Zero exceptions/console errors.
- **Transitions**: 9→10, 29→30, 49→50, 79→80, 99→100 via goal + real Next Stage button click. **Checkpoint/death**: checkpoint touch → kill-plane respawn (0.1u) → stage restart resumes at checkpoint; water hazard respawn (50).
- **Edge cases**: swing attach/release/mid-air reattach; bounce pad vy +12.8 (20); moving-platform ride grounded 14/14 (50); collision drops grounded within 0.4u of tops (10); scout contact grace fires (21).
- **DEFECT FIXED**: Vesper stage-90 lead follow missing on revisit (only set in `_onCutsceneDone`); added shared `_vesperLeadTarget()` + stage-load revisit branch mirroring Luma-51. Live: 0.1u → 6.6u displacement. Luma follow displaced 32.4u during traversal hops.
- **Protocol doc**: `docs/quality-pass-06-playthrough-protocol.md` (human run still pending). Report: `docs/quality-pass-06-report.md`. Tests 66/66, build passes.

## World Design Pass 07 (branch `world-design-pass-07`, base `606d0c7`)

- **Batch A audit**: ground disc was visual-only at minTopY−14 with no collider (falling = kill-plane respawn); anchor trunks were 7.5u mid-air stubs. Doc: `WORLD_DESIGN_PASS_07_BASELINE_AUDIT.md`.
- **Batch B grounded world** (WorldBuilder): ground raised to minTopY−7.5 **with collider** (kind 'ground', appended last preserving collider order); killY now groundY−16 via existing lowest-top math; tree height bands (short/med/tall); anchor trunks extended to ground; silk strands on plank/leaf/porch; 3 hiding leaf piles + 2 rooted stepping logs per stage; recovery bounce pad on the 70 pad-less stages → every stage ≥1 pad.
- **Batch C falling**: landing on ground = normal grounded play (progress preserved); first-landing `groundfall` hint; water/kill-plane hazards unchanged. Live: stage13 fall→walk 16.3u alive; stage50 water still lethal.
- **Batch D/E enemies+stealth** (EnemyManager + Game): bramble `role:'ground'` (±6u ground patrol) on stages 13/27/41/54/63/74/84/94; hidden-in-leaves (grounded+slow+in pile) → detection ×0.35 + telegraph abort; pounce from above → 3s stun + vy≥7 bounce event. Unit + live verified (stage13 charge/stun/hidden).
- **Batch F recovery**: pad launch vy+12.4 ✓, ground→step1 jump ✓, reel-climb to upper airspace ✓; step2→platform final hop **partial** (bot landing precision; documented). **Batch G**: camera y-clamp ≥ groundY+0.5.
- **Tests 71/71** (+5 WD07 incl. LevelManager integration w/ canvas stub). **100-stage live matrix clean** (ground/steps/spots/pad everywhere, 0 console errors). Docs: `docs/WORLD_DESIGN_PASS_07_*.md` ×7.

## World Design Pass 08 (branch `world-design-pass-08`, base `8dc37d6`)

- **Forest detailing** (WorldBuilder, visual-only, seeded): 900 instanced grass tufts + 140 flowers (2 draw calls, no shadows), 10 ground shrubs, 3 fallen logs, 8 rock clusters (8–24 rocks), 6 root arches per stage; litter 170→260, pebbles 36→54. Edge/tree-biased placement keeps routes readable; counts on `runtime.forestDetail`.
- **Tests 72/72** (+1 WD08 detail-set/determinism over stages 1/13/50/100). Build passes. Live: stage-13 ground screenshot with new dressing; spot loads clean, fall-to-ground intact. Report: `docs/WORLD_DESIGN_PASS_08_FOREST_DETAIL_REPORT.md`.

## World Design Pass 09 (branch `world-design-pass-09`, base `f1951c0`)

- **Batch C environmental interaction**: fallen logs (3/stage) + largest rock/cluster (8) promoted to standable `cover` ellipsoid colliders (4–11/stage, appended before ground-last); ground shrubs (10/stage) registered as hiding spots alongside leaf piles; first 2 root arches/stage carry low web anchors (groundY+1.5). Grass/flowers stay visual-only.
- **Batch D/E enemies+stealth**: scout/bramble `investigate` state (last-known → pause → patrol/recover); bramble charge breaks off after 0.6s sustained hiding; bramble patrol/charge respect cover colliders (reverse/stop). Hidden feedback: one-time `hidden` hint on entering concealment.
- **Batch G recovery**: root-arch anchors are low *swing* points (verifier-corrected: pure reel from them gains ≤0.12u — rope-slack detach; earlier +8.8u claim was a harness artifact, withdrawn). Reel-hoist recovery remains the WD07 high-anchor route. Deterministic all-100 recovery validator (jump-chain arithmetic + anchors + pad rule) in tests. Final step2→platform landing hop remains bot-partial (documented).
- **Batch H integration**: Luma follows player down to ground layer (stage 51 live: follow mode, −7.8u descent); quests/camera/save untouched.
- **Tests 79/79** (+7 WD09 incl. scout-investigate timeout + high-anchor reel-hoist physics). Build passes. 100-stage matrix clean (covers/shrubs/arch-anchors/pads everywhere, ground last, 0 errors). Docs: `docs/WORLD_DESIGN_PASS_09_*.md` ×7. Verifier round 1 BLOCK (arch reel claim) → corrected + scout timeout fixed; round 2 code PASS, doc clause fixed. Post-verifier human-standard runs (deterministic fixed-step, real key events, aim-servo shots via `_tryAttachWeb`, human reel cadence): stage 13 full fall→hide→recover→complete loop; stage 51 fall→Luma-follow→recover→goal-approach 1.0u; stage 1 traverse complete.

## World Design Pass 10 (branch `world-design-pass-10`, base `ce07abd`)

- **Batch A/B pounce root cause**: jump arc crosses enemy XZ at apex (feet 1.65u above top) — above the old top+1.15 window, ~0.1s in-window vs patrol drift. Fix: window to top+2.0 / XZ 1.25 (falling-only unchanged). Probe: 2.2u@4.2us now stuns; grounded walk-in still excluded.
- **Batch C/D AI**: LOS-gated detection (occluder AABBs cached at spawn, manual slab test); charge aborts on >3.5u elevation diff; investigate/loss-of-target cycle unit+live verified. Stealth-under-pursuit live on stages 13/27 (timelines in reports).
- **Human-rate encounters**: stage 13 full loop completed incl. pounce-stun mid-charge (f1988) + recovery under pressure; stage 27 pounce miss → clean recovery (scenario 2), hidden=true, goal approach 0.8u. Hazard/persistence/save-load regressions clean.
- **Tests 83/83** (+4 WD10). Build passes. Docs: `docs/WORLD_DESIGN_PASS_10_*.md` ×10. Verifier: round 1 BLOCK (LOS boxes ancestor-local) → fixed via scene-graph refresh → round 2 PASS (0/69 mismatches, live block + clear-line intact).

## HP01 — Human Experience Validation (branch `hp01-human-validation`, base `2658144`, docs only)

- **Outcome: INCONCLUSIVE — no human validation claimed.** Genuine play was attempted through the environment's real input channels and is blocked by tooling, not by the game: `press` taps (no hold API) produce no movement/jump (2s trace flat, `_jumpQueued` never set); pointer lock fails (`WrongDocumentError`) so web-shoot/wheel handlers can't fire; canvas has no accessibility ref for click/drag tools; and no human subject was available for subjective metrics.
- **What was genuinely observed:** normal-load player surface on stages 1/13 (HUD, controls line, readable forest floor from spawn) via screenshots; baseline integrity 83/83 + build verified. No gameplay code changed.
- **Deliverables:** `docs/HP01_*.md` ×5 (report, issue register HP01-001 evaluation-blocker, control/readability audit, matrix, next-milestone rec). Recommendation: accept WD10 as mechanically verified only; run HP02 staffed human playtest (real keyboard/mouse + pointer lock) before any balance/teaching changes.

## HP02 — Playtest Infrastructure (branch `hp02-playtest-infrastructure`, base `2658144`, no gameplay changes)

- **Diagnosis**: HP01 keyboard failure = agent `press` emits code-less tap events (`code:""`) while game handlers check `e.code`; pointer-lock failure = embedded in-app browser document unfocused/no transient activation (`WrongDocumentError`). Game code was never at fault.
- **Infrastructure**: `scripts/playtest.mjs` (`npm run playtest` headed human launch / `playtest:verify` headless checks) — system Chrome + CDP trusted input proven end-to-end: sustained W move ✓, jump ✓, pointer lock ✓ (bringToFront + trusted click), mouse aim ✓, web attach ✓, wheel reel −1.6/tick exact. Fresh temp profile per session (auto-deleted in verify mode); dev server auto-reuse/start. Headless shot-press timing is flaky (~7/10 all-true post-hardening; exit code reports honestly — verifier round 1 caught the original 2/4 presentation + dead cleanup code, both fixed).
- **Protocol/recording docs**: `docs/HP02_*.md` ×6 (diagnostic, environment, 45–90min protocol A–G, recording guide, verification matrix, final delivery). Decision: **READY WITH KNOWN LIMITATIONS** (physical click + OBS recording await the human session).
- **Integrity**: 83/83 tests retained, build passes, zero `src/` diff vs WD10. Started-by-script server path verified via `PLAYTEST_PORT` (node-spawned Vite tree terminated via `taskkill /T`; port down post-run; verifier round 2 PASS on fixes).

## HP03 — First Human Playtest (branch `hp03-first-human-playtest`, base `4590144`, docs only)

- **Outcome: BLOCKED — HUMAN SESSION NOT CONDUCTED.** No human participant is available in the agent execution environment; per HP03 rules no automated traces were substituted and no reactions/timings invented. All mechanics classified BLOCKED/NOT OBSERVED; zero participant observations recorded.
- **Readiness re-verified:** `playtest:verify` all-true on this branch (hold/jump/lock/aim/attach/reel −1.6/tick), tests 83/83, build passes, zero `src/` diff vs WD10.
- **Deliverables:** `docs/HP03_*.md` ×5 (session report + operator checklist appendix, empty-by-design observation register with infrastructure record separated, issue register HP03-001 evaluation-blocker, mechanic evaluation, next-milestone rec: staffed HP03-EXEC session; freeze all tuning until human evidence exists).

## Evidence log
- `npm run build` — passes (Vite, 614 KB JS mostly three.js; chunk-size warning only).
- `npm test` — 9/9 pass (LevelData validity/determinism/stage1/stage100/anchors; rope constraint + pendulum energy; landing collision).
- Browser playtest (in-app Chromium, dev server :5173):
  - Title, HUD, level select (100 grouped), pause (playing→paused) all render and function.
  - Live swing test: jump + web attach → max speed 11.48 m/s → release velocity (0, 7.88, −8.35), z-gained 14.56 in one swing. Physics is real, not animated.
  - Stage 100: teleported to porch — house/window/human/goal flower render; walking onto goal → `completing` → `complete`, localStorage recorded completion + unlock.
  - ~144 FPS measured at title backdrop (rAF count over 2 s).
- Screenshots checked: stage 1 (spider readable after grass fix), stage 51 twilight (fog/ambient floors applied), stage 100 porch.
- Verifier round 1: BLOCK (B1: deferred stage load let old goal re-complete on Next Stage; M1: angleDeg was radians, aim cone dead). Fixed: synchronous load under fade + state guard; angle conversion; favicon; direct Esc pause. Regression test added (10/10 pass).
- Verifier round 2: **PASS** — reproduced Next Stage + Replay flows and aim selection live. Remaining minors: procedural (non-terrain-raycast) foot targets, dev URL hooks bypass unlock guard, FPS figure unverified under software rendering.
- Cheatsheet pass (gamedev-cheatsheet.com, 34 concepts): fixed-timestep accumulator + render interpolation; speed-adaptive substeps + whole-step swept hazard test; acceleration/friction with reverse braking; explicit animation FSM (+climb); trauma screen shake; hit-stop; post-respawn i-frames; camera deadzone; exp-form smoothing + quaternion facing; raycast (THREE.Ray) web aim; normal.y>0.7 walkable; tree LOD w/ hysteresis (time-sliced); butterfly arrive steering; pooled shader particles w/ life curves+drag; spatial-grid broadphase; frame-budget stats + ?debug overlay; static matrix freeze; instanced frustum bounds; far-plane 320/sky 280 + uTime; CSS easeOutBack/easeOutCubic; seeded leaf scatter; terrain-planted feet. N/A: billboarding, A*, combat hitboxes, texture atlas, chunk streaming (whole-stage load/dispose already).
- Verifier round 3 (cheatsheet): **PASS** — all live probes reproduced (FSM, trauma decay, deadzone excess-only, LOD restore, grid locality, freeze animations intact incl. stage-100 head tracking, debug overlay, Next Stage). One minor (swept segment spanned last substep) fixed by manager + re-verified live (−20 m/s water drop caught, grace active).
- Three.js API cheatsheet pass: colliders promoted to real THREE.Box3 (clampPoint/intersectsSphere), renderer.compile + renderLists.dispose + device-max anisotropy on stage load, shadow camera updateProjectionMatrix, positional stereo pan for world sfx, MathUtils.damp smoothing. Zero deprecated API usage. Verifier round 4: **PASS** (all 140 stage-45 maps at anisotropy 8, Box3 kinds/strengths preserved, hazard respawn + Next Stage live). Nits closed by manager: Box3 vectors cloned (no aliasing), panner cleanup window 2.5 s. Deliberately skipped with justification: bloom composer, tree geometry merging (conflicts LOD), AnimationMixer/OrbitControls addons, PMREM env, loaders (zero external assets).
- **QP02 verifier round 5: PASS** — shape collision live (stage-1 log rest y=2.577 vs buried 1.95 baseline; bounce vy=+14.6), camera occlusion pull-in (8.0→5.7), web LOS wiring, single wheel listener (zoom 8→9.2 / reel 14.36→12.76, never both), canonical lighting presets + trunkTint consumed, patterns {chain:53, arc:17, vertical:15, branch:10, gauntlet:5} with stage-1 layout byte-identical, moving-platform ride (spider x-range = platform range, grounded 36/36), finale sequence (walk-to-rest, armR wave −2.05, skip→complete), memory cycle revisit-identical (no leaks), regressions (locking, Next Stage, pause, checkpoint) all pass. Perf caveat: headless software GL inflates render ms (8.7–17.6 ms); physics ≤0.09 ms everywhere. Manager extras after screenshots: finale camera widened, twilight floor lifted, glow caps toned/shrunk and kept off spawn.
