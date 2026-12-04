import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../dist/index.js';
import {createStoryDirector} from '../web/story-director.js';

function quiet(){const g=createGame({seed:2026,zombieCount:0});for(const s of g.survivors){s.action='idle';s.threat=0;s.health=100;s.escortCivilianId=null;}return g;}
test('director holds a human subject through brief competing combat events',()=>{
 const g=quiet(),d=createStoryDirector(),first=d.update(g);g.survivors[1].action='attack';g.survivors[1].threat=.8;
 for(let t=1;t<12;t++){g.time.elapsed=t;assert.equal(d.update(g).targetId,first.targetId);}
 g.time.elapsed=13;assert.equal(d.update(g).targetId,g.survivors[1].id);
});
test('director changes immediately when its subject dies and does not choose an infected centroid',()=>{
 const g=quiet(),d=createStoryDirector(),first=d.update(g);g.survivors.find(s=>s.id===first.targetId).alive=false;
 const next=d.update(g);assert.notEqual(next.targetId,first.targetId);assert.ok(g.survivors.some(s=>s.id===next.targetId&&s.alive));
});
test('camera selection is independent of rendering refresh rate',()=>{
 function run(hz){const g=quiet(),d=createStoryDirector(),result=[];for(let frame=0;frame<=hz*90;frame++){g.time.elapsed=frame/hz;g.survivors[1].action=g.time.elapsed>=15&&g.time.elapsed<27?'scavenge':'idle';const shot=d.update(g);if(frame%hz===0)result.push(shot.targetId);}return result;}
 assert.deepEqual(run(30),run(60));
});
test('a genuine medical emergency interrupts a held shot after a bounded transition',()=>{
 const g=quiet(),d=createStoryDirector();d.update(g);g.time.elapsed=4;g.survivors[2].health=9;g.survivors[2].threat=.9;
 const shot=d.update(g);assert.equal(shot.targetId,g.survivors[2].id);assert.equal(shot.mode,'near-death');
});
