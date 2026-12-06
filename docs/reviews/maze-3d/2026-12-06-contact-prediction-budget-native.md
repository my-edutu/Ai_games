# Contact-aware camera: ordinary native capture

**Status:** source and actual ordinary media are frozen; fresh independent image review is required. The earlier rejected `7d72759` source, failed native capture, failure report and masked packet remain separate and unchanged. This handoff does not approve visual or commercial quality.

## Source and capture

The captured source is `98a72e781c2b31b83b028c2b738d198885974654`. Both capture manifests recorded a clean worktree, that exact commit and no changed source files. The three production hashes still match `contact-prediction-budget-source-freeze.json`. Root separately preserved an exact-tree remote source at `cdb7a1f8debbe22072f4aa9cc328c0da0d347f61`, tree `8ee60c27f56801eef537d9d3d2515775573996bb`; the remote receipt is outside this worktree at `/workspace/scratch/8fc9c3a71c3f/camera-r2-remote-source-receipt.json`.

The unchanged ordinary capture helper ran resonance for 105 seconds and then ballast for 90 seconds, using the named first-light seeds, 1280×720, live clocks and the existing sound control. There was no state, route, phase or clock injection. The original canvas/audio recording, silent page recording, PNGs, manifests, browser diagnostics and immutable observation journal are retained in:

- `artifacts/maze-adventure/visibility-r2-resonance-20261206`
- `artifacts/maze-adventure/visibility-r2-ballast-20261206`

| Capture | Native packet duration | Native SHA-256 | Completion |
|---|---:|---|---|
| Resonance | 107.538 s | `dacb9a1c24058fc2b16df724f366ce8e7154464bd51c6eb3d87bfde994a40e96` | Finalized; native verified; capture complete |
| Ballast | 92.557 s | `7bc8317a8633bdd5286825a46564398626c1d2ffedef3e6dc08e97fa45c48b96` | Finalized; native verified; capture complete |

Both helpers exited zero with no capture, page or cleanup errors. Both owned host ports returned connection-refused after exit. Four ReadPixels warnings per run are retained. The native verification establishes expected codec/packet presence, clean parser completion and completed recorder finalization; it does not prove a full decode, perceptual synchronization, smooth animation or image quality.

The resonance observation history covers one escape and part of a restarted run. Ballast is a partial run: its append-only observations cover ticks 10–65 and do not record an escape. The original comparison runs are longer, with packet durations of 182.835 seconds for resonance and 362.398 seconds for ballast; their later unmatched outcomes cannot be credited to or counted against this shorter checkpoint. Root's independent observation-clock analysis measured approximately 1.92837 rendered-frame increments per second for resonance and 1.81186 for ballast. These sparse host observations do not establish natural movement or explain the cause of the low cadence.

The allocated game capture window was sequential, with the controlled journal session closed and other media decoders paused. The controller also reported an earlier blank journal R1 browser setup whose cleanup was still unverified. That environmental limitation is retained: these runs do not establish strictly isolated host performance, and no specific visual or timing defect is attributed to the unresolved setup.

## What the ordinary observations establish

The failed tick-39 approach and completion are present in the new ballast history. The previously observed 392/394-candidate search and roughly 2.6–2.8-second render CPU did not recur in the new sampled observations. These are observed run facts, not a controlled timing ratio between the two recordings.

| Ballast relationship | Observation sequence / frame | Candidates / prediction checks | Current / anticipated rays | Observed render CPU | Pitch | Recorded occlusion groups |
|---|---|---:|---:|---:|---:|---|
| Tick 39, actual phase 0 approach | 114 / 93 | 112 / 3 | 877 / 156 | 135.6 ms | .665 | `[0,0,0,8]` |
| Tick 39, actual completion | 123 / 103 | 1 / 1 | 63 / 0 | 6.1 ms | .611 | `[0,0,0,0]` |
| Tick 40, next push phase 0 | 125 / 104 | 22 / 5 | 319 / 273 | 88.2 ms | .46 | `[0,0,0,0]` |
| Tick 40, actual completion | 145 / 114 | 1 / 1 | 63 / 0 | 5.9 ms | .46 | `[0,0,0,0]` |

All eleven sampled tick-40 push observations, from phase 0 through actual completion, have zero recorded groups and pitch .46. Their maximum search count is 22. The pre-contact approach retains a nonzero future-route residual rather than concealing it or exhausting another full high-angle solve.

The earlier focused reconstruction selected 14 current candidates for its phase-0 geometry. The new ordinary phase-0 observation selected 112. Both results are preserved. The fixture uses recorded physical relationships but does not reproduce every unobserved animation pose and camera-memory state of the native history; its query count must not be substituted for the native count.

Across the sampled ordinary observations:

| Measure | Resonance | Ballast |
|---|---:|---:|
| Observation records / distinct observed drawn frames | 142 / 142 | 123 / 123 |
| Maximum observed current search candidates | 117 | 112 |
| Maximum observed prediction checks | 32 | 32 |
| Maximum observed render CPU | 232.5 ms | 316.2 ms |
| Maximum observed pitch | .84 | .665 |
| Recorded body-crop observations | 0 | 0 |
| Current-cue obstruction observations | 0 | 0 |
| Future-cue obstruction observations | 2 | 3 |

These are sparse observation records. They do not measure every draw or establish fluid movement. Earlier R9 reviews demonstrated that zero diagnostic flags can miss real image obstruction; the new zeros remain subordinate to independent inspection of actual media.

## Residual flags retained

The elapsed values below are capture observation clocks, not asserted native packet timestamps. No residual was removed from the record or the media packet.

| Chapter | Sequence / frame | Capture elapsed | Tick / phase | Groups | Candidates / prediction checks |
|---|---|---:|---|---|---:|
| Resonance | 48 / 49 | 26.119 s | 20 / travel | `[0,0,0,5]` | 32 / 32 |
| Resonance | 94 / 83 | 44.233 s | 35 / travel | `[0,0,0,4]` | 56 / 32 |
| Ballast | 114 / 93 | 48.899 s | 39 / 0 | `[0,0,0,8]` | 112 / 3 |
| Ballast | 207 / 145 | 77.942 s | 49 / 0 | `[0,0,0,1]` | 75 / 32 |
| Ballast | 211 / 147 | 79.517 s | 49 / .287 | `[0,0,0,3]` | 68 / 32 |

The last row used 2,124 current rays and 3,960 anticipated rays, with 316.2 ms observed render CPU. The bounded search still has material cost when a future shot is unavailable; completion of the recordings does not make that cost disappear.

## Camera-motion tradeoff for integration and review

Distance memory now receives the requested `minDistance` before fitting all physical subjects. Previously it received the already-fitted `wanted.distance`. This makes the selected shot valid at the distance it will actually draw and allows the scene to reuse a checked shot instead of launching a second exhaustive search.

The tradeoff is that extra pullback required by a temporary physical-subject fit no longer becomes the historical distance-memory target. When that fit contracts, the extra distance can withdraw with less historical smoothing. Eye and target easing remain, but a blocked eased eye can use the already-checked selected shot. This can affect perceived scale stability and transition naturalness. The packet includes the full approaches and scene transitions for independent review; the software image cadence cannot by itself settle that motion question.

## Fresh packet and evidence

The new public version-masked packet is `/workspace/scratch/8fc9c3a71c3f/maze-camera-packet-20261206d`. It compares this source with original R9, independently of the rejected intermediate packet. It contains all four original native runs, all four original silent page recordings, all 54 original PNGs, and the same five commercial R–V excerpts: **67 original media files**, byte-copied and hash-verified. Neutral metadata and method make 69 hashed payload entries. The private version key remains outside the critic folder at `/workspace/scratch/8fc9c3a71c3f/maze-camera-packet-20261206d-private.json`.

The packet preserves different recording lengths and screenshot schedules, asynchronous PNG timing, native/page clock differences, sparse cadence, capture warnings and the environment limitation. Its method requires comparison of matching visible actions and complete shared coverage; it makes no source, test or builder-verdict disclosure. `FILES.json` SHA-256 is `0a995b046494238ef8658c7ad3ce61f83fccb7f48538539ed8161c0ebf636eb3`.

The complete machine-readable handoff is `evidence/maze-3d/captures/contact-prediction-budget-native.json`, including source/media/journal hashes, all residual rows, and every sampled tick-39/tick-40 relationship. The focused suite remains 38/38 green, with its original red and green logs preserved. No additional synthetic sweep or optional test was run during native review. Packet preparation used byte copies and JSON/text work only; both native sessions and their probe work were closed before releasing the slot.

Root independently rehashed original source inputs and analyzed every append-only observation. Its separate analysis is retained at `/workspace/scratch/8fc9c3a71c3f/visibility-r2-resonance-20261206-root-measurements.json` and `/workspace/scratch/8fc9c3a71c3f/visibility-r2-ballast-20261206-root-measurements.json`, produced by `/workspace/scratch/8fc9c3a71c3f/analyze-camera-r2-captures.py`. Those measurements corroborate the counts and residuals; they are separate from the pending independent image verdict.
