# Four-material ballast experiment — measured outcome

**The controlled diagnostic completed, but the candidate did not establish a repeatable performance gain. Do not integrate it as a performance fix.** The initial comparison differs by about 3.0%, while the unchanged return baseline differs by -7.3% from the first baseline. Full-resolution cadence remains approximately two draws per second. No visual approval is made here.

## Measurements

| Held-scene measurement | Baseline first | Four-material candidate | Baseline return |
| --- | ---: | ---: | ---: |
| Counter draws per second | 1.9908 | 2.0505 | 1.8456 |
| Native RAF p50 / p95 | 500.0 / 549.9 ms | 483.4 / 549.9 ms | 533.3 / 616.7 ms |
| Whole callback p50 | 3.0 ms | 3.2 ms | 3.2 ms |
| Draw submission p50 | 1.9 ms | 1.9 ms | 2.0 ms |
| Measured draws / intervals | 43 / 42 | 43 / 42 | 41 / 40 |
| Approximate GPU-process CPU cores | 7.871 | 7.855 | 7.857 |
| Shader compiles / links during measurement | 0 / 0 | 0 / 0 | 0 / 0 |

All three contexts held exactly the same public observation and measured scene signature: 219 draw calls, 100,946 triangles, 994 world instances, 48 disclosed cells, 20 geometries, nine textures, no active guardian, and the same camera/target/actor position. Upload traffic was exactly 658,720 `bufferSubData` bytes per measured draw. Both CSS and drawing buffer were 1280×720 at DPR 1 with an actual four-sample framebuffer. All context signatures matched. The backend remained ANGLE/Vulkan SwiftShader; the elapsed-timer extension was absent, so no GPU elapsed-time conclusion is available.

The baseline-first and baseline-return PNGs are **byte-identical**, SHA-256 `0879741e49ea9ce4b205d430a94cce3c386912d41148ac3f090aadb6effdebd1`. Screenshot before/after scene signatures also match in all three cases. This strengthens the static-scene control while the timing drift remains visible. Each timing interval was nominally twenty seconds after the specified stable warm-up; raw browser and host counter boundaries are retained rather than silently aligned.

## Scope and disposition

This is a held public-frame graphics diagnostic using the application's existing reduced-motion setting and unchanged native RAF timestamps. It is not ordinary animated gameplay, a sound recording, a target-GPU benchmark, an endurance test, or commercial-quality approval. The exact candidate changes only `harbourBrick`, `harbourStone`, `harbourLoad`, and `harbourPaint` from Standard to installed per-fragment Lambert reflectance. Texture/bump/pattern/color inputs and all geometry/lights/other materials remain frozen.

The candidate is about 3.0% above the first baseline and 11.1% above the slower return baseline. A single short A/B/A sequence with that baseline drift cannot establish a reliable gain. This failed promotion experiment does not prove that all material cost is negligible or identify MSAA/compositing as the root cause. No broader test, retry, source adjustment, MAIN integration, or self-approval followed.

A separate fresh critic should review the actual images in `/workspace/scratch/8fc9c3a71c3f/ballast-material-review-20261206` or its sibling ZIP. That packet contains no source mapping, implementation description, or timing results. The private mapping is outside it at `masked-review-map.json` and should be withheld until the critic records a verdict. The builder did not inspect or judge the new candidate's appearance.

## Provenance and cleanup

- Baseline: `ae58949c549d497ecc7bd3a0d7692e2f20517bc7` in the original frozen `maze-ballast-render` worktree.
- Candidate: `63a68521e1b7645c449a7929199edc981f0e36ff` in separate detached `maze-ballast-lambert`; only one of 121 inventoried inputs differs from baseline.
- Both frozen source inventories matched before and after execution; original ordinary manifest and capture files were not rewritten.
- Fixture SHA-256: `351a3e9e50c2626f93e7f54cf7d3e970c0d6b478b7a8dd5eaf43e073c8354679`; actual retained observation 177, run `e6b764c8`, tick 16, checksum `3fb8e889`.
- Executed diagnostic SHA-256: `05779de8f87b8baaee222c2653b0510c852abce938acdf7b75fabf265f8c9ba2`; exact source copied into the run directory.
- Diagnostic result: `complete: true`, matched scene/context, no source differences, no page/crash/shader/instrumentation/cleanup errors.
- Native stderr remains untruncated (4,604 bytes), including four startup ReadPixels warnings and normal restricted-service/audio fallback messages. These are retained, not treated as a crash or listening approval.
- Browser and host exited normally. No owned process survived cleanup; an independent `/proc` start-time check also found none. **The native window was explicitly released.**

## Raw evidence

`run-full-resolution-20261206/diagnostic-result.json` contains the summaries and final status. `view-01.json`, `view-02.json`, and `view-03.json` retain every measured frame, process sample, context/camera signature, image hash, and candidate response identity. The original full-resolution PNGs, native stderr, browser metadata, preflight, frozen fixture/identity/patch, and executed diagnostic source are preserved alongside them.
