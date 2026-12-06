# Ballast character acting candidate — 2026-12-06

## Scope and status

This opt-in extension adds Pip's `push` and `return` interaction poses to the existing adventure wrapper. It does not change character geometry, rendering batches, authority, trolley state, scene timing, the default chapter, or the resonance interaction branches. `characters.js` and `adventure-rig.js` are unchanged. The character builder owns only `adventure-pose.js`, `tests/phase3/maze-ballast-character-acting.test.cjs`, and this note for this increment.

The owned implementation and tests are **frozen for integration and actual recorded review**. Tests do not establish weight, appeal, pacing, camera readability, or commercial quality. The earlier Round 8 candidate remains separately frozen in the coordinator's immutable capture checkout; this work extends the main worktree only.

## Agreed presentation contract

The actor consumes the existing `interaction` fields: `kind: 'push' | 'return'`, normalized `phase`, `approaching`, the current physical `target`, and optional `hold`. Existing `heading`, `moving`, and measured `travelDistance` continue to drive facing and walking. No new private state or target is supplied to the actor.

| Phase | World/scene responsibility | Actor presentation |
| --- | --- | --- |
| Approach, ideally completed by 0.20–0.22 | Move the shown actor to its actual task stance; publish `approaching: true` until there. | Retain walking support and anticipate the task. A target cannot change the approaching body, head, or contact arm. |
| 0–0.32 | Hold the trolley/crank at its starting position. | Establish staggered support and load the chest/pelvis. The left glove reaches full current-target contact by 0.28. |
| 0.40–0.86 | Roll the actual trolley using `smoothstep((phase-.40)/.46)`. During a push, move Pip by the same disclosed displacement; during a return, Pip stays at the winch. Animate the prop before sampling its physical grip. | A push retains a forward chest and transfers pelvis support between measured steps. A return carries the chest through the existing crank pull. |
| 0.86–1 | Settle the actual trolley/pressure mechanism. | Unload while following the supplied grip; settle existing feet before final stance placement. |
| Target/task withdrawn | Continue ordinary public presentation. | Resolve the free contact arm through the existing bounded release; clear the load pose. |

The coordinator selected a bounded 5.4-second initial push/return presentation, synchronized with the public host/worker delivery. This timing is a recording candidate, not an accepted perception result. It preserves a slower loaded action without changing ordinary travel/resonance timing. The actor introduces no second delay or independent phase restart.

The world contract is `ballastAction()` for the disclosed action and progress, `animate(..., {activeBallast:{tick,phase}})`, `ballastAnchor(kind, target, side=-1)` for the actual attached left grip, and `ballastObject()` for the active physical object. The character reads none of the trolley coordinates or puzzle state directly.

## Physical character choices

Pip pushes the wheeled trolley with the **left** glove. The right glove continues to carry the original lantern, held outboard as a counterweight. The left arm remains the original two-link chain. The existing bounded chest-reach correction is retained; the actor root and limb lengths are never changed by posing.

The push has a forward-loaded chest, lowered pelvis, restrained head counter-rotation, and a distinct staggered stance. While the scene supplies real forward displacement, the pelvis crosses between the measured supporting legs and the other boot lifts. Phase alone cannot advance the walking cycle. Stopping, including a pause during the roll, starts from the existing foot contacts and places the final stance over a bounded interval instead of snapping the boots to it.

`return` uses the existing wheel's brace/pull/unload envelope with a separate stance identity. It represents the actual winch's single adjacent trolley reversal. It does not pull the trolley with Pip's body, create another arm, add a second authority action, or invent a path to the trolley.

Geometry agreed with the world/scene builders and checked against their actual moving fixtures: the rear crossbar lies 1.20 world units behind the trolley centre at y=0.95, with its left grip at lateral -0.24. Pip's root stands 1.65 units behind the displayed trolley centre, facing the disclosed push direction, at the existing character scale 1.12. This places the handle 0.45 units in front of the root. The return stance uses winch-cell centre plus `(0.52, 0, -0.19)`, heading π.

The nominal push stance passed all four directions. Two additional offset samples passed: setback 1.58/lateral -0.07 and setback 1.72/lateral +0.07. The checks bound glove-centre error to less than 0.025 world units for push and 0.035 for return from phase 0.28 through 1. A ray must also meet an actual grip surface within 0.08 units of the target. Actual shoulder-to-elbow and elbow-to-glove lengths remain unchanged. These are sampled geometric tolerances, not approval of the visible performance.

## Focused evidence

The first focused actor invocation failed two of three new checks against the prior source: no load transfer during pushing and no true crank stance for `return`. The conditional implementation then passed all three. A separate stopping check exposed an immediate foot replant after loaded movement; the stop transition was revised and verified for both an intermediate pause and completed roll.

Five actor checks pass: loaded support transfer with the occupied lantern hand, return effort, no walking from zero travel, non-teleporting stopped contacts, and no future-target influence during approach.

Two actual-world contact checks also pass. They sample the four public push directions and two bounded stance offsets against the live rear crossbar, verify actual surface geometry at the target and original arm lengths, retain the initial planted foot during load travel, check the real helmet against interior chords of the modeled handrail, and follow the real winch grip through a full reversal with a static reduced-motion hold.

The first actual-world invocation passed six of seven checks and failed helmet/handrail clearance during the push. A small increase in chest height fixed that collision while retaining the lowered pelvis and connected knee load. The grip coordinates and original links did not change.

The final affected invocation passes **33/33**: the seven new ballast checks plus all retained Round 8 acting, Round 7 connected-contact, and adventure-motion tests. This includes the actual resonance wheel/latch contact, distance partitioning, terminal-state behavior, resource identity/disposal, and legacy opt-out. The old character constructor source is unchanged.

```sh
node --test tests/phase3/maze-ballast-character-acting.test.cjs tests/phase3/maze-adventure-acting-round8.test.cjs tests/phase3/maze-adventure-character-contact-round7.test.cjs tests/phase3/maze-adventure-motion.test.cjs
```

Owned-file `git diff --check` is clean. Separate world, host/worker, authority, and rendered integration checks belong to their respective owners.

No browser, decoder, performance profile, render approval, commit, or default-chapter change was performed by the character builder. A fresh independent critic must assess the subsequent integrated actual recordings.
