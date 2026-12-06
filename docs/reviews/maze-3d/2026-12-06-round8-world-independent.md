# Round 8 independent world and camera review — 2026-12-06

## Identified outcome

**The locked independent preference is Round 7 (A), modestly, over Round 8 (B) for visual cohesion, immersion and overall spectator appeal. Round 8 improves functional concealment and modestly clarifies mechanism, recovery and arrival semantics. Neither capture meets the supplied commercial visual/immersion bar. There is no defensible native-motion winner and no audio verdict.**

This preference was written and SHA-256 locked before the mapping was unsealed. Identifying the versions does not alter it. The complete first verdict is preserved verbatim below, including every qualification, timestamp, commercial-comparison limit, and executable correction. In that preserved text, A means Round 7 and B means Round 8. Statements that the mapping had not been opened describe the initial review stage.

This review is not an approval of Round 8, a claim of commercial parity, a live-deployment review, or a completion sign-off. It concerns the exact captured media identified here. No runtime code was edited, no browser was launched, and no source implementation was used to revise the visual judgment.

## Verified provenance after the first verdict was locked

### Media identity

I opened the now-unsealed private mapping, independently computed SHA-256 for the original and masked files, and confirmed byte identity for all four A/B native/full-page files.

| Label | Identified capture | Media | Independently computed SHA-256 |
|---|---|---|---|
| A | Round 7 integrated | Original `gameplay-canvas-av.webm` = masked `A/native.webm` | `126b9a728fd4b8102152c14b9e43be51c00c257159b2855aeded288802b518a8` |
| A | Round 7 integrated | Original `gameplay.webm` = masked `A/page.webm` | `26d4d4e1efd6506d04122b37278d9e73eb74c2b61aa4ce3c422409db720883e8` |
| B | Round 8 integrated | Original `gameplay-canvas-av.webm` = masked `B/native.webm` | `60cbc21c98745c71d52a9ced084a305086daf09039126f2c8809ad815fd564bf` |
| B | Round 8 integrated | Original `gameplay.webm` = masked `B/page.webm` | `fb541f4fe44096a713157bd7685b10c16875cd6701dfc8c17a9a3402af319624` |

Original capture directories:

- A: `/workspace/scratch/8fc9c3a71c3f/maze-source/.worktrees/ai-maze-escape/artifacts/maze-adventure/round7-integrated-20261206`
- B: `/workspace/scratch/8fc9c3a71c3f/maze-source/.worktrees/maze-round8-render/artifacts/maze-adventure/round8-integrated-20261206`

The supplied commercial mapping identifies C/D as the Little Nightmares II forest and piano/concealment excerpts, E/F as Luigi's Mansion interaction and corridor excerpts, and G as the Portal 2 beam-to-stairs excerpt. Their branding was recognizable during review; the packet never established brand blindness. The first verdict uses C–G labels to retain its original evidence references.

### Round 8 source identity

The B capture manifest reports `sourceSha` **`72dffc1db0250eb58a975075b7a67c78e9640734`**. Independent local Git reads confirm that the detached render worktree's HEAD is this exact commit and that its tree is **`81e8764ccd13d4ef4768e7b532d1b04ee71243d3`**. Resolving the recorded commit itself produces the same tree.

The manifest records `workingTreeClean: false`, `changedSourceFiles: []`, and `sourceVerificationErrors: []`. I independently rehashed **all 112 listed source/dependency files** in that detached worktree: 112 present, 112 matching, no mismatches. Its current porcelain status contains only `?? node_modules`; `node_modules` is independently confirmed to be a symlink. This verifies the current listed bytes and current status against the capture manifest. It does not reconstruct the complete capture-time Git status.

The manifest explicitly sets `sourceInventory.completeDependencyGraph: false` and excludes the browser executable/system libraries and some dependency bytes. The 112-file match therefore supports the declared capture inventory, not a claim of a fully hashed runtime or universal reproducibility.

The parent supplied `e8d1da1da4d0819f06a9101422407204ee2af531` as a published content twin. That commit object is not present in the local repository available to this critic; resolving its tree failed. **Its content-tree equivalence and remote publication were not independently verified here and are not asserted as findings of this review.** This limitation has no effect on the verified identity of the B footage or the local captured source.

The A manifest reports source SHA `abc86e780334b6eead9842386f7417a6d9a73ee4` and `workingTreeClean: false`. I use the independently verified media hashes as A's exact review identity; I do not infer that its entire captured runtime equals the clean tree of that commit.

### Frozen judgment and retained evidence

Frozen first-verdict SHA-256: **`b885f1e723131ad23643eb0750cfcd95efa7c5a52a8912a6f6b9afbb5757363e`**. This digest was rechecked before producing this identified report. The frozen source file remains unmodified and read-only.

Evidence directory: `/workspace/scratch/8fc9c3a71c3f/round8-world-fresh-critic/`.

- `locked-masked-verdict.md` and `locked-masked-verdict.sha256`: original decision and lock.
- `analogous-actions-side-by-side.jpg`: comparable opening, cover, mechanism, doorway and arrival views.
- A/B chronological contact sheets, actual selected presentation timestamps, and original-resolution extracted PNGs.
- C–G chronological contact sheets and full-resolution selected reference frames.
- `inspect_frames.py`: extraction procedure.
- `provenance-verification.json`: independent post-unmask media/source verification results.

The judgments below come from actual decoded visual chronology and full-resolution details. **Native-rate playback, temporal smoothness and audio listening remain UNVERIFIED.** A capture manifest, source identity, and passing implementation checks do not establish beauty, immersion, or spectator appeal.

---

## Preserved first verdict — verbatim

# Locked masked first verdict — world, camera, and spectator appeal

## Decision

**I prefer A for visual cohesion, immersion, and the overall spectator view, by a modest margin. B communicates concealment, recovery, and the nominal destination somewhat more explicitly. Neither candidate meets the supplied commercial visual/immersion bar.** There is no defensible native-motion winner from this recording evidence. These are independent first preferences, made without the candidate chronology, source code, implementation claims, or other reviews.

A's advantage is a more integrated arrangement of irregular green planting, warmer architectural surfaces, brighter water/void reflections, and less distracting changes of camera distance during the first search. B's repeated hollow grass cylinders look like containers for a hiding rule. Its wider, steeper camera views often expose more of the empty level without revealing a more interesting relationship. These losses matter more to my scenic preference than B's useful additions to state legibility.

This is a relative preference within a visibly limited pair. It is not commercial approval, evidence of parity, or a claim that the user's overall goal is complete.

## Evidence and limitations

I read only the packet's `METHOD.md` and its A–G media. I did not open `media-identities.json`, a private mapping, source trees, worktrees, manifests outside the review packet, or other critics' work. No browser was launched.

I inspected decoded chronological contact sheets from the original native captures, retained original 1280 × 720 frames for close examination, and inspected analogous A/B actions side by side in `analogous-actions-side-by-side.jpg`. I also checked full-page companions, including full-resolution recovery and arrival frames, to distinguish world events from interface explanations. The extraction script selects real decoded frame indices and labels their actual presentation timestamps; it does not interpolate frames. The source-time manifests and selected full-resolution PNGs remain beside this report.

Coverage: opening 0–15 s; archive cover/search roughly 28–52 s; mechanism, threat, and recovery 52–77 s; doorway and arrival 70–99 s; sampled continuation/reset through the end. Every native decoded frame in 63–72 s was inspected for both candidates. Broader windows were sampled at one- or two-second intervals, with five-second orientation overviews. Reference sequences were inspected chronologically at 0.2–1 s intervals, plus full-resolution details from C, D, E, F, and G. This is bounded frame-sequence inspection, not an assertion that every frame of every file was watched.

A's native video has 283 decoded frames spanning 0.000–132.415 s; B has 315 spanning 0.000–140.539 s. These spans imply roughly 2.1–2.2 captured frames per second, with irregular cadence. The 25 fps full-page companions do not establish a 25 fps game render rate. **Native-rate playback, temporal smoothness, and audio listening are UNVERIFIED.** I cannot judge foot planting, acceleration curves, subtle camera easing, sound timing, or music quality with confidence from these grids. No audio verdict is offered.

All times below belong to the named source, not a universal shared clock. Page/native offsets vary enough that I matched the action visually; equal timestamps across A and B are not assumed to be the same action. C–G are recognizable commercial excerpts. This was candidate-version masking, not brand blindness. Their short duration, different camera styles, selection, and scene scope prevent a complete-game commercial preference trial. G is the supplied upscaled/padded source and has no audio.

## Category preferences

| Category | Preference | Reason and remaining limit |
|---|---|---|
| Composition and architecture | A, modest | Plant masses sit more naturally in the cutaway architecture. Both use broad empty tiled rectangles, repeated window bays and isolated wall fragments; neither establishes a convincing inhabited or abandoned place. |
| Materials and light | A, modest | A has stronger green/warm/cyan separation and more attractive reflections. Both have broad flat wall panels, smooth blue window infill, repetitive floor treatment, and little material storytelling. Capture compression limits fine texture judgments. |
| Cover as a usable hiding place | B | B surrounds most of the character's body; A can leave face and upper body conspicuously exposed. However, B's hollow cylindrical grass shape is the less credible piece of environmental dressing. |
| Physical mechanism causality | B, slight | Thin floor channels/traces in B make a possible mechanism-to-door connection more visible. Both still depend heavily on a small wheel interaction, distant gate change, and explanatory interface text. |
| Guardian/environment relationship | No meaningful winner | The mechanical guardian has an identifiable silhouette and book-like back panels near an archive, but its search mostly consists of occupying open floor and rotating near cover. Its relationship to the room is weakly dramatized. |
| Camera continuity and scenic clarity | A | B repeatedly pulls farther away and steepens the view during concealment; A holds a more intimate threat composition. Both make doorway traversal harder to read than it needs to be. |
| Discovery and arrival | B, slight | B adds a small shelter-shaped object and explicit harbour/refuge wording. A ends on a lit floor square. B still does not visually establish a harbour or a meaningfully different safe place. |
| More natural movement | Unresolved | Sparse native samples do not support an animation-quality verdict. B has a visible fade/reset; A's reset is more abrupt in captured chronology. Neither provides strong visible capture-to-recovery causality. |
| Overall immersion and spectator appeal | A, modest | A is the more cohesive scene to look at and frames the first search more effectively. B's clearer semantics do not repair the sparse world or deliver a stronger cinematic journey. |

## Timestamped findings and executable corrections

### 1. The opening introduces a set of props, not a strongly composed place

At A native 0.000–14.097 s and B 0.000–14.050 s, the viewer sees a standing character, wheel box, inscription board, wall lamps, benches, window bays and isolated cover on a floating tiled platform. A 4.849 s / B 5.004 s are closely comparable wheel views. A's irregular shrubs provide a useful low/mid-height shape; B's identical vertical grass walls look manufactured. The dominant visual structure is still the perimeter of a modular floor, with large stretches of neutral paving and a luminous or dark surrounding void.

**Correction:** author one clear opening view around a destination silhouette and a physical line from the first wheel to an obstructed route. Place the inscription where a working inhabitant would use it. Give the foreground one occluding structure, a readable middle-distance objective, and a specific background landmark. Reduce empty paving where it contributes neither suspense nor route reading. Establish whether the surroundings are water, a chasm, or a stylized board; support that choice with edges, drainage, foundations, reflections and distance cues.

### 2. The archive cover is functional but not yet believable

A 34.150–48.038 s and B 34.164–48.130 s show the same broad concealment/search situation. At full resolution, A 39.814 s exposes much of the character's face, chest and arms between foliage while the guardian is close. B 39.907 s leaves mainly the head visible inside a dense ring. B communicates “inside cover” better, but its ring has a conspicuously empty centre, nearly uniform rim, repeated diameter and unbroken vertical blade wall. It reads as a game socket placed in front of the library shelves. Neither sample shows a convincing entry opening, parted foliage, contact deformation, or a body posture that convincingly uses nearby structure. Sparse capture may omit brief movement; it does not explain the static geometry.

**Correction:** replace the cylinder with uneven overlapping clumps planted in an intelligible bed, with soil and a practical retaining edge. Provide a visible approach gap and enough lateral overlap to conceal the body from the guardian's actual sight line. Lower the character behind the foliage/bench and retain a small readable face/hat cue for the spectator. Preserve A's irregular plant silhouette while achieving B's body coverage. Show local bending or displacement at entry and exit; do not make the safe state look like a character inserted into a circular hole.

### 3. The searching guardian lacks a strong physical relationship to the room

At A 36.151–50.195 s and B 38.095–52.113 s, the guardian turns and travels close to the archive cover, but the scene provides little material evidence of what it is examining. The oversized eyes and back panels give it character at A 50.195 s; B 49.829 s makes it much smaller in a mostly empty room. The nearby shelves, inscription and framed chart are not used to create a readable search sequence. A's “hidden” character remains conspicuous to the spectator. B's cover is more effective but feels mechanically guaranteed.

**Correction:** give the search an authored sequence: stop at the inscription, inspect a displaced object or disturbed planting, lean/aim toward the correct side of cover, then visibly dismiss or redirect attention. Arrange shelves, debris and lighting so the search route makes sense. Use the room's props to explain the guardian's task and scale. Preserve a stable composition that lets the spectator read the guardian's attention relative to the character, not just its route over tiles.

### 4. B's wider search camera weakens suspense

B 48.130–52.113 s holds a much wider and steeper view than the comparable A 48.038–52.065 s. The broad shot reveals more floor and outer void while shrinking the hidden character and guardian. B then returns closer by 52.881 s. The decoded sequence supports the change in framing and its duration; it does not establish whether the transition is smoothly eased at native playback. A is preferable here because it keeps the two relevant actors visually related.

**Correction:** define room-specific shot anchors for search, interaction and traversal. Keep the guardian and hiding position together at readable scale; constrain camera distance and elevation while those two subjects are the point of attention. Resolve wall occlusion with a local wall cutaway or a modest lateral move before resorting to an entire-room pullback. Add hysteresis so a momentary collision condition cannot trigger a large compositional change and immediate return.

### 5. The wheel and opened route remain weakly connected

A 60.147–63.219 s / B 61.923–65.250 s show the character operating a small wheel at the near corner while the gate at upper left changes. At A 61.194 s / B 62.997 s, a foreground light post partly competes with the operator's silhouette. B's faint floor channels offer an improvement, but they compete with floor seams and do not form a dominant causal read in the sequence. The character, wheel and remote gate are far enough apart that the event lacks a single strong visual sentence. The “bridge” language is supplied much more forcefully by the page than by a memorable visible bridge movement.

**Correction:** expose the wheel's axle, linkage or pipe; route it visibly to a latch/bridge assembly; animate a traveling signal or pressure change and then a visibly weighted movement. Put the opening gate/bridge within the interaction shot. Move the post out of the hand/tool silhouette. Hold long enough to show the mechanism settle and reveal the traversable route. The entire cause chain should be understandable with interface text hidden.

### 6. Recovery is explained, but the physical setback is not clearly staged

A 64.929 s has the character in planting; by 65.569 s it is back at the wheel-side lantern, while the guardian remains immediately adjacent. A page 80.000 s says “Back at the lantern refuge.” B 66.366–67.042 s has the character in the grass as the guardian approaches; B 67.693 and 68.335 s are near-black frames, and 68.840 s restores the character by the wheel. B page 80.000 s explicitly says “A setback in the ruins.” This is evidence of an intentional reset presentation, not enough evidence to call the dark frames a renderer bug. It does make the state change more explicit than A's captured jump.

Neither chronology gives a satisfying visible contact/near-catch, reaction, retreat and safe restoration. The guardian remains very near the refuge afterwards (A 66.197–68.456 s; B 68.840–70.801 s), undermining the visual promise of safety.

**Correction:** show a short, readable setback before fading: guardian commitment, character reaction, consequence. Restore the character in a composition with clear separation from the guardian, which should visibly disengage or return to patrol. Retain B's explicit recovery message while avoiding a purely textual explanation for a physical event. Re-review this at true playback rate; the present samples cannot settle the fine timing.

### 7. Doorway traversal becomes a view-management problem

A 71.960–75.094 s / B 71.950–75.856 s reorient around a wall and doorway. The top-down diagonal at A 74.129 s and B 72.979 s is useful for locating the character, but it places the wall strip and threshold across the main action. B then changes the room angle again around 74.871–76.893 s. I did not establish a sustained complete disappearance of the character, so I am not claiming one. The defect is loss of a calm, continuous reading of entry direction and the next destination.

**Correction:** choose the destination-room view before crossing and carry the character through a stable screen region. Cut away the near wall section during transit. Reveal the new focal object from the doorway; do not wait until the character is inside a broad empty room. A viewer should understand both the route behind and the destination ahead without reconstructing them through several high-angle views.

### 8. Discovery is mostly named by the interface

The archive has shelves and a chart, but the conservatory/observatory sequence at A 75.094–82.954 s and B 74.871–81.903 s is dominated by repeated windows and empty floor. The page's room titles are elegant, but the spaces do not deliver a correspondingly distinct visual discovery. The large arched glazing is a useful start; the dark blue infill provides little actual view, reflection, or relation to a wider landscape.

**Correction:** give each named room one architectural or functional identity visible from entry: a collapsed telescope/orrery, planting racks and irrigation, a water-level chamber, a worktable aligned with a celestial sight line. Use controlled density, wear and displaced objects to support that identity. Change the lighting hierarchy and room silhouette along with the prop set. A room name should confirm what the spectator has just seen.

### 9. Arrival is an improvement in B, but still a low-payoff ending

A 84.070–90.059 s places the character on a lit white floor square. B 82.929–91.181 s adds a small timber canopy/partition around that location. A page 98–104 s calls this “A way home”; B page 96–104 s calls it “Safe at the harbour.” The latter is a more specific promise and the canopy provides a small physical destination. Yet the character is still standing against the same windowed wall on a corner of the same platform. There is no clear harbour view, inhabited refuge, changed weather/light, arrival interaction, or visual release from the maze. The long held view makes the limited payoff conspicuous. Both then reset to another start-like arrangement (A native 91.147 s; B 91.875 s).

**Correction:** stage the last crossing as a reveal: compress the route, show the shelter beyond it, cross an unmistakable boundary, and open to a distinct vista or warm interior. Add an arrival action such as setting down the pack, opening a refuge door, or responding to a visible welcome signal. Use the camera to land on a composition with a clear destination and emotional change. A text label and a small canopy do not establish a harbour.

## Commercial comparison by relevant situation

| Situation | Reference evidence | What the candidates have not matched | Comparability limit |
|---|---|---|---|
| Opening atmosphere and traversal | C 0.000–6.000 s; full frame 1.000 s | A luminous object, low character silhouette, grass, trunks and layered blue depth create a specific place and a strong light hierarchy. A/B's warm lamps are pleasant, but their many equally weighted wall fragments and open paving create less discovery or scale. | C is a short side-view forest scene, not an overhead procedural room. Its exact camera cannot simply be copied. The standard of coherent visual hierarchy still applies. |
| Concealment and threat embedded in a room | D 0.000–4.000 s; full frame 3.600 s | Furniture creates real occlusion and a spatial relationship to the threatening figure. The piano, chair, draped objects, floor wear, head turn and light belong to one dramatic situation. A/B's search lacks comparable physical context. | D's close authored framing and huge figure make concealment more theatrical. It does not prove that A/B should use the same scale or horror tone. |
| Readable interaction amid activity | E 0.016–2.402 s; full frame 0.400 s | Even with several characters, effect direction, light, body orientation and reactions communicate who affects whom. Both candidates need an equally legible cause-to-response chain around wheel use and setbacks. | E is an action scene; its large flashes and UI would be excessive for this quieter game. The reference is readable causality, not copied spectacle. |
| Corridor discovery and environmental specificity | F 0.000–1.802 s; full frame 1.201 s | Wall decoration, layered stone, hanging lights, luggage cart and a corridor reveal create a recognizable function and depth while preserving the character path. The candidates' window/panel repetition and empty conservatory do less with more screen area. | F is a very short authored corridor shot with a different camera. It is not a complete traversal benchmark. |
| Physical mechanism and opened route | G 0.000–11.011 s; full frames 4.004 and 9.009 s | The visible beam, cube, receiver, changed route indicators, and deployed platforms form a traceable physical chain. B's floor channels are a useful small step, but neither A/B gives this level of “I saw why the route opened.” | First-person framing, different mechanics and padded/upscaled source; no audio. Compare visual causality and route staging, not raw image sharpness. |

The commercial excerpts do not require photorealism. They establish a higher standard of intentional composition, physical relationships, material specificity and environmental narrative. Lower polygon count or an overhead camera is not itself the problem. The candidate gap is that too much of the player's journey is told by interface text while the world remains a series of sparse, similar platforms.

## What would change this verdict

A stronger candidate would combine A's more cohesive planting/lighting and steadier threat framing with B's better body concealment, explicit recovery state, visible mechanism traces, and identifiable refuge object, then substantially improve the architecture, causal staging and final reveal. Asset replacement alone would not clear the bar.

A re-review should use the same ordinary opening → discovery → cover → mechanism → setback → doorway → arrival sequence, with the interface both shown and hidden, plus actual native-rate playback and audio observation. Preserve any resets, camera excursions, occlusions and failed encounters. Demonstrate a visually readable causal chain and a genuinely distinct arrival before claiming commercial-level immersion. **Current decision: no commercial pass; no approval of completion.**
