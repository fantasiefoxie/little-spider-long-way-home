# HP01 — Next Milestone Recommendation

## Should WD10 be accepted as-is?
**Accept WD10 as mechanically verified; do not accept it as
human-validated.** HP01 found no gameplay defects — because no gameplay
could be exercised. Absence of evidence here is tooling absence, not a
game pass.

## Required corrective work
None justified by HP01 evidence. Specifically: **do not widen the pounce
window, do not retune detection, do not add tutorials** on the basis of
this pass — there is no human evidence for any of those changes, and
WD10's geometry work should not be second-guessed without it.

## Required next step (the actual HP01 completion path)
A staffed human playtest session:
- **Setup:** real desktop browser (pointer lock functional), physical
  keyboard+mouse, fresh save, normal frame scheduling, screen recording
  if possible. 45–90 minutes covers scenarios A–G.
- **Protocol:** `docs/quality-pass-06-playthrough-protocol.md` plus
  HP01 scenarios A–G verbatim, with per-scenario prompts:
  - A: "Pounce the bramble. Say out loud when you think you should jump
    and why it did/didn't work."
  - C: "Get spotted, break away, hide. Tell us when you felt unseen."
  - D/F: "Get chased on the ground. Get back up. What did you try first?"
  - G: "Watch Luma when you fall. Anything odd?"
- **Record:** attempts/deaths per scenario, verbatim confusion moments,
  hesitation points — then classify PASS / PASS WITH OBSERVATION /
  BLOCK per HP01 §8 and only then open a corrective milestone.

## Optional improvements (hypotheses — confirm or refute in that session)
1. Pounce readability: a subtle falling-phase cue (stretch/squash or
   web glint) *if* players consistently mistime the arc.
2. Shrub discoverability: leaf-pile vs shrub affordance parity check.
3. First-fall framing: camera hint when the player first lands on the
   forest floor (if players don't realise ground is safe).

## Proposed next milestone
**HP02 — Staffed Human Playtest** (evaluation-only, same deliverables),
followed only if BLOCK findings emerge by a scoped corrective pass.
Until HP02 runs, the honest project status is: *forest-floor systems
mechanically complete and simulation-verified; human experience
unvalidated.*
