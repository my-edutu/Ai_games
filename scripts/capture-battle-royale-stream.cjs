'use strict';
// Capture the actual renderer. The host keeps running while the inspected view freezes.
// These stills do not certify motion quality, frame rate, or the commercial reference bar.
const {chromium}=require('@playwright/test');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');

async function capture() {
  const prefixArg=process.argv.find(arg=>arg.startsWith('--prefix='));
  const prefix=prefixArg?prefixArg.slice(9):`review-${new Date().toISOString().replace(/[^0-9]/g,'').slice(0,14)}`;
  if(!/^[a-z0-9][a-z0-9-]{0,49}$/.test(prefix))throw new Error('Capture prefix must contain 1–50 lowercase letters, digits, or hyphens.');
  const url=new URL(process.env.ROYALE_CAPTURE_URL||'http://127.0.0.1:4177/royale/');
  const high=process.argv.includes('--high');
  url.searchParams.set('inspect','1');url.searchParams.set('capture','1');url.searchParams.set('quality','low');
  const output=path.resolve(__dirname,'../public/ai-battle-royale/dev/captures');
  fs.mkdirSync(output,{recursive:true});
  const errors=[],evidence={capturedAt:new Date().toISOString(),source:url.origin+url.pathname,quality:high?'high':'low',captures:[]};
  evidence.sourceHashes=Object.fromEntries(['public/ai-battle-royale/app.js','public/ai-battle-royale/characters.js','public/ai-battle-royale/world.js','public/ai-battle-royale/index.html','public/ai-battle-royale/styles.css','dist/games/ai-battle-royale/src/runtime.js','dist/games/ai-battle-royale/src/competition.js'].map(file=>[file,crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',file))).digest('hex')]));
  let browser;
  try {
    browser=await chromium.launch({headless:true,executablePath:chromium.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
    async function openView(viewport) {
      const page=await browser.newPage({viewport,deviceScaleFactor:1});
      page.setDefaultTimeout(30000);page.on('pageerror',error=>errors.push(error.message));
      await page.goto(url.href,{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.royaleInspection?.metrics.frozen&&window.royaleInspection.metrics.renderedMatch===window.royaleInspection.snapshot?.matchId,null,{timeout:45000});
      if(high)await page.evaluate(()=>{
        const setting=document.getElementById('low-quality');setting.checked=false;setting.dispatchEvent(new Event('change'));
        window.royaleInspection.renderOnce();
      });
      return page;
    }
    async function save(page,label) {
      const filename=`${prefix}-${label}.png`;
      await page.screenshot({path:path.join(output,filename),timeout:30000});
      const state=await page.evaluate(()=>({matchId:window.royaleInspection.snapshot.matchId,tick:window.royaleInspection.snapshot.tick,metrics:window.royaleInspection.metrics,labels:{championship:document.getElementById('competition-stage').textContent,result:document.getElementById('result-context').textContent},layout:Object.fromEntries(['.roster-panel','.focus-card','.camera-controls','.map-panel','.storm-status'].map(selector=>{const r=document.querySelector(selector).getBoundingClientRect();return[selector,{x:r.x,y:r.y,width:r.width,height:r.height}];}))}));
      evidence.captures.push({filename,...state});console.log(filename,JSON.stringify(state));
    }
    const desktop=await openView({width:1280,height:720});
    await save(desktop,'game');
    await desktop.getByRole('button',{name:'STANDINGS',exact:true}).click();
    await desktop.getByRole('button',{name:'SEASON',exact:true}).click();
    await save(desktop,'season-standings');
    await desktop.getByRole('button',{name:'Close standings',exact:true}).click();
    const id=await desktop.evaluate(()=>{
      const view=window.royaleInspection,agents=view.snapshot.agents.filter(a=>a.alive);
      const score=a=>(a.action==='healing'||a.action==='reloading'?-5:0)+(a.archetype==='support'?2:0);
      agents.sort((a,b)=>score(b)-score(a));
      return agents.find(a=>view.portrait(a.id))?.id;
    });
    if(!id)throw new Error('No unobstructed live character portrait was available in this snapshot.');
    evidence.portraitAgent=id;
    await save(desktop,'character');await desktop.close();
    const phone=await openView({width:390,height:844});
    await save(phone,'phone');await phone.close();
    evidence.pageErrors=errors;
    fs.writeFileSync(path.join(output,`${prefix}.json`),JSON.stringify(evidence,null,2)+'\n');
    if(errors.length)throw new Error(`Capture encountered ${errors.length} browser errors; inspect the evidence JSON.`);
  } finally {if(browser)await browser.close();}
}
capture().catch(error=>{console.error(error);process.exitCode=1;});
