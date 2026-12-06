# Round 8 journal R3 — independent focused native recheck

Date: 6 December 2026  
Decision: **ACCEPT the focused R3 comparison startup/failure-handling correction. The reproduced R2 blocker is closed within the tested native-browser scope.**

The original journal rejection and the R2 rejection remain valid for their exact frozen exports. Neither report was edited. This R3 decision concerns the local journal’s comparison controls and evidence navigation. It is not a game-quality, acting, native-animation, listening, commercial-parity, target-hardware, reliability, or publication approval.

## Frozen source and preserved history

Reviewed directory: `/workspace/scratch/8fc9c3a71c3f/round8-journal-export-r3`.

The independent before and after inventories match the coordinator’s freeze exactly: **243 files / 285,825,602 bytes**, with full ordered-inventory digest:

```text
8e7c53ddf3ce237f551bec22f7de520198363ef388ed6c17168997232e6e7327
```

| Reviewed identity | SHA-256 |
|---|---|
| `maze/progress.js` | `04b5fcb7f05914315f5abf6f14ba151a4c8f572ef5ca7b54eb2fd3955a3ba93e` |
| `maze/progress.json` | `892d21a5ffd373f04bcf7db2f4678a159307d645d3dee28e0b997131fd77f505` |
| `maze/adventure-worker.js` | `b0a477a82c91ebfd3e9633ac41304fc832defd8288ab9d87562671d42a94a09b` |

Compared with R2, the existing changed paths are the journal JavaScript, journal JSON, and regenerated `maze/preview-build.json`. **The build metadata change is only `builtAt`, from `2026-12-06T05:59:32.963Z` to `2026-12-06T06:10:42.277Z`.** All other build metadata, including its 39-entry authority-source mapping and Worker hash, is unchanged. All other existing exported files—including game runtime, media, HTML, CSS, source manifests, and previous evidence—are byte-identical. Five added files preserve the R2 report, browser/source audits, failure screenshot, and alias index. No exported path was deleted.

The capture data, comparison intervals, reviews/history, performance data, authority data, overall verdict, and featured-source caption are structurally unchanged from R2. All 214 prior audit links remain in their original order; the new total is 219.

Both prior export directories were independently rehashed and remain unchanged. The new R2 report and failure-image aliases exactly match the original MAIN report and actual native failure screenshot. These identity checks establish which evidence was reviewed; they do not establish game quality.

## Native method and process release

One Playwright-controlled Chromium **140.0.7339.16** instance used normal launch settings, with no custom GPU flags. The reviewed page ran at 1280 × 720 from a temporary, read-only local static server. JavaScript and WebM byte-range requests independently returned HTTP 206, correct Content-Range and MIME types, and bytes equal to the frozen source slices.

Faults were injected through browser request interception, not by editing application source or media. No WebGL game page was opened. No runtime, export, or original review was edited, and nothing was published. The browser and temporary server were closed, and the exclusive native slot was explicitly released before this report was written.

Evidence directory: `/workspace/scratch/8fc9c3a71c3f/round8-journal-critic/recheck-r3`.

## Actual native outcomes

| Case | Observed native result | Decision |
|---|---|---|
| Both reference source requests abort | Source-unavailable text appears, both panes pause, play button remains enabled; subsequent play click keeps the honest failure state | Pass |
| Source request remains unresolved without error | Startup is explicitly pending; after the five-second deadline, both panes pause, play button is enabled, and timeout text replaces pending text | Pass |
| Switch to a valid pair before an old startup deadline | New pair continues beyond the old deadline; old players are paused and detached; old state does not overwrite current status | Pass |
| Pause during pending startup | Both panes stay paused and the button stays enabled beyond the old deadline; status remains “Both excerpts paused.” | Pass |
| Valid game/game comparison | Both original WebM sources begin at 34 seconds and advance at rate 1 | Pass |
| Little Nightmares II comparison | Actual VP8 fallback source advances at rate 1; original and viewing-copy links remain available | Pass |
| Portal 2 comparison | Actual VP8 fallback source advances at rate 1; original and viewing-copy links remain available | Pass |
| Evidence navigation/history | 219 actual links, visible “219 of 219,” both earlier rejection links and R2 failure screenshot available | Pass |

### Exhausted sources now terminate honestly

The browser intercepted and aborted both actual Little Nightmares II MP4 and VP8 WebM requests. Chromium still reports no H.264 capability for the queried codec; this test does not assume native MP4 decoding.

Before the pair button was clicked, the UI already reported an unavailable comparison source and stated that both excerpts were paused. The game pane was at 33 seconds and paused; the failed reference pane was at 0 with readyState 0 and paused. The pair button was enabled.

After clicking play, the observed state at 927 ms remained safe and explicit:

> Both excerpts could not start because a source is unavailable. Open the sources or choose another sequence.

Both panes were paused and the pair button was enabled. The failed reference’s parent `video.error` remained null, as in the R2 reproduction, so this is meaningful evidence that the new source-level failure handling resolves the previously missed case. It is not a false pass caused by a newly appearing parent-video error.

Evidence: `aborted-source-honest-failure.png` and the `aborted-compatible-source` record in `browser-audit.json`.

### A never-loading request reaches the bounded failure state

A separate page held the reference request unresolved without aborting or emitting an error. At 635 ms, the UI accurately reported that it was starting both excerpts and would pause them if startup could not complete within five seconds. The game side had begun advancing; the reference remained at time 0 and readyState 0.

At the 5.756-second observation, the UI explicitly reported failure to start within five seconds. Both panes were paused and the pair button was enabled. The game side had stopped at 37.639762 seconds; the reference remained at 0. This directly checks the unresolved-play-promise path that cannot be closed by an immediate error listener alone.

The request held unresolved in this run was the original MP4 request, preventing its load from completing and the browser from advancing to an alternate. The reference was not decoded or treated as successful playback. The five-second deadline correctly bounds this state.

Evidence: `stalled-source-timeout.png` and the `stalled-source-startup` / `stalled-source-deadline` records.

### Old startup work does not interrupt the new pair

After the stalled-source failure, I started another stalled reference mode, waited approximately 650 ms, then switched to the valid Round 7 / Round 8 cover mode before the old deadline.

At **6.289 seconds after switching**, both new sources were actually playing with readyState 4, no seek or error, rate 1, and current times **39.379694 / 39.379718 seconds** from their declared 34-second starts. The button was enabled and status reported actual playback. Both old players were detached and paused, at 61.457322 / 0 seconds. The older deadline and promise state did not pause or overwrite the current pair.

This also verifies recovery from a preceding failed startup into a working comparison. Separately, pressing Pause during a new pending reference startup left both panes paused and the status unchanged after another 5.3 seconds, beyond that attempt’s former deadline.

Evidence: `new-pair-survives-old-deadline.png`, `switch-before-old-deadline`, and `pause-cancels-startup-deadline`.

### Successful reference fallback remains functional

The focused normal-source checks exercised both commercial references and one original game/game pair. Both reference players selected the compatible viewing copies:

- `/maze/evidence/reference-ln2-concealment-view-vp8.webm`: starts at 0 and advances to **1.114639 seconds**, while its game counterpart advances from 33 to **33.753575 seconds**.
- `/maze/evidence/reference-portal-causality-view-vp8.webm`: starts at 0 and advances to **1.109099 seconds**, while its game counterpart advances from 61 to **61.907297 seconds**.

All observed playback rates were 1, all final normal-source states were readyState 4 and not seeking, and both sides were genuinely unpaused. The status announced playback only after the new readiness conditions completed. Startup offsets differ, consistent with the page’s existing statement that these are corresponding situations rather than frame-locked performances.

The copies and their provenance records are unchanged from R2, where this reviewer independently verified source/copy frame counts, PTS arrays, and hashes. This R3 run confirms native control behavior and actual fallback playback only; it does not judge game quality against those references or establish animation smoothness or sound quality.

Evidence: `reference-cover-playing.png`, `reference-causality-playing.png`, `round8-cover-playing.png`, and the three `successful-native-start` records.

## Evidence navigation and scope limits

The actual page still renders 11 take buttons and 9 comparison modes. It now renders **219 audit links**, with the visible count **“219 of 219.”** Opening the disclosure exposes the first journal rejection, R2 missing-source rejection, and R2 native failure screenshot as genuine links. Previous failure evidence was preserved rather than rewritten into success.

This was a focused functional recheck. The R2 report remains the actual source for its 320/390 layout checks, all-nine-mode traversal, original native-control click, and 60-second active-refresh test. HTML, CSS, media, and comparison intervals are unchanged here; this report does not pretend those longer native checks were all rerun on R3. No changed-record refresh or back/forward-cache restoration test was added.

One early sample of retrying the commercial pair immediately after removing the abort interception still showed the game side seeking at about 1.1 seconds, while the reference was already advancing. That sample was within the allowed startup window and was not used to claim completed recovery or a failure. The separately observed recovery from the timeout into the valid game pair, including survival beyond the old deadline, is the recovery evidence supporting this focused decision.

No page JavaScript errors or fatal harness errors were recorded. Native `paused=false` alone was never treated as proof of playback; readiness, seeking state, actual source URL, current-time advancement, and status were inspected together.

## Decision boundary

The source-exhaustion and unresolved-startup defect reproduced in R2 is closed for this exact R3 freeze. Both explicit failure paths now pause the pair, restore usable controls, and expose honest status; cancellation protects a subsequent valid pair; normal reference fallback remains functional. **No new blocker was reproduced in the requested focused scope.**

The earlier game rejection, native-motion/listening limits, unresolved long-run reliability issues, and publication requirements remain separate. These journal fixes do not approve the game or establish which revision is live. The browser and server are closed, and the native slot is released.
