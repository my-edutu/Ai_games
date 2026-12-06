# Observed room camera — source candidate handoff

## Outcome and boundary

The camera candidate is ready for root-owned native capture and a fresh masked critic. **There is no visual approval, commercial-quality claim, or native performance result in this handoff.** The builder did not start a browser or a render profile. The existing Round 8 rejections remain the visual verdict until a new recording is judged.

The camera owns only the camera sections and imports in `adventure-scene.js`, camera helpers in `adventure-motion.mjs`, focused tests and this evidence. Renderer setup, action queues, checkpoint opacity/draw ordering, physical ballast staging, actual arrival, pose, audio, authority and host code were left intact. The world builder independently owns the actual foreground wall and cover geometry APIs.

## Recorded problem inspected

I read the independent Round 8 world, acting and camera reviews; viewed the actual `round8-world-side-by-side.jpg` and `round8-integrated-poster.png`; viewed actual ballast `frame-005-push.png` and `frame-010-read.png`; and viewed the LN2 classroom/forest and Luigi corridor-turn reference frame grids in `reference-round7-20261206`.

The reference lesson is a stable subject–prop–receiving-space relationship, with a readable ground plane and selective depth. The new camera does not claim that its code reproduces the references' lighting, art direction, animation or dramatic quality.

The rejected Round 8 native capture's observation sidecar records a stationary hidden Pip at `(-3.2, -9.6)` while the camera stays near Pip and grows from roughly 16.3 to 29.7 units as the visible patrol moves toward the foreground. Its focus offset cycles and its pitch settles near 0.706 rad. The independent world critic separately identifies the distant, steeper search framing as a regression. A full-body fit was present; the selected pivot made that fit expensive.

## Why this changes the shot

1. **The rendered relationship determines the pivot.** The camera centres the currently rendered physical body bounds, causal prop and selected visible support. All active disclosed guardians remain mandatory. A distant guardian no longer remains on the far edge of a camera aimed almost entirely at Pip. Small attraction toward a disclosed room anchor gives lone traversal a little receiving space; it does not reveal a hidden room or endpoint.
2. **The default is closer and lower.** The normal radius floor is 12.2 units instead of about 16.28. Normal preferred elevation is 0.46 rad; concealed head coverage starts at 0.54 rad. The original complete physical-body perspective fit still determines any extra distance and uses the unchanged `[-.94,.94] × [-.76,.88]` safe region. The same solver is checked through independent Three projection at portrait, landscape and wide aspect ratios.
3. **The foreground facade yields before the camera climbs.** The world supplies actual intersecting disclosed wall keys. The camera requests a cut of only those registered high opaque pieces, retaining the low masonry boundary. Doors, bridge supports, loads, cover and refuge are not cuttable. A dry-run obstruction query scores the same prospective cut, then the actual instance matrices are changed before draw. Cutaways hold for 1.35 seconds after their last need.
4. **Real posts get a bounded side view.** Candidate bearings stay in the same positive X/Z quadrant, at the base bearing and offsets up to ±0.48 rad. The integrated geometry exercise found a retained bridge post blocking three flank samples at the new eye. That case first failed a new regression, then cleared at a low angle after the extra side view was added. Independent actual-triangle raycasts verify that regression; the post is not removed.
5. **Interaction focus is held.** Repeated read/tune phases and tiny breathing changes do not move the focus target. A travelling target has a 0.65-unit dead zone. Framing expansion remains immediate for safety; contraction waits for a clear interval. A change in the currently visible guardian set releases a held relationship instead of retaining an absent guardian as a target. A successful low shot holds its bearing/offset through its current scene.
6. **Physical hiding has a distinct coverage contract.** Full-body screen bounds still include Pip. Structural visibility during concealment protects six samples within the actual posed `curious head` physical-part bounds; it no longer asks the camera to reveal the deliberately hidden torso. Ordinary movement, interaction and guardians retain the original nine head/body/ground samples. The world builder retains the real guardian-pupil-to-Pip concealment tests and supplies a real open crown. No camera cue moves or raises an actor.
7. **The bridge is prepared before entry.** A currently disclosed open bridge within the approaching view supplies its actual object, three support points and the receiving body position. The receiving end remains stable through the middle of the crossing and until the body clears the support. The helper has no exit, private route or patrol input. An aborted approach is not treated as forward travel.
8. **Ballast interaction includes its full witnessed span.** A push fits the real trolley and Pip's witnessed start/end bounds before displacement starts. A return fits both the visible winch and the staged moving load. This changes only framing; the existing connected grip, actual load movement and queued action timing continue unchanged.

The emergency elevation limit remains 1.24 rad for genuinely noncuttable conflicts. A residual obstruction is still reported as a real failure; no proxy is silently forced to zero. Candidate evaluation is bounded to at most 140 ordinary combinations plus one retained shot. Camera memory holds one focus, one distance, one disclosed bridge end, and at most 32 wall keys. None of these values enters gameplay authority.

## Verification

Seven new regressions were first observed failing before their corresponding mechanism existed, including the later real-post and contraction-clock corrections. The existing safety tests were retained.

`node --test tests/phase3/maze-adventure-composition.test.cjs tests/phase3/maze-adventure-camera.test.cjs tests/phase3/maze-adventure-motion.test.cjs tests/phase3/maze-adventure-checkpoint-transition.test.cjs tests/phase3/maze-ballast-motion.test.cjs tests/phase3/maze-ballast-presentation-boundary.test.cjs`

**27/27 passed.** Syntax checks for both changed runtime files and `git diff --check` passed. The log is `evidence/maze-3d/captures/observed-shot-camera-tests.txt`.

The additional command is explicitly **not a renderer**:

`node tests/tooling/maze-camera-composition.geometry.cjs evidence/maze-3d/captures/observed-shot-camera-geometry.json`

It executes the exact scene code with real Three, rig and world geometry while substituting a no-draw WebGLRenderer. It feeds ordinary autonomous public snapshots at a synthetic fixed 160 ms presentation cadence. It produces no image or audio and supplies no frame-rate evidence. Source hashes of the original modules as read are recorded in its JSON.

| Geometry exercise | Synthetic presentation frames | Full-body crop failures | Current actor/support blocked frames | Anticipated blocked frames |
|---|---:|---:|---:|---:|
| Resonance, `resonance-first-light` | 756 | 0 | 0 | 0 |
| Ballast, `ballast-first-light` | 333 | 0 | 0 | 0 |

In that synthetic resonance exercise, covered ticks 34–50 use pitch 0.54 and distances approximately 12.56–15.81. The sampled bridge crossing uses pitch 0.46 and distances approximately 12.59–13.65. The maximum sampled resonance distance is still 24.84 during a long disclosed actor separation; both bodies remain mandatory. Those figures explain the intended geometric change. They are **not matched native A/B measurements** and do not establish intimacy, stability or visual preference.

## Diagnostic contract

`cameraOcclusionSamples` now has four entries: current Pip cue, current guardians, selected bridge support, anticipated body. `cameraAnticipatedEvaluated` and `cameraSupportEvaluated` explicitly state whether those groups were evaluated. `cameraShot`, `cameraBearing` and `cameraCutaways` expose the actual chosen scene and geometry treatment. Screen-cropping bounds remain separate from these structural-ray proxies. Concealed frames identify `physical-hidden-head-v3`; other frames identify `head-body-ground-v3`.

The world-dependent geometry evidence used world source SHA-256 `89e0671eab32c49797a75310dd8370ba2f6f757eb02ebc342cf6266f62dbaa96`. The world builder may subsequently change its refuge/backdrop; root must freeze the complete integrated source before capture. Root renderer changes likewise require a new integrated source identity.

## Camera source freeze

| File | SHA-256 |
|---|---|
| `public/ai-maze-escape/adventure-scene.js` | `298a5df6198e1d5fe8f43d67440ebf7b938d8ca63c6f1f8ecb9472b6789139ab` |
| `public/ai-maze-escape/adventure-motion.mjs` | `93363a6445e35c3b4184980ab3ff86ca6334d3bad6857bf1350d7b4159a10787` |
| `tests/phase3/maze-adventure-composition.test.cjs` | `8ca886baa70a1f3967308143806270192c412b6429493a320c7772af6ffc9152` |
| `tests/tooling/maze-camera-composition.geometry.cjs` | `a8f1a608f711cbf51c9751b050b4f72be7a7286acd075343e4fa4d833faa41ce` |

## Required next observation

Root should capture the ordinary opening → clue → cover/search → mechanism → setback → bridge → actual arrival sequence, including the ordinary ballast push/return sequence and portrait/wide framing. Preserve late cuts, failed clearances, queues and checkpoint transitions in the evidence. A fresh masked critic must inspect chronological native output and the supplied commercial components. In particular, judge whether wall restoration is unobtrusive, the lower shot actually reveals the physical work, the bridge's side move is anticipatory, and the held camera feels steady instead of inert. Native motion and audio remain unverified by this builder.
