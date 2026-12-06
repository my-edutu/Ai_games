# Round 8 journal R4 — independent export and navigation recheck

Date: 6 December 2026  
**Decision: ACCEPT the exact R4 freeze for the narrow export-integrity, disclosure, navigation, responsive-layout, and paired-playback scope. No remaining blocker was found in that scope.**

This does not approve game quality, animation, listening, target-hardware performance, sustained reliability, commercial parity, or publication. The prior [R2 rejection](2026-12-06-round8-journal-independent-recheck.md) and [R3 functional closure](2026-12-06-round8-journal-independent-recheck-r3.md) remain unchanged and retain their source-specific scopes.

## Exact source and archive result

Reviewed export: `/workspace/scratch/8fc9c3a71c3f/round8-journal-export-r4`.

The independently hashed before/after inventories exactly match the coordinator’s freeze: **250 files / 265,229,413 bytes**, digest:

```text
28de1bdc775ad8a4d45c4add3e78104f47de15be23ea455c8e5a009b7d98c3d7
```

That static-file total is **3,206,043 bytes below 256 MiB**, before any hosting metadata. This is a local size check, not a host-acceptance receipt.

The **41 media files**, player JavaScript, CSS, Worker, and 39-entry authority-source mapping are unchanged from R3. Worker SHA-256 remains `b0a477a82c91ebfd3e9633ac41304fc832defd8288ab9d87562671d42a94a09b`. `preview-build.json` changes only its generated `builtAt`. The earlier R3 export and its preserved review alias were independently verified unchanged.

I independently checked all **eight** compact manifests against the original R3 files and original-manifest ZIP members. Every pair has equal parsed JSON values, matching declared source/copy sizes and hashes, and a matching independently generated canonical-value hash. Every archived original is byte-identical to its R3 original. The substitutions save **20,641,127 bytes** without deleting observations or changing numeric values.

The original-manifest ZIP is **2,611,265 bytes**, SHA-256 `96b7121603c155ed56aa087b94373c8a68c6bac78b5284bf0a99b2dc32ef0b32`. All eight originals and the index are present; CRC validation reports no damaged member. Its supplied save receipt identifies the stated Library file ID and matching size. Exact archive bytes were checked locally; the saved copy was not downloaded again.

The active recording’s provenance text explicitly identifies the compact JSON as a viewing copy with equal parsed values and separately archived original bytes. Relevant evidence/review labels say “compact JSON,” performance rows identify archived originals, and the provenance index exposes both identities. Original media and verdicts are unchanged.

## Native layout, links, and playback

One Chromium **140.0.7339.16** instance used normal launch settings and a temporary read-only static server. No custom GPU flags, WebGL game page, export edits, or publication were used. JavaScript, compact JSON, and native WebM range checks returned HTTP 206, correct MIME types and Content-Range, and exact source bytes.

The actual UI renders **227 links**, with **“227 of 227”** visible and all audit entries available after opening the disclosure. The JSON references **224 unique local evidence paths**; all exist, and the evidence directory contains exactly 224 files. All **200 unique local evidence URLs simultaneously rendered as anchors** returned HTTP 200. Alternate-take and retained structured-record references account for the larger data inventory. External archive/GitHub links were not all opened in a browser.

| Actual viewport | Document/body width | Selector right edge |
|---|---:|---:|
| 1280 × 720 | 1280 / 1280 | 1232 |
| 390 × 844 | 390 / 390 | 372 |
| 320 × 844 | 320 / 320 | 302 |

Actual screenshots show the new publication notice wrapping within each viewport and the selector, videos, source links, and buttons remaining accessible. No horizontal page overflow occurred.

The Round 7 / Round 8 cover pair starts at its declared **34 / 34 seconds** and advances to **35.482715 / 35.482723 seconds** at playback rate 1. Both sources are readyState 4, unpaused, not seeking, and error-free; the status reports playback. Eleven takes and nine comparison modes remain. No page JavaScript errors were recorded. The exhaustive R3 failure suite was not repeated because its exact player JavaScript is unchanged.

## Added ballast facts checked against original evidence

The separate ballast ZIP is **87,332,237 bytes**, SHA-256 `499cc312ce5ce11014381c376588deff3806a930a0216ec2ec9e84c13f9325d5`. All **35 indexed files** match their sizes and hashes; CRC validation passes. It contains the separate native audiovisual and silent full-page streams, **27 PNGs**, original observation journal, source/capture metadata, measurements, and decode record. Exported measurement/decode records exactly match their archive members.

I recomputed the displayed facts from the complete archived journal:

| Claim | Independent result |
|---|---|
| Observation coverage | 433 records, indices 0–432; manifest retains 256 |
| Observation time span | 374.376 − 14.714 = **359.662 seconds** |
| Rendered increments | 688 − 26 = **662** |
| Cadence | 662 / 359.662 = **1.840617023761198 increments/s**, correctly displayed as 1.84 |
| Completion/recovery | First two run tokens escape; third remains running without escape and reaches two recoveries |
| Native media duration | Fresh ffprobe packet read: **362.728 seconds**, 667 video packets and 6,010 audio packets |

The original stderr retains audio-glitch messages ending at count 30. The decode record explicitly excludes listening and quality approval. I verified identity and packet timing, not subjective sound or visual quality.

Local captured commit `ae58949c549d497ecc7bd3a0d7692e2f20517bc7` independently resolves to tree `499eb7d65aaef1f16a7f31775311c31c579eb3a6`. An independent read-only GitHub Git-commit request confirms remote `6b9d940456f599c11da1513f9a2f0e1b970fee29` has that same tree. The sanitized response details are preserved in `remote-commit-check.json`.

The page clearly keeps this new, unapproved ballast archive separate from the featured rejected Round 8 footage and playable resonance Worker. Its new performance summary names the separate capture and disclaims causal comparisons across sessions. Visual/listening review remains explicitly pending at the freeze.

## Publication history and decision boundary

The preserved R3 rejection record contains its exact export digest, 285,825,602-byte static total, and the actual connector error reporting the 256 MiB expanded limit. The visible notice discloses that rejection, the lossless-copy remedy, and the still-awaited successful publication receipt at this freeze.

The previous 4 December receipt is expressed as **21:13:47 WAT**, equivalent to the recorded **20:13:47 UTC**. The notice clearly says that receipt does not identify this candidate or independently establish what is currently live. A later deployment can retain its own receipt without retroactively altering this reviewed freeze. **Local acceptance here does not establish publication success.**

Evidence is under `/workspace/scratch/8fc9c3a71c3f/round8-journal-critic/recheck-r4`: `source-audit.json`, `browser-audit.json`, `remote-commit-check.json`, matching `export-before.json` / `export-after.json`, and actual desktop/mobile screenshots. The complete eight-file comparisons, archive hashes, link inventory, packet arithmetic, and source deltas are retained there.

**No blocker remains in the requested R4 export/navigation scope.** Browser and temporary server were closed promptly after the UI run, and the native slot was explicitly released. No owned browser/server remains running, and no export/game bytes were modified.
