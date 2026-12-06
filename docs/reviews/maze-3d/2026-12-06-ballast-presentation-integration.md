# Ballast house presentation integration

Date: 6 December 2026. This is a source checkpoint for ordinary rendered review, not a commercial-quality approval.

## Purpose and scope

The ballast authority checkpoint `5f5dafa5de4a1184e86730bd968472dad8c49860` supplies a second puzzle family: observed rail loads, matching pressure beds, a reversible return winch, and an earned bridge latch. This change connects those existing rules to the actual adventure world, Pip's physical interaction, sound, spectator objectives, and both supported presentation hosts. The resonance chapter remains the default. The new chapter is selected explicitly with `--chapter=ballast` on the Node host or `?chapter=ballast` in the browser preview.

The render consumes the public snapshot only. A load must have a known adjacent change, a current matching action, and the corresponding moved tick before it can produce a staged push. Reading the winch plaque does not manufacture contact with the crank. Recalling a remote load does not refresh its visibility or make the unseen trolley audible.

## Shared physical sequence

An ordinary push or return reserves 5,400 ms of presentation time. The world owns the actual load progress, pressure-bed depression, wheel rotation, cable attachment and crank anchor. The scene moves Pip from his actual displayed position, establishes contact, follows that world progress and settles before release. Connected-arm posing receives the current real grip position after the prop has moved. A retained route before an interaction is presented before the interaction begins; it cannot replace the final adjacent push with invented diagonal travel.

The sound director receives the exact post-animation ballast action, including its actual displayed position and current visibility. Increasing movement across distinct rendered frames earns wheel or crank sound. A later stopped draw earns settlement. A short audio-thread lease prevents a stalled render from continuing to claim motion. This lease may sound intermittent at the observed low software-rendering cadence; actual listening and artistic judgment remain unverified.

The HUD describes discovered loads, observed markings, read instructions, physical settlement and earned passage changes. It withholds completion language while the real load is moving. Recovery, danger and arrival retain precedence over the puzzle objective. The renderer and HUD cannot choose actions or access the private release proof.

## A real action previously hidden by recovery

The ordinary continuous stream contains two accepted pushes immediately followed by guardian capture and checkpoint recovery in the same runtime step. Previously only the recovered final snapshot reached the renderer, so the load appeared to change without the action that caused it.

The runtime now offers one transient, immutable public intermediate frame. It is captured at the existing post-push knowledge phase, before the guardian advances, and retained only when recovery would overwrite that push. It neither changes authority nor creates a second decision. The public frame contains the actual state at that phase, not an inferred pose reconstructed from recovery.

The Node host accepts the intermediate and final snapshot in order, partitioning events at the inclusive real sequence boundary. HTTP history exposes the intervening snapshot. The Worker publishes both phases in the same order. The next authority advance waits for 5,400 ms plus the recovered frame's 1,100 ms; the recovered frame's own advertised duration stays 1,100 ms. Failed Node delivery restores authority, accepted history and the extra-delay field together. A Worker output fault pauses.

The independent boundary review and reproducible probes are recorded separately in `2026-12-06-ballast-boundary-independent.md`. The runtime builder's exact counterexamples and pre-edit identity traces remain in `2026-12-06-ballast-intermediate-frame.md`.

## Verification performed before capture

`npm run build` succeeded. Thirteen selected files produced **85 passing tests**: the new intermediate-frame runtime contract, all ballast presentation/host/audio/world/acting/HUD/motion checks, affected host rollback, witnessed movement, checkpoint transition and camera checks, and capture evidence-integrity checks. The full output is retained at `/workspace/scratch/8fc9c3a71c3f/ballast-boundary-root/integrated-focused-tests.txt`.

The two host/Worker boundary tests failed before integration because only one public frame was delivered. Their failed output is retained at `/workspace/scratch/8fc9c3a71c3f/ballast-boundary-root/before-host-integration.txt`. Both pass after integration. A third test rejects the recovered frame after the push has actually been accepted, checks exact rollback of authority and public history, then checks an identical successful retry.

The capture helper's explicit source inventory now includes `adventure-ballast.mjs`. This is an inventory correction, not a recording-method change. The HTTP static allowlist and static exporter include that module as well. The exporter also identifies the optional ballast chapter. The old Round 8 recordings and their original helper hashes remain historical evidence and are not relabelled as this build.

## Remaining acceptance work

The complete integrated scene has not yet been visually approved. The next ordinary native recordings must expose push contact, load movement, pressure settlement, bridge consequence, guardian response and the natural push/recovery counterexample. Independent critics must judge those rendered sequences against commercial component references and retain the original verdicts before provenance reveal.

The existing Round 8 critics still reject commercial parity, including repeated empty rooms, hollow cylindrical cover, insufficient force and attention, weak route composition and an unconvincing harbour arrival. This functional integration does not close those findings. Local SwiftShader captures have also been around two drawn frames per second; neither a successful solve nor short JavaScript submission timings establishes playable performance. Target-device performance, native listening, extended reliability and hours of spectator appeal remain unverified.

Rollback is to the prior source checkpoint, leaving the already reviewed ballast authority available for future presentation work. The default chapter does not depend on opting into ballast. No shared game package, other game, deployment audience or merged branch is changed by this source checkpoint.
