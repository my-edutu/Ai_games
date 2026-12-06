# Round seven camera candidate — joint framing and clearance

## Observed failure

The unchanged 6 December baseline contains a publicly visible guardian outside the camera frame. At observation elapsed 65.694 seconds, its recorded horizontal physical bounds are −1.1850 to −0.7358 in normalized device coordinates. The camera pitch is approximately 0.9452 radians. The public snapshot and rendered tick can differ, so this observation is not relabeled as a perfectly synchronized simulation frame.

The previous camera fitted only a proximity-selected encounter. It could therefore exclude a visible patrol. Its later structural-clearance correction also changed the elevation after the body fit, invalidating that earlier projection.

## Implemented candidate

The camera measures actual visible physical rig parts once after posing. All currently rendered, disclosed guardians, Pip and the current interaction object enter the same perspective fit. A pure closed-form solver determines the required distance at a fixed bearing and elevation. It does not receive the map, hidden exit, private intent or unobserved guardian positions.

Structural clearance evaluates that fitted position at a bounded series of elevations. Torso samples follow the current stance height. The selected elevation and its body fit are applied together; no subsequent pitch correction can invalidate that fit. An anticipated movement point belongs only to the already witnessed public route. The next draw clears a present obstruction when possible, while target movement and release from a larger framing distance remain damped. The former extra recovery camera lift has been removed; checkpoint relocation retains its existing explicit fade rather than adding an independent aerial movement.

The scene publishes the actual camera position, target, fitted distance and a real distance-limit flag for diagnosis. These fields are not perceptual acceptance. Structural obstruction can remain unresolved, and `clearanceLimited` reports that case. The existing incomplete context-loss monitoring is unchanged and remains a separate reliability gap.

## Focused evidence and limits

The new camera regression was observed failing before the helper existed. The camera and existing motion suite subsequently passed 11 tests. The regression uses a deliberately controlled world-space reconstruction inspired by the cropped-guardian relationship, not an exact replay of a captured pose. Independent Three.js projection checks all physical bounds at landscape, portrait and wide aspect ratios and at three elevations. Further cases cover interaction-object inclusion, immutable inputs and a genuinely insufficient maximum distance that must report a limit.

This establishes the projection arithmetic only. It does not establish a good shot, comfortable motion, visible facial acting, ordinary-gameplay coverage or commercial preference. The integrated candidate must be recorded and assessed by a fresh critic, including possible over-wide framing, repeated camera rises, concealment readability and late changes in actor visibility. No visual pass is claimed.

## Intended-device availability

A fresh read-only connection check on 6 December returned `tunnel_client_not_seen`: the intended-machine connector had not seen its client for 300 seconds. This leaves hardware-specific performance and endurance unverified. Local rendering and criticism continue independently; this is not used to close any quality gap.
