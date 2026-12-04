# Independent blind motion and rendering verdict

## Decision recorded before provenance reveal

**Motion Gauntlet: fail on the supplied evidence. A is easier to understand than B, but neither browser recording establishes fluid locomotion, reliable foot contact, convincing action transitions, or superiority over the commercial comparison. No commercial defeat is demonstrated.**

The blinded decision was sent to the lead agent before the A/B mapping or source paths were revealed. This document preserves that decision. The lead subsequently disclosed provenance; any source audit belongs in a separate file and must not retroactively convert this verdict into a pass.

I did not build the implementation. I inspected only the neutral media files and derived frames before sending the blind verdict. I did not inspect git, source paths, or provenance. Another independent critic sent a note about held scenes while I was reviewing; it did not disclose the A/B mapping. I requested no further source/provenance information during blinding. The reported holds below were independently visible in my own extracts.

## Method and limits

The tools displayed still images, not fluent video playback. I therefore inspected chronological frame sheets, including actual contiguous native-rate decoded frames, and never treated an attractive static pose as proof of animation quality. FFmpeg decoding and filtering were restricted to one thread.

| Clip | Encoded dimensions and cadence | Duration | Directly reviewed temporal material |
| --- | --- | --- | --- |
| A | 1280 × 720, 25 fps | 347.56 s | Full-duration overview at 10 s spacing; native contiguous 00:25.00–00:25.96 and 01:51.00–01:51.96; consecutive 0.2 s samples at 00:15.00–00:18.80 and 04:00.00–04:03.80 |
| B | 1280 × 720, 25 fps | 290.64 s | Full-duration overview at 10 s spacing; native contiguous 00:25.00–00:25.96 and 04:38.00–04:38.96; consecutive 0.2 s samples at 00:15.00–00:18.80 and 02:50.00–02:53.80 |
| C | 600 × 338, 10 fps, split-screen commercial animation comparison | 30.00 s | Full-duration overview at 1 s spacing; native contiguous 00:04.00–00:05.90 and 00:12.00–00:13.90 |

The first A/B 25-second cropped sheets and the C 4-second sheet use **local elapsed labels** beginning at zero. Add their filename start time to those labels. Later sheets use absolute clip timestamps.

I also measured the mean absolute difference between every adjacent pair of decoded grayscale frames reduced to 160 × 90. This is a coarse corroborating signal, not a game frame-time metric, motion-capture quality score, or an exact duplicate detector. It cannot separate game stalls from recorder stalls, compression behavior, camera motion, UI updates, or an idle pose. The blind review leaves the cause of repeated views unassigned.

## Evidence and problems

### 1. A has a real visible readability advantage

At **A 00:15–00:19**, the spectator identity, contender names, ammunition numbers, health, remaining count, and match state are legible. The observed character changes, ammunition falls through several values, and damage coloration/health changes supply enough context to understand that a firefight is occurring. In **B 00:15–00:19**, the equivalent interface has color blocks and bars but mostly missing text. This is a visible presentation improvement in A.

That improvement is **not proof of better skeletal animation, targeting, damage causality, or tactics**. The record alone does not establish whether B's missing text is an implementation defect or a capture/environment defect. The code mapping was withheld when the verdict was made.

### 2. The recordings do not support a gait or foot-placement win

The native contiguous sequences at **A and B 00:25.00–00:25.96** contain repeated or nearly repeated aim poses with occasional scene/pose changes. They do not expose a sustained sequence of stance, heel lift, swing, contact, and weight transfer. It would be unsound to call either gait smoother, feet more firmly planted, or knee motion more natural from these views.

At **A 04:00.20–04:02.40**, the same empty-magazine scene, character poses, and 00:07 timer state persist through the sampled sequence. The view subsequently changes and the ammunition display refills, but the in-between action is not available at a useful cadence. At **B 02:50.00–02:53.80**, a standing/aiming character and nearby downed body remain almost unchanged while the camera scarcely progresses. These passages establish limited temporal evidence, not high-quality reload or locomotion transitions.

Both browser clips show articulated stylized figures and recognizable gun silhouettes. The silhouettes and outfit details vary by character. Because the same character, pose, trajectory, distance, and camera are not matched, I cannot confidently credit A with a general anatomy or equipment upgrade over B. The small character size also prevents inspection of reliable hand-to-grip contact, elbow deformation, toe contact, or subtle intersections.

### 3. There are conspicuous held sections

In **A's overview at 01:50, 02:00, 02:10, and 02:20**, the same character/view and 00:15 storm state recur. The **01:51.00–01:51.96 native consecutive-frame sheet** confirms no useful pose or scene progression in that second. Similar held-looking scene/timer states recur in the overview at **02:30, 02:40, 02:50, and 03:00**. These long sections are incompatible with claiming that the recording demonstrates consistently responsive motion.

In **B**, the final overview views around **04:30–04:40** are similarly static. **04:38.00–04:38.96**, decoded consecutively, repeats the same dimmed scene and character states. B therefore does not provide a clean fluid baseline either.

Across the whole files, the proportion of adjacent frame pairs whose coarse mean grayscale difference exceeds 0.1 on a 0–255 scale is approximately **7.54% for A, 8.84% for B, and 99.33% for C**. Those figures are not actual game FPS and must not be presented as such. Their useful role is to warn that A/B's nominal 25 fps container rate badly overstates how much changing visual information these recordings contain. Compression and occasional flashes/scene changes prevent treating the threshold as a literal unique-frame count.

### 4. Camera coverage makes combat difficult to follow

At **A 00:15.00–00:15.20**, the camera changes from a higher overhead view to a lower follow view. At approximately **00:16.40**, it switches again to another character and angle. The readable observer panel helps explain the switch, but the visual sequence still loses continuity of attacker, target, and cover relationship. Other characters sit near screen margins or behind interface panels.

Both A and B generally use a distant, elevated spectator view. This shows some arena context but makes bodies small and reduces the visibility of recoil, hand placement, impacts, and recovery. The bright low-detail world and contrasting character colors help basic separation; they do not compensate for missing action frames or establish that shots, hits, and eliminations have clear visual cause and effect.

### 5. The commercial reference remains ahead on what is actually visible

At **C 00:04.00–00:05.90**, adjacent frames visibly progress through changes in torso lean, shoulder orientation, and arm position. At **00:12.00–00:13.90**, the character changes from a less raised weapon posture to a closer shoulder-aim presentation; the sequence retains recognizable shoulder, elbow, helmet, backpack, and weapon relationships. The commercial character has substantially stronger visible anatomy, clothing volume, backpack/strap definition, and equipment integration than the browser figures in these recordings.

That is a bounded visual judgment, not a claim to have played C or evaluated its complete game. C is an authored animation comparison clip with a much closer camera. Its lower legs and feet are mostly cropped, so **it supplies no valid foot-plant, terrain adaptation, or full-gait comparison**. It also does not expose the browser game's multi-character tactical or match-loop requirements. I make no claim that it proves higher AI quality or better whole-match combat behavior.

Within the observable upper-body and equipment presentation, A/B do not demonstrate superiority over C. Calling the result AAA quality or a commercial defeat would overstate the evidence.

## Comparison validity

This was only partially blinded. A and B share recognizable art but differ conspicuously in text rendering and observed characters; C is unmistakably commercial third-person shooter art with labeled comparison panels. A critic can distinguish categories and may infer which browser capture is more recent from presentation alone.

Camera height, distance, field of view, framing, and action scenario are unmatched. Lighting and material style differ. C is a lower-resolution split-screen animation demonstration, while A/B are full-screen spectator gameplay. Encoded cadence differs, and A/B have extensive holds. None of these controls supports a fair numerical animation-quality score or an unqualified commercial quality ranking.

## Gate outcome by claim

| Claim | Blind verdict |
| --- | --- |
| A has clearer interface and combat-state text than B in these recordings | Supported as an observed visual improvement |
| A has better anatomy/equipment than B generally | Not established; characters and views are unmatched |
| A has better gait, foot contact, transitions, recoil, or reload motion than B | Not established by the temporal evidence |
| A/B show sustained responsive real-time gameplay throughout | Rejected by the visible held sections |
| A/B defeat the commercial reference on visible anatomy/equipment/upper-body presentation | Not demonstrated; the reference remains visibly stronger within the limited comparison |
| C proves superior foot contact, tactics, or whole-match play | Not testable with C's content and framing |

## Required evidence for a future motion pass

A future pass needs a genuinely changing real-time capture of the final integrated candidate, with a visible measured render cadence, and a matched baseline sequence. Include the same character at comparable on-screen size and camera settings during sustained travel, turn/stop/start, strafing while aiming, shooting, reload, damage reaction, and defeat. For foot contact, retain the feet and nearby ground in frame over several complete cycles. Confirm planted foot position against world ground motion, not screen coordinates alone. Include a continuous combat segment where attacker, target, impact, and state change can be followed.

Source existence and focused tests may establish implementation behavior. They cannot replace missing visual evidence or change this recording-based gate to pass. If further capture is blocked, the honest outcome remains unverified motion improvement, with the blocker stated.

## Derived evidence files

- `critique-assets/A-overview.png`, `B-overview.png`, `C-overview.png`
- `critique-assets/A-contiguous-25.png`, `B-contiguous-25.png`
- `critique-assets/A-contiguous-111-review.png`, `B-contiguous-278-review.png`
- `critique-assets/A-scout-15.png`, `B-scout-15.png`
- `critique-assets/A-scout-240.png`, `B-scout-170.png`
- `critique-assets/C-contiguous-4.png`, `C-contiguous-12.png`
- `critique-assets/frame-change-summary.json` and `measure_frame_changes.py`

The extraction and measurements are reproducible from the three neutral inputs. No game source was modified by this review.
