# Environment surface credits

These locally bundled texture scans are CC0 1.0 assets by Rob Tuytel, distributed
by Poly Haven. The game does not depend on the Poly Haven API during play.

| Asset | Use | Source |
|---|---|---|
| Aerial Asphalt 01 | Cracked asphalt | https://polyhaven.com/a/aerial_asphalt_01 |
| Concrete Floor 02 | Weathered ground and concrete | https://polyhaven.com/a/concrete_floor_02 |
| Concrete | Stained exterior wall panels | https://polyhaven.com/a/concrete |

License: https://polyhaven.com/license

The original 1K diffuse, OpenGL normal and packed AO/roughness/metallic JPEG files
are retained unchanged. `provenance.json` records their exact source URLs, SHA-256
hashes and download sizes. Source MD5 checksums were verified during intake.

Commercial reference game images are research comparisons only and are never
used as game assets. Characters, environment geometry and animation code in this
branch are original unless separately identified by an asset credit.

Brick masonry uses **Brick Wall 001**, Poly Haven, CC0-1.0: https://polyhaven.com/a/brick_wall_001. Original download URLs and hashes are in `brick-provenance.json`.

Living ground uses **Sparse Grass** (https://polyhaven.com/a/sparse_grass) and
**Forest Ground 01** (source ID `forrest_ground_01`,
https://polyhaven.com/a/forrest_ground_01), both Poly Haven CC0-1.0 scans.
The six unmodified 1K files are recorded in `ground-provenance.json`.
All six material families share three texture-array samplers; they allocate
approximately 96 MiB with RGBA8 storage and mipmaps. This is an allocation
estimate, not measured device memory consumption.
