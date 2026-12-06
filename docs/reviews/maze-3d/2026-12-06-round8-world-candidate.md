# Round 8 world candidate — protected cover, pressure transmission and refuge

## Evidence and status

This candidate responds to the locked independent Round 7 world verdict at `/workspace/scratch/8fc9c3a71c3f/round7-world-critic/locked-masked-verdict.md`. That critic narrowly preferred B, the Round 7 candidate, for machinery and environmental meaning while rejecting it commercially. A retained stronger foliage volume. The critic specifically rejected the exposed hiding pose, rigid plants swallowing Thornback, absent control-to-bridge transmission, unexplained reservoir strips and inert destination.

The builder read that verdict and inspected the actual A/B native PNGs, including the 45-second cover and 70-second encounter, and the Portal 2 76–94-second chronological grid. The supplied Portal 2 source is a prerelease excerpt, upscaled from 940×528. The grid demonstrates a visible control, state change and usable route; it is not a matched full-game benchmark. The builder did not play or decode the source videos during this revision.

Round 7 checkpoint `94f7cb3c28a7fd2de18b083cd4759cad1b8a3cf1` and its evidence remain unchanged. This is a new implementation candidate, pending an ordinary rendered capture and another independent verdict. Geometry correctness does not establish convincing concealment, visual causality, atmosphere, animation quality or commercial parity.

## Geometry and physical meaning

### Concealment and occupancy

The earlier generic 1.1-metre threat ray was inadequate. The connected Thornback pupil roots, measured with the adventure rig at scene scale 1.02, sit at approximately 1.604 metres and project approximately 1.216 metres ahead of the root in the sampled neutral pose. Pip's actual concealed face remains approximately 1.134 metres high; the regression also samples the top of the real helmet.

Opaque spherical plant cores are replaced by eight rooted banks of overlapping folded rush blades around each disclosed cover cell. They form a body-sized interior, a genuine open top and an overlapping entry curtain with a worn tread. The enclosure protects the helmet and face at the measured threat height. It has no rigid collider, and no plant fades or turns to follow the camera.

Only actual displayed occupants drive displacement. Nearby disclosed guardian bodies and a moving explorer bend the rooted banks away and compress their crowns by bounded amounts. Plant bases remain fixed. A concealed, stationary Pip does not push the protective screen away. Deformation survives newly disclosed topology and settles back after departure. Reduced-motion mode uses the same geometric state immediately.

When Pip occupies cover, camera clearance uses the actual opaque rush triangles. It can look down through the real opening; there is no camera-only obstruction or fake wall. The updated spectator assertion uses the existing camera bearing, radius and an attainable 0.94-radian pitch, below the root camera's 1.24-radian ceiling. The rejected lower-angle assertion remains preserved in the Round 7 checkpoint.

### Sluice-to-bridge pressure system

The grounded hand wheels and attached cranks remain. Each discovered valve can now connect to a bridge-bank hydraulic receiver through a continuous, flush inspection channel and copper conduit. Routing uses only currently disclosed reciprocal floor connections, known valve positions and the known bridge endpoint. It avoids doors and prefers exposed service floor over disclosed cover. It never computes a hidden answer or an AI movement plan.

A route is installed only when a complete public connection exists and remains fixed after installation. A corrected or missing public connection hides the obsolete line. Missing endpoints do not create guessed continuations into unknown rooms.

A pressure inspection shuttle moves along the real channel only for a public setting change during the existing hand-contact phase. An incorrect turn can still send that local pressure response. The actual observed bridge-open flag and existing `holdBridge` cue remain the only release gate. At the bridge, a pivoted hydraulic cylinder and piston connect the pressure receiver to its pulley shaft. The pre-existing suspension and conserved counterweight solve remain attached to the real moving deck.

The bridge assembly now follows the signed public `a → b` edge, ensuring the hinge and hydraulic feed occupy the source bank in reflected configurations. Its open deck and symmetric posts keep their previous positions and clearance.

### Functioning destination

The disclosed landing is now a storm refuge: a grounded frame, shallow rear canopy, open entry, warm interior and a beacon with a physical hood. After actual arrival, two shutters close behind Pip and the beacon hood opens. The front and roof over the occupant remain open to view. This is a protective shelter, not an invented lift journey or a new onward walk.

The world accepts an arrival cue only when the public snapshot has an escape result, the caller supplies the shown escape result, the displayed explorer is stationary and its actual centre is within 0.25 metres of the disclosed exit centre. The local closure eases over 1.4 seconds. Reduced-motion mode resolves the same state immediately. Pip's root, floor height and input object remain untouched.

### Reservoir and supports

Thin external outline courses are replaced by substantial battered retaining banks below walking grade. These use only the whole map bounds. Disclosed foundations become battered, coursed caissons, and broad support piers replace repeated cabinet-like barred vents. Water retains its physical material, texture and bump treatment but uses a darker, rougher response to stop the under-floor reflection competing with the actors. This is an art-direction change, not a claimed rendering optimization.

## Root integration contract

Runtime ownership in this work unit is `public/ai-maze-escape/adventure-world.js`. Root owns the scene, camera and character-result integration.

```js
world.presentActors(delta, {
  explorer: { position, hidden, moving },
  guardians: [{ position, radius }],
  arrival: { result: shownResult, elapsedSeconds },
  reducedMotion
});
world.arrivalObject(); // visible refuge root, or null
```

`presentActors()` is called after the actual explorer and guardian poses and before camera clearance. Guardian entries must be active, disclosed and displayed. Arrival time begins only after the visible approach is complete and resets on a new run. `arrivalObject()` exposes the actual complete structure for camera framing. The world does not alter any supplied actor position or authoritative state.

The pressure system retains the existing pre-IK `world.animate()` phase and grip contract. The fixture system remains extensible; this revision implements no ballast trolleys, sockets, winch or new chapter rules.

## Verification and limits

The new Round 8 test file was run before implementation: all four tests failed, including an actual Thornback pupil-to-helmet ray that reached the exposed actor. Additional tests reproduced deformation snapping during disclosure, stale pressure routing and an unnecessarily buried pressure path before those cases were fixed.

This focused command passed **18 tests**:

```sh
node --test tests/phase3/maze-adventure-world-round8.test.cjs tests/phase3/maze-adventure-world-round7.test.cjs tests/phase3/maze-adventure-motion.test.cjs tests/phase3/maze-browser-module-syntax.test.cjs
```

The assertions cover actual rig-eye concealment from four legal adjacent approaches, attainable spectator clearance, rooted displacement and restoration, continuity during disclosure, disclosed conduit geometry, hand-phase causality, no invented bridge release, invalidated-route removal, guarded refuge arrival, an open completed refuge front, an unchanged ground plane, existing hand/grip contact, conserved suspension length, real doorway clearance and module syntax.

A Node-only 240-update probe crossed three run tokens. All active instance and world matrices remained finite, and no pool capacity dropped an instance. Observed maxima were 1,341 static-world instances, 234 fixture instances, eight fixtures, 32 rush clumps and two pressure lines. Shared resource counts were 18 geometries, 19 materials, seven textures, 28 static pools and three nearby shadowless lights. Disposal cleared pools, fixtures, clumps and pressure routes.

A separate 160-call Node-only probe of occupied-cover ray tests measured approximately 0.116 ms median, 0.292 ms p95 and 3.533 ms maximum. It is a bounded CPU microprobe, not browser rendering, a frame-rate result, target-device certification or a long-run stability measurement.

The load-bearing visual questions remain open: whether the denser banks look like believable flexible cover, whether the pressure chain is readable in actual composition, whether the rear shutter closure communicates refuge rather than confinement, and whether the caissons and darker reservoir form a coherent place. Only new rendered evidence and independent criticism can resolve them. No commercial-quality approval is claimed.
