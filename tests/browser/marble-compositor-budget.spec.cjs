'use strict';
const {test,expect,attachJson,observePage,submittedFrame,openNative,graphicsState}=require('./helpers/marble-native.cjs');

// Coastal HUD surfaces use no live backdrop blur at any tier. The old assertion
// that Balanced must restore blur was tied to a retired theme. These are native
// DOM/compositor configuration contracts, not a GPU-performance measurement.
const selectors=['.leaderboard-panel.broadcast-overlay','.broadcast-lower-overlay .event-panel',
  '.broadcast-lower-overlay .influence-panel','.stage-journey','.spotlight-card','.arena-topline span'];
test.use({viewport:{width:1280,height:720},marbleSeed:'native-compositor-v5'});
test('current coastal cascade stays unblurred and bounds real drawing buffers at every quality',async({page,marbleServer},testInfo)=>{
  test.setTimeout(120000);const observed=observePage(page);
  await openNative(page,marbleServer);const before=await marbleServer.snapshot(),evidence={};
  for(const [quality,factor] of [['low',.65],['balanced',1],['high',1.25],['ultra',1.5]]){
    const previous=await page.evaluate(()=>window.marbleRenderFrame.renderedAt);
    await page.locator('#quality-select').selectOption(quality);
    await expect(page.locator('.broadcast-shell')).toHaveAttribute('data-quality',quality);
    await submittedFrame(page,{after:previous});
    const styles=await page.evaluate(selectors=>({panels:selectors.map(selector=>{
      const node=document.querySelector(selector);if(!node)throw Error('Missing active HUD element '+selector);
      const style=getComputedStyle(node);return{selector,backdropFilter:style.backdropFilter,filter:style.filter};
    }),identityPointerEvents:getComputedStyle(document.getElementById('arena-identity-overlay')).pointerEvents,
    fallbackDisplay:getComputedStyle(document.getElementById('arena-canvas')).display,
    screenVeil:{pointerEvents:getComputedStyle(document.querySelector('.arena-card'),'::after').pointerEvents,
      backdropFilter:getComputedStyle(document.querySelector('.arena-card'),'::after').backdropFilter}}),selectors);
    for(const panel of styles.panels){expect(panel.backdropFilter,panel.selector).toBe('none');expect(panel.filter,panel.selector).toBe('none');}
    expect(styles.screenVeil.backdropFilter).toBe('none');expect(styles.screenVeil.pointerEvents).toBe('none');
    expect(styles.identityPointerEvents).toBe('none');expect(styles.fallbackDisplay).toBe('none');
    const graphics=await graphicsState(page),maxDpr=Math.min(graphics.dpr,quality==='ultra'?2:1.5);
    expect(graphics.buffer).toEqual(graphics.canvas);expect(graphics.error).toBe(0);
    expect(graphics.viewportBuffer).toEqual([0,0,graphics.buffer.width,graphics.buffer.height]);
    expect(graphics.buffer.width).toBeGreaterThanOrEqual(Math.floor(graphics.rect.width*maxDpr*factor*.5));
    expect(graphics.buffer.width).toBeLessThanOrEqual(Math.ceil(graphics.rect.width*maxDpr*factor));
    expect(graphics.buffer.height).toBeGreaterThanOrEqual(Math.floor(graphics.rect.height*maxDpr*factor*.5));
    expect(graphics.buffer.height).toBeLessThanOrEqual(Math.ceil(graphics.rect.height*maxDpr*factor));
    evidence[quality]={styles,graphics};
  }
  await attachJson(testInfo,'coastal-compositor-contract',{evidence,nativeTimingMeasured:false,visualAcceptance:false});
  expect(await marbleServer.snapshot()).toEqual(before);expect(observed.writes).toEqual([]);expect(observed.errors).toEqual([]);
});
