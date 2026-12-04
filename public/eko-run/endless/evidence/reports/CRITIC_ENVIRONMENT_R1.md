# Independent environment, camera and rendering critique — round 1

Date: 4 December 2026. Reviewer: independent environment critic, separate from the builder. Decision: **REJECT / NOT ACCEPTED for the commercial target.** This report evaluates visible output. It does not approve implementation because an asset, shader or feature exists in source.

The forward runner is a meaningful improvement over the side-view baseline. The current output nevertheless has three immediate blockers: an outer-lane player clipped off the portrait screen, practice districts whose labels disagree with the rendered district, and severely held frames in the canonical desktop recording. The environmental art is also substantially below the inspected commercial references in composition, grounding, material hierarchy and authored variety. Correcting the blockers alone will not establish a commercial win.

## Evidence and limits

Paths below are relative to the repository root unless marked otherwise.

| Evidence | Actually inspected | What it supports |
|---|---|---|
| `artifacts/eko-commercial/round-1/desktop-menu.png`, `desktop-0.png` through `desktop-5.png` | Full-resolution images, 1280 × 720 | Menu, Yaba, natural progression into Balogun and Marina, hazard presentation, hero/world composition |
| `artifacts/eko-commercial/round-1/desktop-district-1.png` through `desktop-district-5.png` | All five full-resolution images | Practice label/world mismatch; morning, sunset, afternoon, night and rain presentation on the actually visible Yaba street |
| `artifacts/eko-commercial/round-1/desktop.webm` | Decoded frames at 0, 5, …, 135 seconds; dense frames at 32.0–35.0 seconds in 0.2-second increments; held-frame analysis of 25–85 seconds | Actual spatial changes over the run, repeated frames and abrupt visual advancement. Container: 1280 × 720, 140.12 seconds, 25 fps. Container rate is not render/present rate. |
| `artifacts/eko-commercial/round-1/portrait-menu.png`, `portrait-0.png` through `portrait-3.png` | All available full-resolution images, 390 × 844 | Portrait menu, right-lane clipping, actual failure/result. This capture stopped before the complete district sequence. |
| `artifacts/eko-commercial/critic-character-ui-r1/portrait-ui-player.webm` | Independently decoded frames at 26, 28, 30 and 32 seconds; supplied dense diagnostic frame sheet also inspected | Actual portrait run, jump/slide states, approach geometry and tutorial occlusion. Container: 390 × 844, 37.4 seconds, 25 fps. |
| `artifacts/eko-commercial/critic-character-ui-r1/06-run-touch.png`, `07-jump.png` | Full-resolution images | Character contact region covered by the learning card; jump silhouette and vehicle occlusion |
| `artifacts/eko-commercial/round-1/desktop-metrics.json` | Relevant capture fields independently read | SwiftShader environment, balanced quality, render-call intervals, and the simulation/rendered-district mismatch |
| `artifacts/eko-commercial/baseline/desktop-0.png` | Full-resolution image | Baseline side-view composition, road surface variation and visible cast shadow. This is not a baseline motion review. |

This was **decoded frame-sequence inspection**, not continuous audiovisual playback. Sound, tactile responsiveness, subtle animation quality, unfamiliar-player enjoyment, physical-phone performance and Lagos-resident cultural approval remain **UNVERIFIED**. The dense desktop sequence visibly repeats states for several consecutive samples; that observation does not require pretending to have watched a continuous clip.

The early failed desktop capture with the greener sky was excluded from final judgments. The preserved canonical round-1 files are the evidence. No 60–90 second matched commercial gameplay clip, five-minute paired session, source-masked randomized ballot, or unfamiliar human playtest was completed by this critic. **Valid commercial acceptance ballots contributed by this report: zero.** Recognizable game characters also prevent a claim of blindness.

### Capture identity

The checkout reported baseline HEAD `ee20a248f2e588db6937027b1f9aec348dbba261` with uncommitted new runner files. That HEAD alone cannot identify the integrated build. Capture metadata reports ANGLE Vulkan SwiftShader / Subzero, balanced quality, and the raster dimensions above. A capture-time seed and immutable build manifest were not present in the files reviewed; those protocol fields are **UNVERIFIED**.

The following SHA-256 values identify the reviewed evidence:

| File | SHA-256 |
|---|---|
| `round-1/desktop.webm` | `862a54f587673441ca3124d65ff9790f4bc05cfcc294b57c0acb8e5f36bc7ef8` |
| `round-1/desktop-metrics.json` | `d05dd6f6c41ffef0fd6e8a7840b028cbbded26dc5e09022ba4edf5e425041ebd` |
| `round-1/portrait-0.png` | `9632cc695d94cd9d634a2d7e74ab8cf5f9815e5ce417a2153d63a1efb563c97e` |
| `round-1/desktop-district-5.png` | `89da2636443be76bd9e59cd718aede38e49fd6b7610481c71cc957b2756c6e0a` |
| `critic-character-ui-r1/portrait-ui-player.webm` | `f7f35fbb7967b50e7210bdb786b18d514790e69520f4fefa88ace8d420632664` |

At review time the public `city.js` hash was `a2eb9afcedabab08a6288026d8bef15b1b94abc41846ea243f96e28617e8790b`; `main.js` was `0d687f296b1c8d6908a16b79fa6c602e869e31c5a639954c04a103ae3924f97d`. These are review-time hashes, not proof that the capture loaded exactly those bytes.

## Commercial and Lagos references actually examined

The primary visual benchmark was the six HUD-visible gameplay images in [SYBO's Subway Surfers City App Store listing](https://apps.apple.com/us/app/subway-surfers-city/id6504188939), downloaded from the listing's Apple image URLs and visually inspected. They are publisher-selected stills, not my device captures. They show materially shaped train roofs, contact shading, foreground/midground/background separation, authored overhead structures, and district silhouettes that change between tunnel, dock, park, construction and interior spaces. Their visible runner poses remain distinct against the route. Eko's repeated flat façades and largely unshaded ground do not reach that bar. This is a qualitative still-image judgment, not a matched preference result.

[Imangi's actual Temple Run 2 gameplay screenshot](https://imangistudios.com/wp-content/uploads/2022/01/tr2_0.webp), linked from its [official game page](https://imangistudios.com/thegames/temple-run-2/), was also inspected. Its cliff, void, tower, zip line and destination have clear spatial relationships. The player silhouette and traversal affordance read immediately. Its older, textured rendering is not a mandate to copy its style; its spatial specificity is a useful comparison. Commercial reference motion is **UNVERIFIED**.

The supplied photographs `/tmp/eko_yaba_reference.jpg`, `/tmp/eko_balogun_reference.jpg`, `/tmp/eko_oshodi_official_reference.jpg`, `/tmp/eko_ikeja_reference.png` and `/tmp/eko_lagos_bridge_reference.jpg` were inspected. Useful visible cues are changing setbacks and road divisions, layered commerce, structurally distinctive transport architecture, and warm artificial light reflected on water. These references do not require a literal reconstruction or a distressed/chaotic treatment of Lagos.

The supplied bridge photograph must not casually be relabeled Third Mainland. The [bridge builder identifies the distinctive cable-stayed Lekki–Ikoyi / Admiralty Alexander link](https://www.julius-berger.com/references/admiralty-alexander-link-bridge-lagos); [ICE documents Third Mainland's concrete piers and repeated spans](https://www.ice.org.uk/what-is-civil-engineering/infrastructure-projects/third-mainland-bridge-lagos). If the game retains real district names, distinguish those structural identities. The round-1 practice-bridge image itself contains no visible bridge, so no claim about the implemented bridge's accuracy is made here.

## Blocking findings

### P0 — Portrait camera loses the playable character

**Evidence:** `portrait-0.png` and `portrait-1.png`. In the right lane, Tayo is mostly beyond the right image boundary. At 41 m, the player sees a large bus filling the center while only a sliver of the avatar remains at the right edge. At 93 m the clipping persists on an otherwise open road. This is not a close composition choice: it removes the body, foot placement and lateral-state evidence needed to read play.

**Required fix:** fit the full three-lane playable envelope to portrait, including the avatar's widest motion/outfit extent and camera smoothing. Validate left, center and right lanes during running, jump apex, landing, slide and hit recovery, with foreground vehicles. Keep the complete silhouette inside the viewport with a visible edge margin; do not solve the problem merely by shrinking the hero until the character loses presence. Reframe before increasing hero size. The landscape capture reports roughly 169 px hero height, about 23.5% of its 720 px height; lack of vertical hero size is not the principal landscape defect.

**Reject again if:** any legal outer-lane state clips the body or its relevant contact point, or a nearest actionable hazard is hidden by the corrected camera.

### P0 — District selection advertises a place the renderer does not show

**Evidence:** all `desktop-district-1..5.png`. “Balogun Market,” “Marina Drive,” “Oshodi Interchange,” “Victoria Island” and “Third Mainland Bridge” labels accompany the same Yaba façade/tree/street grammar. In metrics samples 6–10, `city.district` is `yaba` while the corresponding `simulation.district.id` is each requested later district. The night and rain frames therefore cannot establish Victoria Island or bridge composition coverage.

Natural traversal does show added market arcades around `desktop.webm` 55–70 s and a waterfront at 75–85 s. The problem is not that every district asset is absent; it is that the integrated practice path presents the wrong world.

**Required fix:** align district selection, distance/origin and environment rebuild. Capture each district from a fresh practice start and again through a natural transition, checking visible geometry and metadata together.

**Reject again if:** the name changes before the corresponding composition is visible, a reset preserves stale district geometry, or a labeled scene is offered as coverage without matching world evidence. Oshodi, Victoria Island and the bridge remain **UNVERIFIED as rendered district compositions** in this round.

### P0 — Canonical desktop visual delivery is a sequence of held images

**Evidence:** `desktop.webm` 32.0–35.0 s. Consecutive 0.2-second samples repeat the same score, poses and obstacle position before the street advances in a large step. This persists well beyond loading.

An independent `ffmpeg` `freezedetect=n=-50dB:d=0.24` pass over active play at 25–85 s reports 102 held-image periods, 54.44 seconds combined, with a longest completed hold of 1.8 seconds. This is an image-change detector result on this capture, not a GPU present metric or phone benchmark. The metrics corroborate the problem: natural-run render-call interval medians range roughly 633–833 ms, with p95 values around 1.3–1.7 seconds. The 25 fps video container does not establish 25 fps gameplay.

**Required fix:** diagnose this recording/render path and produce usable actual motion on a documented test surface. Then assess motion, contact, anticipation and input-to-display using appropriate measurements. Preserve this loss in the record; do not replace it with an accelerated simulation result.

**Reject again if:** active gameplay has recurring long holds, obstacles traverse most of their decision distance between visible states, or a frame-call counter is presented as physical display delivery. Physical phone acceptance remains a separate unfulfilled gate.

## Environmental art fixes needed for the commercial target

### P1 — Ground the world and establish material hierarchy

**Evidence:** `desktop-menu.png`, `desktop-0..5.png`, `portrait-menu.png`. Feet, tires, pedestrians, tree bases and arcade supports have little convincing contact shading. Awnings do not create the depth of shaded shop interiors. Windows read as dark color panels; façades, poles, planters and paving have similar matte planar treatment. The old baseline screenshot actually makes foot/road contact and asphalt variation clearer.

**Required fix:** consistent contact darkening for characters and vehicles, shaded recesses and arcade soffits, controlled directional light, and distinct responses for plaster, glass, painted metal, asphalt and water. Low-cost baked or analytic shading is acceptable; adding expensive effects is not itself success. Bevel/round the primary vehicle and architectural edges enough to catch useful light. Show the same object classes grounded in daylight, night and wet conditions.

**Reject again if:** the character, bus or street furniture still appears pasted onto a uniform ground plane, or lighting changes only recolor the whole scene.

### P1 — Replace the repeated street wall with authored district compositions

**Evidence:** Yaba in `desktop-0`, `desktop-1`, video 25–50 s; Balogun in `desktop-2`, `desktop-3`, video 55–70 s. Shops, cornices, window spacing, balcony details, awning widths, tree intervals and opposing building lines repeat with conspicuous regularity. “Fresh Daily,” “Eko Threads” and similar storefronts recur close together. Balogun adds a continuous arcade to substantially the same canyon. It reads as a quiet uniform shopping development, with very limited commerce staging.

**Required fix:** author asymmetric blocks with several genuinely different façade masses, setbacks, rooflines, corner conditions and public-space breaks. For Yaba, use mixed-use transitions and selective infrastructure cues. Give Balogun a distinct canopy/arcade rhythm, open stalls, goods, vendor/customer groupings and lateral depth outside the decision corridor. Make commercial activity visible during safe beats. Marina already has a useful structural change: keep its open side and strengthen the waterfront's horizon, shoreline, towers and public space. Do not substitute more random clutter for composition.

**Reject again if:** hiding the district label leaves the market indistinguishable from Yaba except for a repeated arch attachment, or every block presents the same bilateral silhouette and object spacing. At least three clearly distinct compositions must be verified in actual play; later districts cannot be inferred from source assets.

### P1 — Make hazards visually truthful

**Evidence:** `desktop-2.png`. Three gaps appear as flat black rectangles surrounded by yellow/black trim. There is no convincing open edge, sidewall, darkness gradient or displaced road surface. They resemble mats or painted landing pads. Green overhead bars in `desktop-1.png` are readable as separate silhouettes but visually relate closely to the striped shop palette.

**Required fix:** render gaps as actual voids or recessed channels with unmistakable near/far lips and depth cues. Align their visible boundaries with the authoritative collision footprint. Clearly distinguish jumpable barriers, overhead slide obstacles and impassable vehicles through both silhouette and material/value grouping. Keep the cue robust at the minimum anticipation distance and under night/rain exposure. The independent portrait review also shows the learning card obscuring the avatar's lower half and ground-contact region at video 26 s / `06-run-touch.png`; move or stage that instruction so it does not interfere with learning contact.

**Reject again if:** a new observer can reasonably read a fatal opening as ordinary road paint, if a nominally clear path is visually blocked, or if a required contact zone is hidden by instruction UI. Exact mesh/collider agreement and maximum-speed anticipation were not independently verified here.

### P1 — Give road, water and waterfront coherent surfaces

**Evidence:** `desktop-4.png`, `desktop-5.png`, video 75–85 s. Asphalt is an almost uniform dark field and water an almost uniform teal field. The teal surface is visible around right-hand building bases as well as the open waterfront, so some foundations appear to sit in the same water-like plane without a quay or land transition. The repeated elevated span on the left screens off much of the view while contributing little visible structural detail or activity.

**Required fix:** separate land and water boundaries explicitly. Add a credible quay/retaining edge and planted or paved building setbacks. Use restrained, correctly scaled asphalt grain, paint variation, joints and curb/drain detail. Give water horizon falloff, a readable surface response and controlled reflection/ripple cues. Design the elevated structure as a deliberate spatial feature with believable supports and a reason to occupy that part of the view.

**Reject again if:** water and paved land are ambiguous at foundations, the road reads as a flat vector fill, or a bridge/viaduct is merely repeated columns plus a slab without a composed destination or reveal.

### P1 — Make weather and time of day change the scene's light behavior

**Evidence:** `desktop-district-2.png`, `desktop-district-4.png`, `desktop-district-5.png`, video near 110 s and 125–130 s. Sunset is mostly a warmer sky/global cast. Night is a darker blue version of the same street, with no persuasive lamps or illuminated interiors establishing pools of light. Rain presents a few pale particles while the roadway looks largely dry. The requested actual waterfront sunset and rainy bridge were not rendered, because of the district mismatch.

**Required fix:** directional sunset light and shadow, readable warm/cool separation at night, local luminous surfaces with economical ground influence, and wet-surface changes that are visible without relying on particle count. Preserve coin, vehicle and hazard contrast at night. Rain should change surface response and atmosphere without veiling the route or resembling sparse snow.

**Reject again if:** the condition can only be identified from a label or global color tint, or nighttime exposure erases important hazard boundaries. Re-capture weather in the correct district.

### P1 — Make street life purposeful and visually distinct

**Evidence:** video 25–85 s, `desktop-0`, `desktop-3`, `desktop-5`. Pedestrians are sparse, similarly proportioned upright figures placed at repeated sidewalk positions. Background yellow vehicles appear parked beside shopfronts. Actual foreground vehicles change position across decoded frames, but the held-frame delivery prevents a reliable judgment of their trajectories and wheel motion. Counters saying “16 pedestrians” or “4 traffic” do not establish a lively city.

**Required fix:** a small number of well-staged behaviors: a vendor/customer exchange, walking pairs, waiting passengers, a vehicle pulling through a separate background route, and seating/community activity. Use varied silhouettes, posture and grouping, with clear separation between safe civic activity and gameplay hazards. Trees need more convincing broadleaf/palm silhouettes and asymmetric crown arrangements; the repeated faceted balls currently advertise the construction method.

**Reject again if:** life is still represented primarily by identical isolated mannequins and repeated parked buses, or every person/vehicle is just another threat. Continuous ambient behavior remains **UNVERIFIED** until usable motion is available.

## Cultural representation and composition judgment

Yellow transport, black/white curbs, fictional local business names, a dark-skinned protagonist, arcades and a waterfront give the project useful identity signals. The references also support the decision to represent modern infrastructure, commerce and public space. There is no need to make Lagos look poor or disorderly to make it specific.

The current spatial and behavioral channels are too generic: labels carry too much of the identity, shop activity is thin, infrastructure silhouettes are underdeveloped, and the same tidy street module dominates. Cultural approval cannot be inferred from Nigerian place names or this critic's nonlocal visual review. Seek Lagos-informed review after the compositions are actually visible and distinguishable. Preserve fictional branding and original assets.

## Diagnostic scores and next review gate

Scale: 1 = substantial prototype deficits; 3 = coherent functional presentation; 5 = convincing commercial presentation in the evidence reviewed. These scores are diagnostic, **not acceptance ballots**, and are not averaged to waive blockers.

| Category within this critic's scope | Score | Reason |
|---|---:|---|
| Environment composition | 2 / 5 | Clear corridor and a real Marina opening; strong modular repetition and weak authored focal points |
| Materials, light and grounding | 1 / 5 | Flat surfaces, weak contact, insufficient material/condition differentiation |
| Camera | 2 / 5 | Viable landscape starting scale; unacceptable portrait outer-lane clipping |
| Gameplay visual readability | 2 / 5 | Large bus/barrier silhouettes work; gaps, contact occlusion and recorded holds undermine the decision view |
| Cultural specificity visible in world | 2 / 5 | Useful cues, but labels and yellow vehicles carry too much; local cultural acceptance unverified |
| District and condition differentiation | 2 / 5 | Three naturally traversed district treatments observed; forced later districts false; weather largely tint/particles |
| Motion delivery in reviewed desktop capture | 1 / 5 | Repeated long held images during active play; physical-phone performance unverified |

My qualitative still-image environment preference favors the inspected Subway Surfers City images. That result must not be reported as a source-masked commercial trial, as an overall gameplay preference, or as an 80% scenario ballot result. Eko does not yet provide evidence supporting that goal.

Before the next art comparison, provide a fresh immutable build/capture manifest, fixed portrait framing, correctly rendered practice and natural-transition districts, and usable actual-motion recordings. Then show a substantive environment revision addressing grounding, asymmetry, market activity, shoreline/materials and condition lighting. Re-capture both orientations, all three lanes, jump/slide/recovery, at least three physically distinct districts, and the correct night/rain scenes. The required repeated independent rounds, unfamiliar human playtests and real-device tests remain outstanding under `COMMERCIAL_GAUNTLET_20261204.md`.

No builder source files were edited by this critic. No commits were made.
