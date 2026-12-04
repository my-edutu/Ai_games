import test from 'node:test';import assert from 'node:assert/strict';
import {createSceneCamera,cameraRoofOccluders,cameraVolumeOccluders} from '../web/camera-rig.js';
import {worksYardCameraVolumes} from '../web/environment-interiors.js';
import {createGame,stepGame} from '../dist/index.js';
test('camera selects an unobstructed outdoor sightline instead of disappearing behind an occupied wall',()=>{
 const buildings=[{id:'shop',x:0,y:5,w:5,h:5,floors:2,roofVisible:false,kind:'shop'}];
 const target=[0,1.25,0],eye=[0,4,9],camera=createSceneCamera().solve(target,eye,buildings);
 assert.ok(camera.every(Number.isFinite));assert.equal(cameraRoofOccluders(target,camera,buildings.map(b=>({...b,roofVisible:true}))),0);
 assert.ok(Math.hypot(camera[0]-target[0],camera[2]-target[2])>3);
});
test('interior camera stays inside the furnished room with space around the person at its doorway',()=>{
 const room={id:'room',x:0,y:0,w:6,h:5,floors:1,roofVisible:false,kind:'hospital'};
 const eye=createSceneCamera().solve([0,1.25,2.2],[0,4,9],[room],{roomId:'room'});
 assert.ok(Math.abs(eye[0])<3&&Math.abs(eye[2])<2.5);assert.ok(eye[1]<2.5);
 assert.ok(Math.hypot(eye[0],eye[2]-2.2)>1.4);
});
test('open sided refuge and empty street preserve the requested composition',()=>{
 const eye=[4,3,8],target=[0,1.25,0];
 assert.deepEqual(createSceneCamera().solve(target,eye,[{id:'safehouse',kind:'safehouse',x:0,y:4,w:10,h:8,roofVisible:true}]),eye);
});
test('camera avoids the actual wash-bay roof while its open space remains usable',()=>{
 const refuge={id:'safehouse',kind:'safehouse',x:0,y:0,w:10,h:8,roofVisible:true};
 const volumes=worksYardCameraVolumes(refuge),target=[0,1.25,0],desired=[-8,4,0];
 assert.equal(cameraVolumeOccluders(target,desired,volumes),1);
 const eye=createSceneCamera().solve(target,desired,[refuge],{volumes});
 assert.equal(cameraVolumeOccluders(target,eye,volumes),0);
 assert.equal(cameraVolumeOccluders([0,1.2,0],[-8,1.2,0],volumes),0,'open below the roof');
});
test('recorded seed2026 tick519 combat keeps the camera out of both sides of a narrow alley',()=>{
 let game=createGame({seed:2026,zombieCount:180});
 for(let i=0;i<519;i++)game=stepGame(game,1/30);
 const subject=game.survivors[0],target=[subject.x,1.25,subject.y];
 const opaque=game.buildings.filter(b=>b.kind!=='safehouse').map(b=>({...b,roofVisible:true}));
 for(const orbit of [-3.14,-1.4,0,.46,1.26,2.86]){
  const desired=[subject.x+Math.sin(orbit)*9.3,4.06,subject.y+Math.cos(orbit)*9.3];
  const eye=createSceneCamera().solve(target,desired,game.buildings);
  assert.equal(cameraRoofOccluders(target,eye,opaque),0,`unblocked combat at yaw ${orbit}`);
  for(const b of opaque)assert.ok(Math.abs(eye[0]-b.x)>b.w/2||Math.abs(eye[2]-b.y)>b.h/2||eye[1]>2.7+b.floors*1.25+1.18,'camera stays outside masonry');
  assert.ok(Math.hypot(eye[0]-subject.x,eye[2]-subject.y)>3,'does not collapse into the actor');
 }
});
