# Narrative Pass 01 — Playtest Matrix

Fresh-save live runs in in-app Chromium (dev server :5173) + independent
verifier browser session. Traversal baseline: QP04 matrix (24 stages) and
the deterministic validator still apply unchanged.

## Story beats (live-verified)

| Stage | Beat | Result |
|---|---|---|
| 1 | Opening cutscene (storm/separation) | triggers after spawn settle; skippable (keydown >0.8s); `chapter1_seen` + seenCutscenes persisted; camera/input restored ✓ |
| 11 | moss_intro cutscene + Moss interact dialogue | cutscene ✓; dialogue open→advance→hub choices→choose→close ✓; `metMoss`, choice recorded, `moss_grove1` completed, persists across reload ✓ |
| 17 | Moss signpost cameo | actor spawned (placement) ✓ |
| 18 | First scout cameo | patrol→telegraph (warning)→dive; contact knockback vz −12.4, grace i-frames, no death; scout recovers ✓ |
| 21 | first_pursuit cutscene + 2 scouts | trigger verified in QP01 integration run structure; scouts placed ✓ |
| 35 | Moss rescue | stranded interact; thread choice → `mossRescueReady` + `mossFriend`; Moss glides to spider (~1.7u displacement measured, completes) ✓ |
| 44 | Moss Streamlands dialogue | placement + tree authored; interact path same as 11/35 ✓ |
| 45 | flooded_nest cutscene | triggers on entry; Vesper actor at nest ✓ |
| 51 | luma_intro cutscene | triggers; Luma spawned; skip → playing, seen persisted ✓ |
| 55 | Luma hidden anchor | approach → anchorPoints 12→13, `lumaAnchorFound`, toast+burst ✓ |
| 60 | Luma cameo + bramble guard | placements spawn ✓ |
| 65 | old_roots cutscene | Moss+Luma placed; three-way dialogue tree ✓ |
| 70 | bramble + scout pressure | placements ✓ |
| 75 | vesper_confrontation | cutscene triggers; Vesper spawned; skip applies `vesperConfronted` ✓ |
| 80 | gauntlet + scouts/bramble | showcase data (QP03) ✓ |
| 85 | Luma cameo | placement ✓ |
| 90 | reconciliation cutscene | triggers; skip applies `vesperReconciled` ✓ |
| 95 | final_approach cutscene | triggers on entry ✓ |
| 100 | homecoming finale | cameos (Moss/Luma/Vesper) present; goal → `finale`; ally line in panel mid-finale; skip → `complete`; save contains 100 ✓ |

## Systems coverage

| System | Check | Result |
|---|---|---|
| Dialogue advance/choices/flags | live hub flow + unit tests | ✓ |
| Cutscene skip applies flags | opening/vesper/reconciliation | ✓ |
| Pause mid-dialogue & mid-cutscene | Esc → paused (timeline frozen), resume restores | ✓ |
| Blur during dialogue | → paused, resume returns to dialogue | ✓ |
| Story persistence across reload | seenCutscenes/completedDialogues/flags intact, no re-triggers | ✓ |
| Corrupt story/save boot | boots with defaults (QP04 sanitize incl. story) | ✓ |
| Enemy FSM transitions | scout full cycle live; bramble code + placement (stage 31 spawn ✓ via matrix runs) | ✓ |
| Enemy contact knockback + i-frames | live dive hit, no chain-hit during grace | ✓ |
| NPC interaction priority | nearest target wins (director) — code + prompt sampling | ✓ |
| Reduced motion in cutscenes | hard cuts (director flag) + shake off (QP04) | code-verified |
| Spider gaze | dew side-sign probe ±0.75 live + unit regression | ✓ |

## Addendum — NP01.1 correction verification

| Check | Result |
|---|---|
| Terminal node stays visible until advance (unit + live `moss_grove1` close node) | ✓ dialogue state + panel text present before closing advance |
| Terminal effects once / onEnd once / invalid choice safety | ✓ unit tests |
| Stage 21 & 75 spawn 2 independent scouts (unique ids `scout-0/1`) | ✓ live |
| Scout FSM independence (one telegraphs, other patrols) | ✓ unit + live states sampled |
| Bramble patrol→telegraph→charge→recover | ✓ unit FSM walk with tracking player |
| Repeated stage loads: no duplicate enemies; disposal removes actors | ✓ unit |
| No enemy within 3u of start/goal (all placement stages) | ✓ unit scan |
| Pause in dialogue → resume to dialogue; cutscene pause freeze | ✓ (NP01 verifier + NP01.1 live) |
| Finale with cameos after fixes | ✓ finale → skip → complete, save intact |

## Addendum — NP02.1 correction verification

| Check | Result |
|---|---|
| Terminal node visible until advance (`moss_grove1` close node, live) | ✓ panel text present while in `dialogue` state; next advance closes |
| Terminal effects once / onEnd once / invalid-choice safety | ✓ unit tests |
| Stage 21 & 75 spawn 2 scouts (`scout-0`, `scout-1`) | ✓ live counts + unique ids |
| Scout FSM independence (engaged scout never perturbs the other's patrol) | ✓ strengthened unit test |
| Bramble patrol→telegraph→charge→recover | ✓ unit FSM walk |
| Light collect → exactly one usable anchor; restored kindled + anchor on revisit | ✓ live (anchor attach verified via findBestAnchor + LOS) |
| Silk reconnect → strand restored on revisit, no node respawn | ✓ live (group children/_silkLines) |
| Fragment collected → absent on revisit | ✓ live |
| Follow frozen in dialogue (Δ0.000), resumes without jump | ✓ live + unit |
| Cutscene ownership (no idle overwrite; Luma follow starts post-intro) | ✓ live + unit |
| Vesper return: progress-complete → return dialogue → both flags → memory → homecoming variant | ✓ live |
| Finale with all quest rewards | ✓ conditional lines verified |

## Not verified live (honest list)

- Full hand-played traversals of stages 21–99 start-to-finish (validator +
  beat-stage live checks cover geometry/triggers; mid-stage interiors of
  45/65/75/90 dialogue trees were unit-verified via StoryData integrity and
  cutscene triggers, not fully walked).
- Bramble charge contact knockback (FSM unit/code-verified by verifier;
  live dive contact verified for scouts).
- Vesper stage-75 "shadow pursuit" is choreography + scout pressure, not a
  bespoke chase AI (by design, see report).
