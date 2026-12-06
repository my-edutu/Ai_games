# Round 7 world candidate — working sluices and sheltered waterworks

## Status and evidence boundary

This is an implementation and geometry-verification record, not a visual acceptance or commercial-quality verdict. The builder inspected the retained Round 6 cover, guardian, passage and exit PNGs and the complete independent Round 6 report. Root subsequently observed the unchanged fresh baseline in `artifacts/maze-adventure/round7-baseline-20261206` and authorized implementation. The builder did not run a browser, decode gameplay video, or review the new candidate's rendered appearance before this freeze.

The requested commercial comparison remains unmet. The candidate requires actual ordinary-operation capture and a fresh independent world critic. Geometry tests cannot approve composition, atmosphere, animation clarity or the experience of understanding a puzzle.

## Problem and chosen revision

The retained images show isolated wheel pedestals, a simple bridge board, large lightly articulated floor expanses, repeated fanlights and a small exit ring. The cover image also contains a tall recorder panel directly between the spectator and Pip.

The recorder had a concrete ownership defect: a landmark could retain its north/west boundary anchor after a disclosed neighbour owned the same boundary as a low parapet. Its instrument still rose to approximately 3.3 metres without a tall backing wall.

The coherent revision treats Tideglass as a working tidal installation:

1. Each existing dial sits in a grounded, bolted bearing frame. Its original wheel location, three public setting marks, fixed index and moving hand grip remain. An open rim and spokes expose a crank, a constant-length connecting rod and a guided piston. The transmission is calculated from the displayed wheel angle. It waits for the same hand-contact phase as the existing wheel.
2. The real bridge has a hinge, deck straps, overhead shaft, pulleys, suspension members and hanging counterweights. Suspension endpoints remain attached to the moving span. The return length determines each counterweight's position; there is no separately timed decorative weight curve. The existing `holdBridge` cue still prevents premature lowering.
3. Stone floors use consistent bonded courses at world scale. Pump and greenhouse wall edges have continuous wet service bands and flush access covers. Wider pump and landing wall runs alternate glazing with solid service construction. The archive retains its timber floor and storage character.
4. The reservoir gets retaining courses and a waterline below playable grade. Their rectangle depends only on total map dimensions. It does not disclose the locations of rooms, land, paths or the exit.
5. Shared-parapet recorders become low inspection consoles. Cover vegetation surrounds a crouching pocket with a low south lip and taller side/rear banks. It remains opaque from a low approach and does not fade or turn to face the camera. Guardian rules are unchanged.
6. The disclosed exit is a flush landing plaque with a grounded harbour beacon in its rear corner. It creates no new passage, gate opening, boat journey or success animation. One of the existing three bounded nearby lights can illuminate the known beacon.

## Boundaries and resource ownership

Only `public/ai-maze-escape/adventure-world.js` changes runtime behaviour in this work unit. Public snapshots remain immutable. There are no authoritative, AI-policy, collision, clue-count, topology-generation or timing changes. The world does not consult hidden targets or infer undisclosed routes. All new stationary fixture detail uses small owned instance batches with the existing shared geometry and materials. Owned batches are disposed when the run changes and when the world is disposed.

The profiler's measured upload opportunity is also addressed in `finishPools()`. A nonempty rebuilt pool replaces its update range with the entire active matrix/colour prefix. Empty pools are not dirtied, and no zero-length WebGL update range is emitted. Pool capacities, counts, instance order, materials and active values retain their existing meaning. Initial GPU allocation still allocates/uploads the fixed capacity; the optimization applies to subsequent updates. This is not a demonstrated frame-rate improvement.

## Focused verification

The new `tests/phase3/maze-adventure-world-round7.test.cjs` was run before implementation: all five tests failed at their intended missing behaviour. The cover test hit the actual recorder recess, ironwork and foliage. Other failures identified the absent transmission/exit construction and absent upload ranges. A further constant-suspension-length assertion failed before the counterweight solve was corrected.

After implementation, the following command passed **14 tests**:

```sh
node --test tests/phase3/maze-adventure-world-round7.test.cjs tests/phase3/maze-adventure-motion.test.cjs tests/phase3/maze-browser-module-syntax.test.cjs
```

The focused world assertions cover:

- An elevated ray to a crouched face at world height 1.13 clears actual opaque geometry, while a low approach ray still intersects foliage or the cover screen.
- The unchanged dial hand grip remains at its existing world offset. The actual rod endpoints meet both crank pin and crosshead through the turn, and the linkage waits for contact.
- The actual suspension remains attached to the moving deck, preserves its total length, honours the existing bridge hold, raises the opposite load and settles the deck at ground level.
- Known walking surfaces and the landing plaque remain level; neighbouring undisclosed cell centres remain below walking grade. The exit beacon stays inside its disclosed cell and is removed when a restart has no known exit.
- Shrink, empty, regrow and multiple rebuilds without an intervening draw retain complete nonempty active upload ranges and do not dirty empty storage.
- Existing connected-glove tests and actual-mesh conservatory-doorway sightline tests continue to pass. Direct browser modules parse as ESM.

A separate Node-only 260-update public-snapshot probe crossed three run tokens with zero capacity drops. Its observed maxima were 1,639 static-world instances, 159 fixture instances in 13 owned batches and six visible fixtures. Geometry/material/texture resources remained 16/19/7, with 27 static pools and three nearby shadowless lights. Disposal cleared static pools, active fixtures, landmark anchors, owned fixture batches and rendered-cell records.

In that same probe, the largest active architecture upload prefix was 120,308 bytes versus 5,011,616 bytes of allocated architecture matrix/colour storage. These are attribute byte counts, not browser transfer timings, FPS, GPU memory measurements or a soak certification.

## Independent review requested

The fresh world critic should inspect an ordinary full chapter and, particularly, a tune, bridge release, archive concealment, passage crossing and physical arrival. They should determine whether the added transmission is legible at the actual camera size, whether the broader stone courses and service bays improve spatial authorship, whether cover still looks credible from the guardian's direction, whether the recorder stays subordinate, whether the reservoir reads as water in a place, and whether the grounded landing provides a stronger arrival.

The central remaining risk is that a physically connected assembly may still appear small or disconnected from the distant route in the actual composition. The new static geometry also has a render cost. Both questions require rendered evidence and measured capture diagnostics. Neither is resolved by the tests above.
