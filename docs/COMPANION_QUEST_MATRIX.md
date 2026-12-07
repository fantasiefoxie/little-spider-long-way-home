# Companion Quest Matrix — Narrative Pass 02

Verification levels: **U** = unit test · **L** = live browser · **D** = data/code inspection.
All quests optional; none gates the 100-stage campaign.

## Moss — The Missing Map

| Step | Stage | Mechanism | Verified |
|---|---|---|---|
| Offer dialogue (`moss_map_offer`) | 11 (2nd interact) / 17 signpost | hub choice + flags `mossMapOffered/Started` | D + U (runner) |
| Fragment 1 | 14, platform 2 | touch pickup (1.6u) | L (manager + verifier) |
| Fragment 2 | 23, platform 3 | touch pickup | L (manager) |
| Fragment 3 | 38, platform 4 | touch pickup | L (verifier collected via touch) |
| Interruption | refresh mid-quest | fragments persist, collected do not respawn | L (verifier) |
| Return dialogue (`moss_map_return`) | 44 | tree swapped when complete; sets `mossMapComplete` | L (verifier) |
| Reward | — | Memory `map_complete` + finale variant line | L (verifier finale) |

## Luma — A Thousand Little Lights

| Step | Stage | Mechanism | Verified |
|---|---|---|---|
| Friend flag prerequisite | 51 dialogue (choice) | `lumaFriend` | L (verifier Digit1 path) |
| Light 1 reveal → lit | 52 | approach <5u reveals (emissive up), touch <1.7u kindles + anchor added | L (manager + verifier: emissive 0.25→1.87→2.17) |
| Lights 2–4 | 56 / 63 / 68 | same mechanic, seeded placements | U (spawn/collect mechanics) + D |
| Hidden anchor (intro beat) | 55 | proximity discovery, anchorPoints +1 | L (manager + verifier) |
| Return dialogue (`luma_lights_return`) | 85 cameo | flag-gated variant tree | D + finale variant L |
| Reward | — | Memory `luma_lights` + finale line | L (verifier) |

## Vesper — The Broken Nursery Route

| Step | Stage | Mechanism | Verified |
|---|---|---|---|
| Prerequisite | 90 reconciliation | `vesperReconciled` (cutscene flag or skip) | L (verifier) |
| Silk point 1 | 92 | proximity connect (<2.4u), strand visual persists in stage | L (manager + verifier: children 1→2) |
| Silk points 2–3 | 96 / 99 | same mechanic | U (connect path) + D |
| Scout encounter on route | — (by design: home stretch is enemy-free; route completed by traversal only) | — | design note |
| Return dialogue (`vesper_route_return`) | 100 cameo | flag-gated variant | L (finale line verified) |
| Reward | — | Memory `nursery_route` + finale line + porch cameo variant | L (verifier) |

## Cooperative sequences

| Moment | Stage | Behaviour | Verified |
|---|---|---|---|
| Moss silk bridge | 35 | dialogue → glide with sagging silk line to spider | L (manager: flags + glide displacement; worker silk-line code) |
| Luma hidden passage | 55 | gotoPoint to hidden anchor on load; discovery on approach | L (manager + verifier goto travel samples) |
| Vesper led crossing | 90 | setFollow lead target after reconciliation; flies point while walking | L (manager 2.25u, verifier 3.56u ahead) |
| Luma follow segment | 51 | setFollow trailing offset; pause freezes | L (manager 1.93u trail; verifier pause Δ0.000) |

## Forest Memories (9 entries)

| Entry | Unlock | Verified |
|---|---|---|
| A Beetle's Map | `metMoss` | L (verifier, persists reload) |
| A Bridge for Friends | `mossFriend` | L (rescue run) |
| The Whole Map | `mossMapComplete` | L (verifier finale set) |
| The Little Light | `lumaFriend` | L |
| A Thousand Little Lights | `lumaLightsComplete` | L (verifier finale set) |
| Why She Fights | `vesperUnderstood` | D (flag path) + panel renders |
| The Old Roots | cutscene `old_roots` seen | D (checker logic) |
| The Broken Nursery Route | `vesperRouteComplete` | L (verifier finale set) |
| The Long Way Home | `homecomingDone` | L (verifier) |

## Not live-verified (honest list)

- Lights 2–4 and silk points 2–3 individually (same code paths as verified
  light1/silk1; covered by unit spawn/collect tests).
- A full fresh-save run completing all three quests in sequence (fragments
  verified individually + return dialogues via flags; verifier completed
  the map return for real).
- Moss/Vesper reaction animations (`react`) sampled only via code
  inspection — visually confirmed in stills at most.
