# Coastal district vegetation

Poly Haven releases these source models and their texture maps under CC0 1.0. The original contributors and the exact downloaded components are recorded here and in [source-lock.json](source-lock.json). [Poly Haven asset license](https://polyhaven.com/license) · [Creative Commons CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

| Origin | Original contributors | Adaptation shipped in the game |
| --- | --- | --- |
| [Fern 02](https://polyhaven.com/a/fern_02) | Rico Cilliers, modeling. Rob Tuytel, scanning. | Two separate scanned frond arrangements retain their own silhouettes and source UVs. Both use the original leaf mask. |
| [Shrub 01](https://polyhaven.com/a/shrub_01) | Rico Cilliers | One whole flowering specimen is isolated from the source row. It has physical lower stems and spatially separated leaf clusters. |
| [Island Tree 02](https://polyhaven.com/a/island_tree_02) | Rob Tuytel, scanning and processing. Rico Cilliers, cleanup and processing. | The trunk retains its three-dimensional form. Twelve crown sections preserve the scanned branching and leaves from six directions. The original ground rim is trimmed at planting height. |

## Export

The pack uses the 1K glTF geometry, diffuse, OpenGL normal, ambient occlusion/roughness/metalness and matching alpha files. The 24 original inputs occupy 54,671,317 bytes. Each source entry records its official download URL, byte length and SHA-256. Raw source files belong in the build cache.

The tree source contains 1,072,213 indexed triangles. The offline rasterizer tests original leaf transparency and depth before saving color, object-space normals, ambient occlusion and roughness for each crown section. A gutter separates the atlas islands. Lighting, cloud shadow, atmospheric haze and wind are evaluated in the game.

| Vegetation | Near triangles | Middle triangles | Far triangles |
| --- | ---: | ---: | ---: |
| Mature fern | 1,319 | 390 | 102 |
| Young fern | 699 | 242 | 72 |
| Flowering shrub | 398 | 48 | 12 |
| Coastal tree | 3,279 | 1,018 | 204 |

The runtime reads 19 files totaling 5,282,519 bytes. Twelve meshes occupy 154,346 bytes of vertex and index storage. Six RGBA8 textures with their mipmaps occupy 33,554,376 bytes. All species share each atlas across their distance levels. [Exact emitted-file hashes](SHA256SUMS)

## Rebuild and verify

Run from the game directory. The reference build used Blender 4.3.2, Python 3.13.5, NumPy 2.2.4, SciPy 1.15.3, Pillow 11.1.0 and a C compiler. The first command obtains the pinned source components and verifies their hashes. Subsequent builds can use the same source directory offline by omitting `--fetch`.

```sh
blender -b -t 2 --python-exit-code 1 -P tools/build-vegetation-assets.py -- \
  --sources /tmp/coastal-vegetation-sources --fetch
(cd web/assets/vegetation && sha256sum -c SHA256SUMS)
node --test tests/vegetation-pass.test.mjs
```
