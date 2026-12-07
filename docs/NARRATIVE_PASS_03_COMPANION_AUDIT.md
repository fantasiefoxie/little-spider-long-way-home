# Narrative Pass 03 — Companion Audit

Method: read every dialogue tree (28 trees / 84 nodes), every cutscene beat
list, placement table and quest definition; checked each against
NARRATIVE_BIBLE.md voices and chapter beats. Evidence: `StoryData.js`.

## Moss — the wandering beetle

- **Arc as authored:** transactional guide (11) → signpost (17) → rescue
  debt reversed (35: *she* saves *him*, friendship declared) → wary expert
  at the flooded nest (44) → three-way revelation (65) → nervous courage at
  reconciliation (90) → cameo (100). The arc is present in data and flags
  (`metMoss → mossFriend → mossMapComplete`) gate real behaviour.
- **Voice:** consistently dry/clipped ("Streamlands. Mind the water…").
  Strongest character writing in the game.
- **Gaps found:** (a) no appearance between 17 and 35 — the rescue lands
  colder if the player rushed; mitigated by the new stage-30 cameo
  (`moss_deep30`) written in NP03. (b) `mossStreamlands` flag was written
  and never read — removed (dead write). (c) Friend-variant at 40 added
  (`moss_friend40`) so rescued players get the payoff beat; unfriended
  players get the generic farewell tree.

## Luma — the firefly

- **Arc:** curious stranger (51) → guide with a real gameplay gift (55
  hidden anchor) → warmth at 85/95 → finale light-matcher. Quest (lights
  52/56/63/68) gives her the "restore the path" motif mechanical form.
- **Voice:** bright, exclamatory, present-tense — distinct from Moss in
  every tree sampled.
- **Gaps found:** (a) `lumaGuideHint` (set by the 55 tree) was never read —
  now consumed: her stage-85 cameo reopens the guide tree if lights are
  still missing. (b) Between 60 cameo and 65 roots she is absent for two
  stages — acceptable (twilight→ancient transition is Moss-led), noted not
  fixed. (c) Her friendship flag could be missed if she is never talked to
  at 51 *and* the intro is skipped — `_onCutsceneDone` fallback (NP02.1)
  already covers the skip path.

## Vesper — wasp captain

- **Arc:** nest warning (45, motive revealed) → standoff at her own border
  (75, choice: ask / show silk) → shadow-presence through the crossing →
  stand-down after witnessed intent (90) → nursery-route quest (92–99) →
  porch cameo (100). Motivation is established *before* her hostility peaks,
  which is why the reconciliation reads earned rather than abrupt.
- **Gaps found:** (a) `vesperConfronted` and `vesperShownIntent` were
  written and never read — both now shape her finale line (confronted-only
  trajectory vs shownIntent vs route-complete). (b) She has **no** beat in
  regions 1–4 or 6–7 by design (territory logic), but that leaves a
  46→74 gap with only scout pressure; the new stage-89 watch cameo (NP03)
  bridges 80→90. (c) Her completion circle (NP02.1) is intact; NP03 only
  widened the cameo corridor so the finale can't pre-empt her return
  dialogue.
- **Not a boss:** correct per bible — persistence is scout pressure +
  choreography, resolution is cooperation.

## The spider (silent protagonist)

Gestures are consistent (parenthetical, never spoken lines). Gaze/idle/
celebrate/relax behaviours from NP02 remain readable in stills. One
continuity risk found and fixed in NP03: her finale lines are flag-driven,
so a player who skipped *every* optional beat still gets the canonical
default lines — the story texture changes, the plot doesn't.

## Cross-character

Old Roots (65) is the only three-way scene and it works because Moss and
Luma have separate trees reacting to the same revelation (`moss_roots65`,
`luma_roots65`) — no combined tree needed. No character repeats another's
exposition verbatim; sign texts stay environmental and never duplicate
companion lines (checked 30 sign lines vs 28 trees).
