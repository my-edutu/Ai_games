'use strict';
// Isolated engine suitability probe. No production integration or tournament claim.
const SUBSTEPS=Number(process.env.MARBLE_PROBE_SUBSTEPS||1);
if (![1,2,4,8].includes(SUBSTEPS)) throw Error('Undeclared substep count');
const step=w=>{for(let i=0;i<SUBSTEPS;i++)w.step();};
const R = require('@dimforge/rapier3d-deterministic-compat');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { performance } = require('node:perf_hooks');
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const norm2 = v => v.x*v.x + v.y*v.y + v.z*v.z;
const state = b => ({p:b.translation(),v:b.linvel(),q:b.rotation(),w:b.angvel(),sleeping:b.isSleeping()});
const vector = (x=0,y=0,z=0)=>({x,y,z});
function world(gravity=vector()) {
  const w=new R.World(gravity);w.timestep=1/(60*SUBSTEPS);
  w.integrationParameters.numSolverIterations=8;
  w.integrationParameters.numInternalPgsIterations=2;
  w.integrationParameters.maxCcdSubsteps=8;
  w.integrationParameters.normalizedAllowedLinearError=.0001;
  w.integrationParameters.contact_natural_frequency=120;
  return w;
}
function material(c,friction=0,restitution=.22) {
  return c.setFriction(friction).setRestitution(restitution)
    .setFrictionCombineRule(R.CoefficientCombineRule.Min)
    .setRestitutionCombineRule(R.CoefficientCombineRule.Min);
}
function sphere(w,p,v=vector(),r=.28,friction=0,restitution=.22) {
  const b=w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z)
    .setLinvel(v.x,v.y,v.z).setCcdEnabled(true).setSoftCcdPrediction(.15).setCanSleep(false));
  w.createCollider(material(R.ColliderDesc.ball(r).setMass(1),friction,restitution),b);return b;
}
function plate(w,x,y,width,height,start,end,axis='x',thickness=.012,friction=0,restitution=.22) {
  const pts=[];
  for(const zoff of [0,-thickness])for(const xx of [x,x+width])for(const yy of [y,y+height]){
    const t=axis==='x'?(xx-x)/width:(yy-y)/height;
    pts.push(xx,yy,start+(end-start)*t+zoff);
  }
  const desc=R.ColliderDesc.convexHull(new Float32Array(pts));if(!desc)throw Error('Invalid convex plate');
  return w.createCollider(material(desc,friction,restitution));
}
function kinetic(b,r=.28) {return .5*b.mass()*norm2(b.linvel())+.2*b.mass()*r*r*norm2(b.angvel());}
function wedge() {
  const w=world();w.createCollider(material(R.ColliderDesc.cuboid(12,48,.1).setTranslation(12,48,4.9)));
  plate(w,10,10,7.6,10,5.558,5.948);
  const b=sphere(w,vector(10.28,15,5.28),vector(0,0,-2.4));const initial=state(b),inputEnergy=kinetic(b);
  const rows=[];let maxEnergy=0,minBottom=Infinity;
  for(let i=0;i<120;i++){step(w);maxEnergy=Math.max(maxEnergy,kinetic(b));minBottom=Math.min(minBottom,b.translation().z-.28);if(i<8||i===119)rows.push({step:i+1,...state(b),energy:kinetic(b)});}
  const result={initial,inputEnergy,maxEnergy,maxEnergyRatio:maxEnergy/inputEnergy,minBottom,rows,pass:maxEnergy/inputEnergy<=1.001&&minBottom>=4.998};w.free();return result;
}
function thinWall(speed) {
  const w=world();w.createCollider(material(R.ColliderDesc.cuboid(.006,2,2)));
  const b=sphere(w,vector(-1,0,0),vector(speed,0,0));const rows=[];let tunneled=false;
  for(let i=0;i<12;i++){step(w);rows.push(state(b));if(b.translation().x>.006+.28)tunneled=true;}
  w.free();return {speed,withinCurrentGameLimit:speed<=21.6,tunneled,pass:!tunneled,rows};
}
function opposingSpheres(speed) {
  const w=world();const a=sphere(w,vector(-.6,0,0),vector(speed,0,0));const b=sphere(w,vector(.6,0,0),vector(-speed,0,0));
  const inputEnergy=kinetic(a)+kinetic(b),rows=[];let crossed=false,maxEnergy=0,minSeparation=Infinity;
  for(let i=0;i<12;i++){step(w);const pa=a.translation(),pb=b.translation();crossed ||= pa.x>pb.x;minSeparation=Math.min(minSeparation,Math.sqrt((pa.x-pb.x)**2+(pa.y-pb.y)**2+(pa.z-pb.z)**2));maxEnergy=Math.max(maxEnergy,kinetic(a)+kinetic(b));rows.push({a:state(a),b:state(b)});}
  w.free();return {speed,withinCurrentGameLimit:speed<=21.6,crossed,minSeparation,maxEnergyRatio:maxEnergy/inputEnergy,pass:!crossed&&minSeparation>=.558&&maxEnergy/inputEnergy<=1.001,rows};
}
function rolling() {
  const w=world(vector(0,0,-10.8));plate(w,-20,-2,40,4,7,0,'x',.2,.7,.1);
  const slope=-7/40,norm=Math.sqrt(1+slope*slope),normal=vector(-slope/norm,0,1/norm);
  const x=-15,top=7+(x+20)*slope;
  const b=sphere(w,vector(x+normal.x*.28,0,top+normal.z*.28),vector(),.28,.7,.1);const initial=state(b);
  const rows=[];let maxPenetration=0;
  for(let i=0;i<180;i++){step(w);const p=b.translation(),localTop=7+(p.x+20)*slope;maxPenetration=Math.max(maxPenetration,.28-(p.z-localTop)/norm);if(i%15===0||i===179)rows.push({step:i+1,...state(b)});}
  const v=b.linvel(),omega=b.angvel(),slip=vector(v.x-.28*omega.y*normal.z,v.y+.28*omega.x*normal.z-.28*omega.z*normal.x,v.z+.28*omega.y*normal.x);
  const result={initial,final:state(b),maxPenetration,contactSlipSpeed:Math.sqrt(norm2(slip)),pass:b.translation().x>x+1&&Math.abs(omega.y)>1&&maxPenetration<=.002,rows};w.free();return result;
}
function snapshotAndPopulation() {
  const w=world(vector(0,0,-10.8));plate(w,-8,-20,16,40,1,7,'y',.2,.5,.1);
  w.createCollider(material(R.ColliderDesc.cuboid(.1,20,2).setTranslation(-8.1,0,5),.5,.2));
  w.createCollider(material(R.ColliderDesc.cuboid(.1,20,2).setTranslation(8.1,0,5),.5,.2));
  const bodies=[];for(let i=0;i<32;i++)bodies.push(sphere(w,vector(-5.25+(i%8)*1.5,14+Math.floor(i/8)*.8,6.7+Math.floor(i/8)*.15),vector(),.28,.5,.1));
  const costs=[];for(let i=0;i<240;i++){const t=performance.now();step(w);costs.push(performance.now()-t);}
  const saved=w.takeSnapshot(),restored=R.World.restoreSnapshot(saved);let divergentStep=null,byteSnapshotDifferenceStep=null,maxActive=0;
  for(let i=0;i<600;i++){
    let t=performance.now();step(w);costs.push(performance.now()-t);step(restored);
    const a=bodies.map(b=>state(b)),b=bodies.map(b=>state(restored.getRigidBody(b.handle)));
    if(JSON.stringify(a)!==JSON.stringify(b)&&divergentStep===null)divergentStep=i+1;
    if(i%100===0&&hash(w.takeSnapshot())!==hash(restored.takeSnapshot())&&byteSnapshotDifferenceStep===null)byteSnapshotDifferenceStep=i+1;
    maxActive=Math.max(maxActive,bodies.filter(b=>!b.isSleeping()).length);
  }
  costs.sort((a,b)=>a-b);const p=x=>costs[Math.ceil(costs.length*x)-1];
  const result={population:32,snapshotBytes:saved.length,snapshotSha256:hash(saved),sameProcessContinuationSteps:600,divergentStep,byteSnapshotDifferenceStep,maxActive,
    synchronousStepMs:{p50:p(.5),p95:p(.95),p99:p(.99),max:costs.at(-1)},pass:divergentStep===null&&byteSnapshotDifferenceStep===null,
    limitations:['Synthetic slope scene, not the game or a complete tournament','Same-process same-build restore, not cross-platform proof','Shared host CPU only; no target hardware, rendering or sustained performance acceptance']};
  w.free();restored.free();return result;
}
(async()=>{
  await R.init();
  const result={engine:'@dimforge/rapier3d-deterministic-compat',version:R.version(),packageVersion:'0.21.0',license:'Apache-2.0',scriptSha256:hash(fs.readFileSync(__filename)),
    units:'metres; seconds; kilograms; source mm/tick velocities multiplied by .06; source gravity 3mm/tick² = 10.8m/s²',settings:{publicDt:1/60,physicalDt:1/(60*SUBSTEPS),fixedSubsteps:SUBSTEPS,softCcdPrediction:.15,contactNaturalFrequencyHz:120,solverIterations:8,internalPgsIterations:2,maxCcdSubsteps:8,allowedLinearError:.0001},
    wedge:wedge(),thinWall:[21.6,216].map(thinWall),opposingSpheres:[21.6,216].map(opposingSpheres),rolling:rolling(),snapshot:snapshotAndPopulation(),
    verdict:'UNREVIEWED SUITABILITY DATA; engine not adopted; no production files changed'};
  fs.writeFileSync('/tmp/marble-rigid-probe/suitability-soft015-hz120-substeps-'+SUBSTEPS+'-result.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({...result,wedge:{...result.wedge,rows:undefined},thinWall:result.thinWall.map(x=>({...x,rows:undefined})),opposingSpheres:result.opposingSpheres.map(x=>({...x,rows:undefined})),rolling:{...result.rolling,rows:undefined}},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
