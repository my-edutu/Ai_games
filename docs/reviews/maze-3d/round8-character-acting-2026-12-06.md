# Round 8 character acting candidate — 2026-12-06

## Status and reason for revision

This is an implementation handoff for an actual integrated recording and a fresh independent critic. It is **not a visual acceptance, commercial-quality claim, performance result, or approval to ship**.

The Round 7 masked review narrowly preferred the unchanged baseline A over candidate B; both failed the requested character-quality standard. That result is retained. The passing Round 7 contact tests did not establish a visible animation improvement. The controlling feedback is in [the independent review](2026-12-06-round7-character-independent.md), with the locked verdict at `/workspace/scratch/8fc9c3a71c3f/round7-character-critic/locked-masked-verdict.md`.

The builder inspected the review and the actual A/B native crop sheets for mechanisms, traversal, guardian/cover encounters, and escape, plus the supplied Little Nightmares II and Luigi's Mansion 3 diagnostic detail images. The relevant failures were an overlapping mechanism stance, little torso effort, weak support transfer, whole-body guardian rotations without layered attention, fixed concealment poses, and an ending that held a small arm change. The recorded A/B samples are sparse; no continuous-motion or audio judgment is claimed from these still sequences.

## Owned implementation

Only `public/ai-maze-escape/characters.js`, `public/ai-maze-escape/adventure-pose.js`, the focused Round 8 test file, and this note are changed by the character builder. `adventure-rig.js` remains unchanged. Scene/camera, authoritative state, world/cover/refuge, checkpoint transition, and HUD changes belong to the coordinator and their respective builders.

### Mechanism work and carried lantern

Pip now establishes a wider, fore/aft staggered stance through two sequential foot placements. A completed placement retains its world contact through a held task and consecutive wheel turns. The pelvis lowers, shifts across the supporting legs, and carries the chest and shoulder through a forward brace, a backward pull, and an unload. The existing physical arm links solve toward the actual currently supplied moving wheel/latch point. A bounded chest correction keeps that point within the original arm reach; it does not stretch the links or translate the actor root.

The left glove is the contact hand. The right glove continues to carry its existing lantern and moves outboard as a counterweight. The lantern remains attached to that glove and hangs upright. No second empty hand, extra grip, added wheel rotation, or puzzle outcome is implied.

| Published phase | Character presentation |
| --- | --- |
| `interaction.approaching === true` | Anticipate with the free arm/head while retaining the measured walking pelvis and planted gait. Ignore the target as a physical grip. |
| `phase` 0–0.32 | Place the two feet and load the stance. Blend the left glove to the current target, reaching full contact by 0.28. |
| 0.40–0.86 for `kind: 'tune'` | Carry the torso/shoulder through the pull while following the same supplied wheel grip. This matches the world mechanism's existing turn interval. |
| 0.86–1 | Unload through the torso while retaining the supplied target. |
| Task/target withdrawn | Resolve the free arm toward its normal pose over a bounded 0.38 seconds, without retaining a stale world target. |

The host continues to own task timing, root translation, route, wheel rotation, and completion. Existing inscription/latch contact remains supported.

### Locomotion, stopping, and concealment

The retained distance-driven contact solver now supports authored stance placements as well as walking. The walk adds a larger lateral pelvis transfer, shoulder counterbalance, and loading through the supporting leg. A turn uses bounded chest lag and head counter-rotation from the actual presented root turn. A stop briefly compresses the pelvis/chest and settles the two feet. Zero measured movement still cannot advance the walking cycle.

Concealment lowers the torso and hips, folds the connected knees, and moves the carried light down. A public guardian notice compresses the body and leads with the face/free hand. During a public search or investigation, a concealed Pip alternates the held guardian bearing with a short check along Pip's already supplied route heading. The peek does not stand the torso. The local watch clock remains bounded and continues during prolonged concealment.

A small geometric observation at the adventure's scale of 1.12 measured the actual connected Pip eye at world y=1.018–1.090 across settled hidden search/peek poses. This is a rig-height fact for the world cover check, not proof of screen readability or concealment quality.

### Guardian attention

Only `createWarden({ adventure: true })` receives the new mode-driven performance. The default legacy constructor retains its prior behavior.

A public `search` or `investigate` mode drives a neutral held scan: the eyes lead, the mask turns, and the carapace follows by a smaller delayed amount. Antennae, jaw, and body compression participate. The scan has no target coordinate. For adventure guardians, `attentionHeading` is ignored unless the current public mode is `pursue`; this protects against accidentally looking at a hidden Pip during a search. The coordinator additionally suppresses pursuit bearings when Pip is hidden and holds search root heading stable.

Reduced motion retains a static search silhouette. The existing original mesh hierarchy, optical parts, limb links, materials, batch topology, and disposal behavior are reused; no render geometry or texture is added.

### Arrived escape and recovery

`arrivalPhase` is a shared 0–1 phase after Pip has visibly reached the actual escape destination. The coordinator uses nominal 1.8-second age with a minimum number of shown draws: `min(age / 1.8, arrivalDraws / 5)`, capped to 1. The character consumes that phase without inventing travel.

| Arrival phase | Character presentation |
| --- | --- |
| 0–0.25 | Compressed arrival and a distinct head/chest look-back. |
| 0.25–0.65 | Chest rises; the free arm opens; the occupied lantern arm participates in a bodily release. |
| 0.65–1 | Shoulders and lantern lower into a settled stance. |
| 1 | Stable final pose; reduced motion uses this settled pose directly. |

The existing recovery hold/rise remains available from the supplied recovery phase. The coordinator owns the truthful fade-out/apply/fade-in checkpoint boundary and aligned public HUD. This revision does not invent a guardian impact, attack, transit route, or hidden capture explanation.

## Public presentation contract

- `guardianMode`: current publicly supplied `patrol`, `investigate`, `search`, `pursue`, or `null`, sent to both actors. An explicit null prevents a stray bearing from driving Pip's threat pose.
- `attentionHeading`: the already disclosed visible bearing. Guardian search/investigate deliberately do not use it as a current Pip target. Pip uses only a bearing supplied with a present public mode.
- `interaction.approaching`: true during the coordinator's actual task-stance approach; phase is zero and the known target can be supplied without claiming contact.
- `arrivalPhase`: shared, shown-arrival phase above. Existing result aliases and the standalone local fallback remain compatible.
- Existing `heading`, measured `travelDistance`, `presentationDelta`, `hidden`, recovery phase, and result remain host-owned. No new game-state authority is introduced.

## Focused verification

The first five new acting checks failed against the Round 7 implementation. After the revision, the following affected suite passes **45/45**:

```sh
node --test tests/phase3/maze-adventure-acting-round8.test.cjs tests/phase3/maze-adventure-character-contact-round7.test.cjs tests/phase3/maze-adventure-motion.test.cjs tests/phase3/maze-3d-characters.test.cjs
```

The seven new Round 8 checks exercise actual connected geometry and public-state behavior: distinct loaded boots and occupied lantern hand; moving world-wheel grip through the torso effort; no premature distant grip during approach; independent guardian head/eyes with opposite illicit target bearings producing identical search; static reduced-motion search; low notice/peek including prolonged concealment and missing public targets; and distinct arrival stages followed by a settled hold.

The retained suites cover actual boot/claw/pincer deck clearance, planted support versus airborne swing, distance partitioning, stopped movement, bounded turning/relocation, recovery, original terminal losses, moving wheel and inscription latch contact, disclosed sightlines, stable resource identity and disposal, and all 19 legacy character behaviors. `git diff --check` is clean for the owned changes.

No browser, rendering benchmark, video decoding, or CPU/resource comparison was run for this revision. No performance gain is claimed. These tests establish bounded geometry and state contracts; they do not establish animation appeal, readable effort at game scale, continuous foot quality, or commercial parity. The integrated native recording and independent critic remain the acceptance evidence.
