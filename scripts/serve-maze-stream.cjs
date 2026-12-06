'use strict';
const fs=require('node:fs');const http=require('node:http');const path=require('node:path');const{checksum}=require('../dist/packages/replay/src/index.js');const{MazeRuntime}=require('../dist/games/ai-maze-escape/src/runtime/run.js');const{buildMazeRenderSnapshot}=require('../dist/games/ai-maze-escape/src/presentation/snapshot.js');const{MazePresentationController}=require('../dist/games/ai-maze-escape/src/presentation/controller.js');
const{GUARDIAN_COURT_SEED,GUARDIAN_COURT_CONFIG}=require('./maze-flagship-chapter.cjs');
const ROOT=path.resolve(__dirname,'..'),PUBLIC_ROOT=path.join(ROOT,'public','ai-maze-escape'),STREAM_CONFIG=Object.freeze({width:17,height:11,profile:'chambers',level:4,intermissionTicks:12,maxTicks:18000,visibilityRadius:3,loopChancePermille:170,keyCount:2,trapCount:5,threatCount:1,memoryTtl:400,noProgressTicks:3000,repairAttempts:3});
function createSession(seed='maze-stream-reference',config=STREAM_CONFIG,policy='partial-observation'){const runtime=MazeRuntime.create(config,seed,{policy}),controller=new MazePresentationController({replayCapacity:360,maxEntities:2048,muted:false});controller.accept(buildMazeRenderSnapshot(runtime.state),runtime.drainEvents());return{runtime,controller,presentationExtraDelayMs:0}}
function advance(session){
  if(session.halted)throw new Error('The expedition source is safely paused');
  session.presentationExtraDelayMs=0;
  // A failed step can mutate several authority fields before throwing. Keep a
  // validated checkpoint so retry cannot continue a half-applied adventure.
  // The legacy stream retains its existing behavior and checksums.
  const checkpoint=session.runtime.state.adventure?encodeMazeSnapshot(session.runtime):null;
  const replay=checkpoint?session.controller.replayWindow(360):null;
  try{
    session.runtime.step();
    const intermediate=session.runtime.drainPresentationFrames();
    let events=session.runtime.drainEvents();
    for(const frame of intermediate){
      // Preserve the actual accepted action before a guardian's same-step
      // recovery. Events stay with their real public phase, in sequence.
      const phaseEvents=events.filter(event=>event.seq<=frame.throughEventSeq);
      events=events.filter(event=>event.seq>frame.throughEventSeq);
      if(!session.controller.accept(frame.snapshot,phaseEvents).accepted)throw new Error('Adventure presentation rejected its intermediate frame');
      session.presentationExtraDelayMs+=adventurePresentationDelay(frame.snapshot);
    }
    const accepted=session.controller.accept(buildMazeRenderSnapshot(session.runtime.state),events);
    if(checkpoint&&!accepted.accepted)throw new Error('Adventure presentation rejected its authority frame');
    if(accepted.accepted&&session.controller.diagnostic().failed)session.controller.rebuildFromLatest();
    return accepted;
  }catch(error){
    session.presentationExtraDelayMs=0;
    if(checkpoint){
      try{
        session.runtime=restoreMazeRuntime(checkpoint);
        // Rebuild only already accepted public history, without replaying old
        // sounds. This also discards any partial failed presentation mutation.
        const controller=new MazePresentationController({replayCapacity:360,maxEntities:2048,muted:false});
        for(const snapshot of replay)if(!controller.accept(snapshot,[]).accepted)throw new Error('Safe public replay was rejected');
        session.controller=controller;
      }catch(recoveryError){session.halted=true;session.controller.failOutput('The expedition source is safely paused');throw recoveryError;}
    }
    session.controller.failOutput('The expedition source is recovering');
    throw error;
  }
}
function assets(){return PUBLIC_ASSETS.map(name=>path.join(PUBLIC_ROOT,name)).concat(['three.module.js','three.core.js'].map(name=>path.join(ROOT,'node_modules','three','build',name)))}
function privacySafe(snapshot,seed){const text=JSON.stringify(snapshot);return!('seed'in snapshot)&&!('runId'in snapshot)&&!('world'in snapshot)&&!('passages'in snapshot)&&!text.includes(seed)&&!text.includes('shortestSolutionLength')}
function verifyRestart(){const session=createSession('maze-restart-probe',{...STREAM_CONFIG,width:9,height:7,keyCount:0,trapCount:0,threatCount:0,intermissionTicks:1,maxTicks:2000},'oracle-test'),first=buildMazeRenderSnapshot(session.runtime.state);let guard=0;while(session.runtime.state.lifecycle==='running'&&guard++<2000)advance(session);if(session.runtime.state.result?.reason!=='escape')return false;advance(session);advance(session);const next=buildMazeRenderSnapshot(session.runtime.state);return next.runToken!==first.runToken&&next.tick===0&&session.controller.frame().scene==='normal'}
function selfTest(){const seed='maze-phase3-self-test',first=createSession(seed),second=createSession(seed);let recoveryVerified=false;for(let i=0;i<500;i++){const accepted=advance(first);second.runtime.step();if(!accepted.accepted)throw new Error(`presentation rejection: ${accepted.reason}`);if(i===0){first.controller.failOutput('synthetic renderer fault');if(first.controller.frame().scene!=='recovery')throw new Error('recovery scene missing');recoveryVerified=first.controller.rebuildFromLatest().recovered}if(first.runtime.state.lifecycle!=='running'||second.runtime.state.lifecycle!=='running')break}const snapshot=buildMazeRenderSnapshot(first.runtime.state),browserAssets=assets().every(file=>fs.existsSync(file)&&fs.statSync(file).size>128),source=browserAssets?fs.readFileSync(path.join(PUBLIC_ROOT,'app.js'),'utf8'):'',boundedSource=source.includes('MAX_TRAIL=240')&&!source.includes('innerHTML'),restartObserved=verifyRestart(),authorityStable=checksum(first.runtime.state)===checksum(second.runtime.state),missingRoutes=unservedPublicImports(),report={ok:authorityStable&&browserAssets&&missingRoutes.length===0&&boundedSource&&privacySafe(snapshot,seed)&&recoveryVerified&&restartObserved,authorityStable,browserAssets,missingRoutes,boundedSource,snapshotPrivacySafe:privacySafe(snapshot,seed),recoveryVerified,restartObserved,finalTick:first.runtime.state.tick,finalRunToken:snapshot.runToken,authorityChecksum:snapshot.authorityChecksum,presentation:first.controller.diagnostic()};process.stdout.write(`${JSON.stringify(report)}\n`);process.exitCode=report.ok?0:1}
const STEP_DURATION_MS = 360;
const {ADVENTURE_CONFIG,BALLAST_CONFIG,adventureChapter,adventurePresentationDelay,boundedMazeViewport}=require('./maze-adventure-config.cjs');
const {encodeMazeSnapshot,restoreMazeRuntime}=require('../dist/games/ai-maze-escape/src/persistence/snapshot.js');
// Host presentation cadence only: one deterministic runtime decision per
// tick, with a longer visible warning and earned counter for this layout.
function publicPresentationDelay(before,after){
  if(['tideglass-resonance-v1','tideglass-ballast-v1'].includes(after?.layoutId)){
    return adventurePresentationDelay(after);
  }
  if(after?.layoutId!=='guardian-court-v1'||after.lifecycle!=='running'||after.result
    ||!before||before.runToken!==after.runToken||after.tick!==before.tick+1
    ||!Array.isArray(after.threats)||!Array.isArray(before.threats))return STEP_DURATION_MS;
  for(const threat of after.threats){
    if(!after.visibleCells?.includes(threat.cell))continue;
    const previous=before.threats.find(t=>t.id===threat.id&&before.visibleCells?.includes(t.cell));
    if(threat.lanternParried===true&&previous&&previous.lanternParried!==true)return 1650;
    if(threat.lanternParried!==true&&!previous)return 950;
  }
  return STEP_DURATION_MS;
}
const PUBLIC_ASSETS = ['index.html', 'styles.css', 'ux-v2.css', 'gameplay-hud.css', 'app.js', 'scene.js', 'characters.js', 'world.js', 'gate-moment.mjs', 'pickup-story-camera.mjs', 'guardian-duel-camera.mjs', 'map-view.mjs', 'public-lantern-encounter.mjs', 'public-counter-moment.mjs', 'public-counter-impact.mjs', 'audio.js', 'progress.html', 'progress.css', 'progress.js', 'progress.json'];
PUBLIC_ASSETS.push('adventure.html','adventure.css','adventure-app.js','adventure-scene.js','adventure-world.js','adventure-motion.mjs','adventure-ballast.mjs','adventure-rig.js','adventure-pose.js','adventure-audio.js','fonts/tideglass-sans.woff','fonts/tideglass-serif.woff','fonts/LICENSE.txt');
PUBLIC_ASSETS.push('textures/tideglass-plaster-v1.webp','textures/tideglass-limestone-v1.webp',
  'textures/tideglass-timber-v1.webp','textures/tideglass-enamel-v1.webp');

// Keep the explicit security allowlist, but require every STATIC first-party
// module import to be reachable from it. A missing asset previously made the
// entire live 3D stage silently fail before the first public snapshot.
function unservedPublicImports(){
  const served=new Set(PUBLIC_ASSETS.concat(['vendor/three.module.js','vendor/three.core.js']));
  const missing=[];
  for(const name of PUBLIC_ASSETS.filter(name=>/\.(?:mjs|js)$/.test(name))){
    const file=path.join(PUBLIC_ROOT,name);
    if(!fs.existsSync(file)){missing.push(name);continue}
    const source=fs.readFileSync(file,'utf8');
    for(const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"](\.\/[^'"]+)['"]/g)){
      const target=path.posix.normalize(path.posix.join(path.posix.dirname(name),match[1]));
      if(!served.has(target))missing.push(`${name} -> ${target}`);
    }
  }
  return missing;
}
const CAPTURES = ['baseline-desktop.png', 'desktop.png', 'mobile-portrait.png', 'mobile-landscape.png', 'character-detail.png', 'danger.png', 'result.png', 'progress.png', 'overview.png', 'high-contrast.png', 'clean-feed.png'];
function contentType(file) {
  const type = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.webm':'video/webm','.mp4':'video/mp4','.woff':'font/woff','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8'};
  return type[path.extname(file)] || 'application/octet-stream';
}
function sendJson(response,status,value) {
  const body=JSON.stringify(value);
  response.writeHead(status,{'content-type':'application/json; charset=utf-8','content-length':Buffer.byteLength(body),'cache-control':'no-store','x-content-type-options':'nosniff'});
  response.end(body);
}
function sendFile(response,file,request={method:'GET',headers:{}}) {
  if(!fs.existsSync(file)||!fs.statSync(file).isFile()){response.writeHead(404);response.end('Not found');return}
  const size=fs.statSync(file).size;
  const headers={'content-type':contentType(file),'accept-ranges':'bytes','cache-control':file.endsWith('.html')||file.endsWith('.json')?'no-store':'public, max-age=300','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors *",'referrer-policy':'no-referrer','x-content-type-options':'nosniff'};
  let start=0,end=size-1,status=200;
  if(request.headers.range){
    const range=/^bytes=(\d*)-(\d*)$/.exec(request.headers.range);
    if(!range||(!range[1]&&!range[2])){response.writeHead(416,{'content-range':`bytes */${size}`});response.end();return;}
    if(range[1]){start=Number(range[1]);end=range[2]?Math.min(size-1,Number(range[2])):size-1;}
    else start=Math.max(0,size-Number(range[2]));
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=size){response.writeHead(416,{'content-range':`bytes */${size}`});response.end();return;}
    status=206;headers['content-range']=`bytes ${start}-${end}/${size}`;
  }
  headers['content-length']=Math.max(0,end-start+1);response.writeHead(status,headers);
  if(request.method==='HEAD'||size===0){response.end();return;}
  const stream=fs.createReadStream(file,{start,end});
  stream.on('error',()=>response.destroy());response.on('close',()=>stream.destroy());stream.pipe(response);
}
function serve() {
  const argument=process.argv.find(value=>value.startsWith('--port='));
  const portIndex=process.argv.indexOf('--port');
  const port=Number(argument?.split('=')[1]??(portIndex>=0?process.argv[portIndex+1]:undefined)??process.env.PORT??4174);
  if(!Number.isInteger(port)||port<1||port>65535)throw new RangeError('port');
  const explicitSeed=process.env.MAZE_SEED;
  const chapter=process.argv.find(value=>value.startsWith('--chapter='))?.split('=')[1]??process.env.MAZE_CHAPTER??'adventure';
  if(!['adventure','ballast','legacy','procedural'].includes(chapter))throw new RangeError('chapter');
  const adventure=chapter==='adventure'||chapter==='ballast',selection=adventure?adventureChapter(chapter):null;
  const session=adventure?createSession(explicitSeed??selection.seed,selection.config)
    :explicitSeed||chapter==='procedural'?createSession(explicitSeed??'maze-stream-reference',STREAM_CONFIG)
    :createSession(GUARDIAN_COURT_SEED,GUARDIAN_COURT_CONFIG);
  let lastStepAt=Date.now(),simulationFault=false;
  let nextDelay=adventure?1100:STEP_DURATION_MS,interval;
  const schedule=()=>{
    interval=setTimeout(()=>{
      const before=session.controller.frame().snapshot;
      try{
        const accepted=advance(session);
        if(adventure&&!accepted.accepted)throw new Error('New adventure presentation rejected its authority frame');
        lastStepAt=Date.now();simulationFault=false;
        nextDelay=publicPresentationDelay(before,session.controller.frame().snapshot);
      }catch{
        simulationFault=true;nextDelay=STEP_DURATION_MS;
        session.controller.failOutput('public-safe simulation view unavailable');
      }
      schedule();
    },nextDelay+session.presentationExtraDelayMs);
    interval.unref();
  };
  schedule();
  // Explicit file routes preserve the public boundary and never expose node_modules.
  const routes=new Map(PUBLIC_ASSETS.map(name=>[`/maze/${name}`,path.join(PUBLIC_ROOT,name)]));
  routes.set('/maze',path.join(PUBLIC_ROOT,adventure?'adventure.html':'index.html'));
  routes.set('/maze/',path.join(PUBLIC_ROOT,adventure?'adventure.html':'index.html'));
  routes.set('/maze/progress',path.join(PUBLIC_ROOT,'progress.html'));
  routes.set('/maze/progress/',path.join(PUBLIC_ROOT,'progress.html'));
  for(const name of ['three.module.js','three.core.js'])routes.set(`/maze/vendor/${name}`,path.join(ROOT,'node_modules','three','build',name));
  for(const name of CAPTURES)routes.set(`/maze/evidence/${name}`,path.join(ROOT,'evidence','maze-3d','captures',name));
  const server=http.createServer((request,response)=>{
    const url=new URL(request.url||'/','http://local.invalid');
    if(url.pathname==='/'){response.writeHead(302,{location:'/maze'});response.end();return}
    if(url.pathname==='/maze/state'){
      const {width,height}=boundedMazeViewport(Number(url.searchParams.get('w')||1920),Number(url.searchParams.get('h')||1080));
      const frame=session.controller.frame(width,height,{reducedMotion:url.searchParams.get('reducedMotion')==='1',cleanFeed:url.searchParams.get('cleanFeed')==='1'});
      let previousSnapshots=[],historyGap=false;
      const seenRun=url.searchParams.get('run'),seenRevision=Number(url.searchParams.get('after'));
      if(adventure&&seenRun&&url.searchParams.has('after')&&Number.isSafeInteger(seenRevision)){
        const recent=session.controller.replayWindow(30);
        const index=recent.findLastIndex(snapshot=>snapshot.runToken===seenRun&&snapshot.revision===seenRevision);
        if(index>=0)previousSnapshots=recent.slice(index+1,-1);
        else historyGap=true;
      }
      sendJson(response,200,{...frame,stepDurationMs:nextDelay,simulationStepDurationMs:adventure?1100:STEP_DURATION_MS,previousSnapshots,historyGap});return;
    }
    if(url.pathname==='/maze/health'){sendJson(response,simulationFault?503:200,{status:simulationFault?'degraded':'healthy',lastStepAgeMs:Math.max(0,Date.now()-lastStepAt),scene:session.controller.frame().scene});return}
    if(url.pathname==='/maze/replay'){sendJson(response,200,{frames:session.controller.replayWindow(90)});return}
    if(url.pathname==='/favicon.ico'){response.writeHead(204);response.end();return}
    const captureMatch=/^\/maze\/evidence\/([a-z0-9-]+\.(?:png|webp|jpg|webm|mp4|json|md|txt))$/.exec(url.pathname);
    const file=routes.get(url.pathname)||(captureMatch?path.join(ROOT,'evidence','maze-3d','captures',captureMatch[1]):undefined);
    if(!file){response.writeHead(404,{'content-type':'text/plain; charset=utf-8'});response.end('Not found');return}
    sendFile(response,file,request);
  });
  server.listen(port,'0.0.0.0',()=>process.stdout.write(`AI Maze Escape stream source listening on port ${port}\n`));
  const shutdown=()=>{clearTimeout(interval);server.close(()=>process.exit(0))};
  process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
}
module.exports={createSession,advance,publicPresentationDelay,ADVENTURE_CONFIG,BALLAST_CONFIG,STREAM_CONFIG,sendFile};
if(require.main===module){if(process.argv.includes('--self-test'))selfTest();else serve();}
