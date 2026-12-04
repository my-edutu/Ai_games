# Independent authority restore retest — round 3

Date: 2026-12-04. Reviewer: `/root/independent_authority_critic`, separate from the implementing builder. No implementation files were edited. This is a scoped source and execution review of A1–A4 and their restore compatibility boundaries.

## Bounded verdict

**PASS the scoped A1–A4 restore repair.** All six unchanged independent corruption probes reject. Eleven focused restore tests pass. Three genuine campaign checkpoints and their corresponding public authority snapshots restore exactly, and the saved match 24 result advances exactly to the independently saved match 25 countdown.

No additional blocker was demonstrated in this scoped retest. This finding closes the reproduced restore defects from the previous two reports for the exact candidate identified below. It is not proof of every possible state invariant or authentication of arbitrarily rewritten history. It does not approve production readiness, runtime performance, visual quality, tactical entertainment, commercial parity, or the stale earlier recording.

## Frozen identity independently verified

| Artifact | SHA-256 |
|---|---|
| Runtime source | `4f88088e15f3261fbe26cfa7770267b3b2669a407cf1ed13ccd38e615b63ea25` |
| Runtime compiled | `d76b76e16eead3abd39db322c6929e3b40d6a9b587de85dd1d5ecd472afed82a` |
| Policy source, unchanged | `25a41c427cbd287d6b8802e65d0b6205ca3534d42ae610cd2553639fdb6bf5d8` |
| Policy compiled, unchanged | `0e3488320ff086dc56cbec1fd0a356277d1abea10cff93937fd051a77a3b6eb3` |
| Restore regression test | `b6eafc08a2ef254600453e1e5b97b45dbe21ff6088bb0c87863e59218aef0e50` |

The runtime validator and the new/extended restore test file were inspected. No policy or balance change was used to obtain these results.

## Unchanged independent reproducers

Executed these original scripts without modifying them:

- `/workspace/scratch/772ac78fb88b/independent-authority-review-r1/reproduce.cjs`
- `/workspace/scratch/772ac78fb88b/independent-authority-review-r2/retained-elimination-reproduce.cjs`

| Case | Independent observed result |
|---|---|
| Both living contestants have 11 kills in a two-contestant match | Reject: population-compatible kill bound. |
| Mandatory spawn and loot RNG state removed | Reject: missing generation continuation. |
| Deployment tick follows its subsequent start event | Reject: invalid deployment event. |
| Result replaces deployment during a running match | Reject: invalid lifecycle event order. |
| Genuine match 6 Ion elimination reassigned to Sol, who did not hit Ion in that complete retained tick | Reject: elimination credit contradicts retained hit contributions. |
| Same genuine elimination reassigned to storm while Ion was inside the safe radius | Reject: storm elimination occurred inside the safe area. |

The last two cases still use the untouched saved campaign checkpoint checksum `5455c1e6`. Its retained history starts at tick 2516; the complete elimination tick is 2952. Ion's distance from the zone center is `12.033855598684902`, below that tick's radius `14.3451`. The repair therefore rejects the original contradictory evidence rather than changing the fixture or the actual match outcome.

## Focused execution and false-positive boundaries

Ran `node --test tests/battle-royale/authority-policy-restore.test.cjs`: **11 passed, 0 failed, 0 skipped**, approximately **1.165 seconds**. Full execution output is in `execution.txt`.

The inspected and executed boundaries cover:

- Original A1–A3 counter, RNG, and lifecycle regressions.
- A later shot cannot justify a kill at an earlier complete retained tick.
- Storm credit requires eligible storm exposure at the fixed death point, except for the terminal deadline.
- A smaller same-tick contributor cannot replace the largest contributor.
- Equal largest contributions remain lawful; the fixture exercises the named elimination tie stream.
- Regular storm plus bullet damage accepts either legitimate bullet credit or legitimate storm credit, depending on the actual runtime outcome. Restore does not infer unavailable pre-damage health.
- At the terminal storm deadline, storm credit remains mandatory even if a legal shot hits simultaneously and the target is at the safe center.
- A genuine 80-event history beginning partway through a death tick can omit the killing shot without being rejected. The natural fixture is seed `restore-tail-window`, runtime tick 536.
- Initial state, first shot, terminal state, rollover, simultaneous mutual eliminations, storm-only draws, and ordinary trimmed histories remain accepted.

The complete-tick rule is appropriately bounded: same-tick hit-contribution checks apply when the event tail begins at ID 1 or at a strictly earlier tick. The first retained tick may be clipped. Hit evidence must precede the elimination, target the victim, represent a hit, and place the credited actor among the largest nominal-damage contributors. This matches the current runtime's one-shot-per-actor-per-tick resolution without pretending to reconstruct missing history.

The storm check uses the victim's fixed death location and deterministic `zoneAtTick`, matching the runtime's outside-radius predicate. Terminal storm priority follows the actual unconditional lethal deadline rule. These checks preserve lawful same-tick trades instead of treating an actor eliminated that tick as unable to fire.

## Genuine campaign compatibility

Ran `verify-campaign-checkpoints.cjs` in this directory. It reads the `.authority` member of each paired campaign save, compares the entire restored checkpoint, and compares the restored authority snapshot against the saved public snapshot with only its separate competition projection removed.

| Saved artifact | Checkpoint checksum | Exact checkpoint | Exact public authority snapshot |
|---|---|---|---|
| `match-6-final.json` | `5455c1e6` | PASS | PASS |
| `match-24-final.json` | `def7c00c` | PASS | PASS |
| `match-25-countdown.json` | `f9bdcff4` | PASS | PASS |

Restoring match 24 and advancing exactly **160** steps produces exact checkpoint equality with the independent match 25 countdown save. The source fixtures remain under `/workspace/scratch/772ac78fb88b/competition-campaign-r2/` and were not changed.

The builder reports the broader 32-test authority/runtime suite passing; that broader count is builder evidence, not an independent rerun in this round. This reviewer independently ran the 11 focused tests and the unchanged reproducers and saved-checkpoint checks above. The 24-match campaign was not duplicated.

## Remaining evidence boundaries and handoff

The scoped validator repair is ready for integration review on the identified source. The original report's policy/equipment design concern and visual/commercial limitations are not erased by this result. In particular, the earlier actual capture remains a stalled recording of an older candidate; it cannot establish current-source tactical motion or Apex/ALGS parity. No full comparable commercial match playback was obtained here.

Root and the builder may cite this as an independent pass of the specified restore repairs. A change to the reviewed validator, policy, or authoritative semantics requires impact review before reusing this conclusion. No merge, deployment, or production approval is implied.
