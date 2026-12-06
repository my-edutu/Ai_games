'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {solveSphereWindow}=require('../../games/marble-survival/experiments/coupled-spheres/solver.cjs');
function probe(solve,assert){
 const body=(id,x,vx,y=0,vy=0,mass=1)=>({id,p:[x,y,0],v:[vx,vy,0],mass,radius:.28});
 const close=(a,b,tol=1e-8)=>assert(Math.abs(a-b)<=tol,`expected ${b}, got ${a}`);
 const good=r=>{assert(r.ok,JSON.stringify({reason:r.reason,elapsed:r.elapsed}));close(r.remaining,0,1e-14);assert(r.minSeparation===null||r.minSeparation>=-4e-10,'continuous closest approach');};
 const cascade=[body(0,0,5),body(1,.561,0),body(2,1.122,0)];
 const r=solve(cascade,1/480);good(r);
 assert(JSON.stringify(r.events.map(e=>e.impulses.map(i=>i.ids)))==='[[[0,1]],[[1,2]],[[0,1]]]','retained chronological sequence');
 [1.486095,1.653405,1.8605].forEach((v,i)=>close(r.bodies[i].v[0],v,1e-12));
 assert(JSON.stringify(cascade)===JSON.stringify([body(0,0,5),body(1,.561,0),body(2,1.122,0)]),'no mutation');
 const sym=solve([body(0,-.561,5),body(1,0,0),body(2,.561,-5)],.01);good(sym);assert(sym.events.length===1&&sym.events[0].impulses.length===2,'simultaneous group');[-1.1,0,1.1].forEach((v,i)=>close(sym.bodies[i].v[0],v));
 const touching=solve([body(0,0,5),body(1,.56,0),body(2,1.12,0)],.01);good(touching);[.9333333333333,2.0333333333333,2.0333333333333].forEach((v,i)=>close(touching.bodies[i].v[0],v));
 const ring=Array.from({length:8},(_,i)=>{const a=i*Math.PI/4,rad=.561/(2*Math.sin(Math.PI/8));return {id:i,p:[Math.cos(a)*rad,Math.sin(a)*rad,0],v:[-Math.cos(a)*2,-Math.sin(a)*2,0],radius:.28,mass:1}});
 const rr=solve(ring,.01);good(rr);assert(rr.events.length===1&&rr.events[0].impulses.length===8,'ring group');rr.bodies.forEach((b,i)=>b.v.forEach((v,j)=>close(v,-.22*ring[i].v[j])));
 const perm=solve(ring.slice().reverse(),.01);assert(JSON.stringify(perm)===JSON.stringify(rr),'input array order independent for fixed IDs');
 let misses=0,pairs=0;let maxPenetration=0,maxVelocityError=0;
 for(const speed of [.2,1,5,20,60])for(const gap of [.0001,.000999987,.002])for(let phase=0;phase<41;phase++){
  const time=.001+phase*.0002;
  const noHit=solve([body(0,-speed*time,speed),body(1,0,0,.56+gap)],time+.001);
  good(noHit);assert(noHit.events.length===0,'near miss must be passive');close(noHit.bodies[0].v[0],speed,1e-12);close(noHit.minSeparation,gap,1e-10);misses++;
 }
 for(const speed of [.2,1,5,20,60])for(const mass of [.5,1,2])for(let phase=0;phase<41;phase++){
  const time=.001+phase*.0002;
  const hit=solve([body(0,0,speed),body(1,.56+speed*time,0,0,0,mass)],time+.001);
  good(hit);assert(hit.events.length===1,'one true contact');close(hit.events[0].time,time,1e-10);
  const expectedA=(1-.22*mass)*speed/(1+mass),expectedB=1.22*speed/(1+mass);
  maxVelocityError=Math.max(maxVelocityError,Math.abs(hit.bodies[0].v[0]-expectedA),Math.abs(hit.bodies[1].v[0]-expectedB));
  close(hit.bodies[0].v[0],expectedA);close(hit.bodies[1].v[0],expectedB);maxPenetration=Math.max(maxPenetration,-hit.minSeparation);pairs++;
 }
 const tangent=solve([body(0,-.1,5),body(1,0,0,.56)],.04);good(tangent);assert(tangent.events.length===0,'exact tangent no normal impulse');
 const resting=solve([body(0,0,0),body(1,.56,0)],.05);good(resting);assert(resting.events.length===0,'stationary contact passive');
 const over=solve([body(0,0,0),body(1,.559,0)],.01);assert(!over.ok&&over.reason==='initial-overlap'&&over.elapsed===0,'initial overlap rejected');
 const budget=solve(cascade,1/480,{maxEvents:1});assert(!budget.ok&&budget.reason==='event-budget-exhausted'&&budget.remaining>0,'budget cannot silently consume physical time');
 const iter=solve(ring,.01,{maxIterations:1});assert(!iter.ok&&iter.reason==='contact-iteration-budget-exhausted'&&iter.remaining>0,'unconverged contacts fail closed');
 const partial=solve(cascade,.0008);good(partial);const restored=JSON.parse(JSON.stringify(partial.bodies));const cold=solve(restored,1/480-.0008),same=solve(partial.bodies,1/480-.0008);good(cold);assert(JSON.stringify(cold)===JSON.stringify(same),'same-build cold serialized continuation');cold.bodies.forEach((b,i)=>{close(b.v[0],r.bodies[i].v[0]);close(b.p[0],r.bodies[i].p[0]);});
 return {scope:'free translational spheres only; no track, spin, gravity, friction or authority adoption',cascade:r.events.map(e=>({time:e.time,ids:e.impulses.map(c=>c.ids)})),cascadeVelocities:r.bodies.map(b=>b.v[0]),simultaneousRing:{iterations:rr.events[0].iterations,minimumSeparation:rr.minSeparation},nearMissCases:misses,truePairCases:pairs,maxPairPenetrationMetres:maxPenetration,maxPairVelocityErrorMps:maxVelocityError};
}
test('isolated actual contact-time solver: retained cascade, simultaneous contacts and phase corpus',()=>{console.log(JSON.stringify(probe(solveSphereWindow,assert.ok)));});
