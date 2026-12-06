# Tideglass ballast audio — source candidate and builder handoff

**Status: functional candidate frozen for independent integrated review. Native-rate listening, perceived synchronization, loudness, fatigue, device behavior and commercial quality remain UNVERIFIED.** The builder did not open a browser, record gameplay, render native audio, or approve its own sound. Existing recordings of another audio revision cannot establish this candidate's quality.

## Scope and plan

The assignment owns `public/ai-maze-escape/adventure-audio.js`, the new focused `tests/phase3/maze-ballast-audio.test.cjs`, its scheduling stub `tests/helpers/fake-adventure-audio.cjs`, and this handoff. No authority, world, scene, character, host, capture helper, or other source was edited by the audio builder. No build, commit, browser/profile operation, deployment, or publication was performed.

The repository `game-audio` skill was read and applied. The focused plan was: establish failing movement/phase/lifecycle checks; add a restrained original material palette; connect it to public evidence and actual post-animation movement; preserve resonance and the capture path; verify bounded resources; freeze for the integration owner's ordinary recording and a separate critic. The first new eleven-case run against the original audio had two passes and nine expected failures. The existing resonance timing case passed at that red stage.

## Original material palette and semantic hierarchy

Version: `tideglass-original-2-ballast`. The source header's CC0 dedication covers this file and the PCM it generates. The seven added buffers use newly written deterministic noise filtering, short inharmonic material decays, and envelopes. No recording, reference-game sound, external sample, trained voice, asset download or score is used. The cosmetic generator does not read or consume simulation randomness.

| Presented evidence | Cue and purpose | Priority / bus | Visual counterpart |
| --- | --- | --- | --- |
| Current public push/return with a currently visible trolley and positive actual progress between distinct draws | A restrained iron bearing/rail bed; separate light and heavy body textures follow observed mass and speed | 2 / foley | Actual wheels and trolley moving on disclosed rails |
| The current return at the discovered winch, with Pip there and actual positive crank/trolley progress | Local bearing friction centered on Pip; retained when the returned load is out of sight | 3 / foley | Pip turning the actual crank and its attached tether |
| That same return crosses a new twelfth of a turn | One short ratchet tooth; at most one tooth per draw and 100 ms cooldown; missed teeth are discarded | 4 / material | Actual progressing crank, gear and tether |
| A previously observed moving load reaches progress 1, then a later distinct draw is stationary at phase 0.90 or later | One mass-dependent block/frame settling sound; 420 ms global cooldown; no implication that the weight is correct | 5 / material | A stopped trolley and settling pressure bed |
| The public bridge opens and its existing real release gate has cleared after ballast settlement | Existing original bridge sound, with the added ballast hold gate | Existing 8 / material | The actual lowering bridge |

There is no new UI beep, answer-confirmation chime, success fanfare, hidden-threat score, or hidden guardian sound. A wrong load can settle physically without sounding as an approved answer. The existing read, tune, footfall, guardian, setback, result and environment sounds keep their original waveforms and parameters.

## Presentation contract

The host still calls `update(publicFrame, shownStatus)` after a successful draw when public/UI state changes, and `observeMotion(shownStatus)` once for every actual successful draw. A public activity or authority tick alone cannot start a ballast sound.

The scene supplies this additional descriptor **after** `world.animate` has moved the actual trolley:

```js
ballastMotion: {
  kind, id, tick, fromCell, toCell, mass,
  progress,             // Actual presented displacement, 0..1.
  phase,                // The same staged phase used for the real machinery.
  winchCell,
  currentlyVisible,    // Current public visibility, never remembered presence.
  lastSeenTick,
  position: { x, y, z } // The actual post-animation trolley root in world space.
}
```

`ballastPhase`, `interactionKind`, and `interactionPhase` refer to that same presented action. `ballastPending` becomes false after settlement. The descriptor remains present through at least one stopped draw at phase 1; cancellation makes it null. The integration owner added the requested actual position to `world.ballastAction()` and forwards it after animation. Audio uses the existing explorer/camera positions for attenuation and stereo placement. An unverifiable trolley position suppresses its location sound; a verified local return can still produce its crank.

The shared 5400 ms action uses phase 0–0.22 for approach, full left-hand contact at 0.28, smoothstep trolley motion over 0.40–0.86, and settlement/release over 0.86–1. Wheel and crank beds begin only on actual positive progress in the movement interval. The load settling cue waits for a subsequent stationary draw at phase 0.90 or later, so a single arrival draw cannot claim the load has already stopped.

Audio independently verifies the current activity kind and tick, public trolley id/mass/current cell/last-moved tick, observation timestamp, neighboring cells, and phase agreement. A return also requires the public winch, activity cell and Pip's current cell to agree. Trolley sounds require both the descriptor's visibility and the current public visible-cell/observation evidence. A remembered return consumes its stop edge silently instead of replaying a remote thud when the load is seen later.

## Motion, cancellation and recovery

Each new action, run, audio enable/resume or renderer generation first establishes a motion baseline. Only a later distinct increasing draw id with positive progress can start or renew a motion source. Older renderer generations and repeated/older draw ids are rejected. A same-action backwards progress or phase clock blocks that action's sounds until a genuine new action or renderer reconstruction.

A change exceeding 1.25 world units in one draw uses the existing explorer discontinuity allowance, expressed as progress `1.25 / 3.2`. It produces no catch-up motion or inferred arrival. Later ordinary movement can establish fresh evidence. This is a conservative audio presentation rule; it does not alter trolley movement or authority.

Rolling and crank sources have a **140 ms gain lease**. Only fresh positive movement extends it; the native source is scheduled to stop 12 ms after the gain reaches zero. An actually stationary or cancelled draw releases the material bed in 18 ms. This lease is handled by the audio thread, so a stalled JavaScript renderer cannot leave an indefinitely rolling trolley. The existing shared room decay can finish naturally; no new sound timer is used. Very low actual drawing cadence can make the leased bed intermittent. The ordinary capture and independent critic must assess that real limitation; a synthetic loop across unpresented movement is not an acceptable concealment of a render stall.

Pause, mute, page hiding, context interruption, disposal and run reset clear these motion references together with the existing sources. The existing single lifecycle watchdog also clears the motion baseline after abandoned draws. Cancellation does not create a settling cue. Finite ratchet/settling decays are real prior impacts, while no new impact is scheduled without current evidence.

## Mix, resources and capture path

The existing five buses, their gains and sends, native-rate room impulse, 36 Hz high-pass, compressor, ceiling, master gate, final gain and single speaker output edge are unchanged. Ballast uses the existing foley and material buses. There is no additional master tap or speaker connection. The ordinary capture helper can observe the same real post-master output edge as before.

| Resource | Candidate bound / observation |
| --- | --- |
| Shared live voice limit | 12, including environment and guardian sources |
| Retained PCM at the requested 48 kHz context | 26 buffers / 8,866,564 bytes |
| Added PCM | 7 buffers / 847,680 bytes; all sound sources mono at 24 kHz |
| Original resonance PCM prefix | All 19 original buffers are byte-identical to the measured baseline |
| Per-draw PCM allocation | None |
| New lifecycle timers | None |
| Remembered event bound / pending event bound | Existing 384 / 8 |
| Ballast public trolley copy | At most two, matching the chapter's public fixture budget |
| New continuously active motion references | One wheel bed and one local crank bed |
| Capture/speaker output graph | The same single final gain-to-destination edge |

The two wheel textures are 2.17/2.53 seconds; the crank texture is 1.79 seconds. The two ratchet variations are 0.23/0.27 seconds. The two settling weights are 0.81/1.03 seconds. Texture lengths and crossfades avoid a hard loop seam. These are implementation properties, not claims about perceived repetition or fatigue.

Missing or inconsistent public/spatial fields fail quiet for the relevant material sound. Audio construction/device failures retain the existing error, cleanup and retry behavior. The simulation remains independent. Diagnostics add `counts.ballastRoll`, `ballastCrank`, `ballastRatchet`, `ballastSettle`, `ballastAudible`, `ballastLeaseMs`, and `ballastRejected`. Counts are evidence of scheduling only, not proof of audible output or sound quality.

## Verification performed

`node --test tests/phase3/maze-ballast-audio.test.cjs` passes **12/12**. It checks the original PCM prefix and speaker edge, finite samples and bank size, contact/motion timing, true physical pause, one post-stop settling edge, actual bridge hold, duplicate/stale draws and lease expiry, public observation validation, hidden-return locality, missing spatial data, cancellation, source pause, renderer reconstruction, new run, mute/re-enable, clock reversal, motion discontinuity, resource storms, and existing resonance timing.

One case runs the actual ordinary `ballast-first-light` host to its first public push, updates the real Three.js machinery, and feeds the exact `world.ballastAction()` result after each animation step into the audio. At the shared 5400 ms cadence it schedules zero approach cues, one wheel bed, one settling weight, and no crank/ratchet. This is a public-authority/world/scheduling integration check with a stub Web Audio graph. It is not WebGL output or a native audio recording.

The 450-action stress check alternates pushes and returns without allocating further PCM. It retains 26 buffers / 8,866,564 bytes, peaks at **7 of 12** live voices, retains **384 of 384** seen ids, and finishes each shown event with no pending cue backlog. It schedules 450 wheel starts, 225 crank starts, 225 rate-limited ratchets, and 150 cooldown-limited settling impacts. Disposal leaves zero owned voices and retained buffer bytes, disconnects the final output edge, and removes the context listener. These are bounded scheduling observations, not a long native soak or maximum possible sound-density claim.

The affected existing checks also pass **34/34**:

```text
node --test tests/phase3/maze-ballast-world.test.cjs \
  tests/phase3/maze-ballast-motion.test.cjs \
  tests/phase3/maze-ballast-host.test.cjs \
  tests/phase3/maze-ballast-hud.test.cjs \
  tests/phase2/maze-resonance-adventure.test.cjs
```

`node --check public/ai-maze-escape/adventure-audio.js` and scoped `git diff --check` pass. No catalogue build or complete repository suite is claimed. The 2026-12-04 external audio harness named in the historical handoff is absent from this workspace; it was not silently represented as rerun.

## Frozen source identities

| File / measured bytes | SHA-256 |
| --- | --- |
| `public/ai-maze-escape/adventure-audio.js` | `8a09fca10f55186a7a4dec77098ac7b66403bb5ce195de838b00f75c4eea0c6e` |
| `tests/phase3/maze-ballast-audio.test.cjs` | `ece8eee76ba682ee60845128b7735a2a994c3536648cd445157dd62cc07f13ba` |
| `tests/helpers/fake-adventure-audio.cjs` | `56c1e01f9fa8e8db33fabac76d598364cd563dbb9079fe9003cc02f28df2bc92` |
| Original 19-buffer PCM prefix, including dimensions/rates, measured before edits and asserted afterward | `0af75d6a8d936dd08ad0ca5615640a83ec51de406f748da5183e059ff13fa82c` |

The integration owner controls the whole-candidate freeze. Any subsequent authority/world/scene repair must be identified with its own new hash and rerun the relevant integration check before recording; it does not inherit a completed native review from this document.

## Required independent output review

The integration owner should record ordinary actual ballast gameplay through the existing native post-master capture chain, preserving its source hashes, original timestamps and rate. Include a visible push/stop, the bridge release and, when present in an actual run, a local return with an out-of-sight load. Do not substitute the illustrative resonance audition for gameplay sound. The existing 44-second offline preview is unchanged in schedule and does not audition the new ballast behavior.

A separate critic must assess the actual output at native speed: material differentiation, weight, audible start/stop against actual wheel motion, hand/crank contact, ratchet density, local/hidden-source truth, bridge causality, mix hierarchy and ordinary comfort. Critical meaning must remain clear when muted through real movement and the existing public captions. Mobile/mono, headphones, stream-encoded sound and repeated play need explicit review instead of inference from the buffer bank.

Measure the new recording's integrated loudness, true peak, clipping/non-finite samples, packet gaps and underruns. The design screening target is a restrained ordinary mix around -28 to -20 LUFS with true peak at or below -1 dBTP and zero clipped/non-finite samples; these are intended screening values, **not measured results** or an approval of audibility. A quiet or numerically clean recording may still fail material clarity or timing. Native listening, comfort and the user's quality goal remain open until the separate critic actually reviews the integrated output.
