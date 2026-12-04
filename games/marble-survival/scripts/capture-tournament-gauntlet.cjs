'use strict';

// Records the production server and renderer. The harness controls start timing
// only; it never supplies actions, edits competitors, or selects a winner.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { createServer } = require('./serve-complete-runtime.cjs');
const root = path.resolve(__dirname, '../../..');
const out = path.resolve(process.env.MARBLE_CAPTURE_DIR || path.join(root, 'artifacts/marble-tournament-gauntlet'));
const seed = process.env.MARBLE_CAPTURE_SEED || 'marble-gauntlet-20261204';

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const { server, runtime } = createServer({ seed, operatorToken: 'isolated-evidence-only' });
  runtime.state.paused = true;
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.MARBLE_CHROMIUM_PATH ? { executablePath: process.env.MARBLE_CHROMIUM_PATH } : {}),
    args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader'],
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: path.join(out, 'video'), size: { width: 1280, height: 720 } },
  });
  const page = await context.newPage();
  const errors = [];
  const timeline = [];
  const samples = [];
  const snapshots = [];
  let elapsedMs = 0;
  let sampler;
  let report;
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.addInitScript(() => {
      window.captureFrameDeltas = [];
      let previous;
      function sampleFrame(now) {
        if (previous) window.captureFrameDeltas.push(now - previous);
        if (window.captureFrameDeltas.length > 20000) window.captureFrameDeltas.shift();
        previous = now;
        requestAnimationFrame(sampleFrame);
      }
      requestAnimationFrame(sampleFrame);
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.marbleRenderFrame, undefined, { timeout: 60000 });
    await page.screenshot({ path: path.join(out, 'opening-grid.png') });
    const device = await page.evaluate(() => {
      const gl = document.querySelector('#arena-webgl').getContext('webgl2');
      const debug = gl.getExtension('WEBGL_debug_renderer_info');
      return {
        renderer: gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
        vendor: gl.getParameter(debug ? debug.UNMASKED_VENDOR_WEBGL : gl.VENDOR),
        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      };
    });
    const started = Date.now();
    let lastStage = '';
    let lastShot = 0;
    const completed = new Set();
    runtime.state.paused = false;
    sampler = setInterval(() => {
      const state = runtime.authority.state;
      snapshots.push({ atMs: Date.now() - started, snapshot: runtime.currentSnapshot() });
      const stage = `${state.runIndex}-${state.roundIndex}-${state.lifecycle}`;
      if (stage === lastStage) return;
      lastStage = stage;
      const row = {
        atMs: Date.now() - started, run: state.runIndex, round: state.roundIndex,
        lifecycle: state.lifecycle, tick: state.tick, archetype: state.arena.archetype,
        fallback: state.arena.fallbackUsed, remaining: state.activeIds.length,
        result: state.result, roundResults: state.roundResults,
      };
      timeline.push(row);
      console.log(JSON.stringify(row));
      if (state.lifecycle === 'tournament-result') completed.add(state.runIndex);
    }, 50);
    while (Date.now() - started < 240000 && completed.size < 2) {
      if (Date.now() - lastShot > 2000) {
        const state = runtime.authority.state;
        const name = `scene-${String(samples.length).padStart(3, '0')}-r${state.roundIndex}-t${state.tick}.png`;
        await page.screenshot({ path: path.join(out, name) });
        samples.push(await page.evaluate(() => ({
          telemetry: window.marbleRenderTelemetry,
          renderedTick: window.marbleRenderFrame?.snapshot.tick,
          round: window.marbleRenderFrame?.snapshot.round,
          heap: performance.memory?.usedJSHeapSize,
        })));
        lastShot = Date.now();
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    elapsedMs = Date.now() - started;
    clearInterval(sampler);
    const frameDeltas = await page.evaluate(() => window.captureFrameDeltas);
    report = {
      sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
      seed, viewport: { width: 1280, height: 720 }, quality: 'balanced', device,
      host: { platform: os.platform(), cpu: os.cpus()[0]?.model, cpuCount: os.cpus().length, totalMemory: os.totalmem() },
      elapsedMs, completedTournaments: completed.size, errors, timeline, samples, frameDeltas,
      limitations: ['Browser capture is not an intended-device performance benchmark.', 'No commercial-reference victory or spectator engagement result is inferred.'],
    };
    fs.writeFileSync(path.join(out, 'capture-report.json'), JSON.stringify(report, null, 2));
    fs.writeFileSync(path.join(out, 'recorded-snapshots.json'), JSON.stringify(snapshots));
  } finally {
    clearInterval(sampler);
    await context.close();
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
  if (!report || report.completedTournaments < 2 || errors.length) throw new Error('Capture did not complete two clean rendered tournaments; inspect evidence.');
  console.log(`Recorded ${report.completedTournaments} tournaments in ${elapsedMs}ms at ${out}`);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
