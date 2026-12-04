# AI Dungeon gameplay progression — 4 December 2026

Status: implemented and exercised by accelerated headless authority tests. Independent specification and quality review is pending. This report does not establish visual quality, device performance, an overnight soak, or production readiness.

## Scope and authority

The sole gameplay authority remains `games/ai-dungeon/src/index.ts`. The renderer consumes detached snapshots. No remote model, presentation event, forced damage, gifted gold, teleport, or guaranteed win was introduced.

The final source is v0.8.0, new-run rules4, SHA-256 `af27e7b5c7bbbf9fb8bb281c316234ca8b501259032d66cfb8c858a24d76b088`.

Rules3 first repairs observed pursuit and cooperation failures. Rules4 adds one real, paid Ranger equipment slot and one bounded opportunity to collect an existing useful relic. Older expeditions retain their own rules until a genuine new run.

## What was already real, and what the audit found

The initial v0.6 runtime already had physical one-cell movement, occupied-cell pathfinding, wall/body line of sight, three distinct party roles, hostile targeting, interruptible locked attacks, Warden warning footprints, guards, recovery counters, summoned reinforcements, finite Mystic healing focus, real relic rewards, medicine purchases, declining between-floor respite, fallen-companion revival at an earned floor transition, and automatic restart after actual defeat.

The existing level counter increased party damage as kills accumulated. It did not choose a build. Gold could buy medicine, but otherwise accumulated without an equipment decision. Relics paid real rewards on contact; the party had no committed reason to seek them. Four floor themes repeated. These systems supported combat and endurance, but did not constitute broad adaptive progression or world exploration.

The original 24-seed, 3,000-step campaign found three naturally reached long failures. Seed2 at floor11 and seed13 at floor13 repeatedly escorted and blocked one another after the floor was clear. Seed22 in run2/floor8 left a solitary Vanguard repeatedly escaping Sentinel nova without closing for an exchange. The longest material-progress gaps were 1,969, 1,520 and 1,235 steps. Every individual position and replay could remain valid while the expedition made no useful progress.

The baseline also recorded 511 medicine purchases, 30,660 gold spent on medicine, maximum gold 3,057, and 436 floor-transition revivals. Approximately 97.4% of relics remained immediately before observed completed-floor transitions; this preceding-tick measure can miss pickup on the transition tick. The event window exposed only 51 loot events. Mean visited-floor coverage was approximately 36.3%. These are measured limitations, not evidence of sophisticated exploration.

## Rules3: repairs grounded in natural failures

### Shared portal and Warden objectives

With no living foe, each surviving party member pursues the actual portal. The existing planner still owns every physical step and occupied-cell restriction. With defenders gone, followers can pursue the known living Warden instead of repeatedly blocking the leader while following his changing position. A real living actor must still reach the portal after every hostile is defeated.

### Finite healing rendezvous

An urgently wounded patient can spend the due casting turn holding a valid healing lane. This is a local response to a living Mystic who has actual focus, can act on the current cast tick, and has a clear three-cell channel to the selected patient. The proposal grants neither healing nor focus. The ordinary Mystic action must subsequently perform the cast and spend one focus.

The patient does not wait for a fallen, exhausted, distant, blocked or threatened healer. Pending hazards and a legal urgent interruption take priority. Natural candidate saves preserve the previously observed patient–Mystic chase and test that it now reaches a real heal and subsequent combat progress.

### Sentinel contact and shared cadence

A sole living Vanguard adjacent to the sole living Sentinel can retain physical attack contact during the early nova warning and spend the final warning on the existing guard. The real nova still costs HP and may kill him. This bounded policy does not apply while another ally or foe is alive.

General Sentinel approach required a second repair. Rules3/4 use an eight-beat Sentinel strike interval with three warning beats and one real recovery turn. Rules1/2 retain the original six-beat interval. Rupture stays at six and Eclipse at nine. The public warning planner and the actual enemy attack both read the same interval function. This creates ordinary legal approach/heal turns; it does not award an attack or dictate a winner.

The changed contact pattern materially changes difficulty. The accepted v3 candidate had 126 real restarts in the declared cohort versus 27 in the old baseline. This is disclosed as a balance change, even though the prior low restart count partly reflected stalled expeditions.

## Rules4: paid equipment with persistent tradeoffs

One mutually exclusive `RangerBow` enum replaces the idea of a cosmetic equipment counter. The base `Unit.attack` is not modified or stacked. The same profile feeds real attack legality, tactical firing distance, counter positioning and displayed stats.

| Bow | Actual attack reach | Damage scale | Preferred firing distance |
| --- | ---: | ---: | ---: |
| Standard | 4 cells | 100% | 3 cells |
| Longbow | 5 cells | 82% | 4 cells |
| Recurve | 3 cells | 118% | 2 cells |

Actual arrow damage before an existing Warden seal or recovery multiplier is `floor((baseAttack + 2 × (level − 1)) × scale / 100)`. At level 41 with Ranger base attack 15, these profiles deal 95, 77 and 112 respectively. The proportional cost therefore remains meaningful as levels rise. Walls and living bodies still block shots.

The living Ranger records at most one best clear firing opportunity per real decision turn: within three cells, exactly four, or exactly five. A fourth counter records adjacent hostile pressure. Each counter saturates at 65,535. These are a bounded battle record, not model training or broad learning.

At the actually earned portal, medicine reserves its existing 60 gold first. The equipment planner then evaluates the just-completed floor's battle record; it does not inspect the next floor's map. A change costs another 60 earned gold. An unchanged bow costs 0. The Ranger must have survived the cleared floor, even if existing respite subsequently revives fallen companions. A recent paid change must remain for at least two floor numbers, and fewer than four observed opportunities cannot justify a purchase.

For close, four-cell, five-cell and melee-pressure counts `C`, `F`, `D`, `P`, deterministic estimated utilities are:

- Standard: `100 × (C + F)`.
- Longbow: `82 × (C + F + D) + 20 × P`.
- Recurve: `max(0, 118 × C − 20 × P)`.

The current bow wins an exact tie. A change requires at least the greater of 40 utility points or 12% of the current bow's estimate. These estimates project recent opportunities; they do not prove the chosen bow will be optimal on an unseen floor. The minimum improvement was deliberately retained after the cohort showed few purchases.

Gear, the most recent choice and the paid-change floor persist through normal floor transitions and earned companion revival. The current floor's battle counters reset at a new floor. A genuinely lost expedition starts a new run with standard gear, empty memory and no prior choice. The transaction executes once at the portal and is part of the replayed authority state.

### Natural equipment evidence

Both alternatives were chosen without editing authority state:

| Natural checkpoint | Paid result | Observed preceding-floor record | Public resulting profile |
| --- | --- | --- | --- |
| Seed `gauntlet-corpus-v1-7`, step 557, run 1 / floor 8 | Recurve, 60 gold | 22 close, 0 four-cell, 1 five-cell, 1 pressure | 48 damage, 3-cell reach |
| Seed `gauntlet-corpus-v1-22`, step 1088, run 1 / floor 14 | Longbow, 60 gold | 13 close, 16 four-cell, 12 five-cell, 1 pressure | 58 damage, 5-cell reach |

Untouched saves one step before each purchase are fixtures. Each real transition spends 120 gold in these cases: 60 medicine plus 60 equipment. A separate counterfactual test swaps only the two real battle records while retaining the same checkpoint's map, actors and resources. The resulting real purchase switches to the other bow and still pays the actual cost. This establishes causal use of the record; it is not presented as another naturally observed run.

## Rules4: a bounded useful relic objective

When no living foe remains, a living collector can commit to one existing nearby relic if it addresses at least 12 missing HP, a living Mystic with at most 2 focus, or a gold reserve below 120. The candidate must have a legal route of at most 8 steps and add at most 8 steps over the direct exit route. Active traps and living bodies block the collector's path. A deterministic benefit-minus-travel score selects among eligible opportunities.

The commitment saves its actor, target, reason and exact 12-tick deadline. There is at most one attempt per floor. Other heroes continue toward the portal; its transition waits while the commitment remains active. Death, new live combat, an unavailable route, a missing target or the deadline can end the attempt. It never renews indefinitely.

The collector moves through the ordinary one-cell authority path and must occupy the actual relic tile. Only the existing contact resolution pays 35 gold, up to 18 HP to that collector and one focus to a living Mystic. A restored active goal does not pay again. Tests cover real pickup, expiry without reward, blocked hazards, attempted repetition and a naturally saved active goal.

## Save, projection and replay contract

The outer save supports versions 0.5, 0.6, 0.7 and 0.8. Rules1 are represented by the historical omitted `rulesVersion`; rules2/3/4 are explicit. An older outer envelope cannot impersonate a newer rule set. Normal restore verifies the full payload checksum and retains the old in-run rules. New serialization uses the current envelope without rewriting the old state payload. A genuine subsequent new run selects rules4.

Old rules1/2/3 retain their previous public checksum expression. Fixed v0.6 and v0.7 fixtures retain their original public checksums, full save signatures and behavior throughout their old run. The natural v3 checkpoint at tick 427 reaches a real new run 46 continuation steps later; its legacy goldens stop at step 45, and the test explicitly checks migration at 46. No old post-restart behavior is silently claimed as preserved.

Rules4 adds an optional `progression` state block with schemaVersion 1, the equipment enum, paid-change floor, four bounded counters, last choice, one-attempt count and nullable relic commitment. Validation checks known enums, bounded counters and attempts, exact choice cost, live goal ownership, an existing walkable target and deadline. Rules4 also validates finite safe resource/attack fields, party ownership and living-cell exclusivity. Older states cannot carry a rules4 progression block. Pure gear helpers separately reject inherited enum keys and missing equipment records.

For rules4, the public checksum covers the full authoritative state, seed and RNG snapshot, including map, exit, level, phase, objectives and progression. For every rules version, map and exit are now detached copies, like the other projected collections. Mutating a render snapshot does not mutate authority. This copy repair does not change the legacy checksum payload.

Public `progression` exists only under rules4. It exposes equipment, the exact current `rangerProfile` (`range`, `attackDamage`, `damageScalePercent`), the last paid or retained choice with a trusted human-readable reason, current clear/relic/portal objective, and the bounded battle record. The private save additionally retains validation and timing fields.

## Measured campaigns

Each row is 24 seeds × 3,000 real primary steps, a separate mirrored runtime, and 240 checkpoint restores. Of those restores, 216 were followed by more mirrored stepping; the last restore in each seed occurred at the sample boundary. Every row had zero observed public/full replay divergence, living-body overlap or movement beyond one cell outside a real floor/run transition. Those integrity passes did not excuse the stalled candidates.

Material progress means a change to HP, focus, gold, kills, relics, floor, run or phase. Walking alone does not reset the no-progress interval. A 200-step threshold was used to preserve candidate stall checkpoints.

| Candidate | Primary steps | Floor advances | Restarts | Seeds with a gap over 200 steps | Longest gap | Wall seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original v0.6 | 72,000 | 635 | 27 | 3 | 1,969 | 83.883 |
| First v3 candidate | 72,000 | 624 | 25 | 5 | 1,864 | 192.923 |
| Heal coordination candidate | 72,000 | 682 | 22 | 4 | 1,546 | 163.624 |
| Accepted shared-cadence v3 | 72,000 | 705 | 126 | 0 | 18 | 82.008 |
| Rules4 equipment and opportunity | 72,000 | 688 | 126 | 0 | 20 | 113.685 |

The rules4 cohort reached maximum floor 17 and level 38. It observed 5 equipment purchases: 1 longbow, 4 recurve, 0 return-to-standard purchases, 300 equipment gold in total. Of 688 portal decisions, 571 retained equipment for insufficient estimated gain, 78 skipped for a fallen Ranger, 29 lacked gold, 5 retained a recent purchase and 5 bought a different bow. The cohort observed 556 medicine purchases costing 33,360 gold.

It observed 215 relic-commitment starts, 211 completion events and 3 abandonment events; one start was not matched to a completion or abandonment within the observed window. The nine-entry event window exposed 255 loot events, including incidental pickups. Event-ring counts are observations, not a complete durable transaction ledger; same-tick overwritten events are not recoverable from it. The simple same-floor relic-array delta undercounts collection on a transition tick and is not used as the total-loot claim.

The v3 campaign source SHA-256 was `dfebe937448d09a1194c91b1e8fd51a1364f3246ae6d7ce4e5af15ee9d260129`. The v4 campaign source SHA-256 was `40a24cb56a28c08bbb29058d7858b868668ab31b1a7c7d4db4c467a1e58a2aa5`. After that campaign, the final source only hardened the pure gear helpers against missing/inherited enum input and corrected two comments. The valid-state policy, balance formulas and behavior did not change. The final source was built, all affected checks passed, and natural fixtures were regenerated against it. The measured campaign is attributed to its actual frozen source, not mislabeled as a different hash.

Raw baseline and candidate data, scripts and frozen source/runtime snapshots are under `/workspace/scratch/6b17edb570ac/progression-audit/`, with final v4 raw data in `equipment/campaign.json`. These are accelerated headless runs lasting the measured seconds, not wall-clock day-long operation or browser recordings.

## Tests and held UI evidence

`npm run build` passed. The combined six authority test files passed 85/85 in 18.072 seconds. Four additional natural/counterfactual regression cases were then added; the updated equipment/opportunity file passed 23/23 in 0.664 seconds. This covers 89 distinct affected checks across those executions. No failing test was rerun merely to obtain a pass; observed failures prompted the documented repairs.

The six authority files are `dungeon-core`, `dungeon-warden-seal`, `dungeon-warden-expedition-pressure-m1`, `dungeon-oathguard`, `dungeon-progression-recovery` and `dungeon-equipment-opportunity` under `tests/foundation/`. The last two contain the new regressions. Historical timing fixtures explicitly select rules2. `tests/fixtures/dungeon-progression/manifest.json` records the checkpoint provenance and fixed legacy/new continuations.

Final new fixtures:

- `v4-natural-relic-active.json`: seed7, step156, run1/floor2, an actual active saved commitment that reaches pickup five steps later.
- `v4-natural-recurve-before-portal.json`: seed7, step556, run1/floor7.
- `v4-natural-longbow-before-portal.json`: seed22, step1087, run1/floor13.

The held UI files `/workspace/scratch/6b17edb570ac/progression-audit/v4-ui-fixtures/recurve.json` and `longbow.json` contain both `.snapshot` and a complete `.save` immediately after the natural paid outcome. They can support a labeled restored-checkpoint capture. They are not evidence of continuous browser footage from floor1.

## Remaining limits and review ownership

Equipment changes are rare: 5 across 688 clears in this sample. One Ranger slot and three bows are narrow build breadth. The threshold was not lowered to manufacture frequent novelty. Broader build variety and entertainment cadence remain unresolved and require a separate design decision after independent review.

The world still repeats four themes. Relic selection is a bounded local opportunity on a cleared floor, not strategic open-world exploration. The agent uses deterministic policies and a recent battle record; it does not learn arbitrary tactics across runs. A gold hoard can still grow, and level scaling remains unbounded. Named RNG stream history grows with floor/run keys: the v4 cohort reached 478 stored streams and an 18,379-byte maximum final checkpoint. This implementation does not establish indefinitely bounded save growth. The nine-event window is not a durable transaction audit.

The new cadence alters difficulty and had 126 real defeats/restarts in the declared sample. Zero observed long stalls across these seeds is bounded evidence, not a guarantee for every seed, depth or sustained lifetime. Independent runtime/progression review, presentation verification, and any production-readiness verdict belong to separate reviewers and the root task owner; this implementation report does not approve its own changes.

## Named-suite fixture follow-up

The root's first full named-suite run reported 509 passes and three failures out of 512. Investigation localized all three to historical or invalid test setups; gameplay source and presentation source were not changed.

`dungeon-m1-warden-threat-orbit.test.cjs` implicitly selected whatever gameplay rules a fresh run currently used, while its camera assertions concerned an original thirteen-cell warning. The frozen v0.6 runtime and the final runtime with explicit rules2 both reach precisely tick 94, floor 1, thirteen cross cells, checksum `d1061315`, Warden position (12,4), and an `IMPROVED` optical result. Fresh rules4 instead reaches a different sixteen-cell cross at tick 52, for which that historical optical planner returns `UNCHANGED`. The fixture now explicitly chooses rules2 before stepping and asserts the original tick, cell count and checksum. All gain, danger-fit, body-size, purity and director assertions remain intact.

`dungeon-portal-continuity.test.cjs` placed Ranger on the live Warden's occupied exit tile. The new state validator correctly rejected this illegal overlap. The replacement setup leaves a living Warden as the last foe in a legal three-cell firing lane and puts the living Ranger on the actual portal. An adjacent foe was unsuitable because Ranger correctly kites away, leaving no portal occupant to test. The completed fixture verifies legal state before and after stepping, exact restore equality, both actors still alive, Ranger still occupying the portal, and no floor advance. The separate empty-portal case also validates its state and absence of a living portal occupant. No occupancy checks were bypassed or assertions relaxed.

The two impacted files passed all 8 tests in 6.905 seconds, including the existing 2,500-step actual campaign. `git diff --check` passed. Runtime SHA-256 remains `af27e7b5c7bbbf9fb8bb281c316234ca8b501259032d66cfb8c858a24d76b088`. A complete named-suite rerun remains the root's integration gate; the impacted-file pass is not reported as a full-suite pass.
