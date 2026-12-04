'use strict';
const {test,expect,attachJson,observePage,openNative,graphicsState}=require('./helpers/marble-native.cjs');

// No init-script, draw/RAF wrapper, pixel readback, tracing, video or screenshot.
// Pixel correctness and visual review have separate evidence paths.
test.use({viewport:{width:1440,height:900},reducedMotion:'no-preference',
  marbleSeed:'native-studio-v5',trace:'off',video:'off'});
for(const rosterSize of [32,64])test.describe('uninstrumented portrait selection '+rosterSize,()=>{
  test.use({marbleRosterSize:rosterSize});
  test('real portrait submission commits within the existing 10s deadline',async({page,marbleServer},testInfo)=>{
    test.setTimeout(150000);const observed=observePage(page),samples=[];
    await openNative(page,marbleServer);const before=await marbleServer.snapshot();
    await page.getByRole('button',{name:'Explore all racers'}).click();
    await expect(page.locator('#studio-canvas')).toHaveAttribute('data-renderer','three-pbr',{timeout:30000});
    await expect(page.locator('#studio-roster button')).toHaveCount(rosterSize);
    const ids=await page.locator('#studio-roster button').evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.id)));
    expect(ids.slice().sort((a,b)=>a-b)).toEqual(before.marbles.map(m=>m.id).sort((a,b)=>a-b));
    await page.locator('#studio-spin').click();await expect(page.locator('#studio-spin')).toHaveAttribute('aria-pressed','false');
    try{
      for(const number of [13,1,25,rosterSize,13,1]){
        const racer=before.marbles.find(m=>m.number===number);expect(racer).toBeTruthy();
        const started=performance.now();let passed=false,elapsedMs=null;
        try{
          await page.locator('#studio-roster button[data-id="'+racer.id+'"]').click({timeout:10000});
          const remainingMs=Math.max(1,10000-(performance.now()-started));
          await expect(page.locator('#studio-canvas')).toHaveAttribute('data-character-id',String(racer.id),{timeout:remainingMs});
          elapsedMs=performance.now()-started;
          expect(elapsedMs,'click request to actual portrait submission').toBeLessThanOrEqual(10000);passed=true;
          await expect(page.locator('#studio-name')).toHaveText(racer.name);
        }finally{samples.push({id:racer.id,number,elapsedMs:elapsedMs??performance.now()-started,withinDeadline:passed});}
      }
      expect((await graphicsState(page,'studio-canvas')).error).toBe(0);
      expect(await marbleServer.snapshot()).toEqual(before);expect(observed.writes).toEqual([]);expect(observed.errors).toEqual([]);
    }finally{
      await attachJson(testInfo,'uninstrumented-portrait-latency',{rosterSize,ids,samples,deadlineMs:10000,
        instrumented:false,uiHold:true,metric:'host click request to production post-render character-id commit',
        gpuDisplayCompletionMeasured:false,consoleErrors:observed.consoleErrors,consoleWarnings:observed.consoleWarnings});
    }
  });
});
