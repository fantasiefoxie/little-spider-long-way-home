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

## Honest partials
- Step2→platform final landing hop: still bot-unverified. Verified chain:
  ground → pad/step/swing → high-anchor reel-hoist into upper airspace
  (WD07) → ordinary swing-release landing (QP06-proven skill); the last
  landing itself is human-protocol pending. (Arch anchors at
  groundY+1.5 cannot end above platform tops at groundY+7.5 — they are
  low swing points only.)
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
