# HP01 — Human Playthrough Matrix

Attempt method for all rows: genuine input channels only (browser
`press` keys, ref clicks), normal rAF, no stepping/servo/teleports.
Result for every scenario: **INCONCLUSIVE — genuine play impossible
with available tooling + no human subject** (HP01-001).

| Scenario | Stage | Genuine attempts | Outcome | Observations | Status |
|---|---|---|---|---|---|
| A First-contact confrontation | 13 | Input-channel probes only (stage 1): `w` taps ×4, Space ×3 — no movement/jump registered | Not played | Spawn surface readable (screenshot); bramble not in spawn frame | **INCONCLUSIVE** |
| B Failed attack & recovery | 27 | None possible (needs A first) | Not played | — | **INCONCLUSIVE** |
| C Stealth & pursuit escape | 13, 27 | None possible | Not played | Shrub dressing visible in stage-13 spawn screenshot | **INCONCLUSIVE** |
| D Vertical escape | 13 | None possible (web shoot needs pointer lock) | Not played | Arch anchors/canopy visible in screenshots | **INCONCLUSIVE** |
| E Environmental navigation | 1, 13 (surface) | Static observation only | Partial (surface) | Logs/shrubs/grass/flowers visible and readable from spawn | **INCONCLUSIVE** (play) |
| F Recovery under pressure | 13 | None possible | Not played | — | **INCONCLUSIVE** |
| G Companion integration | 51 | None possible (movement-bound) | Not played | Luma not in spawn frame on stage 1/13 shots | **INCONCLUSIVE** |

Input-channel evidence (HP01-001): Space press → 2s trace flat
(y=2.6, vy=0, `_jumpQueued` false throughout); `w` taps ×4 → position
unchanged; `requestPointerLock()` → `WrongDocumentError`; canvas has
no accessibility ref for click/drag tools.
