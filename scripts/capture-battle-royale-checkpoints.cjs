'use strict';
// Render validated historical season boundaries. These held views are not live matches.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {once}=require('node:events');
const {chromium}=require('@playwright/test');
const root=path.resolve(__dirname,'..');
const argument=(key,fallback)=>process.argv.find(value=>value.startsWith(`--${key}=`))?.slice(key.length+3)||fallback;
const out=path.resolve(argument('out','artifacts/battle-royale-checkpoints'));
const evidence=path.resolve(argument('evidence-dir',path.join(root,'games/ai-battle-royale/evidence/2026-12-04/campaign')));
fs.mkdirSync(out,{recursive:true});if(fs.readdirSync(out).length)throw new Error('Choose a fresh empty checkpoint capture directory');
const exported=path.join(out,'recorded-site');
execFileSync(process.execPath,[path.join(__dirname,'export-battle-royale-progress.cjs'),`--output=${exported}`,`--evidence-dir=${evidence}`],{cwd:root,stdio:'inherit'});
const staticRoot=path.join(exported,'dist'),types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.ttf':'font/ttf','.png':'image/png','.jpg':'image/jpeg','.mp4':'video/mp4'};
const server=http.createServer((req,res)=>{
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return;}
 let route;try{route=decodeURIComponent(new URL(req.url,'http://local.invalid').pathname);}catch{res.writeHead(400).end();return;}
 const file=path.resolve(staticRoot,'.'+(route.endsWith('/')?route+'index.html':route));
 if(!file.startsWith(staticRoot+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});
 if(req.method==='HEAD'){res.end();return;}fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
});
let browser;
const manifest={method:'Accelerated authoritative campaign; each rendered checkpoint is held. Current presentation with validated recorded authority. These stills do not measure live match timing or motion.',capturedAt:new Date().toISOString(),baseCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),captures:[],errors:[],status:'running'};
async function capture(){
 server.listen(0,'127.0.0.1');await once(server,'listening');
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const name of ['match-6-final','match-24-final','match-25-countdown']){
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
  page.on('pageerror',error=>manifest.errors.push(error.message));page.setDefaultTimeout(45000);
  await page.goto(`http://127.0.0.1:${server.address().port}/royale/?evidence=${name}&inspect=1&capture=1`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.royaleInspection?.metrics.frozen&&window.royaleInspection.metrics.renderedMatch===window.royaleInspection.snapshot?.matchId);
  const save=async label=>{
   const healthy=await page.evaluate(()=>{const v=window.royaleInspection;return v?.metrics.frozen&&v.metrics.renderState==='healthy'&&v.metrics.renderedMatch===v.snapshot?.matchId&&v.metrics.renderedTick===v.snapshot?.tick;});
   if(!healthy)throw new Error(`${name}-${label}: renderer has not submitted the expected healthy checkpoint`);
   const filename=`${name}-${label}.png`;await page.screenshot({path:path.join(out,filename),timeout:45000});
   const state=await page.evaluate(()=>{const v=window.royaleInspection,gl=document.getElementById('arena').getContext('webgl2'),extension=gl.getExtension('WEBGL_debug_renderer_info');return{matchId:v.snapshot.matchId,tick:v.snapshot.tick,phase:v.snapshot.phase,checksum:v.snapshot.checksum,metrics:v.metrics,viewport:{width:innerWidth,height:innerHeight},renderer:extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),labels:Object.fromEntries(['competition-stage','standings-title','standings-coverage','result-context','winner-name'].map(id=>[id,document.getElementById(id).textContent])),layout:Object.fromEntries(['.roster-panel','.focus-card','.camera-controls','.map-panel','.standings-panel'].map(selector=>{const r=document.querySelector(selector).getBoundingClientRect();return[selector,{x:r.x,y:r.y,width:r.width,height:r.height}];}))};});
   manifest.captures.push({filename,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(out,filename))).digest('hex'),...state});
   fs.writeFileSync(path.join(out,'manifest-live.json'),JSON.stringify(manifest,null,2)+'\n');
  };
  await save('desktop');await page.getByRole('button',{name:'STANDINGS',exact:true}).click();await page.getByRole('button',{name:'SEASON',exact:true}).click();await save('season');await page.getByRole('button',{name:'Close standings',exact:true}).click();
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>{const canvas=document.getElementById('arena'),ratio=Math.min(devicePixelRatio,document.getElementById('low-quality').checked?.75:1.5);return innerWidth===390&&innerHeight===844&&canvas.width===Math.floor(innerWidth*ratio)&&canvas.height===Math.floor(innerHeight*ratio);});
  if(await page.evaluate(()=>window.royaleInspection.renderOnce())!==true)throw new Error(`${name}: phone redraw failed`);
  await save('phone');await page.close();
 }
 manifest.status=manifest.errors.length?'failed':'recorded';
}
capture().catch(error=>{manifest.errors.push(error.stack);manifest.status='failed';}).finally(async()=>{
 if(browser)await browser.close().catch(error=>{manifest.errors.push(error.message);manifest.status='failed';});
 await new Promise(resolve=>server.close(resolve));manifest.endedAt=new Date().toISOString();
 fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 if(manifest.status==='failed')process.exitCode=1;console.log(JSON.stringify({status:manifest.status,captures:manifest.captures.length,errors:manifest.errors}));
});
