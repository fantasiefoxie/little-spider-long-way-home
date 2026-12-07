# World Design Pass 07 — Vertical Gameplay Report (Batches C + F + G)

## Falling is no longer death (Batch C)
`Game.js` fixed loop: the kill-plane check is unchanged
(`pos.y < rt.killY`), but `killY` now sits 16u *below the ground disc*
instead of 16u below the lowest platform. Falling from the route lands
the spider on the collidable ground (normal grounded state, existing
landing feedback/trauma/hit-stop untouched), preserving checkpoint,
dew, quest and collection progress — nothing resets. First ground
landing per save shows the `groundfall` onboarding hint ("Swing back up
to a branch — or hide in the leaf piles") via the existing persisted
hint queue.

Verified live:
- Stage 13 fall from route height: landed at groundY (y −4.4 vs −4.3),
  walked 16.3u on the forest floor, still `playing`, grounded.
- Stage 50 water hazard: still lethal (respawn fired) — genuine hazards
  preserved. Falling past the ground-disc edge still hits the kill plane.

## Two playable layers
- **Upper:** existing authored route (unchanged data/validator).
- **Lower:** flat collidable ground + stepping logs + hiding leaf piles
  + ground brambles (8 stages) + recovery pads. Separation varies by
  stage via `minTopY` (groundY = minTopY − 7.5; minTop ranges 1.3–9.2
  across the campaign, so absolute elevations vary while the gap stays
  tuned to jump(2.4u)/web geometry).

## Recovery (Batch F) — implemented, partially bot-verified
Routes back up, per stage: (1) web swing/reel-climb to anchors (existing
mechanics, unchanged); (2) ground recovery pad (all 100 stages);
(3) stepping logs shorten the climb (ground→step1 jump verified live;
steps standable at exact tops via drops).
- Reel-climb from ground verified: spider climbed web from groundY−5.5
  to y7.4 hanging in upper-layer airspace (above platform tops).
- **Partial:** the final step2→platform landing hop was not bot-verified
  (9 attempts; nearest anchor hangs 4.4u from the target platform centre
  and bot release timing at throttled sim-rate missed the footprint).
  The mechanics involved (pad launch vy+12.4, reel climb, swing-release
  landings) are each individually verified, and QP06's bot landed
  swing-release platform landings routinely at route height. Human
  verification is in the playthrough protocol (QP06 doc, ground-fall
  section to be exercised by a person).

## Camera (Batch G)
Follow already tracked the player down; added a hard floor:
`camera.position.y ≥ groundY + 0.5` after the gameplay camera update, so
ground play can never clip under the disc. No snapping added (existing
smoothing/occlusion untouched).

## Not implemented (explicit)
- No heightfield/slopes (flat groundY per stage).
- No authored ground enemies on 92/100 stages (8 stages have ground
  brambles; the rest rely on pads/webs — see enemy report).
- No "lower layer state" HUD beyond the first-landing hint; layer is
  read from player Y by systems directly.
