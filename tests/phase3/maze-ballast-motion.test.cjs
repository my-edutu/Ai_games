'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const load=()=>import(pathToFileURL(path.resolve(__dirname,'../../public/ai-maze-escape/adventure-motion.mjs')).href);

test('a push approaches from the actually displayed root and follows the real load only after contact',async()=>{
  const {ballastPushPose}=await load();assert.equal(typeof ballastPushPose,'function');
  for(const [x,z]of [[1,0],[-1,0],[0,1],[0,-1]]){
    const from={x:6,y:0,z:4},to={x:6+x*3.2,y:0,z:4+z*3.2};
    // The actor may still carry a previous interaction offset. It must not be added twice.
    const start={x:from.x-x*3.2+.21,y:0,z:from.z-z*3.2-.17};
    const at=(phase,progress)=>ballastPushPose({from,to,start,phase,progress});
    const initial=at(0,0);assert.equal(initial.x,start.x);assert.equal(initial.z,start.z);
    const loaded=at(.22,0);
    assert.ok(Math.abs(loaded.x-(from.x-x*1.65))<1e-12);
    assert.ok(Math.abs(loaded.z-(from.z-z*1.65))<1e-12);
    assert.equal(loaded.approaching,false);
    for(const [phase,progress]of [[.28,0],[.39,0],[.5,.16],[.71,.75],[.86,1],[1,1]]){
      const p=at(phase,progress),cart={x:from.x+(to.x-from.x)*progress,z:from.z+(to.z-from.z)*progress};
      assert.ok(Math.abs(Math.hypot(cart.x-p.x,cart.z-p.z)-1.65)<1e-12);
      assert.ok(Math.abs(Math.sin(p.heading)-x)<1e-12&&Math.abs(Math.cos(p.heading)-z)<1e-12);
    }
    assert.deepEqual(at(.3,0),at(.38,0),'the load phase cannot introduce motion before the trolley rolls');
  }
});

test('lost or nonadjacent trolley descriptions cannot create a diagonal invented push',async()=>{
  const {ballastPushPose}=await load();assert.equal(typeof ballastPushPose,'function');
  const start={x:0,y:0,z:0},from={x:0,y:0,z:3.2};
  for(const to of [{x:3.2,z:6.4},{x:0,z:9.6},{x:0,z:3.2},{x:NaN,z:6.4}])
    assert.throws(()=>ballastPushPose({start,from,to,phase:.6,progress:.4}),/Invalid witnessed ballast/);
});
