'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const hash=payload=>crypto.createHash('sha256').update(JSON.stringify(payload)).digest('hex');
const parseFile=(file,limit)=>{
  const stat=fs.statSync(file);if(!stat.isFile()||stat.size>limit)throw new Error('Checkpoint exceeds file budget');
  return JSON.parse(fs.readFileSync(file,'utf8'));
};

/** Single-host ownership; two atomic alternating slots retain one verified fallback. */
class DurableRoyaleStore {
  constructor({directory,restore,maxBytes=1024*1024}){
    if(typeof restore!=='function')throw new TypeError('Checkpoint restore validator is required');
    this.directory=path.resolve(directory);this.restore=restore;this.maxBytes=maxBytes;
    this.token=crypto.randomUUID();this.lease=null;
    this.generation=0;this.lastSavedAt=null;this.lastError=null;this.pending=null;this.writing=null;this.closed=false;this.restored=null;this.recoveredFromFallback=false;
    try{
      fs.mkdirSync(this.directory,{recursive:true,mode:0o700});this.acquire();
      const candidates=[];let existing=0,invalid=0;
      for(let slot=0;slot<2;slot++){
        const file=path.join(this.directory,`checkpoint-${slot}.json`);
        if(!fs.existsSync(file))continue;existing++;
        try{
          const record=parseFile(file,this.maxBytes);
          if(!record||Object.keys(record).sort().join(',')!=='body,checksum,generation,storeVersion'||record.storeVersion!==1||!Number.isSafeInteger(record.generation)||record.generation<1)throw new Error('Invalid durable envelope');
          const {checksum,...payload}=record;if(checksum!==hash(payload))throw new Error('Durable checksum mismatch');
          candidates.push({generation:record.generation,value:this.restore(record.body)});
        }catch{invalid++;}
      }
      candidates.sort((a,b)=>b.generation-a.generation);
      if(existing&&!candidates.length)throw new Error('No verified checkpoint is recoverable; refusing a silent reset');
      if(candidates.length){this.generation=candidates[0].generation;this.restored=candidates[0].value;this.recoveredFromFallback=invalid>0;}
    }catch(error){this.release();throw error;}
  }
  acquire(){
    if(Number(process.versions.node.split('.')[0])<24)throw new Error('Persistent AI Battle Royale hosting requires Node.js 24 or newer');
    // This candidate makes a cold protocol switch. Never ignore an earlier live writer.
    if(['writer.lock','writer.reclaim'].some(name=>fs.existsSync(path.join(this.directory,name))))throw new Error('Legacy writer ownership must be stopped and verified before migration');
    const {DatabaseSync}=require('node:sqlite');
    try{
      this.lease=new DatabaseSync(path.join(this.directory,'writer.sqlite'));
      this.lease.exec('PRAGMA busy_timeout=0; BEGIN EXCLUSIVE;');
    }catch(error){this.release();throw new Error(`Competition writer unavailable: ${error.message}`,{cause:error});}
    // The OS releases SQLite's lock after process death, including death during acquisition.
    // Keep this connection/transaction alive until JSON writes finish; never rotate its file.
    for(const name of fs.readdirSync(this.directory))if(/^checkpoint-[01]\.json\.[0-9a-f-]{36}\.pending$/.test(name))fs.rmSync(path.join(this.directory,name),{force:true});
  }
  assertOwner(){
    if(this.closed)throw new Error('Durable writer is closed');
    if(!this.lease?.isTransaction)throw new Error('Durable writer ownership lost');
  }
  get status(){return{generation:this.generation,lastSavedAt:this.lastSavedAt,pending:this.pending?1:0,writing:!!this.writing,error:this.lastError?'CHECKPOINT_WRITE_FAILED':null,recoveredFromFallback:this.recoveredFromFallback};}
  schedule(body){
    this.assertOwner();
    const json=JSON.stringify(body);if(Buffer.byteLength(json)>this.maxBytes-512)throw new Error('Checkpoint exceeds file budget');
    const copied=JSON.parse(json);this.restore(copied); // Validate before queuing, not only after a crash.
    this.pending=copied;
    this.kick();
  }
  kick(){
    if(!this.writing&&this.pending){this.writing=this.drain().finally(()=>{this.writing=null;this.kick();});}
  }
  async drain(){
    while(this.pending){
      const body=this.pending;this.pending=null;
      const generation=this.generation+1;
      const payload={storeVersion:1,generation,body};const record={...payload,checksum:hash(payload)};
      const target=path.join(this.directory,`checkpoint-${generation%2}.json`),temporary=`${target}.${this.token}.pending`;
      let handle;
      try{
        this.assertOwner();handle=await fs.promises.open(temporary,'w',0o600);
        await handle.writeFile(JSON.stringify(record));await handle.sync();await handle.close();handle=null;
        this.assertOwner();await fs.promises.rename(temporary,target);
        // Make the directory entry durable too where the filesystem supports it.
        const dir=await fs.promises.open(this.directory,'r');try{await dir.sync();}finally{await dir.close();}
        this.generation=generation;this.lastSavedAt=Date.now();this.lastError=null;
      }catch(error){
        this.lastError=error;this.pending=null;
        if(handle)await handle.close().catch(()=>{});
        await fs.promises.rm(temporary,{force:true}).catch(()=>{});
        return;
      }
    }
  }
  async flush(){while(this.writing||this.pending){this.kick();await this.writing;}if(this.lastError)throw this.lastError;}
  release(){
    const lease=this.lease;this.lease=null;if(lease)lease.close();
  }
  async close(){
    if(this.closed)return;
    try{await this.flush();}finally{this.release();this.closed=true;}
  }
}
module.exports={DurableRoyaleStore};
