import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createSerpent} from '../../public/snake-stream/serpent.mjs';

const path = Object.freeze([
  {x:0,z:0}, {x:-1,z:0}, {x:-2,z:0}, {x:-3,z:0},
].map(point => Object.freeze(point)));

function renderWithHeight(surfaceHeightAt){
  const model=createSerpent(THREE);
  try {
    model.update([path], {detail:'low',time:0,delta:1/60,reducedMotion:true,
      direction:{x:1,z:0},runToken:'stable',surfaceHeightAt});
    const body=model.group.getObjectByName('Continuous sculpted serpent body');
    const vertex=body.geometry.getAttribute('position');
    const height=vertex.getY(9);
    const skull=model.group.getObjectByName('Expressive head').position.y;
    return {height,skull,geometryCount:model.stats().geometries};
  } finally {model.dispose();}
}

test('continuous spine and skull rise together on authentic public terrain',()=>{
  const flat=renderWithHeight(()=>0);
  const raised=renderWithHeight(()=>.35);
  assert.ok(Math.abs(raised.height-flat.height-.35)<1e-5);
  assert.ok(Math.abs(raised.skull-flat.skull-.35)<1e-5);
  assert.equal(flat.geometryCount,raised.geometryCount,'terrain contact does not allocate geometry');
});
test('nonfinite and extreme terrain samples fail closed',()=>{
  const baseline=renderWithHeight(()=>0);
  for(const elevation of [NaN,Infinity,-Infinity]){
    const bad=renderWithHeight(()=>elevation);
    assert.ok(Math.abs(bad.height-baseline.height)<1e-5);
    assert.ok(Math.abs(bad.skull-baseline.skull)<1e-5);
  }
  const high=renderWithHeight(()=>20);
  assert.ok(Math.abs(high.skull-baseline.skull-.75)<1e-5);
  const low=renderWithHeight(()=>-20);
  assert.ok(Math.abs(low.skull-baseline.skull+.12)<1e-5);
});
test('surface sampling reads finite public presentation coordinates only',()=>{
  const samples=[];
  renderWithHeight((x,z)=>{samples.push([x,z]);return 0;});
  assert.ok(samples.length>10);
  for(const [x,z] of samples)assert.ok(Number.isFinite(x)&&Number.isFinite(z));
});
