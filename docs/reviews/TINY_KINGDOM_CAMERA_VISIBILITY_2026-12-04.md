# Tiny Kingdom camera visibility and worker coherence — 4 December 2026

## Requirement and scope

Continue the transformation work on draft PR #64 by keeping the real worker's
body and hands visible through the actual village geometry. This is a camera
correctness repair. LOOK / FEEL / PLAY transformation acceptance and the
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

**Browser gate at implementation commit: pending.** The local environment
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
- **Rollback:** revert this cohesive camera repair commit on the draft branch;
  no world-save migration or data repair is required.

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
W549 run or constitute a repository-wide green result. The new matched
runner and the follow-up source changes require their own terminal browser
results before this checkpoint can be promoted.

The idle-follow regression in `scripts/tiny-kingdom-watch-life-contract.cjs`
reproduced two failures before the fallback, then passed **4/4**. It covers
an actual resting farmer, a traveling farmer, retained active-harvest
priority and an honest absent-subject response. The combined clipped-post,
courier, foreground-bind, idle-follow and existing controls contracts pass
**24/24 locally**. The browser runner and W549 spec also parse successfully.
