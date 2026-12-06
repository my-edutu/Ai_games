# Tideglass ballast chapter — authority implementation plan

## Scope and ownership

Implement an opt-in `tideglass-ballast-v1` chapter in the Maze game private TypeScript. Preserve `tideglass-resonance-v1` rule paths and seeded replay. The integration owner controls public rendering, capture, default configuration and the single shared layout-id literal. This builder does not approve its own work.

## Play grammar

Pip discovers a flooded goods hall, two weighted trolleys, branching rails, matched pressure sockets, a return winch and the counterweight bridge. A push requires standing immediately behind the trolley on a real reciprocal passage. Pip advances into the vacated square and the trolley advances one square along disclosed physical rails. Solid trolleys obstruct Pip and Thornback. Different seeded rail junctions, sidings, plate placement and world reflections change the necessary approach and push order. Weight markings are visible physical affordances, not a hidden numeric answer.

Two correct occupied sockets latch the bridge. Wrong pushes remain legal. A tethered hand winch reverses the actual push history one adjacent trolley movement per crank, with ordinary tick/noise/guardian consequences; it does not teleport anything. The history is bounded, and the hall's perimeter walking route preserves access to the winch. Captures retain learned map and object knowledge under existing visible checkpoint-recovery semantics.

## Contracts and trust boundary

- `world.ballast` owns private immutable authored geometry, live trolley positions, latch and bounded push history.
- `adventure.ballast` publishes only discovered rails/sockets/winch and witnessed trolley positions with observation timestamps. It never contains generation variants, hidden geometry, the private witness, guardian route/facing or seed.
- Existing `interact` requests adjacent trolley pushes or a crank at the discovered winch. Existing `move` cannot pass through a trolley.
- Additive events: `ballast-pushed`, `ballast-returned`, `ballast-plate-changed`, `ballast-bridge-opened`, with causal positions and actor contact. Additive activity kinds: `push`, `return`.
- A bounded planner consumes sanitized observation, learned graph and its own prior intent. It searches position/object states; incomplete knowledge produces exploration or inspection. It never imports the generation solver.

## Sequence and evidence

1. Confirm a focused failing versioned-chapter test.
2. Add authored grammar, exact push/return rules and private validation witness.
3. Add witnessed perception, bounded public planner, guardian collision and recovery integration.
4. Validate persistence, private-world invariance, legal wrong pushes/physical recovery and full autonomous completions on a finite varied corpus.
5. Compare resonance replay fixtures and affected focused tests. Freeze files for rendered integration and fresh independent criticism.

Correct logical completion is functional evidence only. Rendered mechanism teaching, animation, audio, pacing, entertainment, target-hardware performance and commercial comparison remain integration/review gates.
