# World Design Pass 09 — Verification Report

Branch `world-design-pass-09`, base `f1951c0` (WD08).

## Automated
- `npm test` → **79 passed** (72 baseline + 7 WD09: runtime cover/shrub/
  arch-anchor presence + ground-last order; investigate→patrol cycle;
  charge break-off on sustained hiding; cover-blocked patrol; all-100
  analytic recovery validator; scout-investigate timeout; high-anchor
  reel-hoist physics).
- `npm run build` → passes.

## Live (dev :5173, manual frame-pumping where rAF was throttled)
| Check | Result |
|---|---|
| Fall survives, walks ground (stage 13) | ✓ (WD07 retained) |
| Stand on fallen-log cover | ✓ landed exactly at log top (−3.5) |
| Shrub hiding | ✓ `_isPlayerHidden()` true in shrub spot |
| Bramble telegraph → pursuit broken by hiding | ✓ charge→recover→patrol observed live |
| Investigate state | ✓ unit-proven (live sequence reached charge before hiding registered; states consistent) |
| Pounce-stun + bounce | ✓ stunned, vy 7.0 |
| Arch-anchor reel-climb | ✗ **withdrawn** — verifier showed ≤0.12u pure-reel rise (rope-slack detach); arch anchors are swing points, reel-hoist stays with high anchors (WD07). See recovery report correction |
| Luma follows to ground layer (stage 51) | ✓ follow mode, descended 7.8u |
| Water hazard lethal (stage 50) | ✓ retained |
| 100-stage matrix | ✓ 100/100 playing; covers 4–11/stage; shrubHides=10; arch anchors ≥2; ground last; 0 console errors |

Method note: the in-app tab's rAF was severely throttled this session
(sim≈frozen at times); live checks used manual `_loop()` pumping with
forced-airborne drops after `reset()` (reset leaves `grounded` stale —
harness detail, not a game bug). Teleport-assisted drops were used for
setup only; all movement/FSM/climb behaviour exercised was live code.

## Human-standard simulation (post-verifier follow-up)
A deterministic fixed-step driver (rAF stopped, 1/60 clock, rasterisation
stubbed while pumping) played with human-rate inputs only: real
KeyboardEvents, turn-rate-limited camera (≤2.6 rad/s), aim-servo shots
through the game's own `_tryAttachWeb()` (aim sign/gain calibrated
in-engine), reel at wheel cadence (1.6u per 350ms), no teleports/resets/
frame-pumping of inputs. Pointer lock is unavailable in the embedded
browser, so shots used the game's attach path after servo aiming and
reel used the same `reel(-1.6)` quantum the wheel handler applies —
declared substitutions, everything else is real input events.

- **Stage 1 (fresh save):** traverse complete in 1.9s sim (2 shots/2 attaches).
- **Stage 13 (full loop, 23.9s sim):** traverse → deliberate fall at
  platform 4 → landed ground → shrub hide (hidden=true) → pounce jump
  attempt at the ground bramble (no stun that attempt — bramble stayed
  patrol; stun itself is unit/WD07-verified) → jump + aim-shot swing +
  reel recovery to upper platform (y3.1) → resumed traversal →
  **stage completed**.
- **Stage 51:** fall → ground (Luma descended 7.7u following) → shrub
  hide → jump+swing recovery to upper layer (y3.6) → traverse to 1.0u
  of goal (46 shots / 37 attaches / 9 misses — human-like miss rate)
  within the 240s sim budget; not flagged complete.

This upgrades the step2→platform landing hop from "bot-partial" to
verified at human input rates on stages 13 + 51.

## Honest partials
- Pounce *landing* on the bramble in the human run missed (attempt
  recorded; stun mechanic itself unit-tested and WD07/WD09 live-verified
  via drops). Human players will land pounces with finer aim correction.
- Stage 51 not driven to completion flag within budget (goal approach 1.0u).
- Ground enemies on 8/100 stages only.
- Flat terrain (no slopes).

## Independent verification
Round 1: **BLOCK (narrow)** — arch reel-climb claim judged unreproducible
(pump-rate artifact in manager harness); all other checks passed,
including live investigate cycle, cover landing (−0.05u), shrub hiding
with negative control, pounce vy=7.0, Luma descent 8.92u, 100-stage
matrix, checkpoint regression. Minor: scout investigate had no timeout
for unreachable targets — fixed (4s cap to recover) with unit test.
Claims corrected above. Round 2: code fixes verified PASS (incl. grounded
high-anchor hoist probe: rope 15.2→2.5, y→12.7, no detach — consistent
with WD07 live); one stale clause remained and was fixed before commit.
