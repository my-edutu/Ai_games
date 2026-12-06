# Software-renderer environment profile — 6 December 2026

## Outcome

**The standard run confirms that the large frame delay is outside the complete game animation callback. No improvement from the alternate browser configuration was demonstrated: full Chromium aborted before creating a page.** The original browser configuration remains the valid configuration for the integrated candidate capture.

The standard run produced **143 frame increments in 60.4026 browser seconds: 2.36745 fps**. The GPU process accumulated **469.85 CPU seconds**, approximately **7.708 cores** over its observation interval. The whole game callback consumed only **0.5677 seconds** in total.

All raw evidence is under `artifacts/maze-adventure/round7-render-environment-profile-20261206/`: `analysis.json`, `context-notes.json`, the diagnostic harness, each run's preflight/result/stderr/journal, baseline frame and process samples, browser metadata and the 5 ms CPU profile. There is no candidate CPU profile because its launch failed.

## Runtime and measurement boundary

A separate detached worktree at `maze-source/.worktrees/maze-profile-baseline` was created from **abc86e780334b6eead9842386f7417a6d9a73ee4**. Its own `npm run build` completed. Its fresh compiled and public/runtime inputs matched **all 112 hashes** in the new round7 baseline capture. Both diagnostic attempts rechecked those inputs afterward and recorded no changes. Installed dependencies were reused through the explicitly recorded symlink. Browser/system binaries are outside that input inventory.

The harness lives outside the runtime. It passes every native RAF timestamp unchanged, calls each original callback once, observes public state only, and injects no game command. It measures the whole callback, wraps successful GL buffer-upload calls for byte counts, samples CDP/process/system counters about every five seconds, and requests a CPU profile at 5,000 microseconds. Arrays, files and teardown are bounded. No `gl.finish`, `readPixels`, screenshot, recording, audio-capture tap, shader/material/light cut or simulation change was added.

Both attempts requested 1280×720, seed `resonance-first-light`, an ordinary Node host and actual sound-button activation. The standard measurement covers rendered-frame boundaries 23→166 and public rendered ticks 4→58. It observes ordinary exploration/interactions and guardians, not a full escape/restart interval. Sound is enabled with a running context at both measurement boundaries.

## Measured timing and native work

| Duration | p50 / p95 / p99 / maximum |
| --- | --- |
| Native RAF interval, 142 intervals | 416.6 / 533.4 / 599.9 / 650.0 ms |
| Whole game callback, all 143 draws | 3.1 / 5.9 / 21.3 / 61.7 ms |
| Existing scene CPU timer | 2.8 / 5.0 / 21.0 / 59.3 ms |
| Draw submission | 1.5 / 2.9 / 4.2 / 17.6 ms |

The wrapper captured all 143 frame increments without dropped metric rows. Its separate collection cost totals 1.3 ms, with a 0.2 ms maximum. That does not quantify every cost of GL wrapping or CPU sampling.

| CDP/process measure | Delta |
| --- | ---: |
| Script duration | 0.593922 s |
| Task duration | 61.023475 s |
| Renderer-process CPU | 5.98 s; approximately 0.098 cores |
| GPU-process CPU | 469.85 s; approximately 7.708 cores |
| Main-thread CPU | 0.990092 s |

Counter requests span **60.953 seconds**; their request/completion envelope permits a counter interval of **60.636–61.353 seconds**. The resulting GPU estimate is approximately **7.658–7.749 cores**. These are different boundaries from the frame window and the **61.185630-second** CPU profile.

The profile contains 11,101 samples. Native `(program)` accounts for **60.579840 sampled elapsed seconds**. Inclusive sampled totals are approximately 0.113 s for rig synchronization, 0.023 s for physical bounds, and 0.009 s for world update/rebuild. The 5 ms sampling makes those short totals coarse; inclusive values overlap. `(program)` is not a named C++ bottleneck and can include waiting/scheduling. Combined with low callback time and high GPU-process CPU, the evidence supports **native software graphics pressure**, without separating fragment shading, vertex work, transfers, compositing or readback costs.

The baseline reports ANGLE/Vulkan SwiftShader, with `gpu_compositing: disabled_software` and `rasterization: disabled_software`. It remains software rendering.

## Upload and resource observations

The wrappers observed **270,546,784 bytes in 1,201 bufferSubData calls**, plus **1,551,680 bytes in seven bufferData calls**. Those counters include character and world work together; they are not a measured world-only cost. The 17 observed world rebuild increments and frequent articulated-buffer uploads explain why the active-prefix candidate is worth evaluating, but this profile establishes no benefit from a change that was not present.

Across the measured draws: 46–87 draw calls, 36,706–92,200 triangles, 386–1,031 world instances, 17–50 known cells, 19–20 geometry resources and nine textures. The presentation queue is 0–1 with zero dropped presentation frames. Audio retains 19 buffers / 8,018,884 bytes. No page/crash, metric, source-change, instrumentation or cleanup error was recorded. Baseline stderr contains four ReadPixels warnings and a normal browser exit; no audio-glitch count is logged. These facts do not establish listening quality, leak absence or endurance.

## Attempted environment candidate

The installed Playwright Chromium bundle declares version **140.0.7339.16**, revision **1187**. The candidate used its full `chrome` executable, the same diagnostic and runtime hashes, and the existing explicit flags:

`--no-sandbox --enable-unsafe-swiftshader --enable-logging=stderr`

It added only the requested:

`--enable-gpu --use-angle=swiftshader`

Both launches retained Playwright defaults except `--mute-audio`; complete standard flags are in browser metadata, and attempted candidate flags are in its preflight and native stderr. No additional sandbox or network override was used.

Full Chromium failed immediately in `chrome/browser/process_singleton_posix.cc:292`: **`socket() failed: Operation not permitted (1)`**, then exited with **SIGABRT**. It never created a page, produced a frame or began profiling. The host was stopped, stderr/result preserved, and no workaround or further configuration was attempted. This launch failure must not be substituted for either earlier in-game renderer crash.

## Isolation limits and disposition

Direct cgroup quota/throttling and CPU-pressure files are unavailable. Raw aggregate `/proc/stat` and load samples are retained; one-minute load rose from 1.01 to 4.21 during this CPU-intensive software run. Root reported a possibly overlapping 1.3-second tool-wall-time actor probe, and possible reference metadata/download activity. Exact overlap is unknown. No concurrent browser or media decoder was authorized. This is not a perfectly isolated host benchmark, and there is no successful paired run from which to infer an environment gain.

The earlier dual-recording capture is a different workload, so its 2.162 fps is not an instrumentation-free control for this 2.367 fps run. Keep the original configuration for the integrated candidate comparison. Preserve scene quality and important action draws. Any future native-path optimization needs a functioning controlled environment and its own evidence. **The browser/profile slot has been released after cleanup; no target-GPU, commercial-quality or historical-crash closure is claimed.**
