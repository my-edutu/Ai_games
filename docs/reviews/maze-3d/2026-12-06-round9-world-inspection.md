# Inspection method

Completed and locked at 2026-12-06T07:10:07+00:00 before requesting identity.

## Inputs and exclusions

Read only the packet's `METHOD.md`, `FILES.json`, and its 13 media files. Verified all 13 file SHA-256 values against the supplied integrity list. Did not read game source, private mapping, builder reports, other critics, or chronology. Did not open a browser, run the game, build it, or run game tests.

## Chronological coverage before narrow comparison

Used sequential FFmpeg/FFprobe operations with decoder and filter thread counts set to one. Examined full-length chronological contact sheets before original-resolution stills or dense detail windows. These sheets represent the entire recorded arcs but are not uninterrupted motion playback.

| Stream | First–last decoded PTS (s) | Chronological sample images |
|---|---:|---:|
| K resonance native | 0–182.134 | 44 |
| M resonance native | 0–140.539 | 34 |
| K ballast native | 0–361.532 | 86 |
| M ballast native | 0–361.819 | 86 |
| K resonance page | 0–202.800 | 27 |
| M resonance page | 0–157.560 | 21 |
| K ballast page | 0–385.640 | 50 |
| M ballast page | 0–384.800 | 50 |

Native whole-arc selection used the first available actual frame at least four seconds after the previous selected frame, plus the final frame. Page selection used eight-second spacing plus the final frame. R–V were inspected from first to last at approximately half-second spacing, plus final frames: 14, 10, 7, 5 and 24 images respectively. No interpolated frames were generated.

## Dense chronological windows

All actual native frames within these windows were extracted with passthrough timing and visually inspected in timestamped chronological sheets:

| Clip | Action | Requested native interval (s) | Actual frames inspected |
|---|---|---:|---:|
| K resonance | archive entry, clue, concealment/search | 22–54 | 55 |
| M resonance | archive entry, clue, concealment/search | 22–54 | 71 |
| K resonance | arrival/safety | 79–91 | 26 |
| M resonance | arrival/safety | 79–91 | 35 |
| K ballast | pushing | 37–57 | 35 |
| M ballast | pushing | 37–57 | 36 |
| K ballast | final load and route | 103–117 | 25 |
| M ballast | final load and route | 106–120 | 30 |
| K ballast | confrontation/setback | 292–304 | 22 |
| M ballast | confrontation/setback | 294–306 | 24 |

Total: 359 dense-window frames. Matching was by visible action and room, not by assuming equal timestamps. Resonance's different recording lengths were not treated as different completion performance.

## Original-resolution inspection

Viewed 27 extracted PNGs at their original 1280×720 resolution without enhancement or cropping:

- K/M resonance native: image numbers 0007, 0010, 0016, 0018 and 0021 in each respective `frames/…` directory.
- K/M ballast native: image numbers 0002, 0006, 0027, 0034 and 0071 in each directory.
- K resonance page 0014; M resonance page 0013.
- R 0008; S 0004; T 0003; U 0003; V 0021.

`inspection-index.json`, each frame directory's `index.json`, `dense-index.json`, and the dense directories' indexes preserve filenames, exact PTS and source frame indices. The generated contact sheets are inspection aids. Native decoded PNGs are actual frames, not redraws.

## Limits

No audio was listened to and no real-time player was used. Sparse native cadence prevents claims about perceptual smoothness, continuous contact or motion quality from these inspections. Container frame rates and page duplicates were not treated as native animation cadence. The commercial references are recognizable brands, short different scenes, and have different camera/lighting/cadence conditions. Their whole-game breadth, intelligence and sustained interest cannot be inferred from this packet.

The locked verdict is a subjective environmental-art judgment grounded in the inspected views. No identity request was made before writing and hashing it.
