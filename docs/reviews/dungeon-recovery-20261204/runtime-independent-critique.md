# AI Dungeon — independent runtime and progression critique, 4 December 2026

**Verdict: the frozen v2 candidate is not acceptable as a dependable continuous livestream or as fulfillment of the requested commercial-quality autonomous adventure.** Its core rules now show materially stronger, genuine continuity: earned portal transitions, finite resource expenditure, reproducible defeat/restart, and equipment that changes actual combat. Those narrow successes do not close the rendering resource defect, the limited strategic progression, or the absence of convincing sustained viewer-interest evidence.

This is an independent review of the builders' work. I did not implement or approve the candidate. I changed no gameplay, presentation, tests, generated assets, or compiled runtime. My work consists of this review and independent evidence under `/workspace/scratch/6b17edb570ac/critic-runtime-v2/`.

## 1. Exact candidate, provenance, and inspection limits

The reviewed authority is `games/ai-dungeon/src/index.ts`, version `0.8.0`, new-run rules4, SHA-256 `af27e7b5c7bbbf9fb8bb281c316234ca8b501259032d66cfb8c858a24d76b088`. Its compiled runtime is `dist/games/ai-dungeon/src/index.js`, SHA-256 `397f4c6870e884375a8f3347d9b50eccc76a9d7cd6cd1b13209cb10448ba0703`.

The actual rendered evidence is `/workspace/scratch/6b17edb570ac/adventure-integrated-v2/`. Its receipt records a genuine live server, a 350 ms authority interval, seed `gauntlet-corpus-v1-7`, 1440 × 832 viewport, 243,758 ms measured capture interval, 166 samples, zero page errors, zero network failures, and no changed source file during capture. The native recording begins at run1/tick10/floor1; the final recorded public state is run1/tick719/floor9. The final disk checkpoint continues to tick728, so it must not be substituted for the recorded final frame.

The full-page WebM lasts 255.320 seconds, including setup/closing material outside the declared native interval. Its 25 fps encoded rate does not mean the game rendered at 25 fps. The separate canvas/audio WebM contains one audio track. I did not perform an audio quality review.

I inspected the actual full-page recording through a 24-frame temporal overview across approximately four minutes, full-size `screen-075.png` and `screen-final.png`, the runtime samples, and the rendered-frame trace. This is a rendered review, not approval from code screenshots. It is also not a blinded viewer study or uninterrupted real-time viewing session. Screenshot suffixes are **sample indexes**, not seconds: `screen-075.png` corresponds to the sample at +105.714 seconds, tick310/floor4; `screen-150.png` is +213.869 seconds, tick617/floor8. The capture script's `n` counter explains this distinction.

The selected overall reference remains **Diablo IV**. I inspected the provided actual gameplay excerpt `/tmp/commercial_reference_research/diablo4_capstone_0s-6s.mp4` through a half-second temporal contact sheet. It is six seconds, 1280 × 720, encoded at 60 fps. It supplies a concrete action/readability reference, not evidence about that game's autonomous intelligence, full progression system, or preference for autonomous play. Its player-directed combat and this candidate's autonomous party are a substantial control confound. I make **no commercial-autonomy preference claim** and no AAA/parity pass.

The capture receipt's presentation source is `public/ai-dungeon/adventure-app.js`, SHA-256 `bf0e11a3a03b98cf50a1d8cd4611b2e4b0c336b991d870625f87d8c7591e0807`. The root has archived that source under `adventure-integrated-v2/frozen-source/`. Later presentation fixes must be assessed separately; they cannot retroactively pass this capture.

## 2. Load-bearing defects requiring a builder response

### P1 — rendered GPU resources accumulate at every floor

The first sample reports 62 textures and 47 geometries. The recorded final diagnostics report **678 textures** and 64 geometries. Later stable samples rise through 142 on floor2, 210 on floor3, 278 on floor4, 358 on floor5, 438 on floor6, 512 on floor7, 598 on floor8, and 678 on floor9. The world itself still reports a small fixed texture set; this is not explained by simultaneously visible floors or a larger current party.

The frozen `disposeActor` at `adventure-app.js:103–105` stops and uncaches animation, disposes cloned materials, and removes the actor root, but does not dispose cloned skeleton GPU bone textures. Root independently identified that ownership path and has announced a repair. The allocation growth is directly measured; the specific leak attribution is supported by source inspection and the builder's diagnosis, and requires the fresh post-fix capture to close.

**Acceptance required:** dispose only actor-owned skeleton resources; preserve shared template assets; prove repeated genuine floor changes and equipment replacement reach a stable texture band. A clean JavaScript heap number or bounded `actors.size` does not prove GPU resource reclamation.

### P1 — graphics-loss feedback has competing owners

In the frozen app, `accept(s)` ends at line155 with unconditional `$('recovery').hidden=true` whenever a fresh authority state arrives. `public/ai-dungeon/boot-watchdog.js` makes that same panel visible on `webglcontextlost`, then returns from its lifetime interval while `contextLost` remains true.

A subsequent successful state poll can therefore hide the graphics-loss warning even though WebGL has not recovered. This is source-confirmed integration behavior; I did **not** run a browser context-loss injection in this review. The isolated watchdog unit tests do not exercise the competing `accept(s)` writer.

**Acceptance required:** explicit ownership of renderer, connection, and startup status, with a live context-loss probe in which authority ticks continue. The warning must persist until graphics recovery and a fresh frame are actually verified. This concern was sent to root immediately.

### P1 for the requested outcome — strategic progression remains too narrow

The agent has meaningful tactical reactions, but the strategic scope is one Ranger slot, three bows, one floor of four counters, and at most one short post-combat relic detour. It does not maintain a discovered-map model, reason under hidden information, select alternate encounter objectives, choose builds for the Vanguard/Mystic, or retain tactical learning across runs. All living foes, the complete navigable map, and the exit are available to its policies.

The 24-seed builder cohort contains **5 paid changes in 688 cleared floors: 0.73%**. Only **1,496 of 67,021 living-Ranger exploring ticks, 2.23%,** use a nonstandard bow. No return-to-standard purchase is observed. These are real choices, but they are too rare and too narrow to support the user's requested continuous adaptive build interest. Lowering a threshold solely to manufacture changes would not solve that design problem.

The actual capture supports this distinction. The party progresses visibly through nine floors and the four identities repeat. The HUD repeatedly asks it to clear defenders, break the seal, evade the Warden, and find the next passage. A real recurve appears late in the capture; the first sampled recurve state is +198.964 seconds, tick575/floor8, with the recorded cost60 and preceding-floor reason. That confirms implementation. It does not turn the preceding repeated encounter grammar into broad exploration or evolving strategy.

**Acceptance required:** a substantive design increment producing multiple context-dependent, costed plans with different consequences, evaluated on ordinary and unseen seeds. Additions should preserve imperfect outcomes and genuine risk. Arbitrary randomized choices, forced victories, and more stat growth would not meet this requirement.

### P2 — one result claim mislabels remaining gold as earnings

Frozen `adventure-app.js:174` constructs the defeat result using `s.gold + ' gold earned'`. `s.gold` is the balance after medical and equipment expenditure, not cumulative earned gold. The original nine-event window cannot reconstruct lifetime earnings reliably. Root has announced changing the wording to “gold remaining.” That is the correct narrow repair; this frozen capture does not contain a whole-party defeat screen, so the defect was found in source rather than observed on that screen.

### P2 — ordinary death recovery exists; unattended fault recovery is incomplete

Real defeat enters a 14-step intermission and begins a genuine new run. My holdout observed 21 such restarts. This must be distinguished from technical recovery. `createHost` catches an authority/persistence exception, sets `fault`, stops stepping, and exposes quarantine. It does not repair a stalled policy or recover a failed process. The health status measures tick liveness; it does not detect the material-progress loops that the original corpus exposed.

Quarantine is preferable to fabricated continuity, and verified restore is useful. However, an unattended service still needs bounded recovery, progress detection, ownership, and failure-injection evidence. Neither the current cohort nor the live clip proves those service properties.

## 3. What the authority and progression evidence actually establish

The new paid bow slot is mechanically real. One saved enum supplies Ranger attack range, proportional damage, preferred firing distance and tactical positioning. It does not stack bonuses into base `Unit.attack`. Physical cell occupancy, walls and bodies still constrain movement and shots. A purchase uses earned resources only at a cleared, actually occupied portal. Medicine has first claim; an unchanged bow costs zero; a fallen Ranger cannot buy merely because floor respite will revive the party. The two-floor dwell and minimum improvement prevent immediate equipment oscillation.

The relic commitment also has actual constraints: an existing useful target, at most eight travel steps and eight extra exit steps, active-trap/body exclusion, one attempt per floor, and a saved twelve-tick deadline. Arrival grants the existing loot; expiry does not. This repairs incidental-only collection without pretending to be broad world exploration. The policy can still overvalue focus gathered immediately before a portal that refills focus, and it does not compare multi-floor resource plans. Those are strategic limitations, not evidence of fabricated rewards.

The cooperative changes address real observed failures: cleared survivors pursue the portal instead of eternally escorting one another; followers can pursue the living Warden; a due legal heal can preserve its patient lane; shared Sentinel warning/strike cadence creates actual approach and exchange turns. The repairs do not grant attacks, teleport, erase enemies, or dictate a winner.

Public map, exit, units, traps, relics, events and new progression records are detached. My explicit mutations of the public projection left the full authority signature unchanged. Corrupt saved gold without a matching checksum was rejected. New-rule public checksums cover full authoritative state plus RNG, while old-rule checksum behavior remains preserved by version branches. The old 0.6/0.7 envelope restrictions prevent silently introducing a newer policy into an old expedition.

I independently checked **49 fixed continuation checkpoints** from the supplied natural legacy/new fixtures, including the declared old-run to rules4 migration boundary. This verifies replay against those recorded goldens, not every possible historical save. The fixture manifest and unchanged historical snapshots remain the provenance boundary.

## 4. Independent holdout, economy reconciliation, and gear counterfactuals

My executable probe is `/workspace/scratch/6b17edb570ac/critic-runtime-v2/probe.cjs`; its results are `probe-results.json`. It ran from `2026-12-04T16:58:11.673Z` to `16:58:40.386Z`, **28.712 seconds wall time**. It imported the final compiled runtime without rebuilding or editing it.

Six new seeds, `runtime-critic-v2-20261204-holdout-0` through `-5`, ran 2,000 primary steps each, plus a separate mirror. The probe observed 112 floor advances, 21 genuine restarts, three paid bow changes, maximum floor17, maximum level38, and maximum material-progress gap14. There were zero observed public/full replay mismatches, illegal one-cell movement violations, living-cell overlaps, invariant failures, or economy-reconciliation failures.

There were 48 exact checkpoint restores; **42 were followed by further stepping**, while six happened at the sample boundary. Economy checks reconciled 11,979 non-restart transitions against actual kill gold, actual removed relics, medicine expenditure, and paid equipment expenditure. Genuine restarts cleared gold. The no-progress key includes run, floor, phase, HP, focus, kills, gold and relics; walking and counter increments do not reset it.

This is accelerated headless evidence, not 70 minutes of wall-clock operation and not a graphics/performance benchmark. Six unseen seeds improve independence from the development corpus, but they are not a broad probability estimate or a guarantee against new pathological loops.

### Same-world gear branches demonstrate consequences, not universal superiority

For each untouched natural pre-purchase fixture, I first performed the genuine paid transition. I then copied its world, actors, resources and RNG into three branches. Each branch retained the same already-paid gold, cleared the explanatory `lastChoice` consistently, held the paid-change floor equal, and varied the mutually exclusive bow. No gold was refunded or added. These branches are **synthetic counterfactual probes**, not additional natural purchases. They stop at a real next-floor transition or defeat.

The table records living HP immediately before departure; it excludes next-floor respite and revival.

| Natural checkpoint / following floor | Tested bow | Real steps to clear | Surviving party HP at departure | Interpretation |
| --- | --- | ---: | --- | --- |
| Seed7, paid recurve, floor8 | Standard | 65 | Vanguard27, Ranger13 | Faster; two survivors |
| Same paid state | Longbow | 85 | Ranger45 | Slower; one survivor |
| Same paid state | Recurve, the natural choice | 85 | Ranger32 | Real consequence, not an improvement on these measures |
| Seed22, paid longbow, floor14 | Standard | 103 | Ranger74, Mystic61 | Slower; more total surviving HP |
| Same paid state | Longbow, the natural choice | 70 | Vanguard6, Ranger75 | Faster; different survival outcome |
| Same paid state | Recurve | 89 | Vanguard32, Ranger35 | A third distinct tradeoff |

All six branches cleared their respective floor. The first floor removed 1,316 actual enemy HP in each branch; the second removed 1,778. The agent does not know the next map when buying, so the recurve result is not by itself a defect demanding a guaranteed better outcome. The valid conclusion is that gear affects real combat and the utility model has **not** been established as a reliable optimizer of clear speed, health, or survival. The builder's record-swap test proves that observations cause a different purchase; it does not establish that the estimate predicts future value.

## 5. Integrity and limits of the 24 × 3,000 development campaigns

I read the raw script and JSON, checked aggregate sums against per-seed records, and compared the frozen campaign source with the final source. The rules4 campaign JSON identifies SHA-256 `40a24cb56a28c08bbb29058d7858b868668ab31b1a7c7d4db4c467a1e58a2aa5`; the archived source has that exact hash. The difference to final source is the disclosed missing/inherited-equipment hardening plus two comments. Valid-state battle formulas and policy were not relabeled as a new measured campaign. I found no fabricated result or source attribution in the final progression report.

The supplied scripts use production runtime steps, preserve all 24 seeds, compare a mirror, restore every300 steps, and check living overlap and movement. They retain failed candidates rather than hiding their long stalls. That is stronger than a showcase seed. The v4 sample contains 72,000 primary steps, 688 advances, 126 defeats/restarts, and a longest measured material gap20. The report accurately identifies 216 continued restores out of240.

The difficulty change remains material. The prior baseline's 27 completed restarts and long stalls cannot be treated as equivalent successful survival. The accepted cadence resolves more actual fights and produces 126 restarts. In v4, completed runs have median455 steps and median terminal depth5; completed floors have median82 steps. At the nominal350 ms interval these correspond to about159 seconds per completed run and28.7 seconds per completed floor, **not measured browser timings**. More resolved fights and shorter runs do not automatically make a better stream.

Mean visited-floor coverage is about34.34% in the v4 JSON. The measurement counts union of occupied hero cells and is not a discovery model. Relic event observations are incomplete: the nine-entry ring can overwrite same-tick events, and a same-floor relic delta misses pickups on a transition tick. The report correctly discloses those limits. Do not recast255 observed loot events as a complete transaction ledger, or211 observed detour completions as independently audited total success.

The same development corpus found and shaped the repairs. Maximum floor17/level38 provides limited deep-run coverage; no difficulty target bands, distributional acceptance criterion, or representative viewer panel is established. My small holdout adds evidence without closing those missing gates.

## 6. Resource growth: distinguish a real limit from an exaggerated emergency

Named RNG keys include floor and run and are never retired. This is structurally unbounded. It is also modest at the measured duration:

| Natural-run evidence | Logical steps per seed | Stored RNG streams | Full serialized save |
| --- | ---: | --- | --- |
| Independent six-seed holdout | 2,000 | 11 initially → 283–312 | 2,964–2,970 B → 11,690–13,336 B |
| Builder 24-seed rules4 cohort | 3,000 | 11 initially → 412–478 | Mean growth14,185 B; maximum final18,379 B |
| Actual v2 final disk checkpoint | Tick728 / floor9 | 116 | 8,117 B on disk; RNG object about3,408 B when compactly serialized |

Two thousand steps represent700 seconds at the nominal interval; three thousand represent1,050 seconds. A simple linear projection from the builder's short observed save-growth slope is about1.17 MB of additional serialized checkpoint data per24 hours. That is an **extrapolation**, not a measured day-long heap increase, and does not establish an overnight memory crisis. Future run-key digit lengths, run cadence and state content can change the slope.

The engineering concern remains: every new-rule public checksum snapshots and traverses the growing RNG record, so serialization/checksum work grows along with retained state. No overnight CPU, heap, disk, recovery-time or long-duration browser measurement exists here. Introduce versioned retirement or bounded stream state and test replay; do not describe this small observed checkpoint growth as equivalent to the immediate, measured GPU texture leak.

## 7. What the rendered experience supports

The actual frames communicate depth, party HP/focus, living opponents, Warden health and marked attack ground. The visible floor changes and recurve label agree with the authoritative diagnostics. No scripted victory or fabricated state response was needed to obtain those events. Fallen companions return through earned portal respite in the real rules, although the UI lacks a dedicated revival/respite explanation and usually announces only the medicine recipient.

The experience remains difficult to assess as satisfying action because this software-rendered capture delivers very few distinct frames. Final diagnostics report a300-frame window with p50 **733.2 ms**, p95 **1,616.7 ms**, and p99 **2,233.2 ms**. The recorded render trace has337 entries;216 of336 adjacent same-run entries jump more than one authority tick, with a maximum jump12. The trace samples the public state observed on frame changes, so it is not a complete attack-by-attack omission ledger. It does establish that a fluent one-tick visual narrative is not preserved in this capture.

A three-warning-beat Sentinel tell spans roughly1.05 seconds of nominal authority time. The recorded p95 frame interval exceeds that whole interval. HUD text, corpses, pose changes and warning footprints therefore cannot be assumed to show every causal beat. The still images reveal genuine tactical states, but the video cannot establish polished contact, response timing or continuous tension at this delivery rate.

**This is Chromium SwiftShader on a cloud host. It does not establish failure or success on the user's MacBook Air M1.** The texture-growth defect is still actionable because resource ownership should not depend on having a faster GPU. A separately controlled native-hardware or representative hardware capture is needed for the actual deployment performance decision.

Compared with the supplied Diablo IV excerpt, the candidate still does not demonstrate comparably continuous action readability and staged threat feedback in its actual delivered footage. The reference clip is too short and differently controlled to decide sustained preference or agent intelligence. Any claim that tests, frame counts, or this reviewer have proven a commercial-quality preference pass would be unsupported.

## 8. Open user goals and required next evidence

| User goal | Independent finding |
| --- | --- |
| Genuine adaptive combat | Substantial local evidence: legal evasion, guards, counters, interruptions and finite healing; broad strategic intelligence unproven |
| Real gear/resource choices | Real and causally consequential; narrow, rare, and not established as reliably beneficial |
| Intelligent exploration | Full-map traversal plus bounded cleared-floor relic pickup; no information discovery or strategic route choice |
| Continuous recovery | Real defeat/restart and verified save restore; GPU leakage, overlay ownership and unattended fault recovery remain open |
| Sustained livestream interest | Four repeating themes and one encounter grammar; no independent audience or sustained preference evidence |
| Commercial-quality integrated experience | Not passed; actual software capture is discontinuous and the overall design scope remains limited |

The next acceptance work should close the measured resource leak and recovery-overlay ownership first, then review a fresh unmodified capture of meaningful tactical/strategic choices and a full real defeat/restart. Broader progression requires new decisions with costs and consequences, not forced novelty. Keep source hashes, capture conditions, synthetic fixtures and natural runs explicitly separated. The integration owner must retain the open verdict until the user's intended outcome is supported by the integrated game.

## Evidence hashes

`critic-runtime-v2/review-evidence.json` contains machine-readable derived metrics and absolute evidence paths. Key hashes:

| Evidence | SHA-256 |
| --- | --- |
| v2 capture receipt | `558db9e685411d6f7cba7d38e794ebc4d20c72522ec3b82c64ff7679e6a201cc` |
| v2 runtime samples | `1b28a9096cbc4f0d290684547445ff8bbdd3be77c7cc18399557c4c712d5a498` |
| v2 full-page WebM | `7c00e60dc19cb7f8d1a9459bed17f9c96ac9d99f5534dbeff78b47e74192d458` |
| v2 native canvas/audio WebM | `1577273f7ccbc261931e3ae546545c13f8977af9ed781abf69b011d52be91001` |
| Rules4 builder campaign JSON | `d3bb651e737bcd7dee9bd899f788e1c41bd037ddb5d3c42348694bffe73c8f7a` |
| Independent probe source | `bb1c4c39f62cc2c50c9da257444f3eea5bd35f3a40264491c3a99fa72826df8a` |
| Independent probe results | `b528d47dd4551d33aedf5264fed773ada1efecfd23441be9f9d307e430e3f90f` |
| Provided Diablo IV six-second clip | `48df69bb8a96c3433864b567b5447a50efe85c4a6239cc1d40b2c438fe1a2a05` |
