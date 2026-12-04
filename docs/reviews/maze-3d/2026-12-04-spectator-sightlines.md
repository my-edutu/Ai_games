# Spectator sightline correction — candidate awaiting rendered review

## Observed failure

The independent round-five review (`f7735dd56b23c70140c81e17de35efc6d9afbffe5b544ddcf724b1dea88ef6cd`) found Pip visible at video PTS86.16, not discernible behind the passage architecture at86.64–89.52, and visible again at89.92. It also found the subline “The expedition is complete” at98.48–99.44 before Pip reached the exit ring at99.92. This evidence came from the actual110.640-second silent partial of local checkpoint `d9ca2f687addd391b20dccd5b13fdcba44ebbb49`, equivalent tree to remote `7cbfaf67976bb26f5e6ba1156c7f74c8c34699f4`. The recording crashed after its first restart; it is not a completed reliability run.

The earlier camera checked projected body bounds. A body can satisfy those bounds while a wall completely obscures it. Lowering some parapets and changing room decoration did not resolve this failure.

## Candidate change and its limits

The camera now checks the already disclosed solid wall spans, blocked-cell masses and individual doorway posts/lintels against three torso sightlines. It increases its elevation around a fixed bearing while retaining its target distance, then returns gradually to the normal elevation after the obstruction clears. The allowed pitch is about30–65degrees. It anticipates only the next point on the witnessed movement path already being rendered. It does not read a private route, undiscovered exit, future guardian state or generation seed.

These are conservative architectural bounds, not a claim to model every visual obstruction. Cover plants remain visible and can conceal Pip naturally. The doorway is represented by separate posts and a lintel so its actual opening remains open to the camera. The bounds are cached with the public geometry, use no new GPU resource, and are cleared on rebuild/disposal. If the bounded angle cannot clear the sampled body, diagnostic `clearanceLimited` remains true. `explorerStructuralSightlineBlocked` describes this approximation, not a visual-quality verdict.

The camera uses the upcoming witnessed point to begin the rise before Pip disappears. A last-draw clearance correction protects a slow renderer from spending multiple visible frames catching up behind a wall. Its perceived motion, composition, portrait framing and interaction readability still require actual recordings and independent criticism. A successful geometry check cannot approve the cinematic experience.

The UI action line now uses the same `resultPending` state as the objective and result presentation. Result arrival waits for the actual movement endpoint and a stance offset within0.05world units; it no longer uses a98percent route threshold. The pending line says “Approaching the way out.”

## Verification so far

Eight focused motion/contact tests pass. The added regression builds the real public snapshot at default run tick69/cell107, tests the old sightline against actual transformed world triangles, and finds the glazed-wall obstruction. The raised candidate clears those actual triangles independently of the architectural-bound calculation. The same check confirms that the opened bridge threshold is not incorrectly treated as a solid doorway, and the public snapshot remains byte-for-byte unchanged.

This does not establish visual closure, long-run reliability, target-GPU frame pacing, sound quality, or commercial preference. The next ordinary autonomous recording is the required rendered evidence. No benchmark has been lowered and no earlier rejection is superseded by these tests.
