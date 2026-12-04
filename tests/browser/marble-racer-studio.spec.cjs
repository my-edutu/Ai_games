'use strict';
const {test,expect,attachJson,observePage,openNative,graphicsState,captureCanvasClip,
  armNativeReadback,readNativeCanvas,installProbe}=require('./helpers/marble-native.cjs');

test.use({video:{mode:'on',size:{width:960,height:600}},viewport:{width:1440,height:900},reducedMotion:'no-preference',marbleSeed:'native-studio-v5'});
async function openStudio(page){
  await page.getByRole('button',{name:'Explore all racers'}).click();
  await expect(page.getByRole('dialog',{name:'Racer studio'})).toBeVisible();
  await expect(page.locator('#studio-canvas')).toHaveAttribute('data-renderer','three-pbr',{timeout:30000});
  await expect.poll(()=>page.evaluate(()=>window.__marbleNativeContract.portrait.frames)).toBeGreaterThan(0);
}

// Role ornaments and data-angle/data-frames belonged to the removed portrait
// renderer. Observe the actual production draw adapter after it returns; verify
// current rolling-surface identity metadata and native WebGL output instead.
for(const rosterSize of [32,64])test.describe('public roster '+rosterSize,()=>{
  test.use({marbleRosterSize:rosterSize});
  test('studio exposes the full roster, current designs, keyboard and local favourite without authority writes',async({page,marbleServer},testInfo)=>{
    test.setTimeout(150000);const observed=observePage(page);await installProbe(page,{portrait:true,readback:true});
    await openNative(page,marbleServer);const before=await marbleServer.snapshot();await openStudio(page);
    const dialog=page.getByRole('dialog',{name:'Racer studio'});
    await expect(page.locator('#studio-roster button')).toHaveCount(before.marbles.length);
    expect(before.marbles.length).toBe(rosterSize);
    const ids=await page.locator('#studio-roster button').evaluateAll(buttons=>buttons.map(button=>Number(button.dataset.id)));
    expect(ids.slice().sort((a,b)=>a-b)).toEqual(before.marbles.map(m=>m.id).sort((a,b)=>a-b));
    const initialAngle=await page.evaluate(()=>window.__marbleNativeContract.portrait.angle);
    await expect.poll(()=>page.evaluate(()=>window.__marbleNativeContract.portrait.angle)).not.toBe(initialAngle);
    await page.locator('#studio-spin').click();await expect(page.locator('#studio-spin')).toHaveAttribute('aria-pressed','false');
    const portraits=[];
    for(const number of [1,13,25]){
      const racer=before.marbles.find(m=>m.number===number);expect(racer).toBeTruthy();
      await page.locator('#studio-roster button[data-id="'+racer.id+'"]').click();
      await expect(page.locator('#studio-canvas')).toHaveAttribute('data-character-id',String(racer.id));
      await expect(page.locator('#studio-name')).toHaveText(racer.name);
      await expect(page.locator('#studio-role')).toHaveText(racer.archetype);
      const drawn=await page.evaluate(()=>window.__marbleNativeContract.portrait);
      expect(drawn.id).toBe(racer.id);
      await expect(page.locator('#studio-material')).toHaveText(drawn.design.patternName+' · '+drawn.design.finishName);
      expect((await graphicsState(page,'studio-canvas')).error).toBe(0);
      // Selection commits before readback is armed. Re-selecting the actual
      // current racer requests another real draw with the same viewing angle.
      // Pixel correctness is distinct from the uninstrumented latency spec.
      const readbackId=await armNativeReadback(page,'studio-canvas',racer.id);
      await page.locator('#studio-roster button[data-id="'+racer.id+'"]').click();
      const nativeOutput=await readNativeCanvas(page,'studio-canvas',readbackId);expect(nativeOutput.characterId).toBe(racer.id);
      const portraitClip=await captureCanvasClip(page,testInfo,'composited-racer-'+number,'studio-canvas');
      portraits.push({number,id:racer.id,design:drawn.design,nativeOutput,portraitClip});
    }
    expect(new Set(portraits.map(p=>p.design.signature)).size).toBe(3);
    expect(new Set(portraits.map(p=>p.design.patternName)).size).toBe(3);
    const favorite=before.marbles.find(m=>m.number===25);
    await page.locator('#favourite-racer').click();await expect(page.locator('#favourite-racer')).toHaveAttribute('aria-pressed','true');
    expect(await page.evaluate(()=>window.marbleFavouriteId)).toBe(favorite.id);
    expect(await page.evaluate(()=>localStorage.getItem('marble-survival.favourite.v1'))).toBe(String(favorite.id));
    const angle=await page.evaluate(()=>window.__marbleNativeContract.portrait.angle);
    await page.locator('#studio-right').click();
    await expect.poll(()=>page.evaluate(()=>window.__marbleNativeContract.portrait.angle)).not.toBe(angle);
    await page.locator('#studio-roster button[aria-pressed="true"]').focus();
    await page.keyboard.press('End');await expect(page.locator('#studio-roster button').last()).toHaveAttribute('aria-pressed','true');
    await page.keyboard.press('Home');await expect(page.locator('#studio-roster button').first()).toHaveAttribute('aria-pressed','true');
    await page.keyboard.press('ArrowRight');await expect(page.locator('#studio-roster button').nth(1)).toHaveAttribute('aria-pressed','true');
    await page.keyboard.press('Escape');await expect(dialog).not.toBeVisible();
    await expect(page.getByRole('button',{name:'Explore all racers'})).toBeFocused();
    const closedFrames=await page.evaluate(()=>window.__marbleNativeContract.portrait.frames);
    await page.waitForTimeout(400);
    expect(await page.evaluate(()=>window.__marbleNativeContract.portrait.frames)).toBe(closedFrames);

    await page.locator('#leaderboard .inspect-marble').first().click();
    const dossierNumber=Number(await page.locator('#spotlight-number').textContent());
    await page.locator('#spotlight-studio').click();
    await expect(page.locator('#studio-roster button[aria-pressed="true"] b')).toHaveText(String(dossierNumber).padStart(2,'0'));
    await page.keyboard.press('Escape');await expect(page.locator('#spotlight-studio')).toBeFocused();
    await expect(page.locator('#spotlight-card')).toBeVisible();await page.locator('#spotlight-close').click();
    await page.reload({waitUntil:'domcontentloaded'});await openStudioAfterReload(page);
    expect(await page.evaluate(()=>window.marbleFavouriteId)).toBe(favorite.id);
    await page.locator('#studio-roster button[data-id="'+favorite.id+'"]').click();
    await expect(page.locator('#favourite-racer')).toHaveAttribute('aria-pressed','true');
    await page.locator('#favourite-racer').click();expect(await page.evaluate(()=>window.marbleFavouriteId)).toBe(null);
    expect(await marbleServer.snapshot()).toEqual(before);expect(observed.writes).toEqual([]);expect(observed.errors).toEqual([]);
    await attachJson(testInfo,'studio-public-roster',{seed:marbleServer.seed,rosterSize,ids,portraits,
      uiHold:true,identityMetadataVerified:true,independentVisualAcceptance:false});
  });
});
async function openStudioAfterReload(page){
  await expect(page.locator('.broadcast-shell')).toHaveAttribute('data-renderer','webgl2',{timeout:30000});
  await openStudio(page);
}

test('mobile controls retain viewport bounds and reduced motion while showing actual roster data',async({page,marbleServer},testInfo)=>{
  test.setTimeout(120000);const observed=observePage(page);await installProbe(page,{portrait:true,readback:true});
  await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});
  await openNative(page,marbleServer);const before=await marbleServer.snapshot();
  const layout=await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth,
    boxes:['#arena-webgl','.tournament-strip','.leaderboard-panel','.stage-journey'].map(selector=>{
      const r=document.querySelector(selector).getBoundingClientRect();return{selector,x:r.x,y:r.y,width:r.width,height:r.height};})}));
  expect(layout.scrollWidth).toBeLessThanOrEqual(390);
  for(const box of layout.boxes){expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(391);expect(box.y).toBeGreaterThanOrEqual(0);expect(box.y+box.height).toBeLessThanOrEqual(845);}
  expect(layout.boxes[0].height).toBeGreaterThan(600);
  // The obsolete 90px panel/64px strip dimensions were theme-specific. The
  // current compact contract is three visible ranks, expansion and containment.
  await expect(page.locator('#leaderboard li').nth(2)).toBeVisible();await expect(page.locator('#leaderboard li').nth(3)).toBeHidden();
  await page.screenshot({path:testInfo.outputPath('mobile-coastal-ui.png')});
  const readbackId=await armNativeReadback(page,'studio-canvas');
  await openStudio(page);await expect(page.locator('#studio-spin')).toHaveAttribute('aria-pressed','false');
  const angle=await page.evaluate(()=>window.__marbleNativeContract.portrait.angle);
  await page.waitForTimeout(500);expect(await page.evaluate(()=>window.__marbleNativeContract.portrait.angle)).toBe(angle);
  const box=await page.locator('#racer-studio').boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(391);
  const nativeOutput=await readNativeCanvas(page,'studio-canvas',readbackId);
  const portraitClip=await captureCanvasClip(page,testInfo,'composited-mobile-racer-studio','studio-canvas');
  await page.locator('#studio-right').click();await expect.poll(()=>page.evaluate(()=>window.__marbleNativeContract.portrait.angle)).not.toBe(angle);
  await page.getByRole('button',{name:'Close racer studio'}).click();
  const toggle=page.locator('#mobile-standings-toggle');await toggle.click();await expect(toggle).toHaveAttribute('aria-expanded','true');
  await expect(page.locator('#leaderboard li').nth(3)).toBeVisible();await toggle.click();await expect(toggle).toHaveAttribute('aria-expanded','false');
  await expect(page.locator('#leaderboard li').nth(3)).toBeHidden();
  expect(await marbleServer.snapshot()).toEqual(before);expect(observed.writes).toEqual([]);expect(observed.errors).toEqual([]);
  await attachJson(testInfo,'mobile-ui-contract',{layout,nativeOutput,portraitClip,reducedMotion:true,uiHold:true,nativeLegibilityAccepted:false});
});

test('studio recovers from actual WebGL context loss and preserves data when portrait graphics are unavailable',async({page,marbleServer},testInfo)=>{
  test.setTimeout(120000);const observed=observePage(page);await installProbe(page,{portrait:true,readback:true});
  await openNative(page,marbleServer);await openStudio(page);
  const before=await marbleServer.snapshot(),frames=await page.evaluate(()=>window.__marbleNativeContract.portrait.frames);
  await observed.withExpectedFault('context-loss',async()=>{
    await page.evaluate(()=>{
      const extension=document.getElementById('studio-canvas').getContext('webgl2').getExtension('WEBGL_lose_context');
      if(!extension)throw Error('Native WEBGL_lose_context is required for this recovery gate');
      window.__studioLoss=extension;extension.loseContext();
    });
    await expect(page.locator('#studio-canvas')).toHaveAttribute('data-renderer','context-lost');
    await expect(page.locator('#studio-fallback')).toContainText('interrupted');
    await expect(page.locator('#studio-roster button')).toHaveCount(before.marbles.length);
    await page.evaluate(()=>window.__studioLoss.restoreContext());
    await expect(page.locator('#studio-canvas')).toHaveAttribute('data-renderer','three-pbr',{timeout:30000});
    await expect.poll(()=>page.evaluate(()=>window.__marbleNativeContract.portrait.frames)).toBeGreaterThan(frames);
  });
  expect((await graphicsState(page,'studio-canvas')).error).toBe(0);
  const nativeOutput=await readNativeCanvas(page,'studio-canvas');
  const restoredClip=await captureCanvasClip(page,testInfo,'composited-restored-portrait','studio-canvas');
  await page.keyboard.press('Escape');
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return this.id==='studio-canvas'&&type==='webgl2'?null:Reflect.apply(original,this,[type,...args]);};
  });
  await observed.withExpectedFault('portrait-unavailable',async()=>{
    await page.reload({waitUntil:'domcontentloaded'});
    await expect(page.locator('.broadcast-shell')).toHaveAttribute('data-renderer','webgl2',{timeout:30000});
    await page.getByRole('button',{name:'Explore all racers'}).click();
    await expect(page.locator('#studio-fallback')).toContainText('unavailable');await expect(page.locator('#studio-canvas')).toBeHidden();
  });
  await expect(page.locator('#studio-roster button')).toHaveCount(before.marbles.length);
  expect(await page.evaluate(()=>window.__marbleNativeContract.portrait.frames)).toBe(0);
  const last=before.marbles.at(-1);await page.locator('#studio-roster button[data-id="'+last.id+'"]').click();
  await expect(page.locator('#studio-name')).toHaveText(last.name);
  expect(await marbleServer.snapshot()).toEqual(before);expect(observed.writes).toEqual([]);expect(observed.errors).toEqual([]);
  await attachJson(testInfo,'portrait-context-contract',{nativeOutput,restoredClip,expectedConsoleErrors:observed.expectedConsoleErrors,
    nativeContextAndOutputRecovered:true,unavailablePortraitRetainedRoster:true,gpuDisplayCompletionMeasured:false,
    consoleWarnings:observed.consoleWarnings});
});
