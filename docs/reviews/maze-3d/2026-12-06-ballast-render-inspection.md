# Actual inspection method

## Independence and resource limits

The only initial review packet was `/workspace/scratch/8fc9c3a71c3f/ballast-integrated-masked-review`.

Before the coordinator released the sole native performance run, I only enumerated that directory and read `METHOD.md`. I did not launch a browser, decode video, run tests, build software, read implementation files, or inspect another review.

After an explicit release, I decoded the supplied original videos sequentially with FFmpeg. Each command used `-threads 1 -filter_threads 1 -filter_complex_threads 1`. No native browser was launched, no game was captured, and no audio was played or claimed to have been heard.

I did not read `/workspace/scratch/8fc9c3a71c3f/ballast-integrated-masked-private.json`, source files, source manifests, telemetry, test results, builder reports, other critic reports, or the version/provenance mapping before writing and hashing `LOCKED_VERDICT.md`.

The work is a version-masked evaluation. Commercial brand blindness is not claimed.

## Original packet inspected

- A-native.webm and B-native.webm: original native recordings, including audio tracks that were not listened to.
- A-page.webm and B-page.webm: silent page recordings with HUD.
- C.mp4 through G.mp4: supplied actual commercial/prerelease gameplay excerpts.

FFprobe was used only to identify video dimensions, streams, and container metadata. Nominal rate metadata was not used as an achieved cadence or performance result.

## Actual image derivation

Chronological samples were selected with an FFmpeg filter of this form:

```text
select='isnan(prev_selected_t)+gte(t-prev_selected_t,GAP)',scale=400:225,showinfo
```

Targeted action windows used:

```text
select='between(t,START,END)*(isnan(prev_selected_t)+gte(t-prev_selected_t,GAP))',scale=400:225,showinfo
```

Decoded frames were written with `-fps_mode vfr`. Original presentation timestamps were parsed from `showinfo`. No frame interpolation, substitute animation, replacement soundtrack, retiming, reconstructed scenes, or generated review images were used. Each contact-sheet label identifies the original source's decoded presentation timestamp. Source time in a page recording must not be equated with the same numeric time in its native recording.

Pillow assembled actual decoded images into chronological 3-column contact sheets, with timestamps outside each image. The 400×225 images preserve the 16:9 composition. Contact sheets are JPEG; the decoded individual images are PNG. Image resizing and labeling are for inspection only, not fidelity or playback claims.

Original-resolution samples used `select='gte(t,TARGET)'` and `-frames:v 1` without a scale filter. The actual selected timestamps are recorded in `samples/full/index.json`. The F sample requested at 1.502 seconds resolves to the next actual frame at 1.518185 seconds.

## Coverage actually inspected

All 39 derived contact sheets and all 14 original-resolution sample images were opened with the image viewer and visually inspected. Those contact sheets contain 360 timestamped frame instances, including overlapping windows and page samples; this is not a claim of 360 independent events or exhaustive examination of every original frame.

### Chronological overview pass

| Source | Minimum sampling gap | Selected frame instances |
|---|---:|---:|
| A-native | 8 s | 44 |
| B-native | 4 s | 34 |
| C | 0.5 s | 13 |
| D | 0.5 s | 9 |
| E | 0.25 s | 11 |
| F | 0.25 s | 8 |
| G | 0.5 s | 23 |

The overview pass decoded the full source streams and selected frames across them. It did not display the originals in uninterrupted real-time playback.

### Targeted chronological action pass

| Label | Source window | Minimum gap | Instances |
|---|---|---:|---:|
| A-mechanism | A-native 38–55 s | 0.5 s | 26 |
| A-guardian | A-native 172–193 s | 0.6 s | 26 |
| A-later-mechanism | A-native 272–300 s | 0.8 s | 28 |
| B-mechanism-occlusion | B-native 58–74 s | 0.4 s | 30 |
| B-hide | B-native 26–56 s | 1 s | 24 |
| A-shelter | A-native 111–125 s | 0.7 s | 16 |
| B-shelter | B-native 78–91 s | 0.7 s | 15 |
| A-page | A-page 0–390 s | 30 s | 13 |
| B-page | B-page 0–160 s | 15 s | 11 |
| A-exit-causality | A-native 94–113 s | 0.5 s | 26 |
| B-dark-window | B-native 67.3–69.2 s | Every supplied frame in window | 3 |

`B-mechanism-occlusion` is only an early extraction label. The final review does not attribute the dark frames to occlusion: their cause is unknown. The all-frame window has dark supplied frames at 67.693 and 68.335 seconds and a visible scene at 68.840 seconds. These are not fabricated placeholders.

### Original-resolution checks

A: 41.110, 49.474, 54.280, 174.618, 177.193, 190.508 seconds.

B: 33.111, 62.451, 64.653, 68.335 seconds.

C: 3.000 seconds. D: 3.500 seconds. F: 1.518185 seconds. G: 4.004 seconds.

## Preserved evidence

- `samples/index.json`: overview file-to-PTS mapping.
- `samples/action-index.json`: targeted action and page mappings.
- `samples/final-window-index.json`: exit and dark-window mappings.
- `samples/full/index.json`: original-resolution source/target/actual-time mapping.
- `samples/*/decode.log`: FFmpeg decoder/filter logs, retained solely for provenance and timestamp verification.
- `samples/*-overview-*.jpg` and `samples/*-strip-*.jpg`: actual inspected chronological contact sheets.
- `samples/full/*.png`: actual inspected original-resolution samples.

Decoder logs, HUD claims, telemetry, counters, and tests are not used as visual evidence of quality. They cannot prove naturalness, intelligence, physical causality, or entertainment.

## Limits

Different layouts, content, durations, viewpoints, source resolutions, compression, and cadence prevent controlled before/after performance or full-game breadth comparisons. G is a prerelease demo and was upscaled in the supplied packet. Commercial footage is human-controlled and cannot establish comparative autonomy.

This is genuine inspection of actual rendered samples, not a native continuous video or listening review. Continuous animation naturalness, grip continuity, foot sliding over time, audio listening, synchronization, achieved live performance, and long-run autonomous intelligence are explicitly unverified.

`LOCKED_VERDICT.md` was written before any provenance request. Its SHA256 is preserved in `LOCKED_VERDICT.sha256` and reported to the coordinator. Any later provenance-aware remarks must be a separate addendum and must not rewrite that initial verdict.
