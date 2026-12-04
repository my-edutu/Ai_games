'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { BattleRoyaleRuntime } = require('../dist/games/ai-battle-royale/src/runtime.js');
const { CompetitionLedger } = require('../dist/games/ai-battle-royale/src/competition.js');
const { DurableRoyaleStore } = require('./lib/royale-durability.cjs');

const root = path.resolve(__dirname, '..');
const publicRoot = path.join(root, 'public/ai-battle-royale');
const assets = new Map([
  ['index.html', 'index.html'], ['styles.css', 'styles.css'], ['app.js', 'app.js'],
  ['world.js', 'world.js'], ['characters.js', 'characters.js'], ['audio.js', 'audio.js'],
  ['broadcast.js', 'broadcast.js'],
  ['dev/index.html', 'dev/index.html'], ['dev/progress.js', 'dev/progress.js'],
  ['dev/progress.json', 'dev/progress.json'],
]);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg':'image/jpeg', '.webp': 'image/webp', '.mp4':'video/mp4', '.webm':'video/webm', '.ttf':'font/ttf', '.txt':'text/plain; charset=utf-8' };
const headers = {
  'cache-control': 'no-store', 'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'",
};
function json(res, status, data) {
  res.writeHead(status, { ...headers, 'content-type': types['.json'] });
  res.end(JSON.stringify(data));
}
function restoreSession(body){
  if(!body||Object.keys(body).sort().join(',')!=='authority,competition,storeVersion'||body.storeVersion!==1)throw new Error('Invalid competition checkpoint envelope');
  if(body.competition?.observation?.matchId==null)throw new Error('Paired session requires an observed competition binding');
  const runtime=BattleRoyaleRuntime.restore(body.authority),league=CompetitionLedger.restore(body.competition);
  league.observe(runtime.snapshot()); // Reject mismatched match/tick/checksum pairs.
  return {runtime,league};
}
function serve({port = 4177, seed = 'last-light-outpost-06', runtime, stateDirectory = null} = {}) {
  let league=new CompetitionLedger(),store=null,lastTick=Date.now(),fault=null,recoveryAttempts=0,lastRecoveryTick=0,shuttingDown=false;
  if(stateDirectory){store=new DurableRoyaleStore({directory:stateDirectory,restore:restoreSession});if(store.restored){runtime=store.restored.runtime;league=store.restored.league;}}
  runtime=runtime||new BattleRoyaleRuntime(seed);
  league.observe(runtime.snapshot());
  let current={...runtime.snapshot(),competition:league.snapshot()};
  const checkpoint=()=>({storeVersion:1,authority:runtime.checkpoint(),competition:league.checkpoint()});
  let verified=checkpoint(),previousPhase=current.phase,previousMatch=current.matchId,lastSaveTick=current.tick;
  if(store)store.schedule(verified);
  const interval = setInterval(() => {
    if (fault||shuttingDown) return;
    try {
      runtime.step();const game=runtime.snapshot();league.observe(game);current={...game,competition:league.snapshot()};lastTick=Date.now();
      const boundary=game.matchId!==previousMatch||game.phase!==previousPhase;
      if(boundary||game.tick-lastSaveTick>=100){verified=checkpoint();if(store)store.schedule(verified);lastSaveTick=game.tick;}
      previousPhase=game.phase;previousMatch=game.matchId;
      if(game.tick-lastRecoveryTick>1200)recoveryAttempts=0;
    }
    catch (error) {
      console.error(JSON.stringify({code:'SIMULATION_RECOVERY',attempt:recoveryAttempts+1,message:String(error.message).slice(0,200)}));
      if(++recoveryAttempts<=2){
        try{const restored=restoreSession(verified);runtime=restored.runtime;league=restored.league;lastRecoveryTick=runtime.snapshot().tick;current={...runtime.snapshot(),competition:league.snapshot()};previousPhase=current.phase;previousMatch=current.matchId;}
        catch{fault='SIMULATION_QUARANTINED';}
      }else fault='SIMULATION_QUARANTINED';
    }
  }, 50);
  const server = http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { json(res, 405, {error: 'Read-only stream'}); return; }
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://local.invalid').pathname); }
    catch { json(res, 400, {error: 'Invalid request'}); return; }
    if (pathname === '/' || pathname === '/royale') { res.writeHead(302, {location: '/royale/'}); res.end(); return; }
    if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    if (pathname === '/royale/state') { json(res, fault ? 503 : 200, fault ? {error: fault} : current); return; }
    if (pathname === '/royale/competition') { json(res, fault ? 503 : 200, fault ? {error:fault}:current.competition); return; }
    if (pathname === '/royale/health') {
      const durability=store?store.status:{mode:'ephemeral'};
      json(res, fault||durability.error ? 503 : 200, {status:fault?'quarantined':durability.error?'durability-degraded':'healthy',tick:current.tick,matchId:current.matchId,lastStepAgeMs:Date.now()-lastTick,recoveryAttempts,durability}); return;
    }
    let file;
    const route = pathname === '/royale/' ? 'index.html' : pathname === '/royale/dev/' ? 'dev/index.html' : pathname.slice('/royale/'.length);
    if (pathname.startsWith('/royale/') && assets.has(route)) file = path.join(publicRoot, assets.get(route));
    if (pathname === '/royale/vendor/three.module.js') file = path.join(root, 'node_modules/three/build/three.module.js');
    if (pathname === '/royale/vendor/three.core.js') file = path.join(root, 'node_modules/three/build/three.core.js');
    if (/^\/royale\/dev\/captures\/[a-z0-9-]+\.(png|jpg|mp4|webm|json)$/.test(pathname)) file = path.join(publicRoot, 'dev/captures', path.basename(pathname));
    if (/^\/royale\/fonts\/(DejaVuSans(-Bold)?\.ttf|LICENSE\.txt)$/.test(pathname))file=path.join(publicRoot,'fonts',path.basename(pathname));
    if (!file || !fs.existsSync(file)) { json(res, 404, {error: 'Not found'}); return; }
    const stat = fs.statSync(file);
    const fileHeaders={...headers,'content-type':types[path.extname(file)]||'application/octet-stream','accept-ranges':'bytes'};
    let start=0,end=stat.size-1,status=200;
    if(req.headers.range){
      const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
      if(!match||(!match[1]&&!match[2])){res.writeHead(416,{...fileHeaders,'content-range':`bytes */${stat.size}`});res.end();return;}
      start=match[1]?Number(match[1]):Math.max(0,stat.size-Number(match[2]));end=match[1]&&match[2]?Number(match[2]):end;
      end=Math.min(end,stat.size-1);
      if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end){res.writeHead(416,{...fileHeaders,'content-range':`bytes */${stat.size}`});res.end();return;}
      status=206;fileHeaders['content-range']=`bytes ${start}-${end}/${stat.size}`;
    }
    res.writeHead(status, {...fileHeaders, 'content-length':end-start+1});
    if (req.method === 'HEAD') { res.end(); return; }
    const stream = fs.createReadStream(file,{start,end});
    stream.on('error', () => res.destroy()); stream.pipe(res);
  });
  server.requestTimeout = 10000; server.headersTimeout = 10000;
  let shutdownPromise;
  const shutdown=(persist=true)=>{
    if(shutdownPromise)return shutdownPromise;
    shuttingDown=true;clearInterval(interval);
    shutdownPromise=(async()=>{
      let failure;
      try{if(persist&&store){store.schedule(checkpoint());await store.flush();}}
      catch(error){failure=error;}
      finally{
        await new Promise(resolve=>server.close(()=>resolve()));
        if(store)try{await store.close();}catch(error){failure=failure||error;}
      }
      if(failure)throw failure;
    })();
    return shutdownPromise;
  };
  const logCloseError=error=>console.error(JSON.stringify({code:'CHECKPOINT_CLOSE_FAILED',message:String(error.message).slice(0,200)}));
  server.on('close',()=>{if(!shutdownPromise)shutdown().catch(logCloseError);});
  server.on('error',error=>{console.error(JSON.stringify({code:'HOST_ERROR',message:String(error.message).slice(0,200)}));shutdown(false).catch(logCloseError);});
  server.shutdown=()=>shutdown();
  server.listen(port, '0.0.0.0', () => console.log(`LAST LIGHT — http://localhost:${server.address().port}/royale/ | progress: /royale/dev/`));
  return server;
}
if (require.main === module) {
  const arg = process.argv.find(value => value.startsWith('--port='));
  const port = Number(arg ? arg.slice(7) : process.env.PORT || 4177);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new RangeError('Invalid port');
  const stateDirectory=process.env.ROYALE_EPHEMERAL==='1'?null:process.env.ROYALE_STATE_DIR||path.join(root,'games/ai-battle-royale/.state');
  const server = serve({port, seed: process.env.ROYALE_SEED || 'last-light-outpost-06',stateDirectory});
  server.on('error',()=>{process.exitCode=1;});
  const stop = () => server.shutdown().then(()=>process.exit(0),error=>{console.error(String(error.message));process.exit(1);});
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}
module.exports = {serve,restoreSession};
