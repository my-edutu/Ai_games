'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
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
