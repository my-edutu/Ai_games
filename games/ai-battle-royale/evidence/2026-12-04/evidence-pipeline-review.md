# Independent evidence pipeline review — 2026-12-04

Reviewer: `/root/independent_integration_critic`, independent reviewer; no implementation changes made.

Repository: `/workspace/scratch/772ac78fb88b/ai-battle-royale`.

This addendum follows `independent-integration-review-20261204.md`. Its scope is the export, recording and CI evidence pipeline. It does not replace that report's actual r1 rendering failure or establish a visual pass for later source.

## Current scoped result

The concrete exporter substitution, false label, incomplete exported-byte inventory, recorder overwrite, recorder failure-status and journal-finalization defects are repaired at the source hashes below. Three focused export tests and the independent probes described below pass. Browser launches in this review: **zero**. The recorder probe deliberately replaced Playwright's launch function with a rejection; it is a failure-path test, not a generated recording.

The new CI capture extension has now received the bounded source review and failure-path retest below. No additional blocking implementation defect remains in that reviewed scope. **Actual CI artifacts are still required**: no hosted workflow execution, deployed page pixels, GPU behavior, smooth motion or commercial/AAA quality is approved here.

## Findings and independently observed disposition

| ID | Finding before repair | Retest result |
| --- | --- | --- |
| EXP-01 | A genuine match-25 countdown public JSON renamed as match-6 final was accepted; hardcoded cards still claimed match-6 winners. | Fixed. The export restores the private authority/competition pair, reconstructs its public view, requires exact equality and expected match/phase/completion, then derives cards from the restored facts. Independent mismatched-public, consistently-renamed-pair and invented-public-winner probes all exit 1 with the expected rejection. |
| EXP-02 | The nested `/royale/dev/` entry retained `OPEN LIVE GAME` on a static evidence export. | Fixed. Root and nested entry points both contain `INSPECT RECORDED RESULT`; neither contains `OPEN LIVE GAME`. The game view explicitly says recorded authority snapshot with a held clock. |
| EXP-03 | The manifest hashed the pre-adapter app rather than all actual exported bytes, and omitted key assets. | Fixed for output integrity. The independent inventory counted 61 actual output files and 61 manifest entries, with zero hash mismatches. The manifest excludes itself by construction. Input public and private pair hashes also match all three campaign files. |
| REC-01 | A legacy evidence directory without a `candidate` subdirectory could have its logs and manifest overwritten. | Fixed. The unchanged independent overwrite probe rejects any nonempty output directory before writes or launch requests. All three sentinel files remained byte-identical; directory entry count stayed at three. |
| REC-02 | Failed outcomes/errors could end with a normal process success status. | Fixed in source. Final status now depends on errors, outcome count and video-path availability, sets exit 1 on failure, and keeps visual acceptance explicitly unverified. The deliberate launch-rejection probe independently produced `captureStatus=failed`, exit 1 and the expected recorded error. This did not execute the full browser/timeout success path. |
| REC-03 | Calling `.end()` did not ensure journals were flushed before final checksums and manifest. | Fixed in source. Cleanup awaits both streams' `finished()` promises before hashes/final manifest. The independent failure probe's two log hashes match the flushed bytes. |
| COPY-01 | Integrated r1 was captioned as missing its first victory presentation even though it appears in inspected actual frames. | Fixed. Caption now says delayed first victory presentation. The original review inspected Ember's result at encoded 03:20 and 03:28. |
| CI-01 | Dedicated PR path filtering omitted package/lock/TypeScript and imported shared package changes. | Fixed in the reviewed intermediate workflow. It includes package.json, package-lock.json, tsconfig.json, packages/seeded-rng/** and packages/replay/**. A subsequent capture extension is pending review. |

## Independent checks and exact results

Focused test command:

    node --test --test-isolation=none tests/battle-royale/progress-export.test.cjs

Observed result: **3 tests passed, 0 failures**, duration 4791.052215 ms. The preceding syntax checks for both scripts and `git diff --check` completed with exit 0.

Independent exporter probes used the original genuine campaign files under `/workspace/scratch/772ac78fb88b/competition-campaign-r2`, copied into disposable temporary directories. This did not use invented checkpoint data as successful evidence.

| Probe | Observed result |
| --- | --- |
| Genuine original three checkpoint pairs | Exit 0; match 6 tick 3128 intermission; match 24 tick 2568 intermission; match 25 tick 0 countdown. |
| Entire exported file inventory | 61 files, 61 entries, zero mismatches. |
| Both public/private checkpoint input hashes | Zero mismatches across all three pairs. |
| Replace only match-6 public with match-25 public | Exit 1; public snapshot differs. |
| Replace both match-6 pair/public with match-25 pair/public | Exit 1; wrong match identity. |
| Change public match-6 winner to `sol` | Exit 1; public snapshot differs. |
| Reuse legacy nonempty recorder output | Synchronous rejection; zero stub launch requests, zero actual launches, all sentinels preserved. |
| Fresh directory, deliberately reject stub launch | Exit 1; failed status; 22 candidate files preserved with zero hash mismatches; zero log-hash mismatches; no changed candidate files. |

The recorder probe executed the actual source in a VM with a substituted Playwright import. It created and shut down an actual ephemeral local HTTP host. No screenshot, rendered frame, real video or browser success was produced or claimed; temporary probe artifacts were removed.

## Provenance and remaining boundaries

The recorder preserves source and compiled bytes before loading authority and compares their worktree hashes at completion. Its own manifest correctly states that worktree serving plus start/end agreement cannot rule out transient edits, and requires an idle frozen checkout. The initial 22-file candidate list excluded served Three vendor and font bytes. The parent added those bytes, and the latest independent no-browser failure probe verifies **27 preserved files, zero hash mismatches**, including both Three modules and both font files. The manifest records audioCaptured=false and nonsecret Node/OS/CPU/memory details.

The exporter inventories all output bytes and identifies presentation inputs and checkpoint pairs. After this review identified missing transformation identity, the parent added programHashes for the exporter, host and six compiled validator dependencies. The independent probe verifies **8 program hashes, zero mismatches**. A hash identifies bytes; it does not itself approve the program's behavior or the rendered result.

No deployed static-site browser inspection was attempted. The site was described by the parent as privately published, with sign-in blocking cloud viewing and local Chromium prevented by environment socket permissions. This review does not turn those blocks into a pass or a claim that the published site matches the newly repaired exporter.

## Reviewed intermediate source hashes

| File | SHA-256 |
| --- | --- |
| scripts/export-battle-royale-progress.cjs | 647651722da5173b9536e4b094f7b7ad37e4ed28950e29c5cc6e16e49561da4d |
| scripts/record-battle-royale-session.cjs | f5fc31bef15e38921495c96e4f62c2f803e757cfa18a1819b75ebe02ba718d88 |
| .github/workflows/battle-royale.yml | f78353d3dfb8a9d47140d090dfcd969779a0964f1aebc1be5c9024c16f131e84 |
| tests/battle-royale/progress-export.test.cjs | f7101cd500a646de5293950ba709f996c64a9d5255872f88d93533a31b3011bb |
| public/ai-battle-royale/dev/index.html | 2cf6533c579ed9261ef91d890b4b8a2ddd3c1aff4a67298f953a227930ef3e1f |
| public/ai-battle-royale/dev/progress.json | efe4e67542096f15b0c03bd318e5cfe0b2e9d56b90ada7e515a2601b8bb2b573 |

This is an independent source/evidence audit. It does not certify live broadcasting, output freshness, production capacity or a commercial-reference win.

## Final CI/capture extension review

The dedicated workflow uses Node 24, installs locked dependencies, runs the Royale source tests, installs Chromium and runs the Royale browser suite. On qualifying pushes to the isolated branch it then attempts a bounded two-match real-time capture and the validated match-6/match-24/match-25 checkpoint views. There are explicit per-step and job time limits. Permission is contents:read. The capture conditions allow evidence collection after browser assertions fail without converting the failed job to a pass. Artifacts are retained for subsequent inspection. PR changes to shared dependencies trigger verification; dev-only pushes are excluded from the expensive capture path.

These are configuration observations, not a claim that GitHub has executed the workflow successfully. Browser/runtime behavior remains pending genuine artifacts.

The checkpoint script exports the validated original campaign pairs into a dedicated static directory, serves those exported bytes locally and captures desktop, season-panel and phone views. PNG hashes, match/tick/checksum, submitted-render metrics, selected labels and layout rectangles are recorded. Its output-directory guard rejects existing evidence. This is recorded authority viewed through the current presentation, not a live tournament.

One new P2 control-flow defect was found in source: the initial phone path ignored a false renderOnce return, and a handled app render failure need not raise pageerror. It also did not await the canvas resize before drawing a frozen page. The parent repaired both. The final source waits for the requested window/backbuffer dimensions, requires renderOnce()===true, and requires frozen/healthy/exact match and tick before saving each view.

An independent control-flow harness evaluated the actual script with Playwright substituted, deliberately returning false from the phone redraw. It observed one resize wait, one redraw attempt, status failed, exit 1 and the specific phone redraw error. Two earlier placeholder files were retained by the test before failure, and no phone placeholder was created. All test files were explicitly non-image placeholders in a disposable directory, removed afterward. **No real browser, image or rendered-pixel evidence was produced by this probe.**

Latest focused export test result after the program-hash addition: **3/3 passed, 0 failures, 3208.468382 ms**. All three scripts pass node --check and git diff --check exits 0. The parent's wider 98-test report was not rerun by this reviewer and is not represented as this review's independent test result.

The capture manifest initially said "No clock acceleration" despite the source campaign having been generated in accelerated headless simulation. The parent corrected this after review, and the final source now says: "Accelerated authoritative campaign; each rendered checkpoint is held. Current presentation with validated recorded authority. These stills do not measure live match timing or motion." Treat accelerated campaign generation, static checkpoint rendering and the separate real-time session recording as distinct evidence sources.

### Latest reviewed source fingerprints

| File | SHA-256 |
| --- | --- |
| scripts/export-battle-royale-progress.cjs | be95f492397690ecbfe027b51f06bc51f71c767443067584de28bcde59b9a166 |
| scripts/record-battle-royale-session.cjs | e5c02545059f4abbfc0e12236715a3f50b7b41ab0efb447732a71221e1d23c37 |
| scripts/capture-battle-royale-checkpoints.cjs | 541736dd729ba9b9cfaf7ca865f84f9b22fa17294a8a3c8ad91ede32a50c7b9d |
| .github/workflows/battle-royale.yml | ddb738ba088a1716c46baa0ff9cc96b0c0f21ea8f1dfc6eff1dcd6145e7d0251 |

Final gate: source and failure-path repairs are verified within this bounded audit. The r1 continuous-output failure remains unchanged; neither CI configuration nor these tests substitute for independent inspection of new actual recordings and checkpoint pixels.
