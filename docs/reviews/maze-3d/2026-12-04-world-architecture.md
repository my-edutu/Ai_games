# Tideglass architectural reconstruction — 4 December 2026

**Status: source frozen for its first native render. No visual approval.**

Frozen `adventure-world.js` SHA-256: `4b4d377abfb3a93794605b55ad3229b933cc2150982086a757a7f4d766c2e4d2`.

## Why the previous approach was rejected

The actual round-four default frames 000, 002, 003 and 004 show the diagnosed failure directly: walls repeat at each grid cell, almost-black faceted crowns and cliff skirts dominate the silhouette, broad flat floor patches read as a display base, and an enormous armillary assembly obscures the archive and nearby actors. The independent round-three native replay review and round-four anonymous first-pass review reject this construction language. Their verdicts remain unchanged.

I read the official gameplay study and inspected the actual LN2 forest/city stills and TV/classroom/pursuit contact sequences, Nintendo's corridor navigation sequence, and the Witness timeline. These are copyrighted criticism references, not incorporated game assets. The useful architectural criteria are continuity, useful depth layers, plausible construction, quiet negative space around action, and room-specific purpose. A decorative prop count is not a substitute for these.

## Reconstruction

Only contiguous **disclosed closed boundaries** merge into wall runs. Continuous damp masonry, plaster, piers and cornices replace per-cell brick walls and polygonal crowns. The physical front parapets are lower at approximately 0.58–0.68 m; they never disappear in response to the camera. Rear facades use closed clerestory and fanlight panes, with a solid dado beneath them. Decorative room hardware stays against the known boundary strip, outside the traversable cell centre.

The landing has a suspended cast signal bell and a timber rubbing rail. The pump hall has pressure-feed pipes, flange saddles, covered floor drains and a wall tide recorder. The archive alternates book storage and flat chart drawers, with a quiet framed astronomical survey sheet. The conservatory has tall copper glazing and limited growth rooted at its supports. These landmarks are much smaller than the rejected rings and remain anchored where their boundary was first disclosed.

Foundations now join the floor patches and continuous retaining walls, extending into the lower water. Drain mouths and a salt line explain their relation to the water level. The distant observatory has an enclosed tower, a real dome profile, a pump-house roof and a small number of aqueduct spans. Every distant building is outside the entire playable rectangle; it depends on rectangle bounds and cannot disclose hidden routes. No reference-game asset is shipped.

Floor and facade textures use a consistent scale in metres. Archive plank seams are surface shading rather than five giant boards per cell. A shallow, bounded wall-foot contact layer grounds the construction in the software renderer that has no dynamic shadow map. This does not animate or fabricate a gameplay event.

## Preserved contracts

Camera, lighting, characters, rules, AI and public schemas are untouched. Existing cover geometry is unchanged. The public dial, inscription, bridge, gate and exit construction plus observed mechanism timing remain byte-identical from `createDial` through `animate`. Unread puzzle facts still generate zero fact strokes. The real bridge gap, fixture placements and moving contact anchors are preserved.

## Source checks actually performed

Syntax and whitespace checks pass. All seven existing `maze-adventure-motion.test.cjs` tests pass, including physical glove contact with the moving wheel grip and inscription latch.

A canvas-stub ownership check applied the same 113 authentic public snapshots to HEAD and this candidate, applying each twice. Every allocated floor equalled disclosed cells; cover counts matched; no capacity dropped; duplicate snapshots did not rebuild topology; inputs remained immutable. An unread inscription deliberately supplied with a fact still generated no fact strokes. Disposal cleared the world group.

| Measured from owned Three objects | Previous source | Candidate |
| --- | ---: | ---: |
| Maximum known cells in this input | 55 | 55 |
| Maximum instances | 1,195 | 1,201 |
| Maximum world triangles | 112,154 | 78,064 |
| Maximum potential mesh submissions | 67 | 73 |
| Owned geometries | 13 | 16 |
| Owned materials | 13 | 19 |
| Original 256×256 textures | 5 | 7 |
| Fixed instance pools | 21 | 27 |

Potential mesh submissions are an object count, not `renderer.info` or a GPU measurement. Fewer triangles and six additional object submissions do **not** establish a frame-time improvement. Native shader compilation, actual pixels, actor/recovery sightlines, rendered resource measurements, and independent artistic criticism remain pending.

Full machine-readable source-check summary: `/workspace/scratch/8fc9c3a71c3f/critic-evidence/world-architecture-candidate/source-checks.json`. The source is frozen while the root captures it. The builder cannot approve this work.

## First native capture and shallow-layer correction

The root recorded the frozen first candidate in `artifacts/maze-adventure/world-architecture-smoke-1/`. Its manifest reports 45 requested seconds, a silent native browser recording, zero page errors, zero server errors and no source changes; it records the same world SHA above. This establishes that the new material shaders render. ReadPixels warnings remain in the software renderer. I directly inspected all five original PNGs and read the manifest; I did not claim native-rate audiovisual review.

The actual archive frames show a mostly blank survey sheet and the recorder appears as a dark backing. A focused Three ray-intersection check on authentic disclosed room geometry confirms both defects: before repair, a ray through the recorder glass first hits `recesses`, and a ray through a survey dot first hits `plaster`.

The permitted shallow correction brings the recorder glass/marks and survey strokes in front of those backing surfaces. It also makes west-wall survey lines use the same local horizontal orientation as their endpoints. The same geometric rays now first hit `glazing` and `ironwork` respectively. Syntax, whitespace and all seven existing motion/contact tests pass. No resource, instance count, wall, floor, camera, light, character, cover, public interaction or authority change accompanies this correction.

Corrected world SHA-256: `0ee41a186c800721ffcfe2f71e08bce65f3b8f9be41a8772c3bc9864d0ba3441`. The original recorded candidate remains preserved at local checkpoint `f23895ab60fd3fc8b3338d450f1254fefc0cead8`. The corrected layers need a new actual render; the old video cannot verify them. Full repair details are in `/workspace/scratch/8fc9c3a71c3f/critic-evidence/world-architecture-candidate/layer-repair-checks.json`.

**This remains a builder candidate, not an artistic pass.** The broad floor, finite setting, material repetition, foreground obstruction and spatial depth must be assessed from the new native frames by the independent critic. No commercial quality equivalence is claimed.
