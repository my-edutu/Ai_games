# Integrated v5 review and correction record

This is a failed-candidate record, not release approval. The predeclared acceptance contract remains unchanged.

## Recorded candidate

Source: `25a278d75959358784dbd0aa88925b1f4d8cf36c`.

- [Native capture run 47383855911](https://github.com/my-edutu/Ai_games/actions/runs/47383855911).
- Evidence artifact ID: `15865179855`; ZIP SHA-256: `67f520662e2e60726454a13f850ce3584384fe7011482f0496239eeb9b1c5c6a`.
- Two authoritative tournaments and two rendered conclusions. The last still caught a replay, so it is labeled as a replay on the progress page.
- 240.12-second, 1280×720 WebM capture. Its 25fps container does not establish 25 distinct rendered frames per second.
- 749 measured live frame intervals: median 283.3ms, p95 416.6ms, nearest-rank p99 616.7ms, maximum 783.3ms. Mean interval cadence was approximately 3.49fps. These are Linux SwiftShader CI observations with capture overhead, not target-GPU results.
- Genuine separate WebAudio master capture: integrated −51.2 LUFS and true peak −31.6dBFS by FFmpeg analysis. No synchronized-video or listening-quality verdict is claimed.

The delivered progress-page MP4 is a smaller H.264 encode of the actual recording, preserving resolution, frame order and timing. The original WebM remains in the artifact. No generated footage, interpolated simulation outcome or commercial asset was inserted.

## Independent rendered verdict: rejected

The independent visual critic inspected all twelve one-frame-per-second tournament sheets and denser sequences of jumps, rotor encounters, finishes and presentations before consulting events and timing data. They also inspected official Marble It Up! Ultra gameplay imagery/trailer and the official Trackmania trailer. The sources are recognizable and scenarios unmatched; this is diagnostic comparison, not a valid blind preference win. Frame inspection does not substitute for normal-speed playback or audio audition.

The decisive failure was that both recorded finals produced exact ties after parallel, contact-free paths. The first final selected Ion over Volt; the second selected Helix over Lyric. Both crossings in each final had the same recorded fraction. A seeded rule chose the title without an observable physical advantage. The semicircular scenery, patterned marbles and replays did not resolve that failure.

Other rejected aspects were the dominant pale platform, small competitors, repeated rear views, weakly legible ramp flight/landing, sparse course composition and poor frame cadence. A real rotor elimination and some obstacle interactions were readable; those isolated moments did not establish an acceptable tournament.

## Independent core re-audit

A fresh isolated re-audit of the subsequent corrected core passed eleven original concrete failure fixtures: close finishes across substeps, sloped-top contact chronology, lower-deck support below an overhead ramp, supported-sphere vertical reaction, earlier finish preservation, off-course finish exclusion, bumper-top landing, simultaneous tick-end contacts, rotor grazing contact, clear top-edge trajectories and survival support ranking. Pair/wall chaining and qualified-position freeze also passed their existing fixtures.

Independent geometry probes exercised 17,403 initially separated casts: 5,763 prisms, 5,799 finite cylinders and 5,841 capsules with linearly moving endpoints. No sampled interior miss, invalid returned contact distance or geometry-budget exception was found. This is sampled evidence for that geometric model, not proof of all inputs or exact curved rotor motion.

Four additional blocking defects were reproduced:

1. A mathematically tangent marble on a banked plane generated 513 identical zero-time contacts because decimal normal arithmetic changed an exact zero into a tiny negative approach.
2. The 30-second sudden-death heat ran one extra interval and could award a title after the declared deadline.
3. Identical finish/kill-zone coincidence at one-third and two-thirds of a tick received different precedence because an exact rational finish was compared with a separately rounded hazard timestamp.
4. A genuine grazing sphere contact had all impulse components round to zero and repeated until quarantine.

These were solver/rule failures, not grounds for relaxing the contact budget or deleting difficult course geometry. A further independent frozen-build recheck cleared all four corrections, thirteen earlier fixture groups, 200 sub-unit grazing cases with 4,000 following ticks, and 100 sloped-bank cases with 2,000 following ticks. Fractional impulses now persist until one integer commit per fixed tick. The changed sloped-top crossing was independently derived as 0.4297326915970329, instead of the former result produced by premature velocity rounding. These passes do not constitute global physics acceptance.

### Newly confirmed finite-bank failure

The course audit then withdrew two apparent Crown fall wins from valid outcome evidence. In the independently reproduced `crown-course-7` mirrored encounter, a real rotor strike brings a sphere toward the bank. At the analytic contact time, the center is at X 5448.320685, just outside a face beginning at X 5450, while the physical sphere-plane contact foot is at X 5497.894122, inside that face. A center-only bounds check rejects the real contact. At tick 326 the marble's bottom is at 2738 while the declared deck is at 3245: it has passed through the bank.

The next capture checkpoint implements consistent finite sphere-face support and exposed edge contacts. The original generated geometry and authoritative starting state are retained in `tests/foundation/fixtures/marble-crown-bank-seam-309.json`. The independent critic replayed the complete unchanged state against both versions: the old build eliminates marble 0 at tick 375 and ends at tick 376 without a finish; the corrected build contacts the bank at tick 310, has no hazard eliminations, and marble 1 finishes at tick 654 before terminal tick 655. The final canonical-height crossing fraction is 0.2265625. Fixture and embedded arena hashes are unchanged. No fall outcome depending on the defect is accepted as a genuine loss.

That critic independently found a related regression: an edge covered by an adjacent coplanar face could impart an artificial launch after ordinary support-height rounding. In the exact 137-per-mille control, split geometry produced vertical velocity 30 and an airborne marble, while the geometrically identical uninterrupted plane retained velocity 27 and grounded support. The corrected edge filter checks the active coplanar union, including finite bounds and pit cutouts. A further slow-speed half-unit discrepancy led to canonical world-space plane-height rounding. The builder's 96 split/whole configurations pass. A fresh isolated independent compile then passed the exact flat, 137-per-mille and slow 100-per-mille controls, exposed and clear edges, real pit rims, withdrawn neighbors, noncoplanar bank-foot contacts, a real one-millimetre step, and the thirteen retained prior control groups. These are specific reproduced fixes, not global collision acceptance.

The revised Skybridge also has one known route weakness: seed `authored-early-2` repeatedly loses uphill momentum without choosing its real side causeway and reaches the declared timeout. That behavior remains open pending a bounded route-choice correction.

### Independent broadcast recheck

The final isolated broadcast review passed 50 focused checks. It additionally found and verified corrections for timeout-versus-finish-tie copy, historical finalists versus actual decider entrants, elimination replay pre-roll shortened below 0.4 seconds, and a clip ending at event tick T before the post-event state at T+1. The final reviewed source manifest digest is `aaf2ee227758acd301b4174441b39d7e58683c1e8e6d1fbe0ba0ffff909d52c1`. The critic reported no remaining reproduced load-bearing broadcast defect in that scope; native camera, appearance, audio quality and intended-device performance still require inspection.

### Shared-host CPU diagnostic: larger fields miss the target

The actual production authority completed one tournament at each requested population. Configuration was unchanged except roster size. This run used a shared Linux AMD EPYC 9V74 environment, nine reported CPUs, Node 24.22.3, with other development tests active. It is not an isolated target-device benchmark, rendered measurement, balance campaign or soak. Exact compiled hashes, seeds, outcomes, stage records, process memory samples and methods are preserved in `2026-12-04-candidate04-host-cpu.json`.

| Competitors | Physics p50 | Physics p95 | Physics p99 | Maximum physics call | Outcome |
|---|---:|---:|---:|---:|---|
| 8 | 0.223 ms | 1.184 ms | 2.549 ms | 20.368 ms | Authoritative championship result |
| 16 | 0.304 ms | 4.107 ms | 8.852 ms | 68.066 ms | Authoritative championship result |
| 32 | 0.804 ms | 14.853 ms | 32.284 ms | 150.256 ms | Authoritative championship result |
| 64 | 0.852 ms | 58.255 ms | 114.148 ms | 391.334 ms | Authoritative championship result |

The four-millisecond p99 physics acceptance target is not satisfied by the larger fields in this diagnostic. The default field is not reduced to disguise that result. Profiling and result-preserving optimization are the next work item, with independent collision review required for any change.

The independent instrumentation critic confirmed that the wrapper intercepts real production solver calls and that the nearest-rank percentiles are calculated correctly. It also identified validation limits in this recorded report: checkpoint restoration is an in-process JSON roundtrip; the twelve compared continuation steps remain inside intermission; and `ledgerReconciles` checks only completion and title totals. Those booleans must not be read as cold-process recovery, renewed-physics verification or a complete history audit. The harness now labels restoration precisely, checks the next tournament start plus at least 32 actual physics calls with state and event equivalence, and checks the first result ledger and each competitor's tournament, title and qualification counts under the narrower `resultAndCareerCountsReconcile` name. These stronger checks do not retroactively apply to the preserved four-population report.

The critic independently executed the revised harness against a copied two-competitor build: 2,619 measured solver calls led to a real result; the continuation crossed into run 1 after 453 runtime steps and included 32 actual physics steps. State/event continuation, same-process restore and the narrowed first-result/career count checks passed. This small instrumentation exercise is not a population performance or recovery acceptance result.

## Next candidate under construction

- Authored stages use distinct dimensions and meaningful alternating apertures. The final brings both entrants through banked approaches into a shared throat and timed machinery.
- An exact title tie declares one physical sudden-death heat; a second unresolved deadline awards no title. No seeded title is allowed.
- Closer contest and encounter coverage, original slate/enamel surfaces, stronger near-field contrast, and different motifs/finishes for repeated-palette competitors await native inspection.
- Executable opening tests exposed portrait clipping caused by a fixed camera-distance cap. Removing that cap leaves all five landscape opening poses unchanged and fits every selected opening center at both 16:9 and 390/844. Portrait camera distances reach 86.3 metres; native competitor size, composition and occlusion remain unverified.
- Replays retain every actual authority step in a bounded ring and deliver a short immutable event-centered subset. Physical elimination replays require actual recorded pre-roll.
- The capture waits for a settled final presentation and records separate portraits for competitors #1, #13 and #25 when present.

None of these changes is a commercial comparison win. The intended streaming hardware, normal-speed matched comparisons, audio audition, unfamiliar-viewer preference panel and 24-hour target-host soak remain unverified.

The next capture checkpoint builds and passes the builder's 123-case authority/course suite. The earlier broad run exposed 65 failures in the old renderer-specific harness, which assumed retired raw-WebGL shader names, former environment features and a different module interface. Six test files now exercise current Three geometry, material, camera, projection, authority provenance and resource contracts, with 56 focused checks. The coherent scoped run passed 218/218 with no skipped tests: all Marble foundation tests plus the broadcast, collision-geometry and course-design suites. A subsequent one-line test-helper correction matched the actual camera's 0.08/310 clipping range; the affected 19-case renderer suite passed again. The recording-only canvas in these Node tests does not render pixels, and no fake WebGL success is substituted. The old native fullscreen-UV browser spec still assumes a retired shader and needs separate migration. Neither these tests nor their migration can approve native visual quality.

[Live evidence and unresolved gaps](https://marble-survival-gauntlet.mvplabx.chatgpt.site)
