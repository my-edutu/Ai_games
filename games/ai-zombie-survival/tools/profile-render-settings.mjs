import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { resolve, join } from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map(v => v.replace(/^--/, '').split('=')));
const root = resolve(args.root), out = resolve(args.out), port = Number(args.port || 4391);
await mkdir(out, { recursive: true });
const original = await readFile(join(root, 'web/gauntlet3d.js'), 'utf8');
const variants = [
  { id: 'a-msaa-070', antialias: true, scale: .70 },
  { id: 'b-no-msaa-070', antialias: false, scale: .70 },
  { id: 'c-no-msaa-050', antialias: false, scale: .50 },
  { id: 'd-repeat-msaa-070', antialias: true, scale: .70 },
];
const result = { root, startedAt: new Date().toISOString(),
  originalMainSha256: createHash('sha256').update(original).digest('hex'),
  conditions: 'Same immutable runtime, seed 2026, frozen tick 519, hero camera, 1280×720 viewport. Only context antialias and fixed internal pixel scale differ. SwiftShader, not deployment hardware. 10 seconds warmup after local character and material readiness; 30 seconds sampling, no video encoding.',
  variants: [] };
const host = spawn(process.execPath, ['serve.mjs'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
let browser;
try {
  await Promise.race([once(host.stdout, 'data'), once(host, 'error').then(([error]) => { throw error; })]);
  browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader'] });
  for (const variant of variants) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const modified = original.replace('antialias: true', `antialias: ${variant.antialias}`)
      .replace('createAdaptiveResolution({minScale:.70})', `createAdaptiveResolution({minScale:${variant.scale},maxScale:${variant.scale}})`);
    await page.route('**/web/gauntlet3d.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: modified }));
    await page.goto(`http://127.0.0.1:${port}/web/3d.html?fresh=1&seed=2026&freeze=1&inspectTick=519&view=hero`, { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const s = JSON.parse(localStorage.getItem('zombie-gauntlet-live') || '{}');
      return s.characterAssetState === 'ready' && s.surfaceTexturesLoaded === s.surfaceTexturesExpected;
    }, null, { timeout: 90000 });
    await page.waitForTimeout(10000);
    const samples = [];
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(5000);
      samples.push(await page.evaluate(() => {
        const c = document.getElementById('scene'), gl = c.getContext('webgl2'), ext = gl.getExtension('WEBGL_debug_renderer_info');
        return { stats: JSON.parse(localStorage.getItem('zombie-gauntlet-live') || '{}'), width: c.width, height: c.height,
          context: gl.getContextAttributes(), renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) };
      }));
    }
    await page.screenshot({ path: join(out, `${variant.id}.png`), timeout: 20000 });
    result.variants.push({ ...variant, modifiedMainSha256: createHash('sha256').update(modified).digest('hex'), samples, errors });
    await writeFile(join(out, 'results.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify({ id: variant.id, samples: samples.map(s => ({ fps: s.stats.fps, gpuP95: s.stats.gpuFrameP95Ms, frameP95: s.stats.frameWallP95Ms, cpuP95: s.stats.frameCpuP95Ms, scale: s.stats.renderScale, antialias: s.context.antialias })), errors }));
    await context.close();
  }
} finally {
  await browser?.close(); host.kill(); result.completedAt = new Date().toISOString();
  await writeFile(join(out, 'results.json'), JSON.stringify(result, null, 2));
}
