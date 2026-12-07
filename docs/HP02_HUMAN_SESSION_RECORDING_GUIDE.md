# HP02 — Human Session Recording Guide

## Video capture (pick one, in order of preference)
1. **OBS Studio (free):** Display Capture of the Chrome window →
   Settings: 1280×800 canvas, 30fps, MKV (remux later if needed).
   Captures HUD, enemies and pointer-lock mouse motion. Optional mic
   for think-aloud (recommended — Phase 1 narration is prime evidence).
2. **Windows Game Bar (`Win+G`):** quick fallback; record from widget.
3. **CDP screencast (facilitator technical option):** the verify harness
   pattern can start `Page.startScreencast` on the headed window;
   frames are silent/low-fps — last resort only.

## Session metadata (fill before pressing record)
```
Session ID:        HP02-YYYYMMDD-<nn>
Date / start-end:  ____  /  ____
Game commit:       2658144 (WD10) via hp02-playtest-infrastructure
Browser:           Chrome <version>, 1280×800 window
Input devices:     keyboard model / mouse model (generic is fine)
Save state:        fresh profile (+ seeded unlocks: yes/no)
Recording file:    ____________________
```

## Worksheet (one block per scenario; ≤1 minute to fill post-scenario)
```
Scenario: A/B/C/D/E/F/G     Stage: ___
Outcome: completed / partial / failed
Attempts: ___  Deaths: ___
Recovery (natural?): yes / no / n-a — how?
Readability: understood instantly / figured out / never understood
Discoverability: found alone / after prompt / never
Fairness: felt earned / felt arbitrary
Frustration: low / moderate / high
Confidence after: clear what happened / confused
Notes (verbatim where possible):
```

## Evidence preservation
- Name files `HP02-<session>-stage<N>-<scenario>.mp4` (+ worksheet scan
 submitted with the report). Keep raw recordings with the session
  report; do not commit large media to git (link/path reference only).
- No personal data beyond an optional first name/initials and generic
  device notes. Delete temp Chrome profiles after the session
  (`%TEMP%\little-spider-playtest-*`).

## After the session
Facilitator transcribes highlights into the HP01 matrix format and
files BLOCK/PASS-WITH-OBSERVATION/INCONCLUSIVE per scenario — the
recording is the evidence, the worksheet is the index.
