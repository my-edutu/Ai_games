# Round 7 character contact candidate

## Status and scope

Character implementation candidate, frozen for root integration, actual recording, and a fresh independent character critic. **This is not an animation-quality or commercial-benchmark approval.** No browser or video decoder was used by this builder. The builder inspected the retained Round 6 guardian, cover, passage, and exit PNGs and the Round 6 independent integrated review before proposing the change. Root subsequently observed and froze the current native baseline at `artifacts/maze-adventure/round7-baseline-20261206` before authorizing edits.

Baseline source: `abc86e780334b6eead9842386f7417a6d9a73ee4` on `feat/maze-adventure-gauntlet-20261204`. Applicable guidance: root `AGENTS.md`, the Tideglass adventure plan, and the local game-feel/VFX, creative-direction, performance, and game-physics skills. Scope remains AI Maze Escape presentation; no simulation, world, camera, audio, app, or other-game source was edited by this builder. No commit was made.

Changed files:

- `public/ai-maze-escape/characters.js`
- `public/ai-maze-escape/adventure-pose.js`
- `tests/phase3/maze-adventure-character-contact-round7.test.cjs`
- this review record

`adventure-rig.js` is unchanged. Root owns the scene integration and supplies `createWarden({balanced, adventure:true})`; legacy constructor defaults retain their existing behavior.

## Baseline cause

The original adventure scene already supplies measured public travel distance to both actors. Pip used it only to advance sinusoidal hip and knee rotations. Thornback ignored it and advanced a time-based leg cycle. A read-only probe using the old source produced the identical foreleg rotation after the same 20 updates with per-update distances of zero, 0.01, and 0.15.

The former Pip concealment solve preserved ankle height but posed both legs symmetrically. Checkpoint recovery was a linear crouch reduction with a head tilt. Escape used an arms-out pose and a recurring vertical bounce. The retained critic acknowledged the silhouettes and identifiable victory pose but did not find evidence of convincing anticipation, weight transfer, contact, and resolution.

## Changes and public input contract

### Connected support and travel

A per-rig two-link solve operates on the original connected hip, knee, ankle, and claw joints. The host still owns root position and floor elevation. The solver only reads that presented root, measured `travelDistance`, `heading`, public pose inputs, and the bounded presentation delta.

- Travel advances a bounded distance phase. A held frame with zero travel does not run a walking cycle even if its `moving` flag remains true.
- Pip alternates two support feet. Thornback alternates two tripods with a short interval of overlapping support.
- A supported foot retains a world-space contact while the torso passes over it. A swing follows the observed root displacement, including the side step into a mechanism stance.
- The original limb lengths remain fixed. A large heading change clamps a contact to the reachable region rather than extending a limb. This may require a small replant on a sufficiently large turn; it never changes the actor root.
- A foot already in the air settles vertically on a stop, preserving its horizontal placement.
- A published relocation, recovery entry, terminal release, or reduced-motion transition re-establishes contacts. No interpolation through an unobserved room is introduced.
- Sole and claw targets preserve the original deck clearance. Pip's ankles remain at 0.115 local units, and Thornback's lower claw endpoint remains at 0.05 local units. An existing upper pincer hinge folds slightly so its tip does not scrape through the floor while the lower claw bears weight.

The per-rig vectors, matrices, quaternions, and foot records are allocated once. No meshes, materials, lights, effects, random draws, commands, or gameplay observations are created during a frame.

### Pip's acting

The adventure torso now transfers weight with the support cycle. Concealment folds the knees, tucks the lantern and free arm into the silhouette, and retains a head bearing only when that bearing was supplied publicly. World-space counter-rotation keeps the attached lantern hanging under gravity while the torso leans.

Checkpoint recovery uses the already published recovery phase: an initial reorientation hold, a supported rise, and a return to the normal posture. It does not depict a fabricated collision, attack, fall, or traversal from the prior cell. Both feet remain connected to the deck. The original terminal loss expression takes precedence over recovery and concealment.

Escape begins only when the caller supplies the arrived result. A bounded 2.5-second presentation clock lets the shoulders and lantern rise, then settle. It does not restart a bounce after the gesture finishes. Reduced motion uses one settled pose. Result withdrawal clears the gesture.

The existing glove solve still uses the current physical wheel grip or inscription latch. Its public target, reach limits, and connected shoulder/elbow solution remain intact.

### Thornback's acting

Only the adventure constructor option enables the new ordinary locomotion and restrained carapace pose. The six claws support the existing body, the mask leads a public turn, and disclosed pursuit tensions the attached shell and face. Existing anatomy and materials remain present. Legacy court callers and their witnessed encounter/counter choreography retain the original paths.

## Verification

The initial focused contact test file failed six of eight tests against the baseline for the expected contact, travel-partition, stopped-walk, recovery, and escape defects. Two existing behaviors already passed. The implementation then passed the new contact tests and the affected existing tests.

Commands run:

```text
node --test tests/phase3/maze-adventure-character-contact-round7.test.cjs tests/phase3/maze-adventure-motion.test.cjs tests/phase3/maze-3d-characters.test.cjs
```

Result before the final upper-pincer clearance correction: **37/37 passed**. This includes all legacy character tests and the existing tests that measure the real moving wheel grip and inscription latch against the connected glove.

```text
node --test tests/phase3/maze-adventure-character-contact-round7.test.cjs
```

Result after the final correction and actual pincer-vertex regression: **11/11 passed**.

The new tests measure actual ankle and claw endpoints through the Three.js hierarchy, including world contacts under root travel. They compare the same total travel split across 90 and 9 updates, exercise held frames and large turns, move the root to a raised checkpoint, and verify unchanged supplied root coordinates. Separate tests inspect actual boot vertices during walking support, concealment, and recovery, and the actual claw/pincer vertices through a complete stride. They also cover finite staged recovery, terminal-loss priority, bounded escape resolution, static reduced motion, unchanged geometry/material identity, and exact shared-resource release at teardown.

These measurements establish contact and interface properties. They cannot establish how the performance reads in actual gameplay footage.

## Resource and CPU evidence

The material-batched mesh counts are unchanged:

| Actor | Original rigid parts | Material groups | Vertices |
| --- | ---: | ---: | ---: |
| Pip | 50 | 15 | 27,372 |
| Thornback | 120 | 8 | 48,024 |

A brief Node-only sample used 30 warm-up updates and 200 measured updates per actor/source, including the existing CPU rig batching but no renderer, readback, or encoder:

| Actor/source | p50 ms | p95 ms | p99 ms | Worst ms |
| --- | ---: | ---: | ---: | ---: |
| Pip baseline | 0.186 | 0.332 | 0.526 | 4.113 |
| Pip candidate | 0.240 | 0.331 | 0.453 | 0.592 |
| Thornback baseline | 0.319 | 0.456 | 0.539 | 0.717 |
| Thornback candidate | 0.345 | 0.405 | 0.465 | 0.636 |

This is an indicative bounded CPU check, not a statistical speedup claim, frame-rate result, hardware certification, or solution to the earlier software-rendered capture's slow frames. The comparison completed before root's instruction to wait for the active render profiler reached this builder. Root was informed immediately that this roughly 1.3-second tool window could overlap and contaminate that separate measurement; no further CPU/resource comparisons were run. The final short pincer correction test was disclosed separately as correctness work.

A measured fully concealed candidate eye height at the scene's 1.12 scale is approximately **1.134 world units**, with torso Y approximately **0.504 local units** at that sampled breathing time. The world builder was notified so cover and camera decisions can use the actual body rather than an assumed standing height.

## Required next evidence

Root owns the candidate recording. A fresh independent character critic must inspect continuous rendered movement, turning and stopping; concealment and public threat response; an actual checkpoint recovery; physical wheel and latch contact; and arrived escape through restart. The critic must distinguish local geometric correctness from readable weight and acting. The candidate remains unapproved until that evidence is reviewed, and the requested commercial benchmark remains unmet rather than being inferred from these tests.
