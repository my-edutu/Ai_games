'use strict';
// Native rendered evidence for the isolated recorded-physics study. This never
// supplies a physical action or calls the production tournament authority.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os'),crypto=require('node:crypto'),zlib=require('node:zlib');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const output=path.resolve(process.env.MARBLE_SPIRAL_OUTPUT||path.join(__dirname,'generated'));
const three=path.dirname(require.resolve('three'));
const production=path.resolve(__dirname,'../../public/complete-runtime');
const root=path.resolve(__dirname,'../../../..');
const allowed=new Map([
 ['/',['index.html','text/html',__dirname]],['/viewer.js',['viewer.js','text/javascript',__dirname]],['/study.css',['study.css','text/css',__dirname]],
 ['/vendor/three.module.js',['three.module.js','text/javascript',three]],['/vendor/three.core.js',['three.core.js','text/javascript',three]],
 ['/production/coastal-art.js',['coastal-art.js','text/javascript',production]],['/recording.json',['recording.json.gz','application/json',output]],
]);
async function main(){
 fs.mkdirSync(path.join(output,'video'),{recursive:true});
 const sourceFiles=['simulate.cjs','capture.cjs','viewer.js','index.html','study.css','package.json','package-lock.json'];
 const sources=sourceFiles.map(file=>({file,sha256:hash(fs.readFileSync(path.join(__dirname,file)))}));
 sources.push({file:'production/coastal-art.js',sha256:hash(fs.readFileSync(path.join(production,'coastal-art.js')))});
 const recording=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(output,'recording.json.gz'))));
 const rootReproduction=JSON.parse(fs.readFileSync(path.join(__dirname,'evidence/repository-source-reproduction.json')));
 const rootFrameStreamSha256=rootReproduction.frameStreamJavaScriptSha256,nativeFrameStreamSha256=hash(JSON.stringify(recording.frames));
 const deterministicFrameMatch={rootFrameStreamSha256,nativeFrameStreamSha256,equal:rootFrameStreamSha256===nativeFrameStreamSha256,frames:recording.frames.length,scope:'Exact frame transforms compared across these two observed Linux hosts; not a general cross-platform proof'};
 const server=http.createServer((req,res)=>{const file=allowed.get(new URL(req.url,'http://localhost').pathname);if(!file){res.writeHead(404);res.end();return;}const data=fs.readFileSync(path.join(file[2],file[0]));res.writeHead(200,{'content-type':file[1],'content-length':data.length,'cache-control':'no-store','x-content-type-options':'nosniff',...(file[0].endsWith('.gz')?{'content-encoding':'gzip'}:{})});res.end(data);});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({viewport:{width:1280,height:720},recordVideo:{dir:path.join(output,'video'),size:{width:1280,height:720}}}),page=await context.newPage(),errors=[],consoleErrors=[],shots=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
 let playback=null;
 try{
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(()=>window.MarbleSpiralReview?.ready,undefined,{timeout:60000});
  await page.waitForFunction(()=>window.MarbleSpiralReview.getState().poses.length>2);
  await page.screenshot({path:path.join(output,'opening.png')});
  const wallStart=Date.now();
  await page.evaluate(()=>window.MarbleSpiralReview.play());
  await page.waitForFunction(()=>{const s=window.MarbleSpiralReview.getState();return !s.playing&&s.time>=s.sourceDuration;},undefined,{timeout:180000});
  const wallMs=Date.now()-wallStart;playback=await page.evaluate(()=>window.MarbleSpiralReview.getState());playback.wallMs=wallMs;
  fs.writeFileSync(path.join(output,'render-timeline.json'),JSON.stringify(playback));
  for(const time of [0,7,13,22,29,37]){
   await page.evaluate(t=>window.MarbleSpiralReview.seek(t),time);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const before=await page.evaluate(()=>window.MarbleSpiralReview.getState());
   const file=`held-${String(time).padStart(2,'0')}s.png`;await page.screenshot({path:path.join(output,file)});
   const after=await page.evaluate(()=>window.MarbleSpiralReview.getState());
   shots.push({file,beforeTime:before.time,afterTime:after.time,sourceFrame:after.poses.at(-1).sourceFrame,focusIds:after.poses.at(-1).focusIds,held:!before.playing&&!after.playing&&before.time===after.time});
  }
 }finally{
  await context.close();await browser.close();await new Promise(resolve=>server.close(resolve));
  const times=(playback?.frameTimes||[]).slice().sort((a,b)=>a-b),pct=q=>times.length?times[Math.ceil(times.length*q)-1]:null;
  const result={title:'Native recording of an isolated physical course study',status:'UNREVIEWED; not the production game and not a commercial-comparison victory',commit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),sources,recordingSha256:hash(fs.readFileSync(path.join(output,'recording.json.gz'))),host:{platform:process.platform,node:process.version,cpu:os.cpus()[0]?.model,logicalCpus:os.cpus().length,memoryBytes:os.totalmem()},device:playback?.device,sourceDuration:playback?.sourceDuration,wallMs:playback?.wallMs,actualFrameIntervals:{count:times.length,p50:pct(.5),p95:pct(.95),p99:pct(.99),max:times.at(-1),mean:times.length?times.reduce((a,b)=>a+b,0)/times.length:null},memory:playback?.memory,draw:playback?.draw,errors,consoleErrors,shots,limitations:['Playback of actual solver recording, not a new live tournament','Camera is an unreviewed course-study director; no occlusion or continuity approval','No audio track or audio approval','Software CI timing is not target-hardware performance','Finish is a diagnostic ribbon end; no fair starting-grid or tournament-format qualification']};
  result.deterministicFrameMatch=deterministicFrameMatch;
  fs.writeFileSync(path.join(output,'native-report.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({...result,sources:undefined},null,2));
 }
 if(!playback||errors.length||consoleErrors.length)throw new Error('Native course study did not render cleanly; see retained evidence');
 if(!deterministicFrameMatch.equal)throw new Error('Native and root frame streams differ; preserve recordings for independent review');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
