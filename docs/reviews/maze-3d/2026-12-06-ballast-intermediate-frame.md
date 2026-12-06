# Ballast push and recovery presentation boundary

## Scope and acceptance

This game-runtime change preserves the actual public state between an accepted ballast push and a capture/recovery in the same authoritative step. It adds one optional transient frame, outside the state, event, RNG and save contracts. The host and Worker own delivery order and action timing. This document is implementation evidence for a separate review, not an approval.

1. Preserve the naturally occurring counterexample as a failing regression: tick 35 Pip at 76 and the double load at 75; tick 36 accepted push to 74 with Pip at 75; tick 37 recovery to 62.
2. Expose `MazeIntermediateFrame` and `drainPresentationFrames()` using the existing immutable public snapshot builder. Retain one frame only if an accepted push is followed by actual recovery in that step.
3. Check the inclusive event boundary, public-only immutable contents, bounded consumption/replacement/restart lifecycle, and save/restore behavior.
4. Compare the complete authoritative traces against the unchanged local checkpoint `5f5dafa5de4a1184e86730bd968472dad8c49860`, including ordinary resonance. Freeze the source for independent review and rendered integration.

## Baseline counterexample

The normal `ballast-first-light` stream reaches this counterexample at step index 210 in its third run, seed `ballast-v1:8f593fcb`. Its move/push/pressure events are sequences 572–574; guardian events are 575–576; recovery is 577; final intent is 578. Starting directly at that third-run seed reproduces the same states with sequences 115–121. No pose, policy, guardian or world state is injected.

The required frame has real tick 36 and inclusive `throughEventSeq` 574 in the continuous stream, or 117 when the run starts directly. Its final authoritative step remains tick 37 with activity `recover`.

## Implemented interface

`games/ai-maze-escape/src/runtime/run.ts` exports:

```ts
export interface MazeIntermediateFrame {
  readonly snapshot: Readonly<MazeRenderSnapshot>;
  readonly throughEventSeq: number;
}

runtime.drainPresentationFrames(): MazeIntermediateFrame[];
```

The method returns either `[]` or one frame. `throughEventSeq` is the inclusive absolute event sequence, independent of whether previous events have been drained. Call immediately after `step()`. Deliver events up to that sequence with the intermediate snapshot, then remaining events with the unchanged final snapshot. The host and Worker must reserve the push's 5,400 ms presentation interval before delivering recovery and keep the final frame's 1,100 ms step duration. Timing is outside the authoritative runtime.

The runtime calls the existing pure public snapshot builder immediately after its existing accepted-push knowledge refresh, belief update and discovery event. It records no additional observation, decision, RNG draw or event. It retains that candidate only in the actual same-step guardian capture/recovery branch. Normal pushes still use the final snapshot. The frame and all nested public data are frozen. No authoritative object references are retained in it.

One private nullable slot is cleared at the start of every `step()`, by explicit `restart()`, and by draining. Fresh and restored runtime construction initializes an empty slot. The slot is absent from `MazeState` and the explicit save envelope. A consumer that never drains cannot accumulate a presentation history. A save taken after recovery restores only the real final state; a save taken before the action regenerates the same intermediate frame when stepped.

The runtime's dependency on the existing public snapshot builder introduces no cycle: the builder imports observation/state types and the checksum utility, and does not import the runtime. No snapshot schema, world rule, shared package, default config or prior authority repair was changed.

## Focused verification

The red test reproduced the actual states and event ordering, then failed with `AssertionError: the accepted push must have a consumable intermediate frame` (`undefined` instead of `function`). After the narrow runtime change, all **10 focused tests pass** in the source-only run. The test file is `tests/phase2/maze-ballast-intermediate-frame.test.cjs`.

The checks cover:

- The exact tick 35 → push 36 → recovery 37 counterexample. A read-only observation of the existing guardian-substep input proves that the complete frame is its actual public snapshot, rather than a reconstructed position.
- Both naturally occurring combined steps in the 240-step normal stream: tick 36 with boundary 574, and tick 60 with boundary 632. All 16 ordinary pushes emit no intermediate frame; reads, intermissions and restarts emit none.
- Recursive immutability, no authority object aliases, absence of raw world/seed/RNG/release proof/history/guardian brain fields, and continued exclusion of the hidden exit.
- Repeated drain, nonconsumption across two combined steps, next-step expiry, explicit restart, result/intermission clearing and automatic restart.
- Identical save envelopes before/after consumption, empty presentation on restore after recovery, exact regenerated presentation on restore before the push, and identical continuation.
- Draining-versus-ignoring equality of every save envelope and final public snapshot across 70 steps, including both recoveries.
- Baseline authority/public trace identity for the 240-step ballast stream and two 240-step resonance streams. No resonance intermediate frames appear.

The source-only check loads TypeScript modules into memory through the existing `dist` module paths without writing build output:

```sh
node --require /tmp/maze-intermediate-source-loader.cjs --test tests/phase2/maze-ballast-intermediate-frame.test.cjs
```

After the parent performs its coordinated emitted build, the same test runs normally:

```sh
node --test tests/phase2/maze-ballast-intermediate-frame.test.cjs
```

The temporary loader only substitutes `dist/**/*.js` with transpiled matching source `*.ts` in memory. Runtime transpilation reports zero diagnostics. `git diff --check` passes for the owned paths. No emitted build, browser capture or source commit was performed by this builder.

## Preserved baseline traces

These SHA-256 digests were captured before the runtime edit from local authority checkpoint `5f5dafa5de4a1184e86730bd968472dad8c49860`. Each covers the initial state plus 240 final step states, configuration, current seed, complete RNG snapshot, absolute event sequence and full retained event stream, and complete final public snapshot. The new tests reproduce all three exactly while draining presentation after each step.

| Initial seed | SHA-256 |
| --- | --- |
| `ballast-first-light` | `2289d71ffd43fa22331609b01ffc0dae04664e9258e9ff7a031ccebf29a9953f` |
| `resonance-first-light` | `82d9713a7985778ccad0a4127d2741ca49b16bfa14005867ad448c729b853046` |
| `resonance-adverse-24` | `371fc807e88005a6785c90617d90580d5db8e4fff35bbc75c0bc8db1bcae29eb` |

## Review boundary

The game runtime and focused tests are frozen for the parent's independent source audit. Host/Worker ordering and actual rendered push/recovery continuity need their own integration checks and rendered critic. These logical checks establish preservation and the new public delivery contract; they do not establish visual quality or commercial readiness.
