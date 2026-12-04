'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {DurableRoyaleStore}=require('../../scripts/lib/royale-durability.cjs');
const directory=()=>fs.mkdtempSync(path.join(os.tmpdir(),'last-light-durable-'));
const restore=body=>{if(!body||!Number.isInteger(body.tick)||body.tick<0)throw new Error('Invalid tick');return body;};

test('durable store restores latest verified state and refuses a second live writer',async()=>{
  const dir=directory();const first=new DurableRoyaleStore({directory:dir,restore});
  try{
    assert.equal(first.restored,null);
    assert.throws(()=>new DurableRoyaleStore({directory:dir,restore}),/writer/i);
    first.schedule({tick:20});await first.flush();first.schedule({tick:40});await first.flush();
    await first.close();
    const next=new DurableRoyaleStore({directory:dir,restore});
    try{assert.deepEqual(next.restored,{tick:40});assert.equal(next.status.generation,2);}finally{await next.close();}
  }finally{await first.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test('corrupt newest generation falls back to the older verified checkpoint; all corrupt stops recovery',async()=>{
  const dir=directory();const first=new DurableRoyaleStore({directory:dir,restore});
  try{
    first.schedule({tick:20});await first.flush();first.schedule({tick:40});await first.flush();await first.close();
    fs.writeFileSync(path.join(dir,'checkpoint-0.json'),'{broken');
    const recovered=new DurableRoyaleStore({directory:dir,restore});
    assert.deepEqual(recovered.restored,{tick:20});assert.equal(recovered.status.recoveredFromFallback,true);await recovered.close();
    fs.writeFileSync(path.join(dir,'checkpoint-1.json'),'{broken');
    assert.throws(()=>new DurableRoyaleStore({directory:dir,restore}),/No verified checkpoint/);
    assert.equal(fs.existsSync(path.join(dir,'writer.lock')),false,'failed restoration releases ownership');
  }finally{await first.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test('ownership is recoverable after a dead local writer and strict state validation still applies',async()=>{
  const dir=directory();
  const child=spawnSync(process.execPath,['-e',`const{DurableRoyaleStore}=require(${JSON.stringify(require.resolve('../../scripts/lib/royale-durability.cjs'))});new DurableRoyaleStore({directory:${JSON.stringify(dir)},restore:x=>x});process.kill(process.pid,'SIGKILL');`]);assert.equal(child.signal,'SIGKILL');
  const store=new DurableRoyaleStore({directory:dir,restore});
  try{
    assert.throws(()=>store.schedule({tick:-1}),/Invalid tick/);
    store.schedule({tick:3});await store.flush();assert.equal(store.status.generation,1);
  }finally{await store.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test('pending persistence coalesces to a bounded latest state and flush retains that latest state',async()=>{
  const dir=directory();const store=new DurableRoyaleStore({directory:dir,restore});
  try{
    for(let tick=0;tick<500;tick++)store.schedule({tick});
    assert.ok(store.status.pending<=1);await store.flush();await store.close();
    const next=new DurableRoyaleStore({directory:dir,restore});
    try{assert.equal(next.restored.tick,499);assert.ok(next.status.generation<=2);}finally{await next.close();}
  }finally{await store.close();fs.rmSync(dir,{recursive:true,force:true});}
});

test('a process killed during ownership publication or recovery cannot strand the next writer',async()=>{
 for(const boundary of ['publication','reclaim']){
  const dir=directory();
  try{
   const script=`const fs=require('node:fs'),path=require('node:path');const mkdir=fs.mkdirSync;fs.mkdirSync=function(file,...args){const value=mkdir.call(fs,file,...args);if(path.basename(file)==='writer.lock')process.kill(process.pid,'SIGKILL');return value;};const{DatabaseSync}=require('node:sqlite'),exec=DatabaseSync.prototype.exec;DatabaseSync.prototype.exec=function(sql){if(sql.includes('BEGIN EXCLUSIVE')&&${JSON.stringify(boundary)}==='publication')process.kill(process.pid,'SIGKILL');const value=exec.call(this,sql);if(sql.includes('BEGIN EXCLUSIVE'))process.kill(process.pid,'SIGKILL');return value;};const {DurableRoyaleStore}=require(${JSON.stringify(require.resolve('../../scripts/lib/royale-durability.cjs'))});new DurableRoyaleStore({directory:${JSON.stringify(dir)},restore:x=>x});process.kill(process.pid,'SIGKILL');`;
   const child=spawnSync(process.execPath,['-e',script]);assert.equal(child.signal,'SIGKILL');
   const recovered=new DurableRoyaleStore({directory:dir,restore});await recovered.close();
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
 }
});

test('legacy ownership is never silently bypassed during the cold lock-protocol switch',()=>{
 const dir=directory();try{fs.mkdirSync(path.join(dir,'writer.lock'));assert.throws(()=>new DurableRoyaleStore({directory:dir,restore}),/Legacy writer/);}finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('failed orphan cleanup releases its acquired lease before propagating the startup error',async()=>{
 const dir=directory(),orphan=path.join(dir,'checkpoint-0.json.11111111-1111-1111-1111-111111111111.pending');
 fs.writeFileSync(orphan,'incomplete');const remove=fs.rmSync;
 try{
  fs.rmSync=function(file,...args){if(file===orphan)throw new Error('Injected orphan cleanup denial');return remove.call(fs,file,...args);};
  assert.throws(()=>new DurableRoyaleStore({directory:dir,restore}),/Injected orphan/);
  fs.rmSync=remove;const retry=new DurableRoyaleStore({directory:dir,restore});await retry.close();
 }finally{fs.rmSync=remove;fs.rmSync(dir,{recursive:true,force:true});}
});
