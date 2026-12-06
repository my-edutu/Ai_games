# Independent inspection method

## Allowed inputs and isolation

I began only after the root agent explicitly released the offline review window. The only existing game-material files read were the neutral `README.md`, `samples.json`, six PNGs and six WebM files inside:

`/workspace/scratch/8fc9c3a71c3f/maze-source/.worktrees/maze-surface-art/artifacts/maze-adventure/surface-art-comparison-20261206/critic-packet`

The only commercial input files read were the explicitly allowed `R.mp4`, `S.mp4`, `T.mp4`, `U.mp4` and `V.mp4` inside:

`/workspace/scratch/8fc9c3a71c3f/maze-version-packet-20261206b`

No neighboring K/M files, source code, source assets, version mapping, provenance, previous verdicts or builder reports were inspected. No browser was initialized. No live capture, build, test, profile or source modification was performed. No subagent was used. Variant K was inspected before M in each pair; commercial identities were recognizable, so only the source-version identity was masked.

## Visual inspection

1. All six original PNGs were displayed individually at their original 1280 × 720 pixel dimensions, without crop, scale, annotation or image alteration.
2. SHA-256 values for all six PNGs and six WebM files were independently recomputed and matched against neutral `samples.json`.
3. `ffprobe` recorded every native video frame's best-effort timestamp and dimensions. `ffmpeg` decoded each game excerpt sequentially with one video decoder/encoder thread and one filter thread; output used passthrough frame cadence (`-vsync 0`) and did not crop, scale, interpolate or resample frames. PNG color conversion is inherent in decoding the video to viewable RGB images.
4. **All 111 native game frames** were displayed and inspected in chronological order within each clip, as complete 1280 × 720 images. Counts: landing K 17, landing M 16; archive K 16, archive M 16; ballast K 24, ballast M 22. Output counts were checked against `ffprobe`; there were no extraction omissions. Every viewed frame is identified in `frame-manifest.json`.
5. The input clips contain duplicate PTS entries in landing M and archive M. FFmpeg emitted non-monotonic timestamp warnings when writing those sequential PNGs. All corresponding native images were retained in decode order. I did not repair timestamps, assign invented motion or claim continuous playback.
6. The five commercial excerpts were decoded sequentially with the same one-thread approach. Six original native frames per excerpt were selected at approximately equal positions across its duration and displayed chronologically, all at 1280 × 720. This is **30 sampled reference frames**, not inspection of every commercial video frame. Exact native indices, timestamps and source SHA-256 values are recorded in `reference-frame-manifest.json`. One T image omitted by a tool-output limit was immediately viewed separately.
7. The main comparison used original PNGs for fine surface detail, chronological game frames for gross attachment and light continuity, and commercial sampled frames for corresponding material/grounding/hierarchy components. No contact sheet or magnified crop substituted for native full frames.

## Temporal and other limits

The game excerpts contain only 16–24 video frames each over approximately 9–13 seconds. Most intervals are 0.5 or 0.57 seconds, with gaps and duplicate timestamps. I did not play the videos at wall-clock speed, listen to their audio, measure GPU performance/memory, or operate the game. Fine texture swimming and continuous animation/sound quality cannot be certified from this method. Reference frame rates differ and reference scenes/cameras are not matched to the maze.

The packet's claims about unaltered original PNGs, copied audio and lossless video re-encoding are disclosed by its README. I verified the supplied packet hashes, dimensions and timestamps, not private upstream provenance.

## Lock

`LOCKED_VERDICT.md` and this method were written before any source-version disclosure. Their SHA-256 values, together with those of the timestamp manifests, are recorded in `SHA256SUMS`. The lock records will not be rewritten after disclosure; any subsequent comment must be a separately identified addendum.
