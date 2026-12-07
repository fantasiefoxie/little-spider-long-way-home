# Narrative Pass 03 — Quest Integrity Report

Method: traced every quest's state machine from StoryData definitions
through QuestManager spawn/collect/restore and the save layer; verified
persistence boundaries in-browser. Baseline defects from NP02 are noted
as already-fixed history where relevant.

## Dependency graph

```
metMoss ──► mossMap fragments (14/23/38) ──► mossMapComplete ──► memory:map_complete
   ▲                 │                              │
   └─ moss_grove1 ───┘ (offer dialogue)             └─► finale moss variant line
mossFriend (rescue 35) ──► memory:moss_rescue

lumaFriend ──► lumaLights (52/56/63/68) ──► lumaLightsComplete ──► memory:luma_lights
   ▲                    │
   └─ luma_intro51 ─────┘ (choice or cutscene-skip fallback sets lumaFriend)
lumaGuideHint ──► 85 cameo variant (guide tree if lights missing)

vesperUnderstood (45 choice) ──► memory:vesper_nest
vesperReconciled (90 cutscene) ──► vesperRoute silk (92/96/99) ──► progress.complete
        │                                                              │
        └────────────► quest unlocked                         return dialogue (100 cameo)
                                                              ├─► vesperRouteComplete + Seen
                                                              ├─► memory:nursery_route
                                                              └─► finale nursery line
```

No cycles remain (the NP02 Vesper circle — selector requiring the flag its
own dialogue writes — was fixed in NP02.1 by selecting on quest progress).

## Per-quest state machines

**Moss — The Missing Map**
`inactive → (metMoss) available → fragments 0..3 → return dialogue (44,
variant-gated on progress) → complete`. Fragments spawn only after the
giver is met (early-discovery model, COMPANION_DESIGN). Collection is
idempotent (`recordObjective` dedupes; collected props never respawn).
Return requires all 3; partial progress shows the generic streamlands tree.
No softlock: return dialogue is re-enterable, fragments persist per-stage.

**Luma — A Thousand Little Lights**
`inactive → (lumaFriend) available → per-light sleeping→revealed→kindled`.
Reveal is proximity-only and *not* persisted (by design: re-entering shows
sleeping again until approached — verified NP02.1). Kindling is permanent:
visual restored kindled + usable anchor re-registered (deduped) on revisit.
All 4 lit → return variant at 85 (or finale line). Anchors are additive
bonuses; the stage is completable without any of them (QP04 validator).

**Vesper — The Broken Nursery Route**
`inactive → (vesperReconciled) available → silk 0..3 → progress.complete →
return dialogue at 100 cameo → both flags → memory + finale line`.
NP02.1 broke the circular gate; NP03 widened the cameo corridor (offset
3.2/−2.2 from porch centre) and guards the goal trigger while the return
is pending, so story order can't be bypassed by touching the goal from the
wrong side. Restored strands rebuild from saved progress on revisit.

## Save/load boundaries tested

| Boundary | Result |
|---|---|
| Before meeting giver | objectives don't spawn (fresh-save scan) |
| Mid-quest refresh | fragment/light/silk records intact; collected stay gone |
| After objective, before return | progress complete preserved; return variant still offered |
| After return dialogue | both flags set once (`recordObjective` + effect-once semantics); re-interact → homecoming variant, no duplicate memory |
| Corrupt story section | sanitizes to defaults, campaign progress (unlocked/dew/checkpoints) preserved |
| Old (pre-NP02) save | gains empty quests/memories; story defaults safe |

## Defects found & fixed in NP03

1. Stage-35 bramble placed on the goal platform → silently suppressed by
   the spawn guard forever. Moved to platform 2 (present in the rescue
   stage, >3u from start/goal).
2. Six dead flags — five wired to real consumers (memories, dialogue
   variants, finale lines), one dead write removed (`mossStreamlands`).
3. Unreferenced dialogue risk — none found after NP01/02 routing;
   `luma_canopy75` is now routed via role `canopy` (was authored but
   unreferenced until NP02.1's role split; confirmed reachable).
4. Vesper cameo/goal corridor — see above.

No progression softlocks remain known; every quest objective is reachable
under the QP04 movement model (platform indices verified against live
stage data in the integrity suite).
