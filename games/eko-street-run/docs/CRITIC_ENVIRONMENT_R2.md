# Independent environment, camera and rendering critique — round 2

Date: 4 December 2026. Frozen source: `d8942ce9598f3361299c88cced41ec43cc76d5f0`. Reviewer: independent environment critic, separate from the builder.

## Decision

**REJECT / NOT ACCEPTED for the commercial target.** Round 2 contains genuine environmental improvements. The street now has useful cast shadows, surface variation and less rigidly mirrored buildings. Practice selection shows the requested district. Oshodi, Victoria Island and Island Link now have visibly different silhouettes. Gaps have actual depth cues, and Marina's land/water boundary is coherent.

There is also a new, unequivocal visual failure: **the low-quality portrait captures render Tayo as a floating head and hands, with the torso, legs, clothing and much of the remaining silhouette absent.** It persists in the menu, wardrobe, running, jumping, sliding and the five-minute autonomous recording. That prevents a usable portrait game and prevents visual closure of the original full-body framing criterion.

Desktop visual delivery is appreciably better than the reviewed first-round recording, but still consists of frequent long held images. The city remains below the fixed commercial visual benchmark in material finish, authored street composition, character/world integration, vegetation, traffic/commerce staging and condition rendering. None of the real improvements warrants lowering the acceptance contract.

## Frozen evidence and review method

All round-2 paths below are beneath `artifacts/eko-commercial/round-2/`.

`capture-manifest.json` identifies the source commit, start/end timestamps, runtime hashes, quality settings, viewport/raster sizes, ANGLE SwiftShader environment, samples and capture method. Its `runtimeUnchanged` is `true`, and its start/end runtime-hash dictionaries agree. This is materially better provenance than round 1. The manifest contains no seed field/token; the exact run seed remains **UNVERIFIED from this capture record**.

Relevant frozen runtime SHA-256 values:

| Runtime file | SHA-256 |
|---|---|
| `public/eko-run/endless/main.js` | `6aacc59e826e88ed18188a6cff8d869273ee11cf6b58969e12bfc0894c921df9` |
| `public/eko-run/endless/city.js` | `567ed80051613c5df0d064439c9da6b7035875936526b93e8199e0d73cd51000` |
| `public/eko-run/endless/tayo.js` | `90886f0cec1900330c3eb30daaa1e3a2ac96f58147a70f7f36872a5e31b1aa6a` |
| `public/eko-run/endless/props.js` | `9cd94c926048b0486decc4294b3d14a662047f41152831c349ecdb2dfd069eec` |

### Images and temporal evidence actually inspected

| Evidence | Inspection and limits |
|---|---|
| `desktop-menu.png`, `desktop-2.png`, `desktop-7.png`, `desktop-final.png` | Full-resolution inspection of the balanced-quality 1280 × 720 scene. |
| `desktop.webm` | 77.60 seconds, 1280 × 720, 25 fps container. Decoded frames at 0, 5, …, 75 seconds; additional frames at 33.0–36.5 seconds every 0.5 seconds. Image-hold analysis over active play at 15–75 seconds. |
| `portrait-menu.png`, `portrait-right-lane.png`, `portrait-recovery-or-result.png`, `wardrobe-lagos-streetwear.png` | Full-resolution inspection. Viewport 390 × 844; low-quality raster 331 × 717. |
| `portrait.webm` | 38.16 seconds, 390 × 844, 25 fps container. Decoded frames every 0.5 seconds from 15.0–24.5 seconds, covering wardrobe/menu, run, lane change, jump, slide and pause. |
| `district-0-morning.png` through `district-5-rain.png` | Full-resolution inspection of all six district/condition scenes, balanced quality, 960 × 640. |
| `districts.webm` | 57.56 seconds, 960 × 640. Decoded frames at 8, 12, 18, 22, 27, 31, 37, 41, 47, 50, 54 and 57 seconds. Confirms actual district selection output, rather than relying on labels or builder claims. |
| `soak-1.png`, `soak-6.png`, `soak-12.png`, `soak-18.png`, `soak-final.png` | Full-resolution inspection of the low-quality portrait autonomous run across multiple districts. |
| `portrait-ai-soak.webm` | 308.76 seconds, 390 × 844. Decoded frames at 15, 60, 120, 180, 240 and 300 seconds, plus the final capture. This is sampling of an actual five-minute recording, not a claim to have continuously watched its entire duration. |
| Session metrics and manifest | Relevant fields independently read for quality, raster, timestamps, district mapping, hero bounds, render-call intervals and final run state. |

This review used file images and decoded temporal samples only. It created no browser/render workload while the builder owned the renderer. It did not audition sound or test tactile controls. GPU-present timing, physical-phone performance, unfamiliar-player enjoyment and Lagos-resident cultural approval remain **UNVERIFIED**.

The fixed visual comparisons remain the six HUD-visible images previously inspected from [SYBO's Subway Surfers City App Store listing](https://apps.apple.com/us/app/subway-surfers-city/id6504188939) and [Imangi's Temple Run 2 gameplay screenshot](https://imangistudios.com/wp-content/uploads/2022/01/tr2_0.webp). Those are publisher-selected stills, not matched commercial runs. Their authored spatial layering, readable traversal shapes and materially shaped surfaces remain a higher visible standard. This report contributes **zero valid matched/source-masked commercial ballots**. It makes no blind-win or overall enjoyment claim.

### Evidence hashes

| Artifact | SHA-256 |
|---|---|
| `capture-manifest.json` | `0deb9d3af97cd51c9e74587da4e76f3bb13fa0b63dd49596aed86cfe35c8f6b6` |
| `desktop.webm` | `64863c13b2fe97d269c27ed2838ed21fa21782cd58e0d21f697979881e6e93d7` |
| `portrait.webm` | `7716cf8a52a08f238fd8ff1f701d5eeafc0a717534d9d951e42f3af0af051112` |
| `districts.webm` | `a1405599b4bbfb6676be1a28b2bba7d5476f05b6dd6e1adfd2d5bab2891cc88f` |
| `portrait-ai-soak.webm` | `c8e40babf4f956582e453be6298282576dc1bb58486625a9fa7ace3f4cf436d3` |

## Round-1 closure audit

| Round-1 requirement | Round-2 finding | Status |
|---|---|---|
| Full playable body fits portrait in every lane and relevant action | Reported bounds fit the tested right lane, but most of the actual body is invisible. Running height drops from roughly 169 px to roughly 113 px in the portrait metrics. Complete silhouette/contact framing cannot be visually verified. | **OPEN, with a new blocking rendering regression** |
| Selected practice district matches the rendered world | All six practice images and decoded selection frames show the appropriate world. Internal aliases `victoria`/`victoria-island` and `bridge`/`island-link` describe the corresponding visible compositions. | **FIXED in reviewed practice cases** |
| Usable motion without repeated long image holds | Fewer/shorter holds than the R1 recording, but still frequent; measured below. | **IMPROVED, STILL FAILING** |
| Ground characters, vehicles and architecture; distinguish materials | Hero/vehicle/building shadows and road grain are visible in balanced mode. Glass, painted transport and façades remain rudimentary; pale pedestrian foot discs and shadow artifacts undermine finish. | **SUBSTANTIALLY IMPROVED, PARTIAL** |
| Authored, physically distinct district compositions | Oshodi terminal halls, Victoria towers and bridge pylons now join the market/waterfront treatments. At least three clearly distinct compositions are visibly established. Yaba/Balogun still share much of the same kit and road rhythm. | **DISTRICT COVERAGE FIXED; COMMERCIAL COMPOSITION OPEN** |
| Gaps look like actual voids and instruction UI preserves contact visibility | Daylight close frames show recessed walls/depth. The portrait learning card is lower and less intrusive. Actual full-body contact is unavailable because of the missing body. | **GAP VISUAL DEPTH FIXED IN REVIEWED ANGLES; FULL CONTACT CHECK OPEN** |
| Coherent asphalt, water and shoreline | Asphalt has restrained grain, Marina's right-side building bases sit on land, and water has a surface treatment. Large-scale water/skyline detail remains simple. | **IMPROVED, PARTIAL** |
| Night/rain change light and material behavior | Night has lit windows and ground pools. Rain has an overt surface treatment, but its repetitive rectangular ripple tiles and bright parallel streaks look defective. | **IMPROVED DIFFERENTIATION; RAIN REJECTED** |
| Purposeful pedestrians, traffic and commerce | Paired people, stall attendants, goods and waiting groups are more visible. Repeated figures/poses and vehicles still dominate. Continuous purposeful ambient behavior is not established by these samples. | **STAGING IMPROVED; BEHAVIOR UNVERIFIED** |
| Avoid conflating the supplied cable-stayed reference with Third Mainland | The scene is now named “Island Link” and uses a fictional bridge composition. | **NAMING CONCERN ADDRESSED** |

Natural transitions are also visible in the desktop and soak evidence. Approaching geometry can appear before the district label changes near a boundary: for example, the soak frame at 180 s shows 2,794 m and the waterfront ahead while the HUD still says Balogun. That is different from R1's entirely wrong practice world. Arrival staging and transition rhythm still need a dedicated close review once the complete character is visible.

## Blocking defects

### P0 — Persistent incomplete avatar in the portrait/low-quality captures

**Evidence:** `portrait-menu.png`, `wardrobe-lagos-streetwear.png`, `portrait-right-lane.png`, `portrait-recovery-or-result.png`; `portrait.webm` 15.0–22.5 s; the sampled soak frames from 15 through 300 s and `soak-final.png`.

The defect is present before a run, in wardrobe, immediately after starting, during a right-lane run, jump and slide, and near the end of the long run. It is not an isolated capture of an invulnerability flash. The corresponding right-lane audit sample reports a running, grounded player with `hitTicks = 0`; more importantly, the actual images repeatedly show the missing body. Balanced landscape scenes show a complete Tayo. The precise code cause is outside this image-based review and must not be invented.

This is both a presentation failure and a gameplay-readability failure. A head and hands cannot communicate stride, slide clearance, landing or collision contact. Mesh-bound numbers do not substitute for rendered geometry. The larger menu/wardrobe framing now showcases an incomplete avatar.

**Required closure evidence:** actual low-quality and balanced renders with a complete body, hair, clothing and shoes in menu, each wardrobe selection, every lane, jump apex/landing, slide and hit recovery. Repeat after the live wardrobe path and through a long run. Check the rendered result, not just the bounds/mesh count. Only then review portrait framing with the widest outfit and the full motion envelope.

**Reject again if:** any required body part disappears during ordinary play; the repaired body clips at an outer lane; or the camera “fix” leaves the hero too small to read. The current roughly 113 px portrait running height is about 13.4% of the 844 px display, and is a material presence tradeoff relative to R1. A usable full-body composition must be judged after repair.

### P0 — Frequent long holds remain in actual desktop motion

Using the same image-change detector settings as R1, `ffmpeg freezedetect=n=-50dB:d=0.24`, on **R2 desktop active play at 15–75 seconds**:

| Observation | R1 reviewed interval, 25–85 s | R2 reviewed interval, 15–75 s |
|---|---:|---:|
| Interval length | 60 s | 60 s |
| Holds meeting the 0.24 s threshold | 102 | 92 |
| Combined completed hold duration | 54.44 s | 27.16 s |
| Longest completed hold | 1.80 s | 0.84 s |

R2 visibly advances more often. It also spends over 27 seconds of the examined minute in holds long enough to meet that threshold. Shorter holds are excluded, so this is not a complete frame-time distribution. It does not prove a causal optimization benefit: the intervals contain different encounters, and execution load was not a controlled hardware benchmark.

The final desktop audit reports median render-call interval 216.7 ms, p95 500 ms, p99 783.4 ms and maximum 866.6 ms. These are explicitly render-call/rAF intervals, not physical GPU presents. The video container's 25 fps is not gameplay frame delivery.

The actual 308.76-second low-quality soak is a useful addition. Its samples cover all six district families, and the final audit reports 5,434.65 m, three lives and no recorded console errors. The final rolling interval sample improves to median 50 ms, p95 133.3 ms and p99 216.7 ms. This still cannot certify phone performance or smooth display delivery, and it does not excuse the continuously incomplete avatar.

**Required closure evidence:** usable actual motion in the frozen integrated build on a documented development surface, followed by the contract's real-device measurements. Retain the R1/R2 losses. Validate obstacle anticipation and contact in the presented frames, not solely in a 60 Hz simulation.

## Environment findings that still prevent commercial acceptance

### P1 — Rain's surface treatment is visibly tiled and competes with route information

**Evidence:** `district-5-rain.png`, `districts.webm` 57 s. Large concentric rings fill repeated rectangular patches across the road. Their square boundaries form a checkerboard. Two strong pale parallel strips extend toward the camera. This is a conspicuous change from the dry scene, but it reads as an overlay artifact rather than a coherent wet material. The shapes also compete with lane markings and the game's rectangular gaps.

**Required fix:** irregular, softly blended, correctly scaled wet patches; restrained specular/sky response; ripples sized and distributed as surface events; no visible texture-tile boundary. Rain particles should read as falling rain at actual speed. Recheck the surface while approaching gaps and barriers in portrait and landscape.

**Reject again if:** wet-surface rectangles can be mistaken for route/hazard tiles, repeated circles dominate the road, or bright streaks become stronger directional cues than the actual lane/obstacle layout.

### P1 — Better lighting exposes unfinished silhouettes and materials

**Evidence:** `desktop-menu.png`, `desktop-2.png`, `desktop-7.png`, `district-3-afternoon.png`. Cast shadows are a clear improvement and make the street feel substantially more solid. Asphalt grain and façade recess shading help. However, danfo fronts/backs remain nearly rectangular boxes with flat dark window panels, plain roof bars, hard-edged lamps and little shaped metal response. Trees have changed from faceted balls into repeated flattened polygon crowns, which remain conspicuously procedural. Windows and tower glazing still look predominantly like colored panels.

Palm fronds also read as thin angular sheets rather than arcing clusters with convincing mass; the Marina and Victoria images make that silhouette issue clear. Pedestrians repeatedly stand on pale circular foot discs, especially clear in the menu and market frames. Those look like display plinths or halos, not contact shadows. Eaves and some architectural shadow edges show dark serrated/dirty patterns. These are visible finish defects, not a request for photorealism.

**Required fix:** stronger authored vehicle profiles with selective bevels, coherent tire/underbody shapes and readable glass/paint separation; varied tree crown silhouettes and branching; controlled glazing highlights; correct dark/translucent contact treatment for pedestrians; cleaner shadow bias/filtering. Preserve the useful world shadows and restrained texture scale.

**Reject again if:** the city still looks assembled from uniformly shaded boxes and repeated tree stamps despite a higher shadow count. Materials should remain distinct at gameplay scale, not only in close source inspection.

### P1 — Overhead slide panels lack a convincing physical support

**Evidence:** `district-1-morning.png`, `district-5-rain.png`, desktop video near 65 s. The green/yellow rectangular panels cast separate shadows on the roadway but appear suspended without visible supporting uprights, cables or a gantry. Better shadows make this disconnection more obvious. Their rectangular construction also resembles the surrounding shop/market kit more than a specifically authored traversal obstacle.

**Required fix:** a clear overhead-obstacle silhouette with plausible supports outside the usable passage, a visible under-clearance and an exact relationship to the authoritative collision shape. Avoid introducing decorative supports into a lane that the rules say is clear. Keep jumpable barriers, overhead obstacles, vehicles and openings unmistakably different.

Daylight gap depth **has improved**: the sequence at desktop video 34.5–35.5 s shows inset walls and a dark recess. Do not discard that gain. Night/wet readability and exact mesh/collider correspondence still require a direct check.

### P1 — Districts differ, but the road journey still lacks authored urban rhythm

**Evidence:** `desktop.webm` 25–75 s, all six district images, and soak samples. Oshodi's trussed terminal walls and cross-bridges are the strongest new architectural identity. Victoria Island's tall glass-sided corridor and Island Link's open water/pylons are visibly different. Marina's paved right edge fixes the previous foundation-in-water impression. These are substantive changes.

Yaba and Balogun nevertheless reuse much of the same residential/shop massing, accent panels, awnings and extremely regular street. Market stalls, fabric rolls and attendants improve the side activity, but the wide straight three-lane strip and repeated setback/prop cadence still dominate. Modern towers and bridge supports likewise repeat into the vanishing point without many distinct arrivals, outlooks or gathering spaces. A change in side-wall kit is not yet a memorable sequence of places.

**Required fix:** author recognizable blocks and arrival/reveal compositions; strengthen corner conditions, setbacks, selected public spaces and background depth; stage commerce as a place people use. Preserve the clear decision corridor. This does not require filling the road with clutter or turning every district into a different mechanical game.

The supplied Lagos transport/terminal references support distinctive modern infrastructure and mixed street activity. They do not require a distressed treatment of Lagos. The renamed fictional Island Link avoids the earlier Third Mainland reference confusion. Actual cultural review remains unfulfilled.

### P1 — Night now has light sources, but gameplay and façade hierarchy need refinement

**Evidence:** `district-4-night.png`, `districts.webm` 47 and 50 s. Warm lit windows and small pools on the ground are real improvements over R1's blue-tinted street. Large uniformly luminous façade bands look flat, while buses, coins and much of Tayo become comparatively dull/dark. The pools help, but do not yet give the towers convincing depth or the route a confident visual hierarchy.

**Required fix:** selective lit interior modules, dark recesses between them, plausible local light falloff and a more readable value/color treatment for moving hazards and collectibles. Sunset should deliver a composed lighting change, not rely primarily on a pink sky and overall warm cast. Test at speed and at the minimum legal anticipation distance; a static brightened screenshot is insufficient.

### P1 — Street life has more staging, but behavior remains unproven

**Evidence:** `desktop-7.png`, `district-1-morning.png`, `district-3-afternoon.png`, natural-run and soak frames. Paired pedestrians, waiting groups and stall attendants communicate more activity than the isolated R1 figures. Several pairs remain almost identical in shape, pose and placement, and resemble repeated display groups. Terminal vehicles are visibly parked in rows. Foreground gameplay vehicles are clear obstacles, but continuous ambient traffic routes, vendor/customer interaction and believable walking cycles cannot be approved from these sampled, unevenly delivered frames.

**Required fix:** a small number of distinct, legible behaviors and group compositions with varied posture and spacing. Demonstrate them in usable motion during safe beats. Preserve people as inhabitants rather than making every person a hazard. Entity counters and additional clones do not close this requirement.

## Diagnostic scores and next review

The same 1–5 diagnostic scale from R1 is retained: 1 = substantial prototype deficits; 3 = coherent functional presentation; 5 = convincing commercial presentation. Scores are not averaged and cannot waive blockers.

| Category | R1 | R2 | Judgment |
|---|---:|---:|---|
| Environment composition | 2 | 3 | Distinct district silhouettes are now visible; authored block/journey rhythm remains limited. |
| Materials, light and grounding | 1 | 2 | Stronger contact and cast shadows, but obvious primitive/material finish issues remain. |
| Camera | 2 | 2 | Bounds appear better fitted; complete portrait silhouette is unavailable and hero presence has reduced. |
| Gameplay visual readability | 2 | 2 | Gaps improve, but missing body, held frames and wet-surface patterns prevent acceptance. |
| Cultural specificity visible in world | 2 | 2 | More meaningful infrastructure and commerce cues; still generic in many details; local review unverified. |
| District/condition differentiation | 2 | 3 | Correct district selection and clearer night/rain differences; rain execution is rejected. |
| Desktop motion delivery | 1 | 2 | Measurably better captured cadence; still far from a fluid runner. |

My qualitative environment preference still favors the fixed commercial stills. That is not a valid matched commercial ballot and must not be represented as one. Eko now has a better foundation for an actual comparison, but the integrated portrait failure means it is not ready for preference testing.

The next frozen round must first restore the complete avatar across quality levels and all relevant states, then re-establish full-body portrait framing/contact and usable actual motion. It should also remove the rain artifacts and unsupported obstacle appearance, refine materials/vegetation/traffic silhouettes, and provide a substantive composition/street-life revision. Preserve source/runtime hashes and add the seed to the capture record. The contract's matched 60–90 second commercial clips, repeated independent rounds, unfamiliar human playtests and physical-device checks remain outstanding. **Keep the public status NOT ACCEPTED.**

No builder code was edited and no commits were made by this critic.
