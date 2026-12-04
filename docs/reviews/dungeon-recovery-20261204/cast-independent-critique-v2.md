# Independent cast and combat critique — v2 — 2026-12-04

## Decision

**REJECT against the requested commercial/AAA benchmark.** The selected Diablo IV reference wins the comparison for cast construction, visual finish and combat presentation. The candidate has recognizable adult fantasy roles and real authored animation mechanisms, but those limited successes do not establish commercial character quality. Its tubular anatomy, schematic faces, abrupt armor forms, stiff pose design and repeated projected silhouette overlap remain visible in both neutral evidence and the integrated game.

**Natural movement, world-space foot contact, blend smoothness and frame-accurate weapon/contact/damage synchronization remain UNVERIFIED visually.** The native recording contains only 274 delivered frames across approximately four minutes. This evidence cannot establish those subsecond motion claims on the intended M1 hardware. I do not turn that hardware limitation into a claim that every apparent jump or missing projectile is an asset defect. Equally, I do not treat it as a reason to approve motion or to dismiss the independently visible model-quality failure.

The next character iteration needs a substantive change in asset production and animation authorship. Another pass changing armor dimensions, colors, extra primitive ornaments or a few keyframe angles would not address this verdict. Contact/recovery ownership fixes are a separate integration task; they do not improve the character assets by themselves.

## Independence and scope

This is one independent model critic's review, not a human panel or a statistically controlled experiment. I did not edit implementation, launch a second renderer, or read prior critic reports. I inspected supplied local source videos, decoded chronological frames, model/pose evidence, and the exact source associated with the capture.

My initial anonymous-label preference was recorded at **2026-12-04T16:59:00.688105+00:00** in `/workspace/scratch/6b17edb570ac/critic-cast-v2/anonymous_initial_verdict.json`, before reading the source key. That record prefers **A** and explicitly recognizes A as Diablo IV and B as the candidate. This was therefore an anonymous-label comparison with recognizable sources, **not true blindness**. The initial record's SHA-256 is `a2a886b462e2b477125ecf65674c5cbc4a1b22d194c35f9566a6c2aa65ed9f15`.

Subsequent disclosure identifies A as Diablo IV source 0–6 seconds and B as candidate native-canvas source 28–34 seconds. The later key did not change the initial preference. Both use 976×564 display bounds with aspect-preserving letterboxing. A is 6.000 seconds; B actually probes as 6.461 seconds, despite the intended six-second selection. No retiming or interpolation is used to equalize that VFR boundary difference.

The capture's frozen source is under `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/frozen-source/`. I independently matched all **25** frozen file hashes against the capture receipt; results are in `/workspace/scratch/6b17edb570ac/critic-cast-v2/capture_evidence_ledger.json`. Source findings below apply to that frozen v2, not subsequent working-tree fixes. The later skeleton disposal and gold-label changes do not alter this cast verdict.

## Evidence actually inspected

### Integrated game

- **Native canvas recording:** `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/original-canvas-audio.webm`. I inspected every decoded visual frame, in chronological order, from PTS **1.708 through 241.022 seconds**: all 274 frames arranged into `/workspace/scratch/6b17edb570ac/critic-cast-v2/native-sheet-01.jpg` through `native-sheet-18.jpg`. Each panel has its exact source PTS. The individual decoded images are in `critic-cast-v2/native-frames/`; the complete timing list is `critic-cast-v2/native_frame_timestamps.json`.
- **Full browser recording:** `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/f510d42a68b41cd4d2b4dbc6a218fab7.webm`, 1440×832, 255.32 seconds. I inspected the whole duration at four-second overview sampling using all eight `critic-cast-v2/page-sheet-*.jpg` sheets. These labels identify four-second sampling buckets, not exact selected-frame PTS. I additionally inspected full-size `screen-000.png`, `screen-030.png`, `screen-090.png`, and `screen-final.png` in the capture directory. Their filename numbers are not used as exact video times.
- **Anonymous pair:** `/workspace/scratch/6b17edb570ac/gauntlet-pairs-v2/A-03.png`, `B-03.png`, `A-sequence.jpg`, `B-sequence.jpg` and `method.txt`; video metadata and hashes for `A.webm` and `B.webm`. The two-fps comparison sheets can repeat candidate pixels; those repeats are not new rendered frames.
- **Provenance and source:** capture receipt, runtime samples, frozen `public/ai-dungeon/adventure-app.js`, `adventure-contract.js`, authored manifest and GLB exports. Code and receipts support provenance or implementation findings. They are not substitutes for visible quality evidence.

This was chronological visual-frame inspection, including complete coverage of the delivered native frames. It was not a claim of uninterrupted human real-time playback or an audio audition. Native-canvas and full-browser timestamps are different timelines and are not interchanged in this report.

The native canvas is 975×563. The measured delivered-frame rate by count is approximately **1.141 fps**, with median adjacent-frame gap **750 ms**, 95th-percentile gap **2,127 ms**, and maximum gap **4,123 ms**. This is a recording-cadence measurement, not a benchmark of M1 rendering performance. The browser video's 25-fps container does not create new scene information when pixels repeat. The supplied environment uses SwiftShader; intended M1 performance and natural motion remain unavailable for this review.

### Authored character evidence

I inspected original GLB structure and hashes under `/workspace/scratch/6b17edb570ac/ai-dungeon/public/ai-dungeon/authored/`, and these actual-export visual proofs under `/workspace/scratch/6b17edb570ac/ai-dungeon/games/ai-dungeon/assets/source/evidence/v2/`:

| Evidence file | Exact clip times inspected | What it can establish |
|---|---|---|
| `blender-martial-final.png`, `blender-combat-final.png`, `blender-run-final.png` | Static authored/Blender evidence | Construction and pose appearance; no gameplay cadence |
| `pose-vanguard-Walk-sheet.jpg` | 0, .15, .30, .45, .60, .75 s | Sampled gait pose design |
| `pose-vanguard-Run-sheet.jpg` | 0, 2/30, 4/30, .20, 8/30, 10/30, 14/30, .60 s | Sampled run pose design |
| `pose-vanguard-Attack-sheet.jpg` | 0, .12, .24, .34, .48, .60, .72, .89 s | Anticipation/contact-pose/recovery staging |
| `pose-ranger-BowShoot-sheet.jpg` | 0, .12, .24, .30, 11/30, .42, .60, .89 s | Local bow draw and release staging |
| `pose-warden-Cast-sheet.jpg` | 0, .16, .32, .42, .56, .72, .90, 1.06 s | Boss gesture and support stance |

I also inspected the full-size ranger BowShoot `.24`, `.30`, `.37` and `.42` PNGs and vanguard Attack `.34` PNG. The `.37` filename represents the 11/30-second sample. `pose-review-receipt.json` and its capture script establish that these are exported assets in a neutral Three.js fixture. Rig-specific proofs cannot be blinded and were not presented as blind gameplay evidence.

### Actual commercial sources

All originals below are under `/tmp/commercial_reference_research/`; hashes appear in the appendix. Directly decoded dense samples preserve source order and use the first decoded frame at each requested seek time. The dense sheets label requested source times, not an invented interpolated timeline.

| Original | Inspected source windows | Use and limits |
|---|---|---|
| `diablo4_capstone_0s-6s.mp4` | Overview 0–5.75 s at .25 s; dense .85–1.95 s at .10 s | Primary selected benchmark; 1280×720, 60 encoded fps |
| `poe2_steam_clip.webm` | Overview 0–9 s; dense .60–1.70 s at .10 s | Cast/effect staging; 1170×658, 60 encoded fps; outdoor scene differs |
| `hades2_second_clip.webm` | Overview 0–5.75 s; dense 1.05–1.93 s at .08 s | Anticipation, arc and recovery readability; 780×438, 60 encoded fps; different drawn style and montage |
| `hades2_steam_clip.webm` | Overview 0–5 s | Idle scene only; not active-combat evidence |
| `elden_ring_combat.webm` | Overview 0–9.67 s; dense 4.0–5.1 s at .10 s | Body level change and recovery; 1280×720, 30 encoded fps; close camera favors detail |
| `dark_souls_gameplay_0.webm` | Whole 4.01-s source through supplied nine-frame montage | Broad attack staging only; 616×172 montage is inadequate for fine contact analysis |

The primary pair is not a matched encounter. Camera angle, projection, source resolution, lighting, actor count, enemy type, attack type and effect intensity differ. Diablo is darker and denser with smaller screen-space actors; the candidate is brighter and closer with fewer combatants and no HTML HUD in the canvas recording. These confounders prevent a defensible numeric or smoothness ranking. They do not erase the obvious construction and pose-quality gap visible in the neutral candidate evidence as well.

## Categorical findings

Here, PASS is limited to the named claim; PARTIAL means useful evidence exists but the full claim is unmet; FAIL identifies a visible or source-established shortfall; UNVERIFIED means evidence is inadequate to decide.

| Claim | Verdict | Basis |
|---|---|---|
| Adult overall proportions and recognizable equipment roles | **PASS, limited** | Neutral and game evidence show adult-sized warrior, archer, caster and armored boss roles. |
| Professional commercial/AAA character construction and finish | **FAIL** | Schematic anatomy, armor, faces, footwear and cloth remain evident in neutral and integrated views. |
| Differentiated silhouettes across the cast | **PARTIAL** | Shield, bow, robes, exposed bone, crown and boss scale identify roles; shared upright humanoid construction and clustered bodies weaken distinct identity. |
| Weighted walk/run and attack pose design | **FAIL at the requested bar** | Sampled poses contain movement, but upper-body stiffness and weak coordinated support/weight transfer remain. |
| World-space foot locking, planted turns, smooth locomotion | **UNVERIFIED** | Pose sheets are local samples; delivered gameplay cadence is insufficient. |
| Smooth blending, absence of snaps, interruption/recovery quality | **UNVERIFIED visually** | Subsecond transitions are mostly unsampled. Existing blend code does not establish appearance. |
| Local bowstring/arrow draw-release mechanism | **PASS, limited** | Drawn and released configurations visibly differ around 11/30–.42 s. |
| Convincing full-body archery performance | **FAIL at the requested bar** | Upright, schematic draw posture lacks convincing opposing shoulder/hip force and authored recoil/recovery. |
| Sword/bow contact and visible health/reaction synchronization | **UNVERIFIED visually; source-level integration defect** | Capture cannot measure exact contact. Frozen source schedules authority/UI and impact presentation on different clocks. |
| Differentiated enemy performance and natural movement | **PARTIAL identity; natural movement UNVERIFIED** | Roles differ, but observed pose language is insufficiently distinctive; cadence blocks continuous-motion assessment. |
| Combat spectator staging at commercial quality | **FAIL** | Repeated projected overlaps obscure bodies/weapons, while model and pose finish remain weak. |
| Objective/boss-phase orientation | **PARTIAL success** | Boss name/health, instruction text and amber danger areas are visible and useful; they do not establish bodily causality. |
| Overall parity with selected Diablo IV benchmark | **FAIL** | A wins on the observed art/presentation evidence; no motion-performance parity claim is possible. |

## What visibly fails, and where

### Character construction needs an authored replacement strategy

The vanguard has identifiable plated shoulders, shield and sword; the ranger has a recognizable longbow and narrow green/brown silhouette; the mystic's blue robe and staff read clearly in isolation. The revenant's exposed bone/asymmetry and the warden's increased size, crown and red cape are useful distinctions. I am not claiming the cast is indistinguishable.

However, the neutral proofs expose broad tubular limbs, abrupt armor blocks, simple oversized soles, schematic facial forms and limited believable garment construction. The combined effect is closer to assembled display figures than finished commercial characters. Armor highlights exist, but they do not compensate for the weak anatomy-to-equipment connection, cloth structure and functional layering. The warden often reads as an enlarged armored warrior, with limited separate bodily identity.

This persists in the game at native PTS **11.918–16.169**, **29.970–31.968**, **73.496–78.986**, **150.871–158.432**, and the final captured scene. These are not findings that require high fps. All eight GLBs contain skinned meshes and named animation clips; that technical completeness does not establish quality. Their lack of image textures is descriptive, not the reason for rejection: strong stylized art can use simple materials, but the present visible forms and surfaces do not meet this target.

Diablo's inspected 0–6-second source presents richer creature/body outlines, more integrated equipment/material construction and a stronger relation between action silhouettes and effects. The candidate can be easier to separate spatially in some brighter sparse shots, so I do not claim Diablo wins every isolated legibility metric. It wins the requested professional cast/combat presentation comparison.

### Motion poses exist, but do not yet communicate convincing weight

The Walk and Run sheets show alternating legs, knee flexion and some body displacement. Attack contains anticipation, a forward/downward weapon pose near .34 seconds and recovery, with some torso lean and knee participation. Describing these as entirely static would be inaccurate.

The problem is coordination and support. The armored torso remains unusually erect; shield-arm/elbow staging is high and stiff; hip/shoulder counter-rotation and a convincing load-bearing leg are weak in the sampled silhouettes. The strike reads mainly through the weapon-arm change, with insufficient whole-body coil, committed weight transfer and follow-through. Warden Cast raises the arms and changes the weapon pose without a sufficiently forceful base/hip brace to sell the boss's mass. These are pose-design failures visible independently of frame cadence.

The ranger has a changing string/limb and arrow-visibility mechanism at .24/.30/11/30/.42 seconds. That is a real limited success. The body remains too upright and schematic to sell the force of a drawn bow. A working string does not establish consistent hand attachment through blends, aimed projectile travel, recoil, hit contact or synchronized damage.

Repeated extended corpse-like poses are visible at native PTS **7.664**, **29.970**, **73.496**, **114.843**, **140.726**, and **159.644**. Their rigidity and repetition hurt the presented cast. With sparse frames, I cannot reliably distinguish every mid-fall sample from a settled endpoint, and therefore do not assert that these prove terminal floating bodies or failed ground contact.

### Combat composition repeatedly obscures the exchange

Projected body/weapon overlap is conspicuous at native PTS **11.918–16.169**, **29.970–31.968**, **100.243–106.861**, **150.871–158.432**, and **215.195–219.930**. Similar blue hero/caster forms and the tall boss overlap, making attack direction and the reacting actor difficult to parse. This is a screen-space staging observation, not proof of physical mesh interpenetration.

Boss text, health and amber floor warnings give useful state orientation. In the full-browser overview, particularly its **188–200-second** and **216–228-second** sampling buckets, those indicators explain vulnerability/threat more clearly than the sampled bodies do. Better continuous motion may help; it will not automatically fix silhouette occlusion or weak enemy performance identity.

The commercial secondary sources illustrate useful goals rather than alternate acceptance standards: PoE2's .60–1.70-second casting sequence stages localized buildup and travel; Hades II's 1.05–1.93-second sequence strongly articulates windup/arc/recovery; Elden Ring's 4.0–5.1-second dodge changes pelvis/torso level and returns to a support base. Their different cameras, styles and editing limit direct realism comparisons.

## Frozen-source synchronization finding — separate from asset quality

In the frozen `adventure-app.js`, `accept(s)` installs authoritative unit state and updates truth/UI at receipt. Impact presentation is scheduled separately: melee approximately **+.34 s**, bow approximately **+(11/30 + .12) s = .4867 s**, and cast approximately **+.42 s** when an attacker is attributed. Ordinary hurt intent can start from the received state before that delayed impact. Fatal handling has a separate deferral path.

The frozen `adventure-contract.js` attributes damage to an attacker only in the supported unambiguous case; multiple candidate attackers can yield no attacker and therefore zero contact delay. These paths do not provide one universal visible attack/contact/reaction/health timeline. This is a code-established integration shortfall, not a measured claim that a particular recorded arrow hit exactly .4867 seconds late.

The source also contains crossfade/reset logic, but a blend duration is not visible validation. At the delivered cadence, a .12-second projectile can fall entirely between rendered samples. Missing a projectile in this recording cannot prove that no projectile exists on suitable hardware.

Root is addressing contact/recovery ownership separately. Those fixes should be assessed on their own frozen capture; they must not be credited as character model or authored animation improvement.

## Required builder response: a materially different approach

### 1. Establish one finished hero and one boss before repeating the cast

**Replace the shared primitive-assembly approach for a representative vanguard and warden with asset-specific character authorship.** Produce deliberate silhouette/concept views, anatomically connected body construction, modeled armor/garment layers with believable thickness and attachments, readable face/head design, articulated hands and footwear, and intentionally differentiated material response. Use a production-quality authored asset or a properly licensed and vetted replacement if appropriate; this review has not identified or approved a specific external product.

Keep the actual game camera and pixel size as the primary judge, with neutral close views exposing construction. A meaningful next submission must show changed topology/form language, costume construction and deformation quality, not only more polygons, recolors, added shoulder ornaments or darker lighting. Develop a distinct boss anatomy/proportion/stance and recognizable silhouette beyond “larger hero with crown.” Preserve practical rendering budgets through measured implementation rather than stripping away the elements that establish character quality.

**Gate expansion on independent review of this two-character slice against the same Diablo reference.** Do not generate the remaining cast through the same inadequate method and call quantity progress. If the available production method cannot create this quality step, state that limitation and obtain a different asset source or art capability. Repeating small procedural edits is not a credible route to closing the demonstrated gap.

### 2. Author performance from support and whole-body action

Rebuild representative locomotion and attacks around support-foot placement, pelvis travel/rotation, chest counteraction and the equipment's mass. Include heel/toe transfer, starts, stops and turns; then tie travel speed and gait phase to the actual world movement. Show the same foot remaining planted in world space during the intended support interval.

For melee, author the load, weapon acceleration, contact shape and recovery as one body action, including shield counterbalance. For archery, establish a stable stance, opposing shoulder forces, credible draw anchor and follow-through; verify string, hands and arrow at each relevant phase and through transitions. Give the warden a distinctive heavy preparation/release/recovery language, revenants an asymmetric hostile gait/lunge, and cultists a separate channeling performance. Add authored hit reactions and varied settled death poses. This requires editing the complete performances and deformation, not nudging a few arm rotations.

### 3. Stage exchanges so the viewer can see their cause and result

Adjust combat spacing/facing and camera composition so the principal weapon path, attacker and victim remain readable from the actual spectator view. Address blue-on-blue silhouette merging and repeated boss/caster occlusion. Use directional attack trails, contact effects and reactions proportionately, with a clear local focal point. The fix should preserve a readable body rather than conceal the exchange under broad effects. Verify examples in crowded live encounters, not only an isolated animation fixture.

### 4. Complete the separate presentation-timeline repair

Keep simulation authority intact while giving each presented attack a coherent start, release/contact, reaction and displayed-health outcome. Resolve ambiguous/multiple-attacker attribution and interruptions explicitly. Demonstrate one melee hit, one bow hit, a multi-attacker exchange and a fatal hit with synchronized visible evidence. This is necessary integration work; it does not satisfy items 1–3.

### 5. Obtain evidence capable of deciding motion

Record the actual unmodified game on the intended M1 or a clearly identified acceptable hardware substitute, with the exact reviewed asset/app hashes. Supply native, uninterpolated footage with enough genuinely new frames to examine subsecond movement—normally a stable 30/60-fps recording, together with renderer/frame-delivery measurements. Include the complete live encounter and frame-resolved contact/transition windows. Preserve cadence and disclose dropped frames; do not manufacture smoothness with interpolation, selected pose replay or a 25/60-fps container of repeated pixels.

A subsequent review must separately decide model finish, weighted performance, foot contact, transitions, contact/damage timing and spectator staging. Until then, **v2 remains rejected; the visible art failures remain failures, and the hardware-blocked motion claims remain unverified.**

## SHA-256 evidence appendix

These fingerprints identify inputs, not quality approvals. Paths below are absolute. The broader scratch ledgers retain every inspected pose-file hash and all 25 frozen-source checks.

| Source path | SHA-256 |
|---|---|
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/original-canvas-audio.webm` | `1577273f7ccbc261931e3ae546545c13f8977af9ed781abf69b011d52be91001` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/f510d42a68b41cd4d2b4dbc6a218fab7.webm` | `7c00e60dc19cb7f8d1a9459bed17f9c96ac9d99f5534dbeff78b47e74192d458` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/capture-receipt.json` | `558db9e685411d6f7cba7d38e794ebc4d20c72522ec3b82c64ff7679e6a201cc` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/frozen-source/public/ai-dungeon/adventure-app.js` | `bf0e11a3a03b98cf50a1d8cd4611b2e4b0c336b991d870625f87d8c7591e0807` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/frozen-source/public/ai-dungeon/adventure-contract.js` | `e0ea2cf0fe89952fdd036639f20db59fc6e5d862805f6049f999b1203b85e3e4` |
| `/workspace/scratch/6b17edb570ac/gauntlet-pairs-v2/A.webm` | `57178fc24cf1f2b50b291a5ec1cc8353b6825568c808f3bb173273c5dfd0269e` |
| `/workspace/scratch/6b17edb570ac/gauntlet-pairs-v2/B.webm` | `2d9904a8a57a77344f96eb029c650650b263b2782e91d0eb7e58cdcb4c17a3d6` |
| `/workspace/scratch/6b17edb570ac/gauntlet-pairs-v2/A-sequence.jpg` | `f5354a3be3a35101d44b98b7a918c219c034da38f2ca6a047048f19f53a70a44` |
| `/workspace/scratch/6b17edb570ac/gauntlet-pairs-v2/B-sequence.jpg` | `84450d8b59025c9c5081f7fa1e0347cdd25356f25eb554ea25840053d8b7a609` |
| `/workspace/scratch/6b17edb570ac/gauntlet-pairs-v2/A-03.png` | `590d96af63e79fa096429ea6c9e189f4eb375f1ba0080f82e6821b2cd1fbfed7` |
| `/workspace/scratch/6b17edb570ac/gauntlet-pairs-v2/B-03.png` | `68a4dd378ffdfc955dca15f02a41e389ea3d5d9832ad4c94d9597751621de592` |
| `/workspace/scratch/6b17edb570ac/gauntlet-v2-source-key.json` | `65febc490c0bdc09f0e747d7cceee7e4c1fc919ed0ca89b72d94dd07d6409916` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/frozen-source/public/ai-dungeon/authored/vanguard.glb` | `e608df77867bcbfb31dbd5db6e6acccdef26db6e13dcbf1cf045572b53ecdeb3` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/frozen-source/public/ai-dungeon/authored/ranger.glb` | `71a86213c3bc250a84fa51a799aabc2c3ef0bae8eef000c55a25c2e1e3e9b812` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/frozen-source/public/ai-dungeon/authored/mystic.glb` | `164a0940c0aa62f27ae16e9cbee9fbfa1645c6f2c39dd02253c5cf6ef8c9b047` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/frozen-source/public/ai-dungeon/authored/warden.glb` | `9c8e6e469a6c8fa13f2374ca55cc430beb83eb3629802856dacbae6efa3f4702` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/frozen-source/public/ai-dungeon/authored/revenant.glb` | `aa221fb85042ba1c1eb8c2cedd8421069a4354df6727a7114ae2413d425bcf97` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/frozen-source/public/ai-dungeon/authored/cultist.glb` | `40e92f3cc1c0dabd3c26083d67f9debb4f028b8932d23cd3b9a9ddcd5fffac93` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/frozen-source/public/ai-dungeon/authored/ranger-longbow.glb` | `eb0d0b36a44ac1183d7462e4f7548202b89aa920a22ca8fe89990527efe849c3` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/frozen-source/public/ai-dungeon/authored/ranger-recurve.glb` | `6354af2a6831dd7f86180ec6177908fe222699444a0ad69ec68ebd13934ad792` |
| `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/frozen-source/public/ai-dungeon/authored/manifest.json` | `49b8f2d2a52f25769472ab6fc49f3df72d7f98f7dcd5592a173b289b8738338f` |
| `/workspace/scratch/6b17edb570ac/ai-dungeon/games/ai-dungeon/assets/source/evidence/v2/blender-martial-final.png` | `90d75fc6b39af0461617cfce319e9cc8dd324baaf52dfa899fa2f2c7bcdb615d` |
| `/workspace/scratch/6b17edb570ac/ai-dungeon/games/ai-dungeon/assets/source/evidence/v2/blender-combat-final.png` | `819733a638a08afd90a3600e5881331fd445c8812548d3814cef523a89d81617` |
| `/workspace/scratch/6b17edb570ac/ai-dungeon/games/ai-dungeon/assets/source/evidence/v2/blender-run-final.png` | `29a27a3c678cec5e9ffacdd2a02f7854b9b63f9842eb56373b091fa534b5f1d7` |
| `/workspace/scratch/6b17edb570ac/ai-dungeon/games/ai-dungeon/assets/source/evidence/v2/pose-vanguard-Walk-sheet.jpg` | `878969994a94f34ed9c54bec065417a3691a3467a3cac83d0fc65ae408f917d0` |
| `/workspace/scratch/6b17edb570ac/ai-dungeon/games/ai-dungeon/assets/source/evidence/v2/pose-vanguard-Run-sheet.jpg` | `419fc33ccfa8ab6c9e3e3da11d8983baf6839d728ed68114cf33bbf129fd48f2` |
| `/workspace/scratch/6b17edb570ac/ai-dungeon/games/ai-dungeon/assets/source/evidence/v2/pose-vanguard-Attack-sheet.jpg` | `fa58108bf1f8a0f7628d6e3b8ad5dae370451dd8c5cd001e5948accac93e63ca` |
| `/workspace/scratch/6b17edb570ac/ai-dungeon/games/ai-dungeon/assets/source/evidence/v2/pose-ranger-BowShoot-sheet.jpg` | `c1643db2b7a23d748516e0bc1bab43970e3bdf33047a538e06e2a7bc1690951e` |
| `/workspace/scratch/6b17edb570ac/ai-dungeon/games/ai-dungeon/assets/source/evidence/v2/pose-warden-Cast-sheet.jpg` | `8ca2e94e56935eb5368359865c7e71d93e438ad711c14e6758d109ae769109c4` |
| `/tmp/commercial_reference_research/diablo4_capstone_0s-6s.mp4` | `48df69bb8a96c3433864b567b5447a50efe85c4a6239cc1d40b2c438fe1a2a05` |
| `/tmp/commercial_reference_research/poe2_steam_clip.webm` | `e3df94aaf84f430069181d42aa3eb43c12b9b7580a64c36e83970ab85ebeae1a` |
| `/tmp/commercial_reference_research/hades2_second_clip.webm` | `cbd85f8c4f5aac1f9bbb22647e86e5938cec60525152dd2fbf9e292b7c6853d1` |
| `/tmp/commercial_reference_research/hades2_steam_clip.webm` | `b30eb5b74d8246916ef7282a991bc03f5deb573832667d8bc331cfe1db1d7370` |
| `/tmp/commercial_reference_research/elden_ring_combat.webm` | `e4065470c87589ced713febc898fd7a59afbd8b29d3b29d56ea72193a66b9647` |
| `/tmp/commercial_reference_research/dark_souls_gameplay_0.webm` | `3b4c18d9e4e8a6e5cd53ef73c325bd829a0f3338053c39f3fe620e388d0fe1f5` |
| `/workspace/scratch/6b17edb570ac/critic-cast-v2/anonymous_initial_verdict.json` | `a2a886b462e2b477125ecf65674c5cbc4a1b22d194c35f9566a6c2aa65ed9f15` |
| `/workspace/scratch/6b17edb570ac/critic-cast-v2/offline_evidence_ledger.json` | `1e4b11fcf112b39830b8d71194b8f3f94946f230950b92b1bc17f71d3f19637f` |
| `/workspace/scratch/6b17edb570ac/critic-cast-v2/capture_evidence_ledger.json` | `0fd0df2a09676bb338fec4aa41bef77940ab013db650200049b5e1c790a83003` |
| `/workspace/scratch/6b17edb570ac/critic-cast-v2/commercial_dense_ledger.json` | `0a6a0001bb09e1807d50659e68cc578e57307465db57ad0df3d487753f564db8` |
| `/workspace/scratch/6b17edb570ac/critic-cast-v2/native_frame_timestamps.json` | `f020f0d7686faf25677074abb67c0ad5991a7d080a0ea0bd946f92ad9a9410e8` |
| `/workspace/scratch/6b17edb570ac/critic-cast-v2/native_sheets_ledger.json` | `b4f5e6855c5e88e2934ae00640277eb270d477678f6cccc651b519f1ae0bee07` |
