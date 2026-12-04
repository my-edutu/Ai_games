# Original adult cast — revision 2, 4 December 2026

**Status: original assets exported; technical contracts verified; independent visual and game experience acceptance remains pending.** The first cast iteration was rejected in `DUNGEON_CAST_COMBAT_CRITIC_20261204.md`. This report supersedes the first implementation report. It records concrete revisions to the exported assets, not a commercial quality approval or a game transformation verdict.

The asset builder changed only original source assets, their exported GLBs, their technical proofs/tests, and this report. Simulation, AI, application, camera, environment, routes, audio, authoritative equipment statistics, and existing source model files remain owned by their respective workstreams. All work is local and uncommitted for the root agent to integrate.

## What the independent rejection changed

The critic found an arm-led attack with almost unchanged support stance, an incomplete bow draw, insufficient structural role separation, and an unconvincing walk. The following changes are present in the current binaries:

- **Vanguard attack:** rear-leg loading and pelvis drop; a lead-foot step that plants before contact; pelvis and chest rotation through an overhead diagonal cut; forward weight transfer, follow-through, and exact recovery to the original local stance. The attack does not move the world root. Its contact time remains 0.34 seconds.
- **Ranger shooting:** side-on stance, extended left bow arm, right hand anchored beside the cheek, a deforming bow and string, a real nocked arrow, release/recoil, and recovery. The physical string center follows the drawing hand. Release is exactly 11/30 seconds. Standard, recurve and longbow assets share this mechanism.
- **Run:** a separate authored cycle, not a faster Walk. It has a longer contact stride, forward torso drive, counter-rotation, bent-knee recovery and two brief flight intervals. The planted foot travels the same local distance that a distance-driven actor covers. The authoritative game root remains outside the asset.
- **Role structure:** Warden uses broad overlapping armor slabs, a high gorget, angular fortress pauldrons, a funerary seal, crown, long fauld and executioner blade. Its native height is 2.55 m and it has no kite shield. Revenant has exposed ribs, clavicles, sternum, asymmetric damaged plating, one surviving pauldron, exposed leg/arm bones and a broken burial buckler. Ranger has a fitted leather body and short asymmetric cloak. Mystic has a full robe, embroidered stole, open hood and astrolabe staff. Cultist has a pointed veil hood, ragged robe, cord/bone bindings and a hooked bone staff.
- **Warden Cast:** a raised weapon warning pose followed by a downward drive and low recovery. Its release/contact contract remains 0.42 seconds.

The broad source skeleton and source files remain available. None of the visible meshes are scaled copies of the old chibi geometry. There are no runtime shell, limb, sword, shield or bow overlays.

## Delivered assets and geometry

Eight standard glTF 2.0 skins are in `public/ai-dungeon/authored/`. `manifest.json` records their exact hashes, metrics, dimensions, equipment anchors, clips and action overrides.

| Asset role/key | Binary bytes | Triangles | Skinned material primitives | Native anatomical/cowl height, m |
|---|---:|---:|---:|---:|
| vanguard | 707,644 | 7,870 | 4 | 1.819880 |
| revenant | 666,812 | 5,556 | 6 | 1.742730 |
| warden | 662,616 | 5,972 | 5 | 2.550000 |
| ranger | 589,384 | 4,818 | 5 | 1.825580 |
| mystic | 631,304 | 5,744 | 6 | 1.819405 |
| cultist | 582,168 | 5,112 | 6 | 1.976074 |
| ranger-longbow | 589,432 | 4,818 | 5 | 1.825580 |
| ranger-recurve | 589,432 | 4,818 | 5 | 1.825580 |

The eight binaries total **5,018,792 bytes (4.79 MiB)**. Each exports 27 joints and four to six material primitives. The core adult skeleton has 23 deform/socket bones; the bow mechanism adds four joints. The ordinary armored silhouette is approximately seven to eight head heights. Cultist's taller pointed cowl is included in its reported height; held staves and bows are excluded.

All visible surfaces are original: fitted torso/neck/pelvis and limb lofts, sculpted plates, shoulder lames, couters, forearm armor, modeled curled fingers and opposed thumbs, tassets, leg armor, sabatons, cloth, skull, hoods and weapons. The deforming underlayer spans the joint regions, while fitted gear uses the same skin. The asset is a collection of fitted surfaces and plates, not a single watertight anatomical mesh. Weight blending is used at shoulders, elbows, pelvis, knees and ankles; equipment grip portions are rigidly weighted to the holding hand.

The PBR materials distinguish steel, bronze, cloth, leather/mail, bone/skin and restrained inset emission. Color variation and wear are authored vertex colors; there are no external texture dependencies. The neutral proof's floor and shadow pass increase its total renderer draw counter beyond the per-actor material primitives in the table.

## Source rig and animation provenance

Source: `public/ai-dungeon/models/player/player_swordsman.glb`, licensed CC0 in the existing asset provenance. Its SHA-256 remains:

```text
8bfa6ed90fbc2c06d96c7fefdd67538480cd25e10848e18d1fe26bb8e4f649cd
```

The pipeline imports all seven source performances and preserves the 23 useful deform/socket names, hierarchy and rest-axis orientation. The source files are untouched. Adult rest lengths, geometry, body support, arm reach, held-weapon choreography, archery mechanics, Run and grounded fall are authored in the generator. Walk retains the source foot rhythm as a reference, adapted to adult limb lengths. This is **not an unchanged retarget of seven source full-body performances**: the source's very short legs and broad chibi arm poses could not produce coherent adult support or weapon grips merely by changing rest lengths.

Ordinary adult rest landmarks are authored in meters: pelvis approximately 0.945, knee 0.520, ankle 0.110, shoulder 1.495 and head pivot 1.605. The arm and leg solutions are baked offline into standard bone keys. There is no live IK, physics state, AI decision, authoritative movement, damage or hit result inside an asset.

The Warden includes a fixed native asset transform of **1.362473107** relative to the ordinary rig. This scales its actual bones, mesh, weapon reach and animated strides to a 2.55 m body/crown height. The application should preserve that authored transform. The manifest carries the corresponding distances, so no equipment-inclusive bounding-box normalization is necessary.

## Integration contract

- Coordinate contract: **meters, +Y up, +Z facing, planted boots near Y=0**. Preserve the authored X/Z origin.
- Preserve native root/scene transforms. Use `roles[assetKey].anatomicalHeightMeters` for framing or nameplate dimensions. Tall held bows or staves must not resize a caster's body.
- Static GLB node defaults equal `Idle@0`; an importer that does not start an animation mixer sees an upright actor.
- Root X/Z translation stays zero in ordinary clips. Death may move the body vertically to settle its actual mesh onto the floor.
- GLTFLoader removes punctuation: source `hand.r`, `hand.l`, `handslot.r`, `handslot.l` become `handr`, `handl`, `handslotr`, `handslotl`. The new `bowupper`, `bowlower`, `bowstring`, `arrow` names remain unchanged.
- All eight assets contain the same canonical clip names. Ranger roles override the semantic attack with `BowShoot`.

| Clip | Exact exported duration, s | Contact/release, s | Contract |
|---|---:|---:|---|
| Idle | 2.000000 | — | Closed loop, grounded breathing |
| Walk | 1.000000 | — | Closed source-derived adult gait, 1.15 m/cycle before role scale |
| Run | 0.666667 | — | Closed authored run, 1.90 m/cycle before role scale |
| Attack | 0.900000 | 0.340000 | Loading, planted strike, body drive, follow-through, recovery |
| Cast | 1.066667 | 0.420000 | Casting; Warden uses heavy raised-warning/downward-drive choreography |
| Guard | 0.866667 | — | Compact brace and body drop |
| Hurt | 0.433333 | — | Recoil and recovery |
| Death | 1.133333 | — | Full-body fall; terminal floor contact; clamp final frame |
| Dodge | 0.633333 | — | Bounded local lean/crouch; no world-root dodge fiction |
| BowShoot | 0.900000 | 0.366666667 | Draw, cheek anchor, release, recoil, recovery |

Durations are quantized at 30 FPS. The Run manifest also supplies `footfallPhases: [0, 0.5]` and local contact intervals `[0, 0.36]` / `[0.5, 0.86]`. At a real ordinary-actor velocity of approximately 2.86 m/s, its 1.9 m cycle gives approximately three footfalls per second. Playback phase should derive from actual distance divided by the appropriate role distance, rather than driving the actor from the animation.

| Role group | `strideScale` | `walkDistanceMeters` | `runDistanceMeters` |
|---|---:|---:|---:|
| Ordinary actors and all Ranger variants | 1.000000000 | 1.150000000 | 1.900000000 |
| Warden | 1.362473107 | 1.566844073 | 2.588698903 |

### Bow equipment and projectile ownership

| Authoritative equipment selection | Asset role/key | File | Authored rest tip span |
|---|---|---|---:|
| Standard | `ranger` | `ranger.glb` | 1.34 m |
| Recurve | `ranger-recurve` | `ranger-recurve.glb` | 1.06 m |
| Longbow | `ranger-longbow` | `ranger-longbow.glb` | 1.66 m |

The shorter recurve has hooked/reflexed tips; the longer bow has a shallow yew arc. These are different original limb geometries, skinned to the same mechanism. Their actor dimensions are identical. The game owns actual range/damage statistics and selects the variant from its real equipment state.

`bowstring` is the actual moving nock point. At full draw, it coincides with the right gauntlet grip; it is suitable for spawning the runtime projectile. Bow tips are weighted to `bowupper`/`bowlower`, the string center to `bowstring`, and the nocked arrow to `arrow`. The arrow is visible during the draw and is hidden at release with a stepped scale key. The runtime owns the single flying projectile, target legality and damage. The asset never launches a second projectile or invents a hit.

## Technical verification

`adult-cast.contract.test.mjs` evaluates the **exported GLBs through Three.js skinning**, including every clip at 13 points for every role. The final result is **31 tests passed, zero failed**. The readable test output is `games/ai-dungeon/assets/source/evidence/asset-contract-v2.txt`.

The contracts cover source preservation and binary hashes, adult/native dimensions, four-to-six material budgets, normalized skin weights and valid indices, static Idle equivalence, all ten semantic clips, finite vertices, exact loop endpoint continuity, unchanged horizontal root position, floor clearance, grounded terminal Death, real forward blade contact, pelvis loading and torso drive, the support-foot attack step, bow elbow extension/cheek anchor/nock attachment/release, distinct bow sizes, and distance-matched Run contact plus an actual flight phase.

A final bounds inspection found the redesigned Warden corpse hovering approximately 4.3 cm above the floor. The death-settling bake was corrected for all roles, and the test now requires terminal clearance below 4 mm as well as preventing penetration. This was an asset defect; the invariant was strengthened rather than relaxed. The live-motion floor tolerance remains 7 mm for interpolated skin deformation. The lowest sampled point is approximately -5.6 mm in the native-scale Warden Run.

These tests establish specific geometric/animation contracts. They do not establish animation appeal, commercial quality, runtime blend quality, performance under a crowded game camera, or accurate damage timing by themselves.

## Actual export render evidence

The evidence directory is `games/ai-dungeon/assets/source/evidence/`. The Three.js fixture loads the same GLBs as the game. The Blender proof re-imports those exported files, evaluates their imported actions, and freezes the evaluated skin for the contact sheet; it does not render an alternate source mesh.

- `blender-exported-martial-cast.png`: native-size Vanguard, Revenant and Warden.
- `blender-exported-combat-poses.png`: Vanguard loading at 0.20 s and contact at 0.34 s; Ranger full draw at 10/30 s and released pose at 0.42 s.
- `blender-exported-run-poses.png`: three Vanguard run phases and Warden Cast contact.
- `blender-exported-proof-receipt.json`: exact assets/hashes, clips and times for those sheets.
- `v2/blender-combat-final.png`, `v2/blender-run-final.png`, `v2/blender-martial-final.png`: frozen copies of the completed Blender sheets for unambiguous review.
- `three-martial-*`, `three-ranged-*`, `three-bows-*`: actual exported group poses, including idle, walk, run, role-correct attack/cast/draw, death and isometric views. Browser captures report zero page errors.
- `v2/pose-vanguard-Attack-sheet.jpg`, `v2/pose-ranger-BowShoot-sheet.jpg`, `v2/pose-vanguard-Walk-sheet.jpg`, `v2/pose-vanguard-Run-sheet.jpg`, `v2/pose-warden-Cast-sheet.jpg`: chronological explicit clip samples with individual full-resolution PNGs.
- `v2/pose-review-receipt.json`: asset hashes for the Three.js sequence captures.
- `threejs-asset-inspection.json`: actual sampled bounds and timings for all eight assets.
- Per-role `*-motion-trace.json` and `*-surface-manifest.json`: authored motion and surface construction records.

CPU Cycles is used because headless EEVEE could not establish a usable EGL context. Denoising is disabled because this Blender build lacks the required denoiser. Some visible sampling noise remains. These are isolated technical views, not gameplay evidence. The root workstream owns fresh native game video and the independent critic's subsequent verdict.

## Reproduction

```sh
blender -b -t 4 --python games/ai-dungeon/assets/source/build_adult_cast.py -- --no-render
node --test games/ai-dungeon/assets/source/adult-cast.contract.test.mjs
node games/ai-dungeon/assets/source/inspect_adult_cast.mjs vanguard revenant warden ranger mystic cultist ranger-longbow ranger-recurve
node games/ai-dungeon/assets/source/capture_three_cast.mjs
node games/ai-dungeon/assets/source/capture-pose-sequences.cjs
python3 games/ai-dungeon/assets/source/make_pose_sheets.py
blender -b -t 4 --python games/ai-dungeon/assets/source/render_exported_cast.py
```

Each browser capture script creates its own local server and Chromium process in the same command. The generator supports `--roles vanguard,ranger` for an isolated partial rebuild while preserving other manifest role entries.

## Limits requiring independent judgment

This remains stylized, procedurally authored low-poly art with simplified faces and vertex-color surface wear. Cloth is bone-weighted, not simulated. Fingers are modeled around the grips but are not individually animated. Armor uses fitted facets and overlapping plates, so extreme blends can still reveal intersections. The Run's measured planted-foot interval is distance-matched; the source-derived Walk and transitions between locomotion, attacks and death still require review under the actual moving game.

The fresh critic must judge role readability at 120–220 px height, the projected body/weapon motion, shoulder and elbow deformation, the difference between anticipation/contact/recovery, bow release alignment, Warden weight and scale, material exposure, and whether the new silhouettes meet the requested art direction. No builder approval, blind preference win, commercial parity percentage or transformation verdict is asserted.
