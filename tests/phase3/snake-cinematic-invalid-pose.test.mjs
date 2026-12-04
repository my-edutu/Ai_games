import test from 'node:test';
import assert from 'node:assert/strict';
import {selectCinematicShot,createGpuEvidencedCinematicDirector} from '../../public/snake-stream/cinematic-director.mjs';
const valid = {width:10,height:6,movementStep:1,runToken:'run',lifecycle:'running',snake:[{cell:22},{cell:21}]};
const invalid = [
  {...valid,snake:[{cell:61},{cell:60}]},
  {...valid,height:0},
  {...valid,snake:[{cell:22},{cell:null}]},
  {...valid,snake:[{cell:22}]},
  {...valid,movementStep:-1},
];
test('invalid public poses never receive an intimate shot',()=>{
  assert.equal(selectCinematicShot(valid),'detail');
  for(const snapshot of invalid) assert.equal(selectCinematicShot(snapshot),'overview');
});
test('GPU pressure never holds an intimate shot over invalid public poses',()=>{
  const queue={supported:true,failed:false,pending:2,completed:4,skipped:20,lastObservedLatencyMs:180};
  for(const snapshot of invalid){
    const director=createGpuEvidencedCinematicDirector();
    assert.equal(director.resolve({mode:'cinematic',snapshot:valid,nowMs:100,queue}),'detail');
    assert.equal(director.resolve({mode:'cinematic',snapshot,nowMs:200,queue}),'overview');
  }
});
