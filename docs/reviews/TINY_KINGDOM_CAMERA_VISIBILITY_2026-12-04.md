# Tiny Kingdom camera visibility and worker coherence — 4 December 2026

## Current status

**The commercial-quality goal has not been achieved.** Source
[`0b17626`](https://github.com/my-edutu/Ai_games/commit/0b17626e4181fd77dc635dad1890ff9161449a42)
contains the camera, GPU bind and idle-follow repairs. Seven focused workflows
succeeded, and the final matched comparison also completed **SUCCESS**:
[run 47371319112](https://github.com/my-edutu/Ai_games/actions/runs/47371319112),
[artifact 15862041927](https://github.com/my-edutu/Ai_games/actions/runs/47371319112/artifacts/15862041927).

That comparison covers four real saved scenes at 390px and 1024px, with
identical authority before camera actions and identical subsequent replay.
The harvest fixture actually exercises the retained detailed skin path in
both versions. The quiet-world click changes from a lost observation to
following an existing farmer, without creating employment or changing state.

The rendered comparison still shows disconnected-looking necks, crude human
forms, crop/prop overlap and difficult task readability. The fixes above are
technical progress; **LOOK / FEEL / PLAY transformation acceptance remains
FAIL / NOT PROVEN**. The G088/commercial-reference comparison and physical
hardware performance have not been accepted. PR #64 remains open and draft.

Repository-wide CI remains non-green: the W125 camera integrity step passes,
but its wider workflow stops at the existing W297 harness's missing
`nearBuildingScreenCoverage` dependency. Historical pending statuses below
describe submission time; this section records the later observed outcome.

The next source increment repairs the emitted neck, collar and sleeve
attachments. Its geometry contracts and independent animated-mesh review
pass. The dedicated matched browser comparison is pending at submission;
no rendered improvement or transformation acceptance is claimed for it yet.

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
1/30-second simulation steps over eight samples. The explicit shipped
reduced-motion preference removes camera easing variability; no clocks are
overridden, and real joint movement is required. The browser is SwiftShader,
so this is neither consumer-hardware performance evidence nor an unpaused
long-session test. The separate G088 transformation baseline is unchanged.

**Runtime result at source submission: pending.** Actual matched frames must
show connected necks and sleeves without a worse shoulder silhouette before
this focused visual repair can be accepted. The full commercial-quality goal
remains unachieved.
