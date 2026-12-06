# Commercial reference recovery — 6 December 2026

## Purpose and evidence boundary

Recover official commercial motion for the round-7 AI Maze Escape review after the earlier raw reference files expired. This work changes no game source and makes no approval, commercial-parity, or preference claim. The primary complete-experience benchmark remains Little Nightmares II. The supporting references retain their narrower roles: INSIDE for pursuit and camera, Luigi’s Mansion 3 for acting, Portal 2 for mechanical causality, and The Witness for architecture.

Acquisition and diagnostic files are under `/workspace/scratch/8fc9c3a71c3f/reference-round7-20261206/`. The public Steam API snapshots, original HLS playlists, per-fragment URLs and SHA-256 hashes are retained there. Source video and audio were fetched without authentication, cookies, DRM handling, or an access-control workaround. The HLS acquisition script explicitly stops if an encryption-key marker appears.

Downloads were allowed during the graphics profile/capture window; decoding and remuxing were held until the root agent explicitly reported its integrated ordinary capture closed. Subsequent FFmpeg work used one decoder/filter/encoder thread per command. This report concerns source composition and visible action in decoded chronological frames. It does **not** claim native-rate audiovisual playback, listening, measured commercial-game hardware performance, or knowledge of the player’s inputs.

## Restored sources

The recovered LN2 source is **a different trailer** from the expired 78.5-second source. Its identity must not be merged with the old `e025666d...` hash.

| Source | Restored file | Measured format | Identity and permitted inference |
|---|---|---|---|
| [Little Nightmares II official Steam page](https://store.steampowered.com/app/860510/Little_Nightmares_II/) | `ln2-gamescom-official.mp4` | 107.072 s; 1920 × 1080; 30 fps; H.264/AAC | Steam movie ID **256817831**, `Little-Nightmares-II_GamescomTrailer_PC_Unrated_EN`. Promotional montage containing several short in-engine action passages. It does not establish a long uninterrupted playthrough. |
| [Nintendo’s Luigi’s Mansion 3 DLC page](https://play.nintendo.com/media/videos/luigis-mansion-3-multiplayer-pack-dlc-part-1/) | `luigi-dlc-official.mp4` | 72.981 s; 1920 × 1080; 59.94 fps; H.264/AAC | Official ScareScraper/ScreamPark DLC montage with actual gameplay and marketing overlays. Its bytes exactly match the earlier manifest. Main-campaign pacing remains outside this source. |
| [Valve’s Portal 2 official Steam page](https://store.steampowered.com/app/620/Portal_2/) | `portal2-beams/portal2-beams-video-fragmented.mp4` | 113.714 s; 940 × 528; 29.97 fps; H.264 video only | Steam movie ID **5789**, `Portal 2 E3 Demo (Thermal Discouragement Beams)`. A prerelease mechanism demonstration containing substantial continuous-looking first-person puzzle action, plus introductory/closing material. The complete video track was restored. The incomplete audio download was stopped and marked unusable. |

The complete restored LN2 remux is 79,182,925 bytes, SHA-256 `371d2e4d4369692bee382ac15ff4aafb0f1544cd4af0bc9fb8c224466ddee611`. The video-only concatenation of the original HLS initialization/media fragments is 76,498,780 bytes, SHA-256 `c82501c08edfb7cdb985f9f1f57180520ee8bce8ac52c12340d776834c05748a`; the corresponding audio is 2,633,754 bytes, SHA-256 `cea31eca66ae65a3f5f8e5bca377868b4f875eb9ab6bf9ce96378e422859d133`. Remuxing copied the encoded streams without retiming or re-encoding.

LN2 master playlist:

`https://video.akamai.steamstatic.com/store_trailers/860510/339803/f290b764e5091804a7ac219055af9a92ba0540ab/1750590410/hls_264_master.m3u8?t=1610537173`

The restored Nintendo file is 364,709,661 bytes, SHA-256 `a93afaa6e4aa669e44662f4f1fe37a577c24e74359fc0b11bd2fe25f781ad223`. Exact public media URL:

`https://res.cloudinary.com/ncom/video/upload/Play%20Nintendo/Luigis%20Mansion%203/Video/Switch_LM3_DLCPack1Trailer_NOA-H264.mp4`

The complete Portal 2 video track is 34,508,690 bytes, SHA-256 `9981fb0da2726067a0eecd90871204517d35e1e705ba1f25a9648f0c05cc449d`. Its initialization and media fragments are concatenated verbatim, and its encoded timestamps begin at zero. Exact master playlist:

`https://video.akamai.steamstatic.com/store_trailers/620/3748/2ff801b8dba88c611c053aea3576ffc70700da96/1750108721/hls_264_master.m3u8?t=1682715637`

## Directly inspected passages

The following intervals were selected after observing decoded chronological frames from the recovered files. “No edit observed” describes this inspection, not an assertion that the publisher made an unedited source recording.

| Passage | Proposed comparison use | Observation and qualification |
|---|---|---|
| LN2 **9.0–15.5 s** | Character settling, rising, departure; spatial hierarchy | Mono remains a distinct silhouette against a brighter ground patch. Crouched/settled, rising, upright, and rightward-moving poses are visibly different. The held wide composition supplies foreground ground, repeated deep tree layers, and an open direction of travel. This is an in-engine action passage; direct player control is not established by the trailer. |
| LN2 **47.8–52.2 s** | Hiding and threat orientation | Mono crosses toward the right foreground and becomes occluded by substantial floor-standing cover. The Teacher’s head and upper body turn while the cover continues to occupy the same intelligible physical space. The visible result supports study of concealment staging; the trailer alone cannot prove the detection rule or the safe duration. |
| Luigi **15.6–18.2 s** | Multi-phase interaction acting | Vacuum interaction, player/ghost displacement, a strong contact flash, and the aftermath are distinct visible phases. The flash briefly obscures much of the center, so this is also a reminder to judge readability through the entire action rather than choosing a single attractive frame. It is DLC action, not evidence of continuous campaign puzzle play. |
| Luigi **19.0–21.0 s** | Turn intention and an architectural junction | The carried light changes its aim as Luigi turns from the lateral corridor into the deeper passage. The walls, columns, floor, and opening retain enough depth to make the change of route legible. This is a short clean passage within a montage. |
| Portal 2 **75.0–86.5 s** | Mechanism cause, changed route, and use of that route | The held redirecting cube moves out of the laser and darkens, then returns to the beam and lights. The redirected path reaches the wall apparatus; its dotted indicator changes, physical platforms rise into a staircase, and the player climbs the new route. Source, redirector, receiver, status feedback, moving structure, and traversal all remain in one connected room. This is the strongest recovered continuous mechanism example. Its prerelease age and low source resolution preclude using it to claim final-release rendering parity. |

The broader LN2 8–18 s diagnostic grid includes the studio card before the forest and a hard change of location around 16 s. The broader 47–53 s grid includes a preceding hospital shot and the next doorway shot. Those edits are excluded from the proposed excerpts. A 31–35 s grid was also inspected: the seesaw shot cuts to the leaf-covered forest around 33.2 s, so that broader interval is unsuitable as a continuous mechanism comparison.

Diagnostic files:

- `ln2-gamescom-overview-3s.jpg`: source-timestamped overview used to locate scenes.
- `ln2-forest-8-18-grid.jpg`: 2 samples/s, source time labels; includes adjacent edit boundaries.
- `ln2-classroom-47-53-grid.jpg`: 3 samples/s, source time labels; includes adjacent edit boundaries.
- `ln2-seesaw-31-35-grid.jpg`: 5 samples/s, source time labels; explicitly rejected as one continuous comparison interval.
- `luigi-acting-15p6-18p2-grid.jpg`: 5 samples/s diagnostic grid.
- `luigi-turn-19-21-grid.jpg`: 6 samples/s diagnostic grid.
- `portal2-beams-62-80-grid.jpg`: approximately 1 sample/s, showing portal placement and beam rerouting before the final cube interaction.
- `portal2-beams-76-94-grid.jpg`: approximately 1 sample/s, showing cube state change, the receiver/indicator, physical stair deployment, and ascent; later frames provide context after the selected interval.

The source-timestamped LN2 grids use native-frame selection. The Luigi grids use FFmpeg’s sampling filter; their sample positions are quantized by that filter. They are diagnostic contact sheets, not retimed gameplay videos.

## Review excerpts and transforms

The `excerpts/` directory contains:

- `ln2-forest-rise-and-run-9-15p5.mp4`
- `ln2-hide-piano-47p8-52p2.mp4`
- `luigi-vacuum-action-15p6-18p2.mp4`
- `luigi-corridor-turn-19-21.mp4`
- `portal2-beam-to-stairs-75-86p5.mp4`

Every clip is 1280 × 720, encoded H.264 at CRF 18. Scaling uses Lanczos. Audio is omitted for a visual-only comparison. No temporal interpolation, speed change, labels, crop, camera edit, or composited material is added. Source frame timing is retained; requested boundaries are quantized by source frame timestamps. Exact source offsets, durations, probe results, sizes, and clip SHA-256 hashes are in `excerpts/manifest.json`.

The Portal excerpt is specifically **upscaled from 940 × 528 and padded** to fit 1280 × 720; no additional source detail is implied. It measures 11.511500 s at 30000/1001 fps. Its SHA-256 is `ce505527e05b93a060731bb6e08a2ffd4db5b186ab8d35b46cf9a21f269e2957`.

Use the complete restored source when context matters. A short excerpt isolates a visual question; it cannot establish the experience of the whole game. Keep the full commercial media and derived clips out of the game’s asset bundle. Copyright remains with the respective rightsholders; public promotional availability does not establish an asset-reuse or redistribution licence.

## Unrestored or metadata-only sources

The [Playdead press page](https://playdead.com/press/) still lists the forest and shockwave B-roll. A direct GET of the historical forest MP4 returned **HTTP 403** before any media was recovered. The current published link matches the historical URL. The direct press-page GET also returned 403; no credential, alternate-host, header-spoofing, or access workaround was attempted. This round therefore has no freshly restored continuous forest/shockwave B-roll. The earlier frame study remains historical evidence, not a new observation of recovered originals.

The previously failed [15-minute LN2 video](https://www.youtube.com/watch?v=XuQaxZUghD4) was not requested again. Two independently identified official pages yielded public page metadata:

| Official video | Public metadata recovered | Actual motion status |
|---|---|---|
| [Little Nightmares II — The School Gameplay](https://www.youtube.com/watch?v=UNFr79cNPDM) | BANDAI NAMCO Europe; 607 s; `playabilityStatus: OK` | No direct media URLs were exposed in the returned adaptive-format metadata. No original video downloaded or observed. |
| [LITTLE NIGHTMARES II — Gameplay Part 1](https://www.youtube.com/watch?v=9W7KjZgIzjI) | Bandai Namco Entertainment America; 177 s; `playabilityStatus: OK` | Same limitation. No original video downloaded or observed. |

The saved pages expose a server ABR URL, but this work did not improvise another client or token method to obtain a different response. Metadata, titles, thumbnails, and a playable-page status are not substitutes for observing the underlying motion. The complete audit status is in `recovery-status.json`.

Official Steam API metadata was also recovered for INSIDE and The Witness. Once the LN2, Luigi, and Portal excerpts were available, the root agent requested a finite handoff and no additional downloads. Those two Steam video jobs were therefore not started. This round makes **no fresh motion observation** of INSIDE or The Witness; their detailed 4 December study remains historical. No media process remains running after the handoff.

## Rules for the fresh comparison

1. Keep commercial identity and source type explicit. A recognizable named game cannot be called strictly blinded. Anonymous labels may conceal the two AI Maze Escape build versions, but they do not blind an informed reviewer to LN2 or Luigi.
2. Match the question before matching the duration. The LN2 classroom passage is useful for visible concealment and threat orientation, not a fair endurance test against a long autonomous route. The forest passage is useful for posture and composition, not proof of responsive player controls.
3. Separate continuity, frame delivery, acting, camera, spatial causality, and environment construction. Native encoded source FPS is not evidence of hardware performance, and sampled stills cannot certify native-rate smoothness or audio quality.
4. Preserve phase context. Judge preparation, action, contact/state change, and recovery together. Do not choose only the most favorable frame from either build.
5. Do not promote these excerpts into a complete-experience victory. Uninterrupted LN2 playthrough study and newly restored continuous INSIDE pursuit/hazard study remain gaps. Portal’s complete mechanism passage fills a specific causal-reference need, not those other gaps. This bundle supplies attributable motion and scoped observations for review, not a passed commercial benchmark.
