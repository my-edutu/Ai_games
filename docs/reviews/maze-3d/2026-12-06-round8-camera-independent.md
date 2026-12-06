# Round 8 — independent camera review

Date: 2026-12-06. Reviewer: fresh independent camera critic, who did not implement the game or camera revision.

## Disposition

**Carry the camera-only revision B forward as a better starting point for the doorway handoff. Cinematic acceptance remains withheld.**

The pre-unsealing preference is B over A, with moderate confidence for the reviewed crossing and low confidence for a global camera ranking. B improves the visible approach and early turn, but a wall cap still intersects the traveler later in the passage. Both versions have similar limitations in post-crossing composition, anticipatory direction, and spectator emphasis. The selected commercial references demonstrate more purposeful subject–destination relationships in their respective situations.

The technical audit below supports the narrow recorded diagnostics and explains why they do not contradict the visible remaining body overlap. It does not upgrade the locked visual judgment. No runtime change, browser launch, test run, benchmark, commit, or performance probe was performed by this reviewer.

## Review separation and immutable lock

The first review used only `round8-camera-blind-review/method.json`, the A/B native and full-page recordings and chronologies, and C/D reference excerpts. Actual decoded chronological sequences and selected 1280×720 frames were viewed. Native-rate playback and audio listening were not perceived or claimed.

The verdict was written and made read-only before the root agent disclosed the version mapping or metrics:

- File: `/workspace/scratch/8fc9c3a71c3f/round8-camera-critic/locked-masked-verdict.md`
- SHA-256: `b11d389ad6567747700ea06b31ee836effdbd7c55c01e4ec16368e47b6011700`

That hash was sent to the root agent before unsealing. It was independently rechecked after source inspection and is unchanged. The complete original verdict is preserved verbatim at the end of this report so the review remains intelligible if scratch-derived sheets are unavailable later.

## Unsealed provenance and identity checks

The unsealed mapping identifies A as Round 7 integrated and B as the camera-only clearance revision over the same Round 7 art. C is the Luigi DLC corridor-turn excerpt and D the Little Nightmares II Gamescom forest excerpt. Their likely identities had already been recognized and disclosed in the locked verdict. Official-source attribution was provided by the packet/root provenance; this critic did not separately verify publisher web pages.

| Item | Identity / verification |
|---|---|
| A artifact | `artifacts/maze-adventure/round7-integrated-20261206` in the main `ai-maze-escape` worktree |
| A manifest SHA-256 | `985e0f8250fbf35a215296c5e2b9bdc6b975957b56c8e7c76a394537516e2e80` |
| A native SHA-256 | `126b9a728fd4b8102152c14b9e43be51c00c257159b2855aeded288802b518a8` |
| B artifact | `artifacts/maze-adventure/round8-camera-20261206` in the frozen `maze-camera-round8` worktree |
| B manifest SHA-256 | `040bafedfd0c043e34f929003e43861e64b49192f329a08b7ddc01fc60103951` |
| B native SHA-256 | `ce779cd1a41e4c4a5861341c341ca2a99500fd93d9c8867af935614e3e5c48c8` |
| C excerpt SHA-256 | `3d342dcc0991fffb8cecfab553a68b20fe00226e2386eb95bc5cf366d1e801c4` |
| D excerpt SHA-256 | `9040fa4d8a0a6acf53d8771cf91157f95eb04c91f8373da81dd421928a2d82be` |

The two manifest hashes match the unsealed mapping. The A/B native packet copies and physical artifact recordings match their listed hashes. Both full-page packet copies match their artifact counterparts. Both C/D packet copies and mapped source excerpts match the listed hashes.

The manifest source inventories differ only for `public/ai-maze-escape/adventure-scene.js` and `public/ai-maze-escape/adventure-motion.mjs` among the 112 listed files. Both manifests use seed `resonance-first-light`, chapter `adventure`, and viewport 1280×720. This is consistent with the stated camera-only isolation. The inventory expressly does not cover the complete dependency graph or browser/system libraries, so it is not proof of an identical complete execution environment.

I inspected the frozen B source under `/workspace/scratch/8fc9c3a71c3f/maze-source/.worktrees/maze-camera-round8`, and verified that the scene, motion, and world module bytes still match B's manifest. I did not review the separate pending Round 8 acting/world/refuge/checkpoint changes in the main worktree.

## Independent check of the limited measurements

These are counts recomputed from retained manifest records, not new runtime observations.

| Recorded property | A | B | Meaning and limit |
|---|---:|---:|---|
| Retained render records / distinct recorded `render.frames` values | 161 / 161 | 118 / 118 | Each retained observation has a distinct frame counter; these records do not establish coverage of every draw. |
| `explorerStructuralSightlineBlocked === true` | 3 | 0 | Reported structural-ray flags. The changed source/instrumentation is not established identical across A/B, so the counts are context rather than a controlled rate comparison. |
| B `cameraOcclusionSamples` containing a positive value | Not compared | 0 of 118 | All 118 B records contain this three-element field. See the aggregation and future-slot caveat below. |
| Active guardian projected bounds outside the `inFrame` gate | 0 of 78 | 0 of 44 | No sampled guardian bounding-box crop under the configured gate. This does not establish visible, unobscured guardian pixels. |
| Explorer projected bounds reported outside the gate | 0 of 161 | 0 of 118 | The explorer's projected bounds fit on screen in these observations. This does not establish occlusion clearance. |

A and B requested and elapsed recording durations differ; browser scheduling and coalesced poses also differ. These tables must not be converted to a camera speed, smoothness, per-second failure-rate improvement, or equal-motion comparison. The pre-unsealing visual preference was based on equivalent visible action phases, with these limitations already disclosed.

The B assertion that there are zero retained torso-ray flags and zero cropped guardian bounds is supported as narrowly stated. “The entire body is clear throughout the crossing,” “every rendered frame is clear,” and “the camera is smooth/cinematic” are not supported by these measurements.

## Why the wall overlap passes the current check

### The structural visibility probe samples one height

In the frozen B `adventure-scene.js`, `bodyOcclusionCount` sets the probe height to `box.min.y + (box.max.y - box.min.y) * .62`. It then tests three lateral offsets, `[-.24, 0, .24]`, through `world.viewBlocked`.

Using the actual animated bounds is better grounded than an unrelated fixed world height, particularly for a crouched character. However, all three rays share one vertical level. They leave feet, shins, head extremities, silhouette edges, and parts of the backpack outside the explicit probe set. The lateral span is also a fixed world-space choice rather than samples covering the body's entire actual silhouette. A clear torso-level probe can coexist with a wall covering a meaningful portion of the rendered body.

The visible B evidence is precisely that class of limitation: in original-derived frames `B/frame-018.jpg` and `B/frame-019.jpg`, the wall cap intersects the traveler; in `B/frame-020.jpg`, the body has become fully readable again. Those frame labels are approximate resampled selection times, not exact record-to-video timestamp matches. I am not asserting that either particular image is paired to a particular zero-flag record. The source establishes the coverage limitation independently of that exact correspondence.

### The telemetry tuple is not three body-height samples

`cameraOcclusionSamples` is generated by `obstruction(fitted, false)`. Its entries aggregate current explorer blocked rays, active guardian blocked rays, and an anticipated-explorer slot. Because diagnostics call with `anticipate=false`, the third entry is zero by construction in the recorded diagnostic.

The earlier camera search can evaluate the upcoming witnessed route point with `anticipate=true`. That is useful behavior, but the stored third zero does not demonstrate a recorded future-body clearance observation. Reporting should distinguish current coverage, anticipated coverage, and an untested field rather than allowing the tuple name or zero value to imply all were independently checked.

### Bounds fitting is a separate condition

`measureBody` unions articulated physical-part bounds. `projectBody` projects their box corners and tests a safe screen region. `fitObservedCamera` likewise solves a distance for bounds at a chosen bearing/pitch. These checks concern cropping and composition inside the frame. They do not compare the body's depth against foreground geometry.

`world.viewBlocked` uses segment–slab tests against registered structural and door solids. It is not a full rendered-pixel visibility check across every decorative or vegetation surface. Its scope should remain explicit, especially when discussing a game that intentionally uses plant cover.

The current implementation raises pitch to seek clearer structural rays and can perform a final immediate correction before drawing. The code supplies a plausible reason for the earlier reveal observed in B. It does not establish that the resulting pitch change feels smooth, restrained, or dramatically motivated. Those remain perceptual questions requiring suitable motion evidence.

A technical clarification after source inspection: the fit uses a fixed horizontal bearing, `{x:7, z:12.2}`. The locked review's references to an apparent swing or orbit describe the changing picture and reacquisition burden; they are not evidence of measured yaw oscillation. The next implementation review should examine pitch, target movement, and distance through the handoff, rather than presuming that a variable yaw controller exists.

## Required follow-up before camera acceptance

| Priority | Correction / evidence | Acceptance question | Owner |
|---|---|---|---|
| 1 | Extend actual-body visibility sampling over meaningful lower, middle, and upper body locations, with lateral coverage appropriate to the animated body. Keep structural/door coverage distinct from intentional plant concealment. | Does the native crossing preserve readable head/torso and foot/ground contact through the wall, including the remaining B overlap? | Root camera implementer, followed by fresh visual critic |
| 1 | Stage the approach, threshold, and receiving floor as one continuous relationship. Hold a safe view until the body clears the near wall. | Can a viewer follow the crossing without losing or reacquiring the traveler? | Root camera implementer |
| 2 | Review the visual consequence of stronger clearance samples. Avoid obtaining a zero probe count solely by climbing to an excessive top-down view or pulling too far away. Compare a modest offset or localized occlusion treatment if the geometry demands it. | Is the body clear while the shot remains intimate and spatially intelligible? | Root camera implementer and independent critic |
| 2 | Maintain a stable scene axis through short passages and give useful lead space to the next disclosed destination. | Does camera movement explain the route, and does the next meaningful feature gain emphasis before arrival? | Root camera implementer |
| 2 | Distinguish current and anticipated visibility in telemetry, including whether a slot was evaluated. Keep screen-cropping diagnostics separate. | Can each metric be read without implying coverage it does not have? | Root camera implementer |
| 3 | Present native chronological evidence for the revised transition and its reversal, including a pause/aborted crossing, with comparable ordinary-run context. | Does the revised camera preserve subject continuity and feel stable under the tested actions? | Root capture owner and fresh independent critic |

Stronger metrics are an aid to finding failures. They are not a basis for altering this locked aesthetic verdict. The next visual review must inspect the resulting ordinary recording, including the possible cost of a steeper camera angle or more distant framing.

## Remaining limitations

Native-rate perceived smoothness, latency, animation continuity, sound, and audio synchronization remain unverified by this critic. The review does not establish behavior across other seeds, viewport sizes, player-driven input, reversals, or every possible room boundary. Reference C supplies a useful perpendicular destination reveal; D supplies useful open-stage movement and subject-isolation lessons. Neither is an exactly matched occlusion experiment, and their production art cannot be separated from camera impression using these clips.

The root agent's planned body-height correction and any current main-worktree integration require separate evidence. They are outside the version judged here.

---

## Preserved pre-unsealing verdict — verbatim

# Locked masked camera verdict — Round 8

## Decision

**I prefer B over A for the reviewed doorway transition. Confidence: moderate for this local preference; low for a global ranking of the two camera systems. Neither recording demonstrates a camera experience I would accept as matching the commercial reference craft.**

B materially improves the continuity of the traveler approaching and entering the doorway. It does not yet demonstrate full-body protection throughout that passage, consistently anticipatory composition, or a sufficiently compelling spectator camera. Outside that crossing the variants look broadly similar in the selected material. The visual benefit is real in this packet, but it is narrower than a general claim that the camera is now cinematic.

This judgment is locked before provenance, source, prior reviews, history, or external measurements. I have not inspected them. I did not build the game, launch a browser, edit the runtime, run a performance probe, or inspect any private mapping.

## What I actually examined

- Read only `round8-camera-blind-review/method.json` and the media under its A/B/C/D directories before forming this verdict.
- Viewed both supplied 2 Hz crossing chronologies.
- Decoded the original A and B native recordings over source selections approximately 70–85 seconds at 4 samples per second; viewed the complete chronological contact sheets and selected original-resolution 1280×720 frames.
- Viewed full-resolution A selections `A/frame-013.jpg` and `A/frame-018.jpg`, and B selections `B/frame-016.jpg`, `B/frame-018.jpg`, `B/frame-019.jpg`, and `B/frame-020.jpg`, among the chronology evidence. These derived filenames are in `round8-camera-critic/`.
- Examined wider native and full-page recording context through sparse chronological overview selections at approximately 10-second intervals. Also viewed full-resolution page selections `A-page-overview/frame-009.jpg` and `B-page-overview/frame-009.jpg`.
- Decoded all of C's approximately two-second excerpt at 4 Hz and D's approximately 6.5-second excerpt at 2 Hz, viewed their chronological sheets, and viewed first and last selected frames at the original 1280×720 size.
- Probed the media streams only to understand resolution, audio presence, and excerpt duration. I did not treat codec rate metadata as a runtime performance measurement.

The derived sheets are navigation aids. Their labels are approximate resampling selection times, not promises of exact native source-frame timestamps. Consecutive selections often repeat the same visible source pose. I did **not** perceive native-rate video playback or listen to audio. These are visual sequence and still-frame judgments.

## Recognition and comparison limits

C is recognizable to me as Luigi's Mansion imagery: Luigi, vacuum equipment, and the distinctive multiplayer presentation. D is recognizable to me as Little Nightmares II imagery: a paper-bag-headed child in the forest. I did not consult provenance or the web to verify the titles. Consequently the reference comparison is not blind to likely commercial identity, production values, or my familiarity with their visual language. A/B remain version-masked to me.

C is a short lateral approach to a perpendicular hallway, with a visible figure down that hallway. This is useful for judging a destination reveal and continuity of direction. It is not a matched passage through the maze game's same wall geometry or the same camera orbit.

D shows recovery from the vicinity of a television and movement across an open forest stage. It is useful for judging subject isolation, movement space, environmental scale, and restrained reframing. It does not test doorway occlusion or a room-to-room handoff. C and D also have different art, animation, lighting, scene density, and interaction design. I cannot attribute their full perceptual advantage to camera code.

## Criteria

| Criterion | A | B | My judgment |
|---|---|---|---|
| Body visibility | The traveler disappears behind the entrance structure while the old room remains the dominant image. | The approach and initial turn retain a readable traveler. A later wall cap still cuts across the body. | B wins this sampled passage, with a remaining failure. |
| Spatial comprehension | The missing subject weakens the connection between the old room and the new floor area. The later elevated view asks the viewer to reacquire the traveler. | The earlier angle change keeps the entry, traveler, and a portion of the receiving space legible together. | B is easier to follow locally. Both spend too much composition on structural boundaries and void. |
| Anticipatory framing | The passage is poorly prepared while the traveler is concealed. | More of the crossing is prepared before the traveler has fully cleared the structure. | B is better, but neither consistently makes the next meaningful destination visually evident. |
| Stability | The selected sequence contains substantial angle changes and repeated captured poses. | The selected sequence also contains substantial angle changes and repeated captured poses. | No defensible native smoothness winner. B has better continuity of subject; temporal stability remains unverified. |
| Immersion | Attractive lighting supports the miniature setting, but the elevated geometry-heavy views often feel like observing a level model. | The same strength and limitation, with less loss of the protagonist during the key approach. | Slight B advantage. Both remain well below the references' sense of a situated dramatic scene in the selected passages. |
| Spectator interest | Losing the traveler while a creature remains in view is confusing without a clearly staged dramatic reason. | Keeping the traveler and passage legible better maintains attention. | B wins narrowly; the broader camera still feels mainly functional and reactive. |

## Evidence behind the preference

### 1. A loses the protagonist at precisely the moment the viewer needs continuity

In A's selected images approximately 72.625–74.125 seconds, the doorway/near wall blocks the traveler. A full-resolution selection at approximately 73.125 seconds shows the old chamber and creature prominently, while the protagonist is not visibly readable. This is a poor trade during a navigation handoff: the viewer knows that a doorway exists, but cannot follow the body through it or confidently connect the movement to the next room.

Those selections are not an exact measurement of an uninterrupted invisible-time interval. The packet explicitly warns about scheduling/coalescing differences, and repeated selections are not independent motion samples. The concrete evidence is that several shown source poses retain a composition that completely loses the subject during this beat.

A subsequently reveals the traveler on the other side from a markedly more elevated and differently oriented composition (`A/frame-018.jpg`, approximately 74.375 seconds). The traveler is visible again, but this feels like reacquisition. A pleasant still of the receiving room does not repair the missing visual handoff.

### 2. B's earlier change of angle gives the action a readable connective shot

B's approach selections keep the traveler at the entrance, and `B/frame-016.jpg` at approximately 73.875 seconds shows the full body near the sill with the receiving room visible beyond. This makes the person's intended route and relation to the door easier to understand. The camera is doing useful work before the crossing has finished.

This is an action-based comparison, not a claim that A and B show identical simulation poses at the same recording timestamp. Their source-time positions differ. The repeated pattern across the approach/crossing/post-crossing phases supports the preference, while the scheduling difference limits causal certainty and the size of the claimed gain.

### 3. B still fails complete body protection

In `B/frame-018.jpg` and `B/frame-019.jpg` at approximately 74.375–74.625 seconds, the near wall cap intersects the traveler. Much of the right side/lower-body read is obscured; the visible head and remaining silhouette prevent the complete disappearance seen in A, but the contact of the feet with the threshold is not cleanly maintained.

`B/frame-020.jpg` then restores a clearly visible body in the receiving room. That is an improvement over A's earlier disappearance, and a remaining correction to make. I would not accept a statement that B keeps the entire avatar clear throughout the crossing on the basis of these recordings.

### 4. The post-crossing sequence is mainly a tie

The approximately 76–85-second chronologies settle into similar elevated tracking as the traveler follows the wall and reaches the terminal platform. The subject is usually visible. The room's outer edges, broad floor areas, rail-like walls, and blue void occupy much of the frame. This explains the physical layout, but often has weak dramatic hierarchy: the viewer sees a model of a place more readily than a person encountering a destination.

Near the final platform, the camera gives ample context but little evident increase in emphasis on the actionable endpoint. The relationship of the route to the destination can be read, yet the culmination has little distinctive composition compared with ordinary travel. The full-page text helps explain the objective. It does not establish that the camera alone has staged that objective clearly.

The wider sparse samples show the two versions using much the same visual vocabulary. I have no evidence from those samples for a large global improvement in tension, discovery, or character intimacy. Occasional plant concealment during the cover beat may be intentional gameplay staging; I have not counted it as automatically equivalent to the unhelpful doorway disappearance.

## What the reference shots do better

### C: reveal the next space while preserving the traveler

Across C's selected sequence, the character retains a clear, substantial silhouette and a readable ground relationship while the perpendicular hall grows into the composition. By the later selected frame, the near character, hall opening, and distant figure form an immediately comprehensible relationship. The viewer does not need to search for the protagonist after the camera reframes.

The relevant lesson is to maintain a continuous subject–threshold–destination relationship. Copying C's lens or height would not automatically work in the maze's geometry. Its visible corridor is also lit and populated to support the camera. The short excerpt does not prove the whole game's camera is flawless, and it does not show the same traversal as A/B.

### D: use space to create expectation

D preserves a readable silhouette and a stable sense of the movement plane as the child becomes upright and moves away from the television. Dark foreground and distant trees create depth without surrounding the character with competing diagram-like boundaries. The room in front of the movement invites attention. The scene feels large relative to the child while the child remains the point of the shot.

D is especially useful because its character is also relatively small: simply making the maze protagonist larger is not the whole solution. Subject/background separation, directional space, and selective environmental information matter. However, D's art, lighting, and open stage do much of this work, and this excerpt provides no direct evidence about doorway handling.

**Both references offer stronger shot purpose in their respective selected situations than either A or B. This is a qualified qualitative comparison of shown compositions, not a controlled ranking of entire camera systems.**

## Corrections I would ask for, before seeing code

1. **Finish the doorway handoff.** Preserve a readable head, torso, and foot/ground contact through the near wall. Keep B's early preparation, then hold a safe angle until the body has cleared the structure. If the geometry makes a clear view impossible, use a deliberate minimal occlusion treatment or a modest offset instead of accepting wall intersection. Validate that treatment in motion before choosing it.
2. **Frame the transition as one relationship.** During approach, include the traveler, the threshold, and enough receiving floor to understand the route. Avoid a late swing that presents a new room only after the character is lost. Avoid overcorrecting into a steep view whose dominant features are the wall top and empty floor.
3. **Give the next destination a visual role.** Let the camera's lead space and composition indicate a plausible exit or meaningful object before arrival. At a resolved endpoint, give the destination and character a more purposeful composition than the same travel view.
4. **Reduce unnecessary orientation work.** Favor a stable scene axis through short passages and let translation perform more of the tracking. Any orbit should have a readable spatial reason. This is a proposal based on the selected angle changes, not a claim that I have measured current angular velocity.
5. **Improve spectator hierarchy.** When threat, traveler, and exit matter together, compose those relationships clearly. When there is no immediate threat, let exploration reveal a specific feature instead of continually presenting large neutral floor areas and exposed level edges.

I would carry B forward as the better starting point for these corrections. I would not describe it as a finished cinematic solution or accept it solely because a geometric or timing check passes.

## Still unverified

- Native-rate perceived motion, frame pacing, animation continuity, camera judder, and input-to-camera latency.
- Audio playback, music, spatial sound, synchronization, or how sound changes the dramatic reading.
- Exact onset/duration of occlusion, exact native timestamps of the resampled selections, and exact causal attribution of every A/B difference.
- Behavior at other doorway orientations, reversals, aborted crossings, rapid turns, alternative seeds, viewport sizes, or non-autonomous interaction.
- Whether the selected reference passages are representative of their games, or whether the maze can reproduce their lessons under its own art and gameplay constraints.
- Any source implementation, internal acceptance metric, prior review result, or provenance assertion beyond the supplied method description.

## Lock

This file records the pre-unsealing judgment. Subsequent provenance or technical analysis must be written separately and must not rewrite or silently upgrade this verdict.

Locked UTC: 2026-12-06T05:08:42.649200+00:00


---

Additive audit completed UTC: 2026-12-06T05:12:12.699086+00:00
