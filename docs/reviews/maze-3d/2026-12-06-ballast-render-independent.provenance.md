# Post-lock provenance addendum

This addendum was prepared after the coordinator disclosed identities. It does not revise the independent visual judgment. `LOCKED_VERDICT.md` remains byte-for-byte unchanged with SHA256:

`632a9fcd9a95ed8e42c6a54be893ee4d19a0299e93b84ca72b3ef837322fe0c1`

## Verified identities

All **nine packet media files** match their mapped original source files in both SHA256 and byte size. The packet hashes also match the private mapping. The complete paths, sizes, and hashes are recorded in `PROVENANCE_ADDENDUM.json`.

| Mask | Disclosed identity | Capture manifest source commit | Git commit tree verified |
|---|---|---|---|
| A | New opt-in ballast ordinary run | `ae58949c549d497ecc7bd3a0d7692e2f20517bc7` | `499eb7d65aaef1f16a7f31775311c31c579eb3a6` |
| B | Prior Round 8 resonance ordinary run | `72dffc1db0250eb58a975075b7a67c78e9640734` | `81e8764ccd13d4ef4768e7b532d1b04ee71243d3` |
| C/D | Little Nightmares II forest / piano concealment excerpts | Reference media mapping | Exact media bytes verified |
| E/F | Luigi interaction / corridor excerpts | Reference media mapping | Exact media bytes verified |
| G | Portal 2 mechanism excerpt | Reference media mapping | Exact media bytes verified |

The preserved `capture-source.cjs` in each A/B artifact directory matches its capture-manifest SHA256 **and** the capture-script bytes at the manifest's declared Git commit. Each manifest's retained-native-file hash and size agree with the independently hashed native recording.

## Collector metadata and caveats

The manifests report A as `ballast` / `ballast-first-light`, 360 requested seconds, 1280×720, with `workingTreeClean: true`. B is reported as `adventure` / `resonance-first-light`, 140 requested seconds, 1280×720, with **`workingTreeClean: false`**. Both report no changed source files during capture and no source-verification errors. These are collector metadata, not facts established by the visual review. The dirty B worktree means this addendum does not claim that the entire B run was a pristine checkout of its source commit.

Both collectors describe ordinary live-server capture, a native sound-button click, post-master audio fan-out, silent page video, and separate native canvas audio/video, with no action or clock changes. I verified the saved collector script's identity; I did not perform a new full behavioral audit of those capture assertions. The inventories explicitly state that browser binaries/system libraries and some dependency bytes are excluded and that the inventory is not a complete dependency graph.

Byte identity proves that the inspected packet is the mapped media. It does not prove animation naturalness, native performance, sound quality or synchronization, long-run intelligence, or commercial quality. No new decoding, browser use, listening, game edits, or broad testing occurred during this provenance check. The causes of B's dark frames remain unknown.

The locked preference therefore remains: **A narrowly for visible physical puzzle work; B stronger in its hide/search vignette; neither passes the commercial-quality standard.**

## Timestamp handoff for camera and acting work

All times below refer to the original **native** recordings, not the page videos. These are observations already in the locked judgment, not a new review.

| Work area | Exact window | Existing observed issue or useful comparison |
|---|---|---|
| Ballast camera obstruction | A **00:38.479–00:41.110** | Gantry beams obscure the working body/contact region. Original-resolution 00:41.110 sample is retained. |
| Cart acting/contact inspection | A **00:47.951–00:54.904** | Visible working pose and cart displacement are a strength. Continuous grip, foot planting, and weight remain unverified; do not describe those as already passed. |
| Guardian acting during work | A **02:52.219–03:02.699** | Close guardian proximity undercommunicates danger in the sampled poses. |
| Clearer evasion intention | A **04:40.914–04:47.805** | Movement away from the approaching guardian and around the apparatus is easier to read. |
| Mechanism consequence framing | A **01:41.787–01:52.673** | Cart destination and subsequent exit are visible; the station-to-gate connection needs a stronger shot. |
| Comparable shelter camera | A **01:57.854–02:01.158**; B **01:20.077–01:24.357** | Both change viewing axis toward elevated, distant arrival compositions. |
| Search/cover acting reference | B **00:32.096–00:55.855** | Readable concealment, guardian search, and eventual departure; tension remains distant. |
| Unresolved dark-frame evidence | B **01:07.693**, **01:08.335**; scene visible **01:08.840** | Actual dark supplied frames; do not attribute a cause from this review. |

All actual decoded samples and timestamp indexes remain under `samples/` beside this addendum.
