# Independent character and interface review — round 2

Date: 4 December 2026. Reviewer: `commercial_references`, independent of the builders. This review inspects the frozen R2 screenshots, recorded video frames, capture metadata, and separately identified offline character study. No browser or renderer was launched for this review. Implementation descriptions and later fixes are not accepted as evidence about this frozen round.

## 1. Stop-ship verdict

**REJECTED — NOT ACCEPTED. A new P0 character-rendering regression invalidates the portrait experience.**

The actual portrait menu, all inspected wardrobe selections, human gameplay, recovery, and final autonomous-soak image display Tayo's head and hands without his torso, legs, shoes, hair/headwear, or outfit silhouette. This is directly visible in the captured pixels. It prevents meaningful evaluation of portrait animation, garment identity, contact, and collision readability. The complete model appears in the balanced desktop capture and the offline study; neither repairs the broken integrated portrait output.

The interface has made visible progress: larger secondary labels, a smaller and lower tutorial, a live wardrobe area, a clear pause panel, and a more useful result message. R2 nevertheless remains a rejection even if a later source change repairs the character. That repair needs a new capture round. No commercial preference victory, motion victory, physical-phone pass, or unfamiliar-player enjoyment result is established.

## 2. Representative moments reviewed

### Frozen integrated evidence

Root: `artifacts/eko-commercial/round-2/`. Manifest: `capture-manifest.json`.

- Source commit recorded by the capture: `d8942ce9598f3361299c88cced41ec43cc76d5f0`.
- Frozen character source SHA-256: `90886f0cec1900330c3eb30daaa1e3a2ac96f58147a70f7f36872a5e31b1aa6a`.
- The manifest also records runtime hashes for the authority, main renderer, worker, city, props, audio, profile, HTML, and CSS. These identify the captured build more reliably than a later working-tree inspection.
- Capture method: Playwright Chromium recording in actual browser time, with no interpolation or speed changes; cloud CPU/ANGLE Vulkan SwiftShader.
- Desktop: 1280 × 720, balanced quality, session 16:50:38.040–16:51:55.564 UTC; recorded duration 77.600 s.
- Portrait: 390 × 844 viewport, 331 × 717 game raster, low quality, session 16:51:55.565–16:52:35.560 UTC; recorded duration 38.160 s.
- Portrait AI soak: same viewport/raster and low quality, session 16:53:34.097–16:58:44.371 UTC; recording 308.760 s.

Times below are recorded sample timestamps from the capture metadata, not a claim that screenshot pixels and subsequent telemetry were sampled atomically. Lagos time is UTC + 1 hour. Video PTS is relative to its own recording and must not be equated directly to wall-clock time.

| Evidence | Recorded sample timestamp, UTC | Observation scope |
|---|---|---|
| `portrait-menu.png` | 16:52:02.856 | First impression, missing body, larger menu labels |
| `wardrobe-lagos-streetwear.png` | 16:52:04.788 | Live-preview area; garment invisible |
| `wardrobe-yoruba-agbada-fila.png` | 16:52:06.616 | Selected outfit invisible |
| `wardrobe-igbo-isi-agu-red-cap.png` | 16:52:08.190 | Selected outfit invisible |
| `wardrobe-hausa-baban-riga-cap.png` | 16:52:09.849 | Selected outfit invisible |
| `wardrobe-back.png` | 16:52:11.609 | Rear-view control changes view; body remains absent |
| `portrait-right-lane.png` | 16:52:15.610 | Gameplay body loss and portrait framing |
| Touch-jump/touch-slide metadata | 16:52:16.897 / 16:52:19.103 | Recorded command outcomes; not proof of physical touch latency |
| `portrait-pause.png` | 16:52:21.127 | Pause hierarchy and readable labels |
| `portrait-recovery-or-result.png` | 16:52:31.259 | Actual screenshot is recovery gameplay, not a result screen |
| Human-ending metadata | 16:52:35.483 | Natural result, 196.367392 m, zero lives |
| `soak-final.png` | 16:58:44.220 | Missing body persists at the end of the autonomous session |
| `district-4-night.png` | 16:53:26.022 | Complete body in a different capture configuration; low leg/road contrast |
| `district-5-rain.png` | 16:53:33.975 | Complete body, bridge framing and contact cue |

Review extracts are in `artifacts/eko-commercial/critic-character-ui-r2/`:

- `portrait-pts16-27_5.png`: 24 video frames, every 0.5 s from PTS 16.00 through 27.50, row-major, four columns. Shows tutorial, lane action, airborne/low head-and-hand positions, pause/resume, and recovery.
- `desktop-pts25-30_75.png`: 24 frames, every 0.25 s from PTS 25.00 through 30.75, row-major, four columns. Shows a complete runner, lane movement, passing buses, low pose, and repeated frames.
- `portrait-pts16-tutorial.png`, `desktop-pts27_25.png`, `portrait-pts37_5-near-ending.png`, and `portrait-pts38_12-end.png`: full-resolution source-frame extracts.

The frame sheets support timed visual observations. They are not a claim that this reviewer watched a continuous normal-speed commercial comparison. Video encoding is 25 fps; this does not imply 25 distinct rendered frames each second.

### Offline character study — separate evidence class

`/workspace/scratch/3101ebd35892/tayo-review-r2/manifest-partial.json` identifies a fixed 60 Hz pose study with each frame rendered and captured separately. Its copied character-source hash matches frozen R2. `normal-12` refers to a run starting around **12 m/s**, not a 12 fps gameplay capture. Hazards and coins were cleared, the next encounter was moved far away, and the study used an isolated fixed-light environment. It contains 392 completed normal-sequence frames and eight four-outfit turntable views. The planned hard-speed fixture starts from an altered distance; its snapshots alone do not prove a completed rendered maximum-speed sequence.

Inspected `turntable-000.png`, `turntable-090.png`, and normal frames `0065.png`, `0080.png`, and `0135.png`. They show a complete model, clearer eye integration and slimmer shoulder construction than R1, a raised-knee airborne pose, and a distinct low slide pose. At frame 0080 the top of the head is clipped by the study panel boundary. Wide sleeves expose a conspicuous dark circular underside in the slide pose. These are art/pose observations; the study does not establish real-time performance, collision fit, integrated camera quality, or enjoyable gameplay. It cannot override the missing-body regression.

### Commercial evidence status

The existing official [Temple Run 2 gameplay still](https://imangistudios.com/wp-content/uploads/2022/01/tr2_0.webp) remains an **unscored composition reference**. Its traversal, camera, environment, and resolution do not match these R2 situations. [Subway Surfers City](https://subwaysurferscity.com/) remains the selected complete-experience benchmark, with the specialist references in the commercial contract. No new admissible reference motion or matched source-masked ballot was obtained in this round. No preference claim is made.

## 3. Findings and R1 disposition

### R2-CUI-01 — Most of Tayo disappears in the actual low-quality portrait build

- **Moment:** Portrait menu at 16:52:02.856 UTC; wardrobe samples 16:52:04.788–11.609; human video PTS 16.00–38.12; `soak-final.png` at 16:58:44.220 UTC.
- **Expected experience:** Every supported quality tier preserves a complete recognizable player, including outfit, limbs, feet, and action silhouette.
- **Observed experience:** Only detached head and hands render. Hair/headwear, torso, garment, legs, and shoes are absent. All four wardrobe selections fail to display their selected look. The defect persists into the late autonomous session. The balanced desktop sequence renders the full character.
- **Why it matters:** This is visibly broken on arrival. The player cannot judge body clearance, foot contact, pose changes, or chosen clothing. It destroys Tayo's identity and invalidates most portrait animation assessment.
- **Severity:** **P0 — stop ship and automatic round rejection.**
- **Exact improvement:** Repair the rendering/configuration path responsible for losing character surfaces. Keep low quality visually complete. Investigate the difference between integrated low quality, balanced desktop, and the fixed-light study; the pixels establish the difference, not its technical cause. Do not substitute an offline character render in the progress page for the broken actual output.
- **Verification test:** Fresh integrated recordings for all four outfits, front/back wardrobe, menu, each lane, run/jump/slide/landing/hit/recovery, and every quality preset. Inspect complete silhouettes and feet in actual frames. Freeze the repaired source and recapture as R3; keep R2 rejected.

### R2-CUI-02 — Wardrobe structure improves, but preview usability remains blocked and its text loses contrast

- **Moment:** All wardrobe PNGs, particularly streetwear and agbada selections.
- **Expected experience:** Immediate, complete garment preview with legible selection and descriptive text over a stable background.
- **Observed experience:** The layout now reveals a live scene above the selection cards and adds a rotate/back-view control. The cards and labels are larger. The character is incomplete because of R2-CUI-01. The subtitle runs across shopfront/window detail with weak separation, and the displayed head sits close beneath it. The cream lower panel remains clear.
- **Why it matters:** The structural response to R1 is appropriate, but the user still cannot compare the clothing. Moving text onto a changing scene introduces a second readability risk.
- **Severity:** **P1 — wardrobe remains unaccepted; text contrast P2.**
- **Exact improvement:** First restore the model. Then frame the full selected garment inside the clear preview region and provide a stable light/dark backing or gradient behind title/subtitle. Maintain the larger cards and rotate control. Replace collision-system wording with concise player-facing fairness language if that message is retained.
- **Verification test:** Record four selections and a full rotation without leaving the screen. Show readable text against each preview state, full head/foot framing, and no card overlap on a short phone viewport.

### R2-CUI-03 — Portrait reframing trades away substantial hero scale

- **Moment:** `portrait-right-lane.png`, subsequent human sequence, and AI soak; audit hero height approximately 112.9–113.1 px on an 844 px viewport.
- **Expected experience:** The player stays fully visible in each lane while the character's outfit and action silhouette remain recognizable at phone size.
- **Observed experience:** The reported projected hero height drops from about 168 px in the R1 portrait run to about 113 px in R2: approximately one third smaller, from 20% to 13.4% of viewport height. The scene contains a large lower-road area. The visible head/hands are tiny. The reported full-body bounds are not proof that those surfaces actually render.
- **Why it matters:** The change creates space for the lower tutorial, but risks making the main character an insignificant part of the mobile image. The missing model prevents a final judgment of the intended full silhouette.
- **Severity:** **P1 — framing requires re-review after the rendering repair.**
- **Exact improvement:** Restore the full model before choosing final framing. Rebalance camera distance, field of view, lane framing, and reserved UI space so both edge-lane clearance and character recognition are maintained. Do not solve overlap solely by shrinking the hero.
- **Verification test:** Side-by-side R1/R3 phone-scale views with the complete model at centre and both outer lanes, during jump and slide. Use equivalent world situations and show head/feet/UI clearance. Verify recognition and obstacle anticipation with unfamiliar players rather than adopting a numerical hero-height target as a quality certificate.

### R2-CUI-04 — A passing bus occludes the runner and much of the lower scene

- **Moment:** Desktop video PTS 27.25, extracted as `desktop-pts27_25.png`; surrounding sequence PTS 25.00–30.75.
- **Expected experience:** A nearby vehicle communicates scale and speed while the player's action silhouette and immediate contact region stay readable.
- **Observed experience:** A large bus roof fills much of the lower centre/right image while the runner is in the left lane. It partially covers the runner's lower body and hides the contact region. The autonomous intent pill stays visible over the roof, but that does not reveal the missing action information.
- **Why it matters:** This is exactly when a spectator or player needs to understand a narrow pass. The camera allows near geometry to conceal important movement feedback.
- **Severity:** **P1 — camera/occlusion quality gap.**
- **Exact improvement:** Adjust camera/near-vehicle handling to preserve the runner's immediate action region. If using occluder fading, apply it only to geometry that has passed the relevant gameplay decision/contact plane; do not hide an approaching hazard or misrepresent collision geometry.
- **Verification test:** Record overtakes and passes beside every large vehicle in each lane, including camera lane transitions. Confirm the hero's feet and response pose remain readable through the closest pass and that no hazard becomes visually misleading.

### R2-CUI-05 — Tutorial and label improvements are visible, but touch-layout closure is partial

- **Moment:** Portrait video PTS 16.00; portrait menu, pause, and result at PTS 38.12.
- **Expected experience:** Clear mobile text and touch targets, with tutorial and optional controls outside the hero/action corridor.
- **Observed experience:** The tutorial is substantially shorter and lower, approximately y=670–754, below the expected runner bounds in the captured configuration. Menu navigation, pause actions, and result labels are visibly larger than R1. However, optional on-screen action buttons are not visible in the reviewed R2 frames; the touch-command metadata is not evidence of their simultaneous layout. No DOM hit rectangles are recorded for this round. The actual body/feet are missing, so visual non-overlap with rendered feet cannot yet be certified.
- **Why it matters:** The original layout problem has a plausible and visible partial fix, but the combination that failed in R1 must be recaptured. A label that appears larger does not establish its full clickable region or real thumb usability.
- **Severity:** **P1 — required regression evidence incomplete.**
- **Exact improvement:** Preserve the improved type and compact tutorial. Validate the actual restored hero with optional buttons enabled and disabled; capture measured foreground target rectangles and short-screen behaviour.
- **Verification test:** Fresh-profile onboarding at 360 × 640 and 390 × 844, with and without on-screen buttons, using real swipe gestures and thumb taps on phones. Demonstrate no overlap and appropriate target size/spacing. Keyboard or injected touch commands are useful functional evidence, not a human touch-usability result.

### R2-CUI-06 — Render cadence still prevents a movement-quality pass

- **Moment:** Desktop and portrait video extracts, plus their metrics; final AI-soak metrics.
- **Expected experience:** Continuous visible running, readable anticipation, and sufficient temporal detail to judge foot contact, blends, impact, and recovery.
- **Observed experience:** Desktop frames still repeat across consecutive 250 ms samples. Its final rAF/render-call intervals report p50 216.7 ms, p95 500 ms, p99 783.4 ms. Human portrait final values are p50 100 ms, p95 299.9 ms, p99 350.1 ms. The AI soak's final window reports p50 50 ms, p95 133.3 ms, p99 216.7 ms. These are callback/render-call intervals on SwiftShader, not display-present measurements. R1/R2 resolutions and quality settings differ, so this is not a controlled performance-improvement benchmark.
- **Why it matters:** The demonstrated output still cannot establish commercial fluidity. Even an offline perfect pose sequence would not repair dropped or held frames in the actual game. Missing portrait limbs further prevent a meaningful animation verdict.
- **Severity:** **P0 for acceptance of the demonstrated experience; physical-device performance remains unverified.**
- **Exact improvement:** Diagnose scheduling/render work on the observed environment and obtain valid GPU-backed and physical-phone captures. Continue to keep real-time gameplay evidence distinct from individually rendered fixture frames.
- **Verification test:** Normal-speed and slow-motion integrated action recordings with complete bodies, stable distinct frame delivery, and maximum-speed state. Measure real devices against the commercial contract's budgets, including thermal sustain and input-to-display. Four worker acknowledgements, with a reported maximum 19.6 ms in the human session, are not physical end-to-end input latency.

### Disposition of the original R1 findings

| R1 finding | R2 disposition |
|---|---|
| CUI-01 tutorial covers feet/buttons | **Partially addressed:** lower compact panel visible; restored body and buttons-on combination still require evidence |
| CUI-02 wardrobe lacks garment preview | **Structurally addressed, functionally blocked:** live area added, but actual garments disappear |
| CUI-03 small secondary targets/type | **Visually improved:** larger labels and controls; hit rectangles/physical interaction not verified |
| CUI-04 character finish and action poses | **Offline study improves some forms; integrated portrait regresses:** no closure |
| CUI-05 weak grounding/NPC mismatch | **Partial:** balanced scenes have stronger spatial/contact cues; portrait feet absent and near-field NPC simplicity remains |
| CUI-06 discontinuous recorded motion | **Open:** cadence remains inadequate for a movement-quality pass |
| CUI-07 generic result explanation | **Improved for the observed barrier case:** PTS 38.12 says “Time your jump before the barrier.” Other obstacle causes and reload persistence remain unverified |

The PTS 38.12 result screen clearly presents 196 m, score 2,515, 19 tokens, personal best 196 m, and a prominent retry action. This is a useful observed improvement, not a claim that all progression or failure presentation now passes.

## 4. 100-point score breakdown

This remains a partial specialist diagnostic, not a commercial ballot. The integrated portrait rendering failure receives zero character-art points in this round; that does not deny the separate offline model work. The mobile score reflects visibly improved typography/layout only, with unverified touch operation preventing full credit.

| Domain | Weight | Diagnostic score/status |
|---|---:|---|
| Movement and controls | 15 | Unscored — physical responsiveness and complete action presentation unverified |
| Character animation | 12 | Unscored — missing portrait body; offline fixture is separate |
| Character and art | 10 | **0** — integrated mobile character rendering is broken |
| Camera | 8 | Unscored — confirmed vehicle occlusion; portrait scale requires restored-body review |
| Level and obstacles | 12 | Unscored — outside this specialist pass |
| Readability and fairness | 10 | Unscored — missing body blocks reliable action/contact reading |
| Lagos world | 10 | Unscored — environment and cultural specialist review required |
| Feel, VFX, and audio | 8 | Unscored — audio disabled; recovery motion incomplete |
| Pacing | 5 | Unscored — a completed AI soak does not establish interesting pacing |
| Spectator and replay | 5 | Unscored — visible intent text; entertainment and recognition untested |
| Mobile and accessibility | 3 | **2 provisional** — better text/layout; actual touch validation still missing |
| Performance | 2 | Unscored — software-renderer evidence only |
| **Total available** | **100** | **No aggregate score. 2 points provisionally awarded in 13 inspected weighted points; 87 remain unscored. Do not normalize.** |

No numerical score can waive R2-CUI-01 or R2-CUI-06.

## 5. Lagos identity review

In the fixed-light study, Tayo's contemporary teal streetwear, satchel, hair, and distinct named outfit silhouettes remain valuable identity elements. They are unavailable to the actual low-quality portrait player because of the rendering regression. Text that promises four original looks while displaying the same floating head and hands is a direct failure of character identity.

The captured city now offers more varied massing, shadows, an interchange, a bridge, and night/rain settings. This review does not authenticate architectural or clothing details. Nigerian/Lagos cultural review remains necessary. The evidence also still shows repeated simplified pedestrians and broad geometric vegetation; those are environment-review matters, not proof that Lagos identity has passed merely because the district names and transport colours are present.

## 6. Mobile/low-tier performance and reliability evidence

No physical phone was tested in this review or identified in these captures. Low-quality viewport emulation runs at a 331 × 717 game raster inside a 390 × 844 viewport. It demonstrates this layout and rendering regression, not a Redmi-class device result. The sessions report no page errors or context losses; visually missing character surfaces demonstrate why error-free logs are insufficient.

The AI soak reaches 5,434.649195 m with three lives in its final audit. Its screenshot shows 5,422 m because screenshot and audit timing differ. The session is evidence that this run continued, not evidence of intelligent suspense, meaningful progression, fair hidden-information boundaries, diverse decisions, or human desire to keep watching. This reviewer inspected selected frames and metadata, not the entire uncut session at normal speed.

The isolated pose study deliberately changes the environment and starting-state setup. It is not live gameplay, a performance result, a phone test, a fair obstacle course, or a rendered proof of maximum-speed endurance. Preserve those labels prominently wherever its images are published.

## 7. Regressions required before a future round can pass

1. Repair and recapture the complete integrated body in every quality preset, outfit, mode, and supported viewport. Include menu and wardrobe, not only gameplay.
2. Re-evaluate actual portrait hero scale after the repair; show both outer lanes and all actions without cropping or UI overlap.
3. Show the buttons-on first-run tutorial, buttons-off tutorial, touch gestures, and measured foreground target rectangles. Obtain physical-phone interaction evidence.
4. Validate the wardrobe preview, rotation, text contrast, full garment framing, and selected-outfit persistence using actual integrated images.
5. Eliminate the demonstrated near-bus occlusion without concealing approaching hazards or changing collision truth.
6. Capture continuous run/jump/slide/landing/lane/hit/recovery at normal and maximum speed, on each outfit, with sufficient actual frame delivery to assess foot contact and blends. Keep offline studies supplemental.
7. Check night/rain silhouette and contact visibility with the repaired low-quality character, not only the balanced district capture.
8. Validate all result causes, immediate retry, records and reload persistence. The observed barrier message improves one case only.
9. Repeat performance and sustained reliability work on GPU-backed and representative physical devices; obtain matched commercial recordings and independent ballots under the existing contract.

**R2 remains a recorded loss. A later repair must receive its own actual capture and independent review; it must not retroactively change this verdict.**
