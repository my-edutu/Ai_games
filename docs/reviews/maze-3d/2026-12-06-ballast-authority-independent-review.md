# Tideglass ballast — independent authority review, 2026-12-06

## Verdict

**RETURN FOR CORRECTION. Four independently reproduced P1 findings remain open on the reviewed candidate.** Three concern semantically invalid restores; one disables the advertised consequence of trolley push noise. This is a provisional authority review, not a complete-game, visual, entertainment, accessibility, performance, or commercial approval.

The integration owner stopped further probing after these four failures and returned the candidate to its builder. The original evidence is frozen separately from any subsequent correction. **Actual integrated ballast gameplay has not been viewed; the mandatory rendered-behavior follow-up is UNVERIFIED. The commercial goal remains unmet.**

## Candidate and method

The inspected worktree was `maze-source/.worktrees/ai-maze-escape`, against baseline commit `94f7cb3c28a7fd2de18b083cd4759cad1b8a3cf1`. The ballast authority implementation was an uncommitted candidate, so the commit alone does not identify it. The executed source manifest and frozen source archive below identify the actual reviewed code.

Read before review: repository `AGENTS.md`; Maze technical architecture and autonomous AI system; ballast implementation plan and builder handoff; relevant private generation, interactions, knowledge, observation, policy, search, guardian, persistence, runtime, and public-snapshot code. Applied the repository's Autonomous Agent Design, Deterministic Simulation, Simulation QA, Game Physics, and Procedural Generation review guides.

The probes execute the production TypeScript in memory with TypeScript 5.8.3 under Node v24.22.3. They neither rebuild shared `dist` nor implement alternate game rules. No runtime source, shared contract, renderer, capture, commit, publication, or deployment was modified by this critic. A first valid initial snapshot round-trip is a control. The hearing fixture uses actual accepted movement and push rules, followed by an explicitly constructed guardian position; it is not claimed to be an uninterrupted autonomous encounter.

The complete executable probe, results, serialized bad saves, hearing fixture, and 42 executed source files are in:

`evidence/maze-3d/ballast-authority-2026-12-06/`

Reproduce the **original reviewed candidate**, even after live source changes:

```bash
node evidence/maze-3d/ballast-authority-2026-12-06/probe.cjs
```

The probe loads only its frozen source archive. It refuses an unfrozen TypeScript dependency. A correction must be reviewed in a separate evidence set; this command deliberately continues to reproduce the old failures.

| Identity | SHA-256 |
| --- | --- |
| Frozen `source-snapshot.json` | `9485444618db78f227de5162d83d4c6f5bbd5bf334d762c1b23d0722ef72a495` |
| Frozen-source `probe.cjs` | `1fc3e52ac4f116d6e6464bd0d26e005e403b08967e1ebc0348dffa1f68ade0f2` |
| `persistence/ballast-validation.ts` | `0ebef61a52743a470a8bde5b003e97c1604a32c6e5aa2f3b7349b19516284e56` |
| `adventure/ballast-interactions.ts` | `c33fc6c6eb5e5cfa35130f023be588bf585d64626f17b72868911a7d31bf4da2` |
| `threats/guardian.ts` | `e4c1d3bd7bedf1cf52bc8e9ac916e87c25738fad9e9ca15da0954824bd36d6da` |

The three TypeScript paths above are relative to `games/ai-maze-escape/src/`. `probe-results.json` contains the complete source manifest, runtime versions, configuration, fixture checksums, and observed output.

All probes use seed `ballast-authority-adversary-0` and this configuration:

```json
{
  "width": 17,
  "height": 11,
  "layoutId": "tideglass-ballast-v1",
  "profile": "chambers",
  "level": 4,
  "visibilityRadius": 3,
  "memoryTtl": 2000,
  "maxTicks": 1800,
  "noProgressTicks": 300,
  "intermissionTicks": 12
}
```

## Open findings

| ID | Severity | Reproduced failure |
| --- | --- | --- |
| BA-01 | P1 | An initial save can invent an earned bridge latch and subsequently escape. |
| BA-02 | P1 | An initial save can invent prior discovery and publish previously unseen trolley/socket knowledge. |
| BA-03 | P1 | Trolley push noise is placed on a cell that the guardian's hearing path necessarily treats as blocked. |
| BA-04 | P1 | Restore accepts a permanent solid on a mandatory socket, making the puzzle impossible. |

### BA-01 — A mutually consistent pair of latch flags bypasses the earned mechanism

**Source:** `persistence/ballast-validation.ts`, latch validation beginning at line 55; counter validation at lines 94 and 140. **Fixture:** `forged-latch.snapshot.json`, envelope checksum `69442005`.

Starting from a valid tick-zero save, change only:

```javascript
e.state.world.ballast.solved = true;
e.state.world.doors[0].open = true;
```

Recompute the normal envelope checksum and call `restoreMazeRuntime`.

**Observed:** restore succeeds. The state still has zero experiments, zero retained pushes, zero correctly occupied sockets, and `stats.doorsOpened === 0`. Continuing the ordinary partial-observation runtime reaches `escape` at tick 49 with one trolley push and no `ballast-bridge-opened` event. Its final state checksum is `378dacee`.

The validator checks that the two latch booleans agree and that matching loads imply an open latch. It does not establish that an open latch was ever earned, nor reject the impossible tick-zero/counter combination. Re-signing a checksum is intentionally part of the existing malformed-save test model: this finding is about semantic restore validation, not a claim to have defeated authenticated storage. It does not demonstrate an ordinary fresh run opening the bridge without solving it.

**Required correction evidence:** reject this saved state before constructing a live runtime; retain acceptance for an honestly solved latch after subsequent legal winch returns. The earned-latch invariant must survive stack unwinding without accepting an invented achievement. A checksum agreement and mutually agreeing flags are insufficient evidence of earning the latch.

### BA-02 — Restored discovery is treated as its own proof of witnessing

**Source:** `persistence/ballast-validation.ts`, discovery validation at line 89 and ballast knowledge validation beginning at line 101. **Fixture:** `invented-discovery.snapshot.json`, checksum `c9a4f65c`.

At tick zero, add every true private rail cell to `state.discoveredCells`. Populate `adventure.ballast.railCells`, `trolleys`, and `plates` from the private world, using `lastSeenTick: 0`. Leave current visibility, actor position, route, steps, and events unchanged. Re-sign and restore.

**Observed:** restore succeeds. The initial visible cells are `[69,70,71,86,87,88,89,103,104,105]`; both trolley cells, 93 and 92, are absent. Nevertheless the accepted public ballast memory contains both trolleys and the hidden rail/socket geometry at tick zero. `ballastObservation` subsequently publishes the admitted memory by design.

Current visibility is validated, but the validator trusts the claimed discovered set, then validates learned objects against that same set. Matching a private object's identity and marking its cell discovered does not show that the actor could have witnessed it. This is a restore-boundary leak; the normal live policy's function signature remains observation based.

The same probe also records a narrower semantic omission, BA-02a: changing the initial start cell's belief `exit` flag to `true` is accepted although the actual exit is 117 and the start is 86. This visible-cell mistake can self-correct on the next refresh, so it is supporting evidence of incomplete belief validation, not an additional independently rated P1.

**Required correction evidence:** reject fabricated discovery at the initial boundary and impossible knowledge claims at later boundaries, while preserving legitimate old observations and own-action inferences after recovery/returns. Validate observation history or an equivalent bounded causal invariant, not only membership in a mutable `discoveredCells` array. Test the public observation after a successful legitimate restore as well as rejection of this corrupt fixture.

### BA-03 — Push noise can never pass the guardian hearing query

**Source:** `adventure/ballast-interactions.ts`, push noise assignment; `threats/guardian.ts` path adapter at line 7 and hearing query at line 36. **Fixture:** `push-noise.fixture.json`; complete transitions are in `probe-results.json`.

The production rules accept a push at tick 9: the amber one-stone trolley moves 93 → 110, while Pip moves 76 → 93. The push emits `{cell:110,tick:9,strength:5}`. For the isolated hearing fixture, place the active patrol guardian at 41 with no target or prior evidence. There is no straight sightline to Pip. The open passage path `[41,42,59,76,93,110]` has five edges and encounters no other trolley.

**Observed:** the hearing query returns no path because its movement adapter includes both trolley cells in `blockedCells`, including the sound source at 110. The guardian remains in `patrol`, with no last-known target, evidence tick -1, and suspicion 0. Its ordinary patrol step moves 41 → 42.

**Control:** keep the same fixture and move only the noise source to Pip's contact square, 93. The guardian now enters `investigate`, remembers 93, records evidence tick 9, and raises suspicion to 65. Thus hearing works for a reachable source; its reuse of trolley collision pathing suppresses the actual push sound.

The failure is general for accepted pushes: each push places the sound at the destination occupied by the just-moved trolley, and `solveMaze` rejects a blocked goal before searching. Guardian sight may still produce pursuit, so visible pursuit in a recording would not prove trolley hearing works.

**Required correction evidence:** a nonvisual nearby legal push must produce actual investigation/approach according to the disclosed sound rule. Preserve trolley collision and occlusion while correcting hearing or the physical noise origin. Check a distant or acoustically separated guardian as a negative control; do not fix sound by allowing movement through a trolley. Existing ordinary-run escape counts cannot establish this consequence.

### BA-04 — An impossible restored mechanism is allowed to run

**Source:** `persistence/ballast-validation.ts`, dynamic blocked-cell validation beginning at line 52. **Fixture:** `blocked-socket.snapshot.json`, checksum `27256899`.

Starting from a valid initial save, set `world.blockedCells` to `[112]`. Cell 112 is the required `harbor-load` pressure socket for mass 1. It is not an occupied trolley, the actor, guardian, start, exit, or winch. Re-sign and restore.

**Observed:** restore succeeds. Independently calling the production `solveBallastWorld` on the restored world returns `null`; `validateMazeContent` returns `valid: false`, `solutionExists: false`, and reasons `content-unsolved` and `key-order`. Every real push into 112 is rejected by the solid-cell rule. Cranking the winch cannot remove the permanent obstacle or release the unmatched bridge.

The new validator allows dynamic obstacles but does not prove that they retain the puzzle objective or the recovery route. This differs from the existing resonance validator's explicit restored-world solvability check. Normal audience candidate validation may reject this obstacle; that does not repair the restore path, which accepts it directly.

**Required correction evidence:** reject impossible restored obstacles and trapped recovery arrangements. Preserve genuinely recoverable wrong pushes: a restore check should account for both a direct solution and lawful winch recovery, rather than assuming every current load arrangement must already admit a direct push solution. A technical impossible state must not be resumed and eventually reported as an ordinary stagnation loss.

## What the source review supports, and its limits

The source shows a meaningful new spatial mechanism: reciprocal adjacent pushes, a real vacated actor square, a retained reverse stack, solid trolley collision, and separate learned-object memory. `chooseBallastAction` accepts observation, belief, width, and prior intent; the full-world solver is isolated behind a separate adapter. I found no direct private-world read in this policy during inspection. This is a positive architectural observation, not a clean hidden-information approval of corrupted restores.

The planner declares a 1,800 macro-state cap and rejects models above 187 cells or 24 rail cells; the push history cap is 96. These are source-visible algorithmic bounds. No hardware timing claim, peak allocation measurement, or sustained-run performance conclusion is made. The builder explicitly describes three authored geometries, four reflections, and two load assignments; this is bounded variation, not evidence of unlimited content or sustained entertainment.

The handoff's ordinary corpus, held-out corpus, default-resonance trace comparison, and 14-test suite are builder evidence. This reviewer did not rerun those large suites after finding the four blockers. Default-resonance compatibility was inspected at the branch/interface level but was not independently re-executed here. No additional positive claim should be inferred from the absence of a finding in a stopped review.

## Correction and follow-up gates

The builder owns corrections and focused regressions for BA-01 through BA-04. A fresh source manifest and independent recheck must show that the original corrupt fixtures are rejected, the noise fixture produces its intended causal response, and legitimate restore/winch/recovery behavior remains deterministic. Keep the original evidence immutable so a passing repair is distinguishable from changing the failing fixture.

Actual integrated gameplay remains mandatory. That follow-up must inspect visible contact and wheel movement, physically supported rail travel, cable/crank causality for one adjacent return, pressure/socket engagement, the counterweight release and retained latch, guardian responses attributable to real evidence, recovery memory, readable goals, and matching semantic audio at ordinary playback speed. It must use the actual integrated candidate and identified footage. No browser, rendered capture, or commercial reference comparison was performed for this report.
