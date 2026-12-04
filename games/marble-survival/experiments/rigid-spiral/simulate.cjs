'use strict';
// Original geometry / isolated physics experiment. This is not a game tournament.
const R=require('@dimforge/rapier3d-deterministic-compat');
const fs=require('node:fs'),crypto=require('node:crypto'),zlib=require('node:zlib'),path=require('node:path');
const output=path.resolve(process.env.MARBLE_SPIRAL_OUTPUT||path.join(__dirname,'generated'));
fs.mkdirSync(output,{recursive:true});
const {performance}=require('node:perf_hooks');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const qmul=(a,b)=>({x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w,w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z});
const P={radius:14,halfWidth:3,startHeight:17,drop:16,angle:Math.PI*3,bank:.28,trough:.035,segments:512,across:8};
const pitch=P.drop/P.angle,ballRadius=.28,substeps=8,dt=1/480;
const V=(x=0,y=0,z=0)=>({x,y,z});
const norm=v=>Math.hypot(v.x,v.y,v.z);
const unit=v=>{const n=norm(v);return V(v.x/n,v.y/n,v.z/n);};
const position=(theta,u)=>V((P.radius+u)*Math.cos(theta),(P.radius+u)*Math.sin(theta),P.startHeight-pitch*theta+P.bank*u+P.trough*u*u);
const normal=(theta,u)=>{const r=P.radius+u,f=P.bank+2*P.trough*u;return unit(V(-pitch*Math.sin(theta)-f*r*Math.cos(theta),pitch*Math.cos(theta)-f*r*Math.sin(theta),r));};
function geometry(){
 const vertices=[],indices=[],rails=[],railIndices=[];
 for(let i=0;i<=P.segments;i++)for(let j=0;j<=P.across;j++){const p=position(P.angle*i/P.segments,-P.halfWidth+2*P.halfWidth*j/P.across);vertices.push(p.x,p.y,p.z);}
 for(let i=0;i<P.segments;i++)for(let j=0;j<P.across;j++){const a=i*(P.across+1)+j,b=a+1,c=a+P.across+1,d=c+1;indices.push(a,b,c,b,d,c);}
 for(const side of [-1,1]){
  const base=rails.length/3;
  for(let i=0;i<=P.segments;i++){const p=position(P.angle*i/P.segments,side*P.halfWidth);rails.push(p.x,p.y,p.z,p.x,p.y,p.z+.85);}
  for(let i=0;i<P.segments;i++){const a=base+2*i;if(side<0)railIndices.push(a,a+2,a+1,a+1,a+2,a+3);else railIndices.push(a,a+1,a+2,a+1,a+3,a+2);}
 }
 return {vertices,indices,rails,railIndices};
}
(async()=>{
 await R.init();const geo=geometry(),world=new R.World(V(0,0,-10.8));world.timestep=dt;
 Object.assign(world.integrationParameters,{numSolverIterations:8,numInternalPgsIterations:2,maxCcdSubsteps:8,normalizedAllowedLinearError:.0001,contact_natural_frequency:120});
 const material=d=>d.setFriction(.5).setRestitution(.22).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitutionCombineRule(R.CoefficientCombineRule.Min);
 const flags=R.TriMeshFlags.FIX_INTERNAL_EDGES;
 const track=world.createCollider(material(R.ColliderDesc.trimesh(new Float32Array(geo.vertices),new Uint32Array(geo.indices),flags)));
 const rails=world.createCollider(material(R.ColliderDesc.trimesh(new Float32Array(geo.rails),new Uint32Array(geo.railIndices),flags)));
 const thetaRotor=1.8,anchor=position(thetaRotor,0),mountNormal=normal(thetaRotor,0),mountTangent=unit(V(-P.radius*Math.sin(thetaRotor),P.radius*Math.cos(thetaRotor),-pitch));
 const mountAcross=unit(V(mountTangent.y*mountNormal.z-mountTangent.z*mountNormal.y,mountTangent.z*mountNormal.x-mountTangent.x*mountNormal.z,mountTangent.x*mountNormal.y-mountTangent.y*mountNormal.x));
 anchor.x+=mountNormal.x*.37;anchor.y+=mountNormal.y*.37;anchor.z+=mountNormal.z*.37;
 const baseQ={x:-mountNormal.y,y:mountNormal.x,z:0,w:1+mountNormal.z},baseLength=Math.hypot(baseQ.x,baseQ.y,baseQ.z,baseQ.w);for(const k of Object.keys(baseQ))baseQ[k]/=baseLength;
 const rotorOrientation=time=>{const a=(thetaRotor-.7+time*.65)/2;return qmul({x:mountNormal.x*Math.sin(a),y:mountNormal.y*Math.sin(a),z:mountNormal.z*Math.sin(a),w:Math.cos(a)},baseQ);};
 const rotor=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(anchor.x,anchor.y,anchor.z).setRotation(rotorOrientation(0)));
 const rotorCollider=world.createCollider(material(R.ColliderDesc.capsule(2.25,.12)),rotor);
 const bodies=[],colliders=[],history=[],events=[],costs=[],physicsCosts=[];const previousAngles=[],progress=[];const terminal=new Map();
 for(let i=0;i<32;i++){
  const theta=.08+Math.floor(i/8)*.06,u=-2.45+(i%8)*.7,surface=position(theta,u),ray=new R.Ray(V(surface.x,surface.y,surface.z+2),V(0,0,-1)),hit=track.castRayAndGetNormal(ray,4,false);
  if(!hit)throw Error('Spawn ray missed authored triangle mesh');
  const p=V(surface.x,surface.y,surface.z+2-hit.timeOfImpact),n=hit.normal;
  const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x+n.x*ballRadius,p.y+n.y*ballRadius,p.z+n.z*ballRadius+.001).setCcdEnabled(true).setSoftCcdPrediction(.15).setCanSleep(false));
  const collider=world.createCollider(material(R.ColliderDesc.ball(ballRadius).setMass(1)),body);
  bodies.push(body);colliders.push(collider);previousAngles.push(Math.atan2(body.translation().y,body.translation().x));progress.push(theta);
 }
 const initial=bodies.map((b,id)=>({id,position:b.translation(),velocity:b.linvel(),rotation:b.rotation(),angularVelocity:b.angvel(),mass:b.mass()}));
 let maxPenetration=0,maxPairPenetration=0,maxAngularVelocity=0,maxSpeed=0,maxLiveSpeed=0,nonfinite=0,totalContactManifolds=0;const penetrations=[];
 let restored=null,restoreSnapshot=null,restoreDivergence=null,restoreSteps=0;
 const signature=w=>bodies.map(b=>{const x=w.getRigidBody(b.handle);return [x.translation(),x.rotation(),x.linvel(),x.angvel()];});
 for(let tick=0;tick<3600;tick++){
  const started=performance.now();let physicsCost=0;
  for(let sub=0;sub<substeps;sub++){
   const physicalStep=tick*substeps+sub+1,time=physicalStep*dt,a=thetaRotor-.7+time*.65;
   const q=rotorOrientation(time),physicsStarted=performance.now();rotor.setNextKinematicRotation(q);world.step();physicsCost+=performance.now()-physicsStarted;
   if(restored){restored.getRigidBody(rotor.handle).setNextKinematicRotation(q);restored.step();restoreSteps++;}
   for(let i=0;i<bodies.length;i++){
    const b=bodies[i],p=b.translation(),v=b.linvel(),w=b.angvel();
    if(![p.x,p.y,p.z,v.x,v.y,v.z,w.x,w.y,w.z].every(Number.isFinite))nonfinite++;
    maxSpeed=Math.max(maxSpeed,norm(v));if(!terminal.has(i))maxLiveSpeed=Math.max(maxLiveSpeed,norm(v));maxAngularVelocity=Math.max(maxAngularVelocity,norm(w));
    const angle=Math.atan2(p.y,p.x);let delta=angle-previousAngles[i];while(delta>Math.PI)delta-=Math.PI*2;while(delta< -Math.PI)delta+=Math.PI*2;progress[i]+=delta;previousAngles[i]=angle;
    if(!terminal.has(i)&&progress[i]>=P.angle&&Math.abs(Math.hypot(p.x,p.y)-P.radius)<P.halfWidth+.28&&p.z>-.3&&p.z<3.0){terminal.set(i,{type:'finish',physicalStep,time});events.push({id:i,...terminal.get(i),position:p});}
    if(!terminal.has(i)&&p.z< -6){terminal.set(i,{type:'fall',physicalStep,time});events.push({id:i,...terminal.get(i),position:p});}
    world.contactPairsWith(colliders[i],other=>world.contactPair(colliders[i],other,manifold=>{
     totalContactManifolds++;
     for(let j=0;j<manifold.numContacts();j++){
      const depth=Math.max(0,-manifold.contactDist(j));maxPenetration=Math.max(maxPenetration,depth);
      if(depth>.002&&penetrations.length<40)penetrations.push({id:i,tick,sub,depth,other:other.handle,position:p});
     }
    }));
   }
   for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
    const a=bodies[i].translation(),b=bodies[j].translation();maxPairPenetration=Math.max(maxPairPenetration,2*ballRadius-Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z));
   }
  }
  costs.push(performance.now()-started);physicsCosts.push(physicsCost);
  if(restored&&restoreDivergence===null&&JSON.stringify(signature(world))!==JSON.stringify(signature(restored)))restoreDivergence=tick;
  if(tick===360){restoreSnapshot=world.takeSnapshot();restored=R.World.restoreSnapshot(restoreSnapshot);}
  if(tick%2===0)history.push({tick,time:(tick+1)/60,rotorRotation:rotor.rotation(),bodies:bodies.map((b,id)=>({id,p:b.translation(),q:b.rotation(),v:b.linvel(),w:b.angvel(),progress:progress[id],terminal:terminal.get(id)?.type??null}))});
  if(terminal.size===bodies.length)break;
 }
 costs.sort((a,b)=>a-b);physicsCosts.sort((a,b)=>a-b);const percentile=p=>costs[Math.ceil(costs.length*p)-1],physicsPercentile=p=>physicsCosts[Math.ceil(physicsCosts.length*p)-1];
 const report={title:'Original banked spiral / moving rotor engine suitability experiment',engine:'@dimforge/rapier3d-deterministic-compat@0.21.0',scriptSha256:sha(fs.readFileSync(__filename)),geometrySha256:sha(JSON.stringify(geo)),revision:'v5 extends unchanged v4 physics to a 60-second horizon and separately times only primary world step plus rotor-next-pose calls; no geometry, material or contact-setting changes',geometryParameters:P,triangleCount:(geo.indices.length+geo.railIndices.length)/3,ballRadius,population:32,settings:{dt,substeps,solverIterations:8,pgsIterations:2,maxCcdSubsteps:8,softCcdPrediction:.15,friction:.5,restitution:.22,allowedLinearError:.0001,contactNaturalFrequencyHz:120},initial,events,finished:events.filter(e=>e.type==='finish').length,fallen:events.filter(e=>e.type==='fall').length,unresolved:32-terminal.size,maxPenetration,maxPairPenetration,maxSpeed,maxLiveSpeed,maxAngularVelocity,nonfinite,totalContactManifolds,penetrations,restore:{atTick:360,snapshotBytes:restoreSnapshot?.length,continuedPhysicalSteps:restoreSteps,divergentTick:restoreDivergence},primaryPhysicsTickMs:{samples:physicsCosts.length,p50:physicsPercentile(.5),p95:physicsPercentile(.95),p99:physicsPercentile(.99),max:physicsCosts.at(-1)},inclusiveAuditTickMs:{p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),max:costs.at(-1)},limitations:['Unreviewed prototype; not adopted by production','No render, commercial, fairness, audio or target performance acceptance','Inclusive audit timings include per-substep contacts, all-pairs distance oracle and simultaneous restored world; primaryPhysicsTickMs isolates primary step and kinematic-next-pose calls on this shared host, not target hardware', 'maxSpeed includes already-finished bodies falling away from the diagnostic track; maxLiveSpeed excludes terminal bodies','Reported penetration is every internal-step sampled manifold plus explicit sphere-pair distance, not a continuous maximum','Finish identifies this diagnostic ribbon end only; no tournament bracket or championship']};
 fs.writeFileSync(path.join(output,'physics-report.json'),JSON.stringify(report,null,2));
 fs.writeFileSync(path.join(output,'recording.json.gz'),zlib.gzipSync(JSON.stringify({report,geometry:geo,frames:history}),{level:6}));
 console.log(JSON.stringify({...report,initial:undefined,events:undefined,penetrations:report.penetrations.slice(0,5)},null,2));
 world.free();restored?.free();
})().catch(e=>{console.error(e);process.exitCode=1;});
