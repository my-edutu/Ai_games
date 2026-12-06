# Independent ballast push/recovery boundary audit — 2026-12-06

## Verdict and scope

**PASS for the frozen runtime, Node host, and packaged Worker functional contract. No load-bearing defect was found within this bounded audit.** The real pre-guardian push state is preserved as an immutable public snapshot, delivered before the recovered state, with its own event boundary and presentation interval. The audited runtime preserves the checkpoint's authoritative behavior.

This verdict permits the separate rendered integration review. **Native rendered continuity, animation quality, audiovisual comprehension, hardware performance, artistic quality, and commercial readiness remain unverified here.** No approval from the previous ballast authority review is imported. Tests and source inspection do not establish those visual or production claims.

The auditor read `AGENTS.md`, the ballast chapter plan, the broadcast phase and ledger, and the repository's simulation QA, deterministic simulation, and security/privacy guides. The builder's handoff and tests were inspected as claims to challenge; the auditor wrote and ran independent probes. No product source, configuration, test, renderer, or capture source was changed by this audit. No build, browser session, native capture, or performance profile was run.

The worktree contains unrelated dirty files. This is an exact-file boundary verdict, not approval of the whole worktree or repository.

## Frozen inputs

The runtime comparison baseline is actual Git checkpoint `5f5dafa5de4a1184e86730bd968472dad8c49860`. At review, `runtime/run.ts` was the only difference from that checkpoint under `games/ai-maze-escape/src` and `packages`. The runtime probe loads the checkpoint's actual runtime source alongside the candidate, using the same unchanged dependencies.

| Reviewed file | SHA-256 |
| --- | --- |
| `games/ai-maze-escape/src/runtime/run.ts` | `72250e7a7c0abb1dd46998e5b1a793f659a4b91db36a78bc7617a0f8b3a3c8a0` |
| `scripts/serve-maze-stream.cjs` | `f1bfb547f219865344c6da0fd83dd8168b24f5ff5c5fdaea37c64fcf1406df74` |
| `scripts/maze-browser-worker.cjs` | `ed08a0aa608ffe85ac3f13e5ed861f2eacc0207aff7752bedc8f07b28b641454` |
| `scripts/maze-adventure-config.cjs` | `5c3106a6e912f3a0700e1364c8af2c3a1daf3162fa3c202650e27e2f52ef6a61` |
| Builder runtime regression test | `ed399e7dc96a30e507d552b160be38a6a0fc61ccb9b5dab4b9c3e7c344644bc5` |
| Builder delivery regression test | `9e05a93373ead423ba5c0ff7f3a03885c06c32fe6a7add62ba01e1ea2f50c7a5` |

The exercised 46-module packaged Worker has SHA-256 `42b84394d66597bca5375d15f831beb7b00625cebb66a722e834ef30d5f39864`. All **44 emitted TypeScript modules** in that package were byte-identical to independent in-memory transpilation of the current source using the repository's TypeScript configuration. The remaining two modules are the Worker entry and shared configuration. This checks the code consumed by the delivery probe against current source; it does not claim a separate full type-check.

## Independent runtime evidence

The differential probe compared complete saved envelopes, including configuration, seed, state, named RNG state, sequence and retained events, and separately compared every final public snapshot. It checked initial states and **915 steps** across six bounded cases. Both runtimes underwent the same partial event drains; presentation consumption remained outside the saved state.

| Case | Steps | Combined push/recovery frames | Ordinary pushes |
| --- | ---: | ---: | ---: |
| Continuous `ballast-first-light` | 260 | 2 | 17 |
| Direct `ballast-v1:8f593fcb` | 120 | 2 | 4 |
| Independent ballast seed A | 160 | 1 | 12 |
| Independent ballast seed B | 160 | 0 | 13 |
| `resonance-adverse-24` control | 160 | 0 | 0 |
| Timer/result/intermission configuration | 55 | 1 | 2 |

All authority and final-public comparisons matched. Ordinary pushes and the resonance control emitted no intermediate frames. Six combined steps emitted exactly one each.

For each of those six frames, an observational wrapper captured the actual guardian input in both the checkpoint runtime and candidate. Those inputs matched, and the candidate's entire intermediate snapshot equaled the public snapshot of the checkpoint's actual pre-guardian state. This establishes provenance independently of reconstructing actor or load positions from the recovered snapshot.

Privacy and alias checks covered every object in each intermediate frame, including the wrapper: recursive freezing, absence of live authoritative object references, and absence of private world/configuration/seed/RNG, generation grammar and variant, solver witness, push history, return trail, guardian route/brain fields, and private noise. Public routes and disclosed rails stayed within discovered cells; disclosed guardians stayed within current visibility; trolley observations matched learned, timestamped knowledge; undisclosed exits remained absent.

The probe then changed private grammar/variant/witness/history and guardian patrol/brain fields, and changed an unseen trolley's world position when present. The public payload remained identical apart from the existing authority/public checksums. Private sentinel strings never appeared. This is a public-payload invariance check on cloned states, not a claim that changing real hidden geometry must preserve future gameplay.

Lifecycle probes verified repeated drain, caller-retained immutable frames across later steps/restarts, next-step expiry, replacement by the second real capture, explicit restart, result-to-intermission, and automatic restart. Save/restore immediately before both natural pushes regenerated the same frame; restoring after recovery produced no historical frame. Sixteen continuation steps after each restored boundary matched live authority and presentation. Attempts to mutate frame metadata, activity, and trolley cells failed without changing authority.

## Node host and Worker delivery evidence

The delivery probe executes the actual `serve()` source with observable HTTP and timer adapters. It uses real compiled runtime and presentation-controller code. The packaged Worker executes unmodified in a VM with a separate timer and message adapter. Neither adapter chooses actions or edits authority.

Across **260 continuous stream steps**, the probe verified every accepted host snapshot against direct runtime output and every host event partition against the complete event list. **706 events** remained contiguous, unique, ordered, and lossless. Packaged Worker snapshots, phase durations, and phase-specific audio outputs matched an independent controller fed the exact split events. Public HTTP and Worker payloads passed recursive private-field and seed checks.

| Continuous step | Public push | Final recovery | Push events | Guardian/recovery events | Next host / Worker timeout |
| --- | --- | --- | --- | --- | --- |
| 210 | Tick 36, Pip at 75, after tick 35 at 76 | Tick 37, Pip at 62 | 572–574 | 575–578 | 6,500 / 6,500 ms |
| 233 | Tick 60, Pip at 93, after tick 59 at 76 | Tick 61, Pip at 62 | 631–632 | 633–636 | 6,500 / 6,500 ms |

For the first case, event 574 is the real plate change; guardian events begin at 575. Both phase boundaries are absolute sequence numbers after normal intermissions and restarts.

The Node controller accepts both snapshots during one `advance()`. A normal HTTP poll using the preceding accepted cursor receives the push in `previousSnapshots` and the recovered state as the final snapshot. The final `stepDurationMs` stays **1,100**, while the actual next `serve()` timeout is **6,500**, reserving the extra **5,400** for the push. The replay route retains both real snapshots in order. Polling with the latest cursor produces no repeated history; a genuinely missing cursor reports a history gap and supplies no invented intermediate.

The Worker publishes two distinct messages in order, with durations **5,400** then **1,100** milliseconds, and schedules the next decision after **6,500** milliseconds. These are delivery and scheduling observations. The scene's existing presentation queue still needs real rendered observation to prove that a viewer sees the complete action and recovery.

## Adversarial failure handling

The auditor injected exceptions **after** the real controller had already accepted and mutated its state, once at push tick 36 and once at recovered tick 37. Both cases restored the exact pre-step authoritative envelope and accepted replay history, cleared the extra delay and transient runtime frame, exposed the recovery scene, and reproduced the real combined step on retry. This exercises a partial presentation mutation, rather than merely returning a rejection before mutation.

A separate packaged Worker probe threw during publication of the intermediate. The Worker cancelled advancement, retained a public recovery view, emitted a sanitized fault, and scheduled no further simulation timer. This establishes its pause-on-fault behavior; it does not establish native graphics recovery.

## Reproduction and retained evidence

Run from the repository root with its dependencies available. The runtime probe transpiles only in memory and fetches the baseline runtime from the named Git checkpoint. The delivery and provenance probes consume the existing emitted `dist` files; none of these commands builds them.

```sh
node evidence/maze-3d/ballast-boundary-2026-12-06/audit-runtime.cjs
node evidence/maze-3d/ballast-boundary-2026-12-06/audit-delivery.cjs
node evidence/maze-3d/ballast-boundary-2026-12-06/audit-build-provenance.cjs
```

Each command rewrites only its compact evidence JSON in the same evidence directory. Frozen source hashes are checked by the runtime and delivery probes. The independent evidence is:

- [Runtime probe](../../../evidence/maze-3d/ballast-boundary-2026-12-06/audit-runtime.cjs), [in-memory source loader](../../../evidence/maze-3d/ballast-boundary-2026-12-06/source-loader.cjs), and [runtime evidence](../../../evidence/maze-3d/ballast-boundary-2026-12-06/runtime-evidence.json).
- [Delivery probe](../../../evidence/maze-3d/ballast-boundary-2026-12-06/audit-delivery.cjs) and [delivery evidence](../../../evidence/maze-3d/ballast-boundary-2026-12-06/delivery-evidence.json).
- [Build provenance probe](../../../evidence/maze-3d/ballast-boundary-2026-12-06/audit-build-provenance.cjs) and [44-module byte comparison](../../../evidence/maze-3d/ballast-boundary-2026-12-06/build-provenance.json).

The finite corpus is not an exhaustive proof over all seeds, influence schedules, delivery failures, or lifecycle states. Performance overhead from building discarded candidate snapshots on ordinary pushes was not profiled. The next gate is uninterrupted native rendered evidence of the ordinary stream's two action/recovery boundaries, judged independently of these functional results.
