# Ballast authority audit repairs — 2026-12-06

## Scope and status

This is a builder repair record for independent findings BA-01 through BA-04. It does not supersede or approve the original independent audit. The original probe, failed snapshots, sound fixture and source manifests under `evidence/maze-3d/ballast-authority-2026-12-06/` remain untouched. Public presentation and the default resonance configuration are outside this repair.

The new regressions are in `tests/phase2/maze-ballast-authority-audit.test.cjs`. They load source through the installed TypeScript transpiler without writing shared `dist`. The initial focused run reproduced **five failures out of five assertions**: forged latch, invented discovery, false exit belief, inaudible trolley push and blocked required socket. `tsc --noEmit` is used during the capture freeze.

## Changes

| Finding | Repair and preserved valid behavior |
| --- | --- |
| BA-01 — both latch booleans could be forged | Add private `world.ballast.releaseProof`, containing the original release tick and at most 96 physical pushes. Restore replays initial load occupancy, legal pushing stances, push timing and the resulting marked socket matches. The proof remains after real winch reversals, so an earned latch does not depend on currently loaded sockets. Door/push accounting must agree. |
| BA-02 — invented unseen geometry and false exit | Validate discovered cells and object witness ticks against elapsed time, retained physical travel, historically possible visibility and the irreversible bridge-release time. When travel has been truncated, only geometrically and temporally possible older observations are permitted. Explicit accepted audience reveals remain alternate evidence. Immutable exit/trap/clue facts must match the authored cell; dynamic blocked/checkpoint facts preserve legitimate stale offscreen knowledge. |
| BA-03 — a solid trolley deleted its own noise source | Use a separate acoustic graph that follows passages and closed barriers while allowing a sounding trolley. Collision paths continue to exclude trolleys. Investigation approaches an unoccupied adjacent square rather than trying to stand inside the source. A shorter sound range and sealed barriers still prevent hearing. |
| BA-04 — imported blockers could remove the solution | Restore must find a bounded physical solution from the actual actor position, or a reachable winch and a legal prefix of reverse displacements that leads to a solution. Moving guardian positions are not generation spawn constraints. A permanently blocked mandatory socket is rejected. Safe dynamic obstacles remain valid. |

`releaseProof` is the only new data field. It is private, omitted from `BallastObservation` and public render snapshots, and is not supplied to the policy. Earlier unreleased ballast candidate snapshots without this required proof field are not claimed compatible; resonance snapshots and replays retain their existing contract.

The knowledge checks establish semantic plausibility; the ordinary integrity checksum is not a cryptographic signature and does not authenticate the producer of a deliberately reconstructed, internally consistent save. In particular, after the 512-cell travel tail has been truncated, validation cannot prove an exact discarded historical vantage. It still rejects impossible initial or early sightings and fabricated immutable facts.

## Evidence recorded before capture hold

- The five focused assertions were observed failing before the repairs.
- The current source-only audit suite passed **7/7**, including positive tests for complete post-release winch rewind, private proof exclusion, genuine stale object memory and a safe dynamic obstacle.
- The existing source-only ballast suite passed **14/14** under the corrected audible-push semantics, including the predeclared 25 ordinary and 24 held-out deterministic-restore cases.
- `tsc --noEmit` passed.
- No emitted build or original audit probe was run, and no original failure artifact was overwritten.

## Final repair-candidate checks

After the integration owner closed the native capture window:

- The audit-repair suite passed **8/8**. The final positive fixture places safe blockers at cells 111 and 127 in `ballast-authority-adversary-0`; the upper route remains solvable. A real legal push 93→110 then removes every ordinary pushing stance. The direct solver returns `null`, restore correctly accepts the reachable physical return mechanism, a crank moves 110→93, and ordinary autonomous play subsequently escapes. This proves that the stronger gate distinguishes a recoverable mistake from BA-04's destroyed mandatory socket.
- `npm run build` passed, after explicit permission to write shared `dist` again.
- A single combined selected invocation passed **75/75**: audit repairs, ballast mechanics/restore/held-outs, resonance, pacing, observed guardian, observation and runtime suites.
- The four complete resonance traces were again compared with checkpoint `94f7cb3c28a7fd2de18b083cd4759cad1b8a3cf1`, compiling its Maze source in memory against the same shared dependencies. Every per-step state checksum and complete event checksum matched: `b39f3cba`, `20284669`, `1d2e9d9f`, and `9a0e58ba` for the four seeds listed in the original handoff.
- `git diff --check` passed for the repair files.

```bash
node --test tests/phase2/maze-ballast-authority-audit.test.cjs
npm run build
node --test tests/phase2/maze-ballast-authority-audit.test.cjs tests/phase2/maze-ballast-adventure.test.cjs tests/phase2/maze-resonance-adventure.test.cjs tests/phase2/maze-resonance-pacing.test.cjs tests/phase2/maze-guardian-tideglass-resonance.test.cjs tests/phase2/maze-observation-ai.test.cjs tests/foundation/maze-runtime.test.cjs
```

The restore check is a cold-path bounded search. It considers at most 96 reverse displacements and at most one 1,800-state spatial search per prefix, plus the initial current-position search. It does not run a generation spawn-safety check against current guardian positions. These are deterministic structural budgets, not host-latency measurements.

**Repair source frozen for independent recheck. The builder supplies no approval.** Corrected hearing changes ballast behavior, so the original first-candidate timing/counter totals remain historical evidence rather than current balance claims. The predeclared ordinary and held-out completion/restore suites pass under the corrected behavior. Actual ballast rendering, sound presentation, gameplay pacing and the commercial comparison still need their separate independent Gauntlet. No commit, push or public/default change was made in this repair.

## Frozen repair source fingerprints

| File | SHA-256 |
| --- | --- |
| `games/ai-maze-escape/src/adventure/ballast-types.ts` | `d7b1d785ad7a89f5c904677ab6da7b92c7006a15e86cda4fadb4a43079e956e4` |
| `games/ai-maze-escape/src/generation/ballast-chapter.ts` | `457812c1ee613b4b623168e2799c17dccfe40d755118eedb8c618582cb02d971` |
| `games/ai-maze-escape/src/adventure/ballast-interactions.ts` | `1f1b2bb987cfb5676a29a5e6ad7fe1db6c6b8073563c71813f65b947dd2f5590` |
| `games/ai-maze-escape/src/threats/guardian.ts` | `2f71990fbeb0809889267bc8db5a21c100a5c7c9c3486f34b55c47afbd31e03b` |
| `games/ai-maze-escape/src/adventure/ballast-solver.ts` | `5736bcb26501a2b4560c57702855357b01900c0403b4c871a479c82f9461954c` |
| `games/ai-maze-escape/src/persistence/ballast-validation.ts` | `b77efdb810f4f934fd3708a32d3b1708af874d1d6af6fb13e8cb4f79b587dd11` |
| `tests/phase2/maze-ballast-authority-audit.test.cjs` | `4ed17518b5d0438b954aef6feb609afba5058cf147758902e8a4b18bfb7c5a0a` |
