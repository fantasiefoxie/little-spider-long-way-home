# Quality Pass 06 — Full-Game Human Playthrough Protocol

Purpose: the one verification no bot or validator can replace — a human
playing Little Spider start-to-finish on a fresh save, exercising real
input, real pacing, and real first-impressions. Estimated 2.5–4 hours.

## Setup
- Fresh browser profile (or clear `little-spider-save-v1` in localStorage).
- `npm run dev -- --port 5173 --strictPort`, open `http://localhost:5173/`.
- Note OS/browser, window size, and whether pointer lock engaged cleanly.
- Keep this log per region; do not reload mid-region except to test resume.

## Per-region checklist (repeat for regions 1–10, stages ×10)

Traverse each stage yourself (no stage-select teleports except when
testing resume). At each stage, record:
- [ ] Stage loads, spider controllable within 1 s, no console errors (F12).
- [ ] Swing attaches on first drag/aim attempt; release feels predictable.
- [ ] Signs (E at flowers) readable; note any verbatim repeat of a line
      you saw this region.
- [ ] Checkpoints: touch one, fall off deliberately, confirm respawn at
      the checkpoint (not stage start).
- [ ] Deaths/water: fall into hazard/water, confirm respawn + i-frames.
- [ ] Optional beats taken at least once: talk to every NPC met, take
      every dialogue choice branch at least across the run, kindle the
      4 lights, collect 3 fragments, reconnect 3 silk strands.
- [ ] Companion behaviour while traversing: Luma follows without
      jitter/teleport pops; Vesper lead at 90 reads as guidance, not a race.
- [ ] Frame feel: any slide-show moments, camera clip-throughs, or
      physics tunnelling (falling through a platform edge).

Region finales (10/20/…/90): note whether the region's closing beat
(Moss at 30/40, Vesper watch at 89, reconciliation at 90) actually fired.

## Milestone checks
- [ ] Stage 11: Moss intro dialogue; advance through the close line
      (terminal node must stay visible until you press advance).
- [ ] Stage 35: rescue glide; bramble present on the route.
- [ ] Stage 51 → 55: Luma intro (follow starts after), hidden anchor reveal.
- [ ] Stage 75: confrontation choices (try both across two runs if time).
- [ ] Stage 90: reconciliation; Vesper leads; no goal-trigger pre-emption.
- [ ] Stage 100: finale plays, cameo lines match your quest state
      (nursery line only if all 3 silk strands done), skip works.

## Save/resume checks (do at least twice, e.g. after stages 35 and 90)
- [ ] Hard-refresh mid-stage: resume restores checkpoint/stage correctly.
- [ ] Complete a quest objective, refresh: fragment/light/silk stays done.
- [ ] Corrupt-save sanity (optional): set `little-spider-save-v1` to garbage,
      reload — game boots to a sane state, progress is yours to lose.

## Bug log template
```
Stage: __  Region: __  Time: __
What I did: __
Expected: __
Observed: __ (screenshot/clip timestamp if any)
Severity guess: blocker / major / minor / nit
```

## Pass criteria
- All 10 regions completed on the fresh save with no blocker.
- No progression softlock; every death recovers via respawn/checkpoint.
- Companion segments (51 follow, 55 reveal, 90 lead) behave at human speed.
- Any finding gets a stage number + reproduction steps before it is coded.
