# Independent competition review — working record

Reviewer: `/root/independent_competition_critic`, independent of implementation.
Date: 2026-12-04.
Scope: `games/ai-battle-royale/src/competition.ts`, its tests, and read-only inspection of the host/HUD integration. No repository source changes and no browser launches by this reviewer.

Status: **Competition engineering PASS for the reviewed repaired candidate and measured functional scope.** Original six failures are repaired; independent probes, 23 repository tests, and a genuine 28-match campaign pass. Season/championship rendered presentation review remains open, and the original rendered roster collision awaits fresh evidence. This is not a commercial preference or production readiness approval.

## Candidate and primary evidence

- Repository: `/workspace/scratch/772ac78fb88b/ai-battle-royale`.
- Branch brief: `feat/battle-royale-gauntlet-20261204`; base commit in actual recording manifest: `490dc0e8f58183c3008ac5023c45783bb12e7422`.
- Initial recorded competition source SHA-256: `160d69329d637cc6707ed41ff1ffaff6690676c87101b7f8a412902d9330fcab`.
- Existing competition tests independently executed: `node --test tests/battle-royale/competition.test.cjs`, **16 passed, 0 failed**, 9.960 seconds. Their passing status did not detect the six failures below.
- Independent executable probes: `/workspace/scratch/772ac78fb88b/competition-independent-probes.cjs`.
- Preserved pre-repair probe output: `/workspace/scratch/772ac78fb88b/competition-probes-before.json`: **six failures**, one positive recorded-match check.
- Actual integrated recording evidence inspected: `/workspace/scratch/772ac78fb88b/integrated-observation-r1/opening.png`, 1280×720, actual WebGL presentation with `fontReady: true` in its manifest.
- Also inspected actual `final.png` and all four `integration-critic-media/temporal-01.jpg` through `temporal-04.jpg` sheets: 44 exact encoded frames sampled every eight seconds across the 347.56-second source recording. This is temporal frame inspection, not fluent real-time playback. Match 1's Ember result and autonomous rollover to match 2 are visibly present; match 2's Cove result is visible in the final screenshot.
- Genuine full-match authority observations replayed: `/workspace/scratch/772ac78fb88b/integrated-observation-r1/authority.ndjson`, match 1 through final tick 3112, winner Ember. Ledger replay has complete coverage, one recorded/scored match, 11 eliminations and 11 rivalry pairs.

The short-runtime probes use the real `BattleRoyaleRuntime`, not invented outcome fixtures. Configuration `agentCount: 3` or `4`, `matchTicks: 200`, `intermissionTicks: 20` is explicitly shorter than the actual default broadcast. The six-match archive probe produced all storm draws and no kills. It proves accounting behavior, not combat balance or broadcast pacing. The real twelve-agent recorded match supplies actual combat/rivalry evidence.

## Findings sent to builder

### C1 — P1: saved career facts can contradict complete retained match history

Run genuine seed `critic-genuine-restore` with three agents and short configuration, observing every tick until first intermission. Clone the competition checkpoint, increment `state.careers[0].eliminations`, and recompute the outer checksum. Restore succeeds and binds to the exact original authority snapshot. Cove's career becomes one elimination while every recorded result, including the entire retained history, says zero.

The validator only requires retained-history totals to be lower bounds on lifetime careers, even when no recorded history has been compacted. This permits invented lifetime statistics. Exact complete-history reconciliation and appropriate retained lower bounds are required.

### C2 — P1: archived championships accept future source matches

Observe six genuine short matches using seed `critic-archive-restore`, four agents, and advance to match 7 countdown. Change both copies of the completed championship's `matchIds` to `[1001,1002,1003,1004,1005,1006]`, then rehash. Restore succeeds and exact authority binding succeeds while the current match is 7 and the real result archive contains matches 1–6.

Archives need chronological bounds, nonoverlap, and reconciliation to retained source rounds where available.

### C3 — P1: phantom archived points can rewrite a championship winner

At the same genuine match 7 checkpoint, increment the first archived standing's elimination and point total in both championship archive copies. Set the first row to rank 1, the rest to rank 2, and make the first row's ID the sole `championIds` entry. Rehash. Restore and exact binding succeed. A genuine four-way tie becomes a sole Cove title and season points change from 36 to 37 while Cove's career and all six genuine retained rounds still contain zero kills.

The validator checks local arithmetic and sorting but does not rebuild an older completed championship from its retained genuine results.

### C4 — P1: recorded rivalry evidence can disappear on restore

Replay the actual twelve-agent match 1 authority recording through its final. It contains eleven observed eliminations and eleven rivalry pairs, with complete ledger coverage. Delete `state.rivalries`, rehash, restore, and bind the unchanged final. All eleven pairs disappear without rejection.

Retained elimination events must establish minimum pair counts, required pair existence, and the latest retained encounter. When all recorded results are retained, the rivalry aggregates are exactly rebuildable.

### C5 — P1: partial-coverage binding permits deletion of events still in the exact authority frame

Attach a new ledger directly to the actual match 1 final, creating honest partial coverage. Its authority event window contains three elimination events. Delete `current.eliminations`, the recent match's eliminations, and its rivalries, then rehash. Restore binds to that unchanged final despite the missing three visible events.

Partial observation means unknown earlier history; it does not justify discarding evidence present in the exact frame being used to bind a restore. Every elimination still visible in that frame must have matching stored evidence.

### C6 — P2: the round ordinal advances during the previous round's result screen

At genuine first-match intermission, `championship.matchesCompleted` is 1 and `championship.matchNumber` is 2. The HUD prints `MATCH 2/6` while the authority and winner overlay are still displaying match 1. The current computation adds one to the completed-round count without accounting for a final already awarded in the active intermission. This affects scored intermissions 1–5 in each championship.

Direct rendering confirmation: actual `final.png` shows match ID `02`, Cove's winner overlay and `2/6 MATCHES RECORDED`, but the top competition strip says `MATCH 3/6`. The same final shows Cove's correct one career win and 16 series points.

### V1 — P2: expanded roster overlaps the focus card

Directly inspected actual `opening.png`. At 1280×720, the focus card begins at approximately y=548 while the Flint row extends to approximately y=568. The translucent focus header covers the final contestant row and partly its numeric value. This is a rendered collision, not a source-only layout suspicion.

## Correct behavior observed or supported

- Repeated final observations do not repeatedly award the same match in the existing genuine-runtime test.
- The actual recorded default match replays with complete coverage and accurate final win/kill facts.
- The ledger has no combat, random-stream, clock, or authority mutation hooks; scores are derived from immutable snapshots and cannot strengthen future contestants.
- Same-tick deaths share ranks based on elimination time; draws receive no match win. The targeted fixture test verifies tied first and third places and shared point ranks.
- Six scored matches form one championship and four championships form one season. Existing chronology tests preserve completed results during the final intermission and reset at the next match boundary.
- Honest mid-match attachments and event gaps are explicitly labeled and excluded from championship scoring. Known final wins/kills remain career facts; unknown placements are not invented.
- Public snapshots/checkpoints are detached, deeply frozen, and checksummed. Known stale input rejection is atomic in the existing tests.
- State collections are bounded at 12 careers, 66 pair rivalries, 24 recent matches, four recent championships, six current championship rounds, and four current-season championships. The 72-result bounded-state fixture check passed. This is not a real-time endurance or memory-soak result.

## Presentation and commercial comparison limits

The inspected opening and final show readable primary survivor count, identifiable focused competitors, and a legible competition strip at the supplied 1280×720 size. The winner name dominates the final and the match summary is understandable. They do not establish phone-size/compressed readability. The encoded temporal sheets reveal repeated stale gameplay/HUD states during match 1; the integration reviewer owns exact liveness/timing analysis. Championship completion, season completion, standings-open, and next-season rollover renders remain required for a complete competition presentation verdict.

The original HUD printed championship standings and championship winner context without consuming season champion or rivalry fields. After this review raised that risk, source inspection shows root has added championship/season scope controls, season-title context, rivalry text and partial-observation disclosure. Actual result-state media is still required to judge that revised presentation; the original omission has not been called a current rendered failure without those frames.

The official Apex strategic-combat still was directly inspected from `/workspace/scratch/772ac78fb88b/reference-media/apex-strategic-combat.jpg` and its provenance manifest. It is a no-HUD promotional image with unknown capture pipeline; it supports model/material reference only. It cannot substantiate ALGS tournament-overlay, complete-match motion, camera pacing, performance, or broadcast-preference comparisons. **No full commercial-match motion has been obtained; commercial preference remains unverified.**

No extended real-time tournament, 72-hour soak, canary, deployment GPU capacity, full commercial match comparison, or production-readiness pass is claimed.

## Repair and retest requirements

Builder `/root/commercial_references` accepted all six engineering reproductions and will add repository regressions, repair retained-fact reconciliation/binding, and correct the intermission ordinal. Retest the unchanged external probe script, the complete competition suite, genuine valid recovery, completed championship/season boundaries, partial observation, compacted history, and variable-population archives. Preserve the original failed evidence.

Root owns the roster collision repair and actual rendered media. The reviewer must inspect fresh media matching the revised source before closing the visible presentation finding.

## Independent repair verification

The builder completed the repairs; this reviewer then independently reran the unchanged external probe script and the full competition suite. **All seven probe checks passed, including rejection of each of the six original failures; all 23 repository competition tests passed in 5.258 seconds.** The repaired source explicitly requires visible elimination evidence during partial binding; reconciles career/rivalry/archive facts against retained history; bounds contributions from compacted history; and keeps the scored round ordinal on its result screen. The valid post-championship roster expansion and skipped-result/absent-roster streak cases also pass.

Repaired competition source SHA-256: `84393bf5d3afc907e799df5afbf94e3a04fccecf7a3a23cc8c351f4306a915ab`.
Compiled competition SHA-256: `d495fb875837550b68daf02a85044e5559bb778072db097ad53d9326b98ba9b5`.

The independent default-rules season campaign was executed by `/workspace/scratch/772ac78fb88b/competition-season-campaign.cjs`; its manifest, summary, full outcomes, per-case results and boundary checkpoints are in `/workspace/scratch/772ac78fb88b/competition-campaign-r2/`. It observed every authoritative tick, independently captured elimination chronology, reconciled all careers and titles, and preserved source/compiled hashes, CPU timings, process memory, strategy observations, and genuine outcomes. No browser was launched by the reviewer.

This campaign's authority and policy source hashes differ from the original r1 recording. Consequently the recording's first two results are not presented as replay expectations for the revised authority. Exact identities are recorded in the campaign manifest.

## Genuine default-season campaign result

**PASS, accelerated functional execution.** Seed `last-light-outpost-06`, default 12-agent authority configuration (`matchTicks: 3600`, `intermissionTicks: 160`), 24 completed matches plus progression through match 25 tick 100. The run executed 76,533 steps in 179.002 wall-clock seconds. All source and compiled-file hashes matched at the end. Every tick was observed; there were zero event-window gaps, zero draws, and 264 competitor-credited elimination events. Each final's independent event-derived placement, kill count, career total, title accounting, exact authority/ledger restore, and repeated-final idempotency check passed.

Match duration was 119.4–173.4 simulation seconds, mean 151.235 seconds. Seven contestants won at least once: Nyx 5, Tala 5, Cove 4, Ember 3, Lux 3, Mako 3, and Kestrel 1. This is a single deterministic season, not statistical balance evidence.

| Championship | Champion | Points | Closest rival |
| --- | --- | ---: | --- |
| 1 | Cove | 20 | Tala, 19 |
| 2 | Tala | 22 | Nyx, 21 |
| 3 | Ember | 28 | Tala, 19 |
| 4 | Nyx | 23 | Cove and Ember, 20 |

**Season 1 champion: Tala, 78 points; Cove 64; Nyx 63.** The final match and championship 4 winner is Nyx, so the final season presentation must distinguish Nyx's match/championship achievement from Tala's season title. At match 25 countdown, season 2 and championship 5 begin with zero current points, while season 1's archive and all career totals persist.

Paired checkpoints are preserved at `match-6-final.json`, `match-24-final.json`, and `match-25-countdown.json`; each has a matching `-public.json` rendering input. Genuine paired restores at matches 6 and 24 additionally continued for 260 ticks beside uninterrupted execution, comparing every authority-frame checksum and 14 complete ledger checkpoints per restore. Both continuations matched.

Supplemental genuine default-duration matches covered two seeds each at populations 2 and 6. Their winners were Nyx/Nyx and Rivet/Cove, respectively; durations were 112.6–163 seconds, all finals had complete coverage, and every elimination was competitor-credited. These four extra cases are functional population checks, not a strategy-ranking study.

### CPU, state bounds, and process memory

| Measurement | Mean | p95 | p99 |
| --- | ---: | ---: | ---: |
| Authority step | 0.171 ms | 0.803 ms | 1.689 ms |
| Immutable authority snapshot | 1.256 ms | 1.878 ms | 3.497 ms |
| Competition observe | 0.877 ms | 1.334 ms | 2.585 ms |

These are accelerated-process operation timings on the environment recorded in the manifest. Occasional observed maxima were 99.3 ms for a step, 222.0 ms for a snapshot and 124.2 ms for observation. They do not establish a real-time host deadline or browser frame-rate guarantee.

The largest ledger checkpoint was 60,276 bytes. Maximum collections were 12 careers, 65 rivalry pairs, 24 recent matches, four recent championships, six current championship rounds, and four current-season championships, all within their declared bounds.

Process RSS increased from 47.3 MB to 237.2 MB; final heap used was 89.2 MB, with a sampled peak of 103.8 MB. The process included bounded timing buffers and retained campaign results. There was no controlled-GC retention study or long-duration soak. These observations establish logical collection bounds, **not** a stable process-memory plateau or the presence of a memory leak.

The campaign records per-competitor living strategy/action tick frequencies and all result events. It does not infer tactical quality from those frequencies alone. Durable host file-write/crash behavior and live renderer/output freshness are owned by the separate integration review.
