# HP02 — Playtest Environment

## TL;DR for the facilitator
```powershell
npm run playtest          # opens headed Chrome (fresh profile) at the game
npm run playtest:verify   # headless input-channel self-check (~30s)
```
Requirements: Node ≥22, Google Chrome (standard install path or
`CHROME_PATH` env var), repo installed (`npm install`) for the dev server.

## What `npm run playtest` does
1. Ensures the Vite dev server is on `:5173` (starts it detached if not
   already running; reuses an existing one).
2. Launches **headed Google Chrome** with a throwaway profile under the
   OS temp dir (`little-spider-playtest-*`) — clean save every session,
   nothing touches your personal Chrome profile.
3. Opens the game at the title screen. **Click the canvas once** →
   pointer lock engages through the game's normal click handler →
   play with physical keyboard + mouse. `Esc` releases the mouse
   (game pauses, as designed); click again to re-lock.
4. Close the Chrome window when done. The dev server keeps running
   detached; stop it from its terminal / Task Manager (node.exe).

## Stage selection for sessions
Fresh profile = stage 1 only unlocked (by design). Before handing the
window to the participant, the facilitator may seed unlocks in that
dedicated profile only:
- Easiest: in the already-open Chrome, DevTools console (F12):
  `localStorage.setItem('little-spider-save-v1', JSON.stringify({...}))`
  — or use the verify harness pattern: CDP `Runtime.evaluate` against
  the headed window to set `unlockedStage`. **Do not edit any other
  save fields**; a minimal seed is
  `{"unlockedStage":100,"completed":[],"dew":{},"story":{"flags":{},"quests":{"mossMap":{"fragments":[]},"lumaLights":{"lit":[]},"vesperRoute":{"connected":[]}},"memories":[],"seenCutscenes":[],"chapter":1},"hints":[],"checkpoints":{}}`
  (matches the current sanitizer defaults; the game tolerates partial
  saves and fills defaults on load).
- The `?autoplay=1&stage=N` URL hook also exists for development, but
  the seeded-save route keeps the participant's experience identical to
  normal play (title → level select → stage).

## Readiness check (facilitator, 30 seconds)
1. Window shows title → click **Play** (or corridor flow) → canvas click
   locks the mouse (cursor disappears). Wiggle mouse → camera moves.
2. Hold `W` → spider walks. `Space` → jumps. Hold `Shift` while
   swinging pumps; wheel reels; `Esc` pauses.
3. If lock fails: click directly on the canvas (not HUD), ensure the
   window is focused, try again. See troubleshooting.

## Troubleshooting
| Symptom | Likely cause | Fix |
|---|---|---|
| Mouse won't lock | Window unfocused / click hit HUD not canvas | Click centre of the 3D view; wait for `pointerlockchange` pause-clear |
| Keys inert | Focus on DevTools/address bar | Click canvas (locks + focuses), then play |
| Black/blank page | Dev server down or wrong port | Re-run `npm run playtest`; check `:5173` |
| Save from another session appears | Wrong profile reused | Each launch uses a fresh temp profile; close stray windows |
| Audio intrusive | — | Mute button top-right of HUD |

## Production-config note
Headed playtest uses the same Vite dev build the team develops against
(unminified, but identical gameplay code/parameters — no debug flags,
no behaviour modifiers). For a closer-to-release check, `npm run build`
+ `npm run preview` on another port works identically with the same
launch flow (swap the URL).
