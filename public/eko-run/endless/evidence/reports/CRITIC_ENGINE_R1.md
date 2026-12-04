# Independent engine and movement critic — round 1

**Date:** 4 December 2026  
**Verdict:** **NOT ACCEPTED.** The deterministic runner is a material change of architecture, but this round has reproducible contact/progression defects and the captured motion fails the declared experience gate on the tested surface. This is defect discovery, not commercial or human-playtest approval.

## Scope and evidence

I independently read the new authority, worker, input/render adapter, character adapter and profile logic. I ran the authority/profile test suite, additional collision and progression fixtures, a worker scheduling/backpressure harness, and a recovery run. I independently decoded and visually inspected the actual captured `round-1/desktop.webm`, rather than accepting builder descriptions or judging a still alone.

The reviewed working tree is based on commit `ee20a248f2e588db6937027b1f9aec348dbba261`, branch `feat/eko-street-run-commercial-20261204`. The new files were uncommitted while reviewed. Fingerprints at review:

| File | SHA-256 |
| --- | --- |
| `src/endless/authority.mjs` | `230e1434c70082c11b60832e761d988ed93eaaa1e903bd191ac8517f3d13c086` |
| `public/eko-run/endless/runner-worker.js` | `0e4b9846eb9657fdfa3e01b561858c48408dc62482ceb9fca784cae1b5fd68ba` |
| `public/eko-run/endless/main.js` | `0d687f296b1c8d6908a16b79fa6c602e869e31c5a639954c04a103ae3924f97d` |
| `public/eko-run/endless/tayo.js` | `6ebeebdb13bac9dc47d44e4081a6d175c1996ac8eaa84719458ec8ce3d6546f8` |

The first abbreviated desktop capture failed during diagnostics: `audit()` called the character's metrics object as a function. The root subsequently corrected that call and recaptured. That corrected diagnostic is not counted as an outstanding defect below. Findings describe the inspected revision; later fixes require new evidence.

Evidence lives under `artifacts/eko-commercial/`:

- `round-1/desktop.webm`: actual 1280 × 720 capture, encoded at 25 fps, duration 140.12 seconds. Its latter part includes fresh district starts; it is not one 140-second uninterrupted run.
- `round-1/desktop-metrics.json`: associated browser and worker measurements.
- `critic-engine-r1/desktop-motion-contact-sheet.png`: decoded samples at five-second intervals, first 100 seconds.
- `critic-engine-r1/desktop-motion-24s-28s.png`: twenty consecutive 5 fps samples spanning the opening transition and first encounter.
- `critic-engine-r1/adversarial-results.json`: failed-row rewards, immediate hazard removal, slide input, grammar and risk-choice fixtures.
- `critic-engine-r1/sweep-results.json`: independent dense-sampling collision oracle results.
- `critic-engine-r1/worker-results.json`: bounded transport, pause/resume and reset results.
- `critic-engine-r1/pose-bounds.json`: actual skinned-vertex bounds for all four outfits.

**Motion limitations:** I inspected decoded temporal filmstrips, not a physical display or phone and not an equivalent commercial gameplay clip. The 25 fps file is an encoding rate; it is emphatically not evidence that the game rendered 25 distinct frames per second. Fine motion quality, exact input-to-photon latency, audio timing, thermal behavior and physical touch performance remain unverified. The desktop filmstrip and timing data are sufficient to establish large frame holds on this tested surface. Portrait capture was still being produced when this report closed.

## Blocking defects, in priority order

### 1. P0 experience gate: the observed renderer cannot deliver readable continuous motion

The canonical capture uses ANGLE Vulkan SwiftShader, Balanced quality, 1280 × 720 raster. The first uninterrupted autonomous segment produced these cumulative frame-interval measurements:

| Simulation distance | Renderer frames | Median interval | p95 interval | Draw calls / triangles |
| --- | ---: | ---: | ---: | ---: |
| 174.47 m | 49 | 749.9 ms | 1,349.9 ms | 32 / 56,256 |
| 335.44 m | 66 | 766.6 ms | 1,349.9 ms | 32 / 61,990 |
| 540.04 m | 82 | 833.2 ms | 1,716.6 ms | 35 / 61,640 |
| 901.46 m | 139 | 633.3 ms | 1,316.7 ms | 32 / 37,470 |

These are rAF/render-call intervals, not GPU presents, exactly as the telemetry labels them. They nevertheless measure a presentation loop hundreds of milliseconds apart. The 24–28 second filmstrip visibly holds the same pose and street for multiple 200 ms samples, then advances the world by a large amount. The obstacle approach and jump do not unfold through a readable continuous movement sequence.

The authority keeps advancing, with observed timing debt commonly 0–7 ms. That establishes deterministic simulation health; it does not establish playable human control. In this capture the simulation can traverse most or all of a maneuver while the viewer sees a frozen image. A 38 m logical observation radius cannot guarantee 1.1 seconds of useful **displayed** warning under these conditions.

**Required fix/evidence:** profile the actual slow render path, reduce or adapt rendering work, and repeat real-time player and autonomous captures at a usable cadence. Keep this a failure for the tested environment and retain physical-phone performance as **UNVERIFIED**. Do not turn the SwiftShader result into either a phone failure or a phone pass. Fewer draw calls alone do not satisfy this gate.

### 2. P1: a failed encounter still earns a clean jump/slide/dodge clearance

`authority.mjs`, `stepRun()` contact/clearance loop, approximately lines 265–290, resolves hazards individually but credits a row when *any* untouched hazard passes. A hit does not mark that encounter as failed.

Concrete isolated full-road barrier fixture, each barrier at distance 8 m:

1. No input; player stays in the middle lane.
2. Tick 36: `player.hit`, middle barrier, lives become 2.
3. Tick 48: `obstacle.cleared`, **left-lane** barrier, `action: "jump"`.
4. Result: `clearedCount=1`, `clearStreak=1`, `trickScore=40`, despite no jump and a failed obstacle.

The same error reproduces for full-road canopy and gap rows. A bus fixture also credits a dodge after contact. The shipped grammar produces the first three of those whole-road rows directly. The current test that checks hit/streak behavior uses a single hazard and therefore misses the encounter-level defect.

There is a related semantic problem in mixed rows: the action label is selected from whichever hazard happens to be credited, rather than the actual player maneuver. Passing a barrier in another lane can be announced as a jump.

**Required fix:** track encounter outcome explicitly. A row with contact must not restore a clean streak or award a clearance bonus. Settle each encounter once after its relevant geometry has passed. Derive the credited maneuver from authoritative player actions/clearance, or use an honest generic avoidance label. Add generated-row tests for contact followed by passage, multiple lanes and mixed obstacle lengths.

### 3. P1: contact makes the struck physical obstacle disappear immediately

On contact, `h.resolved=true`. `publicHazards()` excludes every resolved hazard, and `snapshotRun()` uses that filtered list for rendering. `reconcileHazards()` removes any missing model. A failed encounter therefore deletes the struck barrier, awning or entire danfo at the front contact instant, before the runner has passed its body.

The barrier fixture above has visible hazard lanes `[0,2]` in the first post-hit snapshot: the middle obstacle has already vanished. This is independent of slow rendering. With a 5.2 m bus, the authority can still be approaching most of the bus length when the model disappears. No break-up or obstacle destruction animation explains this rule.

**Required fix:** separate collision resolution from render lifetime. Keep resolved obstacles in render snapshots until they are behind the camera/player, with collision disabled as appropriate. If a particular object is intended to break, give that outcome an explicit visual state and lifetime. Record a real player collision, recovery and passage after the fix. The original round did not provide a readable real-time contact/recovery clip.

### 4. P1: district practice starts misrepresent the route being rendered

The authoritative district and HUD change on a practice start, while the renderer still builds Yaba from the run's distance zero. This is visible in the captured district screenshots and explicit in the canonical metrics:

| Epoch | Authoritative district | Distance | Renderer district |
| --- | --- | ---: | --- |
| 2 | Balogun | 127.81 m | Yaba |
| 3 | Marina | 94.96 m | Yaba |
| 4 | Oshodi | 64.86 m | Yaba |
| 5 | Victoria Island | 105.29 m | Yaba |
| 6 | Third Mainland | 96.78 m | Yaba |

Natural progression from Yaba to Balogun to Marina did change geometry. The problem is specifically the fresh starting district/renderer offset contract. The current district-selection evidence therefore does not establish that all six practice compositions work.

**Required fix:** pass and honor the starting district consistently, including segment generation and transitions. Verify geometry, HUD, hazard grammar and recorded district visits together for each starting district. The UI also identifies practice solely by `district !== 0`; choosing Yaba through the **Explore this district** control is currently recorded as a normal human run despite the settings copy promising separate practice records. Pass an explicit practice flag.

**Related naming issue:** the project coordinator identified the bridge reference as a Lekki–Ikoyi-style cable-stayed composition while the authority names it Third Mainland Bridge. I have not independently verified the source image in this round, so the reference identification remains attributed, not independently confirmed here. Resolve the name/geometry mismatch with an accurate original island-link label or the correct bridge composition before claiming specific cultural fidelity.

## Other material findings

### Active-run recovery and record settlement are incomplete in the inspected adapter

The worker serializes checkpoints and can restore saved state. The inspected `main.js` accepts only errors and snapshots; it neither saves checkpoint packets nor exposes an active-run resume path. Reloading or page disposal terminates the worker. Completed/explicitly settled local profile records are a separate feature and do persist.

Record settlement is also inconsistent: Back to the city calls `settleRun()`, while Start a fresh run calls `startRun()` without settling the previous run. Quitting to the menu can earn “Finish your first run” after only 30 ticks; restarting the same ongoing run loses those totals. Decide and state whether partial attempts count, then settle consistently. A checkpoint is not yet a user recovery feature simply because its serialization code exists. The root reported active recovery work underway after this finding; it was not re-reviewed here.

### Early jump input during a slide is silently discarded

A slide lasts 44 ticks, about 733 ms. Jump cannot cancel it. A jump pressed on its eighth tick was buffered for six ticks, expired, and never produced an airborne frame or a `player.jumped` event during the subsequent 60 ticks. This is reproducible in `adversarial-results.json`.

This may be an intentional movement rule, rather than a collision bug, but the current tutorial advertises uncomplicated up/down gestures and does not disclose the lockout. It needs a deliberate control decision and unfamiliar-player testing. A plausible repair is an immediate slide-to-jump cancel, with transition animation and tests; another is a clearly signaled commitment window. I did not inspect an authoritative commercial source establishing a specific cancel rule, so this is not presented as a documented Subway Surfers mismatch.

### Generated novelty is shallow even though the collision corpus is large

For a fixed district and seed, the obstacle-type sequence repeats exactly every eight encounter indices. Across forty sampled encounters per district, there are only five or six unique obstacle combinations. Two pattern IDs produce the same all-lane canopy structure, and two produce the same two-bus lane choice. Lane and spacing variation do not change that structural repetition.

The 30,000 encounter-validation samples are useful safety sampling; they are not 30,000 different authored situations. There are no staggered rows within an encounter, moving obstacles, branching paths, elevation changes or district-exclusive physical mechanics in this authority. The captured opening shows separated flat-road rows with substantial empty travel between them.

For the stated commercial variety goal, add genuinely different validated situations and transitions, then test connected sequences rather than only isolated rows. Preserve readable anticipation and recovery; adding density without checking entry state would create a new fairness problem.

### Input latency telemetry does not correlate requests with their actual application

`sendAction()` sends `inputId`, but the worker drops it. The UI checks only the most recent outstanding input and searches the rolling event list for a matching event type at `event.tick >= inputSnapshotTick`. A previous event on the same snapshot tick can satisfy that check, including when the new boundary-lane action has no effect. Earlier overlapping inputs never get matched once a newer input replaces `output.lastInput`.

Consequently the reported percentile excludes unobserved commands and can attach the wrong event to a command. It cannot support the declared p95 control budget. Echo input IDs and applied ticks, account separately for accepted, buffered and intentionally rejected commands, then correlate the first actual rendered response. The existing label correctly admits it does not measure display latency; retain that distinction.

## What survived independent challenge

These are bounded engineering results, not acceptance of the complete game.

- **Swept contact implementation:** the collision code intersects a common time interval across lateral, forward and vertical axes, rather than testing independent per-axis envelopes. An additional 12,000-transition dense-sampling oracle, using 1,024 subdivisions per tick, found 2,467 contacts and no disagreements. Coverage included 10,001 lateral transitions, 850 ascending and 587 descending transitions, plus 392 slide-state transitions. This is sampling, not a proof over all states or speeds.
- **Existing tests:** all 13 authority/profile tests passed, including 30,000 generated encounter samples, deterministic restore/replay, hidden future independence and eight ten-minute accelerated autonomous seeds. These tests do not exercise the browser or repair the reproduced multi-hazard scoring error.
- **Finite pilot perception:** the policy consumes public hazards/coins within 38 m and has a 12-tick hazard reaction delay with decisions every six ticks. I found no seed or generated-future access in its actual observation path. The finite policy memory is rebuilt from visible hazards.
- **Actual reward preference exists:** for the same bus/canopy/clear mixed row, the pilot selected the canopy reward line from the bus and canopy entry lanes, but retained the clear lane when already there. It is not merely obeying an exposed `safeLane` field.
- **Induced recovery:** seed `critic-recovery`, hard difficulty, no player action until a hit at tick 168 / 39.281946 m. Switching to the public-observation pilot then ran 18,000 more ticks to 5,363.235581 m with two lives, no additional hit and no stationary ticks. Memory held at most six hazard IDs. This is accelerated simulation; a readable rendered recovery remains unverified.
- **Worker lifecycle/backpressure:** in a virtual-clock worker harness, withholding acknowledgements for four seconds emitted only two snapshots, at ticks 0 and 2. A valid acknowledgement delivered the current state at tick 240. Five paused seconds preserved tick 240; resume advanced normally. Restart moved to epoch 2, and an epoch-1 acknowledgement did not corrupt the new run. The harness returned no errors. It validates protocol behavior, not real browser thread scheduling.
- **Slide geometry:** measured all four actual skinned outfits. Their sampled slide tops were 0.968–1.011 m, under the 1.10 m canopy opening, with minimum vertices above the road. The collision body is shorter, 0.76 m, so the volume is forgiving rather than a mesh-exact envelope. This particular under-canopy silhouette does satisfy the opening at the sampled pose. Jump/landing smoothness cannot be certified from the slow captured cadence.

## Commercial comparison and decision

**Commercial movement/controls comparison: UNVERIFIED.** No equivalent uncut Subway Surfers City or Temple Run 2 gameplay footage was independently available for this review. I did not use promotional imagery to infer input latency, collision behavior, cancel windows or movement superiority. This is not a blind or source-masked comparison ballot.

**Integrated acceptance: FAIL / NOT ACCEPTED.** Fix encounter outcome accounting, preserve contact geometry through recovery, correct the district-start contract and obtain playable real-time presentation before a new acceptance round. Keep incomplete active-run recovery, control telemetry and sequence novelty visible in the backlog. The evidence currently supports a functioning deterministic runner core with bounded autonomous simulation; it does not support a commercial-quality movement or player-experience claim.
