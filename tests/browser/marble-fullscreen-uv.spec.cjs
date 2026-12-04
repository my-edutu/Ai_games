'use strict';
const {test,expect,attachJson,observePage,submittedFrame,openNative,graphicsState,
  captureCanvasClip,readNativeCanvas,installProbe,assertIdentity}=require('./helpers/marble-native.cjs');

// The bespoke sky/FXAA fullscreen triangle was retired. This spec exercises the
// production Three page and submitted-frame record, not an unrelated replacement shader.
for(const dpr of [1,2])test.describe('production viewport / identity at DPR '+dpr,()=>{
  test.use({deviceScaleFactor:dpr,viewport:{width:1280,height:720},marbleSeed:'native-projection-v5'});
  test('native canvas and identity stay aligned through a held submitted-frame record and resize',async({page,marbleServer},testInfo)=>{
    test.setTimeout(120000);
    const observed=observePage(page);await installProbe(page,{identity:true,readback:true});
    await openNative(page,marbleServer);
    await expect.poll(()=>page.evaluate(()=>window.__marbleNativeContract.identity.length)).toBeGreaterThan(0);
    const initialLabels=await page.evaluate(()=>window.__marbleNativeContract.identity);
    assertIdentity(initialLabels);
    const initial=await graphicsState(page);
    expect(initial.lost).toBe(false);expect(initial.error).toBe(0);
    expect(initial.buffer).toEqual(initial.canvas);
    expect(initial.viewportBuffer).toEqual([0,0,initial.buffer.width,initial.buffer.height]);
    expect(initial.dpr).toBe(dpr);
    expect(initial.rect).toEqual({x:0,y:0,width:1280,height:720});
    expect(initial.buffer.width).toBeGreaterThanOrEqual(Math.floor(1280*Math.min(dpr,1.5)*.5));
    expect(initial.buffer.width).toBeLessThanOrEqual(Math.ceil(1280*Math.min(dpr,1.5)));
    expect(initial.buffer.height/initial.buffer.width).toBeCloseTo(720/1280,2);
    const nativeOutput=await readNativeCanvas(page);
    const openingClip=await captureCanvasClip(page,testInfo,'composited-opening-dpr-'+dpr);

    // Hold only the real graphics callback. The production authority and polling
    // continue, exposing any accidental use of newer positions by the overlay.
    const held=await page.evaluate(()=>{
      window.__marbleNativeContract.holdGraphics=true;
      const f=window.marbleRenderFrame,canvas=document.getElementById('arena-webgl');
      return{at:f.renderedAt,tick:f.snapshot.tick,arenaId:f.arenaId,buffer:{width:canvas.width,height:canvas.height},
        matrix:f.viewProjection.slice(),targetId:window.__marbleNativeContract.identity[0]?.id};
    });
    expect(Number.isInteger(held.targetId)).toBe(true);
    await page.waitForFunction(()=>window.__marbleNativeContract.heldRendererCallbacks>0);
    await marbleServer.resume();
    // A newer intro tick is insufficient: the real target must move at least a
    // diameter and project 12px away even at the narrowest tested CSS viewport.
    await page.waitForFunction(({targetId,arenaId})=>{
      const probe=window.__marbleNativeContract,frame=window.marbleRenderFrame,live=window.marbleLatestSnapshot;
      if(live?.arena.id!==arenaId||live.round.introRemaining!==0)return false;
      const oldBody=frame.marbles.find(m=>m.id===targetId),newBody=live.marbles.find(m=>m.id===targetId);
      if(!oldBody||!newBody)return false;
      const oldLabel=probe.projectLabel(oldBody,frame,390,844),newLabel=probe.projectLabel(newBody,frame,390,844);
      return Math.hypot(newBody.x-oldBody.x,newBody.y-oldBody.y,newBody.elevation-oldBody.elevation)>=oldBody.radius*2&&
        Math.hypot(newLabel.x-oldLabel.x,newLabel.y-oldLabel.y)>=12;
    },held,{timeout:30000});
    await marbleServer.pause();
    const divergent=await marbleServer.snapshot();
    await page.waitForFunction(tick=>window.marbleLatestSnapshot?.tick===tick,divergent.tick);
    const divergence=await page.evaluate(targetId=>{
      const f=window.marbleRenderFrame,live=window.marbleLatestSnapshot;
      const oldBody=f.marbles.find(m=>m.id===targetId),newBody=live.marbles.find(m=>m.id===targetId);
      return{targetId,heldTick:f.snapshot.tick,liveTick:live.tick,introRemaining:live.round.introRemaining,
        oldPose:{x:oldBody.x,y:oldBody.y,elevation:oldBody.elevation},newPose:{x:newBody.x,y:newBody.y,elevation:newBody.elevation},
        diameterMm:oldBody.radius*2,displacementMm:Math.hypot(newBody.x-oldBody.x,newBody.y-oldBody.y,newBody.elevation-oldBody.elevation)};
    },held.targetId);
    expect(divergence.introRemaining).toBe(0);expect(divergence.liveTick).toBeGreaterThan(held.tick);
    expect(divergence.displacementMm).toBeGreaterThanOrEqual(divergence.diameterMm);
    const resized=[];
    for(const viewport of [{width:960,height:600},{width:390,height:844}]){
      await page.setViewportSize(viewport);
      await page.waitForFunction(width=>window.__marbleNativeContract.identity.some(sample=>sample.cssWidth===width),viewport.width);
      const labels=await page.evaluate(()=>window.__marbleNativeContract.identity);
      assertIdentity(labels);
      for(const sample of labels){expect(sample.frameAt).toBe(held.at);expect(sample.tick).toBe(held.tick);}
      // Counterfactual oracle input only: keep the real fillText observations,
      // but project the newer actual authority bodies through the held matrix.
      // No canvas, frame, camera, competitor or outcome is modified here.
      const wrongPoseLabels=await page.evaluate(()=>{
        const probe=window.__marbleNativeContract,frame=window.marbleRenderFrame,live=window.marbleLatestSnapshot;
        return probe.identity.map(sample=>({...sample,expected:probe.projectLabel(
          live.marbles.find(m=>m.id===sample.id),frame,sample.cssWidth,sample.cssHeight)}));
      });
      const target=wrongPoseLabels.find(sample=>sample.id===held.targetId);expect(target).toBeTruthy();
      const wrongPoseErrorPx=Math.hypot(target.actual.x-target.expected.x,target.actual.y-target.expected.y);
      expect(wrongPoseErrorPx,'newer poses must be distinguishable from the held submission').toBeGreaterThan(8);
      expect(()=>assertIdentity(wrongPoseLabels),'the same coordinate oracle must reject newer-pose expectations').toThrow();
      const state=await graphicsState(page);
      expect(state.buffer,'no renderer resize was submitted while its callback was held').toEqual(held.buffer);
      expect(state.rect.width).toBe(viewport.width);expect(state.rect.height).toBe(viewport.height);
      expect(await page.evaluate(()=>window.marbleRenderFrame.renderedAt)).toBe(held.at);
      resized.push({viewport,state,labels,negativeControl:{wrongPoseLabels,wrongPoseErrorPx,oracleRejected:true}});
    }
    await captureCanvasClip(page,testInfo,'held-submitted-frame-portrait-dpr-'+dpr);
    await page.evaluate(()=>{window.__marbleNativeContract.holdGraphics=false;});
    await submittedFrame(page,{after:held.at,tick:divergent.tick});
    await expect.poll(async()=>{const state=await graphicsState(page);return state.buffer.height/state.buffer.width;}).toBeGreaterThan(2);
    const resumed=await graphicsState(page);
    expect(resumed.viewportBuffer).toEqual([0,0,resumed.buffer.width,resumed.buffer.height]);
    expect(resumed.buffer.width).toBeLessThanOrEqual(Math.ceil(390*Math.min(dpr,1.5)));
    expect(resumed.buffer.height).toBeLessThanOrEqual(Math.ceil(844*Math.min(dpr,1.5)));
    expect(await page.evaluate(()=>window.marbleRenderFrame.viewProjection)).not.toEqual(held.matrix);
    await attachJson(testInfo,'projection-contract',{dpr,initial,initialLabels,nativeOutput,openingClip,held,divergence,resized,resumed,
      authorityContinuedDuringGraphicsHold:true,nativeIdentityCoordinatesObserved:true,
      relation:'actual identity fillText coordinates against the production submitted-frame record',
      gpuDisplayCompletionMeasured:false,performanceOrVisualApproval:false});
    expect(await marbleServer.snapshot()).toEqual(divergent);
    expect(observed.writes).toEqual([]);expect(observed.errors).toEqual([]);
  });
});
