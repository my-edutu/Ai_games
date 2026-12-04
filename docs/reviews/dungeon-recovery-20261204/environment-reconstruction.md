# Dungeon environment reconstruction — 4 December 2026

Status: **REVISED AFTER INDEPENDENT REJECTION; ARTISTIC ACCEPTANCE OPEN.** The first implementation below was rejected in `DUNGEON_ENVIRONMENT_CRITIC_20261204.md`. Its implementation record is preserved for comparison. The current candidate, sourced-material integration, new geometry, and current measurements are recorded in **Revision 2** below. Neither section is an independent approval, a claim of commercial parity, or target-hardware certification.

## First implementation record — superseded by Revision 2

## Owned files and interface

- `public/ai-dungeon/adventure-world.js`
- `tests/foundation/dungeon-adventure-world.test.cjs`
- This report.

The module imports only `/dungeon/vendor/three.module.js`. It exports:

```js
createAdventureWorld(state, { software = false } = {})
// => { group, palette, update, dispose, metrics, practicals }

planAdventureArchitecture(state)
adventureSegmentIntersectsBox(cameraPosition, subjectPosition, blockerBox)
```

`group` uses the same world coordinates as the adventure cast: `worldX = unit.x - 9`, `worldZ = unit.z - 9`, with the floor at zero. The paving surface is 0.012 m below contact height to avoid ground-cue depth conflict. Its bounds are -9.5 through +9.5 m. Each actual blocked cell retains stone at its position; no legal passage is closed by large decorative geometry. Decorative fragments at passage margins are 0.025–0.095 m high.

`update(state, timeInSeconds, camera, subjects)` takes the real camera and at most 24 already converted world-space subjects. It does not rebuild geometry. When run or floor changes, it sets `metrics.needsRebuild` and returns, so the integrator can dispose and create once. No authoritative state, gameplay RNG, collision, AI, event, rule, light, camera, or actor animation is owned here.

`palette` contains fog, ambient, key, and key intensity. `practicals` contains up to eight world-space positions with color, intensity, distance, and spatial sector. The integrator owns the practical light count. The environment creates **zero point lights**.

## Construction and art direction

The implementation follows the project's game creative direction, game feel/VFX, procedural generation, and performance optimization skills. The reference review included the actual previous application screenshot, the supplied Diablo IV six-second contact sheet, and the supplied official Diablo IV and Path of Exile 2 screenshot sheets. These sources informed material hierarchy and the use of substantial architectural bays; no reference pixels, geometry, or audio are included as assets.

The architecture uses continuous joined top surfaces and wall faces, continuous string courses, octagonal profiled supports, segmented arch stones, dark recesses, shallow funerary tablets, and bounded rubble. Isolated interior wall cells are lower broken masses; longer connected walls and the boundary remain tall. A broad ground bed and distant north/west ruined walls continue beyond the map, without a decorative game-board plinth. Their shapes and surface maps are entirely original procedural geometry.

The six map textures are generated from deterministic cosmetic inputs at construction: albedo, normal, and roughness for the entire floor; and albedo, normal, and roughness for masonry. Their rhythms differ from the movement grid. Mineral mottling, irregular course widths, worn cracks, local dampness, wall contact darkening, and a worn circular inlay around the authoritative exit are represented without emissions. Cosmetic hashing is isolated from all authoritative random streams.

| Floor identity | Surface treatment | Architecture and dressing |
| --- | --- | --- |
| Drowned Reliquary | Cool mineral stone, water-darkened patches, salt-toned relief | Rounded crypt recesses, sealed funerary slabs, small candles |
| Cathedral of Embers | Warm grey ash, soot, worn masonry | Pointed lancets, charred shutters, torn memorial cloth, candle groups |
| Obsidian Archive | Dark slate, restrained veins, lower roughness, rotated paving courses | Flattened vault profiles, sealed ledger shelves, bronze bands |
| Hollow Court | Muted green-grey stone, damp open joints | Broken arches and bounded roots wrapped around blocked masonry |

This is a constructed material and architectural vocabulary, not a claim that the final scene has met the supplied commercial reference.

## Foreground clearance

Camera clearance uses camera-to-subject segment/AABB tests against real masonry cells. Each subject is tested at foot, body, and supplied height. Only spatial groups containing an actual intersection are recessed. There are 49 fixed groups with a maximum 3 m by 3 m footprint. A shared vertex attribute and uniform array recesses their high geometry to approximately 0.34–0.38 m while a low physical stone mass remains underneath. It does not hide all walls based on a compass direction.

Occlusion targets refresh at most about 18 times per second. Recession is fast and restoration slower to reduce chatter. All normals, material maps, geometry, resource collections, sample objects, and arrays are allocated at creation. The update loop changes bounded scalar data and practical ember intensity only. Mesh casts are disabled; meshes receive the integrator's shadows. This keeps world shadow work out of the draw budget.

Known limitation: a 3 m spatial group can include adjacent masonry that is not itself blocking the subject. The group remains a bounded local cutaway rather than exact fragment silhouette clipping. The independent reviewer should judge restoration, continuity, and subject clearance in moving integrated footage.

## Measured evidence

### Focused checks

Command: `node --test tests/foundation/dungeon-adventure-world.test.cjs`.

The suite checks deterministic planning and exact wall/world positions over 24 authoritative seeds; real segment intersections; local camera cutaway and restoration; all four identities; immutable snapshot consumption; constant allocated geometry/material/texture counts through updates; explicit rebuild signalling; and idempotent disposal.

### Resource measurements

These construction measurements used the real `endless-adventure-season-one` starting map, with each theme explicitly substituted for a resource fixture. Theme substitution here is a test fixture, not autonomous floor-progression footage. Counts include all meshes in the environment group.

| Theme | Main-pass draws | Triangles | Textures | Full-quality texture allocation including mipmaps | Construction time in cloud Node |
| --- | ---: | ---: | ---: | ---: | ---: |
| Drowned Reliquary | 11 | 15,738 | 6 | 20 MiB | 661 ms |
| Cathedral of Embers | 11 | 15,840 | 6 | 20 MiB | 478 ms |
| Obsidian Archive | 11 | 20,382 | 6 | 20 MiB | 663 ms |
| Hollow Court | 11 | 18,588 | 6 | 20 MiB | 634 ms |

The software tier uses 512 px floor maps and 256 px wall maps for 5 MiB including mipmaps; the full tier uses 1024/512 px. Both use the same topology, architectural counts, and clearance logic. There are 12 bounded materials, including one unused material on some themes, all disposed. Caps are 35 environment draws, 70,000 triangles, 24 MiB maps, ten niches, eight practical positions, and zero owned point lights.

A real standalone Chromium/SwiftShader render compiled the cutaway materials without shader or application errors. Its world had 11 draws and its three clearly identified capsule scale probes added three draws; those probes are not final cast evidence. The browser emitted its standard software-WebGL fallback deprecation warning. No M1 performance conclusion follows from this capture.

### Integrated observation and open defects

The builder inspected the parent's actual integrated capture at `/workspace/scratch/6b17edb570ac/adventure-first/screen-015.png` after integration. The parent observed 66 total scene draws on the first integrated frame, including cast and effects; the environment remains 11 of those draws.

The integrated scene is still a sparse orthogonal masonry maze. The floor reads predominantly grey despite material variation. Environmental history is concentrated in small wall recesses and is weak in the combat room. Upper wall masses remain too regular. The scene has not reached Diablo IV's spatial composition, authored surface richness, or focal environmental history. These are visible defects, not accepted tradeoffs.

The next artistic iteration should be driven by the independent critic's actual temporal footage review. Its highest-value environmental checks are a substantial room-specific focal composition, broken architectural silhouette, convincing accumulated age, stronger large-scale material variation, and retained combat visibility. It should not be satisfied by adding unrelated glowing props or treating the draw-call result as artistic evidence.

## Lifecycle and rollback

`dispose()` releases every geometry, material, and texture once and clears the group's children. There are no event listeners, timers, network calls, external assets, asynchronous jobs, or retained authoritative snapshots. The legacy renderer is not imported. Rollback is the integrator selecting its preserved legacy presentation path; this module has no authority migration and no saved-state schema changes. No commit, push, merge, deployment, or artistic self-approval was performed by the environment builder.

## Revision 2 — response to the independent environment rejection

### Disposition and scope

The builder read the independent critique in full and inspected its chronological A/B opening sheets. The critique rejected the commercial bar because the first candidate exposed a tiled board with repeated extrusions, weak material history, inadequate structural purpose, insufficient lighting hierarchy, and no persuasive boss-room composition. The revision changes the architectural interpretation of the actual blocked topology, rather than relying on a camera crop to conceal it.

Owned files remain the same three files listed above. **There is no additional JavaScript module or new route to serve.** The integrator supplied and owns the six JPEG source files and their manifest under `public/ai-dungeon/materials/`. No source binaries, app code, routes, authority, camera, cast, or gameplay effects were edited by this builder.

The original return contract is preserved, with an additional optional `ready` promise for material-source completion. The application can render the deterministic fallback immediately. It does not have to await the images to continue the game.

### Structural changes

The planner now groups interior blocked cells into architectural families. Short straight groups support sealed tombs with pitched lids. Isolated cells support broken column remains or hooded stone guardians. Larger connected groups remain wall fragments, with a shared fractured height field, damaged tops, fallen fragments, and attached sloping supports. The geometry preserves the blocked footprints and does not put tall decorative geometry over legal cell centres.

For the `gauntlet-corpus-v1-0` initial map, the plan contains nine tomb groups, four broken piers, two guardian statues, and three wall-remnant groups. The stage reserves a tall reliquary at world `(1, 1.5)` on a genuine two-cell stone group behind the boss approach. It contains an elevated guardian, an old metal seal, a substantial arch, and an offset wall lantern. A worn, flush ceremonial inlay and a darker paving field identify the real exit courtyard. These decorations do not own danger or attack effects.

The southeast enclosure is a collapsed parapet with broken masonry, while the northwest retains the taller nave. Paving continues beyond the blocked rim into neighboring crypt space. Supported exterior arcades replace the previous disconnected large background boxes. Fallen outer stone stays beyond the playable footprint. All authoritative blocked cells retain low stone; no collision or route was changed.

The four identities still share an original ruined kingdom vocabulary, with rounded funerary recesses, pointed charred cathedral forms, vault shelving and bronze, and broken arches entwined by roots. The independent critic must judge whether this distinction is sufficient in actual progression footage. The builder does not assert that the new objects or altered silhouette meet the commercial reference.

### Sourced materials and water history

The integrator supplied six verified 1024 × 1024 CC0 JPEG maps, with hashes, source URLs, authors, and license provenance in `public/ai-dungeon/materials/manifest.json`:

- [Stone Floor](https://polyhaven.com/a/stone_floor), Dimitrios Savva: diffuse, OpenGL normal, and roughness.
- [Stone Block Wall](https://polyhaven.com/a/stone_block_wall), Amal Kumar: diffuse, OpenGL normal, and roughness.
- License reference: [Poly Haven license](https://polyhaven.com/license).

These are material sources, not pixels from the Diablo IV or Path of Exile 2 comparison. The runtime loads them from `/dungeon/materials/` and bakes bounded floor and wall atlases. Location-specific discoloration and roughness establish a damp region near the reliquary and a darker ceremonial court. The crypt's vertical materials have a consistent old flood line, darker lower stone, and discontinuous mineral deposits. A restrained shallow water surface supports that material history. Original grain maps finish the sculpture separately from masonry blocks.

The raw-data texture compositor reverses the source OpenGL normal's tangent-Y component when canvas row order becomes increasing raw-data V, so the reflected image and its relief remain consistent. A final channel-orientation correction followed the last builder recording; the integrator's fresh stable capture must use the current source.

### Loading, cancellation, and cleanup

Six decoded source-image promises are cached for the browser session. Subsequent floors reuse those images and create only their own bounded atlas maps. A twelve-second source deadline settles unsuccessful loads. A failed source set leaves the original deterministic maps active and records the failure; it does not silently label the material ready. The finite cache also retains failures for that session, avoiding repeated failed downloads on every floor.

`metrics.materialSources` exposes `status`, `total`, `loaded`, `failed`, `requests`, `cacheHits`, and bounded failure messages. `metrics.textureReplacements` reports whether the source maps were actually applied. A disposed world cancels its consumer before releasing resources, so a later image result cannot allocate or apply new maps to it. The shared image download may finish for another live world. Generated fallback maps are disposed after a successful replacement. A world owns nine active map textures at either stage: six surface maps and three small sculpture maps.

This supersedes the first implementation's statement that there are no asynchronous jobs or source-image requests. The update loop still allocates no textures or geometry. The application owns all point lights, camera behavior, and simulation timing.

### Shadow truth

Every raised cutaway mesh has custom depth and distance materials using the **same vertex deformation and the same shared uniform array** as its color material. Hardware directional shadows therefore follow the recessed geometry. World shadow casting is disabled in the software tier. Lamps and thin deposits do not add world shadow submissions. The production application does not enable practical point-light shadows, but their distance-material path was compiled and rendered in a separate technical probe.

### Current focused verification

Command: `node --test tests/foundation/dungeon-adventure-world.test.cjs`.

**Seven tests pass.** Coverage now includes:

- Exact world coordinates, unchanged wall count, and deterministic planning across 24 authoritative seeds.
- Actual blocking versus nonblocking camera segments, localized recession, and restoration.
- Four identities, resource budgets, immutable snapshots, rebuild signalling, and idempotent disposal.
- One source request per image across consumers, cancellation before resolution, later cache reuse, and explicit fallback after a failed source.
- Shared deformation code and uniform values for color, directional-depth, and point-distance materials.
- Vertical ray checks at every actual walkable centre in three real maps, covering raised geometry from 0.15 m through 2.75 m above the floor.

### Current resource measurements

These counts use the actual `gauntlet-corpus-v1-0` starting map and explicitly substitute the four themes as a resource fixture. That substitution is not autonomous progression evidence. Construction times are cloud Node observations, not browser or M1 latency measurements.

| Theme fixture | Main draws | Directional shadow draws, hardware path | Triangles | Full-quality map allocation with mipmaps | Cloud Node construction |
| --- | ---: | ---: | ---: | ---: | ---: |
| Drowned Reliquary | 15 | 5 | 20,751 | 20.25 MiB | 613 ms |
| Cathedral of Embers | 13 | 6 | 20,505 | 20.25 MiB | 699 ms |
| Obsidian Archive | 13 | 6 | 24,442 | 20.25 MiB | 971 ms |
| Hollow Court | 14 | 6 | 22,495 | 20.25 MiB | 764 ms |

There are 18 bounded materials, including the depth and distance materials, nine textures, at most six niches and six practical positions, and zero owned lights. The software tier uses 5.25 MiB of active map textures including mipmaps. The shared six-image decoded source cache is a separate bounded CPU allocation of approximately 24 MiB at 1024 × 1024 RGBA; it is not included in the GPU map figure. Transient composition memory and whole-application heap are not certified by these counts.

### Actual rendering and evidence limits

1. **Source/shadow technical probe:** `/workspace/scratch/6b17edb570ac/environment-shadow-source-probe.png`. Chromium/SwiftShader rendered the full-quality source maps with both a directional shadow and a deliberately enabled point shadow. There were no page or shader errors and WebGL returned error code zero. The discarded pre-load world's texture replacement count remained zero, while the live world's six sources became ready from the shared cache. The 50 draw submissions in this probe include six point-shadow cube faces; this is deliberately different from the production light configuration. It is an environment-only shader/resource probe, not autonomous gameplay or commercial comparison evidence.

2. **First revision builder gameplay:** `/workspace/scratch/6b17edb570ac/adventure-environment-v2-builder/`. The live server recording reached floor two, with six ready sources, zero failed sources, zero page/network errors, and floor-two `requests: 0`, `cacheHits: 6`. Its receipt records changes to `authored/revenant.glb` and `authored/vanguard.glb` during capture. Its rendered issues prompted a less uniform water response, a lantern offset, and more damaged wall silhouettes.

3. **Later builder gameplay:** `/workspace/scratch/6b17edb570ac/adventure-environment-v3-builder/`. Requested duration was 24 seconds; actual recorded capture elapsed time was 33,690 ms. Its actual first and final stills show the Drowned Reliquary and Cathedral of Embers respectively. The final world reported six ready source images with no new requests and six cache hits. There were zero page errors and zero network failures. Its receipt flags `games/ai-dungeon/src/index.ts` and `dist/games/ai-dungeon/src/index.js` changing during capture. No environment source changed during that capture. It remains builder inspection and is not a stable final comparison candidate.

The later recording's software-render frame-delivery median was 416.7 ms; its p95 was 2,550 ms. This poor cloud delivery cannot validate smooth motion, cutaway timing, or the user's M1 hardware. No target-hardware claim is made.

The current candidate requires a fresh integrated capture after the cast, runtime, camera, and environment all stop changing, followed by another independent critique. New concern areas include remaining repetition among tombs and statues, the readability of damaged architecture at the normal comparison size, composition across actual floors, figure separation beside the darkest walls, and real crossings behind the taller reliquary. Source loading and geometry tests do not close those artistic questions. No self-approval, score, commit, push, merge, or deployment is implied by this report.
