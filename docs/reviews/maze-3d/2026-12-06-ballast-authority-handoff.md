# Ballast chapter authority handoff — 2026-12-06

## Status and ownership

**Historical first candidate: independent authority review rejected it with findings BA-01 through BA-04.** The evidence below records that original candidate, not approval of its restore or acoustic boundaries. The repair candidate and preserved failures are documented in [the authority repair record](2026-12-06-ballast-authority-repairs.md) and require independent re-review. This is not a commercial or entertainment approval. The builder changed only Maze private TypeScript, focused test files and its own plan/review documents. The integration owner added the single `MazeLayoutId` literal in shared contracts. No public renderer, default `ADVENTURE_CONFIG`, browser, recording, commit, push or deployment was changed by this builder.

Opt in with `layoutId: 'tideglass-ballast-v1'`, `width: 17`, `height: 11`, `profile: 'chambers'`, no keys/traps and one guardian. The normal `partial-observation` policy implements the chapter. Existing `tideglass-resonance-v1` remains the default selected by the public host. The chapter is an alternative authored episode; a multi-chapter episode director is not included.

## Actual mechanical difference

Pip must push two solid weighted trolleys onto their matching pressure sockets. Pushing requires an adjacent reciprocal passage behind the trolley, and the destination must be a real adjacent rail cell. Pip advances into the trolley's vacated square. Walking and guardian movement cannot pass through a trolley. Trolley noise can attract Thornback. A correct pair latches the counterweight bridge, whose ordinary door collision guards the hidden exit.

The original authored grammar has three rail structures: a crossing and parking siding, a longer branch with sidings, and a bent delivery spur. Four reflections produce twelve structural variants. Seeded assignment of the single/double stone markings creates twenty-four combinations. This is a bounded authored possibility space, not a claim of unlimited puzzle diversity. The normal corpus uses six or seven pushes on two axes; the required standing side and occupied junction constrain the order. The pressure sockets use directly visible load markings. There are no hidden rotor answers or numeric inscriptions to combine.

Wrong-weight loading is a legal unsolved arrangement. A discovered hand winch reverses the retained push stack, one actual adjacent trolley movement per crank. The actor stays at the winch, one tick elapses, and the crank makes noise. An occupied return destination rejects atomically without moving either actor or load. The push stack is capped at 96; another push at the cap requires using the return mechanism. Returning a correctly loaded trolley does not undo an already latched bridge. Presentation must show its ratchet/latch accordingly.

The hall's perimeter remains walkable around any placement of the two loads on its rails. The focused suite enumerates every two-load placement for each grammar and verifies a real route from every unoccupied hall square to the winch. Checkpoint recovery retains the map, object knowledge and own push trail, and selects an unoccupied learned checkpoint if an added checkpoint is subsequently occupied by a trolley. Existing explicit `checkpoint-recovery` events remain the only actor relocation mechanism.

## Trust boundary and budgets

`world.ballast` owns the private grammar identity, complete rail and socket geometry, live loads, latch and push history. `adventure.ballast` is perception and own-action memory. It publishes discovered rails, discovered socket markings, witnessed or causally remembered load positions, a discovered winch, the number of remembered reversible pushes and the tick of Pip's own successful lantern counter. It does not publish the seed, generator variant, grammar identity, private solver witness, guardian patrol, guardian facing, target or pause deadline.

`chooseBallastAction` accepts only `MazeObservation`, `MazeBeliefState`, the public width and Pip's prior intent. It has no `MazeState`/`MazeWorld` input. The pure spatial search receives an explicitly constructed graph: learned cells in the policy, full truth in the separate validator adapter. The policy never imports `solveBallastWorld` or receives its witness. Missing knowledge produces frontier exploration. A current guardian can invalidate the walking prefix to a pushing side without becoming a permanent fictional wall.

The trolley search is capped at **1,800 visited/expanded macro states**, with at most two loads, twenty-four rail cells and 187 learned cells. Each macro state flood fills the bounded walking region, then considers at most eight pushes. The queue is capped at the same state budget. The chosen walking search is also bounded by 187 cells. Frontier/path queries are finite and bounded by the learned graph. `nodeExpansions` records trolley states plus the selected route, not all candidate routing work and not wall time; its observed peak is not a hardware performance claim.

Trolleys refresh from private authority only while currently visible. A return can update a remembered load by reversing Pip's own known push, while preserving its old `lastSeenTick`; that inference is not reported as a fresh sighting. Accepted pushes record their new view before a guardian capture can relocate Pip, so the just-witnessed destination survives a setback. The hidden exit is still learned through ordinary visibility.

## Rendering and audio integration contract

The public render snapshot already carries the additive `adventure.ballast` object. Existing `dials` and `inscriptions` arrays are empty for this family; the new world has `world.ballast` and **no** `world.adventure` rotor puzzle. Branch public presentation by the public layout ID or the presence of `adventure.ballast`.

| Public field | Meaning and rendering requirement |
| --- | --- |
| `ballast.trolleys[]` | `{id, cell, mass: 1\|2, lastMovedTick, lastSeenTick}`. Render distinct etched single/double stone loads. A remembered position is not a live sighting; use current visibility and the witness tick. |
| `ballast.plates[]` | `{id, cell, requiredMass: 1\|2, engaged, lastSeenTick}`. The marking is visible on discovery; engagement is last observed and may be stale. |
| `ballast.railCells[]` | Discovered rail tiles only. Connect rail geometry only across the snapshot's actual reciprocal passages. The hall requires continuous flat or sloping physical support between connected rails. |
| `ballast.winch` | `null` until discovered, otherwise `{id, cell, instructionsRead}`. The return action occurs at this physical station. |
| `ballast.pendingReturns` | Number of Pip's own retained pushes. A crank removes exactly one. |
| `ballast.lastCounterTick` | Pip's own witnessed successful lantern counter, or `null`. This is not an enemy cooldown timer. |
| `adventure.activity.kind` | Adds `push` and `return`; `read` also teaches the winch. `cell` remains Pip's actual action location. |
| Landmark styles | Adds `ballast` and `winch`; other common landing/conservatory styles remain available. |
| `adventure.bridge` | Existing observed door contract. Two correctly loaded sockets cause an actual latched open state. Offscreen memory does not update invisibly. |

| Semantic event | Causal data |
| --- | --- |
| `ballast-instructions-read` | `{id, cell}` for the inspected winch. |
| `ballast-pushed` | `{id, from, to, actorFrom, actorTo, mass}`. The trolley moves one adjacent square and Pip occupies its previous square. An ordinary `move` event records Pip's same movement. |
| `ballast-returned` | `{id, from, to, actorCell, winchId, remaining}`. A single real reverse displacement; Pip stays at the crank. |
| `ballast-plate-changed` | `{id, cell, engaged}` after a real occupancy change. |
| `ballast-bridge-opened` | `{id}` for the latched bridge. |

Integration still needs visible weight-bearing push contact, wheel/rail movement, cable/crank return causality, pressure/socket depression, the counterweight release and latch, appropriate camera coverage, matching semantic audio, and spectator goal copy. These have not been rendered or approved here. Do not present the new opt-in chapter as visually integrated merely because its public data are available.

## Observed red/green work and failures retained

1. The initial chapter test failed with `RangeError: layoutId` before implementation, then passed after versioned generation and rule wiring.
2. The first autonomous test failed at tick 425 with `stagnation` because the old rotor policy never performed spatial pushes. It passed after the knowledge-only spatial policy was added.
3. Restore failed with `invalid adventure state: chapter config` under the resonance validator. A separate ballast validator now checks immutable seeded geometry, live occupancy, the exact reversible push history, learned facts, bounds and lifecycle.
4. The new corpus exposed that the shared runtime freezes its last running perception after exit. The ballast validator now enforces exact live visibility while running and permits that legitimate terminal boundary. It continues to reject invented undiscovered knowledge.
5. Held-out seed **`ballast-held-out-6` at visibility radius 1** reached tick 700 with five pushes and 73 recoveries. It repeatedly abandoned a selected retreat as soon as the guardian disappeared from the short view, then tried the same working position. A focused red test failed at tick 400. The fix keeps the chosen approach to cover, retains observed stun/capture uncertainty briefly and uses Pip's own successful counter tick to avoid claiming an instant recharge. The same fixture now escapes at tick 136 with three recoveries.

The ordinary-corpus guard test checks actual counter/recovery responses rather than forcing a capture. A temporarily improved policy that avoided every capture in the first 24 seeds was not made worse to satisfy a desired loss rate. The additional structural variant and lower-visibility held-outs supply actual recovery evidence.

## Functional evidence

Latest build: `npm run build` passed. Latest ballast suite: **14/14** passed. The prior combined selected invocation passed **66/66** including thirteen ballast checks plus the unchanged resonance, pacing, observed guardian, partial-observation and runtime checks. The subsequently added fourteenth ballast check contains the 24 held-out restore runs and also passes. No broad catalogue, native render, recording, load or performance test was run by this builder.

```bash
node --test tests/phase2/maze-ballast-adventure.test.cjs
node --test tests/phase2/maze-resonance-adventure.test.cjs tests/phase2/maze-resonance-pacing.test.cjs tests/phase2/maze-guardian-tideglass-resonance.test.cjs tests/phase2/maze-observation-ai.test.cjs tests/foundation/maze-runtime.test.cjs
```

| Declared corpus | Observed result |
| --- | --- |
| `ballast-corpus-0` through `ballast-corpus-24`, visibility 3 | 25/25 escapes, all twelve structural variants and three grammars; 47–98 ticks; six/seven pushes; 39 actual lantern counters and one checkpoint recovery. Largest reported trolley-plus-selected-route expansion count: 147. |
| `ballast-held-out-0` through `ballast-held-out-7`, each at visibility 1, 2 and 4 | 24/24 escapes; 37–136 ticks; zero–three recoveries per run. Periodic snapshot restoration and parallel continued execution match state checksums and complete event streams. |
| Wrong-weight socket loading | Legal wrong arrangement leaves bridge closed; ordinary AI subsequently replans and escapes. Separate physical cranks restore the initial arrangement one square per action. |
| Private-world invariance | Changing unseen load positions, private push history, variant, seed, guardian patrol/facing/target leaves identical sanitized observations and identical selected decisions. |
| Restore corruption | Resigned checksums cannot legitimize changed rail geometry, unsupported load positions, invented own-action history, inconsistent latch state or fabricated winch knowledge. |

### Existing resonance replay identity

The Maze source from checkpoint **`94f7cb3c28a7fd2de18b083cd4759cad1b8a3cf1`** was compiled in memory with the installed TypeScript transpiler and run against the same pinned shared dependencies. Its full per-step state checksums and event-stream checksums were compared with the candidate source, not just final results. All four traces matched exactly.

| Seed | Escape tick | Matching state boundaries | Event checksum |
| --- | ---: | ---: | --- |
| `resonance-first-light` | 79 | 79 | `b39f3cba` |
| `held-out-play-0` | 97 | 98 | `20284669` |
| `held-out-play-7` | 79 | 80 | `1d2e9d9f` |
| `independent-authority-v1-0` | 72 | 72 | `9a0e58ba` |

Some state counts differ from tick-plus-one because explicit checkpoint recovery advances an additional tick. This was equal in the checkpoint and candidate runs.

## Open review gates

The fresh authority critic must assess the legal action model, wrong-action recovery, partial-observation discipline, save invariants, bounded planning and compatibility. The world/integration builders must implement the real public mechanism and conduct an independent rendered Gauntlet. The three small authored structures establish a second puzzle family; they do not establish long-form content variety, sustained entertainment, a commercial-quality episode sequence or superiority to reference games. No builder approval, native animation/audio result, accessibility result, target-hardware measurement or extended endurance claim is supplied here.
