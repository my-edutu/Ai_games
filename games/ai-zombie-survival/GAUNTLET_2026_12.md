# AI Zombie Survival — December 2026 Gauntlet

## Active objective

Build a beautiful persistent survival game around limited knowledge, scarce resources,
recognizable people, meaningful cooperation, and a visibly abandoned world. The user
has deferred streaming integration; game quality is the active priority.

## Source and isolation

- Starting source: PR #50, `47263f7a5d0e370015f1b53790e368093b51aa1d`.
- Work branch: `feat/zombie-persistent-survival-gauntlet-20261204`.
- All edits belong to `games/ai-zombie-survival/`.
- PR #39 is the earlier 2.5D base. The 56 previous Gauntlet iterations are retained.

## Baseline actually observed

The unchanged source passed 84 tests. A recorded 1280 × 720 Chromium / SwiftShader
session observed the original six survivors cluster toward the same civilian rescue,
fall from six to three alive, and restart with a new seed. Samples cover 189 seconds
of wall time; a later screenshot timed out under rendering load. This is not a
successful long-run test. The capture environment also produced missing text glyphs,
so that recording cannot certify HUD typography.

Three isolated production-rule probes reproduced zero personal-ammunition refill
despite 60 rounds in storage; zero loot collection after 43 simulated seconds from
home; and full health/stamina after 43 seconds with no food or water.

The original browser FPS calculation discarded intervals above 500 ms. Its FPS
display cannot establish smooth performance. The old CI admitted high frame-time
tails and deliberately frozen tick-zero scene captures.

## Reference standard

Days Gone PC is the whole-scene visual reference. The Last of Us Part II supplies
human and motion references; State of Decay 2 supplies community consequences;
Project Zomboid supplies scarcity/persistence; Dying Light 2 supplies reclaimed
architecture. Their assets and branding are not used in the game.

Actual official stills were inspected. Commercial motion comparisons remain
unverified until playable footage is inspected under comparable conditions.
An anonymous first still comparison preferred the commercial reference; the critic
correctly rejected it as a matched gate because cameras, scenes and lighting differed.

## Current ownership and sequence

1. Simulation builder: versioned perception, needs, conservation, cooperation,
   navigation and continuation in the same changed world; focused red tests first.
2. Rendering builder: retained GPU-skinned actors, coherent adult proportions,
   distance-driven locomotion, bounded geometry, material and environment work.
3. Integrator: cinematic camera, quiet HUD, honest telemetry, licensed surface
   assets, recording harness and evidence page.
4. Separate critics: inspect actual new captures and motion sequences; reject
   source-only or test-only quality claims and return specific failures to builders.

## Open quality gates

Commercial character/animation/environment parity, controlled blind motion review,
deployment-hardware frame pacing, multi-environment extended survival, perceptible
relationship diversity, and nonrepetitive progression have not passed.

No build milestone or successful unit test closes these gates.
