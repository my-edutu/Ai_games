# Inspection method and evidence boundaries

**Locked at: 2026-12-06T08:17:24Z**  
**Reviewer:** `/root/camera_visibility_fresh_critic`  
**Verdict:** [LOCKED_VERDICT.md](sandbox:/workspace/scratch/8fc9c3a71c3f/camera-visibility-fresh-critic/LOCKED_VERDICT.md)

## Independence and allowed material

The authorized packet was `/workspace/scratch/8fc9c3a71c3f/maze-camera-packet-20261206c`. I read only its METHOD.md, FILES.json, CAPTURE_METADATA.json and supplied media, plus my own derivatives. I did not read neighboring source, a private identity mapping, builder reports, other critic reports, or later camera captures. I did not create a browser session, run the game, change source, repair a capture, generate successful replacement footage or delegate this review. B/F identities were unknown at lock. R–V content/branding can be recognized, so this is not strict brand blindness.

Original media stayed read-only. All derived evidence and reports reside in `/workspace/scratch/8fc9c3a71c3f/camera-visibility-fresh-critic`.

The packet describes both chapters as ordinary runs using the same named seed per chapter: `resonance-first-light` and `ballast-first-light`. That provenance is supplied metadata, not something a picture alone can prove. The review judges the actual available output and does not independently certify autonomous intelligence or the capture implementation.

## Integrity and original screenshots

Every one of the 68 media entries in FILES.json matched its supplied byte count and SHA-256. All 55 original PNGs were 1280 × 720 and were visually inspected at original size:

| Original set | Files inspected |
|---|---|
| B resonance | `still-000.png` through `still-007.png` — 8 |
| F resonance | `still-000.png` through `still-013.png` — 14 |
| B ballast | `still-000.png` through `still-004.png` — 5 |
| F ballast | `still-000.png` through `still-027.png` — 28 |

The integrity pass verifies the copied files against the supplied manifest. It does not override B ballast's explicit incomplete/unverified capture status.

The metadata documents were fingerprinted for scope reproducibility:

| Packet document | SHA-256 |
|---|---|
| METHOD.md | `abd1f0dd197ff40f38f1bcf16a6a4e7ae9d1465e4e5d64d6af61e7447fe1beb0` |
| FILES.json | `6e17361df5f55b786c015df86e55a8d11889abb8aaf3985fa3bf17ce7db6f1eb` |
| CAPTURE_METADATA.json | `d548c3312ded5f2b93284ababf38bb86f4519184b153ff50a4d8b43f3b7597a8` |

## Native video inspection

After explicit offline release, I decoded the video stream of each native file into original-size numbered PNGs, preserving source PTS and frame order. I inspected **all 1,242 available native pictures** in chronological sheets, then returned to selected 1280 × 720 frames for the action comparisons and obstruction/contact details. The sheets are coverage indexes; their 256 × 144 thumbnails were not used as sole support for fine contact claims.

| Native file | Decoded video pictures | First–last video PTS | Median adjacent picture gap | Largest gap | Supplied capture status |
|---|---:|---:|---:|---:|---|
| B-resonance-native.webm | 198 | 0.000–106.055 s | 0.501 s | 1.650 s | Verified, complete |
| F-resonance-native.webm | 335 | 0.000–182.134 s | 0.540 s | 0.968 s | Verified, complete |
| B-ballast-native.webm | 73 | 0.111–58.286 s | 0.547 s | 3.333 s | **Unverified, incomplete** |
| F-ballast-native.webm | 636 | 0.000–361.532 s | 0.565 s | 0.981 s | Verified, complete |

The four derivative directories have the corresponding stem names. Each contains `frames.json` with picture index, source PTS, PTS seconds and numbered PNG filename; `decode.log`; the decoded PNGs; and chronological sheets. Every extracted source PTS increases strictly, the PNG counts match the rows and the supplied video packet totals, and no native picture was intentionally selected out. The image2 output stage emitted timestamp warnings for some F PNG writes; those warnings remain in the logs. They were not treated as evidence of game or input-stream failure. Counts and original PTS were checked separately.

B ballast's decoder reported `File ended prematurely`. The supplied metadata additionally records native AV finalization timeout, unavailable browser final byte totals and parser warnings/errors. The exact partial source bytes were retained and decoded only as available; no repair, rewrapping or synthetic continuation was performed.

The table describes recording cadence. It is not a rendering benchmark or a claim about how the game would run on another machine. I did not inspect the source or independently isolate a cause for slow/uneven capture.

## Page video inspection

Native canvas video omits the HTML HUD and begins at a different time from the page recording. I therefore inspected opening page segments for initial approach/read context and the complete time span of the B ballast silent page record for its later visible outcome.

Actual source pictures were selected with a requested minimum 0.48 s interval, plus the last 80 ms of each requested range. Actual timestamps are retained in each directory's `frames.json`; the selected interval is sometimes 0.52 s because the source is on a 25 Hz timestamp grid. This is chronological sampling, not real-time playback and not every page frame.

| Page source | Inspected range, page PTS | Selected pictures | Derivative directory |
|---|---:|---:|---|
| B-ballast-page.webm | 0.000–141.800 s, through the source's final picture | 287 | `B-ballast-page-samples` |
| B-resonance-page.webm | 0.000–19.960 s | 43 | `B-resonance-page-opening` |
| F-resonance-page.webm | 0.000–19.960 s | 43 | `F-resonance-page-opening` |
| F-ballast-page.webm | 0.000–19.960 s | 43 | `F-ballast-page-opening` |

All 416 selected page pictures were inspected in chronological sheets. Original-size follow-up included B ballast's winch study, the reconnection view at 76.200 s and final page picture at 141.800 s; the analogous F winch study at 9.800 s; and the first resonance inscription at page 8.320 s in both versions.

The rest of the three verified page streams was **not** exhaustively inspected. Their complete native video chronologies and all their original saved PNGs were inspected instead. I do not claim to have watched all page files continuously. The B page tail finding is “no later recovery visible in the inspected chronological samples,” not an invented observation of unseen interstitial frames.

## Commercial reference inspection

The actual retained MP4s R–V were decoded at their native 1280 × 720 resolution. Actual source pictures were selected at a requested minimum 0.2 s spacing, plus dense endpoint pictures in the final 80 ms. No interpolated frames, retiming or generated images were used.

| Excerpt | Source duration from probe | Inspected picture PTS span | Selected pictures |
|---|---:|---:|---:|
| R.mp4 | 6.500 s | 0.000–6.466667 s | 32 |
| S.mp4 | 4.400 s | 0.000–4.366667 s | 22 |
| T.mp4 | 2.602603 s | 0.000–2.585919 s | 17 |
| U.mp4 | 2.002002 s | 0.000–1.985319 s | 14 |
| V.mp4 | 11.511500 s | 0.000–11.478133 s | 60 |

All 145 selected pictures were inspected chronologically. Original-size follow-ups were R frame 12; S frames 1 and 20; T frames 4 and 9; U frames 8 and 14; and V frames 18, 25, 43 and 55, using the sampled-frame numbering in `reference-R` through `reference-V`. Their PTS and links are included in the verdict. These are actual excerpt inspections, but not real-time playback. The references support composition, visible concealment and action/consequence staging only.

## Decoder procedure and resource coordination

Only one decoder/encoder process ran at a time. ffmpeg input, filter, complex-filter and output thread limits were set to one; `OMP_NUM_THREADS=1` and `OPENBLAS_NUM_THREADS=1` were set for decoder commands. Native extraction mapped only `0:v:0`, disabled audio output, used `showinfo` to retain PTS, and wrote PNGs with passthrough frame timing. The later page/reference helper also set the output encoder timebase to 1/1000. The commands and selection parameters are retained in derivative `selection.json` files and [extract_remaining.py](sandbox:/workspace/scratch/8fc9c3a71c3f/camera-visibility-fresh-critic/extract_remaining.py).

All ffmpeg/ffprobe work was paused when the parent assigned exclusive native slots to other reviewers/builders. During those pauses I inspected already extracted PNGs and wrote the evidence ledger only. Remaining decoding resumed after explicit release following native closure reported at 08:09:27.535 UTC. No live browser/game or performance profiler was run by this reviewer. Filesystem/Git work elsewhere was not treated as a controlled benchmark environment.

## Matching rules and claim boundaries

1. **Match visible action phase, not timestamp equality.** The clips start at different moments and advance at different captured rates. The first completed single-rail push was compared with B native frame 71 at 51.772 s and F frames 76–77 at 41.989–42.580 s. The original B/F still pair alone was not used to claim identical hand-contact phases.
2. **Keep page, native and screenshot clocks separate.** `captureElapsedSeconds` is not a native PTS, and a screenshot may finish after its requested tick. Original B/F cover stills 004 have different supplied post-capture ticks, 40 and 43. Nominal beat names were not treated as proof of what the pixels depict.
3. **Compare geometry at the same 1280 × 720 size.** Native-to-native and page-to-page pairs were used for camera relationships. Native frames omit the HTML HUD, while page/original PNG evidence includes it. No crops or magnification were used to manufacture a comparative advantage.
4. **Separate unequal later coverage.** F's later ballast obstructions, high doorway view, later runs and setbacks are observations about F's available record. B's missing later actions are unassessed, not assumed defective or successful. Raw issue counts across the unequal lengths were not scored.
5. **Separate pictures, metadata and interpretation.** Pillar/plant occlusion, body/handle alignment, high/low framing, dark pictures, open doors and reconnection wording were visually inspected. Verification status, seed names, requested duration and packet provenance came from supplied metadata. Preferences and readiness decisions are this reviewer's judgments based on those observations.
6. **Withhold untested claims.** No real-time playback or perceptual audio review occurred. Native sources have audio tracks according to probe/metadata, but I did not listen to them or evaluate mix, timing or quality. Page/reference files were video-only in the probe. Natural animation, continuous grip, foot planting, continuous camera interpolation, audio quality, autonomous intelligence, long-term audience retention and commercial acceptance are not established.

## Lock procedure

The two final reports receive the same UTC lock timestamp, then SHA-256 fingerprints are written to `SHA256SUMS.txt`. Their exact hashes are sent to the parent before any identity disclosure. Any later identity-aware interpretation must be a separate addendum; it must not rewrite this masked verdict or method.

The working [OBSERVATION_LEDGER.md](sandbox:/workspace/scratch/8fc9c3a71c3f/camera-visibility-fresh-critic/OBSERVATION_LEDGER.md) preserves notes made during the decoder pause and intentionally records its then-pending page/reference work. It is not the final verdict and is superseded for completed coverage by this method.
