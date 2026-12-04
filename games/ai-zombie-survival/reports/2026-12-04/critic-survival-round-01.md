# Independent survival review of the second integrated capture

**Verdict: FAIL on sustained survival decision-making and visible interaction. Commercial parity is UNVERIFIED.** The recording contains a real rescue and supply economy. Two reproducible decisions still make survivors waste time or lose health, and the camera hides a consequential encounter. This review covers the pre-fix version only.

## Recorded play

The 1280 × 720 recording is 122.56 seconds, encoded at 25 fps. The live HUD covers ticks 22–3058, up to 101.93 simulation seconds, and reported 5–11 fps in the sampled portion. All six people are alive in the final sample. The separate seed replay reaches full party loss at 293.70 simulation seconds. The video does not show that loss.

I inspected frame-001.png, decoded the full recording for a 21-frame overview, and inspected a second sequence sampled every two seconds during the obstructed encounter. These observations describe sampled moving footage. I did not run another browser or treat headless output as motion. The camera was explicitly set to follow Mara. The video and the capture clock have a startup offset of roughly three seconds, varying with screenshot completion. Times labeled “video” below are direct media timestamps. Times labeled “sim” come from event records.

| Evidence | Observation | Result |
| --- | --- | --- |
| Video 00:07–00:18 | The followed figure crosses a marked street and turns toward infected on the far side. The exterior maintains usable orientation at this point. | Crossing and facing changes are visible. |
| Video 00:43–00:57 | At 00:43 figures share an enclosed space. At sampled frames 00:45, 00:47, 00:49, 00:51, 00:53 and 00:55, walls obscure the followed character. At 00:57 the nearby figures reappear. The recovery snapshots spanning this crisis show Mara at 100, 76.9 and 33.8 HP, while still escorting c-0. | FAIL. The camera hides the danger and her response. |
| Video 01:12–01:16 | Two people advance together along the edge of the courtyard and toward the shelter. The group reaches shelter. The specific people and rescue credit are established by the matched state. | Escort movement is visible. |
| Sim 64.90 and 67.87 | Imani closes to 0.943 world units of Mara. Imani spends one of her two carried doses, Mara goes from 33.82 to 60.82 HP, and Imani’s bond to Mara rises from 81 to 89. At 67.87 Mara completes the second rescue and the shelter upgrades. | PASS on actual aid and resource payment. The specific treatment gesture and the civilian’s identity cannot be reliably recognized in this recording. |
| Final available recovery event ID 264 | The browser samples together contain every event ID from 1–264, including 148 shots, 70 kills, 6 collections, 5 deposits, 2 rescues and 1 assist. One initial snapshot is absent and persisted snapshots lag the live HUD. | Meaningful actions actually ran. These counts end at the last persisted snapshot, tick 2924. |

The raw source fingerprint changed during the capture. The independent replay of seed 2026, six people and 180 infected matches all 18 unique persisted browser snapshots in every survivor field, resources, score, shelter, session and event sequence at absolute numeric tolerance 1e−8. The SHA-256 of the actual video is 4c740686123f57b208f270e4ffa2df2a7abe3084da2f719f5808790227f37d56. The initial and ending capture hashes are recorded in capture-validation.json. Frame-level claims apply only to that video.

## Blocking findings

1. **P1. A carrier cannot unload a full store or choose another job.** In a controlled state, seed 473, one person, no infected, shelter at its initial 80-material capacity, Mara starts with 6 materials. Across 300 seconds she takes food and water, yet performs zero collections or deposits and keeps the same six materials throughout. She remains at the exact shelter center telling the viewer she is delivering. A naturally initialized, 900-second seed 177 also shows Mara and Ada spending 49 consecutive seconds apiece on this plan while food storage is full. The 300-second controlled state starts with 79 water units in legal caches, so there is other work. Change the excess-cargo policy and explore a pending delivery, exchange, or local stockpile. Recheck the full-material case and an organically saturated store.

2. **P1. The plan accepts fractional water that the action cannot consume.** Seed 842 starts with a rescued civilian, 0.8 stored water, 50 units in unsearched caches and a thirsty solo survivor at home. From sampled seconds 1 through 60 the survivor continuously tries to drink at (0,0), completes zero drinks, reaches maximum thirst and loses 42.48 HP. The normal civilian water drain eventually clears the fractional remainder. Her first later health recovery consumes medicine. The decision checks for a positive stock, while taking a ration requires one whole unit. Recheck 0.0, 0.2, 0.8, 1.0 and a concurrent last-ration claimant.

3. **P1. The refuge has visible walls that simulation routes ignore.** The ordinary building entrance test passes in this campaign. Across seven cases, all 202 entries and 201 exits crossed the south doorway within 0.8 units of its center. The refuge is a separate collider exception. In the capture-matched 3058-tick replay, 17 of 28 refuge crossings go through the three sides occupied by visible walls in the cutaway model. Mara exits the east side at sim 2.47, re-enters through the north wall at sim 18.57, and crosses that wall again at sim 21.17 and 21.27. The physics treats the whole refuge as an open courtyard. The cutaway renderer draws its left, right and back walls. These counts concern model geometry and simulated paths. The sampled footage does not establish that all 17 crossings were visible at their exact crossing frame.

4. **P1. The hero camera obscures the critical encounter.** At the timestamps above, the HUD communicates an escape while the image shows a nearly featureless wall. Six consecutive two-second samples hide the subject, including the period in which she is damaged. Validate camera-to-subject visibility and the actual treatment/rescue at the same encounter after the fix.

## Independent campaign

These seven predeclared cases executed 3,300 simulation seconds in 35.587 measured wall seconds on the shared cloud host. Measurements exclude graphics. This is a selected adversarial matrix with two counterexamples and five fresh starts. It is not a distribution estimate.

| Case | Seed | People / infected | Sim s / wall s | Environment and outcome |
| --- | ---: | ---: | ---: | --- |
| Full store | 473 | 1 / 0 | 300 / 0.296 | Full materials with six in hand. Zero deposits and zero new collections. |
| Fractional water | 842 | 1 / 0 | 300 / 0.297 | A single rescued civilian consumes fractional stock. The thirsty actor loses 42.48 HP during the stationary attempt. |
| Peaceful | 177 | 6 / 0 | 900 / 5.947 | All six live. 48 collections, 60 deposits including partial transfers, 3 rescues. Natural storage-capacity stalls occur. |
| Scarce | 815 | 6 / 12 | 600 / 5.346 | Starts in storm with 2 food, 2 water and no stored ammo or medicine. Six live, 44 collections, 39 deposits and 2 rescues. |
| Sparse | 9028 | 3 / 38 | 600 / 3.374 | Starts in fog. Three live, 28 collections, 25 deposits and 1 rescue. |
| Recorded seed | 2026 | 6 / 180 | 300 / 8.579 | Default supplies. First party lost at 293.70 s. Thirteen collections and deposits, two rescues. |
| Dense, scarce | 511 | 8 / 256 | 300 / 11.748 | Starts in rain with 6 food, 5 water, 1 medicine and 10 stored rounds. Two successor groups arrive. Two members of the third party are alive at 300 s. |

## Behavioral assessment

| Property | Result and boundary |
| --- | --- |
| Local information | PASS for the paired side-wall probe. A nearby occluded infected, the infected’s line of sight to the survivor, and interior loot are hidden. Moving the unseen infected and depleting a hidden cache leaves the survivor decision and observed lists unchanged. Moving the survivor inside the same room reveals the one infected and both caches, and the infected detects the survivor. Exhaustive freedom from omniscience is UNVERIFIED. |
| Scarcity and resource payment | PASS for the checked transfers and consequences. On capture seed 2026, total ammo goes from 283 to 48 after 235 shots. In seed 511, total ammo goes from 241 to 66 after 319 shots and two explicitly provisioned eight-person arrivals with 72 rounds each. No negative shell balance is needed to explain those totals. The fractional-water and full-store policies FAIL. |
| Personal needs | PASS for dose consumption, changing thirst, exhaustion and health loss in the named runs. The response to inaccessible fractional stock FAILS. |
| Roles, personality and relationships | Medic aid and an increased bond PASS in the recorded incident. Roles take different work in the campaign. The recording offers too few like-for-like social choices to establish personality or relationship variety as a player-visible feature. That remains UNVERIFIED. |
| Same-world succession | PASS in both dense transitions at ticks 3338→3339 and 6222→6223. New IDs and explicit personal supplies arrive while the same footprints, 581 total remaining cache units, shelter stocks, barrier HP, accumulated time and earlier bodies persist. The scene is not in the 122.56-second clip. |
| Ambient population | A quiet 900-second run generates zero infected. The dense case has two groups of six, at 113.17 and 208.70 s, leaving 116 of the finite 128 reserve. The production branch requires a new cluster of four recent audible shots near a boundary; passage of time alone cannot call the spawner. Each individual shot preceding both dense arrivals was not archived by this campaign. |
| Sustained autonomous progress | FAIL. The full-store case stalls the survivor’s productive work for the entire 300 s. Fractional water reproduces a distinct 59-second stationary interval. Nominal positive results do not clear these failures. |

## Commercial comparison

**A** was the actual project recording. **B1** was the publisher's State of Decay 2: Juggernaut Edition gameplay trailer, decoded samples at 01:06–01:08 and 01:08.5–01:09.5. During the shoulder shot the foreground actor, advancing infected and fence remain identifiable as the infected reacts. In the adjoining interior shot, the wall and doorway frame a legible approach. At A 00:45–00:55, the obstruction hides the lead character and the cause of the damage. B1 wins on legibility of the encounter. The shots differ in camera, scene and capture platform, and the trailer includes cuts.

**B2** was the continuous official PS4 E3 demonstration of The Last of Us Part II, source 04:07–04:23, sampled each second. A character waits at the trunk, rounds its end, crosses water and enters vegetation without the camera losing the changing line of travel. At A 01:12–01:16 two figures move in a common direction near a shelter barrier, but their relationship and treatment are difficult to infer visually. B2 is a blocking and movement comparison. Commercial human-play footage cannot establish either commercial game's autonomous perception, inventory policy or choice of whom to help. AI equivalence, commercial quality, target-hardware performance, and blind preference remain UNVERIFIED. This reviewer knew the game identities.

Sources are the publisher video files and provenance recorded in reference-research/motion-reference-notes.md. [State of Decay 2 gameplay](https://video.akamai.steamstatic.com/store_trailers/256775067/movie_max.mp4) · [Sony’s continuous E3 demonstration](https://vulcan.dl.playstation.net/img/rnd/202011/1217/3p9dLrL4kIhyz30HgKprA4Ry.mp4).

## Reproduction and provenance

Run the program field of reproduction.json through Node in ES-module mode from games/ai-zombie-survival. Each case JSON records its exact initial inputs, production module hashes, end checksum, wall time, weather residence, actions, samples and full stored inventory. capture-validation.json contains the detailed correspondence, wall crossings and aid evidence. All cases started from Git HEAD 47263f7a5d0e370015f1b53790e368093b51aa1d with uncommitted changes. The combined fingerprint of the nine loaded production modules is 56a8290e7ba88e5520cc60c9b6ab30f01d4653da40a9a4f415cf7a02f1d25bab. No game source was edited by this reviewer.

**Acceptance remains open.** Repeat both targeted failures, instrument all rendered refuge boundaries, and capture the same naturally occurring rescue and injury with continuously legible actors in a stable build. Content progression, cross-campaign social diversity and commercial-autonomy equivalence require more evidence.

