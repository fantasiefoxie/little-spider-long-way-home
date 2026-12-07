# HP01 — Control & Readability Audit

Scope note: this audit covers what could be assessed without genuine
play. Anything requiring a human hand/eye is **INCONCLUSIVE**, not
passed or failed. Engineering facts are from code reading (WD07–WD10);
player-facing facts are from normal-load screenshots/observation.

| Control / element | Genuine-input status in HP01 | Player-facing observation | Verdict |
|---|---|---|---|
| Movement (WASD) | `press` taps inert (no held-key path) | Controls line visible at screen bottom | INCONCLUSIVE (play) |
| Jump (Space) | Press produced no jump in 2s trace | Listed in controls line | INCONCLUSIVE (play) |
| Pounce (jump onto enemy) | Unreachable — needs movement+jump timing | No on-screen explanation of pounce exists (discoverability is a human question) | INCONCLUSIVE |
| Aiming / web shoot (LMB) | Pointer lock unavailable (`WrongDocumentError`); no coordinate mouse tool; canvas has no a11y ref | Anchor hint system exists in-game (QP02) — not exercisable here | INCONCLUSIVE |
| Reel (wheel) | Requires pointer lock; unavailable | — | INCONCLUSIVE |
| Camera | Drag-look fallback exists in code; not exercisable via refs | Spawn framing readable in screenshots (spider, route, ground layer visible) | PASS WITH OBSERVATION (static framing only) |
| Enemy telegraphing | Not observable without play | — | INCONCLUSIVE |
| HUD discoverability | — | Stage/dew/mute HUD + controls line present and legible at spawn (screenshots) | PASS WITH OBSERVATION |

## Pounce readability (HP01 §5 categories)
Cannot be classified: no human attempts exist. The five candidate
causes (visual communication / input execution / timing perception /
camera / mechanical difficulty) all remain open hypotheses. WD10
established only that the *mechanical* window now matches the jump arc;
whether players perceive the falling phase as the attack signal is
exactly what a human session must answer (scenario A protocol prompt:
"attempt a pounce; note whether you understood why it did/didn't connect").

## Accessibility notes (code-level, unverified in play)
Existing: reduced-motion setting, remappable? (no — fixed WASD/Space/
mouse scheme), sensitivity slider for camera. None of these were
exercisable in HP01; listed for the human session checklist.
