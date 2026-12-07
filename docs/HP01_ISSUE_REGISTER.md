# HP01 — Issue Register

Classification per HP01 §8. One evaluation-blocking issue; **no gameplay
defects were found or claimed** (gameplay was not exercisable — see
HP01-001). WD10-carried partials are listed separately and are *not*
HP01 findings.

## HP01-001 — Genuine play input unavailable in evaluation environment
- **Severity:** P0 (evaluation blocker, not a game defect)
- **Status:** BLOCK (evaluation), scenarios INCONCLUSIVE
- **Reproduction:**
  1. Load `http://localhost:5173/?autoplay=1&stage=1` in the agent
     in-app browser (normal rAF, no patches).
  2. `browser.press {key:"w"}` ×4 → spider position unchanged.
  3. `browser.press {key:"Space"}` → 2s trace flat (y=2.6, vy=0,
     `_jumpQueued` never true): key events do not reach the game in
     usable form/duration.
  4. `canvas.requestPointerLock()` from script →
     `WrongDocumentError: The root document of this element is not
     valid for pointer lock.` — the game's web-shot (mousedown) and
     reel (wheel) handlers require pointer lock and silently return
     without it.
  5. Accessibility snapshot exposes no clickable ref for `<canvas>`;
     no coordinate-mouse tool exists in the browser toolset.
- **Expected:** keyboard/mouse play as a human would (held keys,
  aimed shots) at normal frame scheduling.
- **Actual:** no movement, no jump, no web attachment achievable.
- **Likely root cause:** tap-only key tool (no hold) + embedded-browser
  pointer-lock restriction + ref-based mouse tools only.
- **Recommended correction (process, not code):** run HP01 with a human
  tester on a real desktop browser/keyboard/mouse (pointer lock
  functional), following `docs/quality-pass-06-playthrough-protocol.md`
  plus HP01 scenarios A–G. No game change is justified by this issue.
- **Regression evidence required:** completed scenario matrix from that
  session (attempts, outcomes, verbatim observations).

## Carried partials (from WD10, NOT HP01 findings — require human confirmation)
- HP01-C1: Pounce readability for first-time players (visual timing
  window vs jump-arc geometry) — hypothesis only; WD10 probed physics,
  not perception. → Confirm in human session (scenario A).
- HP01-C2: Shrub concealment discoverability (would a player find and
  trust shrubs without instructions?) — hypothesis only. → Scenario C/E.
- HP01-C3: Stage-51 full completion at human rates (bot reached 1.0u of
  goal in budget) — completion itself is not in doubt for a human;
  pacing/feel unverified. → Scenario G.

No other issues are recorded, because no other claims can be made:
zero genuine-play attempts were possible beyond input-channel tests.
