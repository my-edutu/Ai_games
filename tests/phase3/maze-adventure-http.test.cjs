'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {once}=require('node:events'),{spawn}=require('node:child_process');
const {sendFile}=require('../../scripts/serve-maze-stream.cjs');
const root=path.resolve(__dirname,'../..');

test('the recording endpoint streams exact byte ranges and rejects invalid seeks',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'maze-http-')),file=path.join(dir,'sample.webm');
  fs.writeFileSync(file,Buffer.from('0123456789'));
  const server=http.createServer((request,response)=>sendFile(response,file,request));
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const url=`http://127.0.0.1:${server.address().port}`;
  try{
    for(const [range,want,status,contentRange]of [
      [undefined,'0123456789',200,null],['bytes=2-5','2345',206,'bytes 2-5/10'],
      ['bytes=7-','789',206,'bytes 7-9/10'],['bytes=-3','789',206,'bytes 7-9/10'],
      ['bytes=8-100','89',206,'bytes 8-9/10']]){
      const response=await fetch(url,{headers:range?{range}:{}});
      assert.equal(response.status,status);assert.equal(response.headers.get('content-range'),contentRange);
      assert.equal(response.headers.get('accept-ranges'),'bytes');assert.equal(await response.text(),want);
    }
    const head=await fetch(url,{method:'HEAD',headers:{range:'bytes=1-4'}});
    assert.equal(head.status,206);assert.equal(head.headers.get('content-length'),'4');assert.equal(await head.text(),'');
    for(const range of ['bytes=10-','bytes=5-2','bytes=-0','bytes=','bytes=0-1,3-4','bytes=9007199254740993-']){
      const response=await fetch(url,{headers:{range}});assert.equal(response.status,416,range);
      assert.equal(response.headers.get('content-range'),'bytes */10');assert.equal(await response.text(),'');
    }
  }finally{await new Promise(resolve=>server.close(resolve));fs.rmSync(dir,{recursive:true,force:true});}
});

test('malformed viewport queries cannot crash the real autonomous HTTP host',{timeout:20000},async()=>{
  const reserve=http.createServer();reserve.listen(0,'127.0.0.1');await once(reserve,'listening');
  const port=reserve.address().port;await new Promise(resolve=>reserve.close(resolve));
  const child=spawn(process.execPath,['scripts/serve-maze-stream.cjs',`--port=${port}`,'--chapter=adventure'],{cwd:root,stdio:['ignore','pipe','pipe']});
  let errors='';child.stderr.on('data',chunk=>errors+=chunk);
  try{
    await new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(new Error(`Host startup timed out: ${errors}`)),10000);
      child.stdout.on('data',chunk=>{if(String(chunk).includes('listening')){clearTimeout(timeout);resolve();}});
      child.once('exit',code=>{clearTimeout(timeout);reject(new Error(`Host exited ${code}: ${errors}`));});
    });
    for(const [width,height,want]of [['NaN','Infinity',{width:1280,height:720}],
      ['-99','0',{width:320,height:180}],['1e300','1e300',{width:4096,height:2160}],
      ['123.4','250.6',{width:320,height:251}],['1280','720',{width:1280,height:720}]]){
      const response=await fetch(`http://127.0.0.1:${port}/maze/state?w=${width}&h=${height}`,{signal:AbortSignal.timeout(5000)});
      assert.equal(response.status,200);const frame=await response.json();
      assert.deepEqual(frame.layout.viewport,want);assert.ok(frame.snapshot.cells.length);
    }
    const health=await fetch(`http://127.0.0.1:${port}/maze/health`);
    assert.equal(health.status,200);assert.equal((await health.json()).status,'healthy');assert.equal(child.exitCode,null);
    assert.equal(errors,'');
  }finally{if(child.exitCode===null){child.kill('SIGTERM');await once(child,'exit');}}
});
