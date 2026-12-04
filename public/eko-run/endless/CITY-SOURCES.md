# Original Eko city presentation

## Ownership and boundary

`city.js` is an original procedural scenery implementation. It consumes render snapshots and adds no collider, hazard, gameplay outcome, score, AI observation or authoritative random draw. It does not mutate snapshots. Cosmetic construction uses a stable integer hash of absolute segment indices and local salts; rendered activity uses supplied presentation time.

API: `createCity(THREE, {scene, quality = 'balanced'})` returns `update(snapshot, time, dt)`, `setQuality(level)`, `metrics()` and idempotent `dispose()`.

- Metres, Y up, forward -Z. Snapshot distance is forward distance within the run. The selected practice origin is inferred from `snapshot.district.index - floor(distance / 350)`, retained through quality changes, and applied to static geometry and ambient activity. Changing the origin rebuilds the bounded active set.
- Three lane centres are -2.4, 0 and 2.4. The eight-metre road remains free of scenery above its surface. Decorative activity stays outside it.
- Seven 32-metre segments bound the active set, including a minimum 160-metre look-ahead. Segment geometries are disposed when retired. A fixed distant skyline and ground close the horizon.
- District compositions change every 350 metres: Yaba, Balogun, Marina, Oshodi, Victoria Island and bridge. They are fictional compressed compositions, not literal navigable reproductions of Lagos.
- One colour material and one original canvas sign atlas batch indexed static geometry into at most two meshes per segment. Three instanced meshes animate bounded pedestrians, one adds their ground contact shadows, and one provides distant traffic. Static contact shadows, open-arcade interior shading and foliage shading remain in the solid batch. Pedestrian contacts use a separate original 32×32 radial-alpha texture and an unlit translucent material so their outer edges cannot paint pale discs over shadowed pavement; this reuses the existing shadow instance draw.
- `low`, `balanced` and `high` vary decorative density and foliage/facade detail. These tiers never change gameplay. Balanced scenery casts shadows for the nearest two or three retained segments (starts less than 40 metres ahead); high casts from all retained segments; low relies on baked contact shading. The root renderer owns shadow-map allocation and lighting.
- A single shared Lambert surface shader adds original asphalt grain, restrained glazing gradients, warm selected windows and lamp pools at night, wet-road value/highlight changes and stylized rain ripples. These are deliberately bounded artistic effects, not physically traced reflections. Rain detail is reduced on low. No additional city light sources, transparent overlay meshes, reflection buffers or external texture requests are created.
- The solid material respects the root renderer's drain-opening stencil. Road and horizon geometry therefore do not cover the independently rendered recessed drain interiors.
- Crossing the low/balanced-high boundary marks every owned material for recompilation. This covers the renderer's shadow-enable transition and includes the separate contact material; no hidden weather material templates exist.
- `metrics()` reports retained geometry and estimated submitted geometry, not device performance or actual GPU presentation timings. Instanced counts include offscreen instances. Estimated draws exclude shadow passes; the integration renderer remains the source of actual draw-call measurements.

## Reference sources

The following public sources informed composition and proportions. No photographs, textures, logos, commercial models, protected artwork or recordings from these sources are bundled in the game.

- Planet Projects, Oshodi transport interchange and its own project photographs: https://planetprojectsltd.com/projects/
- Planet Projects, Ikeja Bus Terminal: https://planetprojectsltd.com/projects/ikeja-bus-terminal/
- Lagos government, Herbert Macaulay Street: https://lagosatwork.gov.ng/project/herbert-macaulay-street-yaba/
- The Centenary Project, Balogun Market, 2019: https://artsandculture.google.com/asset/balogun-market/1QG2UTNbByQw2A?hl=en
- Julius Berger, Admiralty Alexander Link-Bridge: https://www.julius-berger.com/references/admiralty-alexander-link-bridge-lagos
- LAMATA/SLR, September 2024 interchange report: https://transport-links.com/wp-content/uploads/2024/09/Inclusive-Interchanges-LAMATA-Pilots-Deployment-Strategy-FINAL.pdf

The transport report contains both actual photographs and separately labelled proposed architectural visualizations. The latter are not evidence of completed infrastructure. Reference photos were inspected during development; linked video material was not watched in the initial research pass.

All geometry, façade compositions, signs and textile colour bands in this module are original. Signs use fictional businesses and plain English. The sign atlas uses the separately bundled, licensed Eko font family; see `assets/FONT-LICENSE.txt` for its license. No third-party image files are required by the city module.

## Evidence and remaining review

Focused tests in `tests/eko/endless-city.test.cjs` check all six practice origins, transitions and retained quality/condition state; bounded resources across resets, district changes, quality transitions and large distances; snapshot immutability; finite buffers; the actual indexed static triangle clearance of the road corridor; Marina water staying seaward of its quay; and reconstruction independent of update history.

The first independent environment review rejected the render. Revision 2 changes the actual compositions: Yaba has asymmetric frontage rhythms and public courtyards; Balogun has open ground-floor trading volumes, partial arcades, produce/fabric displays, vendors and market pockets; Marina has an explicit land/quay/water boundary and a more distant parallel viaduct; Victoria Island has unequal tower and pavilion masses. Shade trees use irregular broad clusters with curved normals. The bridge is an original Island Link composition informed by the Admiralty Alexander bridge reference; it is not a depiction of Third Mainland Bridge.

CPU-side retained-geometry sampling at distance zero across six practice origins measured approximately 1.95 MiB / 29,294 submitted city triangles for balanced Yaba and 2.78 MiB / 38,760 for balanced Balogun. Most districts estimate 20 city draws before shadow passes, and bridge 15. These samples are implementation budgets, not frame-rate evidence. The revision's first browser smoke render initialized on Chromium/SwiftShader without page or shader compile errors. Neither this smoke render nor the geometry tests constitute an independent aesthetic verdict.

## Revision 3: response to the second rejection

The second independent review also rejected the commercial target. It identified obvious rain-pattern artifacts, angular palms, repeated facade grids, uniformly luminous night bases and pale pedestrian contact discs. The earlier reviews and failures remain part of the record.

Revision 3 removes the rain cell-opacity masks and long bright sine streaks. Wet response now uses continuous, low-contrast variation and grazing-angle sheen. Sparse fading single-ring events have approximately 0.02–0.16 metre radii; their placement cells never paint a cell-shaped surface. Actual rain captures showed the checkerboard, giant targets and bright rails absent. This is a stylized material treatment, not a claim of physical reflections or a commercial acceptance verdict.

Palms now have curved multi-section leaf surfaces and separate narrow leaflets. The first revision-3 render showed that leaflets alone were too thin at gameplay scale; the final revision added curved central leaves and was rendered again. Shade-tree lobes have fuller silhouettes and additional curvature rather than the previous flattened three-ring shapes.

Shop fronts now contain actual recessed spaces behind columns, inset window bays, shaped sills, verandas, corner returns and varied roof crowns. Towers have open colonnaded bases, offset upper volumes, terraces, varied fictional building identities and small selected illuminated interior modules. A lower gallery courtyard adds a larger Yaba compositional pause. All geometry and additional signs remain original.

The added architecture and vegetation increase triangle cost. At distance 32, the final CPU-side balanced samples were:

| District | City triangles | Retained geometry MiB | Estimated city draws before shadows |
|---|---:|---:|---:|
| Yaba | 43,760 | 3.34 | 20 |
| Balogun | 60,678 | 4.84 | 20 |
| Marina | 41,478 | 3.05 | 20 |
| Oshodi | 34,852 | 2.59 | 20 |
| Victoria Island | 53,704 | 4.16 | 20 |
| Island Link | 14,148 | 0.67 | 16 |

All six sampled districts in all three quality tiers remained below 70,000 submitted city triangles; the largest sampled case was high Balogun at 64,302. Low removes detailed window mouldings while retaining the recessed architectural volumes. These budgets exclude root-owned hero/hazard geometry and shadow passes, and establish neither responsive frame delivery nor physical mobile performance.

The revision-3 browser smoke rendered all six district/condition combinations, including night and rain, without page or shader compile errors. A subsequent final smoke rechecked the corrected palm geometry, rain, and the low-to-balanced material transition. The final Marina renders retained the city and complete character through that quality switch. These are builder diagnostics. Independent motion, environmental quality and commercial comparisons remain required; public acceptance stays **NOT ACCEPTED**.

Those checks are not an art or commercial-quality approval. The integrated build still requires actual motion captures, independent environmental criticism, mobile hardware measurements and comparison with matched commercial footage. The architecture is still an original procedural kit with a finite set of authored compositions; long-session variation and commercial parity remain unverified. Ambient pedestrians are simplified distant scenery, not a replacement for the separately authored protagonist; their poses and contacts require independent motion review. Water remains a stylized surface treatment. Physical reflections, complex crowd interactions, traffic physics, moving trains and ferry simulation are not claimed.
