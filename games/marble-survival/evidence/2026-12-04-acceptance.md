# Marble Survival Tournament — acceptance contract, 4 December 2026

Baseline: `0e42eb4bd5020c84bc3c66f448087d2b81fc12f3`, current PR #45 head.
Isolated development branch: `feat/marble-premium-gauntlet-20261204`.
This contract precedes new comparison scoring. A missing measurement is UNVERIFIED.

## Authority and simulation gates

- Every winner and qualifier must be explained by recorded physical state and the published event rules. Zero invalid champions, post-finish reordering defects, involuntary position teleports, NaN states or unreported fallback courses in the declared corpus.
- Identical solver/config/content versions, seed and external-event log must reproduce checkpoint and outcome checksums. Tests include restart/restore, presentation disabled and irregular render timing.
- Adversarial collision cases include thin walls, grazing sphere contacts, moving machinery, high velocity, ramp transitions, simultaneous finishes and dense starting grids. No silent tunnelling through outcome-critical geometry at supported settings.
- Late-round starts use the actual participant population with geometrically fair start placement. Audit per-slot/identity outcomes on at least 256 seeds before claiming balance. Publish counts and confidence intervals; small smoke samples are diagnostic only.
- At least three mechanically distinct events must complete autonomously: gravity-driven race, technical obstacle trial and survival competition. Geometry, hazards and eligibility must serve the event rules. No cosmetic-only obstacle is presented as a collider.
- Identities persist across tournaments; histories derive from completed authoritative results and are idempotent across restore/restart. Records, championship titles, points and rankings must reconcile with the result ledger.
- A 100-tournament accelerated campaign has zero quarantines, invalid transitions or stalled terminal states. A 24-hour target-host soak and recovery exercise are separately required for continuous broadcast acceptance.

## Visual and spectator gates

Primary same-subject commercial visual benchmark: Marble It Up! Ultra. Specialist references: Fall Guys for obstacle readability, Trackmania for engineered track composition, Jelle's Marble Runs for passive physical cause/effect and competitive presentation. Original art direction is required; source media is reference evidence only.

Representative comparisons cover: full starting grid, marble material close shot, high-speed group collision, substantial vertical transition, moving obstacle encounter, elimination/survival sequence, close finish, champion presentation, and a continuous multi-round sequence. Clips show 20–60 seconds of real normal-speed gameplay; a full tournament capture accompanies each candidate.

Use anonymous A/B labels, randomized sides, matched output resolution, comparable camera distance, visible participant count, action type and scene lighting where possible. Cropping or missing equivalent commercial footage must be disclosed. A promotional still cannot substitute for gameplay; a screenshot cannot establish physics, sound or camera quality. Critics see captures without builder explanations or source labels before voting. Recognizable branding can prevent strict blinding and must be recorded.

Each critic separately rates marble material quality, environment composition, physical readability, obstacle creativity, competitive suspense, camera direction, UI comprehension and overall viewing preference. Record an A preference, B preference, tie or unverified verdict with visible reasons and timestamps. No builder approves their own work.

Acceptance requires at least five independent non-builder reviewers, candidate preference in at least 70% of valid paired judgments for every category across three consecutive candidate rounds, no unresolved critical causality/framing defect, and coverage of every representative scenario. Agent reviews support iteration; they do not establish audience engagement. Five unfamiliar human viewers must independently identify current tournament/event, leader, remaining competitors and immediate stakes within ten seconds and select a recognizable favourite without explanation.

## Performance gates

Measure ordinary and worst observed loads at 1280×720 and 1920×1080, with 8/16/32 competitors and a stress probe at 64. Record CPU, GPU/driver, browser/engine, power mode, quality tier, background load, physics time, frame p50/p95/p99, draw calls, memory and capture overhead. The intended deployment device remains unconfirmed; Linux software rendering must not be reported as MacBook Air M1 performance.

For the accepted target-device quality tier: sustained 60fps goal, frame p95 ≤20ms and p99 ≤33.3ms, fixed-step physics p99 ≤4ms, no simulation-time drift, no indefinite frame stalls, and bounded memory after warm-up. Existing slower software-renderer CI thresholds remain diagnostic and are not the commercial-performance acceptance bar. A failed metric must remain failed until a comparable new measurement resolves it.

## Current evidence boundary

Local TypeScript build succeeds. Local Chromium cannot start because this execution environment denies its Unix socket operation. Fresh GitHub-hosted browser capture is being prepared without changing game behavior. Previous CI evidence is historical, not fresh verification. No new rendered verdict, blind comparison victory, target-device result or engagement result exists yet.
