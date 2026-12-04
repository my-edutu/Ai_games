# AI Battle Royale — independent integration review

Review date: 2026-12-04
Reviewer: /root/independent_integration_critic
Role: independent critic only; no source implementation, no Chat On Steroids, no browser launched.
Repository: /workspace/scratch/772ac78fb88b/ai-battle-royale
Candidate: uncommitted feat/battle-royale-gauntlet-20261204 changes over 490dc0e8f58183c3008ac5023c45783bb12e7422.

## Verdict

**Scoped engineering review: the concrete host/session/font lifecycle defects reproduced in this review are repaired and independently retested on the source hashes below.** Final focused command passed 32/32 tests, zero failures, in 1.899747504 seconds. This is not whole-catalogue verification or production certification.

**Continuous rendered spectator experience: FAIL on the actual r1 recording.** The video visibly holds stale game and HUD frames for tens of seconds. Updated roster, contrast, season standings, rivalry counters and champion context were integrated after r1; their visual acceptance remains pending fresh actual screenshots. No commercial superiority or full-match reference comparison is established.

## Scope and method

Read repository AGENTS.md, current Gauntlet/phase documents, local long-running-reliability, livestream-hud and production-readiness-review skills, and verification-before-completion. Audited actual host, durable store, paired restore, broadcast director, HUD projection, progress polling and media-serving source.

Ran source-execution tests and independent temporary failure-injection reproducers. Ownership failures were exercised in actual child processes. Presentation lifecycle reproducers executed the actual browser module with the repository's real-Three/controlled-I/O harness; they are engineering evidence, not visual or GPU evidence.

Inspected actual opening.png, final.png, every 8-second frame across the full finalized r1 recording (44 frames), and 20 half-second frames from 10.0 through 19.5 seconds around establishing/fight/camera transitions. Inspection was through timestamped still sequences, not fluent real-time video playback. This is an unblinded integration review, not a blind commercial preference trial.

## Exact current engineering source

| File | SHA-256 |
| --- | --- |
| scripts/lib/royale-durability.cjs | ceb6968cb6cbd456c0743038d3ca94f59f1c347e5e15db3ad9d43aedd3b3f968 |
| scripts/serve-battle-royale-stream.cjs | 71adfc6c16b91ea4990792559f406f9e62e66d2c3319e7a5742b774ab9b9ee48 |
| public/ai-battle-royale/app.js | c55ad6cccd6fd7d374466c76906c98ef3fcd75917b471e1b22cad81535135c24 |
| public/ai-battle-royale/styles.css | b137831e107e7110c84df1dd75b2461eb5b07072f207595c5d7e30b9ce84b156 |
| public/ai-battle-royale/broadcast.js | b297e56731c43fc93b30d9da0b4131f2c99b56d06c7ac267d0e74beb24a01d31 |
| public/ai-battle-royale/dev/progress.js | 3c0de77097f2f607fece219e2c7dc8fbb366b785af7f82023a2a5390176666ce |

Any material changes after these hashes require impact-specific review. R1 media used app hash e6a14c9b3ec7ed70d0e67b5637211152fef35097dfa3f5c226f6d26a301241b1 and CSS hash bf5d1472d087b654dedb0cac7eab818926e09f86b7da6735937a646102ac6bcf; it does not demonstrate the newer UI repairs.

## Reproduced findings and dispositions

| ID | Severity | Reproduction / implication | Current disposition |
| --- | --- | --- | --- |
| INT-01 | P1 | Occupy the port, call serve with durable state, handle EADDRINUSE: the rejected host retained its writer and interval; a replacement writer was blocked. | Repaired. Shared shutdown handles error/close; focused real-host check passes. |
| INT-02 | P2 | Await shutdown twice: second call rejected Durable writer is closed. | Repaired. Shared shutdown promise is idempotent. |
| INT-03 | P1 | Pair genuine match 3 authority after two finals with a valid empty CompetitionLedger checkpoint: restoreSession accepted it and reset recordedMatches from 2 to 0. | Repaired. A persisted session requires an observed competition binding; empty matchId is rejected before exact restore binding. Regression passes. |
| INT-04 | P1 | Kill a child immediately after mkdir(writer.lock) or open(writer.reclaim): next startup was permanently blocked by unverifiable owner or orphan guard. | Repaired by replacing that unpublished protocol with a held SQLite exclusive transaction. Tests exercise killed acquisition, dead writer recovery and contention. Legacy protocol artifacts fail closed. Scope is single host and local filesystem. |
| INT-05 | P1 | Delay initial font promise, pagehide, then resolve: a disposed page created a new renderer. BFCache restoration plus late font resolution produced two renderers and two RAF loops. | Repaired and independently retested. Startup is lifecycle-fenced and idempotent. |
| INT-06 | P2 | After adding an error listener, the CLI logged EADDRINUSE but exited 0, hiding startup failure. | Repaired. Independent child-process reproduction now exits 1. |
| INT-07 | P1 | Inject orphan pending-file cleanup EACCES after SQLite acquisition: constructor failed but retained the lease, blocking the next attempt in the same process. | Repaired. Constructor's release-on-error boundary now includes acquisition and cleanup. Regression passes. |
| INT-08 | P2 | Match 1 intermission exposed championship.matchNumber=2; actual match 2 result image shows MATCH 3/6 beside match ID 02 and 2/6 recorded. | Confirmed independently in source, real runtime and r1 pixels. Ledger reviewer owns ordinal fix/retest. New corrected result media still required. |
| INT-09 | P2 | At 1280x720 the focus card covers the bottom FLINT roster row around y=549–568. FIELD REPORT/PHASE labels also lose contrast over pale ground. | Actual r1 defect. Root changed roster sizing/contrast; no fresh pixel acceptance from this reviewer yet. |
| INT-10 | P1 for continuous broadcast | Actual r1 game and HUD remain static for many seconds while renderState remains healthy; authority-only health does not detect viewer-visible output staleness. | OPEN. Exception-free capture is not output-health success. |

Severity describes the affected intended operation, not an allegation that an unreleased candidate has shipped these defects.

## Fresh verification

Command:

    node --test --test-isolation=none tests/battle-royale/durability.test.cjs tests/battle-royale/host-session.test.cjs tests/battle-royale/presentation.test.cjs tests/battle-royale/broadcast.test.cjs tests/battle-royale/progress-live.test.cjs

Result: 32 tests, 32 passed, 0 failed, 0 cancelled, duration 1899.747504 ms. git diff --check exited 0.

Additional independent source-execution probes:

- Never-resolving fonts: the 3000 ms fallback started exactly one renderer, one RAF and one request. Later font resolution left those counts at one. Final teardown left zero live renderers, RAFs or timers.
- Occupied-port CLI: process exited 1, with HOST_ERROR/EADDRINUSE.
- The earlier failed-listen, empty-ledger, lock-crash, font-lifecycle and orphan-cleanup failures were reproduced before repair; the recorded green result is not inferred from a builder's assertion.

SQLite ownership notes: require Node 24 for this durable host API, retain the connection until queued JSON writes flush, verify isTransaction before writes, and never unlink/rotate writer.sqlite while a holder can exist. Current source follows those constraints. The public Run documentation should state the Node 24 persistent-host requirement and cold migration boundary explicitly.

## Actual r1 rendered observations

Source recording:

    /workspace/scratch/772ac78fb88b/integrated-observation-r1/494d52c58ee7570e2549748f0b0d8e5b.webm

Metadata:

    /workspace/scratch/772ac78fb88b/integrated-observation-r1/manifest.json
    /workspace/scratch/772ac78fb88b/integrated-observation-r1/render.ndjson
    /workspace/scratch/772ac78fb88b/integrated-observation-r1/authority.ndjson

The encoded video is 347.56 seconds at 1280x720. Its 25 fps encoding rate is not the game rendering rate. The final sampled renderer counter was 373. Across 372 sampled frame intervals, 76 exceeded 1000 ms, 16 exceeded 5000 ms, and the largest was 34685.3 ms. These counts include the sampled capture timeline, including startup. The sample median of 30.75 ms conceals the large stalls; it does not support a usable-motion claim.

The recording contains actual results for Ember at match 1 tick 3112/time 155.6 and Cove at match 2 tick 2748/time 137.4. Automatic rollover between matches is visible. The capture manifest recorded no errors; that does not negate the visible freezing.

Concrete pixel observations:

- Temporal sheet 02 holds Cove, four contenders and storm 00:15 from 01:52 through 02:24. Later frames hold Tala, four contenders and storm 00:03 from 02:40 through 03:10. Both game and HUD freeze together.
- Primary remaining count, selected name, ammunition and the large result name are readable in the inspected full-size images. The final Cove image displays one genuine career win and 16 series points; the ledger critic owns the independent scoring reconciliation.
- The selected body generally stays fully on screen in the sampled fight views. That is narrower than a camera-quality pass.
- At 16.5–19.5 seconds the Ember cut centers a large building while nearby Ion/Mako are clipped at the side, under HUD, or leave the shot. The sequence does not reliably explain both sides of the engagement. Rendering stalls prevent a clean judgement of intended camera dwell/smoothing and action timing.
- The opening and final images retain the focus/roster overlap. The small FIELD REPORT/phase text has weak contrast on bright scenery.
- The winner overlay is unambiguous as a result; it does not demonstrate the decisive elimination itself. No audio was evaluated.

## Reusable media artifacts

Directory:

    /workspace/scratch/772ac78fb88b/integration-critic-media

- temporal-01.jpg through temporal-04.jpg: 44 actual encoded frames, every 200th frame at 25 fps, every 8 seconds.
- cut-sequence-01.jpg and cut-sequence-02.jpg: exact seeks every 0.5 seconds from 10.0 through 19.5 seconds.
- manifest.json records source and transforms.
- temporal-frames and cut-frames contain the individual downscaled source frames.

Only deterministic downscaling and labels outside the source image were applied. No generated replacement imagery or retouching was used.

## Remaining review boundaries

1. Rerender latest desktop/phone/standings/season-completion UI; check roster geometry and result hierarchy with real competition data. Current source adds truthful observed rivalry counters and season context, but this review does not visually approve those additions.
2. Keep continuous playback and output-freshness FAIL until new measured evidence demonstrates readable advancing motion. A still-frame or unit-test pass cannot close this gate.
3. Relabel old progress-page round-4/round-5 images as historical checkpoint evidence instead of Current where the source differs. The progress polling and seekable media mechanics pass; historical wording still needs final publication review.
4. The full commercial reference match benchmark remains unavailable and unpassed. This review did not compare matched complete Apex/ALGS, Fortnite, PUBG or Warzone games, and makes no commercial preference win claim.
5. No 72-hour soak, target-device GPU performance, output recovery supervisor, full accessibility/compression result, or production readiness certification is supplied by this scoped review.

Reviewer handoff: existing concrete integrity/lifecycle repairs are verified at the listed hashes. R1 visible defects and the pending fresh UI/media gates remain explicit. A fresh renderer/authority critic can use the preserved media and this manifest without treating this review as an implementer approval.

## Subsequent evidence-pipeline review

The independent follow-up review of the recorder, static exporter, checkpoint capture script and dedicated CI workflow is saved at `/workspace/scratch/772ac78fb88b/independent-evidence-pipeline-review-20261204.md`. It documents further reproduced provenance/failure-path defects, repairs and their exact reviewed hashes. That source review does not change this report's r1 continuous-output failure or approve newer rendered pixels.
