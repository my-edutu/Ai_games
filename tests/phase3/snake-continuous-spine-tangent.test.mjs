import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleSpineSegment} from '../../public/snake-stream/serpent.mjs';
test('spine stays anchored and shares tangent direction at unequal-length joins',()=>{
 const path=[{x:0,z:0},{x:1,z:0},{x:1,z:.2},{x:1,z:1}];
 const a={},b={};
 sampleSpineSegment(path,0,1,a);
 sampleSpineSegment(path,1,0,b);
 assert.equal(a.x,1); assert.equal(a.z,0);
 assert.equal(b.x,1); assert.equal(b.z,0);
 assert.ok(Math.abs(a.dx*b.dz-a.dz*b.dx)<1e-9);
 assert.ok(a.dx*b.dx+a.dz*b.dz>0);
 assert.ok(Math.hypot(b.dx,b.dz)<=.2);
});
test('collapsed neighbor never generates nonfinite or overshooting straight samples',()=>{
 const path=[{x:0,z:0},{x:0,z:0},{x:.1,z:0},{x:2,z:0}];
 for(let i=0;i<=20;i++){
  const p=sampleSpineSegment(path,1,i/20,{});
  assert.ok(p.x>=-1e-9&&p.x<=.1+1e-9);
  assert.equal(p.z,0);
  assert.ok(Number.isFinite(p.dx)&&Number.isFinite(p.dz));
 }
});
