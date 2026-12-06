# Round 9 world composition candidate — handoff

Date: 2026-12-06. Status: **implemented and checked; pending ordinary rendered capture and fresh independent criticism.** No commercial-quality approval is claimed.

World source SHA-256:

```text
9eb531fef81e777e391705c0580a48166eda6cb2b75bc904958c1d9a9c91e460
```

## Basis and composition change

The builder read the [Round 8 world rejection](2026-12-06-round8-world-independent.md) and [acting review](2026-12-06-round8-acting-independent.md), and inspected the actual retained Round 8 side-by-side/poster plus ballast `frame-002-explore.png` and `frame-004-push.png`. The dominant failures were the explicit hollow hiding cylinders, broad equal rooms with repeated glazing, an unestablished waterfront, and a small arrival mat/canopy.

This candidate changes the large arrangement and silhouettes:

- **Cover:** eight offset, overlapping rooted fans replace the equal-radius screens. Different crowns, small irregular soil patches, broken stone retaining corners and low broad leaves form a drainage bed. The two front stands sit farther from Pip and are lower; the rear remains tall. The centre and crown are physically open. Hard corners stay out of legal walking lanes; foliage retains the actual occupant-driven bend and its fixed roots.
- **Rooms:** installed service bays replace the former small landmark decorations. The pump hall has high air receivers and a continuous header; the archive has tall rolled-survey cabinets and an overhead storage frame; the filter house has troughs, rooted racks and a high water header; the loading hall has masonry shoulders and closed overhead hoist machinery. Room wall heights now differ substantially. Ballast and conservatory glazing no longer repeats across every bay. All new static room pieces use existing shared pools.
- **Destination:** the exit is a cutaway harbour watch-room with masonry sides, a bench, survey table, real sea-window opening, substantial entry frame and retained storm shutters. It fits inside the single disclosed exit cell. The ordinary hall facade at that cell becomes a real low quay boundary. No new floor, onward walk or lift journey is invented. Arrival still requires the public escape result, the completed displayed approach, actual Pip centre and a non-moving actor.
- **Waterfront:** broad service quays, tide-washed fenders, a supported storage tank feeding an aqueduct, a closed pump house with a pitched roof, a loading derrick and lower breakwaters replace the four outline banks and unrelated palace-like skyline. This scenery depends only on full grid dimensions and sits outside the entire playable grid; water and foundations stay below walking grade.

These are proposed visual improvements. Only the next actual rendered review can establish whether their composition is successful.

## Preserved contracts and additive camera interface

All dial, inscription, bridge, ballast timing, moving grips, wheel support, stale-sighting and pressure-settlement contracts remain. No authority, character, camera, audio, host or configuration implementation was edited by this builder.

| API | Meaning |
|---|---|
| `cameraWallHits(eye, subjects)` | Disclosed wall keys whose original actual opaque triangles intersect the requested body rays above the retained sill. Works while those facades are cut. |
| `setCameraCutaways(keys)` | Hides only recorded tall facade/attached-installation instances, restoring their exact original matrices when released. Retains real low wall pieces, doors, bridge, cover, refuge and active mechanisms. |
| `viewBlocked(eye, subject, {cutawayKeys})` | Optional dry-run cut selection. Default continues to use the actual current selection. Wall clearance now checks actual individual pieces rather than the old oversized proxy. |
| `bridgeObject()` | Currently visible actual bridge root, or `null`. |
| `ballastMovingObject()` | Current staged trolley root when rendered, or `null`; does not refresh its sight timestamp. |

The camera builder owns shot selection and hysteresis. Run reset clears cuts; disclosure rebuild reapplies only valid keys. Refuge walls, furniture and frame are registered as individual actual solids, preserving the open entry/window/roof rather than enclosing the entire room in a collision box.

## Concrete red outcomes and fixes

The following are retained output excerpts from intermediate, uncommitted states; those red states were not separate source freezes.

1. New composition tests started **1 passed / 5 failed**: equal-radius cover, missing room installations, no partial-room installation, the canopy-sized endpoint and absent cutaway API. The dimension-only scenery boundary already passed.
2. A combined run produced **56 passed / 3 failed**. Two historical tests required the old uncut `.94` / `1.13` rad overhead views; their actual-triangle, obstruction, shared-sill, open-threshold and immutable-snapshot checks now exercise approved facade cuts at normal pitch. The third failure exposed a real leaf gap:

   ```text
   heading 1.5707963267948966; threat 0,3.2; investigate; t 0
   pupil 1: -0.4710322536202116,1.1459019275847215,1.670474974207377
   target: 0.23134572869482545,1.0777411906901353,0.39922732977674463
   ```

   Widening the one front fan from scale `1.00` to `1.18` closed that actual gap. No actor, pupil, helmet or ray endpoint was moved.
3. A retained camera test then reported a ground sample blocked although its actual triangle `hits` were empty:

   ```text
   pitch 1.24
   eye -3.1654215390828817,19.825980729016077,7.878748382093102
   unresolved sample -9.808168024454227,0.18600000000000003,3.3194406697688192
   hits []
   ```

   The old wall box extended beyond actual masonry. Wall records now retain individual real lower pieces and test actual facade geometry. The original camera test passes without changing its endpoints or limits.

## Final verification

**70 tests passed / 0 failed.** The combined run includes the six new composition checks, retained Round 7/8 world tests, actual actor contact/acting, ballast world/character tests, motion, browser-module parsing, camera and camera-composition regressions. Full output: `artifacts/maze-adventure/round9-world-final-tests.txt`.

The retained **6,912** actual Thornback pupil rays pass. An additional **10,368** rays cover four Pip headings and full concealed gaze/peek cycles. Sampled connected pupil heights span **1.106–1.534 m**; the extra poses reach a helmet target of **1.582 m**. Both actual eyes and the helmet share a clear spectator view at **0.642 rad**, below the tightened normal-camera ceiling of **0.68 rad**. Occupant bending, fixed roots, disclosure continuity and restoration also pass.

The shared exact-scene geometry exercise ran once against the world SHA above, using real Three/rig/world geometry with a **no-draw renderer**:

| Public run | Synthetic draws | Framing failures | Current/support occlusion frames | Anticipated-route occlusion frames | Maximum sampled pitch |
|---|---:|---:|---:|---:|---:|
| Resonance | 756 | 0 | 0 | 0 | .540 |
| Ballast | 333 | 0 | 0 | 0 | .504 |

Record: `artifacts/maze-adventure/round9-world-camera-geometry.json`. Its source inventory matches the frozen world hash. It proves neither native performance nor visual quality. The widest shot remains **Star Archive travel, public tick 31, distance 25.040 m**; ballast peaks at **tick 21, 16.213 m**. The archive beat must be inspected in the next ordinary recording.

## Resource and history boundaries

- No new point lights, textures or materials. `architecturalSurface` is byte-for-byte unchanged from `ae58949`, SHA-256 `36cdc094a89f21b2216f72afe499d72088208d9a439ec029680afa157abe9ff9`.
- Static room dressing reuses existing pools. One eight-triangle pitched-roof geometry and one bounded six-slot scenery pool are added. The expanded refuge adds three static batches, all owned by its existing disposal lifecycle. No per-plank or per-stone mesh expansion was introduced.
- Shelter geometry replaces 336 with 320 triangles per stand. Soil uses the existing bedrock pool, whose fixed capacity grows from seven to ten slots per maximum public cell. Existing active-prefix upload and reset tests pass.
- The historical resonance fingerprint remains a named `ROUND8_RESONANCE_BASELINE` in the ballast test: `d2b88cceb5f49e6846aa994b7bec0e494294c4d6dcae855f98eb8272ba4f7557`. This authorized revision deliberately changes both chapters' architecture. Exact same-run optional-ballast activation/reset restoration is still asserted.
- No browser, native recording, performance run or rendered self-approval was performed by this builder. Prior Round 7/8 footage and rejection records remain intact.

Owned commit scope: `adventure-world.js`; the new composition test; focused updates to the Round 7/8 world tests, the final world-sightline case in `maze-adventure-motion.test.cjs`, the named historical fingerprint in `maze-ballast-world.test.cjs`; and this handoff.
