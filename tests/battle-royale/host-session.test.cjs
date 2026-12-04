'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {once}=require('node:events');
const http=require('node:http');
const {BattleRoyaleRuntime}=require('../../dist/games/ai-battle-royale/src/runtime.js');
const {CompetitionLedger}=require('../../dist/games/ai-battle-royale/src/competition.js');
const {DurableRoyaleStore}=require('../../scripts/lib/royale-durability.cjs');
const {serve,restoreSession}=require('../../scripts/serve-battle-royale-stream.cjs');

test('real host restores paired match and career state across restart and serves seekable evidence without write routes',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'last-light-host-'));
 let server,store;
 try{
  const runtime=new BattleRoyaleRuntime('host-session-continuation',{agentCount:4,matchTicks:200,intermissionTicks:20}),league=new CompetitionLedger();league.observe(runtime.snapshot());
  for(let i=0;i<2000&&runtime.snapshot().matchId<3;i++){runtime.step();league.observe(runtime.snapshot());}
  assert.equal(runtime.snapshot().matchId,3);
  store=new DurableRoyaleStore({directory:dir,restore:restoreSession});store.schedule({storeVersion:1,authority:runtime.checkpoint(),competition:league.checkpoint()});await store.close();
  server=serve({port:0,stateDirectory:dir});await once(server,'listening');
  let base=`http://127.0.0.1:${server.address().port}`;
  const before=await fetch(`${base}/royale/state`).then(r=>r.json());assert.equal(before.matchId,3);assert.ok(before.competition.careers.some(c=>c.appearances===2));
  assert.equal((await fetch(`${base}/royale/state`,{method:'POST'})).status,405);
  assert.equal((await fetch(`${base}/royale/fonts/DejaVuSans.ttf`,{headers:{range:'bytes=0-15'}})).status,206);
  assert.equal((await fetch(`${base}/royale/fonts/DejaVuSans.ttf`,{headers:{range:'bytes=99999999999999999-'}})).status,416);
  assert.equal((await fetch(`${base}/royale/dev/captures/20261204-baseline-matches.mp4`,{headers:{range:'bytes=0-15'}})).status,206);
  await server.shutdown();server=null;
  server=serve({port:0,stateDirectory:dir});await once(server,'listening');base=`http://127.0.0.1:${server.address().port}`;
  const after=await fetch(`${base}/royale/state`).then(r=>r.json());assert.equal(after.matchId,before.matchId);assert.ok(after.tick>=before.tick);
  assert.deepEqual(after.competition.careers,before.competition.careers,'restoring must not award completed games twice');
  assert.equal((await fetch(`${base}/royale/health`).then(r=>r.json())).status,'healthy');
 }finally{if(server)await server.shutdown();if(store)await store.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test('paired host restore refuses an unobserved ledger instead of silently losing recorded careers',()=>{
 const runtime=new BattleRoyaleRuntime('lost-ledger',{agentCount:2,matchTicks:200,intermissionTicks:20});
 while(runtime.snapshot().matchId<3)runtime.step();
 assert.throws(()=>restoreSession({storeVersion:1,authority:runtime.checkpoint(),competition:new CompetitionLedger().checkpoint()}),/observed|binding|paired/i);
});

test('failed listen releases the competition writer and shutdown is idempotent',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'last-light-listen-'));
 const occupied=http.createServer((_req,res)=>res.end());occupied.listen(0,'0.0.0.0');await once(occupied,'listening');
 let server,reopened;
 try{
  server=serve({port:occupied.address().port,stateDirectory:dir});const [error]=await once(server,'error');assert.equal(error.code,'EADDRINUSE');
  await new Promise(resolve=>setTimeout(resolve,100));
  assert.equal(fs.existsSync(path.join(dir,'writer.lock')),false,'failed startup must release its writer lease');
  await server.shutdown();await server.shutdown();
  reopened=serve({port:0,stateDirectory:dir});await once(reopened,'listening');
  await reopened.shutdown();await reopened.shutdown();reopened=null;
 }finally{
  if(server)await server.shutdown().catch(()=>{});if(reopened)await reopened.shutdown().catch(()=>{});
  await new Promise(resolve=>occupied.close(resolve));fs.rmSync(dir,{recursive:true,force:true});
 }
});
