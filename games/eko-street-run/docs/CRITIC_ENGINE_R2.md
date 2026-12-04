# Independent engine critic — round 2, authority and protocol review

**Date:** 4 December 2026  
**Status after migration follow-up:** **NOT ACCEPTED as an integrated experience. The genuine migration blocker is independently verified repaired; actual round-two motion remains pending.** The original rejection and counterexample are preserved below, followed by the repair verification.

This report records an independent review of the round-one engine repairs. It does not supersede or erase `CRITIC_ENGINE_R1.md`. In particular, the round-one actual capture's long frame holds and unusable presentation cadence remain historical failures. No round-two gameplay clip was available when this bounded source/runtime review closed; the motion repair and integrated experience are **UNVERIFIED**, not passed.

## Reviewed revision and method

The working tree remains on `feat/eko-street-run-commercial-20261204`, based on `ee20a248f2e588db6937027b1f9aec348dbba261`. The authority now uses envelope version 1 with `rulesRevision: 2`.

| File | SHA-256 at close |
| --- | --- |
| `games/eko-street-run/src/endless/authority.mjs` | `49a3b349cdc2ab3cd38f920ab7762488ad66a4794fe5b11c18f885222faaf2f3` |
| `public/eko-run/endless/runner-worker.js` | `d807b30f3617037de59e9d83a87e3e1ba658e279434c44b9e97240e66c4e7654` |
| `public/eko-run/endless/main.js` | `cef8d72bd39040e2c5ad2ea2ccc77ed31ca51d8d21c7b9a4509a5ff970e6029d` |

I re-read the authority and worker, inspected the new input/checkpoint/profile adapter, reran the shipped authority/profile suite, reran the original failed-row fixtures, exercised mixed collider lengths and retention boundaries, tested slide expiry/cancellation under real collision shapes, and challenged exact input IDs with a virtual-clock instance of the production worker.

For save migration I used the **actual preserved round-one authority**, extracted from private Site source commit `c26d17e5bdaba930b8ad981e89682c8a1b7f9256`, file `dist/eko/endless/authority.mjs`. Its SHA-256 is `230e1434c70082c11b60832e761d988ed93eaaa1e903bd191ac8517f3d13c086`, exactly matching the authority fingerprint in the round-one report. I generated and serialized the counterexample using that old module. It is not a new-revision state with a few fields deleted.

No implementation files were edited by this critic. One contradictory render cull was reported to the coordinator and repaired during review; the source repair was then checked independently. It still needs actual rendered confirmation.

## Repair status

| Round-one problem | Round-two result | Evidence limit |
| --- | --- | --- |
| A contact row grants a clean trick/streak reward | Fixed for new runs and, after follow-up repair, genuine revision-1 migration | Detailed blocker below |
| Struck obstacles disappear on contact | Authority now keeps the struck geometry, excludes it from pilot threats, and retains it until its trailing edge is 18 m behind | Main adapter's contradictory 8 m cutoff was subsequently removed; rendered passage pending |
| Jump during a slide silently disappears | Immediate cancellation works in clear space; obstructed headroom buffers the jump | Final application/expiry is not reflected in UI outcome telemetry |
| Slide expires inside a canopy | Tested expiry now keeps the crouched body until the opening has passed | Pose/contact rendering pending |
| Commands matched to unrelated old events | Worker now echoes exact IDs and action indices with handling status | It is handling latency, not input-to-display latency |
| Bridge named Third Mainland despite different composition | Authority now names district five Island Link; genuine old district state migrates | Cultural/geometry review remains separate |
| Yaba practice counted as normal human play | UI now passes `practice:true` explicitly from the practice control | Full browser persistence path pending |
| Restart and home settle partial runs differently | `startRun()` now settles the previous active attempt; copy says runs recorded | Full reload/restart idempotence pending |
| Worker checkpoints ignored by UI | UI now stores verified checkpoints and presents Continue | Browser contract and startup stability pending |
| Round-one slow moving render | **Not re-reviewed** | No new capture inspected; the old failure remains |

## Initial R2 blocker, subsequently repaired: genuine old post-hit saves manufactured a new clean reward

**Initial priority: P1. Repair verification appears below.** At the first R2 review, `synchronizeEncounters()` initialized the legacy failure flag only while constructing a row from its first hazard:

```js
if (!existing && h.resolved) row.failed = true;
```

That check is inside the `if (!row)` block. Subsequent hazards in the same row are not covered. Revision-1 hazards have `resolved` but no `resolution: 'contact'`, so the later `h.resolution === 'contact'` check cannot repair the omission.

### Exact counterexample

Using the preserved round-one module, create a default player run with seed **`critic-r2-migration-6`**. Send no actions. The first encounter is a generated, whole-road barrier row at 42 m. Stop immediately after the first life loss and serialize with the old module.

The actual old state is:

| Field | Value |
| --- | --- |
| Tick | 206 |
| Distance | 41.305747 m |
| Lives | 2 |
| Trick score | 0 |
| Last clear index | -1 |
| Row hazard order | Left, middle, right |
| Resolved flags | `false, true, false` |
| Resolution fields | Absent on all three hazards |

Restoring with revision 2 produces `encounter-0` with **`failed:false`**. Continue with no input:

- Tick 217 emits `obstacle.cleared`, `action:'avoid'`.
- By tick 247 / 48.163813 m, the run has `clearedCount=1`, `clearStreak=1` and **40 new trick points**.
- The original middle-lane `player.hit` event remains in the same history.

This preserves the original scoring defect across the very recovery boundary the new UI now exposes. It is not just a cosmetic event label.

The original serialized state is saved verbatim at:

`artifacts/eko-commercial/critic-engine-r2/genuine-r1-post-hit-save.json`

Before/after data is at:

`artifacts/eko-commercial/critic-engine-r2/migration-counterexample.json`

**Required repair recorded at initial rejection:** inspect every hazard belonging to an unrepresented legacy encounter, not only the first. Conservatively mark an unresolved legacy row failed if any of its retained geometry was already resolved and its precise outcome is unavailable. Preserve already-earned counters without granting a second bonus. If precise old events can establish contact, they may provide additional evidence, but the bounded event history must not be assumed complete. Test left-, middle- and right-lane old contacts, different hazard order, mixed lengths, and an already-settled old row.

The shipped migration test currently constructs a revision-2 state and deletes selected metadata. That does not reproduce a genuine old post-contact state: new hazards can retain `resolution:'contact'`, and the test presently stops before the first collision. **All 20 shipped authority/profile tests passed while this counterexample failed.** Retain the genuine old-state fixture as a regression boundary.

## Other remaining limitation: buffered-input outcomes never become terminal in UI telemetry

The input-ID repair is useful and correctly removes stale event-type matching. An independent worker run returned:

| Request | Action index / action | Reported handling result |
| --- | --- | --- |
| A | 0 / left | Applied, tick 1 |
| A | 1 / left | No effect, lane boundary, tick 1 |
| A | 2 / jump | Applied, tick 1 |
| B | 0 / jump while airborne | Buffered, tick 2 |
| C | 0 / right queued before pause | Rejected, paused before application |
| D | 0 / slide while paused | Rejected, player control unavailable |

Request B later emits `input.expired` at tick 8, with its exact ID. It produces no subsequent `input-result`, and `handleSnapshot()` does not consume that expiry into the input-outcome record. The UI therefore continues to display the result as buffered. In a separate canopy-exit fixture, request 802 is buffered at tick 1 and actually jumps at tick 3, but its outcome record likewise remains buffered.

This does **not** invalidate the newly labeled worker-handling latency: the first acknowledgement really does report when the worker handled the request. It does mean the `outcomes` list is not a complete account of whether buffered commands ultimately applied, expired or were superseded. Do not use it as successful-action latency or input-to-display evidence. A follow-up should correlate terminal semantic events or explicit terminal results by `(epoch, inputId, actionIndex)` while retaining the initial handling timestamp.

## Independent repair checks that passed

### New encounters settle correctly once, including mixed lengths

I reran no-action contact fixtures for full-road barrier, canopy, gap and bus rows. All four retained two lives and produced:

- Zero trick score.
- Zero clear streak and cleared count.
- Zero `obstacle.cleared` events.
- Exactly one `obstacle.failed` event after passage.

A mixed row placed a 0.8 m barrier and a 5.2 m bus at distance 8 m. In the safe lane, distance 10.006125 m still had no clearance; the longer bus had not fully passed the player body. The encounter later earned exactly one 40-point avoidance reward and remained at one after the row left retention. Taking the barrier hit in that same mixed row earned no bonus or streak. These independently exercise the encounter settlement boundary the original isolated-hazard test missed.

### Geometry lifetime is now truthful in authority snapshots

A struck bus at distance 8 m was present in the first post-hit render snapshot at tick 26 / 5.201625 m, with resolved contact state, but absent from pilot threats. It was last present at distance 28.470204 m and first absent at 28.670916 m, correctly straddling its trailing edge at 10.6 m plus the 18 m retention distance.

At first inspection, `main.js` still culled it at a center distance of 8 m behind the player, despite the new portrait camera being 11.8 m behind. At 16.236273 m the authority retained the bus and the adapter discarded it. The coordinator removed this independent cutoff after the finding. I re-read the changed `reconcileHazards()` and confirmed that it now consumes the authoritative rear lifetime. This closes the source integration contradiction; it does not constitute inspection of a new rendered collision clip.

### Slide cancellation and headroom respect the collision shape

In clear space, pressing jump on tick nine of an ongoing slide immediately produced `slideTicks=0`, `grounded=false`, `y=0.171944`, positive vertical velocity and an applied result with the request ID. The original silent slide lockout no longer reproduces there.

Under a 4 m canopy with one nominal slide tick remaining, the authority held `slideTicks=1` through the obstructed passage. It did not expand the standing collision body into the canopy and did not cost a life. The early blocked jump expired with its own ID. In a separate fixture near the exit, a buffered jump started after two ticks of obstruction, at tick three, without contact. These are physical-state results; the new transition animation is pending actual capture review.

### Queue limits and command accounting remain bounded

Forty one-action requests submitted before advancing the worker produced forty distinct request IDs in the results: 32 queued requests were handled, eight were rejected for queue overflow. Of the handled repeated right actions, one applied and 31 honestly reported no effect at the lane boundary. The worker emitted no errors. This test does not measure browser messaging delay or hardware input latency.

### Genuine old bridge state preserves existing progress and validates integrity

A real revision-1 run starting at district five, advanced for 100 ticks and serialized by the old authority, restored as Island Link. Tick, distance, score, coins and lives remained unchanged. A corrupted score with the original envelope checksum was rejected before migration. This verifies the rename and integrity boundary, but does not waive the post-contact ledger defect above.

### Shipped deterministic suite still passes

The 20 authority/profile tests passed, including 30,000 encounter samples and eight ten-minute accelerated autonomous runs. The autonomous seeds retained all three lives and remained bounded and moving. Those results support the unchanged deterministic core; they neither test enjoyment nor demonstrate rendered motion, and they did not detect the genuine migration defect.

## Follow-up: genuine migration repair independently verified

The repair moved legacy resolution handling out of row initialization and now examines every member. The independently verified authority has SHA-256 **`5b612f99bfc9cf097e3b67029d9e78f5818fb02c302c80f78e069dc502ae4b69`**. This supersedes the earlier authority fingerprint for the migration finding only; the earlier failing evidence remains intact.

I reran the verbatim original counterexample, not a rewritten equivalent. The checked-in `tests/eko/fixtures/genuine-r1-post-hit-save.json` is byte-for-byte identical to the critic's preserved artifact, with SHA-256 `f42768db7aa40efe41894e0d77559404e31c5f2ebfe46c9fc8186625d5ff0f2b`.

The formerly failing save now restores `failed:true` at tick 206 / 41.305747 m. At tick 247 / 48.163813 m it has **zero trick score, zero cleared count and zero clean streak**, with one `obstacle.failed` and no `obstacle.cleared` event. Lives and existing progress are preserved.

Additional independent checks passed:

- **36 ordering/history cases:** I used the exact preserved R1 module to play genuinely into a hit in each of the three lanes, then serialized all six orders of that row's hazards with history retained and with bounded history removed. All restored as failed and granted zero new trick or clean-streak reward. Reordered arrays and removed history are declared adversarial variants of genuinely generated old states; the contacts themselves were produced by the old simulation.
- **Four mixed-length cases:** genuine generated R1 seed `critic-r2-mixed-legacy-4` places a 5.2 m bus and a 1 m canopy in the first encounter. Old play was driven into each obstacle separately. Both hazard orders for each contact type migrated without a new clean reward.
- **Already-settled old progress:** an actual old state which had already received the original erroneous 40-point bonus retained those existing 40 points and one clearance, and did not receive them again. Migration preserves history rather than retroactively rewriting earned counters.
- **Untouched future content:** a genuine old initial state with no resolved geometry still earned two legitimate clearances and 80 trick points after migration and public-policy play to 100 m. The conservative migration rule does not disable all future scoring.
- **Targeted shipped regressions:** the five selected failed-row, mixed-length and migration tests passed after repair.

Full results are preserved in `artifacts/eko-commercial/critic-engine-r2/migration-repair-verification.json`. The initial `migration-counterexample.json` remains the failing-before record.

**Follow-up code verdict:** the specific P1 migration defect is closed for the preserved failure and the independently tested permutations, mixed lengths and score-preservation cases. This is a bounded correctness conclusion, not approval of the integrated game. Buffered-input terminal telemetry and the previously documented novelty limitations remain. The coordinator now reports two actual browser integration tests passing—portrait lane bounds/IDs/pause/restart and saved-run reload/wardrobe—but this critic did not independently execute those browser runs. The third practice integration test and new motion evidence were still pending at this follow-up.

## Pending integrated evidence

The new browser test file covers keyboard correlation, portrait lane bounds, pause/reset, paused reload/Continue, wardrobe interaction, Yaba practice records and district-start scenery. I read it but did not claim it passed. At the initial R2 close, the coordinator reported a new browser initialization issue under investigation. At the subsequent migration follow-up, the coordinator reported two browser tests passing, as distinguished above from this critic's own runtime checks. No second-round moving capture was supplied to this critic before this follow-up closed.

Required next evidence is an independently reviewed real recapture after stable startup and integration of the verified migration and adapter repairs. It must include the failed-contact recovery, resolved obstacle passage, slide-to-jump cancellation, paused save/reload/Continue, and district practice starts in both aspect ratios. Input handling acknowledgements must remain distinguished from displayed response. The round-one 633–833 ms median and roughly 1.32–1.72 second p95 render intervals must remain in the history; only new actual data can establish whether that experience failure changed.

The repeating eight-encounter grammar and absence of verified physical-device tests also remain unresolved limitations from round one. No new traversal variety was claimed or demonstrated in this repair round.

**Commercial comparison: UNVERIFIED.** No equivalent commercial gameplay footage was inspected in round two. No numerical preference score, blind-comparison win or commercial-quality approval is granted.
