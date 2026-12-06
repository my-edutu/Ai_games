# Recorded visibility camera candidate

**Status:** candidate for ordinary native capture and fresh independent review. This document does not approve its composition, animation, sound, performance or commercial quality.

## Source and scope

Isolated `maze-camera-visibility`, based on `4b70af42499b0d3dff2345d617ca193109ad3e13`. Production changes are limited to camera composition, visibility targets and visibility queries in `adventure-scene.js`, `adventure-motion.mjs`, and `adventure-world.js`. No renderer, material, physical actor pose, authority, host, audio, foliage shape, gantry, ballast staging, action queue, checkpoint or arrival code was changed. MAIN, frozen Round 9 captures and the material worktree were not edited. Exact source hashes are in `recorded-visibility-source-freeze.json`.

## Recorded failures and reproduction

The locked Round 9 world and camera reports both preferred K over M but rejected commercial quality. They identified the archive approach at native 25.064 s, the partially obscured guardian at 36.505–38.191 s, and a gantry post crossing the working character/handle at 44.485–46.087 s.

`tests/fixtures/maze-round9-visibility-observations.json` preserves 30 resonance and 44 ballast observations from the original JSONL, including unmodified public snapshots, actual camera/actor positions, action phases, capture clocks, and source journal/video hashes. The oracle reconstructs those observed relationships with the real original rig and world triangles. It does not invent a 160 ms clock. It also does not claim that sparse observation times map one-to-one to native PTS or that unseen intermediate animation can be reproduced exactly. The native timestamp ranges identify the critics’ actual frames; sequences 69, 89 and 114 identify the corresponding recorded relationships used by the geometry regression.

All three tests failed before the fixes while the old solver reported `[0,0,0,0]`. Actual triangles blocked Pip’s head/torso/boots/gloves behind the reeds, one guardian pupil and a foreleg at the doorway, and one connected glove and eye at the gantry. Preserve `recorded-visibility-red.txt` and `recorded-visibility-original-geometry.jsonl`; do not replace the rejected source evidence.

## Mechanism and expected shot change

1. **Real cover now blocks moving subjects too.** The previous query only considered reed triangles when a settled hidden occupant had a target within .85 m of its root. The new query uses the actual bent instance matrix, a cached real bed bound, then each intersected clump bound before its triangles. Geometry is unchanged. The archive approach now selects a low angle beside the foreground bed instead of believing the obstructed root rays are clear.
2. **Connected physical cues extend the old body/support rays.** The scene protects actual eyes, helmet/head, torso, boots and gloves, plus the guardian’s eyes, mask, shell/shoulder joints and foreleg pincers. Hidden-head mode still requires the rendered body to be settled; only then is the intentionally concealed lower body exempt. Both complete actors still participate in the safe-frame fit.
3. **The whole accepted push is prepared before motion.** The action sweep samples the actual connected hand/body plane along the already witnessed adjacent edge at <= .24 m spacing. The camera can choose two additional side bearings, within the original +X/+Z quadrant, before raising pitch. A successful low shot still holds through the interaction.
4. **Prediction has no rendered side effects.** Future rays query only the actual staged trolley’s opaque pieces translated to that same witnessed point. Current-picture rays use its actual present location. Gantry posts, other loads and functional supports remain fixed blockers. The API rejects another owner, a vertical offset, or a location outside the accepted adjacent push. It does not write transforms, instance buffers, action progress or geometry caches.

At the recorded relationships the solved pitches are .46, .54 and .46 radians. The full captured push has one .46-radian side shot (bearing 1.4609 radians, distance 12.90 m) whose protected actual cues remain clear at all nine sampled recorded phases. The shot search evaluated 25 candidates in that case. These are geometry measurements, not image approval.

## Verification and bounds

`node --test tests/phase3/maze-adventure-recorded-visibility.test.cjs` is 4/4 green. It compares the candidate against actual opaque triangles, checks complete actor bounds at 16:9, 390:844 and 844:390, exercises the recorded full push, rejects unwitnessed prediction and verifies every actual mesh matrix plus staged ballast diagnostics remain unchanged by prediction. The target’s own physical handrail surface is recognized only when the connected endpoint actually lies within that exact handrail mesh; the oracle never exempts a cart or installation.

The affected camera, composition, world composition, motion and ballast presentation-boundary checks are 34/34 green. This includes the accepted push before checkpoint recovery, the packaged Worker boundary, full body fitting, public-only bridge staging and exact cutaway restoration. Syntax and whitespace checks pass. Commands and results are preserved in `recorded-visibility-focused-tests.txt` and `recorded-visibility-green.txt`.

The composed search has at most 7 pitches × 7 bearings × 4 offsets plus one previous shot: 197 candidates. Physical cue additions are capped at 48 per actor. Each push sweep accepts at most eight current connected points and one already witnessed <=3.201 m translation, giving at most 120 points for the current eight-point scene plane. Cover broad phase uses cached real bounds and avoids casting through every clump. The retained scene and fixture limits bound storage. Native performance remains unmeasured for this candidate.

## Remaining limitations to carry into capture

The intermediate exact-scene/no-draw exercise used the previous .32 m sweep and synthetic 160 ms cadence, with its own source hashes preserved. It retained zero body crops over 756 resonance and 333 ballast draws, but the stronger contract now reports 8 and 7 frames of current obstruction, respectively, and one anticipated ballast frame. Some cover-entry frames need a high clearance shot; the synthetic resonance maximum reached .959 radians and 24.85 m, and ballast reached 1.110 radians. The final .24 m sweep and diagnostic-counter-only additions were verified by the focused recorded tests, not by repeating that broad synthetic run.

Do not present those residuals as fixed, and do not use another zero counter as proof of visibility or atmosphere. Native ordinary footage must decide whether the previously preferred closer, calmer composition survives these repairs. The fresh critic should inspect the entire approach, search encounter and first full push, including shot transitions, functional post continuity, actual hands, both actors, and the mechanism-to-route payoff.
