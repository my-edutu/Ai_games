# Independent journal verdict — Round 9 frozen export R1

**Verdict: REJECT this exact journal export for the narrow honesty and accessibility gate.** Two reproduced defects require a new export and a focused independent recheck. This is a journal/media/preview integration review; it does not approve the commercial game, cinematic presentation, movement, sound, reliability, or target-device performance.

## Reviewed identity and independence

- Frozen directory: `/workspace/scratch/8fc9c3a71c3f/round9-journal-export-r1`.
- Inventory: **276 files, 246,451,738 bytes**.
- Inventory SHA-256: `29d9000200022c2e5f64f7c93da4384649c0422d95d641bb8ce5d0b6952a0b8a`.
- Digest method: SHA-256 of compact UTF-8 JSON containing sorted `{path,bytes,sha256}` objects. Every per-file identity and the complete digest matched the supplied freeze. The same digest was independently recomputed after review; the export was not modified.
- Captured game commit: `4b70af42499b0d3dff2345d617ca193109ad3e13`; disclosed remote content twin: `e52933c22f2c654e35616f42125eb79b40993c9b`; disclosed tree: `562841f2c9a52e32d18b2bb015fdef162d8fe3e3`.
- This critic is separate from the journal builder. Offline inventory/data/provenance work began at 07:30:31 UTC on 6 December 2026. The first rendered desktop inspection preceded implementation-source inspection and prior-export comparison. Builder handoff conclusions and other critics’ standalone reports were not used to determine this verdict. Text summarizing older verdicts was necessarily visible in the journal being reviewed.

## Required corrections

### R1-J1 — Featured recording silently loses its only playable source

**Observed failure.** I intercepted the actual browser request for `/maze/evidence/round9-resonance-native.webm` and returned HTTP 404, then reloaded the frozen page. The featured recording retained its poster and ordinary source description. After the attempted native control interaction and 6.1 seconds of waiting, its state was `readyState: 0`, `networkState: 3` (`NETWORK_NO_SOURCE`), `currentTime: 0`, and `paused: true`. Its `error` property was null. **No `.media-error` or unavailable-evidence message appeared.**

The comparison viewer correctly recognized the same missing source and paused both excerpts, but that separate message does not explain the failure of the featured player above it. The poster is still a legitimate original still; the defect is the absence of an explicit failure state for the failed recording.

**Source explanation, inspected after the rendered page:** `renderPlayer` in `maze/progress.js` creates `<source>` children and listens only for an `error` on the parent video. In this real browser failure, the source was exhausted without a parent-video error event. The comparison viewer already handles source-element errors and viable-source exhaustion.

**Required result:** when every playable featured source is exhausted, display an accessible, visible unavailable-evidence status while retaining the source, original archive, still, and manifest links. A failure of one source must not falsely reject a successful alternate. Verify the actual 404 case and successful fallback in the next immutable export.

Evidence:

- `missing-media-failure-checks.json` — exact feature and comparison states.
- `missing-main-recording.png` — retained poster with no failure message.
- `native-corrected-session.jsonl`, command `missing-media-failure-states` — the exact interception, timings, and observations.
- `missing-pair-recording.png` and `missing-reference-fallback.png` — comparison failures correctly disclosed.

The 404 was a controlled fault injection, not an observed production outage.

### R1-J2 — The disclosed tree hash overflows the mobile page

**Observed failure.** At both **320 × 844** and **390 × 844** viewport sizes, `document.documentElement.scrollWidth` and `document.body.scrollWidth` were **406 CSS pixels**. The unbroken tree hash in `p#source-status` extended from **x = 18 to x = 406**. It causes 86 pixels of horizontal overflow at 320 pixels and 16 pixels at 390 pixels. The 320-pixel screenshot visibly cuts off the identity at the right edge.

This was the ordinary loaded journal, with the Round 5 archived capture selected. The offending Evidence and source paragraph remains visible regardless of capture selection. The intentionally scrollable performance table was excluded from the offending-text scan; the full tree SHA in `#source-status` was the sole text range outside the viewport after that exclusion.

**Required result:** wrap the full disclosed source identity within the mobile content width without truncating or removing it. Recheck both widths and verify document/body scroll widths equal the viewport width.

Evidence:

- `mobile-corrected-scroll-and-overflow.json` — viewport and document widths.
- `mobile-text-overflow.json` — exact offending node and text-range coordinates.
- `mobile-320-audit-overflow-corrected.png` — visible overflow.

## What was actually verified

### Rendered page and media controls

The native browser was Chromium **140.0.7339.16**. The first desktop viewport was **1440 × 1000**, with 1440-pixel document width. The introduction clearly displayed “Commercial benchmark unmet,” the unfinished publication/review status, unresolved defects, and the distinction between capture clocks and media types. The visual record and source sections were inspected as rendered content. Narrow viewport inspection used 390- and 320-pixel browser viewports; these were layout checks, not physical-mobile-device tests.

The gallery identifies native canvas recordings with sound separately from silent full-page recordings. Both native sources and both page sources were started through the visible native play button and advanced at playback rate 1. After the corrected 2.5-second observations, their media times were respectively 2.364488, 2.395142, 2.487870, and 2.488405 seconds. The full-page images visibly include the HUD; native images exclude it. Track/audio declarations and file identities were checked against the retained manifests. I did not listen to sound or independently perform a complete structural decode during this review.

All eight paired comparison selections were started through **Play both excerpts**. Every pair produced advancing video at `playbackRate: 1`; all had `readyState: 4`, no media error, and a truthful original-speed start status at the observation point. The archive comparison advanced from approximately 23.57 seconds to 33.75 seconds during the measured interval and subsequently paused both players at approximately **54.136 seconds**, near the declared 54-second endpoint. The other seven pairs were observed for approximately 3.5 seconds after clicking Play, with actual source identities recorded. They were then paused through the UI. This verifies startup and sampled progression, not complete viewing of all seven sequences.

The Little Nightmares II and Portal 2 comparisons used their explicitly disclosed VP8 WebM viewing derivatives in this Chromium environment. A separate controlled removal of the commercial source and fallback produced a clear unavailable status, paused both players, and left Play enabled for recovery. No replacement footage or altered playback rate was introduced.

Keyboard observations found the skip link first in the tab sequence, native focusable controls, keyboard activation of an archived selection, labeled comparison videos, and polite status regions. This was a focused control review, not a full screen-reader or WCAG conformance audit. Aside from R1-J2, the inspected mobile title, archive card, and vertically stacked comparison panes remained legible. Comparison buttons measured 44 pixels high.

### Archive honesty and retained evidence

All seven gallery selections marked archived were actually selected. Each rendered **Archived recording**, preserved its original link and manifest, retained an original still, and avoided “not yet recorded” language. The failed Round 5 capture still explicitly says the capture crashed and remains partial. Six selections link directly to a retained verdict in the card; Round 1 retains its rejection label and its earlier report remains in the evidence links.

Independent prior-export comparison found:

- **212** previously present evidence files retained byte for byte, with **zero changed prior evidence files**.
- Exactly **12** removed inline video files, all accounted for in `round9-inline-archive-index.json`; their names, byte counts, and SHA-256 values match the immutable prior export.
- The only former URLs removed from the JSON were those 12 inline-media paths. Prior original-archive, report, and provenance URLs were retained.
- **543 local references**, representing **252 distinct paths**, all resolved within this export.
- All **260** `audit.links` entries were present in the rendered DOM after normalization of the local server origin.

Authenticated access to private original archives was not reopened. Presence, identities, retained receipt/index links, and URL continuity were checked; this is not a fresh remote-access attestation. The prior export’s files/data were compared after the first render; its whole page was not rerendered during this bounded session.

### Source and copy integrity

Both Round 9 manifests and both incremental-evidence text copies are byte-identical to their original capture files. The manifests also compare identically as parsed JSON. The four R9 media files match their manifest hashes. All 13 original media paths in the post-lock source map matched its declared sizes and hashes. The preview’s source map matches both 121-input capture maps. **All 122 named physical source inputs**, including the static Worker wrapper, were independently hashed against the preview’s source map and matched. The 16 directly exported runtime/font/Three files also match their declared capture hashes.

The served Worker was **242,064 bytes**, SHA-256 **`42b84394d66597bca5375d15f831beb7b00625cebb66a722e834ef30d5f39864`**. Both preview chapters used this Worker. Their actual browser URLs were `/maze/?chapter=adventure` and `/maze/?chapter=ballast`, matching the rendered links. Resonance rendered the autonomous expedition and advanced ordinary visible state; the recorded UI count changed from 37 to 50 while concealed. Ballast rendered the Rope Landing and progressed to the Ballast Hall, return-winch understanding, one discovered pressure bed, and visible UI count 0 to 11. These were ordinary clocks with no injected actions, poses, or simulation timestamps. They establish that the source-bound preview loads and advances, not completion, reliability, or game-quality acceptance.

Evidence: `offline-inventory.json`, `offline-data-audit.json`, `copied-values-and-bytes.json`, `prior-export-retention-audit.json`, `final-integrity-and-rendered-link-audit.json`, `post-review-export-integrity.json`, and `source-bound-preview-checks.json`.

## Failed attempts, timing, and cleanup

Every failed step remains in this critic directory. No failed native attempt was reclassified as playback.

1. The initial driver launched a blank browser at **07:37:05.078 UTC**, but its non-TTY stdin was closed before the first navigation. Two later PID lookups could not address it because command namespaces were isolated; no signal was sent. Root’s attempt to address its session also failed. The process-isolation boundary was not bypassed. **That initial blank browser/server is not claimed closed.** Details are in `failed-blank-setup.json`, `failed-blank-setup-driver.cjs`, and `native-session.jsonl`.
2. Root explicitly permitted one corrected bounded TTY session. It became ready at **07:40:31.765 UTC** and used one Chromium browser and one static server. It had a 12-minute cleanup watchdog and outer timeout. No further browser launch was attempted.
3. The first four featured-player clicks landed on the native seek bar and did not start playback. Those paused observations are retained in `recording-card-checks.json`. The same session then used the visible play button successfully; the corrected results are in `actual-main-playback-and-mobile.json`.
4. Initial mobile screenshots captured a smooth-scroll transition. They remain preserved. The explicitly named `*-corrected.png` images use immediate scrolling and show the intended sections.
5. A preview-verification command used an unavailable `require` binding after taking its first resonance screenshots. That instrumentation error is retained in the native log. The same live browser was continued with a supported dynamic import; no new browser or gameplay source was substituted.
6. An initial offline rendered-link comparison failed to normalize resolved localhost URLs. Its false missing-link list is retained as `failed-link-normalization-audit.json`. The corrected audit reports no missing rendered audit links.
7. The controlled browser’s close completed at **07:46:11.410 UTC** and its server/finally cleanup completed at **07:46:11.411 UTC**. The controlled session exited successfully. The original blank orphan’s cleanup limitation remains separate.

The real-time browser observations above are distinct from earlier manifest declarations and prior decoded-frame reviews. The headless software-rendered environment, the disclosed failed blank setup, and short observation windows rule out performance, listening, cinematic, or commercial-game conclusions.

## Scope of the next recheck

Preserve this R1 export and rejection. A successor export needs focused reproduction of featured-source exhaustion and successful alternate loading, plus rendered 320/390-pixel checks that preserve the complete source identity without document overflow. Verify that the unchanged media and source hashes remain unchanged. The eight successful pair-start observations do not need to be repeated on identical bytes solely because the two journal defects are repaired.

**Commercial-game approval remains withheld. A functioning journal or preview does not change that verdict.**
