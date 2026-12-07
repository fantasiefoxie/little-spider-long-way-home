# HP03 — Next Milestone Recommendation

## Decision
**HP03 — BLOCKED: HUMAN SESSION NOT CONDUCTED.** 0 participants,
0 minutes played, 0 recordings. No mechanic passes or fails on human
evidence, because no human evidence exists yet.

## Recommended next milestone
**HP03-EXEC — Staffed human playtest session** (execution-only, no
development): one participant, physical keyboard+mouse, headed Chrome
via `npm run playtest`, HP02 protocol (unassisted phase → structured
A–G → neutral debrief), OBS recording + worksheet per the HP03 session
report appendix. Estimated facilitator effort: one 45–90 minute session
plus write-up. Every HP03 deliverable has a ready-made slot for its data.

## What must explicitly remain unchanged until then
- Pounce window, detection/LOS parameters, stealth radii, enemy FSMs,
  camera, controls, difficulty — no tuning without human evidence.
- WD10 acceptance status remains: *mechanically verified, human
  experience unvalidated.*

## After HP03-EXEC
Only evidence-backed BLOCK findings (per HP03 §8 format: repro steps,
expected vs actual experience, root-cause hypothesis, correction,
regression tests) should open a corrective milestone. Hypotheses
carried from HP01 (pounce readability, shrub discoverability, stage-51
pacing) are questions for that session, not backlog items.

## Infrastructure note
No further infrastructure work is required before the session: launch,
input channels, recording procedure and protocol are all proven/
documented in HP02 and re-verified at HP03 start (all-true harness run,
83/83 tests, build passing, zero `src/` diff).
