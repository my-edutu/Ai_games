# Independent survival retest of the staging revision

**Both previously reported survival stalls pass. The build still fails pre-cache v4 recovery, truthful shortage reporting and rain collection at capacity.** This review exercised frozen production rules. I made no game changes and have not evaluated new rendered footage.

## Repeated failures from the preceding review

| Probe | Earlier failure | Current outcome |
| --- | --- | --- |
| Seed 473, one survivor, zero infected, main materials at 80, six materials in hand, 300 simulated seconds | The survivor held six materials for all 300 seconds and completed zero collections and deposits. | **PASS.** At tick 1 all six moved to the physical material cache at (0, 3.2). The survivor moved more than 0.5 units from the starting position by 0.20 s, made 10 collections, completed nine deposits and two rescues. At the end, the cache still contained six and the main store contained 70. The upgrade consumed 10 materials. Across main, stage, packs, all caches and personal inventory, district materials went from 233 to 223. |
| Seed 842, one survivor at home, thirst 99, one rescued civilian, 0.8 stored water, 50 units in unseen caches, 300 s | The survivor repeatedly tried to drink for 59 s at shelter and lost 42.48 HP in that interval. | **PASS.** The survivor traveled more than 0.5 units by 0.233 s, collected water at 9.20 s, drank at 10.40 s and first deposited at 18.07 s. Minimum health in the first minute was 92.56. Across 300 s the survivor completed seven drinks, nine collections and nine deposits. Total water went from 50.8 to 39.0. Seven drinks and 4.8 of civilian water account for the difference. |
| Unmodified seed 177, six survivors, zero infected, 900 s | Mara and Ada each stalled for 49 consecutive seconds on full food storage. | **PASS for this seed and duration.** None of the six had a stationary work interval of 12 seconds. They remained alive, made 39 collections and 36 deposits, and rescued two people. At 273.10 s one delivery put 2.75 food into its visible-state cache, still present at the end. |

The stop detector sampled once per second. It required the same actor, action, plan, target and cargo type while the actor stayed within 0.3 world units for at least 12 seconds. This directly repeats the preceding criterion.

## Contended ration tests

Two thirsty actors began a controlled four-second production run at shelter. All eight cases used seed 842. Personal inventory was initially empty unless stated. Survivors hold an intake action for 36 ticks before payment.

| Main water | Staged water | Additional personal water | Completed drinks | Observed behavior |
| ---: | ---: | ---: | ---: | --- |
| 0 | 0 | 0 | 0 | Both explored immediately. |
| 0.2 | 0 | 0 | 0 | Both explored immediately and retained 0.2. |
| 0.8 | 0 | 0 | 0 | Both explored immediately and retained 0.8. |
| 1.0 | 0 | 0 | 1 | One claimant consumed the ration on tick 36. The other aborted the unfunded action and moved on tick 37. |
| 1.2 | 0 | 0 | 1 | One drink completed and 0.2 remained. |
| 0.4 | 0.6 | 0 | 1 | The claimant combined the two sources. Both searched from tick 37. |
| 0.5 | 1.5 | 0 | 2 | Each survivor consumed one unit on tick 36. |
| 0.3 | 0.4 | 0.3 for one survivor | 1 | The person with the personal share drank. The other explored immediately. The final staged remainder was within 5.6 × 10⁻¹⁷ of zero. |

## Stock and settlement outcomes

The independent observer accounted for main shelves, staged supplies, every remaining map cache, carried cargo, personal rations and personal ammunition. It recorded actual consumption, harvest input and construction on every tick, and compared the total for each of the six resource kinds every simulated second. The 1,532 simulated seconds across the three sustained scenarios and eight contention cases took 4.381 measured seconds on this shared cloud host. The largest unexplained balance was 7.11 × 10⁻¹⁴. These runs contained no combat, chapter change or external supply drops.

In seed 177, the refuge upgraded at 360.0, 720.0 and 894.53 s and spent 30 materials. Rescue events occurred at 135.8 and 894.53 s. Five rain harvests added a measured total of 15 water. Residents consumed 10.8 water and 6.75 food in addition to the survivors’ 93 drinks and 57 meals. Total district water ended at 74.2 after beginning at 163. Total food went from 237 to 173.25. This seed ended shortly after its second rescue and before a subsequent garden production interval.

## Remaining production-rule failures

1. **P1. The existing v4 world is lost on upgrade.** The preceding candidate saved schema 2, version 4, to the same browser recovery key. A valid v4 shape from before staging lacks the world cache array and the two newly introduced personal shelter-memory fields. The current validation returns six shelter-memory errors and a staging error for an otherwise ordinary six-person seed 2026 state. Direct stepping throws a TypeError while mapping the missing array. The normal web recovery guard requires zero validation errors, so it leaves a new world active. This demonstrates the validator and step failures and establishes the browser choice from the restore branch. I did not claim an observed browser reload. Recheck an actual previous v4 save through normal reload once normalization is present. v3 was outside this retest.

2. **P2. A stocked settlement emits a zero-supply warning.** Seed 88 enters tick 900 with empty main food and water, and 20 units of each in valid staged caches. The initial state passes validation. On the next tick the system reports resource-low at zero and switches to scavenge-risk. All 40 units remain available to the inventory policy. The warning and settlement pattern read only the main shelves. Compare the total usable main and staged stock for each need.

3. **P2. Rain bypasses main storage capacity and overstates actual yield.** Seed 2, a level-two shelter with 110 stored water, two rescued people and no infected, receives rain on tick 900. After normal 0.8 civilian consumption and the reported three-unit harvest, 112.2 sits in the main stock despite its 110-unit capacity. The stage remains empty. In a second validated state with the effective 120-water cap already full, civilian consumption creates 0.8 of space. The system tops up to 120 and reports receiving three units. Its actual harvest input is 0.8, an overstatement of 2.2. Distinguish water caught, staged or spilled, and report what entered stock.

This was a simulation and compatibility recheck. Visible refuge geometry, the hero camera, readable gestures and commercial-quality autonomy are still **UNVERIFIED for the new visual candidate**. Previous visual failures remain attached to their recorded build.

## Evidence and reproduction

The cases were run from games/ai-zombie-survival at Git HEAD 47263f7a5d0e370015f1b53790e368093b51aa1d with uncommitted changes. The exact ten-module production fingerprint was 4df20f9a340f2a5967f9f23c84729d828c96f5fc0eecf72398f209229ce80cc8. The individual simulation.js SHA-256 was 069780aa985f369267af5862110bafcb083b87681699805961a375b033fa3d34. Source and module hashes are stored in each original-case JSON.

reproduction.json contains the preceding reviewer’s unchanged cases with staged supplies added to its inventory sums. capacity.json, fraction.json and peace.json are its results. independent-probes.json contains runnable ES modules for the independently implemented stock ledger and compatibility, warning, and harvest probes. inventory-ledger.json contains the case-by-case component balances, event timings and two-person decision sequences. edge-probes.json records validation, error, events, amounts and capacity for each counterexample. Run each program field through Node in ES-module mode from the game directory. No target-hardware, footage, blind preference or commercial parity claim follows from these timings.

