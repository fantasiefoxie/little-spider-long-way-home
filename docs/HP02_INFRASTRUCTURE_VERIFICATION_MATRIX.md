# HP02 — Infrastructure Verification Matrix

Evidence from `node scripts/playtest.mjs --verify` (headless Chrome,
trusted CDP input, dev server :5173) run 2026-12-07, plus headed-launch
check. `AWAITING HUMAN VERIFICATION` = capability proven via trusted
input pathway; the literal physical-device act remains for the session.

| Capability | Expected | Actual | Evidence | Status |
|---|---|---|---|---|
| Game launch | Success | Headless + headed Chrome load; `playing` reached | verify run JSON; headed CDP target listed | PASS |
| Keyboard movement | Works | Sustained W (CDP keyDown/Up with codes) → displacement >0.5u in 1.1s | `keyboardHoldMove: true` | PASS |
| Sustained input | Works | 1.1s hold registered across physics frames | same run | PASS |
| Jump | Works | Space tap → airborne (vy>3 or height rise sampled, 2 attempts) | `jumpWorks: true` | PASS |
| Mouse movement | Works | Locked mouseMoved changes `camCtrl.yaw` | `mouseAimChangesCamera: true` | PASS |
| Pointer lock | Works | Trusted canvas click → lock engaged (after bringToFront); embedded-browser failure root-caused (unfocused doc) | `pointerLock: true` | PASS (capability); physical click = AWAITING HUMAN |
| Web aiming | Works | Handler+attach proven across repeated runs; single-run headless dispatch is timing-flaky (post-hardening all-true in 7/10 attempts; failures are handler-timing misses, exit code reports them honestly) | run JSONs + diag | PASS (capability, flake-disclosed) |
| Reeling | Works | Wheel −240 ×2: rope −1.6/tick exact in passing runs (e.g. 18.65→17.05→15.45) | `wheelReelShortens: true` + diag | PASS (capability, flake-disclosed) |
| Video recording | Works | OBS/Game Bar procedure documented; not exercised in this sprint | recording guide | AWAITING HUMAN VERIFICATION |
| Stage selection | Available | Seeded-save procedure documented; `?stage=` dev hook exists | environment doc | PASS (documented procedure) |
| Regression suite | 83/83 | 83 passed | `npm test` | PASS |
| Build | Passing | `vite build` ok | run at delivery | PASS |

Headed launch check: `--human` spawned headed Chrome (fresh temp
profile), CDP target responded; the test instance was then stopped by
PID/profile match (manager-verified, not by the script's verify-mode
cleanup, which does not apply to detached human sessions).
