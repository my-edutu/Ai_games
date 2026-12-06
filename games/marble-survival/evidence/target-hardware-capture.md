# Capture on the intended streaming machine

The production capture harness supports a selected viewport, competitor population and quality setting. It records actual autonomous tournament output and source metadata. Run it from a clean checkout of the exact candidate under review.

```bash
npm ci --no-audit --no-fund
npm run build
npx playwright install chromium
MARBLE_CAPTURE_SOFTWARE=0 MARBLE_CAPTURE_HEADLESS=0 MARBLE_CAPTURE_WIDTH=1920 MARBLE_CAPTURE_HEIGHT=1080 MARBLE_CAPTURE_ROSTER=32 MARBLE_CAPTURE_QUALITY=high MARBLE_CAPTURE_DIR=artifacts/marble-hardware-1080p-32 node games/marble-survival/scripts/capture-tournament-gauntlet.cjs
```

`MARBLE_CAPTURE_SOFTWARE=0` removes the explicit software-renderer opt-in; it does not prove hardware acceleration. Inspect the recorded WebGL vendor/renderer and reject a target-GPU claim if it reports SwiftShader, llvmpipe or another software renderer. The default CI invocation allows SwiftShader and is explicitly diagnostic.

Supported settings:

| Variable | Default | Meaning |
|---|---:|---|
| `MARBLE_CAPTURE_WIDTH` / `MARBLE_CAPTURE_HEIGHT` | 1280 / 720 | Viewport and video dimensions |
| `MARBLE_CAPTURE_ROSTER` | 32 | Initial competitors, from 2 to 64 |
| `MARBLE_CAPTURE_QUALITY` | balanced | low, balanced, high or ultra |
| `MARBLE_CAPTURE_TOURNAMENTS` | 2 | Minimum distinct rendered conclusions |
| `MARBLE_CAPTURE_TIMEOUT_MS` | 660000 | Observation cap; failure remains a failure |
| `MARBLE_CAPTURE_HEADLESS` | 1 | Set 0 for a visible browser on the target host |
| `MARBLE_CAPTURE_SOFTWARE` | 1 | Set 0 to remove software-renderer opt-in |
| `MARBLE_CAPTURE_SEED` | marble-gauntlet-20261204 | Reproducible initial season/course seed |
| `MARBLE_CHROMIUM_PATH` | Playwright-managed | Optional existing browser executable |
| `MARBLE_CAPTURE_DIR` | artifacts/marble-tournament-gauntlet | Evidence output directory |

The report includes source SHA and whether tracked files were dirty, actual renderer, CPU, memory, viewport, selected quality, authority timing, live frame intervals, heap samples, actual result timeline and rendered conclusions. It also records genuine WebAudio master output separately; no automatic audiovisual synchronization is claimed. Screenshots, video and audio encoding add overhead to these timings.

The acceptance matrix requires 720p and 1080p at 8, 16 and 32 competitors, with 64 as a stress probe. Repeat representative seeds on the same device and record power mode, driver/browser versions and background load. These short captures do not replace the separate 24-hour unattended reliability and recovery exercise.
