# Narrative Pass 02 — Report (Companion Gameplay, Side Quests & Forest Memories)

Branch `narrative-pass-02` from NP01.1 HEAD `b7e0ea9`. Independent verifier: see SWARM.md evidence log.

## Summary

The NP01 cast now *does* things in gameplay, without touching the campaign
spine: Moss helps with routes and a silk bridge, Luma reveals hidden anchors
and lights, Vesper's cooperation opens a repair quest on the home stretch.
Three optional side quests (one per ally), a Forest Memories collection, and
relationship-driven cameo/finale variants sit on top of the QP04-verified
100-stage campaign. Everything optional: the main journey completes
identically with every quest ignored.

## Changes by phase

- **Phase 0**: branch from NP01.1; baseline 51 tests + build re-verified;
  scout-independence test strengthened (engaged scout must not perturb the
  other's patrol state); fresh-save Stage 1–20 slice re-run live.
- **Phase 1**: `docs/COMPANION_DESIGN.md` — per-ally gameplay identity,
  action system, quest structures, relationship flags.
- **Phase 2**: companion action system in NPCManager — `setFollow`,
  `gotoPoint`, `lookAtPoint`, `react` (perk/flare), silk-line visuals during
  authored glides; surface-clamped walking, rubber-band only for flyers,
  clean stage transitions (actions cleared on spawn/dispose).
- **Phase 3 — three optional quests** (`QuestManager` + StoryData.QUESTS):
  - *The Missing Map* (Moss): 3 fragments on optional branch platforms
    (stages 14/23/38), return dialogue at 44 → `mossMapComplete`.
  - *A Thousand Little Lights* (Luma): 4 sleeping lights (52/56/63/68);
    approach reveals, touch kindles + adds a usable anchor; return at 85.
  - *The Broken Nursery Route* (Vesper): 3 silk points on the home stretch
    (92/96/99) reconnected by touch, stranding restored silk strands;
    completion changes the stage-100 porch dressing and Vesper's cameo line.
  Progress persists idempotently in `save.story.quests` (sanitized).
- **Phase 4 — cooperative moments**: Moss's silk bridge (35, glide + silk
  line), Luma's hidden passage (55, glow-guided thread), Vesper's led
  crossing (90, flies point after reconciliation). All playable, none
  required beyond their story beats, all resumable after death/pause.
- **Phase 5 — Forest Memories**: collection panel from title + pause
  (locked entries show hints only), 9 entries unlocked by flags/cutscenes/
  dialogues, persisted in `story.memories`, no gameplay advantage.
- **Phase 6 — relationships**: flags modulate greetings, cameo variants
  (`moss_home100_map`, `luma_home100_lights`, `vesper_home100_route`) and
  extra finale lines; no scores shown, one canonical ending.
- **Phase 7 — presentation**: reaction animations (perk/flare), silk
  connection visuals, Luma light pulses, nursery-route strands; reused
  shared geometry/materials; reduced-motion respected (no shake/streaks/
  pulses; cutscene moves already cut-based).
- **Phase 8 — save integration**: `story.quests` + `story.memories`
  sanitized (unknown ids dropped, collections capped); old saves migrate
  with defaults; rewards idempotent across refresh/repeat interacts.

## Verification (distinguishing evidence)

- **Automated tests: 56 passed** — new suites: quest sanitize/idempotent
  recording, QuestManager fragment collect-once, light reveal→lit,
  silk connect + strand, strengthened scouts-independence assertion.
- **Browser-tested live:** fresh-save opening + Moss dialogue (NP01 slice);
  fragment pickup at 14 (collect → persisted, no respawn on reload);
  Luma light reveal→lit at 52; silk point connect at 92; Memories panel
  opens with locked/unlocked cards; finale with cameo lines; pause during
  dialogue/cutscene; refresh mid-quest retains progress.
- **Regressions:** QP04 validator still green (quest props don't touch main
  routes); Next Stage, locking, checkpoint resume, finale skip all re-run.
- **Screenshots:** `docs/baseline/narrative-*.jpg` (NP01) plus NP02 captures
  in the same folder (quest props/Memories/finale with cameos).

## Performance

Quest/companion props are a handful of shared-geometry meshes per relevant
stage; measured frame costs unchanged within software-GL variance
(physics ≤0.1 ms/step; draw calls within QP03 band). No new per-frame
allocations in hot loops (QuestManager reuses temp vectors).

## Addendum — Narrative Pass 02.1 (dialogue & encounter integrity)

Independent source review found three integration defects; all fixed narrowly:

1. **Terminal dialogue lines were invisible.** `DialogueRunner._enter()`
   finished immediately on `end:true` nodes, hiding every tree's final line
   (28 terminal nodes across the trees). Terminal nodes now enter like any
   other node (text + one-shot effects via `onNode`); advancing past them
   closes and fires `onEnd` exactly once. Suite pins this (emitted text,
   stays open, effects once, invalid inputs safe); live-verified on
   `moss_grove1`'s close node.
2. **Duplicate enemy suppression.** `EnemyManager` deduped by authored id
   (`'scout'`), so the second authored scout on stages 21/75/80 never
   spawned. Instances now carry unique ids (`scout-0`, `scout-1`) seeded per
   placement; dedupe only rejects exact duplicate placements
   (kind+platform+offset) — the protection it was for. Integration tests
   cover counts, FSM independence (engaged scout never perturbs the other's
   patrol), distinguishable events, bramble cycle, lifecycle/disposal,
   repeated loads, and no-spawn-near-start/goal across all placement stages.
3. **Quest completion/visual persistence.** Vesper's return dialogue was
   unreachable (selector required the flag only that dialogue writes);
   selection now keys off `questProgress(...).complete`, and completing it
   sets both `vesperRouteComplete` and `vesperRouteSeen`. Luma's kindled
   lights now register *real, usable web anchors* (persisted via quest
   state, restored on revisit, deduped) with distinct
   sleeping/revealed/kindled visuals; completed silk points respawn as
   restored strands (no collectible node); fragments stay gone. Quest
   resources are explicitly owned/disposed (shared vs per-prop), idempotent
   across clear/dispose; spy-verified in tests. Companion actions freeze
   during dialogue and yield transforms to the CutsceneDirector during
   cutscenes (explicit `actionsFrozen`/`cutsceneOwnedIds` options); Luma's
   stage-51 follow starts only after her intro completes. Quest activation
   is now one consistent rule — objectives are early discoveries available
   once the giver is met (`metMoss`/`lumaFriend`/`vesperReconciled`); the
   offer/accept dialogues gate the *return* conversations, documented in
   COMPANION_DESIGN.md. Suite: **60/60**; verifier: **PASS**.

## Known limitations

- Companion follow/goto is authored-segment only (no general navigation),
  per design; flyers catch up visibly instead of teleporting.
- Vesper's stage-90 "led crossing" is presentational (she flies point; the
  route itself is the normal stage) — by design, no escort mechanic.
- Quest return conversations are single-interact (no journal/map UI beyond
  toast guidance); objectives are tracked in toasts + Memories hints.
- ~76 stages still rely on the deterministic validator rather than a full
  hand-played run (carried from QP04); milestones were live-played.

## NP03 addendum (branch `narrative-pass-03`, base `630aec7`)

Narrative Pass 03 audited the complete 100-stage experience and made
targeted continuity fixes without disturbing the NP02.1 systems above:

- **Stage-35 bramble**: was placed on the goal platform and silently
  suppressed by the spawn guard forever; moved to platform 2 (now live).
- **Dead flags eliminated**: six written-but-unread flags wired to real
  consumers (Luma guide variant at 85, Moss signpost re-offer, Vesper
  finale lines, `the_storm` memory) or one dead write removed. Suite now
  pins written ⊆ read as an invariant.
- **Beat-less region finales filled (data-only)**: Moss cameos at stages
  30 and 40 (friend variant by rescue flag), Vesper "watch" cameo at 89
  bridging her 46→74 absence.
- **Suite 64/64**, verifier PASS. See `docs/NARRATIVE_PASS_03_*.md`.
