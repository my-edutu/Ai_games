# Tiny Kingdom camera visibility repair — 4 December 2026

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
