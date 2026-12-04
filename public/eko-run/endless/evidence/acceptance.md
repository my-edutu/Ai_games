# Eko Street Run — commercial comparison contract

Date: 4 December 2026. Baseline: `ee20a248f2e588db6937027b1f9aec348dbba261`, open draft PR #51. Work is isolated on `feat/eko-street-run-commercial-20261204`.

## Acceptance comes from the experience

Primary reference: [Subway Surfers City](https://subwaysurferscity.com/), with classic Subway Surfers for immediate gesture readability, [Minion Rush's production account](https://www.gameloft.com/blog/players/minion-rush-massive-update-developers) for stylized geometry, material hierarchy and character menus, [Temple Run 2](https://imangistudios.com/thegames/temple-run-2/) for traversal variety. Sonic Dash and Crash Bandicoot: On the Run! are specialist pace/route references. GTA V is an urban composition reference, not a mobile performance or copied-asset target.

Reference motion which cannot actually be played is UNVERIFIED. Official promotional art does not count as gameplay. Reference images and music are not licensed game assets and will not be shipped as such.

## Baseline and reason for replacement

The existing 3D renderer, original Tayo styling, six-district idea, deterministic simulation, public command boundary, collision tests, quality settings and original synthesized audio are valuable prior work. The legacy preview remains available. The previous live authority is a side-view x/y platformer rather than a lateral endless runner. An independent source/runtime auditor reproduced an indefinite default-seed stop at x=93.393589 m, tick 1419 after 600 stationary ticks. Generated routes contain no vault colliders although the UI advertises vaulting. Player inputs wait for a 65ms HTTP polling interval and network completion; the pilot acts directly at 60Hz. Reset packets with lower ticks can freeze the connected renderer. Profile and run history do not persist in the live host.

The new Eko-only runner authority therefore has its own explicit version and save boundary. It is one module shared by a local worker and headless validation. The old rules are not silently reinterpreted. Both human and AI play use the same command vocabulary, movement and swept collision geometry. The AI receives finite visible observations, no generated future or seed.

## Art constitution

Premium stylized Lagos: sculpted, expressive African characters; warm mineral plaster, shaded arcades, tailored shopfront proportions, ochre danfo silhouettes, contemporary glass and infrastructure, lush roadside planting, restrained textile accents. Broad geometry and believable materials should read in motion. Open decision corridor before decoration. District changes alter spatial composition: Yaba mixed-use avenue; Balogun market arcade; Marina waterfront; Oshodi interchange; Victoria Island boulevard; bridge skyline reveal. These are original compositions, not literal reconstructions. Disorder and poverty are not the city's defining aesthetic.

## Required comparison protocol

Record the exact source revision, seed, mode, device/GPU, quality, raster size and capture method. Compare real 60–90 second gameplay clips at matched aspect ratio, resolution, camera/hero scale, obstacle density and environmental conditions. Include five-minute uncut pacing sessions and failure/recovery. Do not compare a commercial trailer montage to raw play, or promotional renders to engine captures. Use randomized labels and record recognition; recognizable characters mean source-masked, not guaranteed blind. Builders cannot approve their own work.

Representative scenarios: opening/control learning; daytime street; dense market; modern boulevard; waterfront/bridge; district transition; night; rain; jump/slide/lane sequence; hit/recovery; human risk/reward route; autonomous decision and record. Minimum three physically distinct district compositions, two modes and portrait/landscape.

Score environment, character, motion, readability, camera, interface, rhythm, cultural specificity, spectator clarity and overall preference. Record timestamped observations and exact fixes. A numerical average cannot waive an unavoidable obstacle, hidden route, unresponsive control, animation/contact mismatch, misleading progression or unstable frame delivery.

An integrated commercial win requires at least three independent critics, majority preference in every category, at least 80% of scenario ballots favoring Eko, repeated over three independently captured rounds, plus unfamiliar human playtests. Agent review is useful defect discovery; it is not a substitute for human enjoyment, Lagos cultural review or physical phone testing. Until those exist, quality remains NOT ACCEPTED.

## Proposed engineering budgets — targets, not results

| Tier | Actual device requirement | Rendering target | Input/display target |
|---|---|---|---|
| Low | Low-end Android, including the user's Redmi 9A class | 30fps, p95 ≤33.3ms, p99 ≤50ms | p95 ≤100ms |
| Medium | Representative contemporary mid-range phone | 60fps, p95 ≤16.7ms, p99 ≤25ms | p95 ≤75ms |
| High | High-end phone | 60fps with richer visuals, same pacing limits | p95 ≤75ms |

Measure warm and thermally sustained play, loading, input-to-display, memory/resource slopes and background recovery. Chromium SwiftShader measurements are software-rendering evidence only. MacBook Air M1 and viewport emulation are development surfaces, not physical-phone certificates. Never substitute requestAnimationFrame callback count for GPU presents.

Behavior gates: fixed 60Hz replay; no outcome affected by render cadence; finite legal AI observations; minimum 1.1s obstacle anticipation at maximum speed; swept lateral/forward contacts; physically achievable generated paths; at least 10,000 encounter samples per difficulty band; bounded entities, geometry and history; real-time render soak in addition to accelerated simulation; separately recorded human and autonomous play.

## Current status

Baseline actual desktop and portrait videos and screenshots captured locally. Baseline shows a primitive side-view street and persistent autoplay stall. Desktop final sample 136 draw calls, 89,436 triangles and reported 1fps; portrait 114 calls, 94,264 triangles and reported 6fps on ANGLE Vulkan SwiftShader. These are not mobile performance results. Baseline captures also show missing font glyphs in this browser environment, so typography comparison requires a bundled-font recapture. No commercial preference win, physical-device result or unfamiliar-player result exists.

Next evidence must be generated from the integrated runner, reviewed independently, and used to direct fixes. The progress page must retain losses and unknowns as prominently as improvements.
