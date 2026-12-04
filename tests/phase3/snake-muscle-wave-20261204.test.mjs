import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleSerpentActing} from '../../public/snake-stream/serpent.mjs';

function pose(distance,time,bend=0,reduced=false){
  return Array.from(sampleSerpentActing(distance,3,4,bend,time,0,reduced,new Float32Array(4)));
}
test('spatially propagating body wave has measurable animation with stable bounds',()=>{
  const a=pose(4,0), b=pose(4,.2), c=pose(4.6,0);
  assert.notDeepEqual(a,b,'muscle contracts over time');
  assert.notDeepEqual(a,c,'different spine stations cannot have the same motion');
  for(let t=0;t<20;t+=.05)for(const d of [2,3,6,12]){
    const p=pose(d,t);
    assert.ok(p[0]>.84 && p[0]<1.16);
    assert.ok(Math.abs(p[1])<.16);
    assert.ok(p[2]>=0 && p[2]<=.02);
  }
});
test('turn expression and accessible reduced motion remain physically bounded',()=>{
  assert.ok(pose(4,0,1)[3]>.1);
  assert.ok(pose(4,0,-1)[3]<-.1);
  for(const time of [0,2,90]) {
    assert.deepEqual(pose(4,time,1,true),[1,0,0,0]);
    assert.deepEqual(Array.from(sampleSerpentActing(5,0,4,1,time,0,false,new Float32Array(4))),[1,0,0,0]);
  }
});
