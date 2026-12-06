# Renderer baseline — 6 December 2026

## Finding and scope

**The new unchanged baseline still has a large gap between actual frame intervals and the sampled CPU work timed by the scene.** It produced **274 rendered-frame increments over 126.724 seconds (2.16218 fps)**. Native graphics/capture/scheduling remains the leading profiling target; these fields do not separately time world updates and articulation or identify a crash cause.

This analysis read retained JSON and stderr only. It launched no browser, profiler, or media command and changed no runtime. Full arithmetic and input identities are in `artifacts/maze-adventure/round7-baseline-20261206/analysis.json`.

## Captured identity and comparison boundary

The new manifest was completed at **2026-12-06T04:15:29.613Z**, records clean commit `abc86e780334b6eead9842386f7417a6d9a73ee4`, 165 observations, 12 PNGs, no source changes, and `captureComplete: true`. Its SHA-256 is `12da4a31a3c5037ef5de39627b8ba24361fa7fc46ca91b9cef046a45efcb844e`. The current working runtime is being edited by other builders; it was **not rehashed or relabeled as this baseline**.

Compared with the retained round6 manifest (SHA-256 `7fe346e04bf3031cf0d7c939004abac815c93361194be5f05b3efd796267860d`), **111 of 112 manifested input hashes agree**. Only `adventure-app.js` differs, for the already disclosed caption change. Scene, world, rig, character and capture-helper hashes agree. Both inventories explicitly omit parts of the dependency graph; this comparison is not complete runtime provenance.

Both sessions name Linux/x64, AMD EPYC 9V74, nine CPUs, 10,451,402,752 bytes host memory, Node v24.22.3, HeadlessChrome 140.0.7339.16, ANGLE Vulkan SwiftShader, 1280×720, pixel ratio 1, the same seed and an ordinary Node host. Both enable sound and record separate full-page silent and native canvas/audio streams. The December 4 and December 6 sessions have no comparable host-contention timeline, different observed frame samples and scene populations. **The cadence difference is not a measured source optimization.**

## Actual cadence and sampled CPU timings

| Quantity | Round6 | New round7 baseline |
| --- | ---: | ---: |
| Distinct observed rendered frames | 132 | 165 |
| Observation elapsed range | 12.974–138.358 s | 10.341–137.065 s |
| Rendered frame counter range | 25–245 | 26–300 |
| Frame increments / observation span | 220 / 125.384 s | 274 / 126.724 s |
| Actual frame increments per second | 1.75461 | 2.16218 |
| Scene CPU, p50 / p95 / p99 / maximum sampled | 3.1 / 9.7 / 17.7 / 22.0 ms | 2.5 / 7.3 / 26.1 / 39.8 ms |
| Draw submission, same statistics | 1.7 / 6.3 / 10.6 / 13.2 ms | 1.4 / 4.3 / 7.5 / 15.6 ms |
| Scene CPU minus draw, same statistics | 1.2 / 5.2 / 8.5 / 20.2 ms | 1.1 / 4.5 / 10.5 / 38.1 ms |

Percentiles sort one observation per reported frame and select index `min(n−1,floor(n×p))`. These samples miss other frames, including early startup. The scene CPU timer ends after draw submission, before presentation publication, additional guardian bounds, diagnostics and application HUD/audio. Its sampled maximum is not a whole-run maximum.

Last published frame-interval summaries, **p50 / p95 / p99**:

| Run | Round6 | New baseline |
| --- | --- | --- |
| First run | 566.6 / 783.3 / 983.3 ms; n=165 | 450.0 / 600.1 / 733.3 ms; n=210 |
| Second run | 566.6 / 733.3 / 783.4 ms; n=64 | 466.7 / 633.3 / 716.6 ms; n=79 |

These summaries update every fifteen draws and reset per run; they are not combined capture percentiles. New observations cover first-run ticks 6–79, with actual escape/intermission, then second-run ticks 0–30. One natural restart is observed.

The helper's existing packet summary reports 287 native VP8 packets and a 0.744-second maximum packet gap. This analysis did not reprobe or decode the media, and does not turn packet counts into a new decode result.

## Resource and reliability observations

| Sampled quantity | Round6 range | New range |
| --- | ---: | ---: |
| Draw calls | 46–87 | 45–87 |
| Triangles | 28,232–96,568 | 28,232–93,972 |
| World instances | 259–1,493 | 259–1,450 |
| Known cells | 12–68 | 12–68 |
| Renderer geometries / textures | 19–20 / 9 | 19–20 / 9 |
| World geometries / materials / textures | 16 / 19 / 7 | 16 / 19 / 7 |
| World instance pools | 27 | 27 |
| Active fixtures | 2–6 | 2–6 |
| Pending presentation frames | 0–2 | 0–1 |
| Dropped presentation frames / capacity drops | 0 / 0 | 0 / 0 |

The new audio bank stays at 19 buffers / 8,018,884 bytes; the reported peak voices reaches five against a limit of twelve. Rounded heap-used values remain 29.4 MB, which cannot establish exact heap stability or a leak slope. World rebuild counter rises from 4 to 36, versus 4 to 33 in round6; presentation sampling/disclosure differs.

The new manifest retains no page/server errors, crashes, hook errors, capture errors, source changes or cleanup errors. Stderr is 5,753 bytes, untruncated, includes four ReadPixels stall warnings, and ends with orderly encoder and browser exits. No audio-glitch count is logged in this stderr; that is not listening approval. The sampled `contextLost: false` field remains incomplete context-loss monitoring. **Neither this finite completion nor stable counters close the two historical crashes, establish leak absence, or approve intended-GPU/commercial quality.**

## Bounded upload candidate and next gate

The baseline world allocates 66,104 architecture instance slots. Existing full-capacity dirtying covers 4,230,656 matrix bytes per topology update, up to 5,023,904 with all colors. This is static source arithmetic, not measured GL traffic or a frame-rate gain. The world builder has received this exact-preservation candidate:

- For an empty pool, skip dirtying; do not add a zero-length range or clear an already pending range merely because it is empty.
- For each nonempty pool's matrix and existing color attribute: clear ranges, add `(0, mesh.count × attribute.itemSize)`, then set `needsUpdate`.
- Preserve capacity, instance count/order, every active matrix/color value, materials, visibility, public observation and authority. First creation still uploads full capacity.
- Verify shrink, grow, empty-to-nonempty, multiple updates before a draw, and run reset. A replacement range covers every active value because a rebuild rewrites the complete active prefix.

No extra browser variant is warranted now. Root should coordinate the frozen integrated candidate capture and independent review. If the interval/CPU gap persists, one bounded profile of an exactly frozen runtime should include the entire animation callback, subsystem timings, upload bytes, CDP script/task duration, a 5 ms CPU sample profile, process CPU deltas and host throttling. Preserve the original animation timestamp and important-action draw gate. No material/light simplification is proposed.
