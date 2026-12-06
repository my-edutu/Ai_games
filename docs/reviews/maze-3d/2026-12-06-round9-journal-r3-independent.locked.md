# Independent R3 journal delta recheck — PASS within scope

**Decision: PASS for the requested R3 mobile-layout, identity-retention, control, and byte-invariance gate.** The default featured-player overflow recorded in the locked R2 rejection is corrected in this exact frozen export. All eight requested state/viewport combinations fit their viewport; full displayed R9 source identities wrap visibly; the native play and pause controls work at 320 pixels. No new blocking finding was observed within this narrow recheck.

This is an independent journal-integration result. It does not approve the commercial game, camera experiment, materials, full recording experience, continuous animation, audio listening, perceived synchronization, or target-hardware performance. The historical R1 and R2 rejections remain preserved. Their records are not rewritten by this result.

## Exact reviewed export

- Export: `/workspace/scratch/8fc9c3a71c3f/round9-journal-export-r3`.
- Inventory: 315 files, 259,368,622 bytes.
- SHA-256 inventory digest: `4f288083fecaaf846719bece177fd55cc5945664fd1669193d24d0384d794351`.
- Digest method: SHA-256 of compact UTF-8 JSON of path-sorted `{path,bytes,sha256}` records.
- The supplied per-file inventory and expected digest matched independently before and after review. No export file was modified.

The review subject is these frozen bytes. Source and builder descriptions were not used as substitutes for actual rendering or byte checks.

## Actual mobile layout observations

The same native Chromium session selected the default R9 recording, the archived Round 5 failed capture, and both short material component recordings at 320 and 390 pixels. Each selection was made through its rendered gallery button. Measurements include complete document/body widths, player and child element bounds, CSS values, and text-node line rectangles. Screenshots were taken with horizontal scrolling reset to zero.

| Selected view | Viewport | Document/body width | Player client / scroll width | Text outside viewport |
|---|---:|---:|---:|---:|
| R9 Resonance native, default | 320 px | 320 / 320 px | 282 / 282 px | 0 |
| Archived Round 5 failed capture | 320 px | 320 / 320 px | 282 / 282 px | 0 |
| Material Resonance component | 320 px | 320 / 320 px | 282 / 282 px | 0 |
| Material Ballast component | 320 px | 320 / 320 px | 282 / 282 px | 0 |
| R9 Resonance native, default | 390 px | 390 / 390 px | 352 / 352 px | 0 |
| Archived Round 5 failed capture | 390 px | 390 / 390 px | 352 / 352 px | 0 |
| Material Resonance component | 390 px | 390 / 390 px | 352 / 352 px | 0 |
| Material Ballast component | 390 px | 390 / 390 px | 352 / 352 px | 0 |

“Text outside viewport” covers the selected player, its provenance, and the source-status block. The default player's grid column is now 282 pixels at the 320-pixel viewport and 352 pixels at 390. Its information panel fits within x=19–301 and x=19–371 respectively. The prior R2 state instead forced a 391-pixel column and 410-pixel document at both widths.

The full displayed R9 commit `4b70af42499b0d3dff2345d617ca193109ad3e13` and tree `562841f2c9a52e32d18b2bb015fdef162d8fe3e3` are present in the default provenance at both widths. They visibly wrap across lines. The source-status block retains its complete R9 tree identity in all eight states. These are contained text lines, not hidden overflow: the information panel and provenance retain visible overflow behavior, and all measured line rectangles remain within the viewport.

The archived failed capture continues to say it is archived and retains the surviving-original, manifest, and verdict links. Both material selections retain the “original short component capture” wording, their separate source, original/archive links, and bounded review limitations. Their existing abbreviated display identities are unchanged; full component identities remain in the unchanged linked manifests and provenance record. The full R9 identity has not been substituted into either material capture.

Evidence: `r3-mobile-selection-layout.json`, `r3-final-integrity-and-links.json`, and eight `r3-{320|390}-{capture-id}-provenance.png` screenshots. I visually inspected all eight provenance screenshots, the first narrow default-player render, and the native-control playback screenshot.

## Actual narrow native control check

At 320 pixels, I selected the default R9 Resonance native recording, waited for media readiness, and clicked the visible native play button. The original recording advanced from time 0 to **2.643118 seconds at playback rate 1**, with 8 presented frames, ready state 4, no media error, and `paused=false`. A subsequent click on the same native control paused it at **2.692044 seconds**. The observation interval, including both control clicks and the screenshot, was 2,871 ms; the complete driver command took 3,040 ms.

The video, caption, and links remained within the 320-pixel document. No programmatic play, seek, playback-speed change, substitute footage, re-encoding, or new gameplay capture was used. Evidence: `r3-native-controls-and-audit-links.json` and `r3-320-default-native-control-playing.png`.

This is a short ordinary-speed control check. It is not a full-duration playback, motion-quality, listening, or synchronization verdict. The two material recordings were checked for responsive rendering in this R3 session; their previously observed R2 native playback and original-byte identities remain unchanged.

## Scope of changes and byte invariants

Against frozen R2, exactly six exported paths changed:

- `index.html`
- `maze/progress.html`
- `maze/progress/index.html`
- `maze/progress.css`
- `maze/progress.json`
- `maze/preview-build.json`

Twelve evidence aliases were added; no prior path was removed. The CSS retains the same 349 parsed rules, with exactly three changed declarations/rules: `min-width:0` for `.player-info`, bounded wrapping for `.player-provenance`, and `minmax(0,1fr)` for the mobile player grid. The progress data changes only `updatedAt` and `audit`; the preview-build object changes only `builtAt`.

All 18 capture objects, the featured selection, all eight comparison objects, the journal JavaScript, every media file, and the captured-game source object with its 122 input identities are unchanged. The actual Worker remains 242,064 bytes, SHA-256 `42b84394d66597bca5375d15f831beb7b00625cebb66a722e834ef30d5f39864`, byte-identical to R2.

The preview still identifies captured game source `4b70af42499b0d3dff2345d617ca193109ad3e13`, remote content twin `e52933c22f2c654e35616f42125eb79b40993c9b`, and tree `562841f2c9a52e32d18b2bb015fdef162d8fe3e3`. This recheck compared that identity map and exported bytes; it did not repeat the original physical rehash of all capture-source inputs or rerun the two gameplay previews.

The standalone HTTP404 error and successful identical-original alternate tests passed in R2. Their implementation and media bytes are unchanged in R3, and their actual failure/fallback evidence remains linked. The eight comparison playback tests, full reference sweep, and unchanged gameplay previews were intentionally not repeated.

Evidence: `offline-r3-freeze-audit.json`, `r3-offline-retention-and-delta.json`, `r3-offline-preview-identity-and-plan.json`, and `css-delta.diff`.

## Failure-record retention and rendered links

All twelve newly copied R2 verdict, failure-image, geometry, media-test, provenance, link-integrity, and cleanup aliases are byte-identical to this critic's originals. The retained locked R2 verdict still hashes to `fb2730eb88f38037ec2f6dce8a4b9c1b8da2647624dfcebda25fbb3e3ba6ba89`. Existing R1 and R2 evidence files remain intact.

All **301 expected audit links** were present in the rendered R3 page after normalizing the local test origin. There were no missing or unexpected audit links, and none of the prior 289 R2 audit URLs was removed. All **602 local progress-data references, covering 291 distinct URLs**, resolve in the export. Each tested selected view retains its relevant links and resolving local targets.

This verifies rendered URL retention and local targets, not authenticated remote archive downloads. The separately labeled camera engineering rejection and its independent-review-pending status remain unchanged; this journal check creates no camera-quality verdict.

## Exact method failure, correction, timing, and cleanup

One bounded TTY-backed browser/server session was used, with a six-minute internal watchdog and a 390-second outer timeout. Chromium was version 140.0.7339.16.

- Launch began at **2026-12-06T08:07:27.991Z**; browser ready at **08:07:28.132Z**.
- At **08:08:09.964Z**, the first inline mobile-check command failed before execution: `SyntaxError: Unterminated string in JSON at position 4095 (line 1 column 4096)`. The attempted input was 4,358 characters including its terminator. Its exact attempted JSON is preserved in `failed-overlong-tty-command.json`; the actual error and stack remain in `native-r3-session.jsonl`.
- The correction retained the same browser and server. A short stdin command read the saved `mobile-check-command.js` file. The eight state/width checks completed successfully at **08:08:40.692Z**, with an 875 ms command duration. No browser retry or extra capture was created.
- Requested cleanup began at **08:09:27.475Z**. Browser close completed, followed by the server cleanup finally block, at **08:09:27.535Z**. The supported TTY command returned **exit code 0**. Total launch-to-close interval was approximately **119.5 seconds**.
- The exclusive native slot was explicitly released after that observed cleanup.

The earlier R1 un-navigated blank setup's cleanup remains **unverified**. This R3 review does not claim to close that older setup. Request-aborted events during selection/reload, the failed command, the successful same-session correction, actual timestamps, and all screenshots are retained. No new decoder or encoder was run.

Evidence: `native-r3-bounded-driver.cjs`, `native-r3-session.jsonl`, `failed-overlong-tty-command.json`, `mobile-check-command.js`, and `r3-method-and-cleanup.json`.

## Bounded conclusion

R2's remaining default-player mobile overflow is closed for the requested states at 320 and 390 pixels. Full displayed identities and relevant evidence links remain readable and retained, and the narrow native playback controls operate. This result applies to the exact R3 digest above. It does not replace the historical rejections or extend to game quality, a new camera repair, full-session media quality, a new desktop sweep, or target-hardware performance.

Locked at: 2026-12-06T08:12:05.947307+00:00
