# Narrative Pass 03 — Baseline Audit (Phase 0)

Base: `630aec7` (NP02.1 tip) → branch `narrative-pass-03`. Baseline suite
at branch point: **60/60**, build clean (re-verified before any edits).

## Inventory (counts from live data, audit script)

| System | Count | Source of truth |
|---|---|---|
| Stages | 100 (10 regions × 10) | `LevelData.getStageData` (seeded) |
| Dialogue trees | 28 (84 nodes, 32 terminal, 13 choices) | `StoryData.DIALOGUES` |
| Cutscenes | 9 (opening + 8 chapter beats) | `StoryData.CUTSCENES` + `STAGE_EVENTS` |
| Placements | 23 stages with authored actors/enemies | `StoryData.PLACEMENTS` |
| Quests | 3 (3 fragments / 4 lights / 3 silk points) | `StoryData.QUESTS` |
| Memories | 9 entries (+1 added NP03 = 10) | `StoryData.MEMORIES` |
| Signs | 10 regions × 3 lines (at flowers, every stage) | `StoryData.SIGNS` |
| Story flags written | 16 distinct | trees/cutscenes/Game |
| Enemy placements | 14 stages (scouts 21/26/44/45/55/65/70/75/80, brambles 31/35/60/70/80) | `PLACEMENTS` |

## Architecture map

```
LevelData (seeded stages) ──► LevelManager ──► WorldBuilder (meshes+shape colliders)
        │                                              │
        ▼                                              ▼
StoryData (dialogues/cutscenes/placements/quests) ──► NarrativeDirector ──► DialogueRunner / CutsceneDirector
        ▲                         │                        │
        │                         ▼                        ▼
NarrativeState (save.story) ◄── Game (states: playing/dialogue/cutscene/finale)
        ▲                         │                │
        └──────── GameState ◄─────┴── NPCManager / EnemyManager / QuestManager (fixed-step enemies, per-frame NPC/quest props)
```

**Authoritative owners:** stage geometry = LevelData; story *content* =
StoryData; story *progress* = `save.story` (sanitized by NarrativeState);
quest *world state* = story.quests flags (QuestManager is a pure spawner/
collector over it); companion *transforms* = NPCManager except during
cutscenes (CutsceneDirector owns listed actors).

## Risks found by the audit (evidence)

1. **Stage 35 bramble silently suppressed.** Placement platform 6 is the goal
   platform itself (7 platforms, goal XZ = platform 6 centre) → EnemyManager's
   near-start/goal guard (<3u) skipped it every load. *Fix: moved to platform 2.*
2. **Six dead flags** (written, never read): `mossStreamlands`,
   `lumaGuideHint`, `vesperShownIntent`, `mossMapStarted`, `chapter1_seen`,
   `vesperConfronted`. (`mossRescueReady` is read by Game — audit-script false
   positive; `homecomingDone` is written by Game._finishFinale, outside
   StoryData.) *Fix: wired real consumers or removed the dead write
   (`mossStreamlands` effect removed; others now consumed — see NP03 report).*
3. **Narrative droughts.** 67/100 stages have no authored NPC/enemy/cutscene/
   quest beat (signs only). Longest runs: 41–43, 46–49, 57–59, 86–88. Region
   finales 30/40 had no character beat. *Fix: Moss cameos at 30 & 40, Vesper
   watch at 89 (data-only placements + short trees).*
4. **Quest activation ambiguity.** Fragments/lights spawned on
   meet-flags (`metMoss`/`lumaFriend`) while offer/accept flags existed but
   gated nothing. *Resolved as documented early-discovery model; the
   `mossMapStarted` flag is now consumed by the signpost re-offer variant.*

No unreachable dialogues, no orphan cutscenes, no missing node references,
no out-of-range placements were found in the data (audit script + suite).
