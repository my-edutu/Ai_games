# Character assets

The game distributes five clothed, textured character models. Each has a near, medium and far mesh bound to the same 16-joint animation rig. The source lock records the original download URL, archive member and SHA-256 digest for all 85 authoring inputs. [Source lock](./source-lock.json)

## Artists and licenses

| Source contribution | Credit and license |
| --- | --- |
| hm08 anatomical mesh, official deformation targets, rig, skin weights, stock clothing and footwear, hair, brows, eye globes, eye textures, and two original skin maps | MakeHuman team. The asset headers credit Data Collection AB, Joel Palmius and Jonas Hauquier. The target files also acknowledge original work by Manuel Bastioni. Released under CC0 1.0. [Project license](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.md) · [System asset catalogue](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) |
| Indian Female Enhanced skin | CutOff3D, CC0 1.0. [Natural female skin catalogue](https://static.makehumancommunity.org/assets/assetpacks/skins01.html) |
| Middle Aged Eurasian Female skin | OnlyTheGhosts, CC0 1.0. [Natural female skin catalogue](https://static.makehumancommunity.org/assets/assetpacks/skins01.html) |
| Aksel Skin and Skin Male African Middleage | Mindfront, CC0 1.0. [Natural male skin catalogue](https://static.makehumancommunity.org/assets/assetpacks/skins02.html) |
| Tactical Vest female, including its diffuse texture | **Mindfront (Sweden), Creative Commons Attribution 4.0 International.** The Tidewatch appearance uses a refitted, recolored, texture-atlased and simplified adaptation of the vest. The original mesh header explicitly credits the author and license version. [Source distribution](https://static.makehumancommunity.org/assets/assetpacks/equipment03.html) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

The build fits independently blended body and facial shapes to the game skeleton. It closes the fingers around the existing hand grips, fits the clothes over the body, projects fabric wear, removes covered anatomy and packs visible UV islands into local textures. The infected have asymmetric facial deformation and material changes, torn sleeve geometry and visible underlying arms. Character identities, the adaptation, world placement and game animation were developed for this game. [CC0 1.0 terms](https://creativecommons.org/publicdomain/zero/1.0/)

## Runtime assets

| Appearance | Wardrobe | Near triangles | Medium triangles | Far triangles |
| --- | --- | ---: | ---: | ---: |
| Tidewatch | Blue field shirt, tactical vest, worn denim, ponytail | 11,805 | 1,971 | 342 |
| Quay | Indigo work overalls, cotton undershirt, textured curls | 10,738 | 1,754 | 307 |
| Ridge | Olive field jacket, open overshirt, stubble and cropped hair | 10,737 | 1,756 | 306 |
| Washed | Weathered work shirt, torn short sleeve, denim, aged scalp | 9,368 | 1,497 | 265 |
| Stranded | Faded striped shirt with one shortened sleeve, parted hair | 10,737 | 1,756 | 305 |

The five WebP atlases and 15 indexed meshes total 3,526,716 bytes. Each atlas is 2048 × 2048 with alpha coverage for hair and brows. On a renderer that uploads uncompressed RGBA8 with complete mipmaps, all five take about 106.7 MiB of texture storage. The atlases hold only exposed skin islands. The base body and original full-body texture sheets stay outside the runtime package.

## Rebuild

From the game directory, use Python 3.11 or later to retrieve and verify the pinned inputs. Blender 4.3.2 with NumPy, Pillow and SciPy produced the distributed assets.

```sh
python3 tools/build-character-assets-sources.py /tmp/zombie-character-sources
blender -b -t 2 --python-exit-code 1 -P tools/build-character-assets.py -- --sources /tmp/zombie-character-sources
```

Pass `--verify` to the fetch command for a local hash check. The builder also checks every source digest before writing output. Its `--output` option writes to a separate directory for byte-comparison or review.

The ZAC1 files store little-endian positions, quantized normals and UVs, a material category, two skinning joints, and an indexed triangle list. The decoder expands the static vertex data once when the renderer loads it. [Mesh decoder](./character-codec.js) · [Runtime manifest](./manifest.json)
