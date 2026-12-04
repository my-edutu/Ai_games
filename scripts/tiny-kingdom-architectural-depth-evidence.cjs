'use strict';
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{chromium}=require('playwright');
const source=fs.readFileSync('public/tiny-kingdom/index.html','utf8'),fixture=JSON.parse(fs.readFileSync('tests/fixtures/tiny-kingdom-human-worlds.json','utf8'));
const out='artifacts/tiny-kingdom-architectural-depth';fs.mkdirSync(out,{recursive:true});
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
(async()=>{
 const report={status:'RUNNING',sourceSha256:hash(source),scope:'matched actual saved worlds, light pass ON/OFF, software WebGL only',captures:[],errors:[]};
 const save=()=>fs.writeFileSync(out+'/evidence.json',JSON.stringify(report,null,2));
 fs.writeFileSync(out+'/source-after.html',source);save();
 const server=http.createServer((q,r)=>{if(q.url==='/favicon.ico'){r.writeHead(204);return r.end()}r.writeHead(200,{'content-type':'text/html'});r.end(source)});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
 try{
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const width of [1024,390]){
  const height=width===1024?720:844,ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',recordVideo:{dir:out+'/raw',size:{width,height}}});
  const page=await ctx.newPage(),video=page.video();page.on('pageerror',e=>report.errors.push(String(e)));
  try{
   await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>!!window.__tinyKingdom,null,{timeout:90000});
   assert.equal(await page.evaluate(()=>window.__tinyKingdom.renderer()),'webgl','Actual WebGL required; software Canvas is not evidence');
   for(const [name,scene] of Object.entries(fixture.scenes)){
    const rows=[];
    for(const enabled of [false,true]){
     const frameBefore=await page.evaluate(({scene,name,enabled})=>{
      const g=window.__tinyKingdom;g.setSpeed(0);g.setCamera({yaw:.7,pitch:.7,zoom:34,focus:[0,0]});
      g.restoreSnapshot(scene.snapshot);g.setArchitecturalDepthShadowForTesting(enabled);
      name==='harvest'?g.watchHarvestShift():g.watchDelivery(scene.parcelId);
      return g.getFrameProfile().totalFrames;
     },{scene,name,enabled});
     await page.waitForFunction(f=>window.__tinyKingdom.getFrameProfile().totalFrames>f,frameBefore,{timeout:90000});
     const row=await page.evaluate(()=>{
      const g=window.__tinyKingdom,gl=document.getElementById('world').getContext('webgl');
      return {snapshot:g.exportSnapshot(),camera:g.getCamera(),frame:g.getPresentedCameraFrame(),shadow:g.getArchitecturalDepthShadowAudit(),glError:gl.getError(),triangles:g.renderStats().lastFrameTriangles,profile:g.getFrameProfile().latest};
     });
     assert.equal(row.snapshot.checksum,scene.snapshot.checksum);
     assert.equal(hash(JSON.stringify(row.snapshot.payload)),scene.snapshotPayloadSha256);
     assert.equal(row.glError,0);assert.equal(row.shadow.enabled,enabled,'Daylight shadow toggle must exercise real map');
     if(enabled){assert.equal(row.shadow.error,null);assert.ok(row.shadow.resourceReady&&row.shadow.lastBuildSubmittedTriangles>0&&row.shadow.builds>0);}
     const capture=out+'/'+width+'-'+name+'-'+(enabled?'on':'off')+'.png';const png=await page.screenshot({path:capture});
     rows.push({enabled,checksum:row.snapshot.checksum,camera:row.camera,frame:row.frame,shadow:row.shadow,triangles:row.triangles,profile:row.profile,sha256:hash(png),capture});
     report.captures.push({width,scene:name,...rows.at(-1)});save();
    }
    assert.deepEqual(rows[0].camera,rows[1].camera);assert.deepEqual(rows[0].frame,rows[1].frame);
    assert.notEqual(rows[0].sha256,rows[1].sha256,'Rendered full-frame pixels must differ; image comparison remains manual');
   }
  }finally{await ctx.close();await video.saveAs(out+'/'+width+'-actual-world.webm');}
 }
 assert.deepEqual(report.errors,[]);report.status='PASS';save();
 }catch(error){report.status='FAIL';report.errors.push(String(error));save();throw error;}
 finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1});
