# WD10 — Companion Integration (Batch I)

## Luma (stage 51, human-rate)
- Follow mode active after intro (never during its cutscene — WD07 rule
  retained). On player descent to the ground layer Luma follows down:
  descended 7.7–8.9u across runs, displacement trailing the ground walk,
  no teleporting (flyer glide + rubber-band catch-up, existing system).
- She settles at playerY+1.6 in open ground (verifier-observed clamp
  `surf+1.1` under platforms is pre-existing NPCManager behaviour, not a
  WD10 change). Recovery and onward traversal proceeded with her
  following (WD09 stage-51 loop evidence retained).

## Vesper (stage 90)
- Revisit follow restoration (QP06) intact: `follow` mode on load when
  reconciliation seen; lead target above player — ground play on stage 90
  keeps her airborne by design (she never needed ground traversal).
- Dialogue/cutscene ownership untouched by WD10 (no changes to
  NPCManager/Game companion code paths this pass except none).

## Narrative/quest integrity
- No dialogue, flag, quest or cutscene code changed in WD10.
- Persistence snapshot across ground play + reload: identical story
  (see hazard/progression report).
