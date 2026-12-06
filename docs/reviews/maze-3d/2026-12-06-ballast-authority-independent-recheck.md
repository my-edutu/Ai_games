# Tideglass ballast — independent authority repair recheck, 2026-12-06

## Verdict

**BA-01 through BA-04 are closed for the corrected source identified below. The focused authority repair gate passes.** Nine independently executed probe groups passed: the original failures now behave correctly, genuine earned-latch rewinds and stale memory remain restorable, and the normal agent autonomously recovers from a return-only deadlock.

This is a bounded source and rules recheck. **Actual integrated ballast gameplay remains UNVERIFIED.** It grants no rendering, animation, sound-presentation, entertainment, accessibility, target-hardware, endurance, complete-game, or commercial approval. The commercial goal remains unmet.

The original rejected candidate and evidence remain intact. This report supplements, rather than rewrites, `2026-12-06-ballast-authority-independent-review.md`.

## Source identification and method

The recheck executed the live corrected TypeScript, in memory, under Node v24.22.3 and TypeScript 5.8.3. It did not import the builder's regression implementation, use shared compiled `dist`, or substitute different rules. All 43 loaded source files were hashed on load and checked against live bytes after execution; none changed during the run. All eight files in the original audit evidence directory were also hashed before and after; none changed.

The seven fingerprints in the builder repair document matched the live files when inspected. The relevant corrected authority hashes are:

| File under `games/ai-maze-escape/src/` | SHA-256 |
| --- | --- |
| `adventure/ballast-types.ts` | `d7b1d785ad7a89f5c904677ab6da7b92c7006a15e86cda4fadb4a43079e956e4` |
| `generation/ballast-chapter.ts` | `457812c1ee613b4b623168e2799c17dccfe40d755118eedb8c618582cb02d971` |
| `adventure/ballast-interactions.ts` | `1f1b2bb987cfb5676a29a5e6ad7fe1db6c6b8073563c71813f65b947dd2f5590` |
| `threats/guardian.ts` | `2f71990fbeb0809889267bc8db5a21c100a5c7c9c3486f34b55c47afbd31e03b` |
| `adventure/ballast-solver.ts` | `5736bcb26501a2b4560c57702855357b01900c0403b4c871a479c82f9461954c` |
| `persistence/ballast-validation.ts` | `b77efdb810f4f934fd3708a32d3b1708af874d1d6af6fb13e8cb4f79b587dd11` |

Independent evidence is in `evidence/maze-3d/ballast-authority-recheck-2026-12-06/`:

- `recheck.cjs`: the independent executable probe, SHA-256 `f46151e807546b24102a2f9dfcdfc07d29ba33ea32de965ca6047f1326e2a5e3`.
- `recheck-results.json`: complete assertions, observed errors, state/event checksums, source manifest, and preserved original-evidence hashes.
- `source-snapshot.json`: all 43 executed source files, SHA-256 `6ff8c1262bff890fb2ee7cdad9a178b725bc7b3e8e784b346aa33b6cea8b35d7`.

The exact executed command was:

```bash
node evidence/maze-3d/ballast-authority-recheck-2026-12-06/recheck.cjs
```

This recheck script reads live source. Preserve this result and source snapshot; use a new evidence set for any later candidate. The original audit's separate `probe.cjs` remains frozen to the old rejected source and should continue reproducing its historical failures.

Seed and configuration remain `ballast-authority-adversary-0`, 17×11 chambers, `tideglass-ballast-v1`, level 4, visibility radius 3, memory TTL 2000, maximum 1800 ticks, no-progress bound 300, and intermission 12.

## Independently observed results

| Probe group | Result |
| --- | --- |
| Valid current-format initial save | Exact state round-trip; checksum `fd570f79`. |
| BA-01 invented latch | Original two-flag forgery rejected as `CORRUPT: earned release proof`; changing counters to agree with the forgery is also rejected. |
| BA-02 invented discovery | Original unseen geometry/object memory rejected as `CORRUPT: unwitnessed discovered cell`; waiting stationary for 20 ticks does not legitimize it. |
| BA-02a false immutable exit belief | Rejected as `CORRUPT: false immutable belief fact`. |
| BA-04 blocked mandatory socket | Original cell-112 obstruction remains unsolvable and is rejected as `CORRUPT: unrecoverable restored ballast configuration`. |
| BA-03 trolley sound | Original nonvisual fixture now causes investigation of 110, evidence tick 9 and suspicion 65, while retaining physical collision. Range and closed-barrier negative controls remain patrol. |
| Earned release followed by full rewind | Real release at tick 79 after six pushes; all six subsequent adjacent returns retain the bridge and private proof and restore exactly. Four corrupt proof variants are rejected. |
| Return-only deadlock | Direct solution absent at tick 9; physical return solution present; restore accepts. Normal policy performs the real winch return at tick 40 and escapes at tick 77. |
| Genuine stale trolley memory | Exact restore preserves unseen trolley records with old witness ticks, without silently refreshing them. |

### Corrupt saves were not rejected merely for being old

The saved original failures predate the new private `releaseProof` field. For the recheck, each original serialized envelope was read into memory, given only `releaseProof: null`, and re-signed. No original position, discovery set, visibility, route, counter, or corrupt field was changed. A valid freshly generated save with this field passed the control round-trip.

Thus BA-01 failed specifically for lack of earned release evidence, BA-02 for impossible discovery, and BA-04 for an unrecoverable world. An unsupported legacy-candidate format was not counted as a semantic repair. The in-memory adapted checksums were `dd6a1a5f`, `601623b6`, and `025dba9b`, respectively.

### Hearing now produces a physical approach

The unchanged original hearing fixture has Pip at 93, a trolley at the sounding cell 110, and the guardian initially at 41 at tick 9. There is no sightline to Pip. Corrected authority enters `investigate`, remembers 110, and takes the legal step 41→42.

To isolate pursuit of sound evidence after that first response, the unit fixture places the actor back out of sight and removes further noise. The guardian then follows 42→59→76→93, reaching an actual adjacent square at tick 18. It never occupies either trolley. Reducing sound strength from 5 to 4 or sealing every exit from the initial guardian square prevents hearing. This supports the repair's distinction between acoustic propagation and body movement. It does not establish how audible or legible the encounter is in the renderer.

### The stronger save gate preserves an earned latch after undo

An ordinary autonomous run earned its release at tick 79 with six accepted pushes. The private proof recorded those six pushes. Both agent observation and public render snapshot omitted the `releaseProof` field.

For the subsequent isolated mechanics check, guardian activity was disabled, and Pip walked through real passages to winch cell 88. Six real cranks at ticks 86–91 moved the trolleys one adjacent cell per action while Pip stayed at 88. Every intermediate state restored exactly, retained the same release proof, and kept the bridge open. After the last crank, zero matching sockets remained occupied and the retained push stack was empty; the earned latch still survived legitimately.

Proof corruption was tested after this legitimate full rewind. A release tick of zero, an empty proof, an impossible first-push timestamp, and a nonphysical final destination each produced a typed corruption rejection. These checks guard against fixing BA-01 by requiring the current arrangement to remain solved or the live push stack to retain its original length.

### A restored mistake is repaired by the normal agent

The focused deadlock fixture starts with safe floor blockers at 111 and 127 and inactive guardian movement to isolate spatial recovery. The pre-push state has a valid solution. A legal push 93→110 at tick 9 then leaves no direct pushing solution from the actual actor position, while a real walk to the winch and reverse displacement remain possible.

Restore accepted that state. From there, the ordinary `partial-observation` policy—not a manual recovery script or private solver route—inspected and used the return mechanism. It emitted `ballast-returned` for 110→93 at tick 40, with Pip at winch cell 88, then completed the episode at tick 77.

Two independently restored continuations matched every state checksum and complete event stream across **68 state boundaries**. One continuation was restored again every 13 ticks. Final state checksum: `cd868339`; complete event checksum: `5b6ac5e6`. This is a finite deterministic recovery fixture, not a broad success-rate estimate or a guardian-pressure result.

## Semantic limits and remaining gates

The repaired validator establishes bounded physical and temporal plausibility. It does not cryptographically authenticate a save producer or reconstruct every exact historical observation. Its witness test uses possible visibility from retained travel and elapsed time; after the 512-cell travel tail truncates, older exact vantages are unavailable and the check necessarily admits historical possibilities. The ordinary checksum is not a signature. This review closes the original impossible initial/early knowledge fixtures and tests legitimate stale memory; it does not claim perfect historical provenance for every internally coherent reconstruction.

The private release proof is capped at 96 pushes. Restore recovery checks the current arrangement and at most 96 reverse prefixes, with the existing bounded spatial search. Those are structural bounds, not measured cold-restore latency or target-host performance.

The builder's 75-test combined result, broader ordinary/held-out corpora, and four exact resonance trace comparisons were not counted as this critic's results and were not rerun during this focused recheck. No runtime edit, emitted build, browser, recording, commit, push, or deployment was performed here.

The next mandatory gate is review of identified footage from the actual integrated ballast candidate: visible push contact and wheel travel, rail support, one-step cable/crank returns, matching socket engagement, earned counterweight release and retained latch, guardian responses to real evidence, recovery behavior, readable objectives, camera coverage, and matching sound at ordinary playback speed. That rendered and entertainment gate remains open.
