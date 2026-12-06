# Round 8 journal correction — builder handoff

Frozen at 2026-12-06T05:58:55.653676+00:00

## Scope and plan

Address only the independent first frozen-export journal rejection: responsive control sizing; correct featured-source caption; complete evidence navigation; compatible disclosed reference viewing derivatives; visible publication identity. Preserve the original export, all historical failures, original commercial MP4s, and recorded game-source boundaries. Validate data, hashes, timestamps and JavaScript syntax, then hand over for fresh independent UI review.

Read `AGENTS.md`, the active Round 8 presentation plan, the Maze ledger, the independent journal rejection and its browser/source audits. Applied the local `livestream-hud` guidance for mobile legibility and truthful status. No game, host, Worker, capture helper, build source, other-game files, or existing review evidence was edited. No commit, publication, native browser, native playback, or renderer profile was performed.

## Changes

- The comparison label and select now use explicit zero minimum widths and full available width; its grid uses a zero-minimum track. Long audit/archive text wraps. No interactive control is clipped or hidden to resolve overflow. Actual 390/320 document-width acceptance remains for the critic.
- The featured caption names the rejected Round 8 integrated ordinary run and separates silent full-page footage, native canvas/audio, historical Round 7 footage and the camera-only take.
- The evidence list renders all 214 current entries, preserving the original 206 in the same order. The count states rendered versus supplied entries. A bounded 1,000-entry ceiling has a direct complete-JSON route if reached; the heading no longer silently promises an unbounded list.
- Both commercial comparison panes use `<source>` candidates for the original MP4 and an alternate VP8 WebM. Captions disclose lossy derivatives, retain original links, and expose viewing-copy/provenance links. Playback logic and native controls are otherwise unchanged.
- A visible publication paragraph distinguishes the previous 4 December version 2 receipt at 20:13:47 UTC from the current Round 8 candidate prepared locally. It is explicitly a freeze-time statement and does not claim current live deployment; the coordinator owns any later publication receipt.
- Exact aliases preserve the rejected first journal review and both audits, with an alias hash index. The previously saved Round 8 archive is linked with coordinator-provided byte count 73,528,699 and SHA-256 `064e02997a4c94774e1f640c1dcff314748c9ec2f552080a28bfa4c83f59636f`. The archive predates these corrections and derivatives.

## Reference-copy provenance

The full commands, tool versions, source/derivative hashes, sizes, frame PTS arrays, stream/container metadata and successful full-decode exit records are in `evidence/maze-3d/captures/round8-reference-viewing-copies.json`. Commands use `-copyts`, `-fps_mode passthrough` and `-enc_time_base -1`, with no fps override, retiming, interpolation, scaling or trimming. The sources and derivatives each have one video stream and no audio. The original MP4 bytes are unchanged.

| Reference | Source / copy frames | Largest absolute PTS difference | Copy bytes |
|---|---:|---:|---:|
| reference-ln2-concealment.mp4 | 132 / 132 | 0.333000 ms | 158,327 |
| reference-portal-causality.mp4 | 345 / 345 | 0.500000 ms | 596,108 |

Timestamp differences fit half the WebM millisecond timebase plus one microsecond of ffprobe decimal display rounding. Full decode success is a file-integrity check; it does not establish native browser playback or perceptual quality.

## Focused verification

```json
{
  "nodeSyntax": "passed",
  "allReferencedEvidencePathsExist": 212,
  "historicalAuditLinksPreserved": 206,
  "currentAuditLinks": 214,
  "capturesPreserved": 11,
  "comparisonsPreserved": 9,
  "reviewsHistoryAndPerformancePreserved": true,
  "htmlIdsUnique": true,
  "jsHtmlIdReferencesMatch": true,
  "frozenFirstExportFilesUnchanged": 231,
  "nativeBrowserUsed": false
}
```

The original game-source checkpoint remains local `72dffc1db0250eb58a975075b7a67c78e9640734` / remote `e8d1da1da4d0819f06a9101422407204ee2af531`, exact tree `81e8764ccd13d4ef4768e7b532d1b04ee71243d3`. The coordinator must export that frozen runtime plus these journal files to a new directory. Current functional ballast work remains separate and is not represented by this footage.

## Independent acceptance still required

A fresh reviewer must inspect the corrected frozen export at desktop, 390 px and 320 px; verify full evidence navigation; exercise all nine comparison modes including both alternate WebM sources; click actual native individual play controls; observe advancement; and refresh while playback is genuinely active. Changed-record refresh behavior should also be checked if in review scope. The first review’s native-control/active-refresh gap was an incomplete audit action, not a reproduced application bug. No pass is claimed here. Commercial quality, smoothness, listening, target-GPU performance and sustained reliability remain unapproved.

## Frozen delivery files

| Path | Bytes | SHA-256 |
|---|---:|---|
| `public/ai-maze-escape/progress.html` | 15051 | `7b4e37a8754d59e18df602f2a3d9df1bcdcb9d71ca1f1b058052b593e1924d98` |
| `public/ai-maze-escape/progress.css` | 21386 | `e4758fe2d4f31f66fd9e9c42b3ea58ce680796192275d6ba1b2f3947b301d4d0` |
| `public/ai-maze-escape/progress.js` | 20966 | `c58c384287fde8e5557f33473492d23221202d2cc66635f96ae8885a2f2b0f71` |
| `public/ai-maze-escape/progress.json` | 190731 | `fbedd0f94262e9a2011d6644369d57e707b0ca5a6f5d9beadc1d9037ee2768bb` |
| `evidence/maze-3d/captures/reference-ln2-concealment-view-vp8.webm` | 158327 | `d83abbd9cff055cae298d9477d8e2a6b472e904e3f10aefe14808f6030b07bec` |
| `evidence/maze-3d/captures/reference-portal-causality-view-vp8.webm` | 596108 | `cc4e3d90d28dc8f2292a30d1e9b8dccd7c2327f7b9707a67f80b8273504e87ca` |
| `evidence/maze-3d/captures/round8-reference-viewing-copies.json` | 26544 | `6ff5236d25f0f65104550b55054b6dc4af6660605862824d90ad675b29ac07e2` |
| `evidence/maze-3d/captures/round8-journal-first-independent-rejected.md` | 13958 | `af70b8b3508a6efa60999c4a695931598d72dd5711f66412ff69d7d7b9bd5283` |
| `evidence/maze-3d/captures/round8-journal-first-browser-audit.json` | 56633 | `1fe4ee220bea531fa15c7b536da8c41b290c24d3a0b78cc90321cb4f58b980ce` |
| `evidence/maze-3d/captures/round8-journal-first-source-audit.json` | 22098 | `dde94ec58ed3f54aaf030f5b938ec813ae4b5b1dda0ca4545356aec354ab4499` |
| `evidence/maze-3d/captures/round8-journal-first-review-aliases.json` | 1210 | `cce3909343d8cd5c26a6bffbaf79ce53cfb3db24fb0cf3959409ce8744d2f81a` |
