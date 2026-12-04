# Focused animation engineering audit after blind verdict

**Latest status: the focused impulse defect was independently retested and is repaired at source SHA-256 `0453d7ef2e36035a89073d3e69ce3bcff42fab65f1831f3c4e04a43e1a71287a`. See the retest addendum below. The original audit is retained as historical evidence. The unchanged recordings still do not pass the rendered-motion gate or establish commercial superiority.**

The blind verdict was sent before provenance was disclosed and is preserved separately in `BLIND-MOTION-VERDICT.md`. This is a narrow read-only inspection of `public/ai-battle-royale/characters.js`, `tests/battle-royale/locomotion.test.cjs`, and the supplied capture metadata. It is not a broad code audit or a visual approval.

## Revealed mapping and evidence identity

- A: integrated candidate capture r1.
- B: unchanged PR57 baseline capture.
- C: official PUBG third-person animation comparison GIF converted to MP4; the supplied source metadata identifies `TPP-Refresh-1.gif` from `wstatic-prod-boc.krafton.com` and source page `https://pubg.com/en/news/1565`.
- At this audit, `characters.js` SHA-256 is `2d061fbfe937715d13a7435c2634704567e2af346644af6c8fe34d3f54747f3e`, matching the r1 manifest's source hash for that file.

That hash match ties this source file to the recording-start manifest. It does not prove exact served/compiled module bytes or that all other current source files match the recorded version. The telemetry limitations explicitly say compiled module bytes were not preserved and later source repairs need new captures.

## Confirmed implementation behavior

The code implements actual world-space stance anchors, travel-dependent gait phase, separate swing interpolation/lift, two-segment leg solving, and brief foot settling after stopping. It derives movement from the supplied presentation trajectory rather than authoritative action text alone. It uses bounded substeps for ordinary frame intervals and resets foot state after a discontinuity over 0.4 seconds or excessive translation. These are meaningful mechanisms, not proof of convincing rendered movement.

The character also has distinct medical and magazine objects, hand targets for timed healing/reloading, an articulated terminal pose, and a cached final support height for fallen bodies. The tests below verify a useful subset of these numeric/structural behaviors.

## Focused tests run

Command run from `/workspace/scratch/772ac78fb88b/ai-battle-royale`:

```text
node --test tests/battle-royale/locomotion.test.cjs
```

Result: **6 tests passed, 0 failed**, approximately 0.75 seconds.

The suite checks comparable foot trajectories at 30/60 rendered updates per second, a per-frame stance-drift percentile, boot-to-shin attachment on a straight start and running turn, stopping after a 0.24-second dropped interval, grounded terminal bodies, and medical-item/magazine support-hand contact.

These checks substantiate the implementation invariants exercised. They do not establish fluid browser rendering, commercial animation quality, or a successful final integrated playback.

## Reproducible issue: new shot presentation is erased by the preceding frame interval

**Priority: P2; directly relevant to the degraded render cadence.**

`characters.js` detects a new `fireTick` and sets `recoil = 1`, then immediately subtracts `dt * 9` before presenting that event. The muzzle flash subsequently requires `recoil > 0.48`. Therefore a newly observed shot has no muzzle flash when the update interval is roughly 58 ms or more. At intervals above roughly 111 ms, even the newly applied weapon recoil is completely removed in the same update. The same ordering also applies to new hit impulses, which decay at `dt * 5`.

This is an event-presentation timing problem: the entire time since the previous rendered update is charged against a newly detected event without knowing when inside that interval the event occurred. It cannot distinguish a stale shot from one that happened just before the current snapshot.

An independent probe created a fresh character, advanced `fireTick`, called `update` once for each interval below, and inspected the muzzle child visibility and weapon pitch. It used the current source unchanged.

| Update interval | Newly detected muzzle flash | Weapon recoil pitch |
| --- | --- | --- |
| 1/60 s | Visible | 0.02125 rad |
| 1/30 s | Visible | 0.01750 rad |
| 1/20 s | Visible | 0.01375 rad |
| 1/15 s | Hidden | 0.01000 rad |
| 0.20 s | Hidden | 0 |
| 0.50 s | Hidden | 0 |

The relevant source is the event detection/decay near lines 652–654 and flash gating near line 710. A focused repair could decay existing impulses before applying newly observed events, or compute intentional event age from authoritative event timing. The desired policy should avoid replaying arbitrarily old effects while preserving a meaningful first visible response to a recent shot. A focused regression should cover a new event arriving after a dropped interval and a genuinely stale event. This audit made no source edits.

## Test and scope limits

1. The test named “10Hz authority snapshots produce equivalent locomotion” assigns a snapped authoritative `a.z`, but passes a mathematically smooth `t * speed` presentation position directly to `update`. Its actual guarantee is equivalence for a supplied smooth presentation trajectory. It does not exercise the real renderer's snapshot arrival, interpolation, scheduling, or freshness behavior.
2. The stance test allows a 95th-percentile displacement below 0.025 metres **per rendered frame**. That is a useful regression threshold but not a cumulative physical foot-lock guarantee, and it omits the worst five percent by design. It should not be described as proving zero sliding.
3. The dropped-frame test covers 0.24 seconds. It does not demonstrate continuous gait under the multiple-second delays observed in r1; the implementation deliberately resets feet for intervals over 0.4 seconds.
4. The focused trajectory tests are on a flat ground plane and selected character builds. They do not validate terrain contact, arbitrary strafing/backpedal poses, all body types, or how readable those poses are at the actual spectator distance.
5. The tests use Three.js transforms without browser rendering. They do not load or stress the integrated world, GPU/software renderer, camera director, HUD, or authoritative snapshot transport.

## Capture telemetry resolves the blind hold ambiguity

The blind review deliberately left game-versus-recorder causation open. The supplied r1 telemetry reports actual callback/render delivery problems under **ANGLE/SwiftShader software graphics**:

| Measurement in supplied telemetry | Value |
| --- | --- |
| Submitted frames per second | 1.0605 |
| Frame interval p95 | 4,786.3 ms |
| Frame interval p99 | 10,473.2 ms |
| Maximum observed interval | 34,685.3 ms |
| Maximum sampled same-match state lag | 27.7 s |

These measurements agree with the visible held sections and explain why the encoded 25 fps file is not fluid gameplay evidence. The capture is not an isolated production hardware benchmark: the metadata says software rendering, no physical GPU, and overlapping CPU test work during parts of the diagnostic recording. It supports a failure of this measured playback and a need for new final-version observation, not an unsupported claim about deployment GPU capacity.

The manifest/telemetry records two authoritative outcomes. That is separate from whether both results were visibly rendered in the captured interval. Headless or authoritative completion must not be substituted for a visible outcome or responsive presentation.

## Handoff

The shot-event issue has been sent to the lead agent for repair. The source mechanisms and six focused test passes are implementation evidence. The blind motion gate stays **failed/unverified**, and the commercial-superiority claim stays **unsupported**.

The lead reported that fresh browser launches are blocked by the environment's Unix-socket policy. I did not launch a browser, use Chat On Steroids, modify enforcement, or attempt a workaround. With additional capture unavailable, a final integrated visual pass cannot be manufactured from these unit tests.

## Independent repair retest addendum

### Decision

**PASS for the specific impulse-timing repair under the supported character input contract. No regression was found in the focused checks. This is an engineering pass for that defect only. The rendered-motion gate remains open, and commercial superiority remains unsupported.**

The lead froze the candidate for this retest. I verified its source hash before testing and did not edit game source or launch any browser.

| Version | SHA-256 of full `characters.js` |
| --- | --- |
| Earlier source with independently observed defect | `2d061fbfe937715d13a7435c2634704567e2af346644af6c8fe34d3f54747f3e` |
| Repaired frozen source | `0453d7ef2e36035a89073d3e69ce3bcff42fab65f1831f3c4e04a43e1a71287a` |

The prior file was reconstructed by reverting only the new impulse block in a scratch copy. Its **entire-file hash exactly matches the original audited hash**. This makes the old/new experiment a comparison with the authentic prior source rather than an approximation of the former behavior. No repository file was altered to perform it.

### Independent reproduction and repaired behavior

I created fresh old/new character instances, advanced both firing and hit event ticks, inspected the first displayed transforms/material response, then continued thirty updates at 60 Hz with unchanged event ticks.

| Preceding interval | Earlier first flash | Earlier recoil pitch | Earlier hit intensity | Repaired first response |
| --- | --- | --- | --- | --- |
| 1/60 s | Visible | 0.02125 rad | 0.4125 | Visible flash; 0.025 rad recoil; 0.45 hit intensity |
| 1/30 s | Visible | 0.01750 rad | 0.3750 | Same full initial response |
| 1/20 s | Visible | 0.01375 rad | 0.3375 | Same full initial response |
| 1/15 s | Hidden | 0.01000 rad | 0.3000 | Same full initial response |
| 0.20 s | Hidden | 0 | 0 | Same full initial response |
| 0.50 s | Hidden | 0 | 0 | Same full initial response |
| 2.00 s | Hidden | 0 | 0 | Same full initial response |

For every old/new case, after the following half-second of unchanged event ticks, flash visibility was false and recoil/hit response had decayed to zero. The repair therefore preserves a new event's initial response without making that impulse permanent.

I separately exercised event ticks `20 → 20 → 19 → 20 → 21 → 21` after enough time for earlier impulses to expire. The old source replayed an impulse on the backwards tick `19`. The repaired source suppressed the duplicate and older ticks, displayed the new tick `21`, and subsequently decayed normally. An initial historical snapshot did not trigger an effect. Reduced-flash preference still suppressed the flash while retaining recoil. Eliminated characters did not flash.

### Regression checks

- Ran `node --test tests/battle-royale/locomotion.test.cjs`: **8 passed, 0 failed**, approximately 0.87 seconds.
- Independently compared every scene-object world-matrix element between old and new models with no events, across **Sol, Ember, and Flint**, using **90 updates each** with mixed 1/60, 0.02, 0.05, 0.24, and 0.5-second intervals and a moving/turning trajectory. Every transform remained finite. **Maximum matrix difference: exactly 0.** This checks that the repair does not perturb the no-event pose or locomotion path in those cases.
- Inspected the caller contract for the newly monotonic event cursors. `runtime.ts` initializes `fireTick`/`hitTick` to `-100`, writes integer authority ticks, and validates them as integers. `app.js` detects either a match change or a backwards snapshot tick, marks the world for reset, disposes existing actors, and creates new combatants. A match reset therefore does not retain an old character's higher event cursor. Relevant functions are `poll`, `resetContinuity`, `resetWorld`, `releaseWorld`, and `addActor`.

The no-event numeric comparison and the eight focused tests are deliberately narrower than whole-game validation. They do not establish integrated rendering performance, pose readability, or smooth transitions on deployment hardware.

### Remaining timing limit

The repaired policy is explicit: an increasing event tick that this character has not yet observed receives one initial response; initial history, duplicate ticks, and known older ticks are suppressed. The rig does not receive a current authoritative snapshot tick or event age. Consequently, it still cannot distinguish a previously unseen event delivered very late from an equally unseen recent event. This is a stated limit of the local event-observation policy, not a claim that all stale events have been age-filtered.

### Reproducible retest artifacts

- `critique-assets/retest-impulses.mjs`: independent old/new experiment and regression assertions.
- `critique-assets/impulse-retest-results.json`: measured results and verified source hashes.
- `critique-assets/characters-before-impulse-repair.js`: exact-hash earlier source used for reproduction.

No additional actual browser media was created. The independent blind report remains unchanged, including its failed/unverified motion verdict and rejection of unsupported commercial-quality claims.
