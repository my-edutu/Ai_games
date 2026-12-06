# Meridian Spiral — isolated architecture study

This is an original curved-course physics and rendering experiment within Marble Survival Tournament. It does not replace the current game, modify its careers, award a championship, or claim a commercial comparison win.

The current production authority has valuable tournament, persistence, event and replay systems, but its axis-aligned course model and absence of authoritative angular rigid-body state constrain curved, banked courses and physically simulated spin. This experiment tests a possible alternative before any adoption decision.

## Exact physical basis

The engine is the explicitly deterministic compatibility distribution of Rapier 3D, pinned to `0.21.0` under its Apache-2.0 license. Production dependencies are unchanged. Eight internal steps per public 60 Hz tick, eight solver iterations, two internal PGS iterations, eight CCD substeps, 0.15 m soft prediction, 0.1 mm allowed linear error and 120 Hz contact natural frequency are explicit. A documented setting is not by itself evidence of collision correctness.

Thirty-two equal-mass 0.28 m spheres start on the actual triangle mesh. Gravity, friction, a kinematic rotating capsule, and contact impulses provide all motion. No steering, velocity correction, rank-dependent force, scripted rescue or outcome selection is present. The recorded quaternions come directly from the rigid bodies. The physical triangle arrays also create the visible track and guard planes.

The diagnostic finish is the end of the ribbon. It is not yet a qualified tournament finish system. Bodies continue under physics after crossing; their subsequent falls explain the large unrestricted maximum speed in the audit. `maxLiveSpeed` excludes terminal bodies. Starting-slot balance, route variety, competition formats, collection after finishing and a production camera remain open design work.

## Preserved failures

The `evidence` directory retains exact source and results for earlier failed configurations. The initial one-step setting tunneled dynamic pairs. Eight internal steps alone still failed 85 of 205 phase-varied pair cases. Predictive contacts fixed that particular family; a separate 120 Hz configuration repeated all 205 cases. The first curved mesh used an incorrect inward rail winding; the next mechanism intersected the banked floor; the next orientation/contact configuration exceeded the 2 mm penetration gate. None of these discarded results is counted as passing.

The latest root-built v5 probe keeps v4 physical geometry and settings unchanged while extending its observation horizon to 60 seconds. It observes 32 diagnostic crossings by about 39.7 seconds, zero unresolved bodies and a sampled maximum pair penetration just under 2 mm. A same-process snapshot continuation matches. These are unreviewed observations from one authored course and one grid. They are not independent approval, cross-platform determinism proof, contact-completeness proof, fairness evidence or target-hardware performance acceptance.

## Required decisions before adoption

An independent critic must reproduce the retained defects and challenge stationary contacts, moving-body work, pair phase, oblique collisions, spin/friction, initially valid clearances, same-build cold restores, and mesh/collider agreement. Every relevant penetration must remain at most 2 mm, bodies must not cross through each other, stationary contacts must remain passive, and valid restored runs must preserve states and outcomes. The passing cases must not be selected after looking at the results.

The native workflow generates a new physical recording, then renders the saved positions and rotations in a local Chromium context. The recording is explicitly labelled as a physics study. Its normal-speed recording, held images, source hashes, raw frame intervals, camera poses, errors and geometry are retained for a separate visual critic. It provides no audio. Performance is measured on the CI software renderer and cannot establish intended-hardware performance.

The game's original acceptance criteria remain unchanged. This experiment cannot pass those criteria in isolation.

## Reproduce

```sh
npm ci
npm ci --prefix games/marble-survival/experiments/rigid-spiral --ignore-scripts
node games/marble-survival/experiments/rigid-spiral/simulate.cjs
npx playwright install chromium
node games/marble-survival/experiments/rigid-spiral/capture.cjs
```

Set `MARBLE_SPIRAL_OUTPUT` to keep generated evidence outside the source directory. Browser execution must use a supported, permitted environment. No sandbox workaround is supplied.

## Primary documentation

- [Rapier JavaScript rigid bodies](https://rapier.rs/docs/user_guides/javascript/rigid_bodies/): CCD, predictive contacts and kinematic next-pose semantics.
- [Rapier JavaScript colliders](https://rapier.rs/docs/user_guides/javascript/colliders/): triangle meshes, contact materials and collider geometry.
- [Rapier JavaScript changelog](https://github.com/dimforge/rapier.js/blob/master/CHANGELOG.md): explicitly deterministic package variants.

All course, architectural geometry and texture generators in this study are original. Marble art reuses the existing Marble Survival Tournament material module. No commercial game asset or branding is included.
