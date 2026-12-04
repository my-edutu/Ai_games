# Engine revision 3: authored sequences and input outcomes

Implementation handoff, 4 December 2026. This document reports software checks. It is not a visual, mobile, entertainment, or commercial acceptance verdict. The independent engine critic owns acceptance of this source revision; the root task owns rendered capture and performance evidence. Existing R1/R2 evidence has not been changed.

## Scope and compatibility

The runtime edits are confined to `src/endless/authority.mjs` and `public/eko-run/endless/runner-worker.js`. The renderer and legacy engine are unchanged by this work.

The save envelope remains version 1. `ENDLESS_RULE_REVISION` is now 3. The checksum of an incoming envelope is verified before migration. Revisions 1 and 2 are accepted explicitly; unsupported revisions are rejected.

Revision 1 retains the conservative migration that examines **every** resolved hazard in a legacy row. Missing precise resolution metadata cannot create a new clean-clearance bonus. The genuine R1 fixture with `[false, true, false]` remains unchanged and its regression still passes. District index 5 remains Island Link, including the earlier naming migration.

Revision 2 migration preserves active hazards, coins, player state, outcomes, history, counters, record provenance, and the existing generation cursor. New authored sequences begin at that cursor. Existing geometry is not regenerated when a checkpoint loads. All newly generated sequence boundaries use the new rear-based spacing rule.

`tests/eko/fixtures/genuine-r2-pre-sequence-save.json` was captured from the actual revision 2 module before these edits: seed `genuine-r2-pre-sequence-migration`, hard difficulty, AI mode, starting district 2, tick 650, distance 152.903743 m, score 2290, three lives. Its original state checksum is `12bbd747`. It is not a stripped revision 3 state.

## Encounter design

The old repeated eight-row grammar is replaced by 18 district-authored sequences and four shared single-front patterns. Each district has three unique sequences. Sequence selection uses a deterministic shuffled seven-card bag that changes between cycles. The bag, sequence names, front count, and outcome grouping are not sent to the pilot.

Each district sequence has two or three fronts. Front offsets vary in 22–28 m beats. The next independent encounter begins at least 34 m beyond the **actual last collider rear**, with the existing small spacing variation and rest beat added. A long bus on the last front therefore contributes its complete length to spacing and outcome settlement.

| District | Authored sequences | Physical decisions |
| --- | --- | --- |
| Yaba | Campus switch; courier crossover; crossing gates | Jump-to-slide transitions, cross-lane delivery routes, and an optional final barrier line |
| Balogun | Stall weave; loading cut; awnings | Canopy routes around bus/loading blocks, a clear side route, and slide-to-jump-to-slide choices |
| Marina | Bus bays; waterfront switch; promenade | Consecutive occupied bays, a required cross-road move, and barrier/drain reward choices |
| Oshodi | Loading zigzag; roadcrew; platform cut | Traffic openings that shift between fronts, mixed roadworks, and a later full-road jump |
| Victoria Island | Low-high-low; service court; terrace choice | Alternating body-height requirements and simultaneous clear, jump, or slide alternatives |
| Island Link | Expansion joints; maintenance slip; bridge weave | Drain crossings, maintenance detours, and canopy/roadwork alternatives between traffic blocks |

Mixed fronts offer a visible nine-coin maneuver trail and a three-coin clear-lane trail. A richer route can require a jump, slide, or a different lane at the next front. Whole-road barriers, drains, canopies, and a simple bus opening remain as shared single-front patterns. No new obstacle type or render dimension has been introduced.

The current finite catalog has 120 distinct spatial/reward variants: 18 district sequences with six lane permutations, plus four shared patterns with three reward-lane positions. The seed corpus confirms that all 120 occur. Names alone are not used to count geometry: the test compares actual hazard type, position, dimensions, and reward positions.

## Physical validation and bounded observations

The old validator stopped after the first front and could accept a later completely sealed road. A new RED regression reproduced that false acceptance before the validator changed.

`validateEncounter` now runs a complete constructive witness from each of the three entry lanes at 25 m/s. Each witness uses the actual public policy, 38 m observation range, 12-tick reaction delay, six-tick decision cadence, 60 Hz movement integrator, coin collection, and swept collision. It continues beyond the final collider rear. The returned witness includes timed commands, not a generator-supplied safe lane.

A failed check means this bounded policy did not produce a witness. It does not claim to exhaustively prove that no human route exists. Successful checks are concrete physical traversals. A bounded 256-entry cache keys the full normalized geometry and reward layout; it reuses identical structural checks across seeds. No cached proof is keyed solely by a name or seed.

The minimum measured visibility warning is 1.4024 seconds at 25 m/s, before reaction delay. Visibility and reaction constants were not reduced. Snapshot renderer range remains 56 m; the pilot sees only its 38 m public observation. Sequence identity, deck order, hidden content, seed, and score breakdown remain outside observations.

Whole-sequence outcome accounting remains shared between human and autonomous play. A contact on any front fails the sequence. That failure survives retirement of the earlier collider. The sequence settles once after its last collider; a failed sequence awards no clean bonus. A specific compound regression verifies this across actual entity retirement.

## Pilot choice and truthful explanations

Optional maneuver cost is 1.4 with three lives, 2.0 with two, and 3.4 with one. The cost uses only the visible life count. A constructed observation with identical hazards, coins, player position, and reaction memory selects the nine-coin canopy line at three lives and the three-coin clear lane at one life.

The intent text now distinguishes “Take the richer slide line,” “Take the richer jump line,” “Choose the clear lane,” and ordinary maneuver alignment. It no longer calls a selected jump/slide hazard a clear approach. The policy remains deterministic and does not inject mistakes to manufacture drama.

## Public result addition

`snapshotRun` adds this derived field:

```js
scoreBreakdown: {
  distance: Math.floor(state.distance) * 10,
  collectibles: state.coinCount * 25,
  flow: state.trickScore,
}
```

The score formula is unchanged. The three components sum to `snapshot.score`. This field is not included in `observeRun` and is not new mutable save state. A restore/serialize regression verifies that it remains derived consistently.

## Input outcome protocol

The initial worker handling result is unchanged:

```js
{
  type: 'input-result', epoch, inputId, actionIndex, action,
  appliedTick, status: 'applied' | 'buffered' | 'no-effect' | 'rejected',
  reason // optional for initial results
}
```

An initially buffered command receives one later terminal result with the same correlation fields and `terminal: true`:

| Terminal status | Reason | Meaning |
| --- | --- | --- |
| `applied` | `executed` | The buffered jump or slide actually began |
| `no-effect` | `expired` | Its physical buffer elapsed without execution |
| `no-effect` | `superseded` | A later command replaced the buffer |
| `rejected` | `run-restarted`, `run-ended`, `mode-changed`, or `authority-stopped` | The owning control/run lifecycle ended the pending command |

The terminal `appliedTick` is the outcome tick. The consumer should retain the initial worker-handling latency and separately update the terminal state. Results are forwarded once from the authority's semantic events; the rolling history is not repeatedly acknowledged. Queued requests also receive rejection on run end.

Pause freezes pending-buffer lifetime. A restored checkpoint preserves the physical buffer durations but clears the former worker session's input correlation metadata. This prevents an old pending command from terminating a newly issued command that happens to reuse its ID. A separate RED regression reproduced that cross-session collision before the worker change.

## Verification

Reproduction:

```sh
node --test tests/eko/endless-authority.test.cjs
node --test --test-name-pattern='R3' tests/eko/endless-authority.test.cjs
git diff --check -- games/eko-street-run/src/endless/authority.mjs public/eko-run/endless/runner-worker.js tests/eko/endless-authority.test.cjs
```

The initial expanded full authority suite passed 24/24 tests. It included 30,000 sampled encounter validations, 10,000 in each named difficulty cohort; all are conservatively tested at 25 m/s. This is a sampled seed corpus, not exhaustive validation of all seeds or arbitrary authored content. The structural cache is explicitly used.

Eight accelerated ten-minute campaigns also passed: four normal, two easy, and two hard. All finished with three lives and zero stationary ticks; distances were 10,976.57 m for normal, 9,079.81 m for easy, and 12,669.58 m for hard. The largest retained counts were 21 hazards and 85 coins, below the 48/160 caps. Every campaign issued jump, slide, left, and right commands. These were software simulations, not claims about rendered frame rate.

After the requested intent/risk and scoring additions, the five additional focused checks passed: truthful public-observation risk choice, derived score breakdown, restored input-ID isolation, full low-life spatial traversal, and compound failure retention. The low-life check executed **720 complete traversals**: all 120 spatial variants × three entry lanes × one/two remaining lives, at 25 m/s through production `stepRun`. No contact occurred. The root is running the combined Eko suite against the frozen runtime source for its final gate.

## Frozen source fingerprints

| File | SHA-256 |
| --- | --- |
| `authority.mjs` | `e22ce899ee504da92d74bd4bd3b0e959057dcbc8d22d6acc8ee2ebc85706cad7` |
| `runner-worker.js` | `b6362a41a1d2481429f79d2879568b21d213026c66fb97d003810d9cca753980` |
| `endless-authority.test.cjs` | `69285a58c99caf7a447cf3f0ed49622d7450a24e13c6d836cbae0efbfd75ed39` |
| genuine revision 2 fixture | `f2f57c701d48cdf754aad16618cbf87a84fb04c2b23c0e9b72e77a81a0ec44e0` |
| unchanged genuine revision 1 fixture | `f42768db7aa40efe41894e0d77559404e31c5f2ebfe46c9fc8186625d5ff0f2b` |

## Remaining novelty and acceptance limits

This is a finite 22-pattern catalog with static bus, barrier, canopy, cone, and gap geometry. The variation comes from complete spatial phrases, timing, reward alternatives, lane permutations, and visible life-aware choice. There are no moving vehicles, changing hazard states, vertical route branches, authored story events, or adaptive generator pressure. A practiced player can learn this catalog, and the public policy can reliably solve it. Those are real remaining depth limits.

The engine checks establish deterministic behavior, navigability, bounded resources, common outcomes, migration, and input acknowledgement. They do not establish that the renderer communicates every choice clearly, that a physical phone sustains its frame budget, that end-to-end input-to-visible-response latency meets a target, or that the game is enjoyable for a prolonged human session. Those require the separate independent rendered and play review.
