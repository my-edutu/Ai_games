# Inspection method — locked with verdict

## Scope and independence

Packet: `/workspace/scratch/8fc9c3a71c3f/maze-version-packet-20261206b`.
Only `METHOD.md`, `FILES.json`, the 13 named media originals and this critic's own derived samples/metadata were read. All 13 originals matched their manifest byte counts and SHA-256 values. No source identity was requested before locking. No app source, builder report, sibling judgment or private mapping was inspected. No subagent, build, test or source edit was used.

K/M were treated as opaque versions. Their corresponding actions, not equal wall-clock offsets, were compared. Page footage supplied context and explicit HUD claims; native footage supplied the world-only images. The native and page origins differ. The longer resonance run was not rewarded for having more recorded episodes. R–V were treated as short commercial component references with recognizable branding and unmatched scenes/cadences.

## Actual image inspection

1. Probed streams and video-frame PTS with FFprobe using one decoder thread. Metadata is in `media_metadata.json` and `sample_manifest.json`.
2. Inspected chronological coverage of **all 13 videos**, from first to last sampled image: game samples approximately every six seconds plus the final frame, references approximately every half-second plus the final frame. This produced **427 samples across 24 overview sheets**. The first white page/preload images were retained rather than hidden.
3. Inspected **every decoded native frame** in the following selected windows, yielding **507 frames across 27 dense sheets**: K/M resonance 22–55 and 59–90 seconds; K/M ballast 34–58 and 100–127 seconds; K ballast 291–307; M ballast 326–343. Exact timestamps and frame filenames are saved in each `dense_exact/*/times.json`; `dense_manifest.json` lists the windows. These cover clue reading, search/concealment, wheel work, bridge opening/crossing, load movement/settling, arrival and late setback interruptions.
4. Inspected **32 selected original-resolution 1280×720 PNG frames** separately, including corresponding clues, concealment, cart contact, wheel operation, bridge state, setback proximity and arrival; six of those frames were from R–V. `FULL_RES_INSPECTED.json` records the exact files. Negative small-detail claims were checked against full-resolution examples rather than based solely on thumbnails.
5. FFmpeg decoding and PNG encoding used one thread; filter threads were one. Dense extraction used passthrough timestamps and a 1/1000 encoder time base. No interpolation, motion smoothing, retiming, image enhancement or source-media edit was applied. One initial dense extraction attempt failed its output-frame-count check and was not used; all reviewed dense evidence is under `dense_exact`.

Overview sheets are reduced images for sequence inspection. They do not establish continuous motion. PNGs retain the original decoded dimensions; they cannot recover detail missing from a recording. Exact native counts/PTS:

| Native file | Decoded frames | First–last PTS (s) | Median adjacent PTS gap (s) |
|---|---:|---:|---:|
| K resonance | 335 | 0.000–182.134 | 0.540 |
| K ballast | 636 | 0.000–361.532 | 0.565 |
| M resonance | 315 | 0.000–140.539 | 0.441 |
| M ballast | 667 | 0.000–361.819 | 0.530 |

Those are properties of these recordings, not an independent live-game performance benchmark. The page streams' nominal 25 fps does not establish new game poses at 25 fps.

## Native playback attempt and limitation

The root allocated an exclusive playback slot. A temporary Python file server served only the existing packet at local port 8779. The supported cloud-browser API selected Chrome and attempted to open `K-resonance-native.webm`; navigation returned `ERR_CONNECTION_REFUSED`. Attempting to bind the resulting failed tab was denied by browser URL/authority policy. The attempt stopped immediately without an alternate browser surface, bypass or workaround. **No recorded footage played, no native real-time playback observation was made, and no audio was heard.**

The browser activity was explicitly completed. The temporary unmarked error tab was left for automatic cleanup because policy prevented rebinding; its cloud-process lifetime was not independently inspected. No local browser process was launched. The only owned local server was stopped, returned exit code 130, and a socket check verified port 8779 closed. The playback slot was explicitly released. All decoding sessions had exited before locking; no further heavy processing was performed after the root announced the next capture window.

## Judgment limits

The verdict supports sampled composition, visible pose/occlusion, sequence order, readable object changes and subjective shot preference. It does not approve camera smoothness, motion naturalness, continuous hand/foot contact, sound, native real-time watchability, long-term interest or comparative AI intelligence. Dark images are recorded as interruptions; their cause is not inferred from appearance alone. A HUD recovery label is distinguished from a visible bodily performance.

## Lock

The verdict and this method were finalized before identity disclosure, written once, hashed, and changed to read-only mode. Later source-identity information must be recorded separately and cannot modify the locked verdict.
