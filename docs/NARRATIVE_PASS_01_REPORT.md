# Narrative Pass 01 — Report

Branch `narrative-pass-01` from `91e26f0` (QP04). Independent verifier: **PASS**.

## What was built

A complete narrative layer over the existing platformer, in the mandated
order (bible → architecture → vertical slice → cast/enemies → remaining
chapters → finale → regression):

- **Canon & bible** (`docs/NARRATIVE_BIBLE.md`): storm separation premise,
  theme *"Home is the place you return to, but the journey teaches you what
  makes it home"*, ten chapter beats, character profiles (spider/Moss/Luma/
  Vesper), enemy motivations, dialogue voices, cutscene list, trigger map.
- **Architecture** (`src/narrative/`, `src/actors/`, `src/ui/DialogueUI.js`):
  - `StoryData.js` — all content data-driven: 17 dialogue trees (hub choices,
    flags, conditional paths), 9 cutscenes, authored placements for every
    encounter stage, region signs converted from the old LORE toasts.
  - `NarrativeState.js` — versioned `story` save section with strict
    sanitization (unknown ids dropped, collections capped), back-compatible.
  - `DialogueRunner.js` — pure tree walker (choices, one-shot effects).
  - `CutsceneDirector.js` — beat-based camera/actor/line/flag sequencing,
    smoothstep glides (hard cuts under reduced motion), skip applies all flags.
  - `NarrativeDirector.js` — stage-entry events, interaction priority
    (NPC > sign > flower hints), Luma's hidden-anchor discovery, persistence.
  - `ActorFactory.js` — procedural Moss (moss-tufted beetle), Luma (glowing
    firefly), Vesper + scouts (striped wasps), bramble guards (thorn-backed
    beetles), all shared-geometry storybook builds.
  - `NPCManager.js` / `EnemyManager.js` — fixed-step FSMs: scout
    patrol→detect→telegraph→dive→recover; bramble patrol→crouch→charge→
    dizzy recover; contact = knockback + i-frames (never death).
- **Vertical slice (stages 1–20, fresh-save playable):** opening storm
  cutscene (~21s, skippable), Moss intro (cutscene + hub-choice dialogue),
  first scout cameo with telegraphed dive at stage 18.
- **Full campaign beats:** first pursuit (21), Moss rescue with silk-bridge
  glide (35), flooded nest (45), Luma intro + hidden anchor (51/55),
  Old Roots three-way dialogue (65), Vesper confrontation (75),
  reconciliation (90), final approach (95), expanded homecoming (100) with
  ally cameos on the porch and timed dialogue lines over the QP02 finale.
- **Spider expression:** head-gaze tracking (dew/goals/NPC speakers), idle
  curiosity wander + downward glances, pedipalp sniffing, landing
  anticipation, checkpoint celebration, post-swing relaxation breathing.
- **Audio:** region crossfades on the music bus, regional wind/water/
  cricket/clock-tick soundscapes, storm/warning/hit cues, finale quieting.

## Verification (distinguishing evidence types)

- **Automated tests:** 44/44 pass, including new suites for DialogueRunner
  state transitions, story sanitization/migration, and full StoryData
  integrity (every node reference, NPC-dialogue target, cutscene beat and
  placement resolves). Production build passes.
- **Browser-tested live (fresh save, full slice):** opening trigger/skip/
  flag persistence; Moss intro dialogue open→hub→choice→close with
  `completedDialogues` + `metMoss` persisted across reload; scout FSM
  patrol→telegraph→dive→knockback (vz −12.4 sampled) with i-frames and
  recovery (no death); Moss rescue glide + friendship flags; flooded-nest,
  Luma intro, hidden anchor (+1 anchor, flag), Vesper confrontation +
  reconciliation flags, finale cameos/lines/skip→complete with save intact.
- **Regressions:** Next-Stage click flow, fresh-save locking (99 locked),
  pause-in-dialogue/cutscene freeze-and-resume, checkpoint resume across
  refresh, moving-platform sync (diff 0.000), corrupt-save boot — all pass.
- **Screenshots:** `docs/baseline/narrative-{dialogue,opening,vesper}.jpg`
  (canvas captures; the DOM dialogue panel itself was verified via DOM state
  in-browser — panel visibility/speaker/text sampled live).
- **Not claimed:** a full hand-played 100-stage narrative run. Stages are
  covered by the QP04 deterministic traversal validator (still green) plus
  live checks at every story beat stage listed above.

## Performance

Settled in `playing` (software GL in both harnesses — environment-bound):
medians 45–48 ms in the verifier's long headless session vs 12–20 ms in the
manager's in-app session; physics ≤0.33 ms/step either way. Draw calls
317–771, triangles 67k–142k (stage 100 cameo actors push tris slightly over
the ART_DIRECTION ~120k guide — camera/sample dependent). Memory across a
7-load stage cycle is revisit-identical (no leaks from actor spawns).

## Addendum — Narrative Pass 01.1 (dialogue & encounter integrity)

Two defects found by audit after NP01, fixed narrowly (no new content/systems):

1. **Terminal dialogue lines were invisible.** `DialogueRunner._enter()`
   finished the dialogue immediately on entering an `end:true` node, so the
   final line of every tree (22 nodes) was set on the panel and instantly
   hidden. The runner now enters terminal nodes like any other (text +
   effects-once via `onNode`); the next advance closes and fires `onEnd`
   exactly once. Regression tests pin: terminal text emitted, dialogue stays
   open, effects fire once, repeated advance/choose cannot corrupt state;
   live check on `moss_grove1` shows the `close` node visible in `dialogue`
   state before the closing advance.
2. **Duplicate enemy suppression.** `EnemyManager` deduped by authored id
   (`'scout'`), so the second authored scout on stages 21/75/80 never
   spawned. Instances now carry unique ids (`scout-0`, `scout-1`, …) seeded
   deterministically per placement, while dedupe still rejects *exact*
   duplicate placements (same kind+platform+offset) — the protection it was
   for. New integration tests cover spawn counts (21/75/80 = 2 scouts),
   independent FSMs (telegraph one scout, other patrols), distinguishable
   events, bramble patrol→telegraph→charge→recover, lifecycle/disposal,
   repeated-load stability, and the no-spawn-near-start/goal invariant
   across every placement stage. Live: stage 21 shows `scout-0`/`scout-1`
   patrolling independently; stage 75 spawns 2 scouts + Vesper.

Also: NPCManager now explicitly skips scout/bramble placements (owned by
EnemyManager), Luma's stage-75 canopy dialogue is routed to its authored
tree (`luma:canopy`), and a stale dialogue/cutscene can no longer survive a
stage load (restart-during-dialogue cleanup in `_loadStage`).

Suite: **51/51**, build clean. Independent verifier: **PASS** (reproduced
terminal visibility, dual-scout spawns/FSM independence, dialogue pause/
resume, finale cameos, and all regressions live).

## Known limitations

- Cutscene camera framing is anchor-relative and approximate by design;
  all scenes trigger, frame their subjects, and skip/restore correctly.
- Vesper's stage-75 "pursuit" is presence + dialogue choreography while
  scouts provide the mechanical threat — deliberate (no boss fight).
- Bramble/scout placements are authored per stage; later-region density is
  by design lighter around the home stretch (91–100 enemy-free).
- Enemy contact uses the existing grace window; no health system (by design).
- Dialogue evidence in this pass is DOM-state based (canvas captures cannot
  include the DOM panel); panel visuals follow the QP04 storybook CSS.
