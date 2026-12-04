# Original citizen wardrobe surfaces — 4 December 2026
Scope: draft PR #64 only. Before: `a640ea93de334f569176b194aeef744a24cc7301`. Original G088 acceptance baseline unchanged.

## Actual evidence
- [W549 browser run](https://github.com/my-edutu/Ai_games/actions/runs/47387199037) passed; [original moving videos and screenshots](https://github.com/my-edutu/Ai_games/actions/runs/47387199037/artifacts/15866849164) downloaded and inspected using sampled frames. Desktop ~55.16s, mobile ~38.08s. Clothing, rectangular shoulder/back shapes, caps, crowded workstations and toy-scale characters remain deficient. This is not a matched Manor Lords comparison.
- [W125 actual economic-chain film](https://github.com/my-edutu/Ai_games/actions/runs/47387212984) passed on the same pre-change source. The matched neck/arm evidence job remains separate.
- Exact old emitted shoe primitive: 14 triangles, 8 boundary edges (missing underside and toe). A closed original 16-triangle shoe replaces the open shell; its existing foot position, roll pivot and solved leg are preserved.

## Source changes and technical preflight
- Fitted role-specific straw/felt/wool crowns use the actual head's original scale, turning and head joint in both LODs. Merchant and smith bare-head appearance matches the existing detailed models; the unrelated unscaled compact cylinders are removed. Farmer brim and cap profiles are original geometry.
- Six fitted, sloping shoulder-cloth panels replace the broad rectangular board; redundant near/compact decorative boxes and merchant/forester board layers are removed. No authority, authored actor, asset license, new stock, RNG, save or route changes. Existing garment meshes and bone contracts are retained.
- Source compiled in isolated JS. Actual primitive source contract: 15 closed boot tests including negative/positive roll, 72 headwear pose cases, 3 mantle cases. Old missing headwear helper is a RED; old shoe separately audited for open boundaries. The new contract is wired to the existing same-world human geometry CI. No native FPS claim or fabricated visual result.
- Potential risk: role silhouette differences, hat/scalp contact across morphology, and per-role triangle differences; actual matched render and all-view Day121 budget are pending. No claim of full CI or independent reviewer. Rollback: revert this isolated presentation commit without save migration.
- Prior exact-source W534 source test failed with missing readPhysicalRoofEnvelope fixture dependency, W265 failed a stale consecutive-call regex. Neither is a new rendered outcome; investigate before whole-PR readiness.

## Strict outcome
A LOOK/FEEL/PLAY NOT PROVEN; B commercial reference FAIL. Workday clarity, full body animation, architecture, landscapes, true physical GPU frame timing, long unattended soak, complete blind critic comparison remain unresolved. Keep PR #64 OPEN/DRAFT.
