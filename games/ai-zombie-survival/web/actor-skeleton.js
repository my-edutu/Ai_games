// Bounded render-only skeleton state. Gait phase comes from travelled distance,
// while stance/swing feet, knee flexion, body weight and arm counter-swing are
// evaluated as a 16-bone palette. No simulation fields are written here.
import {ACTOR_BONE_COUNT,ACTOR_BONES as B,ACTOR_WEAPON_BIND} from './actor-mesh.js';

export const ACTOR_POSES=Object.freeze({idle:0,combat:1,work:2,rest:3,eat:4,drink:5,assist:6,dead:7,stagger:8});
const P=ACTOR_POSES,TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>t*t*(3-2*t);
export function stableActorPhase(id=''){
  let n=2166136261;
  for(const ch of String(id)){n^=ch.charCodeAt(0);n=Math.imul(n,16777619);}
  return (n>>>0)/4294967296*TAU;
}
export function actorPoseCode(entity,infected=false){
  if((infected&&entity.health<=0)||(!infected&&entity.alive===false)||entity.action==='dead')return P.dead;
  if(entity.action==='rest')return P.rest;
  if(entity.action==='eat')return P.eat;
  if(entity.action==='drink')return P.drink;
  if(entity.action==='assist'||entity.action==='heal')return P.assist;
  if(entity.action==='attack'||entity.action==='aim')return P.combat;
  if(entity.action==='repair'||entity.action==='scavenge')return P.work;
  if(entity.action==='stagger'||entity.stagger>0)return P.stagger;
  return P.idle;
}
export function createActorMotionState(entity,time=0,infected=false){
  const phase=stableActorPhase(entity.id),pose=actorPoseCode(entity,infected);
  return {x:entity.x,z:entity.y,yaw:entity.facing||0,phase,identityPhase:phase,
    movement:0,speed:0,velocityX:0,velocityZ:0,feet:null,nextFoot:phase>Math.PI?1:0,
    lastTime:time,pose,priorPose:pose,poseBlend:1,lastSeen:time,teleports:0};
}

function footRestWorld(state,entity,sign){
  const yaw=Math.PI*.5-state.yaw,c=Math.cos(yaw),s=Math.sin(yaw);
  const scale=state.visualScale||1,width=state.visualWidth||1,x=sign*.127*scale*width,z=.006*scale;
  return {x:entity.x+x*c+z*s,z:entity.y-x*s+z*c};
}
function resetFootContacts(state,entity){
  state.feet=[-1,1].map(sign=>({...footRestWorld(state,entity,sign),yaw:state.yaw,lift:0,swinging:false,progress:0}));
}
function updateFootContacts(state,entity,dt,travel){
  if(!state.feet)resetFootContacts(state,entity);
  if(dt<=0)return;
  const scale=state.visualScale||1,velocity=Math.hypot(state.velocityX,state.velocityZ);
  const direction=velocity>.03?[state.velocityX/velocity,state.velocityZ/velocity]:[Math.cos(state.yaw),Math.sin(state.yaw)];
  let swinging=false;
  for(let i=0;i<2;i++){
    const foot=state.feet[i],sign=i===0?-1:1;
    if(!foot.swinging)continue;
    foot.progress=clamp(foot.progress+dt/foot.duration,0,1);
    const t=smooth(foot.progress);
    foot.x=foot.startX+(foot.targetX-foot.startX)*t;
    foot.z=foot.startZ+(foot.targetZ-foot.startZ)*t;
    foot.lift=Math.sin(foot.progress*Math.PI)*(state.speed>2.75?.14:.095);
    if(foot.progress>=1){foot.swinging=false;foot.lift=0;foot.yaw=state.yaw;}
    else swinging=true;
  }
  if(swinging||state.pose===P.dead)return;
  const candidates=state.feet.map((foot,i)=>{
    const rest=footRestWorld(state,entity,i===0?-1:1),dx=foot.x-rest.x,dz=foot.z-rest.z;
    return {i,behind:-(dx*direction[0]+dz*direction[1]),error:Math.hypot(dx,dz),rest};
  });
  // Support is an actual world anchor. Small alternating root displacements do
  // not become a full walk cycle, and stopping does not shrink a sine pose.
  let chosen=candidates[state.nextFoot];
  if(candidates[1-state.nextFoot].error>chosen.error+.13*scale)chosen=candidates[1-state.nextFoot];
  const moving=travel>.0005&&state.speed>.10;
  if(!(moving&&chosen.behind>.13*scale)&&chosen.error<.25*scale)return;
  const foot=state.feet[chosen.i];
  foot.startX=foot.x;foot.startZ=foot.z;foot.duration=clamp(.25-state.speed*.045,.105,.23);
  const lead=moving?clamp(state.speed*foot.duration*.55+.17*scale,.20*scale,.44*scale):0;
  foot.targetX=chosen.rest.x+direction[0]*lead;foot.targetZ=chosen.rest.z+direction[1]*lead;
  foot.progress=0;foot.swinging=true;foot.lift=0;state.nextFoot=1-chosen.i;
}
export function advanceActorMotion(state,entity,time,frameSeconds=1/60,infected=false){
  const elapsed=time-state.lastTime,dt=clamp(frameSeconds,0,.25);
  const dx=entity.x-state.x,dz=entity.y-state.z,travel=Math.hypot(dx,dz);
  const previousX=state.x,previousZ=state.z,previousYaw=state.yaw;
  let teleported=false;
  if(elapsed<0||travel>6){
    state.phase=state.identityPhase;state.speed=0;state.movement=0;state.velocityX=0;state.velocityZ=0;state.feet=null;state.teleports++;
    teleported=true;
  }else if(elapsed>1e-6){
    const speed=travel/elapsed;
    const strideLength=infected?(entity.archetype==='runner'?1.34:entity.archetype==='brute'?1.10:.97):speed>2.75?1.52:1.17;
    state.phase=(state.phase+travel/strideLength*TAU)%TAU;
    state.speed=state.speed+(speed-state.speed)*(1-Math.exp(-elapsed/.10));
    const alpha=1-Math.exp(-elapsed/.07);
    state.velocityX+=(dx/elapsed-state.velocityX)*alpha;state.velocityZ+=(dz/elapsed-state.velocityZ)*alpha;
  }
  const desired=state.speed>.03?clamp(state.speed/(infected?.75:1.1),0,1):0;
  state.movement+=(desired-state.movement)*(1-Math.exp(-dt/.11));
  // Authoritative facing uses atan2(dz, dx); the mesh's bind forward is +Z.
  // Keep that coordinate conversion explicit instead of the previous 90° drift.
  const target=Number.isFinite(entity.facing)?entity.facing:state.yaw;
  const turn=Math.atan2(Math.sin(target-state.yaw),Math.cos(target-state.yaw));
  state.yaw+=turn*(1-Math.exp(-dt/.095));
  const pose=actorPoseCode(entity,infected);
  if(pose!==state.pose){state.priorPose=state.pose;state.pose=pose;state.poseBlend=0;}
  state.poseBlend=clamp(state.poseBlend+dt/(pose===P.dead?.16:.18),0,1);
  const finalYaw=state.yaw;
  if(teleported)resetFootContacts(state,entity);
  else if(elapsed>0){
    // A software-render frame can contain several authoritative ticks. Advance
    // the support/swing machine along that observed path in bounded substeps,
    // otherwise one old support foot stays metres behind a fast-moving torso.
    const steps=Math.min(24,Math.max(1,Math.ceil(elapsed/.025),Math.ceil(travel/.05)));
    if(!state.feet){state.yaw=previousYaw;resetFootContacts(state,{x:previousX,y:previousZ});}
    for(let i=1;i<=steps;i++){
      const t=i/steps;state.yaw=previousYaw+(finalYaw-previousYaw)*t;
      updateFootContacts(state,{x:previousX+dx*t,y:previousZ+dz*t},Math.min(elapsed,.60)/steps,travel/steps);
    }
    state.yaw=finalYaw;
  }else if(!state.feet)resetFootContacts(state,entity);
  state.x=entity.x;state.z=entity.y;state.lastTime=time;state.lastSeen=time;
  return state;
}

// Row-major affine 3x4 matrices, packed in three RGBA texels per bone.
function identity(){return [1,0,0,0,0,1,0,0,0,0,1,0];}
function multiply(a,b){
  const out=new Array(12);
  for(let r=0;r<3;r++){
    const k=r*4;
    for(let c=0;c<3;c++)out[k+c]=a[k]*b[c]+a[k+1]*b[4+c]+a[k+2]*b[8+c];
    out[k+3]=a[k]*b[3]+a[k+1]*b[7]+a[k+2]*b[11]+a[k+3];
  }
  return out;
}
function translation(x,y,z){return [1,0,0,x,0,1,0,y,0,0,1,z];}
function rotationX(angle,pivot=[0,0,0]){
  const c=Math.cos(angle),s=Math.sin(angle),[x,y,z]=pivot;
  return [1,0,0,0,0,c,-s,y-y*c+z*s,0,s,c,z-y*s-z*c];
}
function rotationY(angle,pivot=[0,0,0]){
  const c=Math.cos(angle),s=Math.sin(angle),[x,y,z]=pivot;
  return [c,0,s,x-x*c-z*s,0,1,0,0,-s,0,c,z+x*s-z*c];
}
function rotationZ(angle,pivot=[0,0,0]){
  const c=Math.cos(angle),s=Math.sin(angle),[x,y,z]=pivot;
  return [c,-s,0,x-x*c+y*s,s,c,0,y-x*s-y*c,0,0,1,0];
}
const subtract=(a,b)=>a.map((v,i)=>v-b[i]);
const length=v=>Math.hypot(...v);
const unit=v=>{const n=length(v)||1;return v.map(x=>x/n);};
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function pointMatrix(m,p){return [0,1,2].map(r=>{const k=r*4;return m[k]*p[0]+m[k+1]*p[1]+m[k+2]*p[2]+m[k+3];});}
function alignSegment(bindStart,bindEnd,start,end,pole=[1,0,0]){
  const bindAxis=unit(subtract(bindEnd,bindStart)),axis=unit(subtract(end,start));
  const basis=(d)=>{let side=cross(pole,d);if(length(side)<.001)side=cross([0,0,1],d);side=unit(side);return [d,side,unit(cross(d,side))];};
  const from=basis(bindAxis),to=basis(axis),m=new Array(12);
  for(let r=0;r<3;r++){
    for(let c=0;c<3;c++)m[r*4+c]=to[0][r]*from[0][c]+to[1][r]*from[1][c]+to[2][r]*from[2][c];
    m[r*4+3]=start[r]-m[r*4]*bindStart[0]-m[r*4+1]*bindStart[1]-m[r*4+2]*bindStart[2];
  }
  return m;
}
function solveTwoBone(start,target,a,b,pole){
  const delta=subtract(target,start),raw=length(delta),distance=clamp(raw,.015,a+b-.0001),direction=unit(delta);
  let bend=subtract(pole,direction.map(v=>v*dot(pole,direction)));
  if(length(bend)<.001)bend=cross(direction,[1,0,0]);bend=unit(bend);
  const along=(a*a-b*b+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,a*a-along*along));
  return start.map((v,i)=>v+direction[i]*along+bend[i]*height);
}
function localFootTarget(state,entity,foot){
  const yaw=Math.PI*.5-state.yaw,c=Math.cos(yaw),s=Math.sin(yaw),scale=state.visualScale||1,width=state.visualWidth||1;
  const dx=foot.x-entity.x,dz=foot.z-entity.y;
  return [(dx*c-dz*s)/(scale*width),.105+foot.lift,(dx*s+dz*c)/scale];
}
function poseParameters(code,time,infected,phase){
  const breathe=Math.sin(time*2.1+phase);
  const p={crouch:0,lean:infected?.13:0,turn:0,leftArm:0,rightArm:0,leftElbow:.10,rightElbow:.10,head:0,work:0,dead:0,combat:0};
  if(code===P.combat){
    p.lean=infected?.24:.055;
    p.leftArm=infected?-1.05:-1.25;p.rightArm=infected?-1.25:-1.30;
    p.leftElbow=infected?-.22:-.56;p.rightElbow=infected?-.25:-.65;
    p.turn=infected?0:-.09;p.head=infected?.07:-.05;
    p.combat=infected?0:1;
  }else if(code===P.work){
    p.crouch=.16;p.lean=.30;p.leftArm=-.45;p.rightArm=-.59-Math.sin(time*3.4+phase)*.12;
    p.leftElbow=-.40;p.rightElbow=-.55;p.head=.16;p.work=1;
  }else if(code===P.rest){
    p.crouch=.32;p.lean=.10;p.leftArm=-.37;p.rightArm=-.34;p.leftElbow=-.60;p.rightElbow=-.65;p.head=.12;
  }else if(code===P.eat||code===P.drink){
    p.rightArm=-.43;p.rightElbow=-2.08;p.head=code===P.drink?-.12:.08;
    p.leftArm=-.15;p.leftElbow=-.35;
  }else if(code===P.assist){
    p.crouch=.08;p.lean=.18;p.leftArm=-.95;p.rightArm=-1.05;p.leftElbow=-.35;p.rightElbow=-.46;p.head=.12;
  }else if(code===P.dead){p.dead=1;p.lean=0;p.leftArm=.28;p.rightArm=-.37;p.leftElbow=-.4;p.rightElbow=-.6;
  }else if(code===P.stagger){p.lean=-.18;p.turn=Math.sin(time*13+phase)*.12;p.head=-.18;p.leftArm=-.4;p.rightArm=.15;}
  p.lean+=breathe*.006;
  return p;
}

function footTarget(phase,movement,running,infected){
  const cycle=((phase/TAU)%1+1)%1,stance=running?.52:.62;
  const reach=(running?.42:infected?.28:.33)*movement;
  if(cycle<stance)return {z:reach*(1-2*cycle/stance),y:.105};
  const t=(cycle-stance)/(1-stance);
  return {z:-reach+2*reach*smooth(t),y:.105+Math.sin(t*Math.PI)*(running?.17:.095)*movement};
}
function legAngles(target,rootShift){
  const dy=target.y-.91-rootShift,dz=target.z;
  const a=.40,b=.405,r=clamp(Math.hypot(dy,dz),.18,a+b-.002);
  const knee=Math.PI-Math.acos(clamp((a*a+b*b-r*r)/(2*a*b),-1,1));
  const hip=Math.atan2(-dz,-dy)-Math.acos(clamp((a*a+r*r-b*b)/(2*a*r),-1,1));
  return {hip,knee,ankle:-hip-knee};
}

/** Writes exactly 16 affine skin matrices into a caller-owned Float32Array. */
export function writeActorSkeleton(out,offset,state,entity,time,infected=false){
  if(!state.feet)resetFootContacts(state,entity);
  const current=poseParameters(state.pose,time,infected,state.identityPhase);
  const prior=poseParameters(state.priorPose,time,infected,state.identityPhase);
  const p={},blend=smooth(state.poseBlend);
  for(const key of Object.keys(current))p[key]=prior[key]+(current[key]-prior[key])*blend;
  const move=state.movement*(1-p.dead),running=state.speed>2.75;
  const weightBob=-Math.cos(state.phase*2)*.014*move;
  // Compress the support leg while travelling so the extended stance foot
  // remains reachable. Without this the IK clamp lifts both soles off ground.
  const footTargets=state.feet.map(foot=>localFootTarget(state,entity,foot));
  let rootShift=-p.crouch-(running?.125:.080)*move+weightBob;
  // Lower the support hip only when required to reach a planted foot, instead
  // of allowing an IK distance clamp to pull that foot along the ground.
  for(let i=0;i<2;i++){
    const target=footTargets[i],hipX=i===0?-.108:.108;
    const horizontal=Math.hypot(target[0]-hipX,target[2]);
    if(horizontal<.76){
      const vertical=Math.sqrt(Math.max(0,.795*.795-horizontal*horizontal));
      rootShift=Math.min(rootShift,target[1]+vertical-.91-.006);
    }
  }
  rootShift=Math.max(-.38,rootShift);
  let root=multiply(translation(0,rootShift,0),rotationX(p.lean,[0,.91,0]));
  if(p.dead>.001){
    // Prone anatomy, with the head and limbs retained; no death cubes.
    root=multiply(translation(0,.16*p.dead,0),rotationX(Math.PI*.5*p.dead));
  }
  const chest=multiply(root,multiply(rotationY(p.turn+Math.sin(state.phase)*.045*move,[0,1.18,0]),rotationZ(Math.sin(state.phase)*.018*move,[0,1.1,0])));
  const bones=new Array(ACTOR_BONE_COUNT);bones[B.pelvis]=root;bones[B.chest]=chest;
  bones[B.head]=multiply(chest,rotationX(p.head,[0,1.58,.008]));
  bones[B.equipment]=chest;
  for(const sign of [-1,1]){
    const left=sign<0,phase=state.phase+(left?0:Math.PI);
    const target=footTargets[left?0:1];
    const thigh=left?B.leftThigh:B.rightThigh,shin=left?B.leftShin:B.rightShin,foot=left?B.leftFoot:B.rightFoot;
    const bindHip=[sign*.108,.91,0],bindKnee=[sign*.118,.51,.016],bindAnkle=[sign*.127,.105,.006];
    if(p.dead>.99){bones[thigh]=root;bones[shin]=root;bones[foot]=root;}
    else{
      const hip=pointMatrix(root,bindHip),knee=solveTwoBone(hip,target,length(subtract(bindKnee,bindHip)),length(subtract(bindAnkle,bindKnee)),[0,0,1]);
      bones[thigh]=alignSegment(bindHip,bindKnee,hip,knee);
      bones[shin]=alignSegment(bindKnee,bindAnkle,knee,target);
      const footYaw=state.yaw-state.feet[left?0:1].yaw;
      bones[foot]=multiply(translation(...target),multiply(rotationY(footYaw),translation(...bindAnkle.map(v=>-v))));
    }
    const arm=left?B.leftArm:B.rightArm,forearm=left?B.leftForearm:B.rightForearm,hand=left?B.leftHand:B.rightHand;
    const stance=left?p.leftArm:p.rightArm,elbow=left?p.leftElbow:p.rightElbow;
    const swing=Math.sin(phase)*(running?.54:.36)*move*(1-(state.pose===P.combat?.8:0));
    const upper=multiply(rotationX(stance+swing,[sign*.235,1.48,0]),rotationZ(sign*(infected?.035:.015),[sign*.235,1.48,0]));
    bones[arm]=multiply(chest,upper);
    bones[forearm]=multiply(bones[arm],rotationX(elbow-(running?.35:0)*move,[sign*.301,1.18,0]));
    bones[hand]=bones[forearm];
  }
  if(p.combat>.001){
    // The rifle is a rigid retained mesh in the right-hand bind frame. Solve
    // both wrists toward that same frame, including the left fore-end grip.
    const grip=ACTOR_WEAPON_BIND.grip;
    const aimCorrection=state.yaw-(entity.facing||0)-p.turn;
    const gun=multiply(chest,multiply(rotationY(aimCorrection,[0,1.35,0]),
      multiply(translation(.13,1.40,.24),multiply(rotationX(-Math.PI*.5),translation(...grip.map(v=>-v))))));
    const support=pointMatrix(gun,ACTOR_WEAPON_BIND.support),rotation=[...gun];rotation[3]=0;rotation[7]=0;rotation[11]=0;
    const leftHand=multiply(translation(...support),multiply(rotation,translation(.293,-.88,-.046)));
    for(const sign of [-1,1]){
      const left=sign<0,arm=left?B.leftArm:B.rightArm,forearm=left?B.leftForearm:B.rightForearm,hand=left?B.leftHand:B.rightHand;
      const bindShoulder=[sign*.235,1.48,0],bindElbow=[sign*.301,1.18,0],bindWrist=[sign*.293,.94,.022];
      const handMatrix=left?leftHand:gun,shoulder=pointMatrix(chest,bindShoulder),wrist=pointMatrix(handMatrix,bindWrist);
      const elbow=solveTwoBone(shoulder,wrist,length(subtract(bindElbow,bindShoulder)),length(subtract(bindWrist,bindElbow)),[sign*.55,-1,-.10]);
      const solved=[alignSegment(bindShoulder,bindElbow,shoulder,elbow,[0,0,1]),alignSegment(bindElbow,bindWrist,elbow,wrist,[0,0,1]),handMatrix];
      for(const [i,bone] of [arm,forearm,hand].entries())bones[bone]=bones[bone].map((v,k)=>v+(solved[i][k]-v)*p.combat);
    }
  }
  for(let i=0;i<ACTOR_BONE_COUNT;i++)out.set(bones[i]||identity(),offset+i*12);
  return ACTOR_BONE_COUNT*12;
}

export function transformActorPoint(p,bonePalette,bone){
  const i=bone*12;return [0,1,2].map(r=>{
    const k=i+r*4;return bonePalette[k]*p[0]+bonePalette[k+1]*p[1]+bonePalette[k+2]*p[2]+bonePalette[k+3];
  });
}
