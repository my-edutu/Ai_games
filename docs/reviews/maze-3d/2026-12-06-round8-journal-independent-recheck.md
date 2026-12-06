# Round 8 corrected journal — independent native recheck

Date: 6 December 2026  
Scope: corrected immutable local journal export, native media controls, mobile layout, honest failure handling  
Decision: **Original findings closed within the tested scope; overall journal acceptance remains REJECTED because a failed alternate source leaves pair playback unresolved and its status misleading.**

This report supplements, and does not overwrite or reverse, `2026-12-06-round8-journal-independent.md`. That first report remains a rejection of its exact first-export hashes. This recheck makes no game-quality, acting, native-animation, listening, commercial-parity, target-hardware, sustained-reliability, or publication approval.

## Exact reviewed artifact

The new immutable export is `/workspace/scratch/8fc9c3a71c3f/round8-journal-export-r2`. Independent inventory checks found **238 files / 285,462,124 bytes**, matching every file in the coordinator’s supplied freeze. Before and after the native review, the ordered full-inventory digest was:

```text
5b00ebd8d0153ee058b95fe429e2f091823d3ba32eb6e5b1f0f7f0e844b4da6c
```

The Worker remains `b0a477a82c91ebfd3e9633ac41304fc832defd8288ab9d87562671d42a94a09b`. No runtime or frozen export was edited by this reviewer. The original 231-file rejected export was independently rehashed and remains unchanged. The exported alias of the first rejection has exactly the same bytes as the original MAIN report.

| Corrected journal file | SHA-256 |
|---|---|
| `progress.html` | `7b4e37a8754d59e18df602f2a3d9df1bcdcb9d71ca1f1b058052b593e1924d98` |
| `progress.js` | `c58c384287fde8e5557f33473492d23221202d2cc66635f96ae8885a2f2b0f71` |
| `progress.css` | `e4758fe2d4f31f66fd9e9c42b3ea58ce680796192275d6ba1b2f3947b301d4d0` |
| `progress.json` | `fbedd0f94262e9a2011d6644369d57e707b0ca5a6f5d9beadc1d9037ee2768bb` |

The frozen page still represents captured resonance source `72dffc1`, not unfinished ballast rendering. Capture records, review content/history, performance data, authority data, and overall status are byte-for-structure unchanged from the first JSON. No numeric game claims were revised by this recheck.

## Native review method

One Chromium **140.0.7339.16** instance was launched through Playwright using normal launch settings and no custom GPU flags. A private read-only static server served only the frozen export. Independently requested JavaScript and new WebM byte ranges returned HTTP 206 with correct MIME types, Content-Range, and exact source bytes. No game/WebGL page was opened.

Native desktop review used 1280 × 720. Mobile layouts were actually rendered at 390 × 844 and 320 × 844. Actual screenshots, served request logs, DOM measurements, current media URLs, current times, playback rates, and status text are preserved under `/workspace/scratch/8fc9c3a71c3f/round8-journal-critic/recheck`.

The browser and temporary server were closed, and the sole native-browser slot was explicitly released to the coordinator immediately after the review run, before writing this report.

## Original findings now closed

### Mobile width and interactive selector

At 390 px, both document and body scroll widths are **390 px**. At 320 px, both are **320 px**. The comparison selector occupies x=18 to x=372 at 390 px, and x=18 to x=302 at 320 px. Its arrow and full control remain reachable inside the viewport. Long selected text uses native select clipping within the control; the control itself no longer extends beyond the page.

The actual 320/390 comparison screenshots show stacked videos, readable captions, original/copy/provenance links, and the pair buttons within the viewport. Whole-document horizontal overflow from the first freeze is closed.

### Featured source caption

The rendered caption now identifies the rejected **Round 8 integrated ordinary run**. It distinguishes silent full-page footage, the separate native canvas recording with actual audio, listening remaining unverified, historical Round 7, and the camera-only take. It agrees with the initially selected Round 8 take.

### Complete evidence navigation

The UI renders **214 links** and shows **“214 of 214.”** All original 206 audit entries remain in the same order. The preserved rejected-19:53:57 journal JSON, unsupported-JSONL export failure, and new alias of the first Round 8 journal rejection are actual visible links after opening the evidence disclosure. The first freeze’s silent 192-entry truncation is closed.

### Visible publication boundary

The visible paragraph below the refresh bar states the previous **4 December version 2** receipt, **20:13:47 UTC**, and the current Round 8 candidate prepared locally from source `72dffc1` / remote checkpoint `e8d1da1` / tree `81e8764`. It explicitly treats this as a freeze-time statement, says the previous receipt does not identify the candidate, and requires any later private-preview publication to have its own receipt. It also states that the page does not independently establish the revision currently live.

This accurately separates the provided historical receipt from the local candidate. This reviewer did not visit or reverify a deployed site, and this report grants no deployment approval.

### Commercial reference fallback playback

This actual Chromium still reports no H.264 support for the queried codec. Both commercial comparisons now select their real VP8 WebM fallback URLs and advance at rate 1:

| Mode | Native browser’s selected reference URL | Declared start | Result |
|---|---|---:|---|
| Concealment | `/maze/evidence/reference-ln2-concealment-view-vp8.webm` | 0 s | Advances normally |
| Causal mechanisms | `/maze/evidence/reference-portal-causality-view-vp8.webm` | 0 s | Advances normally |

All nine comparison modes were exercised. Each loaded its declared initial timestamps and advanced with `playbackRate=1`. The previous seven game/camera WebM modes remain functional. Original MP4 links remain available; captions identify the WebM files as lossy viewing derivatives and provide copy/provenance links. No native H.264 decoding was assumed or claimed.

I independently hashed the source and derivative files and ran fresh ffprobe frame-timestamp reads. The results reproduce the provenance records: **132/132** frames for Little Nightmares II and **345/345** for Portal 2. The largest source-to-copy PTS differences are **0.000333 seconds** and **0.000500 seconds** respectively. Both original MP4s are unchanged from the first export. These are source-preservation/decoding observations, not an independent commercial comparison or perceptual-quality verdict.

## Previously incomplete native-control/refresh check now passes

I clicked the actual visible play triangle in the main Round 8 native video controls, avoiding the timeline. The player entered `paused=false`, rate 1, and advanced to **1.580849 seconds**. It then remained the same DOM element and continued playing through a full **60.078 seconds** of observation, automatic 15-second polling, and a manual refresh at approximately 30 seconds. Six record fetches were observed including the initial load.

| Elapsed observation time | Video currentTime | Paused | Same DOM element |
|---:|---:|---|---|
| 15.001 s | 16.597154 s | false | yes |
| 30.053 s | 31.645854 s | false | yes |
| 45.062 s | 46.661246 s | false | yes |
| 60.078 s | 61.673068 s | false | yes |

The playback URL remained the actual `/maze/evidence/round8-integrated-page.webm`, with no media error. This closes the first reviewer’s incomplete native-control action and verifies same-record refresh while genuinely playing. A changed-record feed was not injected in this recheck; no new pass for that distinct path is claimed. The main full-page recording is silent, and no listening judgment is implied.

## Remaining blocker: all usable sources fail without an honest terminal state

After the successful normal-source checks, I opened a second page in the same sole browser instance and used Playwright network interception to abort the actual `reference-*-view-vp8.webm` request. The original MP4 remained unsupported in the same native browser. This was a deliberately injected network-failure case; **the frozen media files and source were not edited**.

Reproduction:

1. Serve the unchanged R2 export in this Chromium build.
2. Abort the WebM viewing-copy request, leaving the unsupported original MP4 and failed fallback.
3. Choose the concealment comparison and click **Play both excerpts**.
4. Observe the pair after the failed request and 3.2 seconds of waiting.

Observed native state:

- Status still reads **“Both players begin muted. Their original playback speeds are retained.”** It does not report failure.
- **Play both excerpts remains disabled.**
- Left game source actually plays: `currentTime=36.1773`, `readyState=4`, `paused=false`.
- Right fallback is stuck at `currentTime=0`, `readyState=0`, `error=null`; its play promise has not settled. The video’s `paused=false` property here does not establish playback, because there is no ready media and no time advancement.
- The reference pane is blank, and no explicit unavailable-source message appears.

The screenshot `missing-viewing-copy-failure.png` preserves the native failure state. `browser-audit.json` records the request-abort injection, exact URLs, ready states, current times, button state, and stale text.

The code now attaches multiple `<source>` elements but still handles failure only on the enclosing `video`. In this reproduced exhaustion case, the parent video error handler did not run. The pair handler awaits `Promise.allSettled(video.play())` without a deadline or another completion path, so its `finally` cannot restore the button while the failed play promise remains pending. This is a regression from the first freeze’s directly assigned MP4 source, whose unsupported-stream error was honestly surfaced.

Corrective acceptance should require a bounded, explicit failure outcome when all candidates fail: pause the pair, restore a usable control state, report the unavailable source, retain the direct source/provenance links, and allow a subsequent valid sequence to work. Do not report each first-source failure as a whole-player failure while a compatible alternate may still load. This requirement concerns the reproduced fault path, not successful fallback selection, which already passes.

## Evidence and scope of remaining work

- `browser-audit.json`: all nine native modes, corrected content/navigation, mobile widths, 60-second active refresh, exact failure injection and observed state.
- `source-audit.json`: full freeze match, original export/review preservation, unchanged game data, source/copy hashes, and independent timestamp probes.
- `export-before.json` / `export-after.json`: complete matching 238-file inventories.
- `reference-cover.png`, `reference-causality.png`: actual successful native fallback playback.
- `mobile-390-pair.png`, `mobile-320-pair.png`: corrected native mobile layout.
- `native-main-controls-before.png`, `native-main-after-60s.png`: native controls and continuing main playback.
- `missing-viewing-copy-failure.png`: preserved newly reproduced failure.

The next recheck can be confined to source-exhaustion handling, recovery to a valid pair, and unchanged successful fallback behavior on a newly identified freeze. The existing successful checks need not be represented as proof for changed bytes without a source comparison. **R2 remains rejected only for the reproduced failure-handling blocker described above; the original UI/content corrections and actual native playback checks pass within their stated scope.**
