# Independent visual and motion verdict · Round 01

**A is the more professional, spatially convincing and immersive image. Its visible encounter is more likely to engage a viewer. B fails the requested visual standard in this capture. A also has the stronger displayed motion. A fair blind benchmark and a matched, continuous motion comparison remain unverified.**

A’s timber wall fills the near left of the image. The two differently dressed people have distinct silhouettes and occupy the same trampled path. Their poses point attention toward each other. Branches, snow-covered rocks and progressively softer trees establish several distances. B clearly locates a group inside a courtyard with infected massing outside, but repeated silhouettes, uniformly lit surfaces and visible breaks between people and effects undermine the encounter.

| Judgment | Result |
| --- | --- |
| Displayed stills, visual preference | A |
| B’s visible image quality against the requested standard | Fail |
| B’s motion as delivered | Fail |
| Matched, source-blind benchmark | Unverified |
| Displayed clips, visible motion preference | A |
| Matched, continuous A-versus-B motion | Unverified |
| Game frame rate on intended hardware | Unverified |

All three stills are 1280 × 720. A shows a close snowy, foggy encounter near a dwelling. B shows an elevated clear-dawn encounter with a larger crowd, the refuge HUD and software WebGL rendering. Framing, weather, illumination, population and overlay treatment differ. A includes a 6.006-second edited montage at about 29.97 fps. B provides a 55.92-second recording of one courtyard sequence at a nominal 25 fps. The engagement judgment concerns the visible encounter. The review provides no player retention or input measurements.

## Recorded motion

**Candidate A.** In the snowy shot at 1.001–1.635 s, the survivor raises the tool, closes the gap, rotates through contact at about 1.268–1.335 s, and follows through. The other figure recoils along the apparent path of contact. Both bodies remain legible against stable wall and tree landmarks. This shot contains 20 frames. All 19 within-shot adjacent pairs show substantial visual changes by the criterion below. Most of the feet remain outside the frame. The montage cuts away at 1.668 s, which limits conclusions about sustained locomotion and camera behavior.

**Candidate B.** The 55.92-second video contains 1,398 frames at a nominal 25 fps. Of 1,397 adjacent pairs, 49 changed more than 10% of a central sample by at least six levels of 8-bit luma. The final substantial change occurs at 48.56 s. Timestamped views confirm that the combat poses visibly hold from 41.52 to 48.56 s, then hold again to the end. This evidence applies to delivered playback. It does not identify the contribution of the application, software renderer or recorder.

The measurement used FFmpeg to decode the whole clip, scaled luma to 256 × 144 and sampled x = 35–234, y = 32–125 inclusive. For reference, 157 of 179 adjacent pairs in the full A montage met the same criterion, including cuts. These counts describe delivered images, and editing and camera motion contribute to them. Full-size decoded B frames and the decoded A sequence provided the character, effect and camera observations. Coordinates refer to the 1280 × 720 viewport, measured from its top left.

## Blockers

### 1. Combat freezes in the delivered recording

**Critical · Whole viewport · 0.00–2.12, 38.64–55.92 s**

The first frame is white, followed by a HUD-only frame and an untextured courtyard. Textured surfaces appear together at 2.12 s. Later, the figures and firing effects hold their poses from 41.52 to 48.56 s and again from 48.56 s to the 55.92 s end. The nominal 25 fps stream does not deliver continuous observable motion.

Ready the visible environment before opening the capture. Profile simulation, drawing and capture separately on the intended device. Record a continuous movement and combat pass at the target frame-rate budget and verify the delivered video for repeated poses and long frame intervals.

### 2. Locomotion lacks a planted stance and convincing weight

**Critical · Teal survivor in the front center and two actors behind · 2.92–6.28 s**

The front actor changes from a nearly straight support leg to deeply flexed, crossing legs while remaining beside the same wall tip. The trunk stays upright and travels little over the floor. The dark shoes lack a readable contact patch, ankle roll or transfer of body weight. This reads as stepping on a treadmill. The sparse frames cannot establish a world-space slip distance or prove a vertical gap beneath a sole.

Couple stride length and phase to measured travel, blend into a genuine idle at low speed, lock the planted foot in world space, and shift the pelvis over the supporting leg. Add a local sole shadow and verify a stop, turn, and restart with the feet visible against a fixed ground mark.

### 3. The weapon, hands, muzzle flash and tracer disagree

**Critical · Foreground shooter and right-hand street · 19.92, 24.12, 29.60 and 34.40 s**

At 24.12 s the yellow flash is at the base of the neck around (464, 512). The black barrel ends around (599, 441), and the bright line leaves the neck at a shallower angle than the barrel. At 34.40 s the barrel points nearly horizontally right, the line runs steeply down-right, and the extended second hand is empty below the weapon. A firing exchange loses its source and intended direction.

Give the held item one authored grip pair and one muzzle transform. Pose the torso into the aim, constrain both hands, and derive the flash and tracer endpoints from the displayed muzzle and resolved aim. Show a short recovery and a readable target response. Compare the same firing frame from front, side, and rear.

### 4. The follow camera loses the foreground actor at cover

**Major · Near end of the diagonal wall, then lower edge · 7.08–12.12 s**

The near wall hides the lower body at 7.08 s. At 8.36 s the wall end cuts through the silhouette. At 10.20 s the actor fills the bottom edge, and around 11.16–12.12 s little more than a head is intermittently visible there. The broadly coherent pan around the courtyard gives no settled view of that actor and the approaching threat together. The images establish screen overlap, while the exact collision path remains uncertain.

Follow the upper torso with a damped target, reserve space toward the threat, and slide the camera or locally fade an obstructing wall before it masks the actor. Check the actual walk path through the opening against actor radius and wall endpoints. Play the entry once with the full body and nearest threat in frame.

### 5. An approaching crowd reads as repeated mannequins

**Major · Right street row and center background · 23.04–30.20 and 38.64–48.56 s**

The crowd does advance on the refuge. The nearest figures share the same grey outfit, proportions, slightly bent knees, hanging arms and broadly forward-facing torsos. Several overlap in pairs, and their head, chest and arms give little indication of the particular survivor each is pursuing. A target vector for each figure cannot be recovered from this view.

Author distinct silhouettes and gait families, vary spacing and step phase, and show gaze, torso turn, approach, and recoil directed toward a particular actor or obstacle. Stage one readable close encounter before asking the background crowd to carry the visual threat.

### 6. The district repeats the same facade and surface treatment

**Major · Building fronts across the frame, refuge furniture and roofline · Both B stills and 24.12–41.52 s**

Continuous brown vertical bands, identical dark teal window grids and green awnings recur across blocks. The refuge reads as a box of thin walls lined with light-topped blocks. An isolated low-sided sphere above the right-center roofline has no readable support. The street offers few material changes or landmarks that explain how people use the place.

Finish one representative street at encounter distance. Give doors and windows depth, change building silhouettes and uses, weather contact edges, model curb and drain transitions, and place identifiable refuge equipment. Inspect sky silhouettes and give each visible object a credible support or visual explanation.

### 7. Foreground, middle distance and background receive similar light

**Major · Shoes and furniture on the courtyard floor, distant blocks and skyline · Both B stills and 24.12, 34.40 and 41.52 s**

People and thin props meet a similarly bright floor with little readable cast or contact shadow. Distant walls retain nearly the same local contrast and brown cast as the near wall. The uninterrupted purple gradient makes the district look shallow. A uses overlapping vegetation, terrain, material response and decreasing contrast to separate its depth planes.

Give the dawn light a coherent direction and sky fill, differentiate surface roughness, add grounding shadows at feet and prop bases, and reduce contrast with distance across actual depth planes. Verify the same composition at full size and reduced size, with the near threat readable in both.

## What B already communicates

The courtyard perimeter, street and approaching crowd read in the same frame. The HUD gives the leader a name, states the current task and shows the survivor count. When the danger alert appears, the denser line of infected at the perimeter supports it. The car, thin street lights and wall corners also give the camera movement recognizable reference points.

## Evidence needed for a benchmark decision

Keep the reference at its requested standard. Capture the same on-foot encounter in both candidates, with comparable camera height, field of view, subject size, lighting, weather, population, overlays, output resolution and playback speed. Include continuous footage of a foot plant, direction change, passage by an occluder and a complete threat response. Check frame pacing in both delivered clips, then randomize their labels for an independent review.

A wins the displayed still and motion preference. Return B for another implementation and capture pass. The defects above are visible without a matched comparison. Benchmark parity requires the controlled pair.
