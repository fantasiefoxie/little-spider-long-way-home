# HP01 — Human Playthrough Report

Branch `hp01-human-validation` from `2658144` (WD10). Baseline verified:
83/83 tests, production build passing, working tree clean at start.
**No gameplay code was modified in this pass.**

## Executive summary — INCONCLUSIVE (no human validation claimed)
HP01 set out to evaluate WD10's forest-floor systems through genuine
human play: normal keyboard/mouse input, normal frame scheduling, no
stepping, no servo aiming, no scripted outcomes.

**That evaluation could not be performed in this environment, and this
report does not pretend otherwise.** The available agent browser tooling
cannot deliver genuine play input for this game:

1. **Keyboard:** the `press` tool (tap-only, no hold) produced *zero*
   effect on the game across repeated tests — `w` taps caused no
   movement; a Space press produced no jump over a 2s velocity trace
   (flat y=2.6, vy=0, `_jumpQueued` never set). Events do not reach the
   game's window keydown handler in usable form/duration.
2. **Mouse/aiming:** there is no coordinate-mouse tool; `click`/`drag`/
   `hover` operate on accessibility refs, and the game's `<canvas>`
   has no ref in the accessibility snapshot. Pointer lock (required by
   the game's web-shoot/wheel handlers) fails with
   `WrongDocumentError` when requested from script in this embedded
   browser.
3. **No human subject:** the evaluator is an AI agent. Subjective
   metrics (readability, fairness, frustration, enjoyment, confidence)
   require a human player; none was available.

Per HP01 §11, scenarios are therefore classified **INCONCLUSIVE**, with
the attempts and blockers documented below. Nothing was substituted:
no fixed-step simulation, servo aiming, teleports, or scripted outcomes
were used as play evidence in this pass.

## What was genuinely observed (Record A — player-facing surface)
From normal, unpatched page loads with screenshots (stages 1 and 13):
- Loads reach `playing` cleanly; HUD shows stage name/region, dew count,
  mute control.
- A persistent controls line is visible: "WASD move · Space jump ·
  Hold LMB to swing · Shift boost · E interact" — basic discoverability
  surface present (whether a first-time player *understands* pounce/
  hiding from this is a human question — INCONCLUSIVE).
- Stage 13 spawn view: mushroom platform, fallen log and shrub dressing
  below, grass/flowers readable at ground level; the ground layer reads
  as a real place from the spawn camera.
- No console errors on normal loads.

No scenario (A–G) could be *played* through genuine input; see matrix.

## Record B — engineering evidence (prior passes, not human validation)
WD09/WD10 established mechanically (fixed-step human-rate driver +
verifier reproduction): ground survival, shrub concealment vs active
pursuit, investigate/lose-target cycles, pounce window geometry,
recovery under pressure, companion descent. These prove the systems
**work**; they say nothing about whether a human finds them readable,
fair, or fun. HP01 neither confirms nor contradicts them.

## Scenario outcomes
All seven scenarios (A first-contact confrontation, B failed-attack
recovery, C stealth escape, D vertical escape, E environmental
navigation, F recovery under pressure, G companion integration):
**INCONCLUSIVE — not attempted through genuine human input (tooling/
subject unavailable).** Attempts made and their exact failure modes are
recorded in `HP01_HUMAN_PLAYTHROUGH_MATRIX.md` and the issue register.

## Bottom line
WD10 should be accepted as **mechanically verified**, not as
human-validated. The forest floor may well be delightful or frustrating
at the keyboard — HP01 provides no evidence either way, and inventing
some would be worse than none. See the next-milestone recommendation.
