# Round 9 journal R3 — contain the default player without hiding identities

## Decision and observed defect

R2 remains independently rejected. Its actual default featured player made the page 410 CSS pixels wide at both 320 and 390 px viewports. The player had a 391 px computed track despite a 282/352 px client width; `.player-info` retained `min-width:auto`, and its 351 px provenance paragraph used `overflow-wrap:normal`. The separate source-status paragraph was already repaired. The critic does not establish that this featured-player defect was introduced by R2.

R3 applies three precise CSS changes to those observed elements:

1. `.player-info` receives `min-width:0` so the grid item may shrink to its allocated space. `.player-main` already had `min-width:0` and is unchanged.
2. The existing mobile player rule uses `grid-template-columns:minmax(0,1fr)` instead of the implicit minimum-content floor of `1fr`.
3. `.player-info .player-provenance` receives `min-width:0; max-width:100%; overflow-wrap:anywhere` so full unbroken source identities wrap within the player.

No identifier text is shortened, removed or truncated. No overflow hiding, clipping, screenshot substitution or content change is used to conceal the finding. This is a source correction awaiting an actual rendered recheck, not a measured layout pass.

## Immutable R3 package

- Export: `/workspace/scratch/8fc9c3a71c3f/round9-journal-export-r3`.
- Inventory: `/workspace/scratch/8fc9c3a71c3f/round9-journal-r3-freeze.json`, also retained under `evidence/maze-3d/journal-r9-2026-12-06/r3/frozen-export-inventory.json`.
- **315 files / 259,368,622 expanded static bytes**.
- **9,066,728 bytes** remain below 256 MiB after the known 106-byte hosting metadata.
- Ordered inventory digest: `4f288083fecaaf846719bece177fd55cc5945664fd1669193d24d0384d794351`.

All **18 existing capture objects**, including the full featured provenance text, are identical to R2. The featured R9 selection, all eight comparison objects, journal JavaScript and 122 preview-input hash entries are unchanged. The Worker remains 46 modules / 242,064 bytes, SHA-256 `42b84394d66597bca5375d15f831beb7b00625cebb66a722e834ef30d5f39864`. The playable source is still exact R9 `4b70af42499b0d3dff2345d617ca193109ad3e13`.

The existing compiled authority was reused. This work did not run a browser, build, test, FFmpeg/media processing, profile, compression job, push or deployment while the separate camera capture window was active.

## R2 failure evidence and retention

The exact locked R2 rejection is included with SHA-256 `fb2730eb88f38037ec2f6dce8a4b9c1b8da2647624dfcebda25fbb3e3ba6ba89`. Twelve small byte-identical review aliases retain its report/JSON, the actual unshifted 320 px overflow image, precise player/grid geometry, final mobile failure state, rendered-layout and component observations, 404/fallback results and explicit fixture method, unchanged-export/link/provenance checks, and cleanup record. They add 148,623 bytes of original evidence. The journal history distinguishes the remaining default-player failure from the specific checks R2 actually closed.

R2 was rehashed unchanged as **303 files / 259,216,291 bytes**, digest `6282d1f03722050f2ea27478d53783be2ef082924cdf1f39a52f2b04ba78e7f3`. All **276 R2 evidence files** remain byte-identical in R3, and no R2 path was removed. The only changed existing export paths are the three journal HTML locations, progress CSS/JSON and the preview-build timestamp. All existing media, locked judgments and actual failure bytes are unchanged.

The independent R2 review closed actual standalone HTTP 404 disclosure, a successful identical-original alternate, source-status wrapping, and bounded 1× playback/labeling of both short material originals. R3 retains those source-specific observations without calling them new R3 observations or commercial approval. The separate material-component and failed camera-experiment entries are unchanged.

## Required targeted recheck

Light text/copy/hash checks pass: all 288 local evidence files exist; 301 audit links are retained; the frozen package fits the hosting limit; exact preview, capture, Worker and original-review invariants match. No automated DOM test is represented as native layout evidence.

After the camera capture slot closes, the fresh critic should inspect the **default featured R9 selection** at both 320 and 390 px with horizontal scroll reset. Document/body width should match the viewport; `.player-main` and `.player-info` should fit the player track; complete source identities must remain visible and readable through wrapping. R3 remains unpublished and unaccepted until that evidence exists. Both previous freezes remain immutable.

## Changed source paths

Only `public/ai-maze-escape/progress.css`, `progress.html`, `progress.json`, this dated handoff and the three small `evidence/maze-3d/journal-r9-2026-12-06/r3/` provenance/verification/inventory records are changed. Copied large media is not added to Git. Root owns the independent recheck and any later publication.
