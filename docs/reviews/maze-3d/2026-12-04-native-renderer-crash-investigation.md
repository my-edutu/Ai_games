# Native renderer crash investigation — 4 December 2026

## Decision

The two earlier page crashes remain unresolved reliability failures. A new sound-enabled, unrecorded run with matching measured game bytes completed two genuine escapes and two natural restarts in **191.882 seconds** without crashing. No production resource fix was made. This is a bounded non-reproduction; it does not establish long-run, streaming, intended-GPU, or commercial readiness.

Current evidence does **not** support calling either earlier failure an application memory leak or an out-of-memory kill. Recording is not required for the failure: the original unrecorded run also crashed. The successful repetition also means a crash is not an inevitable consequence of the first restart on these runtime bytes. Its native termination mechanism remains unknown because the failure runs did not retain Chromium stderr or `Target.targetCrashed` status/errorCode.

The extra diagnostics can affect scheduling, and shared system load was not controlled. A successful repetition therefore does not establish an environmental cause either.

## Evidence retained

| Run | Scope | Observed outcome |
| --- | --- | --- |
| `artifacts/maze-adventure/round-5-integrated` | Ordinary host, actual sound enabled, Playwright full-page recording and native canvas/audio recording | `page.evaluate: Target crashed` after first escape/restart, around 110 seconds; native recording not finalized. |
| `artifacts/maze-adventure/restart-without-video` | Ordinary host and actual sound enabled; no recording or capture tap | Page crash at 163.846 seconds; result closed at 164.139 seconds. 67 observations, one restart. Last observation was second-run tick 49. |
| `artifacts/maze-adventure/restart-crash-metrics-default` | Matching measured game bytes and ordinary host, actual sound enabled; no recording or capture tap; enhanced native/process/environment diagnostics | 59 observations; two real escapes and two restarts into a third run. Completed at 191.882 seconds, browser exit 0, no page errors, no page crashes, no source changes. |

The new run used `tests/tooling/maze-browser-crash-metrics.cjs`. Its original runner, source snapshot, source hashes, observations, result, browser preflight, and native stderr are retained in its artifact directory. A compact machine-readable report is retained at `evidence/maze-3d/captures/restart-crash-metrics-default-summary.json`.

The new runner freezes committed public/host files from `d9ca2f687addd391b20dccd5b13fdcba44ebbb49`, copies and hashes the actual existing generated `dist` build, and shares the installed dependency directory without copying it. All 71 overlapping game/presentation/host manifest entries match the earlier unrecorded failure; only three progress-page entries differ. The earlier manifest omitted shared `dist/packages` files, `maze-flagship-chapter.cjs`, fonts, and Three.js dependency files, so exact identity of the complete loaded runtime across runs is not established. The differing progress-page files were archived from the commit instead of taking ongoing journal edits. No claim is made that the commit hash alone proves the provenance of the generated build; the byte hashes identify it. All frozen hashes remained unchanged through completion.

## Runtime and launch conditions

The measured browser was Playwright 1.55's bundled **HeadlessChrome/140.0.7339.16 headless_shell**, with a 1280 × 720 viewport. The retained command line includes Playwright's default **`--disable-dev-shm-usage`**, plus `--no-sandbox` and `--enable-unsafe-swiftshader`. The new run additionally enabled native stderr logging. It did not change the shared-memory mode, disable sound, reduce the viewport, alter the authority, or simulate a restart.

The reported device was ANGLE / Vulkan SwiftShader, with no hardware GPU compositing, video encoding, or decoding. The intended external GPU machine remains offline and was not tested. This environment cannot establish the desired playback cadence or intended-hardware reliability.

Chromium's own source documents that `--disable-dev-shm-usage` uses a temporary directory for anonymous shared-memory files. This justified measuring `/tmp` independently of the workspace and `/dev/shm`; it does not establish that temporary space caused either earlier failure. Primary reference: [Chromium base switch definition](https://chromium.googlesource.com/chromium/src/+/db0f82a721e924a12fa1e601cf064e79b533c7ec/base/base_switches.cc).

## Resource observations

The original unrecorded failure already showed stable resource counts: 19–20 renderer geometries, nine textures, 19 audio buffers totaling 8,018,884 bytes, and at most five active audio voices out of a limit of 12. Renderer RSS peaked at 223,472 KiB and GPU-process RSS at 193,840 KiB. `performance.memory` reported exactly the same rounded 33.1 MB throughout; it was too coarse to use as proof of heap stability.

The new diagnostic obtains precise heap and DOM counters over CDP, owned Chromium process statistics through `SystemInfo.getProcessInfo` and `/proc`, and independent filesystem/memory availability every second.

| Counter in successful repetition | First sample | Maximum sampled value | Last sample |
| --- | ---: | ---: | ---: |
| Renderer RSS, KiB | 203,616 | 223,236 | 220,556 |
| GPU-process RSS, KiB | 179,044 | 194,060 | 192,576 |
| Exact JS heap used, bytes | 7,793,452 | 11,870,064 | 8,947,868 |
| Backing storage, bytes | 20,396,346 | 30,066,896 | 23,741,786 |
| Documents | 1 | 1 | 1 |
| DOM nodes | 247 | 1,682 | 563 |
| JS event listeners | 49 | 93 | 58 |

These sampled RSS maxima are not whole-run peak resident memory: retained `/proc` high-water marks reached 228,512 KiB for the renderer and 204,908 KiB for the GPU process. Observation times span 10.494–189.421 seconds; the 191.882-second result includes setup and cleanup. The temporary heap, backing-storage, node, and listener increases were followed by natural reductions; no forced garbage collection was used. Geometry and texture counts stayed at 19–20 and nine. Renderer thread count never exceeded 21, renderer file descriptors never exceeded 39, GPU threads stayed at 19, and GPU file descriptors stayed at 30. These observations do not show monotonic application resource growth over the measured interval. They do not prove the absence of a slower leak or a lower external memory limit.

The minimum measured available memory was 1,481,020 KiB. Minimum available space was 429,182,976 bytes in `/tmp`, 5,166,014,464 bytes in `/dev/shm`, and 89,907,200 bytes on the shared workspace volume. The workspace's low free space remains a material condition for subsequent captures. No filesystem exhaustion was observed in this successful run, and the earlier failures did not retain this timeline. Kernel kill/OOM records and usable cgroup memory-event data were unavailable, so an external memory kill cannot be excluded from those failures.

Native stderr recorded **at least 100 `SyncReader::Read` audio underruns**, after which Chromium suppressed further messages. These are evidence of audio cadence limits under the measured environment/load. They are **not** a listening judgment about the composition, mix, or production audio quality, and they do not establish the crash cause. Four startup WebGL ReadPixels stall warnings also appeared. No native fatal message or crash event occurred in this repetition.

## Source review

Read-only review of the frozen runtime found these existing controls:

- `adventure-world.js` allocates fixed instance pools, enforces public-cell and fixture limits, and disposes fixture-owned instance buffers on a run reset. Its shared geometry, texture, and material sets have explicit disposal.
- `adventure-scene.js` bounds the presentation queue at 16 items. On a run reset it disposes old guardian models and clears their map. Dormant guardian rigs remain a bounded per-run set.
- `adventure-rig.js` owns one dynamic batched geometry per articulated model and disposes it before calling the original model disposer. `characters.js` releases material/geometry ownership and decrements shared-primitive references.
- `adventure-audio.js` creates its sample bank once per audio context, bounds voice and remembered-event counts, detaches finished voices, and clears per-run scheduling and event state on reset.

This inspection and the measured counts do not justify an additional application resource patch. A speculative patch would make the next failure harder to attribute without demonstrating that it repairs a cause.

## Diagnostic change and remaining verification

The new diagnostic adds unique evidence directories, a frozen source snapshot, retained native Chromium stderr capped at 4 MiB, browser version/command-line/GPU metadata, browser-level `Target.targetCrashed` status/errorCode capture, page/Inspector crash events, exact heap and DOM counters, and process/filesystem/system-memory timelines. It allows 1.2 seconds after a failure for the browser-level termination report before ordinary cleanup. The prior diagnostic and its evidence were left intact.

Syntax checking passed, and the native run verified source freezing, normal cleanup, stderr collection, all resource samplers, and two real restart observations. **Crash-event delivery itself was not exercised**, because this repetition did not crash; the Target payload fields were checked against the installed Playwright CDP protocol definitions. This limitation must travel with the evidence.

The next already-required native AV capture should retain the browser crash-status and bounded-stderr hooks before it runs. If it fails, its native termination report can direct the next controlled investigation. A GPU reset, SIGBUS/shared-memory failure, renderer assertion, or external kill requires different follow-up; none is selected in advance. No further browser was launched for this investigation after the successful repetition, and no production gameplay/rendering/audio source was changed.
