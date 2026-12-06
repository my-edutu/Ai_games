# Ballast house world candidate

## Scope and status

This opt-in presentation work uses only the sanitized `adventure.ballast` observation, disclosed cells/reciprocal passages, published activity and observed bridge state. It reads no private world, release proof, solver witness or seed. The resonance chapter keeps its prior rendering when the additive branch is absent. Runtime ownership is `public/ai-maze-escape/adventure-world.js`; the scene, character acting, host selection, HUD and audio remain with their respective owners.

This is an implemented candidate frozen for actual capture and a separate rendered critic. It is not a rendered quality approval. The captured Round 8 resonance candidate remains isolated and unchanged. Its subsequent independent rejection is preserved; this conditional ballast work does not resolve that verdict or change the resonance cover/vista/refuge geometry.

## Installed purpose and composition

Pip restores a working harbour's weighing and bridge system. The room should read as a ballast house: massive salt-worn brick retaining walls, structural timber lifting frames, iron rubbing rails, local warm work lamps, and a worn continuous stone floor. Foreground quay walls stay physically low; tall elements belong to disclosed solid boundaries. No invented inaccessible upper room is presented as another playable route.

The machinery has a common scale and construction language. Low riveted bogies carry one or two separate stone ballast blocks. Each block count is also cut into metal load plaques. Matching pressure beds repeat that shape/count language, allowing the weights to be understood without color. Supported flush rails and mechanical junction plates explain every permitted trolley axis. A return capstan, fairleads and installed tethers explain how Pip can reverse one accepted push from the station. Pressure transmission reaches a visible bridge pawl; a latched bridge stays open after a later return.

One timber lifting gantry can span two or three already disclosed contiguous rail cells. Its four iron shoes remain in the supported cell corners, outside the cardinal walking lanes. It has open cross-bracing, a fixed suspended loading block and one caged work lantern. It cannot span cover, bridge cells, a closed boundary or an unknown continuation. The complete solid structure participates in camera clearance. No lifting action is invented.

The capstan has two independent barrels. A push pays out only its own attached tether; the actual change in routed cable length rotates that barrel. A return turns the real hand crank and winds the same cable. Each cable retains its attached tow eye rather than jumping between drawbars during a reversal. Dynamic cable points remain bounded by disclosed cells plus the finite remembered push trail.

All functional movement uses real connected meshes. No cargo teleport, remote hand contact, invented plate engagement, unobserved bridge release or glowing pickup substitute is permitted.

## Shared temporal interface

The agreed normalized action phase is:

| Phase | Physical presentation |
| --- | --- |
| 0–0.32 | Approach, attach the left glove by 0.28, plant and load. Trolley stays at its published starting position. |
| 0.40–0.86 | One actual adjacent displacement, using `smoothstep((phase - .40) / .46)`. Wheel rotation, trolley root and Pip traversal share the resulting distance. |
| 0.86–1 | Trolley remains still while the pressure bed settles and the actor releases. The bridge remains held until settlement finishes. |

`world.ballastAction()` exposes the staged public action and its actual movement fraction. `animate(..., {activeBallast:{tick,phase}})` advances it. `ballastPending()` allows the scene to retain that action until its physical consequence completes. `ballastAnchor('push'|'return', target, side=-1)` returns an actual attached grip. `ballastObject()` exposes the active complete machinery for framing.

The action also exposes `position:{x,y,z}` from the actual displayed trolley root after pressure settlement. `currentlyVisible` requires the public visibility list and a current sight timestamp. It is separate from remembered position and `lastSeenTick`. Audio may use the position only under that visibility gate. `interactionObject(winch.cell)` returns the discovered physical capstan for studying its reverse-arrow plaque; generic `interactionAnchor()` deliberately supplies no reading contact. The actual crank anchor remains action-specific.

The rear push crossbar lies 1.20 m behind the trolley centre at 0.95 m height, with two grip points at ±0.24 m. The character builder verified a root 1.65 m behind the trolley against the actual moving crossbar on all four axes. The left glove retains surface contact, the loaded stance stays supported, and the revised chest clears the handrail. The return stand is cell centre plus `(.52,0,-.19)`, heading π; the full real crank arc passes the same connected-arm check. A remembered return preserves the source `lastSeenTick` and reports current visibility separately.

## Verification

The initial four world tests failed before implementation. Additional focused regressions reproduced missing push-driven drum payout and a required supported gantry before those behaviors were added. Nine world tests now cover resonance scene identity and optional-resource cleanup; continuous supported rails at reciprocal disclosed seams; no connection through a known wall or unknown cell; physical load counts and wheel assemblies; contact-gated displacement and moving anchors; settlement before bridge release; stale-sighting return and attached crank/tether; real wheel support on a depressed weighing bed; the bridge retaining pawl after unloading; and the ordered-public-frame boundary below.

The retained resonance scene fingerprint is `d2b88cceb5f49e6846aa994b7bec0e494294c4d6dcae855f98eb8272ba4f7557`. It includes active instance matrices/colors, object transforms/visibility and material appearance. It matches the pre-ballast source and matches again after switching through the optional chapter. Unrendered empty color buffers are excluded; optional material and pool counts return to the resonance baseline.

The final combined selected world, motion, acting, connected contact and browser-ESM suite passed **52 tests**, including all nine ballast world checks and all seven ballast character/contact checks. These are correctness checks, not visual or commercial approval.

```sh
node --test tests/phase3/maze-ballast-world.test.cjs tests/phase3/maze-ballast-character-acting.test.cjs tests/phase3/maze-adventure-world-round8.test.cjs tests/phase3/maze-adventure-world-round7.test.cjs tests/phase3/maze-adventure-motion.test.cjs tests/phase3/maze-adventure-acting-round8.test.cjs tests/phase3/maze-adventure-character-contact-round7.test.cjs tests/phase3/maze-browser-module-syntax.test.cjs
```

A Node-only probe consumed 240 normal public snapshots over three runs and two escapes. All active transforms were finite, no instance capacity dropped content, and disposal cleared pools and active fixtures. Observed maxima were 1,308 static instances, 253 fixture instances, 48 fixture batches, 12 active fixtures, 18 shared geometries, 25 materials, seven textures, 37 pools and three shadowless lights. This is bounded CPU/resource evidence, not native GPU or frame-rate evidence.

## Open integration gap: accepted push followed immediately by recovery

The same normal public probe staged sixteen pushes but exposed two changed loads whose accepted push frame is not emitted separately before recovery. The world deliberately does not infer or publish a completed pushing performance from those recovery-only snapshots. The current scene's required opaque-new recovery draw hides the update; that is not evidence that the push was shown.

| Public before | Public after | Own-action memory |
| --- | --- | --- |
| Tick 35, Pip 76, double load at 75 | Tick 37 recovery at checkpoint 62; load at 74, moved/seen at 36 | Pending returns 2 → 3 |
| Tick 59, Pip 76, single load at 93 | Tick 61 recovery at checkpoint 62; load at 110, moved/seen at 60 | Pending returns 4 → 5 |

Both movements are adjacent on disclosed reciprocal rails, but current activity is `recover`. Root and the authority/presentation owner must provide the true public intermediate accepted-push snapshot before the recovery snapshot and consume them in order. The focused fixture verifies that such an ordered frame stages correctly and that a recovery-only frame increments `unmatchedMoves` instead of inventing a shown action. No world fallback inference, private-state read or playback change was added to bypass this gap.

The agreed integration direction is a bounded actual sanitized snapshot retained immediately after the accepted push/perception and before the guardian substep, delivered only when that same step then recovers. Host and Worker must reserve the push's presentation interval before delivering recovery. That authority/presentation implementation and its source-trace verification remain outside this frozen world candidate. The world keeps strict current-action matching.

The separate rendered critic must assess room composition, machinery legibility, weight and effort, line-of-action continuity, pressure-to-bridge causality, cover/refuge continuity, camera obstruction and native frame cadence.
