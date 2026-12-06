# Spectator sightline correction — scoped rendered improvement, commercial target unmet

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

These tests do not establish visual closure, long-run reliability, target-GPU frame pacing, sound quality, or commercial preference. No benchmark has been lowered and no earlier rejection is superseded by these tests.

## Round-six ordinary recording and independent verdict

The actual ordinary run used commit `68d53c1aa0de0487ba9b05ca5e72bae7c172d816`, tree `8aa501589da1b789d454c8376fbe01413e3755ca`, and frozen capture helper `beeb7b59febf25330e20281359d482f9fa390ac0133b2f9e87ae514599965008`. Its silent full-page original is 152.400 seconds, 18,484,549 bytes, SHA-256 `88d6e35896e507ef309de4b9035236cf15e9dec938f96e5076c7668a599b5692`. The original manifest and recordings remain unchanged under `artifacts/maze-adventure/round-6-sightlines/` and in their returned original-archive receipts.

A fresh critic locked an A/B preference before receiving the source mapping. The revised camera (B) kept Pip identifiable through the passage where the earlier version (A) hid him. The locked review SHA-256 is `83d40d965fe43d103cf37ea336f2322f4b19410a6ff38b7dec138795a98c2e2c`. This is a specific passage-clarity improvement, not a global visibility or cinematic-motion pass. The broader review still found Pip obscured by a foreground gauge and vegetation in cover, a cropped guardian, weak physical cause and effect, repeated architecture, empty floors, and inadequate material specificity. The commercial reference was preferred; its recognizable promotional excerpt and unmatched scene/cadence prevent a strict blind full-experience comparison.

The manifest contains one actual escape at tick 79, one natural restart, and no recorded crash/page error in this bounded capture. Native media independently decodes completely. Render counters nevertheless show about 1.75 rendered frames per second in SwiftShader; neither nominal video FPS nor the completed recording qualifies animation, target hardware, audio listening, or endurance. Both earlier native renderer crashes remain unresolved.

## Remaining premature caption corrected after round six

The round-six recording still showed the generic controller caption “Escape achieved. The next maze begins soon.” before visible arrival, even though the objective and action line were pending correctly. The generic caption path bypassed `resultPending`. The subsequent one-line app change applies the same physical-arrival gate to that path, without changing authority, event generation, the renderer, or audio.

A focused native 1280×720 replay delivered the unmodified final two public controller frames (ticks 78/79) from the actual default autonomous run using normal application RAF and the normal 1100 ms presentation duration. This is isolated presentation evidence, not an ordinary autonomous solving run. Its original silent recording is 2,000,010 bytes, SHA-256 `13fbc73c4f47c488e29865d405b455a0020fb44dbcef925ad3c74a771b7e8105`. The retained trace has five pending callbacks representing four distinct rendered frames 20–23, all without the success caption; frame 24 at the destination contains it. The critic independently observed no success toast during video 12.0–12.6s, physical arrival by 12.8–13.0s, and the success presentation by 13.2–13.4s. A brief late UI transition remains; natural acting and motion were not approved.

The PNG requested during approach completed after arrival. Its before/after metadata is preserved, and its filename is not used as proof of the pictured phase. Actual temporal video samples and positions establish this narrow fix.

The native browser regression checks every collected result-frame position against the public exit marker, independently of the UI label. Before physical arrival it forbids the success caption, completion objective/intent, and result card. After arrival it requires a visibly active success caption and result card. A separate critic identified and closed two possible false-positive assertions before the final native run passed (one test, 10.7 s; 12.4 s runner total). No broad quality or reliability gate is inferred from that result.
