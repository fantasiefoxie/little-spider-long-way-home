# World Design Pass 09 — Stealth & Enemy Report (Batches D + E)

## Enemy ecosystem (existing types, extended)
- **Ground brambles** (WD07): ±6u ground patrols on 8 stages. Unchanged
  this pass except below; still the only authored ground enemies
  (92 stages have none — documented partial).
- **Cover awareness (new):** bramble patrol reverses and charge stops
  when the next step enters a `cover` collider footprint (logs/rocks) —
  enemies no longer walk through the new interactive geometry.
- **Elevation differentiation:** scouts stay airborne (clamp above
  surfaces, now including cover tops), brambles stay on their surface
  layer. Neither climbs; the canopy remains relatively safe.

## Stealth (extended)
- Hiding spots: 3 leaf piles + **10 ground shrubs** per stage
  (`Game._isPlayerHidden`: grounded ≤ groundY+1.2, speed < 1.6 u/s,
  inside a spot). Moving fast or leaving the spot re-exposes instantly.
- Detection radius ×0.35 while hidden (scout 6.5→2.3u, bramble 5→1.75u).
- **Investigate (new):** if the spider hides during telegraph, scout and
  bramble enter `investigate`: move to the last-known position, pause
  (~0.7–0.9s), then resume patrol/recover (scout also has a 4s safety
  cap so an unreachable target can't pin it). Bramble charge also breaks
  off after 0.6s of sustained hiding. Hiding is therefore useful but
  not invulnerability — enemies check the spot area and close-range
  detection still fires.
- **Feedback (new):** first hide per save shows the persisted `hidden`
  hint ("Stay still. They lose your trail."); telegraphs keep the
  existing warning sfx.

## Verification
- Unit: investigate transition + return to patrol, charge break-off,
  cover-blocked patrol (never enters cover footprint over 600 steps),
  all deterministic steps.
- Live (stage 13): shrub hide registers hidden; bramble telegraphs on
  approach; hiding breaks pursuit (charge→recover→patrol observed;
  investigate itself unit-proven — live sequence reached charge before
  hiding registered, see verification report).
