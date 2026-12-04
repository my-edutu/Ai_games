# Independent character and interface review — round 1

Review date: 4 December 2026. Reviewer: `commercial_references`, acting as an independent critic; this reviewer did not implement the character, interface, or runner. Scope: rendered character presentation, menu/wardrobe/settings/journey/HUD/pause/results, and the limits of the available action recordings. This is a defect review, not builder approval.

## 1. Stop-ship verdict

**NOT ACCEPTED. No commercial preference victory is established.**

The first-run tutorial obscures the player's lower body and overlaps the optional touch controls. The wardrobe conceals the character throughout outfit selection. Several secondary controls and their text are too small for the intended mobile experience. The character has a recognizable outfit and silhouette, but the close-up surface construction and integrated grounding remain below the requested professional finish.

The available recordings also contain substantial frame holds. These recordings cannot substantiate fluid foot contact, convincing animation blends, reliable physical input latency, or commercial-quality movement presentation. That is an evidence and observed-session limitation, not proof that every physical phone would perform the same way. Maximum-speed movement, unfamiliar-player enjoyment, physical-phone performance, and matched commercial motion comparison remain **UNVERIFIED**.

The cream/teal/gold interface, decisive primary buttons, and clear result hierarchy are useful progress. They do not waive the defects or missing evidence below. The required three independent critics, matched scenario ballots, three successful capture rounds, and unfamiliar-player testing have not been completed.

## 2. Representative moments reviewed

### Independent portrait session

Evidence directory: `artifacts/eko-commercial/critic-character-ui-r1/`. Recording: `portrait-ui-player.webm`. Machine-readable observations: `timeline.json`. Viewport/raster: 390 × 844, device scale 1, touch-enabled mobile emulation, Chromium ANGLE Vulkan SwiftShader, balanced quality, morning. This is **not a physical phone**. The public `/eko/` interface was used. The reviewer selected Sunday Blue, enabled touch buttons, began human play, issued keyboard jump/slide commands, paused/resumed, and let ordinary collisions end the run. No collision bypass or altered simulation state was used.

The timestamp below is the UTC screenshot-request timestamp, as recorded by the independent script. The audit snapshot was read **after** the screenshot operation; it is not an atomic snapshot of the pictured frame. The screenshot called `07-jump` must not be treated as proof that the screenshot itself caught a jump. Lagos time is UTC + 1 hour.

| Evidence | Screenshot requested, UTC | Reviewed purpose |
|---|---|---|
| `00-menu.png` | 16:18:25.968 | Initial hierarchy, hero scale, main actions |
| `01-wardrobe.png` | 16:18:28.557 | Outfit-selection presentation |
| `02-wardrobe-selected.png` | 16:18:33.707 | Selection feedback and visibility of the selected garment |
| `03-outfit-menu.png` | 16:18:39.404 | Actual equipped outfit after leaving wardrobe |
| `04-settings.png` | 16:18:42.446 | Settings readability and target sizes |
| `05-journey.png` | 16:18:44.854 | Initial records and achievement presentation |
| `06-run-touch.png` | 16:18:47.395 | First-run overlay and touch controls |
| `07-jump.png` | 16:18:50.177 | Post-command gameplay capture; pose timing not guaranteed |
| `08-slide.png` | 16:18:52.661 | Post-command gameplay capture; pose timing not guaranteed |
| `09-pause.png` | 16:18:54.017 | Pause hierarchy and resumption path |
| `10-result.png` | 16:18:57.923 | Natural failure, record celebration, retry |
| `11-journey-after.png` | 16:18:59.813 | Record update after the completed run |

`diagnostic/portrait-t24-32_75.png` contains video frames sampled every 250 ms from recording PTS 24.00 through 32.75 seconds, row-major, six columns. This sequence includes the transition into play, tutorial, a jump, a hit/recovery message, a slide, and pause/resume. At PTS 27.50 and 27.75 the runner is visibly airborne. At 29.75–30.25 a low slide pose is visible. These are sampled frames, not a claim that the reviewer experienced normal-speed, full-motion playback.

### Integrated desktop and isolated character evidence

Reviewed `artifacts/eko-commercial/round-1/desktop-menu.png`, `desktop-0.png`, and the sampled sequence from `desktop.webm` at PTS 45.00–50.75, recorded at 1280 × 720. The diagnostic sheet is `artifacts/eko-commercial/critic-character-ui-r1/diagnostic/desktop-t45-50_75.png`, sampled at 250 ms intervals, four columns. It shows autonomous daytime running, a low pose, lane movement, roadside pedestrians, coins, and barriers. The source video is encoded at 25 fps; that encoding rate does not imply 25 distinct rendered frames per second.

Also reviewed the isolated character captures in `/workspace/scratch/3101ebd35892/tayo-review/`: `front-menu.png`, `back-menu.png`, `front-run.png`, `back-run.png`, `jump.png`, `slide.png`, `agbada.png`, `isi-agu.png`, and `baban-riga.png`. Their file modification times span 17:14:42.493–17:14:45.613 Lagos time. These are still-pose evidence, not animation recordings, and their file times are not asserted to be engine simulation times.

The portrait capture did not record an immutable source commit/tree identifier. Its recording, screenshots, and timeline identify the observed output, but this metadata omission must be fixed for the next formal comparison. Seed and difficulty are not explicitly recorded in that independent session's top-level metadata. No repeatability claim is made from a guessed seed.

### Commercial reference admissibility

The selected whole-experience benchmark remains [Subway Surfers City](https://subwaysurferscity.com/), with specialist references specified in `COMMERCIAL_GAUNTLET_20261204.md`. This reviewer actually inspected the official [Temple Run 2 gameplay still](https://imangistudios.com/wp-content/uploads/2022/01/tr2_0.webp), which shows readable traversal with vertical depth and HUD elements around the edges. City promotional imagery was inspected, but is excluded as gameplay evidence. An attempt to play the [official City trailer](https://www.youtube.com/watch?v=oQpRzQgBWpc) did not advance the player; it is not motion evidence.

[Gameloft's Minion Rush production account](https://www.gameloft.com/blog/players/minion-rush-massive-update-developers) provides useful documented direction on stylized geometry, materials, and character-menu presentation. A written production account is not a substitute for a matched playable capture.

No source-masked randomized side-by-side ballot was conducted. The Temple Run 2 still has a different traversal situation and camera from these Eko captures; it cannot establish a fair category victory. All claims of winning commercial animation, gameplay enjoyment, or complete experience are therefore **UNVERIFIED**. The visible Eko defects below stand on their own evidence.

## 3. Prioritized findings

### CUI-01 — The first-run tutorial hides the movement the player needs to learn

- **Moment:** `06-run-touch.png`, 16:18:47.395 UTC; portrait video PTS 25.50–27.25.
- **Expected experience:** Instructions teach one immediate action while the runner's feet, body, approaching hazards, and touch controls remain readable.
- **Observed experience:** The panel occupies approximately y=578–717. Tayo's lower body and foot-contact area sit behind it. The enabled touch buttons occupy y=700–748 and overlap the panel's lower edge. The same visual area is being used for the hero, instructions, and controls.
- **Why it matters:** The opening seconds suppress the most useful feedback about running, lane movement, jump takeoff, and collision position. A player learning the controls cannot see the result clearly.
- **Severity:** **P0 — blocks mobile onboarding acceptance.**
- **Exact improvement:** Reserve a stable bottom control region; place a smaller tutorial card outside the hero/action corridor, or stage the tutorial before hazards arrive. Teach the next gesture contextually and dismiss that prompt after a successful action. Adapt copy to touch versus keyboard input. Do not let the touch-control region overlap tutorial content.
- **Verification test:** Fresh-profile portrait recordings at 360 × 640, 390 × 844, and a short landscape viewport, with touch buttons both on and off. Capture the full tutorial sequence including all actions. No tutorial or button should cover the hero's feet or immediate obstacle-response region.

### CUI-02 — The wardrobe cannot show what the player is choosing

- **Moment:** `01-wardrobe.png` and `02-wardrobe-selected.png`, 16:18:28.557 and 16:18:33.707 UTC.
- **Expected experience:** Selecting an outfit presents the actual garment silhouette, material, colour, accessories, and character attitude immediately.
- **Observed experience:** An opaque cream sheet covers the 3D scene. Four cards contain colour swatches and labels; selecting Sunday Blue changes a card state, but no character or outfit appears. The lower part of the screen contains a large unused area. The actual outfit becomes visible only after closing the wardrobe.
- **Why it matters:** This is a character-led game's principal identity and progression surface. A colour swatch cannot communicate an agbada silhouette, embroidery, cap, bag, or personality. It also conceals the builder's existing garment work.
- **Severity:** **P1 — major presentation and selection failure.**
- **Exact improvement:** Add a large live character preview inside the wardrobe, framed head-to-toe with clear contact lighting and an outfit-appropriate idle pose. Keep selection controls visible, show the selected look instantly, and offer an accessible rotate or front/back control. Use real outfit thumbnails if a live preview cannot sustain the performance budget.
- **Verification test:** Select all four outfits without leaving the screen. Each selection must visibly change the preview and maintain readable garment detail at phone size. Record selection transitions and rotation; verify controls remain reachable on the smallest supported viewport.

### CUI-03 — Secondary mobile controls and typography are undersized

- **Moment:** Menu, settings, pause, and results in the independent portrait session; target dimensions recorded in `timeline.json`.
- **Expected experience:** Frequent navigation and settings are easy to see and activate with a thumb; secondary importance should not mean tiny text or tiny hit regions.
- **Observed experience:** Wardrobe and journey labels are 8 px and their targets 32 px high. HUD pause is 38 × 38 px. Panel close is 40 × 40 px. Settings toggles are 63 × 38 px; several selects are 40 px high with 10 px text. Result/pause secondary home targets are 35 px high. The development-journal link is 6 px text. Main run/watch buttons are a better 53 px high, and the optional action buttons are 48 × 48 px.
- **Why it matters:** The secondary flows are necessary to understand progression, choose a character, and adjust play. Tiny text and small target heights weaken the otherwise coherent visual hierarchy and increase touch precision demands.
- **Severity:** **P1 — mobile usability gap.**
- **Exact improvement:** Adopt a project target of at least 44 × 44 CSS px for interactive regions, with sufficient spacing, and raise actual navigation/settings labels to a comfortably legible scale. Use at least 12–14 px for secondary mobile labels as a starting design target, then test on hardware. Keep development navigation on the progress surface rather than presenting an almost illegible link inside the consumer menu.
- **Verification test:** Re-measure foreground interactive rectangles; do not count hidden controls behind a modal. Record one-handed navigation through menu, wardrobe, settings, pause, and results on real phones. Check text scaling, short screens, and focus states. These proposed values are design targets, not a claim of standards certification.

### CUI-04 — Character close-ups expose construction artifacts and a rigid upper-body silhouette

- **Moment:** `tayo-review/front-run.png`, `front-menu.png`, `baban-riga.png`; portrait video PTS 27.50–27.75.
- **Expected experience:** A continuous, deliberately sculpted body and garment silhouette with expressive, action-specific posing.
- **Observed experience:** The run close-up has broad angular shoulder caps, visibly segmented sleeve/wrist transitions, a conspicuous horizontal waist boundary, and large protruding eye whites/pupils. The baban-riga trim has visibly broken/interrupted light and dark seams near the chest/neck. In the two airborne portrait frames, the arms and square shoulders remain held close to the same block-like upper-body arrangement while the legs hang nearly parallel. The jump still is similarly restrained. These frames communicate an airborne state, but limited character effort or spring.
- **Why it matters:** The head and upper silhouette carry recognition. Garment seams and square transitions look assembled rather than intentionally tailored, especially on the very screens meant to make players care about Tayo.
- **Severity:** **P1 — character finish and action-pose quality.**
- **Exact improvement:** Refine shoulder/torso continuity, garment boundary shapes, eye integration, and trim placement. Eliminate visible seam discontinuities before adding detail. Give takeoff, apex, and landing distinct readable poses with torso and arm participation, while preserving the immediate authoritative input response. Validate wide garments separately so they do not conceal jump/slide states.
- **Verification test:** Fixed-light front/side/back turntables for every outfit, followed by normal-speed and slow-motion run/jump/slide/landing sequences. Include a phone-scale crop and a close-up. Capture at sufficient cadence to judge silhouettes between key poses. Do not assert a specific rigging or z-fighting cause from these stills alone.

### CUI-05 — The integrated hero and background people lack convincing visual grounding

- **Moment:** Desktop gameplay stills and video PTS 45.00–50.75; portrait run frames.
- **Expected experience:** Tayo belongs to the road, with an unmistakable ground plane and consistent contact/light response. Nearby residents share the world's art quality.
- **Observed experience:** A strong, stable foot/contact shadow is not discernible under the runner in the reviewed gameplay. Nearby pedestrians have extremely simple block silhouettes and repeated clothing/poses, visibly below the hero's surface detail. The uniformly lit road and façades give little depth around the feet.
- **Why it matters:** Even a technically correct foot plant can look detached without grounding cues. The jump's height and landing point become harder to read, and the quality discontinuity between Tayo and the people nearby makes the whole scene feel unfinished.
- **Severity:** **P1 — integrated character/world presentation.**
- **Exact improvement:** Add or strengthen a stable, soft contact cue that follows foot/airborne state without flickering or implying false collisions. Improve near-field pedestrian silhouettes and variety, and align their material/light response with Tayo. Use distance-based simplification away from the gameplay corridor.
- **Verification test:** Matched run, jump, slide, and landing clips on bright and dark roads, morning/night/rain, in all quality settings. Confirm the shadow/contact cue indicates the actual ground plane. Review pedestrian proximity shots and repeated groups. A still with both feet in the air is not evidence of permanent floating or foot slip; those remain motion checks.

### CUI-06 — The recorded cadence makes responsive movement look discontinuous

- **Moment:** Desktop video PTS 45.00–50.75 and `desktop-metrics.json`; independent portrait timeline during active play.
- **Expected experience:** Enough distinct displayed poses and camera positions to communicate continuous running, deliberate lane movement, and readable recovery.
- **Observed experience:** Consecutive 250 ms desktop samples repeat unchanged frames over substantial portions of the sequence. Main desktop audit samples report rAF/render-call p50 intervals roughly 500–750 ms. The independent portrait run starts with p50 166.7 ms / p95 383.3 ms, improving to p50 66.7 ms / p95 216.7 ms by its final sample. These are recorded software-renderer intervals, not physical display presents. The short jump/slide actions can occur largely between useful captured poses.
- **Why it matters:** The actual observed session cannot convey the requested fluidity, nor can it support a fair animation comparison. It also prevents this reviewer from honestly determining foot locking, blend continuity, and fine input response.
- **Severity:** **P0 for acceptance of the demonstrated session; hardware cause and phone impact unresolved.**
- **Exact improvement:** Obtain a GPU-backed reference capture with stable frame delivery, and diagnose rendering/capture scheduling separately from the simulation. Preserve this failed evidence. If supported low hardware cannot meet the agreed budgets, reduce costly scene work while maintaining the action corridor and hero feedback.
- **Verification test:** Record distinct rendered-frame delivery, normal-speed and slow-motion movement, and input-to-display timing on representative physical low/mid/high phones. Repeat an uncut sustained run; include the same action sequences and maximum-speed state. Do not use video encoding FPS, headless fast simulation, or callback counts as substitutes for physical presentation.

### CUI-07 — Results celebrate distance clearly but explain failure weakly

- **Moment:** `10-result.png`, 16:18:57.923 UTC, after a natural 116 m run.
- **Expected experience:** The player knows what ended the run, how to improve, what record changed, and how to retry.
- **Observed experience:** The large 116 m distance, score 1,240, tokens 0, best 116 m, and primary retry button have clear hierarchy. The message says “Read the roadworks and choose your line.” It does not identify the particular obstacle or the required response. The panel covers most of the final scene. Journey records subsequently update, which is useful observed functionality.
- **Why it matters:** A new player may retry without understanding whether they missed a slide, jump, lane change, or timing window. This matters especially after the tutorial has obscured early action feedback.
- **Severity:** **P2 — learning and recovery presentation.**
- **Exact improvement:** Give a brief, accurate obstacle-specific cause and one concrete action cue, based on the actual collision event. Keep the strong distance/record hierarchy. Consider a short readable failure hold or small visual cue before the result panel, without delaying retry.
- **Verification test:** Record natural failures for each obstacle class and a successful recovery. Check that result causes match the collided object and legal evasive action. Confirm records remain separate for human/autonomous modes and survive reload; this review observed an immediate update, not persistence across reload.

## 4. 100-point score breakdown

These are deliberately incomplete diagnostic scores, not commercial comparison ballots. Awarding points to unobserved motion, sound, long-run pacing, or phone performance would fabricate evidence. Only close-up character art and mobile interface sizing receive provisional scores in this specialist pass. The remaining domains require the integrated review and admissible recordings.

| Domain | Weight | Diagnostic score | Evidence status |
|---|---:|---:|---|
| Movement and controls | 15 | Unscored | Commands exercised; physical responsiveness and maximum speed unverified |
| Character animation | 12 | Unscored | Poses sampled; continuous foot contact/blends and commercial comparison unverified |
| Character and art | 10 | 4 | Recognizable styling; surface, silhouette, garment, and grounding defects |
| Camera | 8 | Unscored | Limited daytime frames; full transition and action-camera review incomplete |
| Level and obstacles | 12 | Unscored | Outside this specialist pass; no fairness conclusion from a few collisions |
| Readability and fairness | 10 | Unscored | Tutorial occlusion is a confirmed blocker; full encounter set not reviewed |
| Lagos world | 10 | Unscored | Visible cues discussed below; cultural/extended district review incomplete |
| Feel, VFX, and audio | 8 | Unscored | Audio was disabled; effect/recovery motion not sufficiently reviewed |
| Pacing | 5 | Unscored | No five-minute valid human session in this pass |
| Spectator and replay | 5 | Unscored | Short autonomous frame sequence only |
| Mobile and accessibility | 3 | 1 | Clear primary buttons; several small targets/text and tutorial overlap |
| Performance | 2 | Unscored | Software evidence only; agreed physical-device targets unverified |
| **Total available** | **100** | **No overall score** | **5 points provisionally awarded in 13 inspected weighted points; 87 remain unscored. Do not normalize this partial score.** |

The stop-ship defects remain blocking regardless of any later aggregate score.

## 5. Lagos identity review

The teal/cream streetwear, practical messenger bag, distinctive hair, named outfit choices, gold/yellow transport accents, shopfronts, and warm street palette give the project useful identity. The three traditional-inspired outfit silhouettes are visibly different from the default streetwear; that is valuable work to preserve and refine. The wardrobe currently hides those differences at the exact moment they should be celebrated.

This reviewer is not claiming cultural authentication of the garment cuts, textile motifs, caps, signage, or district architecture. That requires informed Nigerian/Lagos review. The daytime streets still rely heavily on repeated façades, repeated prismatic trees, repeated sidewalk figures, and a long straight road composition. Naming a district and changing outfit colours are insufficient to establish the requested lived-in Lagos specificity. Environment specialists should retain the task of reviewing the wider district evidence and urban behaviours.

## 6. Mobile and low-tier performance evidence

The independent portrait session reported no page errors or context loss. The initial audit reported approximately 1,304.9 ms loading time in this local environment. The last audit reported approximately 55k scene triangles during menu presentation and fewer during some gameplay states; these counts describe workload and do not certify visual quality or phone performance.

Both reviewed sessions used Chromium SwiftShader. No physical Android/iOS phone was tested by this reviewer, no thermally sustained measurement exists here, and no hardware display-latency measurement exists. The configured 390 × 844 viewport establishes layout behaviour only. Human play in this pass used keyboard actions inside a touch-capable emulated viewport; it does not demonstrate a human hand successfully swiping on a touchscreen. DOM target measurements are useful but do not replace that test.

The hard-mode speed limit is not reached by this short run. The existing distance-based speed ramp requires several kilometres of ordinary play to reach it. Do not label the current capture “maximum-speed animation” or use a changed starting state without disclosing that methodology.

## 7. Regressions and evidence required before acceptance

1. Fix and recapture tutorial placement with touch controls both enabled and disabled, including small and short viewports.
2. Demonstrate actual selected outfits within the wardrobe, with head-to-toe framing and visible selection transitions.
3. Re-measure foreground touch targets and text; test real touchscreen navigation and gestures separately from keyboard play.
4. Capture every outfit running, jumping, sliding, landing, changing lanes in both directions, taking a hit, and recovering. Include normal and maximum speed, plus morning/night/rain contrast.
5. Show stable foot contact against road features at normal speed and slow motion; measure sliding only from suitable continuous evidence. Include garment intersections and contact shadows in that review.
6. Capture failure explanations for each obstacle class, immediate retry, record updates, reload persistence, and separate human/autonomous records.
7. Record GPU-backed, sustained gameplay and physical-device frame pacing, loading, memory/resource trend, and input-to-display latency against the agreed budgets. Preserve software-renderer failures as context.
8. Make each capture reproducible: immutable source revision, seed, difficulty, mode, active outfit, condition, quality, device/GPU, raster, and capture method.
9. Obtain admissible commercial gameplay recordings and run matched source-masked comparisons, with recognition disclosed. Repeat across the contract's scenarios and rounds using independent critics; obtain unfamiliar-player and Lagos cultural feedback.

**This review returns the character/interface work for revision. It does not approve the complete game, claim a commercial win, or infer unobserved behaviour from implementation descriptions.**
