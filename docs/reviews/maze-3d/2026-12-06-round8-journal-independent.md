# Round 8 journal — independent frozen-export review

Date: 6 December 2026  
Reviewer: fresh independent journal/UI critic  
Decision: **REJECT this frozen journal for final UI acceptance.** The presentation is candid about the game’s rejection, but mobile overflow, a contradictory featured-recording caption, and incomplete evidence navigation require correction. The two commercial comparison modes also cannot play in the reviewed native Chromium build. A focused corrected-export recheck is needed.

## Scope and source identity

This is an actual native Chromium review of the progress page, not a review or approval of game quality, acting, audio, hardware performance, reliability, deployment, or the unreleased ballast rendering. No WebGL game page was opened. No runtime or export file was edited, no fixes were made by this reviewer, and nothing was published.

The frozen export is `/workspace/scratch/8fc9c3a71c3f/round8-journal-export`. It was produced from the isolated `maze-journal-round8` worktree at game source `72dffc1db0250eb58a975075b7a67c78e9640734` / tree `81e8764ccd13d4ef4768e7b532d1b04ee71243d3`, with the journal delta. I independently verified all **112 of 112** manifest-listed source/dependency files in that isolated worktree against the captured Round 8 manifest. All four exported journal files match the isolated journal source bytes. The 13 directly mapped exported presentation/font files present under their captured names also match the manifest.

| Reviewed file | SHA-256 |
|---|---|
| `maze/progress.html` | `4536d9bb08239103410b7124004c35eca3f8ddda6b7892370106b2e32cf2aa2f` |
| `maze/progress.js` | `c23b32328459c991dfc2723994215b883d0584829e3ff564e4c836ae55e844a8` |
| `maze/progress.css` | `301d3f8e7d79902bb5f26f7b6530ee387ea846432d0fba84484980d0ad651628` |
| `maze/progress.json` | `ba397cf600630a105a1ddfe248dc3d84f1d23c1ef6f4a97e362991ba7d812b5f` |
| `maze/adventure-worker.js` | `b0a477a82c91ebfd3e9633ac41304fc832defd8288ab9d87562671d42a94a09b` |

The complete 231-file inventory was hashed before and after native browser work. Both inventory digests are `41b30931fd0371c830f3b73d47ef62fedd89afadf3d98ecaf1b615967e812770`. The inventory uses ordered entries containing relative path, byte length, and SHA-256; `export-before.json` and `export-after.json` preserve the exact serialization inputs. The frozen export remained unchanged.

## Method

One Playwright-controlled Chromium instance, version **140.0.7339.16**, used its normal launch settings and no custom GPU flags. A temporary read-only localhost server served the actual frozen bytes with explicit HTTP MIME types and byte-range support. Independent requests for bytes 32–63 of the actual JavaScript and native Round 8 WebM returned HTTP 206, correct `Content-Range`, appropriate JavaScript/video MIME types, and bytes equal to the local source slice. Browser request records preserve the served ranges. Screenshots are actual browser output.

The page was exercised at **1280 × 720**, **390 × 844**, and **320 × 844**. The browser and local server were closed, and the exclusive native-browser slot was explicitly released to the coordinator before this report was written.

Evidence directory: `/workspace/scratch/8fc9c3a71c3f/round8-journal-critic`.

## Findings requiring correction

### 1. Mobile document overflow — blocking UI defect

At viewport widths 390 and 320, both `document.documentElement.scrollWidth` and `body.scrollWidth` are **575 px**. The comparison sequence selector reaches a right edge of **479.796875 px** in both layouts. The preserved mobile comparison screenshots visibly show its control extending beyond the right edge; the user cannot see the complete control within the viewport.

The performance table also extends beyond the viewport inside its intended scrolling region. That alone would be acceptable; it does not excuse whole-document overflow. The corrective pass should check long selectors, audit text/code, and other min-content sizing sources, then establish document width equal to viewport width at both tested mobile sizes. Do not resolve this by clipping off interactive controls.

Evidence: `mobile-390-pair.png`, `mobile-320-pair.png`, and the `mobile-layout` records in `browser-audit.json`.

### 2. Featured Round 8 recording has a Round 7 caption — blocking content contradiction

Initial UI and data select `round8-integrated`. The visible caption below the main player nevertheless begins: “The featured recording is the rejected Round 7 ordinary run.” This does not match the selected Round 8 title, footage source, or current comparison verdict. `comparisonNote` in the frozen JSON supplies that stale sentence directly to the page.

Correct the source-specific caption and retain the distinctions among the silent full-page recording, native canvas/audio recording, and separate camera-only take. Historical Round 7 footage must remain available under its own identity.

Evidence: initial selection and rendered body text in `browser-audit.json`; `desktop-full.png`.

### 3. “All evidence records” silently omits 14 records — blocking evidence-navigation defect

The JSON contains **206** `audit.links`. `renderRecord` applies `listOf(data.audit.links, 192)` and labels the result “All evidence records,” without a truncation notice or way to reach the remaining entries through this list. The 14 omitted links include prior rejected-journal and unsupported-JSONL export-failure records, as well as archive receipts. Those records have not disappeared from JSON or disk, but the UI promise is false and their navigation is removed.

Render every supplied entry or give an explicit, functional route to the remaining entries. Preserve the rejected historical evidence. The source check found all **199 unique local paths** referenced by the current capture, review, performance, reference, gap, and complete audit-link structures present on disk; this is a UI truncation, not a missing-file finding.

### 4. Two commercial comparison modes cannot play in this browser

`canPlayType('video/mp4; codecs="avc1.42E01E"')` returns the empty string in the actual reviewed Chromium build; native VP8/Opus WebM reports `probably`. Both commercial panes use only an MP4 source:

- `reference-cover`: `reference-ln2-concealment.mp4`.
- `reference-causality`: `reference-portal-causality.mp4`.

Both produce `DEMUXER_ERROR_NO_SUPPORTED_STREAMS: FFmpegDemuxer: no supported streams`. The right pane never advances. The pair button correctly pauses both sources and states that both sources could not start, rather than treating a still image as playback. **Failure disclosure passes; playback of these two comparison modes does not.** The seven game/camera WebM modes do play.

If all nine modes are intended to be usable in this browser, provide a correctly disclosed compatible viewing copy with preserved interval/speed/provenance, while retaining the original source. This review makes no assumption that native H.264 support exists and does not mark either MP4 mode as viewed.

Evidence: actual error objects and statuses for both modes in `browser-audit.json`. The failing codec case is preserved there; no screenshot of that particular state was captured in this bounded run.

### 5. Published-versus-local state needs a clearer visible statement

The raw JSON correctly identifies the historical publication as **4 December version 2**, published at `2026-12-04T20:13:47Z`, with scope saying the next export/publication needs its own receipt. The rendered audit text instead discusses captured source and checkpoints, then generically says releases are identified by receipts. The specific publication field is not rendered.

I did not find a rendered assertion that this Round 8 candidate has already been published. Nevertheless, the visible page should state directly that this reviewed artifact is a local candidate and that the previous version remains the identified live publication until a new receipt exists. Local source identity and a successful UI review cannot establish live publication. I did not visit or reverify the deployed site in this review.

## Native media and interaction observations

The initial page renders **11 take buttons** and **9 comparison options**, with Round 8 integrated selected. Historical takes, rejected/failed footage, and explicit limits remain in the record. This bounded pass counted the takes and inspected their sources; it did not play all 11 long recordings from beginning to end.

For all seven WebM comparison modes, both players loaded the exact declared source URL and initial timestamp, began muted with native controls enabled, used `playbackRate = 1`, and showed advancing `currentTime` after the real “Play both excerpts” control was clicked:

| Mode | Left start | Right start | Observed result |
|---|---:|---:|---|
| Round 8 cover/search | 34 s | 34 s | Both advance |
| Round 8 mechanism | 60 s | 61 s | Both advance; endpoint pause checked |
| Round 8 setback | 63 s | 65 s | Both advance |
| Round 8 arrival | 82 s | 82 s | Both advance |
| Baseline / Round 7 cover | 33 s | 33 s | Both advance |
| Baseline / Round 7 wheel | 61 s | 61 s | Both advance |
| Round 7 / camera-only crossing | 72 s | 72 s | Both advance |

The mechanism pair stopped naturally at **66.060065 s** and **67.058065 s** against its own declared ends of 66 and 67 seconds. Both were paused. The small timeupdate overshoot does not establish frame-exact editing, which the page does not promise. Other modes’ end handlers were read, but their complete intervals were not independently waited through.

Switching from an active cover pair to another sequence paused both old elements and detached them from the DOM. ArrowDown/Enter on the focused sequence selector changed to the mechanism option and retained focus on the selector.

A same-record refresh preserved the same media DOM node and its current position. However, my attempted native individual-control click landed on the timeline, not the play button. The captured state was paused, so **individual native-control advancement and refresh during active playback remain unverified in this pass**. No pass is claimed for those requirements. A focused recheck must click the actual visible play triangle, observe advancement, then refresh while that player is genuinely active; it should also verify a changed-record refresh if that path is in scope. This limitation concerns the audit action, not an established application defect.

No page JavaScript errors were recorded. Chromium reported non-finite duration for these native recordings, serialized as `null` in the JSON evidence. That did not prevent the verified interval starts, advancement, or endpoint pauses.

## Content and numeric evidence checks

The visible current verdict correctly preserves the disagreement between independent critics: the world critic modestly prefers Round 7; the acting critic narrowly prefers Round 8’s interaction/spectator sequence while preferring Round 7’s visual finish. Both reject the commercial benchmark. The wording does not convert source checks, geometry flags, finite completion, or local preference into a general game approval. Native-rate perceptual listening remains explicitly unverified. Recognizable commercial material and unmatched viewpoints/cadence are disclosed.

I independently matched every displayed performance row’s p50, p95, and p99 values to records in its named local manifest, using a 0.051 ms tolerance for displayed rounding. Numeric sample counts match where the UI gives a number; the two older current-comparison rows use “Run window.” For Round 8, the first-run rolling 450 / 616.7 / 683.3 ms values with 210 samples occur at tick 79 before restart. They are not the last post-restart sample, which has different values; the page correctly labels this limitation.

I recalculated Round 8’s displayed cadence: frame counter 336 − 26 = **310 increments**, over 150.270 − 11.003 = **139.267 seconds**, gives **2.2259401006699364 increments/s**, correctly summarized as about 2.23. There are 210 observations. This is counter arithmetic from that recording, not a new browser/game performance result. Historical grammar/solvability tests were not rerun and are not granted new approval here.

The all-112 source claim matches this reviewer’s rehash. Ballast authority is described separately from unfinished rendered ballast gameplay, and no ballast runtime was included in or launched by this review. Draft/unmerged PR wording remains scoped to supplied local records; remote publication and CI were not independently queried.

## Evidence inventory and acceptance boundary

`browser-audit.json` preserves browser version, exact observed URLs/times/rates/errors, HTTP request ranges, text, layout measurements, and export invariance. `source-audit.json` preserves all local reference checks, 112 source rehashes, exported source matches, matching performance-record indices, and independently calculated cadence. `audit.cjs` is the standalone read-only review harness. The before/after inventories preserve every frozen file identity.

Actual screenshots include desktop initial and full-page views, desktop paired video controls, and mobile 390/320 comparison views. The two files named `mobile-*-top.png` should not be assumed to show the page origin: focus/scroll anchoring kept the comparison section visible in at least the 320 px capture. They remain unedited native evidence; the mobile acceptance findings rely on the measured document width and explicit pair screenshots.

**Acceptance remains rejected for the exact hashes above.** A correction/recheck may close the named journal issues only. It cannot approve the game’s audiovisual quality, listening, sustained reliability, commercial parity, target hardware, or live deployment. Browser and temporary server are closed; the native slot is released.
