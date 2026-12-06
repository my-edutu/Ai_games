'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const motion=()=>import(pathToFileURL(path.resolve(__dirname,'../../public/ai-maze-escape/adventure-motion.mjs')).href);
const three=()=>import(pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href);
const safe={left:-.94,right:.94,bottom:-.76,top:.88};
const target={x:3.2,y:.55,z:-6.4};
// A controlled reconstruction of the near-camera guardian relationship found
// in the ordinary 2026-12-06 capture. These are world bounds, not UI labels or
// production-camera projected bounds, and are checked through Three itself.
const bodies=[
  {min:{x:2.5,y:0,z:-7.1},max:{x:3.9,y:2.1,z:-5.7}},
  {min:{x:-4.7,y:0,z:-1.4},max:{x:-1.7,y:2.8,z:1.4}},
];
function project(THREE,position,aspect,bounds){
  const camera=new THREE.PerspectiveCamera(42,aspect,.15,180);
  camera.position.set(position.x,position.y,position.z);camera.lookAt(target.x,target.y,target.z);camera.updateMatrixWorld(true);
  return bounds.flatMap(box=>[box.min.x,box.max.x].flatMap(x=>[box.min.y,box.max.y]
    .flatMap(y=>[box.min.z,box.max.z].map(z=>new THREE.Vector3(x,y,z).project(camera)))));
}
test('camera fits the whole visible guardian as well as Pip after an occlusion rise',async()=>{
  const THREE=await three(),{fitObservedCamera}=await motion();
  assert.equal(typeof fitObservedCamera,'function');
  const pitch=.9451592854303072,radius=Math.hypot(7,8.2,12.2),bearing=Math.hypot(7,12.2);
  const old={x:target.x+7/bearing*Math.cos(pitch)*radius,y:target.y+Math.sin(pitch)*radius,
    z:target.z+12.2/bearing*Math.cos(pitch)*radius};
  assert.ok(project(THREE,old,16/9,bodies).some(p=>p.x<safe.left),'the regression must actually clip at the old fixed distance');
  for(const aspect of [16/9,390/844,844/390])for(const angle of [Math.atan2(8.2,bearing),pitch,1.13]){
    const result=fitObservedCamera({target,bounds:bodies,aspect,pitch:angle,minDistance:radius,safe});
    assert.equal(result.limited,false);
    for(const p of project(THREE,result.position,aspect,bodies)){
      assert.ok(p.x>=safe.left-1e-8&&p.x<=safe.right+1e-8,`horizontal point ${p.x} at ${aspect}/${angle}`);
      assert.ok(p.y>=safe.bottom-1e-8&&p.y<=safe.top+1e-8,`vertical point ${p.y} at ${aspect}/${angle}`);
      assert.ok(p.z>-1&&p.z<1,'every physical corner remains inside depth clipping');
    }
  }
});
test('camera fit preserves disclosed input and includes an interaction prop without hidden-state input',async()=>{
  const THREE=await three(),{fitObservedCamera}=await motion();
  const bounds=[...bodies,{min:{x:4.3,y:0,z:-9},max:{x:6,y:3.5,z:-7.5}}],before=JSON.stringify({target,bounds});
  const result=fitObservedCamera({target,bounds,aspect:16/9,pitch:.55,minDistance:12,safe});
  assert.equal(JSON.stringify({target,bounds}),before);
  for(const p of project(THREE,result.position,16/9,bounds))assert.ok(p.x>=safe.left-1e-8&&p.x<=safe.right+1e-8&&p.y>=safe.bottom-1e-8&&p.y<=safe.top+1e-8);
  assert.ok(result.distance>=12&&Number.isFinite(result.distance));
});
test('a bounded camera fit reports a real framing limit rather than claiming success',async()=>{
  const {fitObservedCamera}=await motion();
  const result=fitObservedCamera({target,bounds:bodies,aspect:390/844,pitch:.55,minDistance:10,maxDistance:11,safe});
  assert.equal(result.limited,true);assert.equal(result.distance,11);
  assert.ok(result.requiredDistance>result.distance);
});

test('clearance protects head, body and grounded feet through the recorded bridge relationship',async()=>{
  const THREE=await three(),{chooseClearObservedCamera,fitObservedCamera,observedBodySightlines}=await motion();
  assert.equal(typeof chooseClearObservedCamera,'function');
  const saved=global.document;
  global.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};
  const threeUrl=pathToFileURL(path.join(path.dirname(require.resolve('three')),'three.module.js')).href;
  const source=fs.readFileSync(path.resolve(__dirname,'../../public/ai-maze-escape/adventure-world.js'),'utf8')
    .replace("'./vendor/three.module.js'",JSON.stringify(threeUrl));
  const {createAdventureWorld}=await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
  const {createSession,advance,ADVENTURE_CONFIG}=require('../../scripts/serve-maze-stream.cjs');
  const session=createSession('resonance-first-light',ADVENTURE_CONFIG),world=createAdventureWorld({balanced:true});
  try{
    world.update(session.controller.frame().snapshot);
    for(let i=0;i<70;i++){advance(session);world.update(session.controller.frame().snapshot);world.animate(i,1,{reducedMotion:true});}
    world.group.updateMatrixWorld(true);
    // The focus and explorer position are retained from ordinary frame 170.
    // These controlled body boxes reconstruct the spatial relationship; they
    // are not asserted to reproduce its exact articulated pose.
    const focus={x:-5.859823302551101,y:.55,z:3.1770767371913498};
    const bounds=[{min:{x:-10.04,y:0,z:2.67},max:{x:-9.08,y:1.86,z:3.84}},
      {min:{x:-1.2,y:0,z:2.1},max:{x:1.2,y:2.1,z:4.3}}];
    const samples=observedBodySightlines({x:-9.6,y:0,z:3.2},bounds[0]).map(p=>new THREE.Vector3(p.x,p.y,p.z));
    assert.ok(samples.some(p=>p.y<.3),'the review requires visible foot/ground contact, not only a clear torso');
    assert.ok(samples.some(p=>p.y>1.5),'the head is also part of the subject');
    const blocked=eye=>samples.filter(body=>world.viewBlocked(eye,body)).length;
    const options={target:focus,bounds,aspect:16/9,minDistance:Math.hypot(7,8.2,12.2)};
    const initial=fitObservedCamera({...options,pitch:Math.atan2(8.2,Math.hypot(7,12.2))});
    assert.ok(blocked(initial.position)>=3,'the recorded relationship blocks meaningful body samples');
    const selected=chooseClearObservedCamera({...options,fromPitch:Math.atan2(8.2,Math.hypot(7,12.2)),toPitch:1.24,
      focusOffsets:[{x:0,z:0},{x:-.6,z:-1.04},{x:.6,z:1.04},{x:-1.04,z:.6},{x:1.04,z:-.6}],
      occlusionAt:eye=>[blocked(eye),0,0]});
    const unresolved=samples.filter(body=>world.viewBlocked(selected.position,body)).map(body=>{
      const eye=new THREE.Vector3(selected.position.x,selected.position.y,selected.position.z),direction=body.clone().sub(eye),length=direction.length();
      return{sample:body.toArray(),hits:new THREE.Raycaster(eye,direction.normalize(),0,length-.03).intersectObject(world.group,true)
        .filter(hit=>!hit.object.material?.transparent).slice(0,3).map(hit=>({name:hit.object.name,point:hit.point.toArray()}))};
    });
    assert.equal(blocked(selected.position),0,JSON.stringify({pitch:selected.pitch,eye:selected.position,unresolved}));
    assert.ok(selected.pitch>1&&selected.pitch<=1.24);
    for(const body of samples){
      const eye=new THREE.Vector3(selected.position.x,selected.position.y,selected.position.z),direction=body.clone().sub(eye),length=direction.length();
      const hits=new THREE.Raycaster(eye,direction.normalize(),0,length-.03).intersectObject(world.group,true)
        .filter(hit=>!hit.object.material?.transparent);
      assert.equal(hits.length,0,`independent actual-mesh clearance failed: ${hits.map(h=>h.object.name)}`);
    }
    const partial=chooseClearObservedCamera({...options,fromPitch:.5,toPitch:.9,
      occlusionAt:eye=>[eye.y>12?1:3,0,0]});
    assert.equal(partial.occlusion[0],1,'an uncleared edge must beat a fully hidden torso when no complete solution exists');
    const concealed=observedBodySightlines({x:0,y:0,z:0},{min:{x:-.4,y:0,z:-.4},max:{x:.4,y:1.2,z:.4}},true);
    assert.ok(concealed.every(p=>p.y>.5),'intentional hiding need not reveal feet through the protective bank');
  }finally{world.dispose();global.document=saved;}
});
