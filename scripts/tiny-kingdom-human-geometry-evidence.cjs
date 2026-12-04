'use strict';
// Full-world human anatomy comparison. Only shipped save/observe/fixed-step
// APIs are used. No inserted actors, hidden scenery, clock overrides or crops.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const crypto=require('node:crypto');
const cp=require('node:child_process');
const vm=require('node:vm');
const ROOT=path.resolve(__dirname,'..');
const BASELINE='0b17626e4181fd77dc635dad1890ff9161449a42';
const ORIGINAL='aec3e4b31de79c2393bf1e4e3759495e29af738d';
const SOURCE='public/tiny-kingdom/index.html';
const FIXTURE='tests/fixtures/tiny-kingdom-human-worlds.json';
const SAMPLES=8,TICKS_PER_SAMPLE=3,FIXED_STEP=1/30;
const hash=value=>crypto.createHash('sha256').update(
 typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value)).digest('hex');
function checksum(payload){
 let value=2166136261;const serialized=JSON.stringify(payload);
 for(let i=0;i<serialized.length;i++){value^=serialized.charCodeAt(i);value=Math.imul(value,16777619);}
 return (value>>>0).toString(16).padStart(8,'0');
}
function loadFixtures(){
 const fixtures=JSON.parse(fs.readFileSync(path.join(ROOT,FIXTURE),'utf8'));
 assert.equal(fixtures.provenance.generatedFromCommit,ORIGINAL);
 assert.equal(fixtures.provenance.validatedWithCommit,BASELINE);
 for(const [name,expected] of Object.entries({harvest:'80eb4eda',freight:'be4acd07'})){
  const scene=fixtures.scenes[name],snapshot=scene.snapshot;
  assert.equal(snapshot.checksum,expected,'Pinned original '+name+' world');
  assert.equal(checksum(snapshot.payload),expected,'Saved authority checksum verifies');
  assert.equal(hash(snapshot.payload),scene.snapshotPayloadSha256,'Complete saved payload is unchanged');
  assert.equal(snapshot.schema,1);assert.equal(snapshot.algorithm,'seeded-v1');
  assert.equal(snapshot.game,'tiny-ai-civilization');
  assert.ok(snapshot.payload.people.length>=12);
  const actor=snapshot.payload.people.find(p=>p.name===scene.actor);
  assert.ok(actor,'Original selected citizen exists in the complete save');
  if(name==='harvest'){
   assert.equal(actor.name,'Bram');assert.equal(actor.job,'farmer');
   assert.equal(actor.activity,'Harvesting grain');assert.equal(actor.path.length,0);
  }else{
   assert.equal(actor.name,'Isolde');assert.equal(actor.delivery.id,scene.parcelId);
   assert.equal(actor.delivery.escrowed,true);assert.equal(actor.delivery.stage,'travel');
   assert.ok(actor.delivery.amount>0&&actor.path.length>0);
  }
 }
 return fixtures;
}
const REQUIRED_APIS=['setSpeed','setCamera','restoreSnapshot','exportSnapshot','step',
 'watchHarvestShift','watchDelivery','getFrameProfile','getActorPresentationCoverageAudit',
 'getSelectedCitizen','getCamera','getPresentedCameraFrame','getCitizenCameraPlan',
 'getRigPose','getCitizenEmbodiment','getCitizenGaitAudit','getCitizenAnatomy',
 'getForegroundResidentAudit','getForegroundSkinAudit','getWorkingSkinAudit',
 'getWorkSkinPaletteAudit','getOriginalLiveCourierSkinAudit','getWorkdayCompositionAudit',
 'getSimulationTickDebtAudit','renderStats','metrics'];
function verifySource(source){
 const apiStart=source.indexOf('window.__tinyKingdom={');
 assert.ok(apiStart>=0,'Original inspection API is present');
 const api=source.slice(apiStart);
 for(const name of REQUIRED_APIS)assert.match(api,new RegExp('\\b'+name+'\\b'),name+' is declared');
 let scripts=0;
 for(const match of source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)){
  new vm.Script(match[1]);scripts++;
 }
 assert.ok(scripts>0,'The complete original game is compiled');
}
function compareCamera(actual,expected,label){
 const compare=(a,b,field)=>assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&
  Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b)),label+' '+field+' must match');
 for(const field of ['yaw','pitch','zoom'])compare(actual.camera[field],expected.camera[field],field);
 for(const field of ['focus'])actual.camera[field].forEach((v,i)=>compare(v,expected.camera[field][i],field+i));
 for(const field of ['eye','target'])actual.frame[field].forEach((v,i)=>compare(v,expected.frame[field][i],field+i));
 assert.equal(actual.camera.follow,expected.camera.follow,label+' follow mode');
}
function checkSample(row,scene){
 assert.equal(row.selected,scene.actor,'The same real actor remains selected');
 assert.equal(row.camera.follow,true);
 assert.ok(row.frame&&row.plan,'A completed frame and genuine camera plan exist');
 assert.equal(row.coverage.frameCurrent,true,'Body-path audit belongs to this authority frame');
 assert.equal(row.coverage.exactlyOneBodyPathPerCitizen,true,'Every real citizen has one original body path');
 assert.equal(row.coverage.people,row.population);
 assert.equal(row.glError,0,'Actual WebGL has no error');
 assert.ok(row.triangles>0&&row.triangles<160000,'Full scene remains below 160k drawn triangles');
 assert.equal(row.pageWidth,row.viewportWidth,'No horizontal page overflow');
 assert.equal(row.reducedMotion,true,'Shipped reduced-motion camera preference is explicit');
 assert.equal(row.tickDebt.simSpeedRequested,0,'Only the declared fixed steps advance authority');
 assert.ok(row.rig&&row.rig.arms.length===2&&row.rig.legs.length===2,'Actual articulated pose is recorded');
 for(const point of row.rig.arms.flatMap(a=>[a.shoulder,a.elbow,a.wrist])
  .concat(row.rig.legs.flatMap(l=>[l.hip,l.knee,l.ankle])))
  assert.ok(Array.isArray(point)&&point.length===3&&point.every(Number.isFinite),'Real joint endpoints are finite');
 const body=row.coverage.entries.find(p=>p.name===scene.actor);
 assert.ok(body&&body.bodyPath!=='missing'&&body.bodyPath!=='not-current');
 if(scene.actor==='Bram'){
  assert.equal(row.actor.activity,'Harvesting grain');assert.equal(row.rig.working,true);
  assert.ok(body.bodyPath.startsWith('resident-'),'The observed farmer must exercise the real GPU body');
  assert.equal(row.foreground.selectedWorksiteAdmission.physicallySkinned,true);
  assert.ok(row.skin.names.includes(scene.actor)&&row.skin.jointBuffers>0&&row.skin.jointFloats>0);
  assert.equal(row.palette.floatsPerPalette,13*16,'Original thirteen-joint palette is used');
 }else{
  assert.equal(row.actor.delivery?.id,scene.parcelId);assert.equal(row.actor.delivery?.escrowed,true);
  assert.equal(row.actor.delivery?.stage,'travel');assert.equal(row.rig.hauling,true);
  assert.equal(body.bodyPath,'original-cpu-detailed','Close loaded courier retains actual detailed body/contact rendering');
 }
}
async function main(){
 const fixtures=loadFixtures();
 verifySource(fs.readFileSync(path.join(ROOT,SOURCE),'utf8'));
 if(process.argv.includes('--verify-fixtures')){
  console.log('PASS immutable original harvest/freight saves, checksums and current source/API syntax');return;
 }
 const out=path.join(ROOT,'artifacts/tiny-kingdom-human-geometry');fs.mkdirSync(out,{recursive:true});
 const started=Date.now(),report={baseline:BASELINE,fixtureProvenance:fixtures.provenance,
  renderer:'Chromium SwiftShader software WebGL',
  scope:'Same saved world, real pose and camera before/after geometry comparison; no physical GPU FPS or whole-product acceptance claim',
  presentation:{reducedMotion:'reduce',clockOverrides:false,hiddenGeometry:false,croppedFrames:false,
   camera:'Shipped harvest/delivery observation is reselected at each fixed-step sample; camera and presented eye/target must match across variants'},
  inputs:{fixedStep:FIXED_STEP,ticksPerSample:TICKS_PER_SAMPLE,motionSamples:SAMPLES},
  captures:[],errors:[],status:'RUNNING'};
 const save=()=>fs.writeFileSync(path.join(out,'evidence.json'),JSON.stringify(report,null,2));
 const log=message=>console.log('['+((Date.now()-started)/1000).toFixed(1)+'s] '+message);
 const remainingMs=()=>{
  const remaining=10*60*1000-(Date.now()-started);
  if(remaining<1000)throw Error('Evidence time budget reached; preserving partial artifacts');
  return remaining;
 };
 save();let server,browser;
 const replays=new Map(),comparisons=new Map();
 try{
  const git=args=>cp.execFileSync('git',args,{cwd:ROOT,encoding:'utf8',maxBuffer:12*1024*1024}).trimEnd();
  const source={before:cp.execFileSync('git',['show',BASELINE+':'+SOURCE],
   {cwd:ROOT,encoding:'utf8',maxBuffer:12*1024*1024}),after:fs.readFileSync(path.join(ROOT,SOURCE),'utf8')};
  verifySource(source.before);report.candidate=git(['rev-parse','HEAD']);
  report.sources={before:{commit:BASELINE,sha256:hash(source.before),file:'source-before.html'},
   after:{commit:report.candidate,sha256:hash(source.after),file:'source-after.html'}};
  fs.writeFileSync(path.join(out,'source-before.html'),source.before);
  fs.writeFileSync(path.join(out,'source-after.html'),source.after);
  fs.copyFileSync(path.join(ROOT,FIXTURE),path.join(out,'original-human-worlds.json'));save();
  server=http.createServer((req,res)=>{
   if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return;}
   const key=req.url==='/before'?'before':req.url==='/after'?'after':null;
   res.writeHead(key?200:404,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});
   res.end(key?source[key]:'Not found');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const {chromium}=require('playwright');
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  for(const width of [390,1024])for(const variant of ['before','after']){
   const height=width===390?844:720,label=variant+'-'+width;
   const record={variant,width,height,status:'RUNNING',scenes:[]};report.captures.push(record);save();
   const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,
    locale:'en-US',colorScheme:'light',reducedMotion:'reduce',
    recordVideo:{dir:path.join(out,'raw-videos'),size:{width,height}}});
   const page=await context.newPage();page.setDefaultTimeout(45000);
   const video=page.video(),errorStart=report.errors.length;
   page.on('pageerror',error=>report.errors.push({capture:label,type:'pageerror',error:String(error)}));
   page.on('console',message=>{if(message.type()==='error')report.errors.push({capture:label,type:'console',error:message.text()});});
   try{
    log(label+' loading complete source');
    await page.goto('http://127.0.0.1:'+server.address().port+'/'+variant,
     {waitUntil:'domcontentloaded',timeout:Math.min(120000,remainingMs())});
    await page.waitForFunction(()=>Boolean(window.__tinyKingdom),null,{timeout:Math.min(120000,remainingMs())});
    await page.evaluate(names=>{
     const g=window.__tinyKingdom;g.setSpeed(0);
     for(const name of names)if(typeof g[name]!=='function')throw Error('Missing actual API '+name);
    },REQUIRED_APIS);
    for(const [name,scene] of Object.entries(fixtures.scenes)){
     const item={scene:name,actor:scene.actor,parcelId:scene.parcelId||null,
      startChecksum:scene.snapshot.checksum,status:'RUNNING',samples:[]};record.scenes.push(item);save();
     const setup=await page.evaluate(({snapshot,name,parcelId})=>{
      const g=window.__tinyKingdom;g.setSpeed(0);
      g.setCamera({yaw:.7,pitch:.7,zoom:34,focus:[0,0]});g.restoreSnapshot(snapshot);
      const before=g.exportSnapshot(),frameBefore=g.getFrameProfile().totalFrames;
      const selection=name==='harvest'?g.watchHarvestShift():g.watchDelivery(parcelId);
      return {before,after:g.exportSnapshot(),selection,frameBefore};
     },{snapshot:scene.snapshot,name,parcelId:scene.parcelId});
     assert.equal(hash(setup.before.payload),scene.snapshotPayloadSha256,'Restore preserves complete original authority');
     assert.equal(hash(setup.after),hash(setup.before),'Camera selection leaves authority unchanged');
     item.selection=setup.selection;
     const collect=async frameBefore=>{
      const handle=await page.waitForFunction(({frameBefore,actor})=>{
       const g=window.__tinyKingdom;
       if(g.getFrameProfile().totalFrames<=frameBefore)return false;
       const coverage=g.getActorPresentationCoverageAudit();if(!coverage.frameCurrent)return false;
       const snapshot=g.exportSnapshot(),index=snapshot.payload.people.findIndex(p=>p.name===actor);
       const gl=document.getElementById('world').getContext('webgl');
       return {snapshot,actor:snapshot.payload.people[index],population:snapshot.payload.people.length,
        time:snapshot.payload.state.t,selected:g.getSelectedCitizen(),camera:g.getCamera(),
        frame:g.getPresentedCameraFrame(),plan:g.getCitizenCameraPlan(),coverage,
        rig:g.getRigPose(index),embodiment:g.getCitizenEmbodiment(index),gait:g.getCitizenGaitAudit(index),
        anatomy:g.getCitizenAnatomy(),foreground:g.getForegroundResidentAudit(),skin:g.getForegroundSkinAudit(),
        compactSkin:g.getWorkingSkinAudit(),palette:g.getWorkSkinPaletteAudit(),
        courierSkin:g.getOriginalLiveCourierSkinAudit(),workday:g.getWorkdayCompositionAudit(),
        triangles:g.renderStats().lastFrameTriangles,fullSceneTriangles:g.renderStats().lastFrameFullSceneTriangles,
        glError:gl?gl.getError():null,pageWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth,
        reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,
        tickDebt:g.getSimulationTickDebtAudit(),frameProfile:g.getFrameProfile().latest};
      },{frameBefore,actor:scene.actor},{timeout:Math.min(120000,remainingMs())});
      try{return await handle.jsonValue();}finally{await handle.dispose();}
     };
     const register=(row,index)=>{
      checkSample(row,scene);
      row.checksum=row.snapshot.checksum;row.authoritySha256=hash(row.snapshot.payload);row.rigSha256=hash(row.rig);
      row.embodimentSha256=hash(row.embodiment);
      const replayKey=name+':'+index,priorReplay=replays.get(replayKey);
      if(priorReplay)assert.equal(row.authoritySha256,priorReplay,'Identical real fixed steps across sources and viewports');
      else replays.set(replayKey,row.authoritySha256);
      const cameraKey=width+':'+name+':'+index;
      if(variant==='before')comparisons.set(cameraKey,row);
      else{
       const prior=comparisons.get(cameraKey);assert.ok(prior,'Pinned before frame exists');
       compareCamera(row,prior,cameraKey);
       assert.equal(row.rigSha256,prior.rigSha256,'Same actual articulated pose before/after geometry change');
       assert.equal(row.embodimentSha256,prior.embodimentSha256,'Same actual head/torso pose before/after geometry change');
       assert.equal(row.coverage.entries.find(p=>p.name===scene.actor).bodyPath,
        prior.coverage.entries.find(p=>p.name===scene.actor).bodyPath,'Same actual human rendering path');
      }
      const snapshot=row.snapshot;delete row.snapshot;return snapshot;
     };
     const initial=await collect(setup.frameBefore);register(initial,0);
     assert.equal(initial.authoritySha256,scene.snapshotPayloadSha256,'Rendering cannot advance or change saved authority');
     item.initial=initial;
     await page.screenshot({path:path.join(out,label+'-'+name+'-start.png'),fullPage:false,
      timeout:Math.min(45000,remainingMs())});
     log(label+' '+name+' '+scene.actor+' start; '+initial.triangles+' triangles');
     let finalSnapshot;
     for(let sample=1;sample<=SAMPLES;sample++){
      remainingMs();
      const tick=await page.evaluate(({name,parcelId,ticks,dt})=>{
       const g=window.__tinyKingdom;
       for(let i=0;i<ticks;i++)g.step(dt);
       const before=g.exportSnapshot(),frameBefore=g.getFrameProfile().totalFrames;
       if(name==='harvest')g.watchHarvestShift();else g.watchDelivery(parcelId);
       return {before,after:g.exportSnapshot(),frameBefore};
      },{name,parcelId:scene.parcelId,ticks:TICKS_PER_SAMPLE,dt:FIXED_STEP});
      assert.equal(hash(tick.before),hash(tick.after),'Observation does not alter a real tick result');
      const row=await collect(tick.frameBefore);finalSnapshot=register(row,sample);
      assert.equal(row.authoritySha256,hash(tick.before.payload),'Completed draw leaves authoritative state unchanged');
      item.samples.push(row);save();log(label+' '+name+' completed '+sample+'/'+SAMPLES+' samples');
     }
     assert.ok(new Set([initial,...item.samples].map(s=>s.rigSha256)).size>1,
      'Reduced camera motion must not freeze the actual worker/courier joints');
     await page.screenshot({path:path.join(out,label+'-'+name+'-end.png'),fullPage:false,
      timeout:Math.min(45000,remainingMs())});
     const afterImage=await page.evaluate(()=>window.__tinyKingdom.exportSnapshot());
     assert.equal(hash(afterImage),hash(finalSnapshot),'Screenshot does not advance or change the fixed-step world');
     item.endChecksum=finalSnapshot.checksum;
     item.endSnapshot=label+'-'+name+'-end-world.json';
     fs.writeFileSync(path.join(out,item.endSnapshot),JSON.stringify(finalSnapshot));
     item.screenshots=[label+'-'+name+'-start.png',label+'-'+name+'-end.png'];
     item.status='PASS';save();
    }
    assert.equal(report.errors.length,errorStart,'No page or console errors in '+label);
    record.status='PASS';
   }catch(error){record.status='FAIL';record.error=String(error);throw error;}
   finally{
    await context.close();
    if(video){record.video=label+'-harvest-and-freight.webm';fs.renameSync(await video.path(),path.join(out,record.video));}
    save();
   }
  }
  report.status='PASS';log('PASS all matched human scenes, real pose changes and identical authority replays');
 }catch(error){report.status='FAIL';report.failure=String(error);process.exitCode=1;console.error(error);}
 finally{
  report.elapsedSeconds=(Date.now()-started)/1000;save();
  if(browser)await browser.close();if(server)await new Promise(resolve=>server.close(resolve));
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
