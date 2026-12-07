# WD10 — Stealth Verification (Batch D)

## Active-pursuit concealment sequence (human-rate, stage 13 + 27)
Stage 13 timeline (sim frames): approach → telegraph f413 → charge f448 →
player retreats to shrub → recover f497 → patrol f567 (pursuit lost
during retreat/hide) → long concealment walk → second approach:
telegraph f1946 → charge f1981 → **stunned f1988** (pounce) → recover
f2170 → patrol f2240 → player recovers to canopy → stage complete.
Stage 27: telegraph f119/charge f154 → retreat to shrub 44.5u away →
**hidden=true** sampled still in shrub → patrol resumed (f266) → exit
and continue; repeated detection cycles later in traverse2 all resolve
to patrol without stuck states.

## Rules as implemented (audited)
- Concealment requires an authored region (leaf pile r1.9 / shrub r1.35),
  grounded, ≤groundY+1.2, speed <1.6u/s (`Game._isPlayerHidden`).
- While hidden: detection radius ×0.35; telegraph aborts into
  `investigate` (last-known), charge continues only 0.6s then breaks to
  recover; LOS gate also applies (cover/walls block sight lines).
- Leaving the region or moving fast restores full detection instantly
  (unit-tested via sense flag; live: second approach re-detects).
- Not invulnerability: close-range (×0.35 radius) and movement expose;
  investigate checks the last-known spot.

## Feedback
Existing: telegraph warning sfx, enemy crouch/telegraph animations.
WD09: one-time `hidden` hint on entering concealment. No new HUD.

## Honest note
On stage 13 the sampled `hidden` flag at hide-entry read false once
(arrival momentum at the sample instant; previous WD09/WD10 runs sampled
true in the same spot). Behavioural evidence (pursuit loss timeline) is
the stronger signal and is consistent across runs.
