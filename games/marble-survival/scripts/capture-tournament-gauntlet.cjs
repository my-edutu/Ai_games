'use strict';

// Records the production server and renderer. The harness holds the observation
// start/end; it never supplies actions, edits competitors, or selects a winner.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { createServer } = require('./serve-complete-runtime.cjs');
const {createSubmissionObserver}=require('./submission-observer.cjs');
const root = path.resolve(__dirname, '../../..');
const out = path.resolve(process.env.MARBLE_CAPTURE_DIR || path.join(root, 'artifacts/marble-tournament-gauntlet'));
const seed = process.env.MARBLE_CAPTURE_SEED || 'marble-gauntlet-20261204';
function integerSetting(name, fallback, minimum, maximum) {
  const value=process.env[name]===undefined?fallback:Number(process.env[name]);
  if(!Number.isInteger(value)||value<minimum||value>maximum)throw new RangeError(name);
  return value;
}
const viewport={width:integerSetting('MARBLE_CAPTURE_WIDTH',1280,640,3840),height:integerSetting('MARBLE_CAPTURE_HEIGHT',720,360,2160)};
const rosterSize=integerSetting('MARBLE_CAPTURE_ROSTER',32,2,64);
const targetTournaments=integerSetting('MARBLE_CAPTURE_TOURNAMENTS',2,1,10);
const timeoutMs=integerSetting('MARBLE_CAPTURE_TIMEOUT_MS',660000,60000,3600000);
const quality=process.env.MARBLE_CAPTURE_QUALITY||'balanced';
if(!['low','balanced','high','ultra'].includes(quality))throw new RangeError('MARBLE_CAPTURE_QUALITY');
const allowSoftware=process.env.MARBLE_CAPTURE_SOFTWARE!=='0';
const headless=process.env.MARBLE_CAPTURE_HEADLESS!=='0';

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const { server, runtime } = createServer({ seed, config:{rosterSize}, operatorToken: 'isolated-evidence-only' });
  runtime.state.paused = true;
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({
    headless,
    ...(process.env.MARBLE_CHROMIUM_PATH ? { executablePath: process.env.MARBLE_CHROMIUM_PATH } : {}),
    args: ['--disable-dev-shm-usage', ...(allowSoftware?['--enable-unsafe-swiftshader']:[])],
  });
  const context = await browser.newContext({
    viewport,
    recordVideo: { dir: path.join(out, 'video'), size: viewport },
  });
  const page = await context.newPage();
  const errors = [];
  const timeline = [];
  const samples = [];
  const snapshots = [];
  let elapsedMs = 0;
  let sampler;
  let report;
  const authorityStepCostsMs = [];
  const originalAdvance = runtime.advance.bind(runtime);
  runtime.advance = (...args) => {
    const isPhysicsStep=runtime.authority.state.lifecycle==='active' && runtime.authority.state.roundIntroRemaining===0;
    const start = process.hrtime.bigint();
    const result = originalAdvance(...args);
    if (!runtime.state.paused && isPhysicsStep && authorityStepCostsMs.length < 50000) authorityStepCostsMs.push(Number(process.hrtime.bigint() - start) / 1e6);
    return result;
  };
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.addInitScript({content:'const marbleObserver=('+createSubmissionObserver.toString()+')(); window.marbleCaptureObserveSubmission=marbleObserver.observe; window.marbleCaptureSubmissionSummary=marbleObserver.summary;'});
    await page.addInitScript(() => {
      // Evidence-only tap after the game's final gain node. It records the
      // actual WebAudio output without replacing any source, cue or parameter.
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function(destination, ...ports) {
        const result = connect.call(this, destination, ...ports);
        if (destination === this.context.destination && !window.captureAudio) {
          const tap = this.context.createMediaStreamDestination();
          connect.call(this, tap);
          const recorder = new MediaRecorder(tap.stream, { mimeType: 'audio/webm;codecs=opus' });
          const capture = { recorder, chunks: [], startedAtPageMs: performance.now() };
          recorder.addEventListener('dataavailable', event => { if (event.data.size) capture.chunks.push(event.data); });
          recorder.start(1000);
          window.captureAudio = capture;
        }
        return result;
      };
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
    await page.selectOption('#quality-select',quality);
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
    await page.click('#sound-toggle');
    await page.waitForFunction(()=>window.MarbleAudioDirector?.getStatus().enabled&&window.captureAudio,undefined,{timeout:15000});
    const startupFrameDeltas=await page.evaluate(()=>{const samples=window.captureFrameDeltas;window.captureFrameDeltas=[];return samples;});
    const authorityStartedAtPageMs=await page.evaluate(()=>performance.now());
    const started = Date.now();
    let lastStage = '';
    let lastShot = 0;
    const completed = new Set();
    let submissionSummary=null;
    let renderedCompletions=[];
    let finalPresentationObserved = false;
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
      if (state.result && ['champion','no-winner'].includes(state.result.kind)) completed.add(state.runIndex);
    }, 50);
    while (Date.now() - started < timeoutMs && !finalPresentationObserved) {
      submissionSummary=await page.evaluate(()=>window.marbleCaptureSubmissionSummary());
      renderedCompletions=submissionSummary.results.map(r=>({...r,atMs:r.firstAt-authorityStartedAtPageMs}));
      finalPresentationObserved=!submissionSummary.overflow&&!submissionSummary.conflict&&!submissionSummary.invalidTimes&&renderedCompletions.filter(r=>r.settledAt!==null).length>=targetTournaments;
      if(finalPresentationObserved)break;
      const lifecycle=await page.evaluate(()=>window.marbleRenderFrame?.snapshot.lifecycle);
      if(lifecycle==='quarantined'||submissionSummary.overflow||submissionSummary.conflict||submissionSummary.invalidTimes)break;
      if (Date.now() - lastShot > 4000) {
        const name = `rendered-frame-${String(samples.length).padStart(3, '0')}.png`;
        const before=await page.evaluate(()=>({tick:window.marbleRenderFrame?.snapshot.tick,runIndex:window.marbleRenderFrame?.snapshot.runIndex,arena:window.marbleRenderFrame?.arenaId,submittedAt:window.marbleRenderFrame?.renderedAt}));
        await page.screenshot({ path: path.join(out, name) });
        const after=await page.evaluate(()=>({tick:window.marbleRenderFrame?.snapshot.tick,runIndex:window.marbleRenderFrame?.snapshot.runIndex,arena:window.marbleRenderFrame?.arenaId,submittedAt:window.marbleRenderFrame?.renderedAt}));
        samples.push({...await page.evaluate(() => ({
          telemetry: window.marbleRenderTelemetry,
          renderedTick: window.marbleRenderFrame?.snapshot.tick,
          round: window.marbleRenderFrame?.snapshot.round,
          heap: performance.memory?.usedJSHeapSize,
        })),file:name,before,after,exactScreenshotStateUnverified:true});
        lastShot = Date.now();
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    // The autonomous loop may have begun its next tournament while a screenshot
    // request waits for a rendered frame. Label this observation honestly rather
    // than implying that its pixels necessarily show the last champion.
    const observationEndFile='observation-end.png';
    const observationEndBefore=await page.evaluate(()=>({tick:window.marbleRenderFrame?.snapshot.tick,runIndex:window.marbleRenderFrame?.snapshot.runIndex,lifecycle:window.marbleRenderFrame?.snapshot.lifecycle,replay:window.marbleRenderFrame?.replay}));
    await page.screenshot({path:path.join(out,observationEndFile)});
    const observationEndAfter=await page.evaluate(()=>({tick:window.marbleRenderFrame?.snapshot.tick,runIndex:window.marbleRenderFrame?.snapshot.runIndex,lifecycle:window.marbleRenderFrame?.snapshot.lifecycle,replay:window.marbleRenderFrame?.replay}));
    elapsedMs = Date.now() - started;
    submissionSummary=await page.evaluate(()=>window.marbleCaptureSubmissionSummary());
    renderedCompletions=submissionSummary.results.map(r=>({...r,atMs:r.firstAt-authorityStartedAtPageMs}));
    finalPresentationObserved=!submissionSummary.overflow&&!submissionSummary.conflict&&!submissionSummary.invalidTimes&&renderedCompletions.filter(r=>r.settledAt!==null).length>=targetTournaments;
    clearInterval(sampler);
    const frameDeltas = await page.evaluate(() => window.captureFrameDeltas);
    runtime.state.paused=true;
    const audioCapture=await page.evaluate(async()=>{
      const capture=window.captureAudio;
      const stoppedAtPageMs=performance.now();
      await new Promise(resolve=>{capture.recorder.addEventListener('stop',resolve,{once:true});capture.recorder.stop();});
      const bytes=new Uint8Array(await new Blob(capture.chunks,{type:'audio/webm;codecs=opus'}).arrayBuffer());
      let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
      return {base64:btoa(binary),startedAtPageMs:capture.startedAtPageMs,stoppedAtPageMs,status:window.MarbleAudioDirector.getStatus()};
    });
    fs.writeFileSync(path.join(out,'tournament-audio.webm'),Buffer.from(audioCapture.base64,'base64'));
    delete audioCapture.base64;
    report = {
      sourceCommit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
      sourceDirty:execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root,encoding:'utf8'}).trim().length>0,
      seed, viewport, rosterSize, targetTournaments, quality, device, headless, allowSoftware,
      host: { platform: os.platform(), cpu: os.cpus()[0]?.model, cpuCount: os.cpus().length, totalMemory: os.totalmem() },
      elapsedMs, completedTournaments: completed.size, renderedCompletions, finalPresentationObserved, submissionSummary,
      submissionEvidenceScope:'Render submission metadata only; a settled interval does not certify compositor presentation, pixel visibility or viewer comprehension.',
      observationEnd:{file:observationEndFile,before:observationEndBefore,after:observationEndAfter,
        exactScreenshotStateUnverified:true}, authorityStepCostsMs, startupFrameDeltas, errors, timeline, samples, frameDeltas,
      audio:{...audioCapture,authorityStartedAtPageMs,file:'tournament-audio.webm',source:'Actual final WebAudio master output; separate capture, not muxed or claimed frame-synchronized.'},
      limitations: ['Browser capture is not an intended-device performance benchmark.', 'Screenshot and audio-encoding overhead are included in live timings.', 'Submission intervals require 1600ms qualifying metadata with gaps no greater than 500ms; this is not pixel evidence.', 'No commercial-reference victory or spectator engagement result is inferred.'],
    };
    fs.writeFileSync(path.join(out, 'capture-report.json'), JSON.stringify(report, null, 2));
    fs.writeFileSync(path.join(out, 'recorded-snapshots.json'), JSON.stringify(snapshots));
    await page.click('#open-racer-studio');
    await page.waitForFunction(()=>document.querySelector('#studio-canvas')?.dataset.renderer==='three-pbr',undefined,{timeout:60000});
    await page.screenshot({path:path.join(out,'competitor-portrait.png')});
    report.portraits=[];
    for(const number of [1,13,25].filter(number=>number<=rosterSize)){
      const id=number-1;
      await page.click(`#studio-roster button[data-id="${id}"]`);
      await page.waitForFunction(id=>document.querySelector('#studio-canvas')?.dataset.characterId===String(id),id,{timeout:30000});
      const file=`competitor-${String(number).padStart(2,'0')}-portrait.png`;
      await page.screenshot({path:path.join(out,file)});
      report.portraits.push(await page.evaluate(({id,number,file})=>({id,number,file,
        name:document.getElementById('studio-name').textContent,material:document.getElementById('studio-material').textContent}),{id,number,file}));
    }
    await page.click('#studio-close');
    report.portraitCaptured=true;
    fs.writeFileSync(path.join(out,'capture-report.json'),JSON.stringify(report,null,2));
  } finally {
    clearInterval(sampler);
    await context.close();
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
  if (!report || report.renderedCompletions.length < targetTournaments || !report.finalPresentationObserved || errors.length) throw new Error('Capture did not complete the requested rendered tournaments and a settled final presentation; inspect evidence.');
  console.log(`Recorded ${report.renderedCompletions.length} rendered tournament conclusions (${report.completedTournaments} authoritative results) in ${elapsedMs}ms at ${out}`);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
