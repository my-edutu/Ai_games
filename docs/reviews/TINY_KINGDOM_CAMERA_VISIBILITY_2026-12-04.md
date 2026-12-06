# Tiny Kingdom camera visibility and worker coherence — 4 December 2026

## Current status

**The overall goal has not been achieved.** The current tested source is
[`c6f6a78`](https://github.com/my-edutu/Ai_games/commit/c6f6a788b5bd12dd6e44733128e832dcb42801a3).
It preserves the concurrent closed footwear, shared headwear and draped mantle,
and adds operating-shutter camera checks and correct human material scoping.
All 37 focused local contracts and the wardrobe surface contract pass. The
[unpaused mobile/desktop worker workflow](https://github.com/my-edutu/Ai_games/actions/runs/47394687847)
also passes on this source.

The [strict matched visibility run](https://github.com/my-edutu/Ai_games/actions/runs/47394688166)
completed **FAIL**, with **nine real visibility violations**. All occur in the
unchanged initial freight pose: the courier's neck and head intersect an actual
market shutter. Every later candidate freight sample (1–8) at both 390px and
1024px clears the tested shutter rays; harvest has no violations. The improved
mobile ending visibly shows the original worker and cart where the baseline
shutter hides them, but the initial physical intersection remains unacceptable. A fresh blinded
still-frame review also prefers the baseline desktop start, where the
candidate's plank/person overlap is worse.

All 72 full pose screenshots and four videos were captured before failure
([artifact 15872068618](https://github.com/my-edutu/Ai_games/actions/runs/47394688166/artifacts/15872068618)).
All matched authority, rig, embodiment, shutter-geometry and real body-path
checks pass, with zero page, console or GL errors. These are fixed-step
Chromium SwiftShader captures, not consumer-hardware FPS or proof of real-time
smoothness. The separate [four-world replay workflow](https://github.com/my-edutu/Ai_games/actions/runs/47394688228)
has also completed SUCCESS on this source, with [artifact 15874051714](https://github.com/my-edutu/Ai_games/actions/runs/47394688228/artifacts/15874051714).
That broader regression result does not override the strict visibility failure.
Repository-wide CI is not claimed green.

**LOOK / FEEL / PLAY transformation: FAIL / NOT PROVEN. Manor Lords reference
quality: FAIL.** Physical market/citizen clearance, readable harvesting and
freight, coherent human appearance, and measured hardware performance remain
open. The official G088 acceptance baseline remains unchanged. PR #64 remains
open, draft and unmerged. Historical pending statuses below describe submission
time; the terminal result is recorded here and in the dedicated section below.

## Requirement and scope

Continue the transformation work on draft PR #64 by keeping the real worker's
body and hands visible through the actual village geometry, aligning retained
body meshes with their live joints, and preserving idle-world spectator
control. These are camera, character-binding and interaction repairs.
LOOK / FEEL / PLAY transformation acceptance and the
commercial reference comparison remain **FAIL / NOT PROVEN**.

The immediate comparison source is
`aec3e4b31de79c2393bf1e4e3759495e29af738d`. The transformation contract's
separate G088 baseline remains `2f6deb43feb1a1557848d44def53a6109deb1ab1`.
The new comparison does not replace that acceptance baseline.

## Defects and resulting behaviour

1. A tall market post could cross the view while both endpoints were outside
   the camera's tested depth interval. The endpoint-only projection then
   incorrectly reported no obstruction. The camera now clips the post's full
   envelope against both depth planes before measuring screen obstruction.
2. Reusing a courier camera after translation retained old framing evidence.
   Reuse now measures current structural posts, body rays, foreground people,
   proximity and both hauling wrists. An obstructed reused view returns to the
   existing physical camera search.
3. Stationary worksite hand targets are empty for a traveling courier. A new
   courier helper uses the real compact or detailed rendered wrist transform,
   including the actor's actual facing, lean and scale.

The changed runtime interface is internal to
`public/tiny-kingdom/index.html`; no public API or save schema is added.
No citizens, posts, buildings or labour events are inserted or removed.

## Plan and local evidence

The work followed failing regression, implementation, focused verification,
then separate specification and quality review. The new clipped-post test had
four failing cases before the repair. The courier reuse tests failed before
revalidation; the actual wrist-helper test failed before that helper existed.

| Check | Local result |
| --- | --- |
| `node --test scripts/tiny-kingdom-clipped-post-contract.cjs` | 6/6 pass, including 108 constructed direct ray intersections, depth boundaries and both viewport shapes |
| `node --test scripts/tiny-kingdom-courier-visibility-contract.cjs` | 4/4 pass, including both rendered wrist transforms and input immutability |
| `node scripts/tiny-kingdom-w125-camera-contract.cjs` | Pass; inline syntax, camera APIs and replay isolation |
| `node scripts/tiny-kingdom-w128-detailed-workskin-contract.cjs` | Pass; 216 real coordinate projections |
| `node scripts/tiny-kingdom-w289-real-workcoat-contract.cjs` | Pass; 104 emitted garment triangles and moving gait geometry |
| `node scripts/tiny-kingdom-w187-camera-ray-broadphase-contract.cjs` | Pass; 1,464 randomized comparisons and fallback |
| `node scripts/tiny-kingdom-w279-physical-eye-broadphase.cjs` | Pass; 13,992 samples including actual courier movement |
| `node scripts/tiny-kingdom-w283-physical-residency.cjs` | Pass; real post, body and wrist-only obstacles invalidate reuse; exactly two wrists inspected |
| `node --test tests/browser/tiny-kingdom-w428-controls-contract.cjs` | 2/2 source contracts pass |

Seven existing harnesses were repaired to accept the current named function
signatures, exports or actual roof-envelope dependencies. Their geometry and
behaviour assertions remain active. Deliberately broken API, joint, material,
envelope and camera-revalidation mutations were rejected by the relevant
checks. The W428 result above is a Node source contract, not a browser run.

## Browser evidence gate

`.github/workflows/tiny-kingdom-camera-regression.yml` runs the focused
contracts and `scripts/tiny-kingdom-camera-evidence.cjs` on this branch.
The runner obtains real seeded harvest and loaded-courier snapshots through
the shipped simulation rules. It restores identical snapshots in the pinned
source and candidate at 390px and 1024px, advances identical fixed steps,
records actual rendered frames and screenshots, and compares replay checksums.
It also checks runtime errors, WebGL errors and mobile control accessibility.

The recordings are fixed-step sequences with a completed render between
batches; they are not a real-time frame-rate benchmark. The artifact contains
the original fixtures, per-frame camera evidence, CPU wall measurements,
completed-draw cadence, screenshots and browser videos. SwiftShader is
software WebGL and establishes no physical GPU performance claim.

**Historical status when `8f1cfbb` was submitted: browser gate pending.**
Subsequent sections record the completed browser results. The local environment
has no runnable Chromium binary; the normal install was unavailable. No
local browser success is claimed. The GitHub Actions result must be recorded
after the source commit is tested. Repository-wide CI is not represented as
green: unrelated legacy assertions already have known failures.

## Impact, review and recovery

- **Authority and replay:** presentation-only edits; fixed-step simulation,
  seeded choices and persistence code are unchanged. Actual matched browser
  replay is a required verification gate for this commit.
- **Performance and memory:** the clipping uses bounded corners and edges;
  courier reuse performs more current visibility checks. Obstructed views
  can invoke the full planner more often. No speed improvement is claimed.
  Compare the attached browser CPU and cadence evidence before interpreting
  runtime cost; consumer hardware remains a separate gate.
- **Viewer experience and accessibility:** intended effect is honest worker
  visibility. Mobile controls are exercised by the new browser runner. Audio
  and audience/moderation behaviour are unchanged.
- **Security and privacy:** no network, authentication, personal-data or
  third-party integration changes.
- **Observability:** the existing camera audit returns fresh reused-shot
  evidence; the CI artifact preserves failed as well as successful results.
- **Rollout:** the change stays on the existing open draft branch. Main and
  deployment are unchanged. Merge requires the user's separate instruction.
- **Rollback:** revert `0b17626` for the bind and idle-follow changes; also
  revert `8f1cfbb` if rolling back the camera repairs. No world-save migration
  or data repair is required.

Remaining work belongs to the Tiny Kingdom transformation implementer:
inspect the actual matched recordings and performance evidence in this
iteration; repair any load-bearing failure before promoting this change.
The larger human readability, sustained workday, Day-120 and independent
G088/commercial-reference acceptance gates remain open in the active
transformation contract. This repair does not close them.

## Follow-up: first-frame body coherence and an idle-world control

The camera repair was published as
[`8f1cfbb`](https://github.com/my-edutu/Ai_games/commit/8f1cfbb32c50618e7da1a4449d2441dcddc5e136).
Actual browser run
[47369150224](https://github.com/my-edutu/Ai_games/actions/runs/47369150224)
failed two W549 assertions and preserved its videos and traces. Those
failures were investigated instead of being retried until green:

- At 390px the active-state wait and the subsequent evidence read were
  separate browser commands. Between them, Alina genuinely finished the
  shift. Both audits then reported an inactive worker. The repaired test
  obtains the complete active witness in the same polling expression and
  labels the later unpaused capture with its own timing.
- At 1024px the Watch village life click arrived in an interval without
  harvest, freight, household errands or an eligible worker. The production
  function returned without following anybody. The fix uses the existing
  waiting-farmer observer: it follows a real idle or traveling farmer and
  reports that real harvest has not begun. Existing active-work, grain,
  freight and buyer priorities remain ahead of this fallback.

Inspection of the recorded bodies also led to a separate confirmed renderer
defect. A freshly baked working mesh already faced its job focus, while
`prepareForegroundResidents()` stored the route-facing angle for its bind
segments. The live joint palette consequently moved body parts on their
first frame, even with no simulation change. Eight added lines align the
fresh **skinned** entry's angle with the existing bind rig before generating
its segments. Non-skinned root transforms and unloading admission remain
unchanged. This does not add another body or replace the existing art.

The new `scripts/tiny-kingdom-foreground-bind-contract.cjs` executes the
actual rig, resident entry construction, vertex transformation and all 13
joint palettes, with probe triangles in place of art primitives. Independent
review reproduced **3 failures / 5 passes before**, then **8/8 passes after**.

| Unchanged-pose probe | Maximum displacement before | After |
| --- | ---: | ---: |
| Stationary gatherer | 0.855525 m | 0 m |
| First nonzero route-heading fixture | 0.031866 m | 0 m |
| Forge worker facing the anvil | 1.259430 m | 0 m |
| Unloaded walker and escrowed courier controls | 0 m | 0 m |

All 208 palette values remain finite. Twenty-one unchanged draws require
one mesh bake, one rig solve, one bind and one palette fill, with twenty
reuses, both before and after. These are measured source-operation counts,
not a browser frame-rate claim. The source finding proves a root mismatch;
its contribution to the visible screenshot defects still requires the
matched browser review.

The matched runner now records the actual foreground/skin admission audits.
It also derives a quiet-world snapshot from the original seeded simulation,
clicks the original Watch village life button in both versions, checks the
baseline's missed follow and the candidate's real-farmer follow, and verifies
that the click does not change the world checksum or invent work. Its usual
identical fixed-step replay comparison follows the click. No synthetic
nighttime actors or jobs are inserted.

Focused existing Actions results on `8f1cfbb` include passing W279 and W283
contracts, and the W226/W187 workflow's real mobile courier-to-market and
saved-receipt browser test. The detailed joint browser checks at 390px and
1024px also passed their steps. These results do not override the failed
W549 run or constitute a repository-wide green result. The following sections
record the later exact-source browser results and distinguish them from the
matched comparison and the separate transformation acceptance gate.

The idle-follow regression in `scripts/tiny-kingdom-watch-life-contract.cjs`
reproduced two failures before the fallback, then passed **4/4**. It covers
an actual resting farmer, a traveling farmer, retained active-harvest
priority and an honest absent-subject response. The combined clipped-post,
courier, foreground-bind, idle-follow and existing controls contracts pass
**24/24 locally**. The browser runner and W549 spec also parse successfully.

## Verified follow-up browser results

The combined camera, bind and idle-follow source is
[`0b17626`](https://github.com/my-edutu/Ai_games/commit/0b17626e4181fd77dc635dad1890ff9161449a42).
The following results are for that exact source commit:

| Workflow | Result and evidence |
| --- | --- |
| W549 actual unpaused original worker, 390px and 1024px | **SUCCESS**, [run 47371318679](https://github.com/my-edutu/Ai_games/actions/runs/47371318679), [artifact 15858188844](https://github.com/my-edutu/Ai_games/actions/runs/47371318679/artifacts/15858188844) |
| W125/W128 worker skeleton, live detailed skin and resting inhabitant browser comparison | **SUCCESS**, [run 47371333273](https://github.com/my-edutu/Ai_games/actions/runs/47371333273) |
| W428 controls and original character geometry | **SUCCESS**, [run 47371334200](https://github.com/my-edutu/Ai_games/actions/runs/47371334200) |
| W279 physical eye broadphase | **SUCCESS**, [run 47371334242](https://github.com/my-edutu/Ai_games/actions/runs/47371334242) |
| W289 real worker coat | **SUCCESS**, [run 47371336982](https://github.com/my-edutu/Ai_games/actions/runs/47371336982) |
| W226/W187 route, roof and actual mobile courier-to-market receipt | **SUCCESS**, [run 47371336426](https://github.com/my-edutu/Ai_games/actions/runs/47371336426) |
| W283 physical residency and companion source contracts | **SUCCESS**, [run 47371336904](https://github.com/my-edutu/Ai_games/actions/runs/47371336904) |

The downloaded W549 reports identify `0b17626`, twelve original citizens,
eighteen structures, no reported browser/console errors and 71,068 triangles
at 390px / 54,027 at 1024px in the recorded continuation. These triangle
counts belong to their respective views, not a complete-scene or Day-120
budget proof. Both runs remain software SwiftShader.

Visual inspection does **not** promote the transformation gate. The later
desktop image shows a connected standing resident viewed from behind during
rest. The mobile image still has overlapping residents and props with weak
hand, tool and task readability. The timed capture bounds confirm activity
changes: mobile world time 40.8–47.033 and desktop 45–54.6. Consequently these
images do not establish the appearance of the earlier active witness or a
matched before/after anatomy improvement. The fixed-step comparison is the
appropriate separate evidence for that question.

The W125 camera integrity step passes, but its wider workflow
[47371333881](https://github.com/my-edutu/Ai_games/actions/runs/47371333881)
fails in the older W297 isolated test because `nearBuildingScreenCoverage`
is absent from that test's VM dependencies. The previous source-review
snapshot also found W240 omitting `readPhysicalRoofEnvelope`. Those harness
failures are recorded, not suppressed; repository-wide CI remains non-green.

## Matched camera-only comparison

The first matched workflow completed successfully:
[run 47369150124](https://github.com/my-edutu/Ai_games/actions/runs/47369150124),
[artifact 15859427244](https://github.com/my-edutu/Ai_games/actions/runs/47369150124/artifacts/15859427244).
It compares the pinned pre-change source `aec3e4b` with **camera-only commit
`8f1cfbb`**, before the bind-root and idle-follow fixes.

All six scene/viewport pairs start from identical saved authority and retain
identical checksums after 72 real fixed steps. Each version has 24 recorded
samples per scene, 288 samples across the complete before/after run. Both
variants produce these same final checksums at both widths:

| Original saved scene | Start checksum | End checksum |
| --- | --- | --- |
| Initial overview | `5ff21b84` | `2d224aec` |
| Actual harvest | `80eb4eda` | `4ab40ca4` |
| Isolde's real food parcel | `be4acd07` | `6523faa3` |

There are no reported page or WebGL errors; the visible mobile controls
pass the viewport, 44px target and Escape checks. The largest recorded draw
has 133,808 triangles. The freight sequence genuinely grows from twelve to
thirteen citizens in both variants, with matching saved state.

This is a regression pass, not a visual or performance win. The matched
harvest entrance remains difficult to read in the camera-only images, and
the source before the bind fix still shows the malformed work pose. Raw
post-cover values are not an independent before/after quality score because
the projection estimator itself changes in this patch. The focused contracts
establish clipped-post handling and current-state revalidation of reused
views. Improved composition needs the matched images and a common scoring
method.

Software CPU timings remain variable, with expensive geometry rebuilds and
multi-second worst frames in the freight sequence. Fixed-step recording
cadence also includes the test's deliberate stepping and observation work,
so it is not a realtime FPS benchmark. No hardware performance improvement
or experience milestone is inferred from this run.

## Final matched comparison for the combined source

The successful final run compares `aec3e4b` with `0b17626`. It records
**384 samples** across before/after, two viewport widths and four scenes,
plus start/end screenshots and mapped browser videos. All eight scene/width
pairs preserve the same final authority after 72 real fixed steps:

| Saved scene | Start checksum | End checksum in both versions and both widths |
| --- | --- | --- |
| Overview | `5ff21b84` | `2d224aec` |
| Bram's actual harvest | `80eb4eda` | `4ab40ca4` |
| Isolde's actual food parcel | `be4acd07` | `6523faa3` |
| Quiet village | `5343eae0` | `f151957c` |

No page or WebGL errors were reported. The maximum recorded draw contains
133,808 triangles. The actual UI test confirms that the original quiet-world
click leaves follow off, whereas the candidate follows Alina, an existing
farmer, with a physical camera plan and no new work. Both versions retain
the same saved state after the click and after subsequent simulation.

The current artifact's harvest admission audit identifies Bram as physically
skinned at the start at both widths. That confirms the bind repair's actual
render path is exercised; it does not establish a broad visual improvement.
The matched screenshots still expose a visible background band between chin
and collar in the detailed human mesh. Investigation confirms that skull
rescaling also moves the original neck's base from 1.16 to 1.206, while the
tunic ends at 1.145, leaving a 0.061-local-unit gap. This is the next visible
geometry defect under repair, separate from the now-correct bind orientation.

The sampled after-version CPU p95 is about 243.5 ms for mobile harvest and
235.7 ms for desktop harvest. Desktop freight includes a 3,556 ms worst CPU
sample. These software-rendered, fixed-step observations are not a hardware
benchmark and establish no performance win. Large-frame stalls and human
readability remain material blockers to the intended complete experience.

## Connected human neck and garments

The actual matched images expose a shared mesh defect on both Bram's retained
GPU body and Isolde's detailed CPU courier. Skull scaling lifts the original
neck away from the tunic. The detailed gap is 0.061 local units; the compact
gap is 0.0414. The new neck is emitted at body scale, with its complete lower
and upper rings entering the existing coat and jaw. Only the skull is then
scaled. The original head turn and joint 11 still own the neck and head.

A fitted eight-sided cloth neckline replaces the projecting collar box.
It remains attached to the torso and uses the existing continuous garment
normals. The upper-sleeve cloth starts farther inside the coat in both LODs;
the authoritative shoulder, elbow, wrist and upper-arm bones are unchanged.
The change fixes garment attachment to the existing crouch and work pose; it
does not claim to correct every underlying body proportion or deformation.

The emitted-geometry regression is RED on the preceding source (four failing
cases, one passing budget check) and GREEN on the candidate (five passing
cases). It checks complete neck ends, head proportions, finite geometry,
joint ownership, 168 CPU shoulder attachments and 108 retained Float32 poses
with 216 shoulder attachments. An independent expanded sweep additionally
checks 1,176 retained sleeve/coat combinations across both LODs, six jobs and
seven bind/live work phases. All pass on the final candidate. The first
shallower sleeve inset failed eight animated checks and was replaced before
submission. Tested detailed bodies use four fewer triangles; compact counts
are unchanged. These are geometry results, not visual-quality verdicts.

All 29 combined focused contracts pass: the new geometry checks, retained
bind orientation, clipped posts, live courier framing, quiet-village follow
and the original W428 controls/rig contract. W428 now recognizes the cloth
attachment while checking that both LODs retain real elbow/wrist endpoints,
upper-arm/forearm joint ownership and tessellation. It also rejects rewriting
the solved shoulder, elbow or wrist during garment emission.

The dedicated browser workflow pins its immediate before source to
`0b17626e4181fd77dc635dad1890ff9161449a42` and restores immutable, complete
original Bram-harvest and Isolde-freight saves. It compares 390px and 1024px
full frames, named motion videos, unchanged actual poses, camera positions,
body submission paths and authority replay. Each scene advances 24 real
steps of 1/30 of an in-game hour over eight samples (0.8 in-game hours in total). The explicit shipped
reduced-motion preference removes camera easing variability; no clocks are
overridden, and real joint movement is required. The browser is SwiftShader,
so this is neither consumer-hardware performance evidence nor an unpaused
long-session test. The separate G088 transformation baseline is unchanged.

**Runtime result at source submission: pending.** Actual matched frames must
show connected necks and sleeves without a worse shoulder silhouette before
this focused visual repair can be accepted. The full commercial-quality goal
remains unachieved.

### Subsequent actual runtime and blind visual review

The exact-source human comparison completed successfully on `a640ea9`:
[run 47387199232](https://github.com/my-edutu/Ai_games/actions/runs/47387199232),
[artifact 15866994895](https://github.com/my-edutu/Ai_games/actions/runs/47387199232/artifacts/15866994895).
It records 72 observed frames, including 36 matched before/after pairs.
Authority, articulated rig and embodiment hashes match in every pair;
recorded camera differences are exactly zero. Every sequence contains nine
distinct real joint poses. Bram uses the retained skinned body and Isolde the
original detailed CPU body with real escrowed freight. No page/console or GL
errors, missing body paths or horizontal overflow were reported. The largest
candidate draw is 116,466 triangles. These are the tested views, not a new
Day-120 or hardware-performance result.

The broader four-world comparison also passed on this exact source:
[run 47387198664](https://github.com/my-edutu/Ai_games/actions/runs/47387198664),
[artifact 15869409502](https://github.com/my-edutu/Ai_games/actions/runs/47387198664/artifacts/15869409502).
All 384 samples complete, and the eight scene/viewport pairs retain the same
four final replay checksums listed above. The run compares `aec3e4b` with
`a640ea9`; it does not replace the official G088 acceptance comparison.

One fresh-context assistant reviewer inspected all sixteen full frames and additional
uncropped video samples under randomized A/B labels, without source access.
The mapping was A = `0b17626`, B = `a640ea9`. The reviewer prefers B's fitted
collar and more continuous shoulders, especially the unobstructed desktop
freight ending, but calls the overall change localized and modest. Crop
stems still obscure harvesting hands and tool contact. The mobile freight
ending hides almost the entire worker and cart behind timber. This is one
blinded critique of a focused repair, not the required multi-reviewer G088
LOOK/FEEL/PLAY acceptance.

### Actual shutter obstruction and material follow-up

The apparently disconnected freight neck is fully occluded by real scenery.
An analytical ray test of the actual emitted Isolde body, recorded pose/lens
and production shutter triangles predicts 447 of 447 exposed neck pixels
covered by the herbs-stall shutter at 390px, and 362 of 362 at 1024px. The
same method finds 393 exposed neck pixels and no shutter hit in the desktop
harvest frame. These are exact-mesh analytical predictions matched to the
screenshots, not a new browser pixel-readback measurement. The neck rings
remain inside the coat and jaw in these exact recorded poses.

The original fully open herbs stall is `MARKET_STALLS[3]`. A direct segment
test against its actual emitted triangles finds the mobile ending's eye to
target ray hitting its right leaf at fraction 0.347296, while the camera
reports zero blockers. The corresponding start rays hit its left leaf. The
camera model includes static market structures and live carts but omits
operating shutter leaves; loaded-courier full searches also inspect zero
hauling wrists, and a short cached-shot return bypasses current recertification.
These are the next bounded observer corrections. Real leaves, people,
parcels, routes and saved authority must remain unchanged.

Actual material slots also show the detailed neck, collar and tunic inheriting
the surrounding WOOD material, unlike the GENERAL face. Explicit skin/fabric
material scopes are under repair, with a new emitted-material regression
that is RED on `a640ea9`. No visual or performance result is claimed for that
unsubmitted follow-up.

## Observer and human-material follow-up after a640ea9

The source now derives the camera's eight live shutter envelopes from the
same seven-box leaf plan as the renderer. Static architecture retains its
existing spatial index; the current leaves are trailing live overlays, like
the actual carts. Opaque-scene and eye-collision filters include these leaves.
The full loaded-courier search now inspects both actual hauling wrists, and
short travel-cache hits pass current physical recertification. Ordinary work
cache entries also invalidate when the shutter pose changes.

The observer envelopes cover both the CPU clock and the Float32 shader clock.
An independent review found a real fixed-step counterexample at Day 201:
CPU opening 0.253 versus shader opening about 0.254 caused retained vertices
to escape the initial envelope. The corrected bounds union both rendered
poses with a rounding margin, and both cache identities include both opening
values. The regression also checks a shader-only change within the same CPU
opening bucket. No shader, hinge motion or world geometry changes are made.

Five pinned hashes at openings 0, 0.2, 0.5, 0.8 and 1 verify identical original
shutter coordinates, normals, colours, tags and 672 triangles. Detailed human
body emission now uses the same GENERAL material scope as the compact path,
ending before the separate cart and lantern. Explicit nested materials stay
intact. Across 36 real-emitter cases and 116,955 vertices, 30,060 material IDs
change but positions, normals, colours, joint tags and triangle counts do not.

All 37 combined focused contracts pass. The existing W125, W128, W187, W279,
W283 and W289 source contracts also pass. W289's isolated garment fixture was
updated to load the actual new material-scope dependency; its original 104
triangles and motion checks remain, with added material restoration checks.

### Strict visual gate remains blocked

The exact original freight snapshot contains a genuine body/plank intersection.
Actual transformed neck and head target centres penetrate the fully open
herbs-stall left plank by approximately 7.35 mm and 25.58 mm. Independent
emitted-surface checks also find neck, skull, collar and torso vertices inside
the wood. This is neither a ray epsilon issue nor merely an overlarge observer
envelope. Moving the camera alone cannot expose a point inside solid timber.

A read-only inward-swing feasibility check rejects a simple hinge reversal:
the leaf would cut through the upper countertop's lower 11 cm, and the four
perimeter stalls have no existing nonwalkable navigation footprint. Their
interior cannot be treated as a protected region. The patch preserves the
original leaves, people, routes and saved authority; it does not conceal this
separate physical/navigation defect by moving or removing scenery.

The successor browser runner compares the complete original worlds against
`3b90989`, retaining exact authority, articulated pose and real body-path
checks. Camera changes are intentional and recorded. An independent oracle
uses actual emitted triangles and the retained shader transform to test body,
neck, head and both hauling wrists, plus direct anatomical interpenetration.
Candidate freight requires zero hits at every sample. The known original
intersection therefore remains a strict acceptance failure unless a physical
repair resolves it. All 72 pose screenshots and four videos are collected
before reporting visibility failure, so failed views remain reviewable.
Runtime, authority, GL and other hard failures still abort immediately.

The earlier human geometry runner remains unchanged as the reproducible
`0b17626` to `a640ea9` comparison. Its workflow now invokes the integrated
visibility runner because this new change intentionally chooses different
camera positions. This is a replacement with a visibility requirement, not
an assertion that matching cameras demonstrates a camera improvement.

**Browser result for the new follow-up at submission: pending.** Source checks
pass; complete human visibility, safe physical navigation and the overall
commercial-quality goal do not pass on the known evidence.

### Reconciliation with concurrent wardrobe work

Before publication, the branch advanced through `9f61acb` to `3b90989` with
closed footwear, shared role headwear, a draped mantle and associated evidence.
The observer/material patch was merged with that current source without
conflict. Those geometry changes, their dedicated source contract, their
workflow gate, progress entry and review document are preserved. The successor
comparison now pins `3b90989` to isolate this follow-up; the historical `a640ea9`
images and obstruction diagnosis remain identified as earlier-source evidence.
The combined 37 focused checks and the wardrobe surface contract pass on the
merged source. The detailed fixture body now has 1,794 triangles because of
the preserved wardrobe changes; this is not a triangle saving attributed to
the material or observer repair.

An independent merged-source comparison against `3b90989` covers 36 real
emitter cases and 115,884 vertices: 28,116 material IDs change, with zero
position, normal, colour, joint-tag or triangle-count differences. The body
scope still ends before the live cart and lantern, and original deformation
and facing remain unchanged.


## Terminal shutter-visibility result on c6f6a78

The exact-source browser run
[47394688166](https://github.com/my-edutu/Ai_games/actions/runs/47394688166)
finished with a strict **FAIL** after completing every planned capture.
The baseline is `3b909890450db6253d025e89f568685b35b63731`; the candidate is
`c6f6a788b5bd12dd6e44733128e832dcb42801a3`. Immutable original saved worlds
and the separate G088 acceptance baseline were retained.

The downloaded
[artifact 15872068618](https://github.com/my-edutu/Ai_games/actions/runs/47394688166/artifacts/15872068618)
was verified by its SHA-256 and ZIP integrity. It contains 72 full PNGs and
four named videos, exact before/after source files, saved fixtures and
`evidence.json`. Capture completed in 200.931 seconds. No scenery was hidden,
no output frames were cropped and no clocks were overridden. Each scene
advances 24 real steps of 1/30 of an in-game hour: 0.8 **in-game hours**, not
0.8 real seconds. This fixed-step sequence cannot establish real-time
animation smoothness or physical-hardware performance.

### Integrity passes and strict failure

All 72 recorded rows preserve matched authority, articulated rig, embodiment,
shutter geometry and rendering paths. Each citizen has one actual body path:
Bram uses `resident-sculpted`; Isolde uses `original-cpu-detailed`. Drawn
triangles range from 64,324 to 116,426, below the 160,000 limit in these views.
Screenshot state/camera consistency, body-anchor framing and page-width
checks pass. Page, console and GL error counts are zero.

| Candidate view | Violations | Actual remaining defect |
| --- | ---: | --- |
| 390px freight, sample 0 | 5 | Neck and head inside shutter leaf 6; neck, head and observed-aim rays blocked |
| 1024px freight, sample 0 | 4 | Neck and head inside shutter leaf 6; neck and head rays blocked |
| Both widths, freight samples 1–8 | 0 | All tested shutter rays clear |
| Both widths, harvest samples 0–8 | 0 | No shutter visibility violations |

Neck and head target penetration is 7.3515 mm and 25.5838 mm respectively.
The retained original physical intersection causes the strict gate to fail.
It cannot be fixed by changing the observer position while keeping that
person inside the plank. The gate was not relaxed to accept it.

### Visible improvement and its limit

| Freight width | Baseline samples with blocked shutter rays | Candidate samples with blocked shutter rays |
| --- | --- | --- |
| 390px | 0, 1, 2, 6, 7, 8 | 0 |
| 1024px | 0 | 0 |

Direct inspection of the uncropped mobile end pair confirms a practical
improvement: the baseline presents a screen-filling shutter, while the
candidate shows the same courier and loaded cart. The candidate initial
mobile frame still shows an apparent separation between head and torso
where real wood intersects the neck. Harvest remains visually difficult:
crop stems conceal the hands and tool contact. Zero shutter-ray hits do not
mean that every aspect of work readability or character appearance passes.

The separate
[unpaused mobile/desktop worker workflow 47394687847](https://github.com/my-edutu/Ai_games/actions/runs/47394687847)
passes on the same source, including build, actual worker recording and
artifact upload. It does not override the strict visibility failure.
The larger repository suite still has failing workflows; no all-green CI
claim is made. The separate [four-world replay workflow 47394688228](https://github.com/my-edutu/Ai_games/actions/runs/47394688228)
subsequently completed SUCCESS on the same source and uploaded
[artifact 15874051714](https://github.com/my-edutu/Ai_games/actions/runs/47394688228/artifacts/15874051714).
This regression workflow result does not establish commercial visual acceptance
and does not override the stricter shutter-intersection failure.


### Fresh blinded still-frame critique

A second fresh-context assistant reviewer inspected eight uncropped freight
start/end images at both widths, under neutral X/Y labels with no source or
metadata access. X was the candidate `c6f6a78`; Y was baseline `3b90989`.
The reviewer decisively prefers X at the mobile ending, where Y hides the
person and cart. Both mobile starts and desktop endings are approximately
equal. The reviewer prefers Y at the desktop start: in X a vertical plank
covers more of the main person's head and torso, while a second person and
cart compound the overlap. Direct inspection of that pair confirms this
remaining composition problem.

The review identifies crowded freight silhouettes, rigid-looking arm/cart
relationships and competing timber structures. It concludes that these
stills show a targeted visibility improvement, **not** a convincing overall
commercial-quality transformation. This is one fresh-context assistant
critique of eight stills, not an external human panel, motion-quality verdict
or the required multi-reviewer G088 acceptance.


### Next acceptance work

Resolve real market/citizen clearance with a coherent physical/navigation
change, preserving original actors, real trade and deterministic replay.
Make crop work and freight handling legible across full mobile and desktop
sequences. Investigate the recorded warm scenery stalls with frame-indexed
measurements before choosing a caching change. Then verify the complete
initial-village, citizen-workday and grown-settlement experience against
pinned G088 and the commercial reference, with genuine independent critique
and consumer-hardware performance measurements. None of those broader
acceptance gates is passed by this focused observer/material repair.


## Remaining frame-stall investigation

Read-only analysis of the `0b17626` matched recording separates two observed
costs. The desktop freight rolling 48-frame profile records a 3,556 ms total
maximum, with stage maxima of 194.2 ms before geometry, 3,406.7 ms static
geometry, 113.1 ms dynamic geometry and 12 ms draw submission. The four stages
are mutually exclusive. Therefore the static stage occupies at least
3,556 - 194.2 - 113.1 - 12 = **3,236.7 ms (91.0%)** of the largest frame,
without assuming the independent stage maxima happened together. Mobile
freight likewise attributes at least 1,917.5 ms (88.7%) of its 2,161.4 ms
extreme to static preparation.

Those extremes occur only in the rolling summary, not in the 24 individually
retained frame samples. The freight sequence genuinely adds a cottage and
turns its physical camera substantially. Both real topology and camera detail
selection can invalidate housing partitions. The relevant warm path includes
`refreshIndependentHousing()`, `buildHomeClusters()`, civic-road residency and
`rebuildGroundAtlas()`. The evidence cannot identify which event caused the
long frame or separate mesh generation from synchronous driver/upload cost.
No caching-policy change is justified from those totals alone.

Harvest has a separate pre-geometry cost: that stage accounts for at least
76.4% of the mobile maximum and 69.1% of the desktop maximum. Its historical
`simulationAndSky` label also includes the live-work director, physical camera
search, sky, UI and driver work. Fixed simulation steps in this comparison
run outside the render interval. Camera planning is a profiling target, not
yet a proven sole cause.

The next narrow measurement is a frame-indexed freight trace with world time,
lot count, camera and actual housing/civic/atlas counter deltas, plus timings
for warm housing, civic and atlas refresh. Existing cold-scene audit data does
not time every warm housing update. Preserve every original building, road
and actor while locating the excessive rebuild. These software CPU/driver
observations establish no consumer-hardware FPS result.
