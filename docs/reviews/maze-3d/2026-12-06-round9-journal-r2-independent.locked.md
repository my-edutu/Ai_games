# Independent R2 journal recheck — REJECT

This is a narrow evidence-journal honesty, media-behavior, retention, and mobile-layout verdict. It does not accept the commercial game, camera experiment, material quality, continuous animation, audio listening, synchronization, or target-hardware performance.

**Decision: REJECT this frozen R2 journal for remaining mobile overflow in the default featured player.** The standalone missing-source failure state is repaired and the successful-alternate path works. The specific source-status wrapping defect is repaired. Both added material component recordings start and advance at ordinary 1× with appropriately bounded labels and retained provenance. The default featured player's minimum-content sizing still makes the page 410 pixels wide at both 320- and 390-pixel viewports.

## Identity and independence

Reviewed immutable export: `/workspace/scratch/8fc9c3a71c3f/round9-journal-export-r2`.

- 303 files; 259,216,291 bytes.
- SHA-256 inventory digest: `6282d1f03722050f2ea27478d53783be2ef082924cdf1f39a52f2b04ba78e7f3`.
- Digest method: SHA-256 of compact UTF-8 JSON of path-sorted `{path,bytes,sha256}` records.
- The complete inventory matched the supplied freeze both before and after review. No export file was edited.
- I am the separate journal critic, not the journal builder. The prior R1 rejection remains immutable and is retained as evidence. This recheck did not reconsider commercial-game acceptance.

## Remaining blocking finding: R2-J1

The default `Round 9 · Resonance · native + sound` selection still creates horizontal overflow. Measurements were made in the actual rendered page, with horizontal scroll reset to zero for the final 320-pixel screenshot.

| Viewport | Document/body width | Featured player client / scroll width | Computed grid column | Source-status client / scroll width |
|---|---:|---:|---:|---:|
| 320 px | 410 px | 282 / 391 px | 391 px | 284 / 284 px |
| 390 px | 410 px | 352 / 391 px | 391 px | 354 / 354 px |

At both widths `.player-info` and `.player-main` occupy x=19 through x=410, each 391 pixels wide. `.player-info` has computed `min-width:auto`; its provenance paragraph is 351 pixels wide with `overflow-wrap:normal`, including unbroken source identities. These observations identify the player's minimum-content sizing/wrapping as the remaining layout problem. At 320 pixels the provenance text is visibly clipped beyond the viewport. The narrower source-status box itself now wraps correctly and retains the full tree identity.

This finding is in the default featured state. The prior R1 mobile inspection used an archived selection; this recheck does not establish that the featured-player problem was introduced by R2.

Evidence: `r2-component-playback-and-links.json` (layout section), `r2-render-and-mobile.json`, `r2-remaining-mobile-overflow.json`, `r2-final-mobile-failure.json`, and `r2-mobile-320-unshifted-featured-overflow.png`. The final screenshot records `scrollX=0`; earlier screenshots and their measured scroll behavior are retained.

A subsequent fix needs to contain the default player's grid and provenance at both 320 and 390 pixels while retaining readable full identities. No implementation change was made by this critic.

## Repaired failure state and successful alternate

An actual browser request for `/maze/evidence/round9-resonance-native.webm` was deliberately answered with HTTP 404. After the source was exhausted, the page visibly displayed:

> The recording could not be loaded. This is unavailable evidence, not a reviewed playback.

The message has `role="status"`. The video remained paused at time 0, with ready state 0, network state 3, and no parent video error object. This directly exercises the source-element failure case that R1 missed. The recording, poster, private-original, manifest, and retained-verdict links remained available. The observation took 7,007 ms including navigation and a 6,100 ms wait. **The R1 standalone missing-source defect is closed in R2.**

The frozen R2 capture data contains no declared video-alternate entries. To exercise the fallback-success branch without changing the export or substituting footage, I used a clearly recorded browser-response fixture: the first source returned HTTP 404, and an alternate URL with a query marker served the identical frozen R9 original bytes through the same static server. The fallback request returned HTTP 206. A native play-control click advanced it to 3.103549 seconds at playback rate 1, ready state 4, unpaused, with no media error and 9 presented frames. No false failure message remained. The measured method interval was 4,376 ms, including navigation and a 3,300 ms observation wait. Routes were then removed and the ordinary frozen data reloaded.

This is an actual successful controlled fallback, not a claim that production R2 data declares an alternate. Evidence: `controlled-alternate-fixture.json`, `r2-featured-media-recheck.json`, `r2-featured-http-404-status.png`, `r2-identical-original-alternate-playing.png`, and the native session log.

## Added component recordings

Both new originals were selected through the rendered gallery and started using the ordinary native play control. Their observed playback samples were:

| Recording | Declared original duration | Before → observed time | Playback rate | Presented frames | Method elapsed |
|---|---:|---:|---:|---:|---:|
| Material Resonance | 47.267 s | 0 → 4.060611 s | 1× | 0 → 12 | 4,454 ms |
| Material Ballast | 77.289 s | 0 → 4.023801 s | 1× | 0 → 12 | 4,394 ms |

Both ended the observation unpaused with ready state 4 and no video error. The duration values agree with the original packet metadata; I did not watch either entire take to completion, run a new structural decode, or perform an independent listening review.

The page labels each as an “original short component capture” and explains that it is a surface-art component, not a complete episode or later camera-repair capture. It accurately separates their source from the unchanged R9 playable preview. It labels the retained material verdict as a moderate surface preference with the commercial bar unmet and preserves its bounded excerpt/decoded-frame method. Its audio, continuous-animation, fine moving-texture, and target-hardware limitations remain visible. Screenshots and full rendered panel text are retained in `r2-component-playback-and-links.json`, `r2-material-resonance-actual-playback.png`, and `r2-material-ballast-actual-playback.png`.

Both videos and manifests are byte-identical to their original component capture files. Poster, manifest, and video hashes match the component provenance. The component source is `fd84b57352bf2a4043ce5f29a823ba48a1190dfe`, remote content twin `8d9255e483774f7128d6ad8189c0a755ce3c25dc`, tree `4e6057bc8892e1b75009351737e0704b3468dc5f`. The original bounded captures retain 46 and 88 observations respectively; capture completion is not presented as episode completion.

- Resonance original: 1,798,058 bytes; SHA-256 `d380e7a0fdd834e1596ddaf39825167f8bc523ae7d728f7ad514e1211c44d2f3`.
- Ballast original: 2,936,388 bytes; SHA-256 `e56d6ac59ca9820176ec3f404694a86bb58dd57bfe7c9e1b5f98a1e513a2e6b9`.
- Locked independent material verdict SHA-256: `74eb348890119e22f50420ee9028d3186d6f897e573b28505ca0096c36c41c1c`.
- Material inspection-method SHA-256: `5e78a9e9f57acd5b350bc6c2f90cbd6814d8fabdf009c64f569a5f2d81c86720`.

These are identity and presentation checks, not a fresh independent material-quality verdict.

## Retention, links, and unchanged evidence

All 289 expected audit links were rendered, with none missing or unexpected after normalizing the local test origin. No prior R1 audit URL was removed. All 588 local references in the progress data, covering 279 distinct URLs, resolve within the export. This verifies local targets and retained remote URL identity; it does not claim authenticated remote archive downloads were tested.

Eleven copied R1 failure/verdict/log aliases match the critic's original bytes. The prior rejection, actual missing-recording screenshot, mobile failure screenshot/measurements, and failed setup/link-normalization attempts are retained. The historical link-normalization failure is labeled as superseded, and the earlier blank setup's cleanup uncertainty remains disclosed.

The separate camera experiment link explicitly reads “builder engineering rejection, independent visual review pending.” Its engineering failure and archive links are retained. The source-status text states that it is not integrated and that independent visual review is pending. It is not presented as an independent approval card.

Relative to R1, there are 27 added files and no removed files. Seven existing journal/tooling paths changed; all other original evidence files remain byte-identical. The existing capture objects, featured R9 selection, all eight comparison objects, the 122-entry preview source-input identity map, and the Worker bytes are unchanged. The Worker remains 242,064 bytes with SHA-256 `42b84394d66597bca5375d15f831beb7b00625cebb66a722e834ef30d5f39864`.

The unchanged preview remains bound to exact game source `4b70af42499b0d3dff2345d617ca193109ad3e13`, remote twin `e52933c22f2c654e35616f42125eb79b40993c9b`, tree `562841f2c9a52e32d18b2bb015fdef162d8fe3e3`. The R1 native/full-page source distinctions, archived labels/original links, eight pair checks, and two actual preview checks were not repeated on unchanged bytes. This is an invariance check that retains their earlier bounded findings, not newly observed R2 gameplay.

Evidence: `offline-r2-freeze-audit.json`, `r2-provenance-and-retention.json`, and `r2-final-integrity-and-links.json`.

## Session timing, cleanup, and limits

One corrected, explicitly bounded TTY-backed driver was used for this R2 recheck, with a six-minute internal watchdog and a 390-second outer timeout. Native Chromium version was 140.0.7339.16. Launch began at 2026-12-06T07:56:27.691Z; the browser was ready at 07:56:27.834Z. Requested cleanup began at 07:58:55.777Z. Browser close completed and the cleanup finally block ran at 07:58:55.807Z, approximately 148.1 seconds after launch began. A subsequent supported-session poll returned “Unknown process id 21791”; this establishes that session control no longer exposes it, not an independently measured exit code. The exclusive native slot was explicitly released to the parent after observed cleanup.

The earlier R1 non-TTY blank setup was never navigated, and its cleanup remains unverified. This R2 recheck does not claim to have closed that earlier session. No isolation bypass, extra browser retry, gameplay capture, re-encoding, or optional performance sweep was used here. Deliberate HTTP failures, browser request-aborted events during reload/selection, all driver commands, actual timestamps, and screenshots remain in the evidence.

The desktop initial page fit its 1,440-pixel viewport. The mobile rejection is based on actual rendered DOM geometry and screenshots. Playback conclusions cover only the observed starts and short ordinary-speed intervals. No conclusion is made about the full recording experience, listening, perceived synchronization, real-time animation quality, or commercial acceptance.

Locked at: 2026-12-06T08:02:33.589397+00:00
