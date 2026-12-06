# Round7 integrated capture measurements — 6 December 2026

## Decision and scope

**The retained candidate capture is internally consistent and records one actual escape and one natural restart. It does not establish a cadence improvement or a visual pass.** The camera data retains three structural-sightline failures even though every sampled actor bounds box is inside the screen.

This comparison used retained manifests, JSONL and file hashes only. No browser, media probe/decode, screenshot viewing, runtime change or new test was performed. Detailed arithmetic, outliers and identities are in `artifacts/maze-adventure/round7-integrated-20261206/candidate-analysis.json`. Visual/listening/full-decode reviews are separate.

## Provenance and retained files

Candidate manifest SHA-256: `985e0f8250fbf35a215296c5e2b9bdc6b975957b56c8e7c76a394537516e2e80`. It records commit `abc86e780334b6eead9842386f7417a6d9a73ee4` with a dirty working tree. The fresh baseline records that commit with a clean tree. **Five of 112 manifested input files differ:** `adventure-motion.mjs`, `adventure-pose.js`, `adventure-scene.js`, `adventure-world.js`, and `characters.js`; the other 107 hashes agree. The candidate records no changes during capture. The current mutable runtime was not rehashed. The inventory explicitly is not a complete dependency graph.

| Candidate artifact | Independently measured bytes | SHA-256 |
| --- | ---: | --- |
| Native canvas/audio | 5,313,934 | `126b9a728fd4b8102152c14b9e43be51c00c257159b2855aeded288802b518a8` |
| Silent full-page video | 18,380,578 | `26d4d4e1efd6506d04122b37278d9e73eb74c2b61aa4ce3c422409db720883e8` |
| Evidence journal | 2,278,412 | `9aff1d681c5aad510a2d5322fc8b9d7240a129367cd2e5a84b98bbb885062bd7` |

The three supplied manifest/media hashes match. All twelve PNG hashes match their manifest entries; their images were not inspected. The retained capture helper matches `beeb7b59…`. The journal has 408 complete newline-terminated lines, contiguous sequence numbers and nondecreasing host timestamps; all 161 observation objects and the source-hash map exactly match the manifest.

## Measured cadence

Both captures use the same named host, Node/browser versions, seed, 1280×720 viewport, SwiftShader device and dual-recording method. Browser arguments agree except for the temporary profile directory. Separate sessions, different art/camera/pose, unequal observed scene populations and missing synchronized host-contention data prevent causal attribution.

| Measurement | Fresh baseline | Integrated candidate |
| --- | ---: | ---: |
| Distinct observed frames | 165 | 161 |
| Observed elapsed range | 10.341–137.065 s | 12.087–138.833 s |
| Frame counter range | 26–300 | 26–296 |
| Increments / observation span | 274 / 126.724 s | 270 / 126.746 s |
| Actual frame increments per second | 2.16218 | 2.13024 |
| Scene CPU p50 / p95 / p99 / maximum sampled | 2.5 / 7.3 / 26.1 / 39.8 ms | 2.8 / 6.1 / 24.2 / 42.5 ms |
| Draw CPU, same statistics | 1.4 / 4.3 / 7.5 / 15.6 ms | 1.5 / 2.5 / 6.0 / 19.7 ms |

Last published frame-interval p50/p95/p99: first run **450.0/600.1/733.3 ms** baseline versus **466.6/616.7/666.8 ms** candidate; second run **466.7/633.3/716.6 ms** versus **466.6/600.0/666.7 ms**. These summaries refresh every fifteen frames and reset per run; they are not combined whole-capture percentiles. CPU values are observation samples and exclude the post-draw callback work measured separately by the environment profile.

## Camera measurements and remaining limitation

| Diagnostic | Baseline | Candidate |
| --- | ---: | ---: |
| Hero bounds inside screen | 165/165 | 161/161 |
| Guardian bounds samples | 64 | 78 |
| Guardian bounds outside screen | 2 | 0 |
| Structural-sightline blocked | 0/165 | 3/161 |
| Clearance limited | 0/165 | 3/161 |
| Framing limited | Not recorded | 0/161 |

The baseline's two guardian-bound failures occur at frames 142 and 269; the latter extends below the screen. Candidate guardian extremes are left −0.9233, right +0.9399, top +0.5450 and bottom −0.7600 in normalized screen coordinates. Different guardian samples prevent a matched-event visual claim.

The three candidate obstruction flags are the same consecutive sampled frames:

| Frame | Elapsed | Run / tick / cell | Activity |
| --- | ---: | --- | --- |
| 170 | 82.993 s | First run / 70 / 107 | Travel |
| 171 | 83.558 s | First run / 70 / 107 | Travel |
| 172 | 84.061 s | First run / 70 / 107 | Travel |

Both `clearanceLimited` and `explorerStructuralSightlineBlocked` are true there; neighboring sampled frames 169 and 173 are clear. Hero and guardian boxes still fit. This is **not universal unobstructed visibility**, and the sample times do not establish the exact obstruction duration. Bounds/flags cannot approve pixel visibility, legibility, grounding or artistic quality. The new framing flag is absent in the baseline, not implicitly false.

## Resources, episode and errors

| Sampled range | Baseline | Candidate |
| --- | ---: | ---: |
| Draw calls | 45–87 | 46–95 |
| Triangles | 28,232–93,972 | 30,244–109,516 |
| World instances | 259–1,450 | 266–1,594 |
| Renderer geometries / textures | 19–20 / 9 | 18–20 / 9 |
| Active fixtures | 2–6 | 2–6 |
| Pending presentation frames | 0–1 | 0–2 |
| Dropped presentation frames / capacity drops | 0 / 0 | 0 / 0 |

Both retain 16 world geometries, 19 world materials, seven world textures, 27 world pools, and 19 audio buffers / 8,018,884 bytes. Candidate-only fixture counters report 5–13 instance batches and 30–159 fixture instances. These are bounded-run samples, not leak or capacity certification.

Candidate observations cover first-run ticks 6–79, ending with escape/intermission and one observed recovery, then a natural restart into second-run ticks 0–32. The last full observation is frame 296/tick 32. The last screenshot's post-call state reaches frame 304/tick 34; native stop reaches frame 306/tick 36; finalization reaches frame 309/tick 36. These are separate observation boundaries. Baseline last full observation was second-run tick 30.

The candidate records no page/server error, crash, hook error, capture/source-verification error or cleanup error. Its only page event is normal close. Stderr is 5,759 bytes, untruncated, includes four ReadPixels warnings and orderly encoder/browser exits. No audio-glitch count is logged; that is not listening approval. Sampled context-loss flags remain incomplete monitoring.

## Native recorder completion

All 49 blobs and 49 acknowledged disk chunks are retained, untruncated, with contiguous disk sequences. Blob-byte sum, browser written bytes, disk bytes and physical bytes all equal **5,313,934**; all native hashes agree. Stop request has one pending blob/63,939 bytes; drain has two/179,422 bytes; completion has zero pending bytes/blobs and no active write. The last 115,483-byte blob arrives after stop request, is acknowledged as sequence 48, and completion follows the acknowledgement. Stop callback to complete is approximately **1.769 seconds**.

The recorded callback span is 132.1896 seconds; the helper's packet span is 133.245 seconds. Its existing probe reports 283 VP8 and 2,207 Opus packets, warning-free parser completion and no nonmonotonic packets. Those are retained parser results, **not a new independent decode**, and packet clocks are not aligned retrospectively with screenshot or observation times. No historical-crash closure, intended-GPU approval, commercial-quality claim or visual/listening approval follows from this finite successful capture.
