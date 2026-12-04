'use strict';
const {test,expect,PRODUCT_ACCEPTANCE,attachJson,observePage,submittedFrame,openNative,
  graphicsState,captureCanvasClip,readNativeCanvas,readFallbackCanvas,installProbe,assertIdentity}=require('./helpers/marble-native.cjs');

// Playwright trace/video settings are worker-scoped. Keep this whole spec free
// of recording overhead so its live submission-cadence diagnostic is untouched.
test.use({viewport:{width:1280,height:720},marbleSeed:'native-stream-v5',trace:'off',video:'off'});

// The neon-biome/LED crowd/postprocess quantities and cinema distance attributes
// were implementation artifacts of the retired renderer. Current native gates
// use actual submitted Three frames, public course data and real controls.
// Uninterrupted tournament/result coverage belongs to capture-tournament-gauntlet.cjs;
// these explicitly held UI cases cannot establish autonomous tournament success.
test('production Three broadcast shows public course state and read-only spectator controls',async({page,marbleServer},testInfo)=>{
  test.setTimeout(120000);const observed=observePage(page);await installProbe(page,{readback:true});await openNative(page,marbleServer);
  const shell=page.locator('.broadcast-shell'),before=await marbleServer.snapshot();
  await expect(shell).toHaveAttribute('data-render-engine','three-0.186.0');
  await expect(shell).toHaveAttribute('data-biome',before.arena.archetype);
  await expect(page.locator('#arena-biome-title')).toHaveText(before.arena.course.title);
  await expect(page.locator('#remaining-value')).toHaveText(String(before.round.remaining));
  await expect(page.locator('#qualified-value')).toHaveText(String(before.round.qualified));
  await expect(page.locator('#qualification-meter')).toHaveAttribute('role','progressbar');
  await expect(shell).toHaveAttribute('data-hud-arena',before.arena.id);
  await expect(shell).toHaveAttribute('data-hud-tick',String(before.tick));
  for(let step=1;step<=5;step++){
    const node=page.locator('[data-stage-step="'+step+'"]');
    await expect(node).toHaveAttribute('data-state',step===before.round.number?'active':'locked');
    if(step===before.round.number)await expect(node).toHaveAttribute('aria-current','step');
  }
  await page.waitForFunction(()=>window.marbleRenderTelemetry?.drawCalls>0&&window.marbleRenderTelemetry?.triangles>0);
  const frameEvidence=await page.evaluate(()=>{
    const frame=window.marbleRenderFrame,{arena}=frame.snapshot,m=frame.viewProjection;
    const points=frame.marbles.filter(body=>!['eliminated','qualified'].includes(body.status)).map(body=>{
      const x=(body.x-arena.width/2)/1000,y=(body.elevation+body.radius)/1000,z=(body.y-arena.height/2)/1000;
      const w=m[3]*x+m[7]*y+m[11]*z+m[15];return{id:body.id,w,
        x:(m[0]*x+m[4]*y+m[8]*z+m[12])/w,y:(m[1]*x+m[5]*y+m[9]*z+m[13])/w,
        z:(m[2]*x+m[6]*y+m[10]*z+m[14])/w};
    });
    return{tick:frame.snapshot.tick,arenaId:frame.arenaId,mode:frame.cameraMode,focusIds:frame.cameraFocusIds,points,
      telemetry:window.marbleRenderTelemetry};
  });
  expect(frameEvidence.mode).toBe('opening');expect(frameEvidence.points.length).toBe(before.round.remaining);
  const visible=frameEvidence.points.filter(p=>p.w>0&&Math.abs(p.x)<=.95&&Math.abs(p.y)<=.95&&p.z>=-1&&p.z<=1);
  expect(visible.length).toBeGreaterThanOrEqual(Math.ceil(frameEvidence.points.length*.9));
  expect(frameEvidence.focusIds.every(id=>before.marbles.some(m=>m.id===id&&m.status!=='eliminated'))).toBe(true);
  const graphics=await graphicsState(page);expect(graphics.error).toBe(0);expect(graphics.lost).toBe(false);
  expect(graphics.rect.width*graphics.rect.height/(1280*720)).toBeGreaterThan(.78);
  const nativeOutput=await readNativeCanvas(page);
  const openingClip=await captureCanvasClip(page,testInfo,'composited-coastal-opening');

  await page.locator('#leaderboard .inspect-marble').first().click();
  await expect(page.locator('#spotlight-card')).toBeVisible();
  const selected=await page.locator('#leaderboard .inspect-marble[aria-pressed="true"]').getAttribute('data-marble-id');
  const racer=before.marbles.find(m=>String(m.id)===selected);expect(racer).toBeTruthy();
  await expect(page.locator('#spotlight-name')).toHaveText(racer.name);
  await expect(page.locator('#spotlight-number')).toHaveText(String(racer.number).padStart(2,'0'));
  await page.evaluate(()=>{window.__heldStandingsNode=document.querySelector('#leaderboard .inspect-marble[aria-pressed="true"]');});
  await page.waitForTimeout(700);
  expect(await page.evaluate(()=>window.__heldStandingsNode===document.querySelector('#leaderboard .inspect-marble[aria-pressed="true"]'))).toBe(true);
  await page.keyboard.press('Escape');await expect(page.locator('#spotlight-card')).toBeHidden();
  await page.keyboard.press('c');await expect(shell).toHaveAttribute('data-view','cinematic');
  await expect(page.locator('#view-toggle')).toHaveAttribute('aria-pressed','true');await expect(page.locator('#arena-webgl')).toBeVisible();
  await page.keyboard.press('c');await expect(shell).toHaveAttribute('data-view','broadcast');
  await expect(page.locator('#view-toggle')).toHaveAttribute('aria-pressed','false');
  const sound=page.locator('#sound-toggle');await expect(sound).toHaveAttribute('aria-pressed','false');
  await sound.click();await expect(shell).toHaveAttribute('data-audio','physical');await expect(sound).toHaveAttribute('aria-pressed','true');
  const audio=await page.evaluate(()=>window.MarbleAudioDirector.getStatus());expect(audio.enabled).toBe(true);expect(audio.voices).toBeLessThanOrEqual(audio.maxVoices);
  await sound.click();await expect(shell).toHaveAttribute('data-audio','off');await expect(sound).toHaveAttribute('aria-pressed','false');
  const progress=page.getByRole('link',{name:'View recorded comparisons and independent reviews'});
  const destination=await progress.getAttribute('href');expect(new URL(destination).protocol).toBe('https:');
  await expect(progress).toHaveAttribute('rel','noopener');
  const redirect=await (await page.request.get(marbleServer.url+'/gauntlet.html')).text();
  expect(redirect).toContain('url='+destination);expect(redirect).toContain('href="'+destination+'"');
  // External-site uptime and archived local A/B widgets are not current game UI gates.
  expect(await marbleServer.snapshot()).toEqual(before);expect(observed.writes).toEqual([]);expect(observed.errors).toEqual([]);
  await attachJson(testInfo,'native-broadcast-contract',{seed:marbleServer.seed,uiHold:true,frameEvidence,graphics,nativeOutput,openingClip,audio,
    gpuDisplayCompletionMeasured:false,independentVisualAcceptance:false,uninterruptedTournamentObserved:false});
});

test('main renderer restores submission and native canvas output after context loss',async({page,marbleServer},testInfo)=>{
  test.setTimeout(120000);const observed=observePage(page);await installProbe(page,{identity:true,fallback:true,readback:true});
  await openNative(page,marbleServer);await expect.poll(()=>page.evaluate(()=>window.__marbleNativeContract.identity.length)).toBeGreaterThan(0);
  const before=await submittedFrame(page),stateBefore=await graphicsState(page),authority=await marbleServer.snapshot();
  const fallbackBefore=await page.evaluate(()=>window.__marbleNativeContract.fallbackPaints);
  const shell=page.locator('.broadcast-shell');
  const restored=await observed.withExpectedFault('context-loss',async()=>{
    await page.evaluate(()=>{
      const extension=document.getElementById('arena-webgl').getContext('webgl2').getExtension('WEBGL_lose_context');
      if(!extension)throw Error('Native WEBGL_lose_context is required for this recovery gate');
      window.__arenaLoss=extension;extension.loseContext();
    });
    await expect(shell).toHaveAttribute('data-renderer','context-lost');
    await expect(shell).not.toHaveClass(/webgl-ready/);await expect(page.locator('#arena-canvas')).toBeVisible();
    await expect(shell).toHaveAttribute('data-identity-source','unavailable');
    await expect.poll(()=>page.evaluate(()=>window.__marbleNativeContract.fallbackPaints)).toBeGreaterThan(fallbackBefore);
    expect(await page.evaluate(()=>window.__marbleNativeContract.identity.length)).toBe(0);
    await page.screenshot({path:testInfo.outputPath('composited-context-loss-fallback.png')});
    await page.evaluate(()=>window.__arenaLoss.restoreContext());
    return submittedFrame(page,{after:before.renderedAt,tick:authority.tick,arenaId:authority.arena.id});
  });
  await expect(page.locator('#arena-canvas')).toBeHidden();await expect(shell).toHaveAttribute('data-identity-source','webgl-frame');
  await expect.poll(()=>page.evaluate(()=>window.__marbleNativeContract.identity.length)).toBeGreaterThan(0);
  const samples=await page.evaluate(()=>window.__marbleNativeContract.identity);assertIdentity(samples);
  const stateAfter=await graphicsState(page);expect(stateAfter.lost).toBe(false);expect(stateAfter.error).toBe(0);
  const fallbackStopped=await page.evaluate(()=>window.__marbleNativeContract.fallbackPaints);
  await page.waitForTimeout(350);expect(await page.evaluate(()=>window.__marbleNativeContract.fallbackPaints)).toBe(fallbackStopped);
  const nativeOutput=await readNativeCanvas(page);
  const restoredClip=await captureCanvasClip(page,testInfo,'composited-context-restored');
  expect(await marbleServer.snapshot()).toEqual(authority);expect(observed.writes).toEqual([]);expect(observed.errors).toEqual([]);
  await attachJson(testInfo,'native-context-recovery',{before,restored,stateBefore,stateAfter,samples,nativeOutput,restoredClip,
    expectedConsoleErrors:observed.expectedConsoleErrors,nativeContextAndOutputRecovered:true,
    gpuDisplayCompletionMeasured:false,longRunningResourceAcceptance:false});
});

test('unavailable main WebGL leaves the real 2D fallback and public HUD active',async({page,marbleServer},testInfo)=>{
  const observed=observePage(page);await installProbe(page,{identity:true,fallback:true});
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return this.id==='arena-webgl'&&type==='webgl2'?null:Reflect.apply(original,this,[type,...args]);};
  });
  const shell=page.locator('.broadcast-shell');
  await observed.withExpectedFault('main-unavailable',async()=>{
    await page.goto(marbleServer.url,{waitUntil:'domcontentloaded'});
    await expect(shell).toHaveAttribute('data-renderer','unavailable');
    await expect(shell).not.toHaveClass(/webgl-ready/);await expect(page.locator('#arena-canvas')).toBeVisible();
    await expect(shell).toHaveAttribute('data-identity-source','unavailable');
    await expect.poll(()=>page.evaluate(()=>window.__marbleNativeContract.fallbackPaints)).toBeGreaterThan(0);
  });
  await expect(page.locator('#remaining-value')).toHaveText(String(marbleServer.held.round.remaining));
  await expect(page.locator('#leaderboard .inspect-marble').first()).toBeVisible();
  expect(await page.evaluate(()=>Boolean(window.marbleRenderFrame))).toBe(false);
  const nativeOutput=await readFallbackCanvas(page);expect(nativeOutput.quantizedColors).toBeGreaterThan(8);
  const fallbackClip=await captureCanvasClip(page,testInfo,'composited-2d-fallback','arena-canvas');
  expect(await marbleServer.snapshot()).toEqual(marbleServer.held);expect(observed.writes).toEqual([]);expect(observed.errors).toEqual([]);
  await attachJson(testInfo,'graphics-unavailable',{deniedContext:'arena-webgl webgl2',actualFallbackDrawn:true,nativeOutput,fallbackClip,
    expectedConsoleErrors:observed.expectedConsoleErrors});
});

test('live render-submission cadence retains the legacy diagnostic thresholds',async({page,marbleServer},testInfo)=>{
  test.setTimeout(240000);const observed=observePage(page);await page.setViewportSize({width:1920,height:1080});
  // No identity/portrait/RAF/readback wrappers, screenshots or video during this sample.
  await openNative(page,marbleServer);const gpu=await graphicsState(page),quality=gpu.software?'low':'balanced';
  await page.locator('#quality-select').selectOption(quality);await expect(page.locator('.broadcast-shell')).toHaveAttribute('data-quality',quality);
  const start=await submittedFrame(page);await marbleServer.resume();
  await page.waitForFunction(tick=>{const f=window.marbleRenderFrame;return f?.snapshot.tick>tick&&f.snapshot.round.introRemaining===0;},start.tick,{timeout:30000});
  const sampling=await page.evaluate(()=>new Promise((resolve,reject)=>{
    const intervals=[],ticks=new Set(),arenas=new Set();let previous=null,warmup=12;
    function sample(){
      if(document.hidden){reject(Error('Cannot measure a hidden native page'));return;}
      const frame=window.marbleRenderFrame;
      if(frame&&frame.renderedAt!==previous){
        if(previous!==null){if(warmup>0)warmup--;else intervals.push(frame.renderedAt-previous);}
        previous=frame.renderedAt;ticks.add(frame.snapshot.tick);arenas.add(frame.arenaId);
        if(intervals.length>=90){resolve({intervals,distinctTicks:ticks.size,arenas:[...arenas],lastTick:frame.snapshot.tick});return;}
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }));
  const sorted=[...sampling.intervals].sort((a,b)=>a-b),percentile=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))];
  const frameMs={p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),max:sorted.at(-1)};
  const diagnostics={softwareLowP95StrictlyBelowMs:140,hardwareBalancedP95StrictlyBelowMs:100};
  const evidence={seed:marbleServer.seed,rosterSize:marbleServer.rosterSize,clock:'production 60Hz authority; resumed before sampling',
    graphics:await graphicsState(page),quality,sampleCount:sorted.length,distinctTicks:sampling.distinctTicks,arenas:sampling.arenas,
    frameMs,intervals:sampling.intervals,meanObservedSubmissionFps:1000/(sampling.intervals.reduce((a,b)=>a+b,0)/sampling.intervals.length),
    timestampSource:'production RAF timestamp recorded after renderer.render returns',gpuDisplayCompletionMeasured:false,
    diagnosticThresholds:diagnostics,diagnosticClass:gpu.software?'software':'non-software-or-unclassified',productAcceptance:PRODUCT_ACCEPTANCE,
    softwareDiagnosticRequested:process.env.MARBLE_NATIVE_SOFTWARE!=='0',
    productAcceptanceVerified:false,physicsTimingMeasured:false,intendedDeviceVerified:false};
  await attachJson(testInfo,'performance-evidence',evidence);
  expect(sorted.length).toBeGreaterThanOrEqual(90);expect(sampling.distinctTicks).toBeGreaterThan(2);
  expect(sorted.every(value=>Number.isFinite(value)&&value>0)).toBe(true);
  expect(observed.errors).toEqual([]);expect(observed.writes).toEqual([]);
  // A failure here remains a failed native test. Neither diagnostic threshold
  // substitutes for sustained60fps, p95<=20ms/p99<=33.3ms, physics p99<=4ms on target.
  expect(frameMs.p95,gpu.software?'Low software diagnostic':'Balanced hardware diagnostic').toBeLessThan(gpu.software?140:100);
});

test('clean-feed URL keeps a submitted production frame without changing authority',async({page,marbleServer},testInfo)=>{
  const observed=observePage(page);await openNative(page,marbleServer,{suffix:'?clean=1'});
  await expect(page.locator('.broadcast-shell')).toHaveAttribute('data-clean','true');
  await expect(page.locator('.topbar')).toBeHidden();await expect(page.locator('#arena-webgl')).toBeVisible();
  const state=await graphicsState(page);expect(state.error).toBe(0);expect(state.rect.width*state.rect.height/(1280*720)).toBeGreaterThan(.78);
  await page.screenshot({path:testInfo.outputPath('native-clean-feed.png')});
  expect(await marbleServer.snapshot()).toEqual(marbleServer.held);expect(observed.writes).toEqual([]);expect(observed.errors).toEqual([]);
});
