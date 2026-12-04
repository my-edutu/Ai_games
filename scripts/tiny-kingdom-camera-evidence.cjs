'use strict';
// Actual browser A/B of the same saved citizens and parcels. Fixtures come
// only from shipped fixed-step rules. No inserted actors or invented labour.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const cp=require('node:child_process');
const {chromium}=require('playwright');
const baseline='aec3e4b31de79c2393bf1e4e3759495e29af738d';
const sourcePath='public/tiny-kingdom/index.html';
const source={before:cp.execFileSync('git',['show',baseline+':'+sourcePath],{encoding:'utf8',maxBuffer:8*1024*1024}),
 after:fs.readFileSync(sourcePath,'utf8')};
const out=path.resolve('artifacts/tiny-kingdom-camera-regression');
fs.mkdirSync(out,{recursive:true});
const report={baseline,candidate:cp.execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
 renderer:'Chromium SwiftShader software WebGL; no physical GPU performance claim',
 scope:'Camera correctness and fixed-step before/after render sequences; not a real-time performance or commercial-quality acceptance',
 fixedStep:1/30,fixtures:{},captures:[],errors:[],status:'RUNNING'};
const save=()=>fs.writeFileSync(path.join(out,'evidence.json'),JSON.stringify(report,null,2));
const server=http.createServer((req,res)=>{
 if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return;}
 const key=req.url==='/before'?'before':req.url==='/after'?'after':null;
 res.writeHead(key?200:404,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
 res.end(key?source[key]:'Not found');
});
let browser;
async function nextFrame(page){
 const n=await page.evaluate(()=>window.__tinyKingdom.getFrameProfile().totalFrames);
 await page.waitForFunction(n=>window.__tinyKingdom.getFrameProfile().totalFrames>n,n,{timeout:30000});
}
async function open(variant,width,label){
 const context=await browser.newContext({viewport:{width,height:width===390?844:720},
  recordVideo:{dir:out,size:{width,height:width===390?844:720}}});
 const page=await context.newPage();
 page.on('pageerror',error=>report.errors.push({label,error:String(error)}));
 await page.goto('http://127.0.0.1:'+server.address().port+'/'+variant);
 await page.waitForFunction(()=>window.__tinyKingdom?.getFrameProfile().totalFrames>0,null,{timeout:150000});
 await page.evaluate(()=>{window.__tinyKingdom.setSpeed(0);window.__tinyKingdom.reset();});
 return {page,context};
}
async function fixtureWorld(){
 const {page,context}=await open('before',1024,'fixture-generation');
 try{
  const initial=await page.evaluate(()=>window.__tinyKingdom.exportSnapshot());
  const harvest=await page.evaluate(()=>{
   const g=window.__tinyKingdom;
   for(let tick=0;tick<720*5;tick++){
    g.step(1/30);
    if(tick%5===0&&g.getHarvestInteractionAudit().active)return g.exportSnapshot();
   }
   return null;
  });
  assert.ok(harvest,'Original seeded village must reach a real farmer shift');
  // Check every ten genuine ticks so a real short transport is not skipped.
  const freight=await page.evaluate(()=>{
   const g=window.__tinyKingdom;
   for(let tick=0;tick<720*80;tick++){
    g.step(1/30);
    if(tick%10)continue;
    const delivery=g.getActiveDeliveries().find(d=>d.stage==='travel'&&d.escrowed&&
     d.remaining>2&&Math.hypot(d.x,d.z-5)<17);
    if(delivery)return {snapshot:g.exportSnapshot(),id:delivery.id,citizen:delivery.citizen};
   }
   return null;
  });
  assert.ok(freight,'Original rules must produce an actual loaded courier near market');
  const quiet=await page.evaluate(()=>{
   const g=window.__tinyKingdom;
   const provisions=new Set(['Traveling to market for provisions',
    'Collecting household provisions','Traveling home with provisions']);
   for(let tick=0;tick<720*40;tick++){
    g.step(1/30);if(tick%10)continue;
    if(g.getActiveWorksites().length||g.getActiveDeliveries().length)continue;
    // Inspect the actual saved activities; the public state summary omits them.
    const snapshot=g.exportSnapshot(),original=snapshot.payload.people;
    if(original.some(p=>p.activity==='Harvesting grain'||
      p.activity.startsWith('Traveling to ')||provisions.has(p.activity)))continue;
    if(original.some(p=>p.job==='farmer'))return snapshot;
   }
   return null;
  });
  assert.ok(quiet,'Original simulation must reach an honest interval without work, freight or a buyer');
  report.fixtures={initial:initial.checksum,harvest:harvest.checksum,freight:freight.snapshot.checksum,
   quiet:quiet.checksum,parcel:freight.id,courier:freight.citizen};
  fs.writeFileSync(path.join(out,'original-fixtures.json'),JSON.stringify({initial,harvest,freight,quiet}));
  return {initial,harvest,freight,quiet};
 }finally{
  const video=page.video();await context.close();
  if(video)report.fixtureVideo=path.basename(await video.path());
  save();
 }
}
async function capture(variant,width,fixtures){
 const label=variant+'-'+width,{page,context}=await open(variant,width,label);
 const record={variant,width,scenes:[]};report.captures.push(record);save();
 try{
  for(const scene of ['overview','harvest','freight','quiet']){
   const snapshot=scene==='overview'?fixtures.initial:scene==='harvest'?fixtures.harvest:
    scene==='freight'?fixtures.freight.snapshot:fixtures.quiet;
   await page.evaluate(({snapshot,scene,id})=>{
    const g=window.__tinyKingdom;g.setSpeed(0);
    g.setCamera({yaw:.7,pitch:.7,zoom:34,focus:[0,0]});
    g.restoreSnapshot(snapshot);
    if(scene==='harvest')g.watchHarvestShift();
    if(scene==='freight')g.watchDelivery(id);
   },{snapshot,scene,id:fixtures.freight.id});
   if(scene==='quiet')await page.locator('#world-watch-life').click();
   await nextFrame(page);await nextFrame(page);
   const before=await page.evaluate(()=>window.__tinyKingdom.exportSnapshot());
   assert.equal(before.checksum,snapshot.checksum,'Camera selection cannot change saved authority');
   const selection=await page.evaluate(()=>({camera:window.__tinyKingdom.getCamera(),
    citizen:window.__tinyKingdom.getSelectedCitizen(),plan:window.__tinyKingdom.getCitizenCameraPlan(),
    currentWork:window.__tinyKingdom.getActiveWorksites(),foreground:window.__tinyKingdom.getForegroundResidentAudit()}));
   if(scene==='quiet'){
    assert.equal(selection.currentWork.length,0,'Waiting observer must not invent employment');
    assert.equal(selection.camera.follow,variant==='after',
     'Pinned source loses the quiet-world click; candidate follows a real waiting farmer');
    if(variant==='after'){
     assert.ok(selection.plan,'Waiting farmer uses the real physical follow camera');
     assert.ok(snapshot.payload.people.some(p=>p.name===selection.citizen&&p.job==='farmer'),
      'The selected farmer must already exist in the saved world');
    }
   }
   await page.screenshot({path:path.join(out,label+'-'+scene+'-start.png')});
   const samples=[];
   for(let frame=0;frame<24;frame++){
    // Identical real fixed-step inputs in both variants; each batch is drawn.
    await page.evaluate(()=>{for(let i=0;i<3;i++)window.__tinyKingdom.step(1/30);});
    await nextFrame(page);
    samples.push(await page.evaluate(()=>{
     const g=window.__tinyKingdom,frame=g.getPresentedCameraFrame();
     const gl=document.getElementById('world').getContext('webgl');
     return {time:g.getState().state.t,selected:g.getSelectedCitizen(),
      frame,post:frame?g.getMarketStructuralSightline(frame.eye,frame.target):null,
      plan:g.getCitizenCameraPlan(),cpu:g.getFrameProfile().latest,
      foreground:g.getForegroundResidentAudit(),skin:g.getForegroundSkinAudit(),
      triangles:g.renderStats().lastFrameTriangles,glError:gl?gl.getError():null};
    }));
   }
   const after=await page.evaluate(()=>({snapshot:window.__tinyKingdom.exportSnapshot(),
    metrics:window.__tinyKingdom.metrics(),profile:window.__tinyKingdom.getFrameProfile(),
    cadence:window.__tinyKingdom.getDrawCadenceAudit(),
    width:document.documentElement.scrollWidth,viewWidth:innerWidth}));
   assert.equal(after.width,after.viewWidth,'No horizontal overflow');
   assert.ok(samples.every(row=>row.glError===0),'Actual WebGL must remain error-free');
   assert.ok(samples.every(row=>row.triangles>0),'Original world must be drawn');
   assert.ok(after.metrics.citizens>=12,'All real citizens remain represented');
   const beforeRecord=report.captures.find(row=>row.variant==='before'&&row.width===width)
    ?.scenes.find(row=>row.scene===scene);
   if(variant==='after')assert.equal(after.snapshot.checksum,beforeRecord?.endChecksum,
    'Identical fixed steps must preserve byte-identical replay across camera changes');
   await page.screenshot({path:path.join(out,label+'-'+scene+'-end.png')});
   record.scenes.push({scene,selection,startChecksum:before.checksum,endChecksum:after.snapshot.checksum,
    metrics:after.metrics,profile:after.profile,cadence:after.cadence,samples});save();
  }
  // Verify visible touch controls and keyboard exit through the original UI.
  if(width===390){
   await page.locator('#mobile-transport-disclosure').click();
   const controls=await page.locator('#transport-actions button').evaluateAll(nodes=>nodes
    .filter(node=>getComputedStyle(node).display!=='none')
    .map(node=>{const b=node.getBoundingClientRect();return {id:node.id,width:b.width,height:b.height,
     inside:b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight};}));
   assert.ok(controls.length>2,'Playback/save controls are accessible');
   assert.ok(controls.every(c=>c.inside&&c.width>=44&&c.height>=44),'Visible mobile targets remain at least 44px');
   await page.locator('#transport-actions button').first().focus();
   await page.keyboard.press('Escape');
   assert.equal(await page.locator('#mobile-transport-disclosure').getAttribute('aria-expanded'),'false');
   record.controls=controls;
  }
  record.status='PASS';
 }catch(error){record.status='FAIL';record.error=String(error);throw error;}
 finally{
  const video=page.video();await context.close();
  if(video)record.video=path.basename(await video.path());
  save();
 }
}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const fixtures=await fixtureWorld();
  for(const width of [390,1024])for(const variant of ['before','after'])await capture(variant,width,fixtures);
  assert.deepEqual(report.errors,[],'No browser runtime errors');
  report.status='PASS';
 }catch(error){report.status='FAIL';report.failure=String(error);process.exitCode=1;console.error(error);}
 finally{save();if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})();
