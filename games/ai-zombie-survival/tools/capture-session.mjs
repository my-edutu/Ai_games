import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdir, writeFile, rename, readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';

const args = Object.fromEntries(process.argv.slice(2).map(v => v.replace(/^--/, '').split('=')));
const root = resolve(args.root || fileURLToPath(new URL('..', import.meta.url)));
const out = resolve(args.out || join(root, 'evidence', 'session'));
const seconds = Math.max(5, Math.min(3600, Number(args.seconds || 120)));
const port = Number(args.port || 4387);
const width = Number(args.width || 1280), height = Number(args.height || 720);
const software = args.gpu !== 'hardware';
const report = {
  schema: 1, startedAt: new Date().toISOString(), sourceRoot: root,
  viewport: { width, height }, requestedSeconds: seconds,
  hardwareClaim: software ? 'Cloud Linux / software WebGL. Not deployment-hardware evidence.' : 'Hardware requested; inspect reported renderer.',
  errors: [], samples: [], screenshots: [], screenshotsFailed: [], finished: false,
};
async function sourceFingerprint(){
 const entries=[];
 async function walk(folder){for(const item of await readdir(join(root,folder),{withFileTypes:true})){const name=folder+'/'+item.name;if(item.isDirectory())await walk(name);else if(/\.(?:js|css|html|json|zac|webp|jpg|png|woff2|ogg|wav)$/.test(name))entries.push([name,createHash('sha256').update(await readFile(join(root,name))).digest('hex')]);}}
 await walk('web');await walk('dist');entries.sort((a,b)=>a[0].localeCompare(b[0]));
 return createHash('sha256').update(JSON.stringify(entries)).digest('hex');
}
await mkdir(out, { recursive: true });
report.sourceFingerprint=await sourceFingerprint();
const host = spawn(process.execPath, ['serve.mjs'], { cwd: root,
  env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
let browser, context, page;
const save = () => writeFile(join(out, 'session.json'), JSON.stringify(report, null, 2));
try {
  await Promise.race([once(host.stdout, 'data'), once(host, 'error').then(([e]) => { throw e; })]);
  browser = await chromium.launch({ headless: true,
    args: software ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--enable-unsafe-swiftshader'] : [] });
  context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1,
    ...(args.video === 'off' ? {} : { recordVideo: { dir: out, size: { width, height } } }) });
  page = await context.newPage();
  page.on('pageerror', e => report.errors.push({ kind: 'page', message: e.message }));
  page.on('console', m => { if (m.type() === 'error') report.errors.push({ kind: 'console', message: m.text() }); });
  const query = new URLSearchParams({ seed: args.seed || '2026', fresh: '1' });
  if (args.scenario) query.set('scenario', args.scenario);
  if (args.freeze === '1') query.set('freeze', '1');
  if (args.view) query.set('view', args.view);
  if (args.hud==='off')query.set('hud','0');
  if (args.cinema) query.set('cinema', args.cinema);
  for (const key of ['profile','weather','lighting','quality','inspectTick']) if(args[key])query.set(key,args[key]);
  report.url = `http://127.0.0.1:${port}/web/3d.html?${query}`;
  report.navigationStartedAt=new Date().toISOString();
  await page.goto(report.url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('zombie-gauntlet-live') || '{}').renderer === 'WebGL2', { timeout: 60000 });
  if(args.assets==='ready')await page.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('zombie-gauntlet-live')||'{}');return s.sceneReady!==false&&s.characterAssetState==='ready'&&s.surfaceTexturesLoaded===s.surfaceTexturesExpected&&(!s.vegetationState||s.vegetationState==='ready');},null,{timeout:60000});
  const start = Date.now();report.samplingStartedAt=new Date(start).toISOString();
  let nextShot = 0;
  while ((Date.now() - start) / 1000 <= seconds) {
    const sample = await page.evaluate(() => {
      const gl = document.getElementById('scene').getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const snapshot = JSON.parse(sessionStorage.getItem('edutu-zombie-gauntlet-recovery-v4') || sessionStorage.getItem('edutu-zombie-gauntlet-recovery-v1') || 'null');
      const game = snapshot?.game;
      return {
        stats: JSON.parse(localStorage.getItem('zombie-gauntlet-live') || '{}'),
        renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        memory: performance.memory ? { usedJSHeapSize: performance.memory.usedJSHeapSize, totalJSHeapSize: performance.memory.totalJSHeapSize } : null,
        game: game ? { version: game.version, tick: game.tick, time: game.time, status: game.status,
          resources: game.resources, stagedSupplies: game.stagedSupplies, survivors: game.survivors, safeHouse: game.safeHouse,
          loot: game.loot, migration: game.migration, civilians: game.civilians,
          session: game.session, events: game.events, score: game.score } : null,
        focus: document.getElementById('decisionName')?.textContent,
        intent: document.getElementById('decision')?.textContent,
      };
    });
    sample.wallSeconds = (Date.now() - start) / 1000;
    report.samples.push(sample);
    if (args.shots !== 'off' && sample.wallSeconds >= nextShot) {
      const filename = `frame-${String(report.screenshots.length).padStart(3, '0')}.png`;
      try { await page.screenshot({ path: join(out, filename), timeout: 15000 }); const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('zombie-gauntlet-live')||'{}')); report.screenshots.push({ filename, wallSeconds: sample.wallSeconds, tick: sample.stats.tick, tickAfterCapture:after.tick, wallSecondsAfterCapture:(Date.now()-start)/1000 }); }
      catch (e) { report.screenshotsFailed.push({ wallSeconds: sample.wallSeconds, reason: e.message }); }
      nextShot = sample.wallSeconds + Number(args.interval || 20);
    }
    await save();
    console.log(JSON.stringify({ wallSeconds: sample.wallSeconds, tick: sample.stats.tick, phase: sample.stats.phase, alive: sample.stats.alive, status: sample.stats.status, fps: sample.stats.fps, intent: sample.intent }));
    await page.waitForTimeout(5000);
  }
  const finalSaved=await page.evaluate(()=>sessionStorage.getItem('edutu-zombie-gauntlet-recovery-v4'));
  if(finalSaved){await writeFile(join(out,'final-world.json'),finalSaved);report.finalWorld='final-world.json';}
  report.finished = true;
} catch (error) {
  report.errors.push({ kind: 'capture', message: error.message }); process.exitCode = 1;
} finally {
  if (context) await context.close().catch(e => report.errors.push({ kind: 'close', message: e.message }));
  if (page?.video()) {
    const file = await page.video().path().catch(() => null);
    if (file) { await rename(file, join(out, 'gameplay.webm')); report.video = 'gameplay.webm'; }
  }
  if (browser) await browser.close();
  host.kill();report.sourceFingerprintEnd=await sourceFingerprint();report.sourceChangedDuringCapture=report.sourceFingerprint!==report.sourceFingerprintEnd; report.completedAt = new Date().toISOString(); await save();
  console.log(JSON.stringify({ complete: report.finished, samples: report.samples.length, errors: report.errors, out }));
}
