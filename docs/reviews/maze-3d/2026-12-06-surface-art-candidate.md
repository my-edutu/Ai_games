# Tideglass authored surface candidate

Date: 2026-12-06. Base: `4b70af42499b0d3dff2345d617ca193109ad3e13`.

Status: **material implementation and focused contracts checked; actual matched render and independent visual verdict pending.** This is not a commercial-quality approval.

## Actual basis and bounded scope

The builder inspected the original Round 9 resonance `frame-000-tune.png`, the earlier ballast `frame-004-push.png`, and the retained official Little Nightmares II classroom and Luigi's Mansion 3 corridor frames. The current game surfaces share soft mottling, the large floor reads flat, and stretched grain makes structural timber resemble a solid-colored extrusion. Four original authored textures now provide lime-plaster layering and fissures, limestone mineral variations, longitudinal timber grain and seasoning splits, and worn green enamel over dull iron.

Only material construction, material coordinates, bounded asset loading, asset serving/export and capture identity are changed. Geometry, camera, lights, actor rigs, authoritative state and world units are retained. Materials remain standard physically lit Three materials. No scene background, baked scene, fake gameplay frame or reference-game pixel is shipped.

## Source and runtime assets

The built-in `image_gen.imagegen` tool produced the source art without reference images. A second targeted imagegen edit removed the visible relief-lighting emphasis from plaster and limestone. Both those first outputs and their selected flat-albedo edits are retained. Every original PNG is 1254 × 1254. Exact prompts, edit inputs, source and runtime SHA-256 hashes, dimensions, encoding command parameters and usage provenance are in `assets/ai-maze-escape/surface-art-v1/provenance.json`.

| Runtime map | Bytes | Material role |
|---|---:|---|
| `tideglass-plaster-v1.webp` | 22,518 | Chalky lime plaster; high roughness |
| `tideglass-limestone-v1.webp` | 44,812 | Stone architecture and quieter worn paving |
| `tideglass-timber-v1.webp` | 89,580 | Beam grain, timber fittings and floorboards |
| `tideglass-enamel-v1.webp` | 49,568 | Painted iron with dull exposed chips |

All runtime files are 1024 × 1024 sRGB WebP, encoded from the selected generated source with ImageMagick, quality 84, method 6, metadata removed. Total transfer is **206,478 bytes**. No original PNG is exposed by the host allowlist or preview exporter.

The four maps require about **16 MiB** of decoded RGBA8 source storage and **21⅓ MiB** of GPU storage including a complete mip chain. Three retained 256-pixel procedural maps add about **1 MiB** of mipmapped GPU storage. The world still owns seven texture resources, but the estimated texture footprint rises from about **2⅓ MiB to 22⅓ MiB**. These are format estimates; actual driver storage and performance require native measurement.

## Mapping, light response and lifecycle

Fixed architecture samples in world metres, with no grain stretching when a disclosed wall expands. Timber uses component metres and follows the longest physical axis. Painted hardware and trolley loads also use component coordinates, so translation and rotation carry their wear with them. Timber and worn stone have lower roughness than chalk; enamel is a dielectric coating with a rougher, partly metallic chipped region.

Surface relief and local roughness are **artistic derivatives of the diffuse sample, not physically measured PBR maps**. They reuse the sampled color; they do not add normal-map or roughness-map textures. Dynamic lighting remains responsible for illumination. Existing construction seams remain at their original metre scale.

Startup awaits all four decoded images, bounded to four seconds. Each world fixes either decoded art or its deterministic procedural fallback before its first draw. Late image completion never changes a visible material. Failures distinguish load, decode and timeout status in world diagnostics. Cancellation detaches handlers and clears image requests. The last world disposal nulls authored texture image references, releases decoded sources and permits a clean later preload. No ImageBitmap is created.

The host explicitly serves the four runtime paths; the preview exporter copies only the runtime texture directory. The capture script hashes all four served WebPs alongside its existing loader/module inventory and rechecks them at completion.

## Focused checks observed

`node --test --test-concurrency=1 tests/phase3/maze-adventure-surface-art.test.cjs tests/phase3/maze-adventure-world-round7.test.cjs tests/phase3/maze-adventure-world-round8.test.cjs tests/phase3/maze-adventure-world-composition.test.cjs tests/phase3/maze-ballast-world.test.cjs`

**29 passed, 0 failed**, 6.25 seconds. The four new material checks cover original/runtime identity, exact routing and capture inventory, decode gating, distinct responses, shared GPU resource ownership, failure and timeout stability, disposal of source buffers, and cancelled-startup retry. Retained world checks cover real cover geometry, disclosed construction, actual pupil rays, moving trolley/winch/bridge attachment, and optional-chapter restoration. Browser ESM parsing for the three changed presentation modules, Node syntax for the three changed scripts, and `git diff --check` also passed.

The host self-test returned `ok: true`, `authorityStable: true`, `browserAssets: true`, and `missingRoutes: []`; its privacy, recovery and restart checks also passed.

These checks establish a source candidate. They do not establish that surface art improves ordinary gameplay. The next required evidence is a native full-resolution camera-matched comparison plus movement inspection of trolley and rotating timber, followed by a separate critic's verdict. No visual pass is claimed by the builder.
