'use strict';
const {test,expect}=require('@playwright/test');
const {spawn}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
test('rule 3 genuine autonomous HTTP expedition produces actual WebGL footage and state receipts',async({page,request})=>{
 test.setTimeout(210000);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dungeon-renewal-'));
 const port=4187,url='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['scripts/serve-dungeon-stream.cjs','--port='+port],{env:{...process.env,DUNGEON_RULES:'3',DUNGEON_SEED:'gauntlet-corpus-v1-7',DUNGEON_STATE_FILE:path.join(dir,'checkpoint.json')},stdio:['ignore','pipe','pipe']});
 let output='';child.stdout.on('data',x=>{output=(output+x).slice(-12000)});child.stderr.on('data',x=>{output=(output+x).slice(-12000)});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));fs.mkdirSync('artifacts',{recursive:true});
 const samples=[],serverSamples=[];
 const receipt={kind:'REAL_LIVE_HTTP_WEBGL_NO_STATE_MUTATION',seed:'gauntlet-corpus-v1-7',authorityIntervalMs:350,head:process.env.GITHUB_SHA??null,softwareOnly:true,independentReview:false,commercialParity:false};
 try{
  await expect.poll(async()=>{try{return (await request.get(url+'/dungeon/health',{timeout:1500})).ok()}catch{return false}},{timeout:30000}).toBe(true);
  await page.goto(url+'/dungeon',{waitUntil:'domcontentloaded'});
  await expect.poll(()=>page.evaluate(()=>window.__DUNGEON_PUBLIC_STATE__?.rulesVersion),{timeout:60000}).toBe(3);
  await expect.poll(()=>page.evaluate(()=>window.__DUNGEON_RENDER_DIAGNOSTICS__?.triangles??0),{timeout:60000}).toBeGreaterThan(100);
  await expect.poll(()=>page.evaluate(()=>window.__DUNGEON_RENDER_DIAGNOSTICS__?.authored3D?.adventureCast?.loadedActors??0),{timeout:90000}).toBeGreaterThan(0);
  await expect.poll(()=>page.evaluate(()=>window.__DUNGEON_RENDER_DIAGNOSTICS__?.adventureMaterialStatus?.status??''),{timeout:90000}).toBe('loaded');
  const start=Date.now(),before=await page.evaluate(()=>({run:window.__DUNGEON_PUBLIC_STATE__.run,tick:window.__DUNGEON_PUBLIC_STATE__.tick}));
  await page.screenshot({path:'artifacts/dungeon-renewal-live-start.png',timeout:60000});
  // Sample genuine authority and the rendered client independently. No mocked transport, forced outcome, or retiming.
  while(Date.now()-start<45000){
   const server=await request.get(url+'/dungeon/state');expect(server.ok()).toBe(true);const s=await server.json();
   serverSamples.push({elapsedMs:Date.now()-start,run:s.run,tick:s.tick,floor:s.floor,checksum:s.checksum,gear:s.units.filter(u=>u.faction==='party').map(u=>({id:u.id,gear:u.gear,hp:u.hp})),last:s.gearMemory?.last});
   samples.push(await page.evaluate(()=>{const s=window.__DUNGEON_PUBLIC_STATE__,d=window.__DUNGEON_RENDER_DIAGNOSTICS__;return {run:s?.run,tick:s?.tick,floor:s?.floor,frame:d?.frame,triangles:d?.triangles,delivery:d?.frameDelivery,softwareWebGL:d?.softwareWebGL,cast:d?.authored3D?.adventureCast,materials:d?.adventureMaterialStatus,resources:d?.gpuResourceCounts}}));
   await new Promise(r=>setTimeout(r,1500));
  }
  const end=await page.evaluate(()=>({run:window.__DUNGEON_PUBLIC_STATE__.run,tick:window.__DUNGEON_PUBLIC_STATE__.tick}));
  expect(end.run>before.run||end.run===before.run&&end.tick>before.tick).toBe(true);
  await page.screenshot({path:'artifacts/dungeon-renewal-live-end.png',timeout:60000});
  expect(errors).toEqual([]);
 }finally{
  fs.writeFileSync('artifacts/dungeon-renewal-live-receipt.json',JSON.stringify({...receipt,samples,serverSamples,errors,serverOutput:output},null,2));
  child.kill('SIGTERM');await new Promise(resolve=>{if(child.exitCode!==null)resolve();else{child.once('exit',resolve);setTimeout(()=>{child.kill('SIGKILL');resolve()},3000).unref();}});fs.rmSync(dir,{recursive:true,force:true});
 }
});
