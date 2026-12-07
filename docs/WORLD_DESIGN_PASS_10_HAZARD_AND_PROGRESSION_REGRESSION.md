# WD10 — Hazard & Progression Regression (Batch G)

| Check | Result |
|---|---|
| Ordinary ground landing (soil/grass/leaf piles) | Survive, grounded, progress intact (stage 13/27/51 runs) |
| Water hazard (stage 50) | Still lethal: respawn fired at checkpoint/start ✓ |
| Kill plane (off-disc / below groundY−16) | Respawn at checkpoint ✓ (QP06 flow retained; unit killY<groundY) |
| Quest/fragment/memory/dew persistence | Snapshot of `save.story`+dew+unlocked identical before/after ground fall+walk (stage 13) ✓ |
| Save/load across reload | Story (flags/quests/memories), unlockedStage identical after page reload; stage 13 loads `playing` ✓ |
| No duplicate rewards | Ground interactions write no quest/dew state (code audit: only hints added — `groundfall`/`hidden` persisted, by design) |
| Checkpoints | Touch→respawnPoint updates; restart resumes at checkpoint (WD07/QP06 retained, suite green) |
| Stage completion from ground recovery | Stage 13 completed after ground loop ✓ |

Transient enemy states are never persisted (enemies respawn deterministic
per stage load by design).
