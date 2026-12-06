'use strict';
// Experimental SI-unit translational spheres. No production import.
function solveSphereWindow(input,duration,{restitution=.22,maxEvents=256,maxIterations=256,geometryTolerance=1e-10,velocityTolerance=1e-10}={}){
 if(!Number.isFinite(duration)||duration<0||!Number.isFinite(restitution)||restitution<0||restitution>1||!Number.isInteger(maxEvents)||maxEvents<0||!Number.isInteger(maxIterations)||maxIterations<1||!Number.isFinite(geometryTolerance)||geometryTolerance<=0||geometryTolerance>1e-8||!Number.isFinite(velocityTolerance)||velocityTolerance<=0||velocityTolerance>1e-8)throw new RangeError('invalid experiment settings');
 const bodies=input.map(b=>{
  if(!Number.isSafeInteger(b.id)||!Array.isArray(b.p)||!Array.isArray(b.v)||b.p.length!==3||b.v.length!==3||![...b.p,...b.v,b.radius,b.mass].every(Number.isFinite)||b.radius<=0||b.mass<=0)throw new RangeError('invalid sphere');
  return {id:b.id,p:[...b.p],v:[...b.v],radius:b.radius,mass:b.mass};
 }).sort((a,b)=>a.id-b.id);
 if(new Set(bodies.map(b=>b.id)).size!==bodies.length)throw new RangeError('duplicate id');
 const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]),length=a=>Math.hypot(...a);
 const pairs=[];for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++)pairs.push([bodies[i],bodies[j]]);
 const events=[],segments=[];let elapsed=0,minSeparation=Infinity;
 const finish=(ok,reason=null)=>({ok,reason,elapsed,remaining:duration-elapsed,minSeparation:Number.isFinite(minSeparation)?minSeparation:null,bodies,events,segments});
 const kinetic=()=>bodies.reduce((sum,b)=>sum+.5*b.mass*dot(b.v,b.v),0);
 const momentum=()=>bodies.reduce((p,b)=>p.map((x,i)=>x+b.mass*b.v[i]),[0,0,0]);
 const initialEnergy=kinetic();
 if(!Number.isFinite(initialEnergy))return finish(false,'nonfinite-initial-energy');
 for(const [a,b] of pairs){
  const separation=length(sub(b.p,a.p))-a.radius-b.radius;
  minSeparation=Math.min(minSeparation,separation);
  if(!Number.isFinite(separation)||separation < -geometryTolerance)return finish(false,'initial-overlap');
 }
 function earliest(a,b,remaining){
  const p=sub(b.p,a.p),v=sub(b.v,a.v),r=a.radius+b.radius;
  const speed2=dot(v,v),pv=dot(p,v),dist=length(p);
  if(!speed2||pv>=0)return Infinity;
  if(dist-r<=geometryTolerance)return pv/dist < -velocityTolerance?0:Infinity;
  // Cross-product distance to the motion line avoids cancellation at grazing.
  const cross=[p[1]*v[2]-p[2]*v[1],p[2]*v[0]-p[0]*v[2],p[0]*v[1]-p[1]*v[0]];
  const miss2=dot(cross,cross)/speed2,penetrationPotential=r*r-miss2;
  if(penetrationPotential<=0)return Infinity;
  const c=(dist-r)*(dist+r),t=c/(-pv+Math.sqrt(speed2*penetrationPotential));
  return t>=0&&t<=remaining?t:Infinity;
 }
 function travel(dt){
  let minimum=Infinity;
  for(const [a,b] of pairs){
   const p=sub(b.p,a.p),v=sub(b.v,a.v),vv=dot(v,v);
   const t=vv?Math.max(0,Math.min(dt,-dot(p,v)/vv)):0;
   const gap=length(p.map((x,i)=>x+v[i]*t))-a.radius-b.radius;
   minimum=Math.min(minimum,gap);
  }
  minSeparation=Math.min(minSeparation,minimum);
  if(!Number.isFinite(minimum)&&pairs.length||minimum < -geometryTolerance*4)return false;
  for(const b of bodies)b.p=b.p.map((x,i)=>x+b.v[i]*dt);
  if(!bodies.every(b=>b.p.every(Number.isFinite)))return false;
  segments.push({start:elapsed,duration:dt,minSeparation:Number.isFinite(minimum)?minimum:null});
  elapsed=Math.min(duration,elapsed+dt);
  return true;
 }
 while(true){
  const remaining=duration-elapsed;let first=Infinity;
  for(const [a,b] of pairs)first=Math.min(first,earliest(a,b,remaining));
  if(first===Infinity){
   if(remaining>0&&!travel(remaining))return finish(false,'continuous-penetration');
   return finish(true);
  }
  if(events.length>=maxEvents)return finish(false,'event-budget-exhausted');
  if(!travel(first))return finish(false,'continuous-penetration');
  // Only touching contacts; numerical equality band is 0.1 nm by default.
  const contacts=[];
  for(const [a,b] of pairs){
   const delta=sub(b.p,a.p),dist=length(delta),gap=dist-a.radius-b.radius;
   if(gap < -geometryTolerance*4)return finish(false,'contact-penetration');
   if(gap>geometryTolerance||dist===0)continue;
   const normal=delta.map(x=>x/dist),pre=dot(sub(b.v,a.v),normal);
   contacts.push({a,b,normal,pre,target:pre < -velocityTolerance?-restitution*pre:0,lambda:0,gap});
  }
  if(!contacts.some(c=>c.pre < -velocityTolerance))return finish(false,'unresolved-impact-time');
  const beforeEnergy=kinetic(),beforeMomentum=momentum(),beforeVelocities=bodies.map(b=>[...b.v]);
  let converged=false,iterations=0;
  for(let pass=0;pass<maxIterations;pass++){
   iterations=pass+1;
   for(const c of contacts){
    const speed=dot(sub(c.b.v,c.a.v),c.normal),inv=1/c.a.mass+1/c.b.mass;
    const lambda=Math.max(0,c.lambda+(c.target-speed)/inv),change=lambda-c.lambda;c.lambda=lambda;
    for(let i=0;i<3;i++){c.a.v[i]-=c.normal[i]*change/c.a.mass;c.b.v[i]+=c.normal[i]*change/c.b.mass;}
   }
   converged=contacts.every(c=>{
    const speed=dot(sub(c.b.v,c.a.v),c.normal);
    return speed>=c.target-velocityTolerance&&(c.lambda<=velocityTolerance||Math.abs(speed-c.target)<=velocityTolerance);
   });
   if(converged)break;
  }
  const afterEnergy=kinetic(),afterMomentum=momentum();
  const valid=converged&&Number.isFinite(afterEnergy)&&afterEnergy<=beforeEnergy+1e-9*Math.max(1,beforeEnergy)&&afterMomentum.every((x,i)=>Math.abs(x-beforeMomentum[i])<=1e-9*Math.max(1,Math.abs(beforeMomentum[i])));
  if(!valid){
   bodies.forEach((b,i)=>b.v=beforeVelocities[i]);
   return finish(false,converged?'nonpassive-contact-response':'contact-iteration-budget-exhausted');
  }
  const impulses=contacts.filter(c=>c.lambda>0).map(c=>({ids:[c.a.id,c.b.id],normal:c.normal,gap:c.gap,preSpeed:c.pre,targetSpeed:c.target,postSpeed:dot(sub(c.b.v,c.a.v),c.normal),impulse:c.lambda}));
  if(!impulses.length){bodies.forEach((b,i)=>b.v=beforeVelocities[i]);return finish(false,'empty-contact-response');}
  events.push({time:elapsed,iterations,beforeEnergy,afterEnergy,beforeMomentum,afterMomentum,impulses});
 }
}
module.exports={solveSphereWindow};
