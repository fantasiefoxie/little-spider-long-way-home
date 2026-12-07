# Narrative Pass 03 — Pacing & Discovery Report

Source: full StoryData inventory (audit script) + live fresh-save runs.
"Beat" = cutscene, authored dialogue placement, quest objective, or enemy
introduction. Signs (E at flowers) exist on all 100 stages and are counted
separately as ambient flavour, not beats.

## Beat density by region

| Region | Beats | Shape |
|---|---|---|
| 1 Garden Edge (1–10) | opening cutscene only | Intentionally quiet tutorial; onboarding hints carry it. Longest pure-traversal stretch in the game (2–10) — acceptable for region 1, but the region *finale* (10) had no beat. |
| 2 Mushroom Grove (11–20) | moss_intro, frag1, moss17, scout cameo 18 | Good ramp: meet → teach → threat tease. |
| 3 Deep Forest (21–30) | pursuit cutscene, 2 scouts, frag2, scout 26 | Front-loaded (21), then quiet 27–30 ending. |
| 4 Fallen Woods (31–40) | bramble 31, rescue 35, frag3 38 | Rescue is the midpoint climax; finale 40 was empty. |
| 5 Streamlands (41–50) | moss 44, nest 45, scout | Nest discovery is the region's emotional peak ✓. |
| 6 Twilight (51–60) | luma intro, light1/2, guide 55, cameo 60 | Even spread ✓. |
| 7 Ancient (61–70) | light3, old_roots 65, light4, guards 70 | Revelation at 65 is well-placed late-region. |
| 8 Canopy (71–80) | confront 75, gauntlet 80 | 71–74 quiet lead-in (by design: anticipation). |
| 9 Boundary (81–90) | luma 85, watch 89, reconcile 90 | 81–84 quiet; climax at 90 ✓. |
| 10 Home (91–100) | silk 92/96/99, approach 95, finale 100 | Quest-carried home stretch ✓. |

## Findings

1. **Region finales 10/30/40 were beat-less.** Stage 10 is a showcase
   (branch) with no character beat; 30 and 40 similar. *NP03 fix (data-only):*
   Moss cameos at 30 (`moss_deep30`) and 40 (`moss_fallen40`/`moss_friend40`
   by rescue flag), giving every region a closing character moment.
2. **Vesper's absence 46→74** is motivated (territory), but the player meets
   her motive at 45 and then nothing personal until 75. *NP03 fix:* the
   stage-89 watch cameo (`vesper_watch89`) closes the gap right before the
   reconciliation — her arc now reads suspicion → pressure → witness → trust.
3. **Dialogue frequency is gentle overall** (28 trees, most 4–8 nodes);
   no stage stacks more than one cutscene + one dialogue placement, and
   onboarding hints are rate-limited/queued. No change needed.
4. **Discovery systems earn their keep with one exception class:** ambient
   signs cycle 3 lines per region and can repeat verbatim across a region —
   acceptable flavour, but the NP03 audit flags sign repetition at
   3+ visits to the same flower cluster as the main remaining monotony.
   Mitigated cheaply by sign index cycling per flower (existing behaviour);
   no new system added.
5. **Memories** now span the whole arc (storm → homecoming, 10 entries);
   before NP03 the opening had no memory anchor — `the_storm` added,
   unlocked by the opening's own flag.

## Conclusions carried into the implementation plan

- P1: region-finale beats (30/40) — done via cameos above.
- P2: sign repetition — documented, left as-is (flavour, not progression).
- P3: none requiring code; pacing is otherwise within design intent.
