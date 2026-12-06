'use strict';
// W549: direct source RED first, then original running citizen with camera.
// Test never injects employees, deliveries, posts, state or simulated labour.
const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.resolve(__dirname,'../../public/tiny-kingdom/index.html'),'utf8');
test('W549 real moving workday post-aware source contract',()=>{
 expect(html).toContain('const nearActualMarket=portraitLens&&(working||journeyCamera)');
 expect(html).toContain('const realPost=(unloading||marketBarter||nearActualMarket)?');
 expect(html).toContain('const blockedByRealMarketPost=Boolean(');
 expect(html).toContain('isPortraitWorkWitness&&Math.hypot(citizen.x,citizen.z-5)<17');
 expect(html).toContain('plannedMarketPostSightline:lastFollowShot?.marketPostSightline??null');
 expect(html).toContain('marketPostSightline:marketPost');
 expect(html).toContain('workerCoreCover:Math.min(1,Math.round(workerCore*1000)/1000)');
 expect(html).toContain('workerFaceCover:Math.min(1,Math.round(workerFace*1000)/1000)');
 expect(html).toContain('(realPost?.workerFaceCover||0)*10500');
 expect(html).toContain('destinationPost.workerFaceCover<.02');
});
test.use({video:'on'});
for(const width of [390,1024]){
 test('W549 running original medieval citizen under real posts at '+width+'px',async({page},info)=>{
  test.setTimeout(240000);
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.setViewportSize({width,height:width===390?844:720});
  await page.setContent(html);
  await page.waitForFunction(()=>window.__tinyKingdom?.renderStats()?.lastFrameTriangles>0,
   null,{timeout:155000});
  const before=await page.evaluate(()=>({time:window.__tinyKingdom.getState().state.t,
   count:window.__tinyKingdom.metrics().citizens,
   checksum:window.__tinyKingdom.exportSnapshot().checksum}));
  await page.locator('#world-watch-life').click();
  await page.waitForFunction(()=>window.__tinyKingdom?.getCamera?.().follow&&
   window.__tinyKingdom?.getCitizenCameraPlan?.(),null,{timeout:110000});
  // At high gameplay speed a genuine shift may end BETWEEN the prior
  // predicate and the next browser command. Use the real player's 1x speed,
  // not fabricated work, and select/test an original on-duty person atomically.
  await page.evaluate(()=>window.__tinyKingdom.setSpeed(1));
  let liveCamera=null;
  for(let attempt=0;attempt<3&&!liveCamera;attempt++){
   await page.waitForFunction(()=>window.__tinyKingdom?.getActiveWorksites?.().length>0,
    null,{timeout:100000});
   liveCamera=await page.evaluate(()=>{
    const g=window.__tinyKingdom;
    return g.getActiveWorksites().length?g.watchLiveWorkday():null;
   });
  }
  expect(liveCamera).toBeTruthy();
  // Acquire and detach the complete witness in the SAME poll that proves
  // active work. A separate evaluate can run after a genuine shift ends.
  const activeHandle=await page.waitForFunction(()=>{
   const g=window.__tinyKingdom,c=g.getWorkdayCompositionAudit(),
    p=g.getCitizenCameraPlan(),w=g.getWorkdayView(),camera=g.getCamera();
   if(!w.active||!c.active||!camera.follow||!p)return false;
   const witness=JSON.parse(JSON.stringify({time:g.getState().state.t,
    workday:w,composition:c,camera,plan:p,checksum:g.exportSnapshot().checksum}));
   const freeze=value=>{
    if(value&&typeof value==='object'){
     Object.values(value).forEach(freeze);Object.freeze(value);
    }
    return value;
   };
   return freeze(witness);
  },null,{timeout:110000});
  const activeWitness=await activeHandle.jsonValue();
  await activeHandle.dispose();
  expect(activeWitness.workday.active?.citizen).toBe(activeWitness.composition.actor);
  expect(activeWitness.workday.active?.job).toBe(activeWitness.composition.job);
  const activeFolder='artifacts/tiny-kingdom-w549/'+width;
  fs.mkdirSync(activeFolder,{recursive:true});
  // The simulation stays unpaused. This later image is bounded by fresh
  // activity/authority observations, not labelled as the earlier active frame.
  const readCaptureBound=()=>{
   const g=window.__tinyKingdom;
   return {time:g.getState().state.t,checksum:g.exportSnapshot().checksum,
    subject:g.getLiveWorkdayView(),follow:g.getCamera().follow};
  };
  const screenshotBefore=await page.evaluate(readCaptureBound);
  const activeScreenshot=await page.screenshot({fullPage:false});
  const screenshotAfter=await page.evaluate(readCaptureBound);
  fs.writeFileSync(path.join(activeFolder,'unpaused-world-after-active-witness.png'),
   activeScreenshot);
  fs.writeFileSync(path.join(activeFolder,'active-worker-physical-post.json'),
   JSON.stringify({sourceSha:process.env.GITHUB_SHA||'local',viewport:width,
    activeWitness,screenshotBounds:{before:screenshotBefore,after:screenshotAfter},
    screenshotDescription:'Later unpaused frame; the worker may complete a shift between the active witness and this image',
    worldState:'unpaused; genuine actor; no artificial employment',
    actuallyPostClear:'NOT PROVEN from camera metrics alone'},null,2));
  await info.attach('unpaused-world-after-active-witness-'+width+'.png',
   {body:activeScreenshot,contentType:'image/png'});
  expect(activeWitness.workday.active).not.toBeNull();
  expect(activeWitness.composition.active).toBe(true);
  expect(activeWitness.plan).not.toBeNull();
  console.log('W549 ACTUAL ACTIVE SHIFT CAMERA',JSON.stringify({
   width,actor:activeWitness.composition.actor,job:activeWitness.composition.job,
   currentPost:activeWitness.composition.marketPostSightline?.centerCover??null,
   plannedPost:activeWitness.plan.marketPostSightline?.centerCover??null,
   actualActorCore:activeWitness.composition.actorCoreCover??null}));
  const start=await page.evaluate(()=>window.__tinyKingdom.getState().state.t);
  await page.waitForFunction(t=>window.__tinyKingdom.getState().state.t>t+.001,
   start,{timeout:100000});
  const audit=await page.evaluate(()=>{
   const g=window.__tinyKingdom,p=g.getCitizenCameraPlan(),
    c=g.getWorkdayCompositionAudit(),present=g.getPresentedCameraFrame();
   return {time:g.getState().state.t,citizens:g.metrics().citizens,
    structures:g.metrics().buildings,
    snapshotChecksum:g.exportSnapshot().checksum,
    camera:g.getCamera(),frame:present,
    worker:p?{yaw:p.yaw,pitch:p.pitch,zoom:p.zoom,post:p.marketPostSightline,
     coreCover:p.foregroundActorCoreCover,height:p.projectedWorkerHeightFraction,
     blocked:p.blockers}:null,
    actualWorker:c?.active?{actor:c.actor,job:c.job,
     currentPost:c.marketPostSightline,plannedPost:c.plannedMarketPostSightline,
     coreCover:c.actorCoreCover,visibleHeight:c.projectedWorkerHeightFraction}:c,
    triangles:g.renderStats().lastFrameTriangles,
    horizontalScroll:document.documentElement.scrollWidth,
    drawCadence:g.getDrawCadenceAudit?.(),gpuTimer:g.getGpuFrameTimerAudit?.()};
  });
  const folder='artifacts/tiny-kingdom-w549/'+width;
  fs.mkdirSync(folder,{recursive:true});
  const screenshot=await page.screenshot({fullPage:false});
  fs.writeFileSync(path.join(folder,'unpaused-follow-continuation.png'),screenshot);
  fs.writeFileSync(path.join(folder,'physical-camera-audit.json'),JSON.stringify({
   sourceSha:process.env.GITHUB_SHA||'local',viewport:{width,height:width===390?844:720},
   workload:'Real unpaused original Watch Life actor. No injected world or camera fake',
   backend:'CI Chromium, GPU and physical-hardware measurements NOT VERIFIED',
   pinnedG088:'2f6deb43feb1a1557848d44def53a6109deb1ab1',
   matchedG088Video:false,experience:'NOT PROVEN',commercialQuality:'FAIL',
   independentBlindedReview:'NOT AVAILABLE',before,followStart:start,audit,errors,
   screenshotDescription:'Unpaused follow frame captured after this audit; current activity may have advanced'
  },null,2));
  await info.attach('original-workday-'+width+'.png',{body:screenshot,contentType:'image/png'});
  expect(audit.camera.follow).toBe(true);
  expect(audit.worker).toBeTruthy();
  expect(audit.time).toBeGreaterThan(start);
  expect(audit.citizens).toBeGreaterThan(0);
  expect(audit.structures).toBeGreaterThan(0);
  expect(audit.triangles).toBeGreaterThan(0);
  expect(audit.triangles).toBeLessThan(160000);
  expect(audit.horizontalScroll).toBeLessThanOrEqual(width);
  expect(errors).toEqual([]);
  console.log('W549 real physical worker follow',JSON.stringify({
   sourceSha:process.env.GITHUB_SHA||'local',width,
   workerPostCover:audit.worker.post?.centerCover??null,
   currentPostCover:audit.actualWorker?.currentPost?.centerCover??null,
   simulationHours:audit.time-start,triangles:audit.triangles,
   hardwareFps:'NOT PROVEN',independentReview:'NOT PROVEN'}));
 });
}

