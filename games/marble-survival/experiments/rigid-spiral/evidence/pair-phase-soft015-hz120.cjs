'use strict';
const R=require('@dimforge/rapier3d-deterministic-compat');
const fs=require('node:fs'),crypto=require('node:crypto');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
(async()=>{
 await R.init();const results=[];const velocities=[1,5,10,21.6,28.8];
 for(const speed of velocities)for(let phase=0;phase<41;phase++){
  const radius=.28,gap=.001+phase*.0061;
  const w=new R.World({x:0,y:0,z:0});w.timestep=1/480;
  Object.assign(w.integrationParameters,{numSolverIterations:8,numInternalPgsIterations:2,maxCcdSubsteps:8,normalizedAllowedLinearError:.0001,contact_natural_frequency:120});
  const make=sign=>{const b=w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(sign*(radius+gap/2),0,0).setLinvel(-sign*speed,0,0).setCcdEnabled(true).setSoftCcdPrediction(.15).setCanSleep(false));w.createCollider(R.ColliderDesc.ball(radius).setMass(1).setFriction(0).setRestitution(.22),b);return b;};
  const a=make(-1),b=make(1);let minSeparation=Infinity,maxEnergyRatio=0,crossed=false,closestStep=null,firstImpulseSeparation=null;
  for(let step=0;step<240;step++){
   const beforeV=a.linvel().x,beforeGap=b.translation().x-a.translation().x;w.step();
   const d=b.translation().x-a.translation().x;
   if(d<minSeparation){minSeparation=d;closestStep=step+1;}
   if(firstImpulseSeparation===null&&Math.abs(a.linvel().x-beforeV)>.01)firstImpulseSeparation={before:beforeGap,after:d,step:step+1};
   crossed ||= d<0;maxEnergyRatio=Math.max(maxEnergyRatio,(a.linvel().x**2+b.linvel().x**2)/(2*speed**2));
  }
  results.push({speed,phase,gap,minSeparation,penetration:Math.max(0,2*radius-minSeparation),closestStep,crossed,maxEnergyRatio,firstImpulseSeparation,pass:!crossed&&minSeparation>=.558&&maxEnergyRatio<=1.001});w.free();
 }
 const out={engine:'@dimforge/rapier3d-deterministic-compat@0.21.0',scriptSha256:sha(fs.readFileSync(__filename)),dt:1/480,softCcdPrediction:.15,settings:{numSolverIterations:8,numInternalPgsIterations:2,maxCcdSubsteps:8,normalizedAllowedLinearError:.0001,contact_natural_frequency:120},cases:results.length,failed:results.filter(r=>!r.pass).length,maxPenetration:Math.max(...results.map(r=>r.penetration)),results,limitations:['Isolated synthetic engine probe only','Every internal step sampled, not continuous substep trajectories','No production engine replacement approval']};
 fs.writeFileSync('/tmp/marble-rigid-probe/pair-phase-soft015-hz120-result.json',JSON.stringify(out,null,2));console.log(JSON.stringify({...out,results:out.results.filter(r=>!r.pass).slice(0,6)},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
