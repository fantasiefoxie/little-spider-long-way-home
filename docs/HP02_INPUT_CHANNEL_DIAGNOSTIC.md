# HP02 — Input Channel Diagnostic

## Summary of HP01 failures and root causes

### 1. Keyboard: events arrive with empty `code`
Instrumentation (capture-phase window listener, observation only)
during HP01-style `press` calls recorded:
`keydown {key:' ', code:''}`, `keydown {key:'w', code:''}` (35–107ms taps).
The game's handlers key off `e.code` (`'Space'`, `'KeyW'`, …), so these
events are inert regardless of duration. **Root cause: the agent
browser tool's `press` emits key-only events without a `code` field.**
Secondary: tap duration (~35–100ms) is shorter than reliable held-key
movement; the tool has no hold API.

**Fix (proven):** CDP `Input.dispatchKeyEvent` with
`{key, code, windowsVirtualKeyCode}` and explicit keyDown/keyup pairing
(sustained hold) works: W held 1.1s → measurable displacement; Space
tap → airborne with vy>4 sampled. Same pathway a physical keyboard
takes in Chrome.

### 2. Pointer lock: `WrongDocumentError` in the embedded browser
Probes in the in-app agent browser: top-level frame, canvas connected,
`ownerDocument === document`, yet `requestPointerLock()` throws
`WrongDocumentError: The root document of this element is not valid
for pointer lock`. `document.hasFocus()` was **false** (embedded tab
not focused) and script calls have no transient user activation —
Chromium refuses lock acquisition in that state.

**Fix (proven):** standard Chrome (headless=new) + `Page.bringToFront`
+ trusted mouse press at canvas centre → lock engages through the
game's own canvas click handler. The game's lock code was never wrong;
the embedded context couldn't supply activation/focus.

### 3. Mouse aiming/shooting
No coordinate-mouse tool exists in the agent toolset; click/drag/hover
need accessibility refs and the `<canvas>` has none. CDP
`Input.dispatchMouseEvent` (trusted) at canvas coordinates works:
lock engages, mouseMoved turns the camera, mousePressed fires the
game's web-shot handler, mouseWheel reels by exactly −1.6/tick
(22.71 → 21.11 → 19.51 measured).

## Capability matrix (this environment)
| Channel | Agent in-app browser | Standard Chrome via CDP trusted input | Physical human in headed Chrome |
|---|---|---|---|
| Key tap (code-less) | ✗ inert | n/a | n/a |
| Held keys with codes | ✗ no hold API | ✓ proven | ✓ expected (same pathway) |
| Pointer lock | ✗ WrongDocumentError | ✓ proven (trusted click) | AWAITING HUMAN (physical click; same pathway) |
| Mouse aim/shoot/wheel | ✗ no coordinate tool | ✓ proven | AWAITING HUMAN |

## Conclusion
The game was never the problem. HP01's failures were environment
properties: code-less tap events and an unfocused embedded document
that cannot grant pointer lock. A normal Chrome window — headed for a
human, headless+CDP for infrastructure verification — provides every
channel the game needs. No game code changes were made or are needed.
