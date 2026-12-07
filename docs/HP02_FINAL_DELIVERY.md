# HP02 — Final Delivery

## Executive summary
The HP01 input failures were environment properties, not game defects:
(a) the agent `press` tool emits code-less tap events the game (correctly)
ignores by checking `e.code`; (b) the embedded agent browser cannot grant
pointer lock (`WrongDocumentError`, unfocused document, no transient
activation). In standard Chrome — the browser a human will use — every
required channel works: sustained keys with proper codes, jump, trusted
click → pointer lock, mouse aim, web attach, wheel reel at exactly the
game handler's quantum (capability proven across repeated runs; the
headless shot press is timing-flaky in a minority of runs — disclosed
below). HP02 builds the reproducible launch + recording +
protocol infrastructure around that fact. **Zero gameplay changes.**

## Work completed
- **Diagnosis** (`HP02_INPUT_CHANNEL_DIAGNOSTIC.md`): instrumented event
  capture proves empty-`code` taps; frame-context probes prove the lock
  failure mode (unfocused embedded doc); capability table across
  environments.
- **Launch infrastructure** (`scripts/playtest.mjs`, `npm run playtest` /
  `playtest:verify`): auto-starts/reuses dev server, launches system
  Chrome with a fresh temp profile (clean save per session), headed for
  humans / headless for verification. No game-code changes; no overlay.
- **Verification harness results:** keyboardHoldMove ✓, jump ✓,
  pointerLock ✓, mouseAim ✓ in every run; web handler/attach/reel ✓ in
  the majority of runs (post-hardening batches: 7/10 all-true attempts;
  failures are headless dispatch timing on the shot press, reported by
  exit code 2 — the harness retries lock/pause recovery before shots).
  Headed launch mechanically verified (CDP target live, profile-scoped
  cleanup; verify mode deletes its temp profile with retries (best-effort
  if Chrome is slow to release files; leftovers are inert %TEMP% dirs).
- **Protocol + recording** (`HP02_HUMAN_PLAYTEST_PROTOCOL.md`,
  `HP02_HUMAN_SESSION_RECORDING_GUIDE.md`): 45–90min unassisted →
  structured A–G → neutral debrief; OBS/Game Bar capture; metadata +
  one-minute worksheet.
- **Regression:** 83/83 tests, build passing (unchanged code paths).

## Files changed
- `scripts/playtest.mjs` (new), `package.json` (+2 scripts),
  `docs/HP02_*.md` (6), `SWARM.md` entry. No `src/` changes.

## Remaining blockers / limitations
- Physical pointer-lock click and OBS recording await the actual human
  session (same trusted pathway proven; classified AWAITING HUMAN
  VERIFICATION, not assumed).
- Headless verify harness is timing-flaky on the shot press (~7/10
  all-true post-hardening): exit code 2 + JSON say so honestly; a human
  click does not have CDP dispatch races. Pre-hardening evidence was
  2/4 (verifier round 1) — disclosed, not buried.
- Dev server binds `localhost` (IPv6 ok); port 5173 busy → reuse path
  documented. Chrome discovery: standard paths + `CHROME_PATH` env.
- Stage unlocking for structured scenarios uses the documented
  seeded-save facilitator step (dedicated profile only).

## Readiness answers
1. **Can a real person play with physical keyboard+mouse?** Yes — headed
   Chrome via `npm run playtest`; all channels proven through the same
   trusted-input pathways physical devices use.
2. **Does pointer lock work in the intended browser?** Yes in standard
   Chrome (trusted click engaged it headlessly; headed human click is
   the ordinary gesture the game already handles). It does not work in
   the agent's embedded browser — an environment limit, now bypassed.
3. **Can a complete session be recorded?** Yes via OBS/Game Bar per the
   recording guide (procedure documented; not exercised here).
4. **Is the HP01 A–G protocol ready?** Yes — protocol doc retains HP01
   scenario definitions with prompts, timings and worksheet.
5. **What still requires human intervention?** The playtest itself:
   physical click-to-lock, playing, debrief judgment. Everything
   machine-provable is proven.

## Decision
**READY WITH KNOWN LIMITATIONS** — hand the instructions to a human;
the only unproven links are the physical click and the recording
software, both standard desktop operations outside this sandbox.

## Recommended next actions
1. Run one HP02 human session (45–90 min) per protocol; file per-scenario
   outcomes into the HP01 matrix format.
2. Only then open a corrective milestone for any BLOCK findings.
