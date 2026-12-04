'use strict';
// Native functional regressions. Passing these does not approve visual quality,
// natural animation, entertainment, sound, or deployment-hardware performance.
const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createSession,advance,ADVENTURE_CONFIG}=require('../../scripts/serve-maze-stream.cjs');
const root=path.resolve(__dirname,'../..'),out=path.join(root,'artifacts/maze-adventure/native-regressions');
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
function identity(){return Object.fromEntries(['adventure-app.js','adventure-scene.js','adventure-world.js',
  'adventure-pose.js','adventure-rig.js','adventure-motion.mjs','adventure.css','characters.js']
  .map(name=>[`public/ai-maze-escape/${name}`,hash(`public/ai-maze-escape/${name}`)]));}
async function ready(page){await page.waitForFunction(()=>window.__MAZE_3D__?.frames>=5
  &&window.__MAZE_3D__.renderedTick===window.__MAZE_PUBLIC_STATE__?.tick);}
async function save(page,name,extra={}){
  fs.mkdirSync(out,{recursive:true});
  const evidence=await page.evaluate(()=>({render:window.__MAZE_3D__,snapshot:window.__MAZE_PUBLIC_STATE__,
    objective:document.getElementById('goal-title').textContent,intent:document.getElementById('intent').textContent}));
  await page.screenshot({path:path.join(out,`${name}.png`)});
  fs.writeFileSync(path.join(out,`${name}.json`),JSON.stringify({capturedAt:new Date().toISOString(),
    sourceSha256:identity(),method:'Actual native Chromium; metadata precedes asynchronous screenshot.',...extra,...evidence},null,2)+'\n');
}
for(const [width,height]of [[320,740],[390,844],[844,390],[1280,720]]){
  test(`adventure public scene and usable interface ${width}x${height}`,async({page})=>{
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.setViewportSize({width,height});await page.goto('/maze');await ready(page);
    const observed=await page.evaluate(()=>{
      const s=window.__MAZE_PUBLIC_STATE__,d=window.__MAZE_3D__;
      return{cells:s.cells.map(c=>c.cell).sort((a,b)=>a-b),rendered:d.world.renderedCells,
        facts:d.world.disclosedInscriptionFacts,readFacts:(s.adventure?.inscriptions??[])
          .filter(i=>i.read&&i.fact).map(i=>({cell:i.cell,...i.fact})),
        width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,
        objectiveSize:parseFloat(getComputedStyle(document.getElementById('objective')).fontSize),
        intentSize:parseFloat(getComputedStyle(document.getElementById('intent')).fontSize),
        publicText:JSON.stringify(s),heroVisible:d.explorerModelFullyInFrame};
    });
    expect(observed.rendered).toEqual(observed.cells);
    expect(observed.facts).toEqual(expect.arrayContaining(observed.readFacts));
    expect(observed.facts.length).toBe(observed.readFacts.length);
    expect(observed.publicText).not.toMatch(/targetSetting|patrolRoute|lastKnownCell|resonance-first-light/);
    expect(observed.width).toBe(width);expect(observed.height).toBe(height);
    expect(observed.objectiveSize).toBeGreaterThanOrEqual(12);
    expect(observed.intentSize).toBeGreaterThanOrEqual(12);
    expect(observed.heroVisible).toBe(true);
    await save(page,`live-${width}`,{viewport:{width,height},errors});
    await page.locator('.controls details summary').click();await page.locator('#feed-toggle').click();
    await expect(page.locator('#restore-interface')).toBeVisible();
    expect(await page.evaluate(()=>[...document.querySelectorAll('details')].every(d=>!d.open))).toBe(true);
    expect(await page.locator('.masthead').evaluate(el=>getComputedStyle(el).visibility)).toBe('hidden');
    expect(await page.evaluate(()=>document.activeElement.id)).toBe('restore-interface');
    await page.locator('#restore-interface').click();await expect(page.locator('.masthead')).toBeVisible();
    expect(errors).toEqual([]);
  });
}
test('WebGL failure retains a readable live objective on a narrow viewport',async({page})=>{
  await page.setViewportSize({width:320,height:740});
  await page.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){return /^webgl|^experimental-webgl/.test(kind)?null:original.call(this,kind,...args);};});
  await page.goto('/maze');await expect(page.locator('#graphics-status')).toBeVisible();
  await page.waitForFunction(()=>window.__MAZE_PUBLIC_STATE__?.tick>0);
  const result=await page.evaluate(()=>{
    const a=document.getElementById('objective-card').getBoundingClientRect(),b=document.getElementById('graphics-status').getBoundingClientRect(),
      c=document.getElementById('caption-wrap').getBoundingClientRect();
    const overlap=(x,y)=>Math.min(x.right,y.right)>Math.max(x.left,y.left)&&Math.min(x.bottom,y.bottom)>Math.max(x.top,y.top);
    return{a:a.toJSON(),b:b.toJSON(),c:c.toJSON(),overlap:overlap(a,b),captionOverlap:overlap(c,b),tick:window.__MAZE_PUBLIC_STATE__.tick};
  });
  expect(result.overlap).toBe(false);expect(result.captionOverlap).toBe(false);expect(result.b.left).toBeGreaterThanOrEqual(0);expect(result.b.right).toBeLessThanOrEqual(320);
  await page.waitForFunction(tick=>window.__MAZE_PUBLIC_STATE__?.tick>tick,result.tick);
  await save(page,'fallback-320',{bounds:result});
});
test('escape caption waits for visible arrival at the actual exit',async({page})=>{
  const session=createSession('resonance-first-light',ADVENTURE_CONFIG);
  let before=session.controller.frame(640,480),arrival;
  for(let step=0;step<1800;step++){
    advance(session);const next=session.controller.frame(640,480);
    if(next.snapshot.result){arrival=next;break;}before=next;
  }
  expect(arrival?.snapshot.result?.reason).toBe('escape');
  expect(before.snapshot.currentCell).not.toBe(arrival.snapshot.currentCell);
  let active=before;
  await page.route('**/maze/state*',route=>route.fulfill({json:{...active,stepDurationMs:1100}}));
  // Observe after actual application draws without changing RAF, clocks,
  // authority, animation progress, or the public frames delivered to the app.
  await page.addInitScript(()=>{
    window.__ARRIVAL_REVIEW__=[];const raf=requestAnimationFrame.bind(window);
    window.requestAnimationFrame=callback=>raf(now=>{
      callback(now);const d=window.__MAZE_3D__,s=window.__MAZE_PUBLIC_STATE__;
      if(d&&s?.result&&window.__ARRIVAL_REVIEW__.length<120)
        window.__ARRIVAL_REVIEW__.push({frame:d.frames,tick:d.renderedTick,progress:d.presentationProgress,
          position:d.explorerPosition,caption:document.getElementById('caption')?.textContent,
          captionActive:document.getElementById('caption-wrap')?.dataset.active,
          intent:document.getElementById('intent')?.textContent,goal:document.getElementById('goal-title')?.textContent,
          cardHidden:document.getElementById('scene-card')?.hidden});
    });
  });
  await page.setViewportSize({width:640,height:480});await page.goto('/maze');
  await page.waitForFunction(tick=>window.__MAZE_3D__?.renderedTick===tick&&window.__MAZE_3D__.presentedFrames>=5,before.snapshot.tick);
  // Read the public exit marker's world position; do not classify approach
  // from the same UI label whose timing this regression is meant to check.
  const destination=await page.evaluate(async s=>{
    const {cellPosition}=await import('/maze/adventure-world.js');
    return cellPosition(s.exitCell,s.width,s.height);
  },arrival.snapshot);
  active=arrival;
  await page.waitForFunction(p=>window.__ARRIVAL_REVIEW__?.some(s=>Math.hypot(s.position.x-p.x,s.position.z-p.z)>.05),destination);
  await page.waitForFunction(p=>window.__ARRIVAL_REVIEW__?.some(s=>s.progress===1&&Math.hypot(s.position.x-p.x,s.position.z-p.z)<=.05),destination);
  const samples=await page.evaluate(()=>window.__ARRIVAL_REVIEW__);
  const unique=[...new Map(samples.map(s=>[s.frame,s])).values()];
  const distance=s=>Math.hypot(s.position.x-destination.x,s.position.z-destination.z);
  const pending=unique.filter(s=>distance(s)>.05);
  expect(pending.length).toBeGreaterThan(0);
  expect(pending.every(s=>!s.caption?.includes('Escape achieved')&&s.goal!=='The passage is open'&&s.intent!=='The expedition is complete'&&s.cardHidden)).toBe(true);
  expect(unique.some(s=>distance(s)<=.05&&s.progress===1&&s.goal==='The passage is open'&&s.intent==='The expedition is complete'&&!s.cardHidden&&s.captionActive==='true'&&s.caption?.includes('Escape achieved'))).toBe(true);
  await save(page,'arrival-caption',{method:'Focused delivery of the final two unmodified public frames from a real autonomous run. This is a presentation replay, not a fresh autonomous solving recording.',destination,samples});
});
test('six genuine expedition transitions release renderer resources and private geometry',async({page})=>{
  test.setTimeout(150000);
  const session=createSession('adventure-renderer-restart-corpus',ADVENTURE_CONFIG),frames=[];
  for(let run=0;run<6;run++){
    const token=session.controller.frame().snapshot.runToken;
    frames.push(session.controller.frame(640,480));let representative=null,steps=0;
    while(session.controller.frame().snapshot.runToken===token&&steps++<1900){
      advance(session);const f=session.controller.frame(640,480);
      if(f.snapshot.runToken===token&&f.snapshot.threats.length&&!representative)representative=f;
    }
    expect(session.controller.frame().snapshot.runToken).not.toBe(token);
    expect(representative).toBeTruthy();frames.push(representative);
  }
  let active=frames[0];const samples=[],errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/maze/state*',route=>route.fulfill({json:{...active,stepDurationMs:300}}));
  await page.setViewportSize({width:640,height:480});await page.goto('/maze');
  for(const frame of frames){
    active=frame;
    await page.waitForFunction(({token,tick})=>{const d=window.__MAZE_3D__;return d?.renderedRunToken===token
      &&d.renderedTick===tick&&d.presentationProgress>=1&&d.presentedFrames>=5;},
      {token:frame.snapshot.runToken,tick:frame.snapshot.tick});
    const d=await page.evaluate(()=>window.__MAZE_3D__);samples.push(d);
    expect(d.world.renderedCells).toEqual(frame.snapshot.cells.map(c=>c.cell).sort((a,b)=>a-b));
    expect(d.geometries).toBeLessThan(100);
  }
  const starts=samples.filter((_,i)=>i%2===0);
  expect(Math.max(...starts.map(s=>s.geometries))).toBeLessThanOrEqual(starts[0].geometries+2);
  expect(Math.max(...starts.map(s=>s.textures))).toBeLessThanOrEqual(starts[0].textures+1);
  expect(errors).toEqual([]);fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'six-real-transitions.json'),JSON.stringify({sourceSha256:identity(),
    method:'Immutable public observations from six real autonomous runs; delivery shortened to 300ms for lifecycle regression only.',
    samples,errors},null,2)+'\n');
});
