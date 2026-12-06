import * as THREE from '/vendor/three.module.js';
import {SCALE,world,supportHeight,makeEnvironment,materials,buildCourse,makeMarble,refreshMarbleAppearance,configureMarbleQuality,setProjectedMarbleDetail,createWorldLighting,disposeGroup} from './coastal-art.js';
import {buildCoastalVenue} from './coastal-environment.js';

/** Presentation-only camera memory. Holds an observed encounter through its
 * outcome instead of choosing a new unrelated rank on every snapshot. */
export function createCameraMemory(){return {key:'',anchorId:null,anchorUntil:0,narrative:null,lastSeq:-1,lastTick:-1,mode:'',winnerStarted:0,championRig:-1};}

// Camera clearance is presentation-only; conservative course boxes are not physics colliders.
function championOccluders(arena){
 const boxes=[],scale=.001;
 const add=(x,z,w,d,lo,hi)=>{
   if(![x,z,w,d,lo,hi].every(Number.isFinite)||w<0||d<0)return;
   boxes.push({min:[(x-arena.width/2)*scale,lo*scale,(z-arena.height/2)*scale],max:[(x+w-arena.width/2)*scale,hi*scale,(z+d-arena.height/2)*scale]});
 };
 for(const o of [...(arena.obstacles||[]),...(arena.sweepers||[])]){
  const base=o.baseElevation??0,other=base+(o.slopeYPermille||0)*o.height/1000;
  add(o.x,o.y,o.width,o.height,Math.min(base,other),Math.max(base,other)+(o.collisionHeight??900));
 }
 for(const b of arena.bumpers||[]){const base=b.baseElevation??0;add(b.x-b.radius,b.y-b.radius,b.radius*2,b.radius*2,base,base+(b.collisionHeight??750));}
 for(const r of arena.rotors||[])if([r.ax,r.ay,r.bx,r.by,r.radius,r.centerElevation].every(Number.isFinite)){
  add(Math.min(r.ax,r.bx)-r.radius,Math.min(r.ay,r.by)-r.radius,Math.abs(r.ax-r.bx)+r.radius*2,Math.abs(r.ay-r.by)+r.radius*2,r.centerElevation-r.radius,r.centerElevation+r.radius);
 }
 for(const r of arena.ramps||[])add(r.x,r.y,r.width,r.height,Math.min(r.startElevation,r.endElevation)-12,Math.max(r.startElevation,r.endElevation));
 return boxes;
}
function segmentTouchesBox(start,end,box,padding=0){
 let lo=0,hi=1;
 for(let axis=0;axis<3;axis++){
  const d=end[axis]-start[axis],min=box.min[axis]-padding,max=box.max[axis]+padding;
  if(Math.abs(d)<1e-12){if(start[axis]<min||start[axis]>max)return false;continue;}
  let a=(min-start[axis])/d,b=(max-start[axis])/d;if(a>b)[a,b]=[b,a];
  lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return false;
 }
 return true;
}
export function championViewClear(arena,center,position,aspect=16/9,fov=33){
 if(![...center,...position,aspect,fov].every(Number.isFinite)||aspect<=0||fov<=0||fov>=180)return false;
 const tangent=Math.tan(fov*Math.PI/360),near=.08;
 // A sphere enclosing all four finite near-plane corners is deliberately conservative.
 const clearance=near*Math.sqrt(1+tangent*tangent*(1+aspect*aspect))+.04;
 const boxes=championOccluders(arena);
 for(const b of boxes)if(segmentTouchesBox(center,position,b)||segmentTouchesBox(position,position,b,clearance))return false;
 const x=position[0]*1000+arena.width/2,z=position[2]*1000+arena.height/2;
 for(const s of arena.surfaces||[])if(s.active!==false&&x>=s.x-clearance*1000&&x<=s.x+s.width+clearance*1000&&z>=s.y-clearance*1000&&z<=s.y+s.height+clearance*1000){
  const elevation=s.baseElevation+(x-s.x)*(s.slopeXPermille||0)/1000+(z-s.y)*(s.slopeYPermille||0)/1000;
  const slopeGuard=Math.hypot(s.slopeXPermille||0,s.slopeYPermille||0)/1000;
  if(position[1]<elevation*.001+clearance*(1+slopeGuard))return false;
 }
 return true;
}
export function chooseChampionView(arena,center,aspect,pan=0,preferred=-1){
 // Fixed editorial orbit families; retain the chosen family unless it is obstructed.
 const rigs=[[.61,2.55,.74],[-.61,2.55,.74],[2.53,2.55,1.10],[-2.53,2.55,1.10],[0,2.85,2.2],[Math.PI,2.85,2.2],[-Math.PI/2,2.55,2.8],[Math.PI/2,2.55,2.8],[0,.65,5.5]];
 const order=[...new Set([preferred,...rigs.map((_,i)=>i)])].filter(i=>Number.isInteger(i)&&i>=0&&i<rigs.length);
 const target=[center[0],center[1]+.065,center[2]];
 for(const rig of order){
   const [angle,distance,height]=rigs[rig],a=angle-pan;
   const position=[center[0]+Math.sin(a)*distance,center[1]+height,center[2]+Math.cos(a)*distance];
   if(championViewClear(arena,center,position,aspect)&&championViewClear(arena,target,position,aspect))return {position,target,rig,clearance:'course-clear'};
 }
 return {position:[center[0],center[1]+5.5,center[2]+.65],target,rig:8,clearance:'unresolved'};
}

function cameraFeature(arena,id){
  for(const kind of ['obstacles','bumpers','sweepers','rotors']){
    const feature=arena[kind]?.find(o=>o.id===id);if(feature)return {...feature,featureKind:kind};
  }
  return null;
}

/** Pure pose planning over public snapshots; no physics, timers, or invented
 * trajectories. Exported so framing can be checked against captured snapshots. */
export function planBroadcastCamera(snapshot,marbles,memory,{aspect=16/9,favouriteId=null,replay=false,highlight=null,now=0,reducedMotion=false}={}){
  const arena=snapshot.arena,tick=snapshot.tick,round=snapshot.round||{},width=arena.width*SCALE;
  const key=`${arena.id}:${round.heatNumber||1}:${replay}`;
  if(memory.key!==key||tick<memory.lastTick){Object.assign(memory,createCameraMemory(),{key});}
  memory.lastTick=tick;
  const visible=marbles.filter(m=>m.status!=='eliminated'),racing=visible.filter(m=>m.status!=='qualified');
  const active=racing.length?racing:visible,byId=new Map(visible.map(m=>[m.id,m]));
  const directive=snapshot.camera?.directive||{},survival=arena.course?.mode==='survival';
  const champion=byId.get(snapshot.camera?.championId),stage=round.index??0;
  const result=['intermission','tournament-result'].includes(snapshot.lifecycle);
  const intro=(round.introRemaining??0)>0||snapshot.lifecycle==='round-intro';
  const order=(snapshot.leaderboard||[]).map(r=>byId.get(r.id)).filter(m=>m&&m.status!=='qualified');
  const favourite=active.find(m=>m.id===favouriteId);
  const replayIds=replay?[highlight?.data?.marbleId,highlight?.data?.otherMarbleId].filter(Number.isInteger):[];
  const replayBody=active.find(m=>replayIds.includes(m.id))||visible.find(m=>replayIds.includes(m.id));
  let anchor=active.find(m=>m.id===memory.anchorId);
  if(replayBody)anchor=replayBody;
  if(directive.mode==='danger'&&!replayBody)anchor=active.find(m=>directive.focusIds?.includes(m.id))||anchor;
  if(!anchor||tick>=memory.anchorUntil){
    anchor=replayBody||favourite||active.find(m=>m.id===directive.focusIds?.[0])||active.find(m=>m.id===snapshot.camera?.leaderId)||order[0]||active[0];
    memory.anchorId=anchor?.id??null;memory.anchorUntil=tick+180;
  }
  const nearest=(body,max=6)=>active.slice().sort((a,b)=>Math.hypot(a.x-body.x,(a.y-body.y)*.72)-Math.hypot(b.x-body.x,(b.y-body.y)*.72))
    .filter((m,i)=>i===0||Math.hypot(m.x-body.x,(m.y-body.y)*.72)<5600).slice(0,max);
  let encounter=memory.narrative;
  if(encounter){
    let lead=byId.get(encounter.ids[0]);
    if(!lead||lead.status==='qualified'||tick>encounter.expires)encounter=null;
    else if(encounter.kind==='ramp'){
      const flying=encounter.ids.map(id=>byId.get(id)).find(m=>m&&!m.grounded&&m.elevation>(m.supportElevation??0)+35);
      if(flying&&!encounter.airborne){lead=flying;encounter.ids=[flying.id,...encounter.ids.filter(id=>id!==flying.id)];}
      if(!lead.grounded&&lead.elevation>(lead.supportElevation??0)+35){encounter.airborne=true;encounter.lastAir=tick;}
      if(encounter.airborne&&lead.grounded&&!encounter.landedAt)encounter.landedAt=tick;
      const r=arena.ramps?.find(v=>v.id===encounter.featureId);
      if(r){const along=r.axis==='x'?lead.x:lead.y,start=r.axis==='x'?r.x:r.y,end=start+(r.axis==='x'?r.width:r.height);
        const top=r.startElevation+(r.endElevation-r.startElevation)*(along-start)/(end-start);
        encounter.underpass=lead.grounded&&along>=start&&along<=end&&top-lead.elevation-(lead.radius??280)*2>5;
        if(!encounter.airborne&&lead.grounded&&along<start-600&&!encounter.clearedAt)encounter.clearedAt=tick;
      }
      if((encounter.landedAt&&tick>encounter.landedAt+95)||(encounter.clearedAt&&tick>encounter.clearedAt+60))encounter=null;
    }else if(tick>encounter.holdUntil)encounter=null;
  }
  if(!intro&&!result&&!survival&&!encounter){
    const candidates=[];
    for(const ramp of arena.ramps||[])for(const m of racing){
      if(replayIds.length&&!replayIds.includes(m.id))continue;
      const along=ramp.axis==='x'?m.x:m.y,entrance=ramp.axis==='x'?ramp.x+ramp.width:ramp.y+ramp.height;
      const lateral=ramp.axis==='x'?m.y:m.x,lo=ramp.axis==='x'?ramp.y:ramp.x,hi=lo+(ramp.axis==='x'?ramp.height:ramp.width);
      if(lateral>lo-350&&lateral<hi+350&&along<entrance+8500&&along>(ramp.axis==='x'?ramp.x:ramp.y)-3500)
        candidates.push({m,ramp,score:Math.max(0,along-entrance)+(m.id===favouriteId?-900:0)});
    }
    candidates.sort((a,b)=>a.score-b.score);
    if(candidates.length){const {m,ramp}=candidates[0];encounter={kind:'ramp',ids:nearest(m,active.length<=4?4:5).map(v=>v.id),featureId:ramp.id,started:tick,expires:tick+450,airborne:false,landedAt:0};}
  }
  const fresh=(snapshot.events||[]).filter(e=>e.seq>memory.lastSeq&&e.tick>=tick-22);
  for(const event of snapshot.events||[])memory.lastSeq=Math.max(memory.lastSeq,event.seq);
  if(!intro&&!result&&encounter?.kind!=='ramp'){
    const falling=fresh.find(e=>e.type==='marble-pit-falling'&&active.some(m=>m.id===e.data.marbleId));
    if(falling&&!encounter){const m=byId.get(falling.data.marbleId);encounter={kind:'fall',ids:nearest(m,3).map(v=>v.id),started:tick,holdUntil:tick+135,expires:tick+160};}
    const hit=fresh.find(e=>e.type==='physics-contact'&&e.data.kind!=='surface'&&e.data.impulse>=22
      &&active.some(m=>m.id===e.data.marbleId)&&(active.length<=4||!anchor||Math.hypot(byId.get(e.data.marbleId).x-anchor.x,byId.get(e.data.marbleId).y-anchor.y)<8000));
    if(hit&&(!encounter||encounter.featureId===hit.data.colliderId)){
      const m=byId.get(hit.data.marbleId),ids=[m.id,...(Number.isInteger(hit.data.otherMarbleId)?[hit.data.otherMarbleId]:[]),...nearest(m,3).map(v=>v.id)];
      encounter={kind:'contact',ids:[...new Set(ids)],featureId:hit.data.colliderId,started:tick,holdUntil:tick+120,expires:tick+160};
    }
  }
  if(!intro&&!result&&!survival&&!encounter&&anchor){
    const ahead=[];
    for(const kind of ['obstacles','bumpers','sweepers'])for(const f of arena[kind]||[]){
      if(f.slopeYPermille||String(f.id).includes('rail'))continue;
      const x=f.x+(f.width||0)/2,y=f.y+(f.height||0)/2,delta=anchor.y-y;
      if(delta>600&&delta<7800&&Math.abs(anchor.x-x)<(f.width||f.radius*2||0)/2+2100)ahead.push({...f,delta});
    }
    ahead.sort((a,b)=>a.delta-b.delta);
    if(ahead.length)encounter={kind:'approach',ids:nearest(anchor,4).map(m=>m.id),featureId:ahead[0].id,started:tick,holdUntil:tick+165,expires:tick+220};
  }
  memory.narrative=encounter;
  let mode,subjects;
  if(champion&&result&&!replay){mode='champion';subjects=[champion];}
  else if(replayBody&&highlight?.type==='marble-eliminated'){
    mode='replay-fall';subjects=[replayBody,...active.filter(m=>m.id!==replayBody.id&&Math.hypot(m.x-replayBody.x,m.y-replayBody.y)<3500).slice(0,2)];
  }
  else if(intro){mode=active.length<=4?'contenders':'opening';subjects=active;}
  else if(encounter){
    mode=encounter.kind==='ramp'?(encounter.landedAt?'landing':encounter.clearedAt?'ramp-exit':encounter.airborne?'airborne':encounter.underpass?'underpass':'ramp-approach'):encounter.kind==='contact'?'contact':encounter.kind==='fall'?'fall':'mechanism-approach';
    subjects=encounter.ids.map(id=>byId.get(id)).filter(m=>m&&m.status!=='eliminated');
    const first=subjects[0];if(first)subjects=subjects.filter((m,i)=>i===0||Math.hypot(m.x-first.x,m.y-first.y)<7500);
  }else if(!survival&&active.some(m=>m.y-arena.finishY<6200)){
    mode='finish-line';const first=active.slice().sort((a,b)=>a.y-b.y)[0];subjects=active.length<=3?active:nearest(first,4);
  }else if(survival){mode=active.length<=3?'survival-duel':'survival';subjects=active.length<=3?active:nearest(anchor||active[0],4);}
  else if(active.length<=4){
    mode=active.length<=2?'duel':'contenders';subjects=active;
    if(active.length>2&&Math.max(...active.map(m=>m.y))-Math.min(...active.map(m=>m.y))>11000)subjects=nearest(anchor||active[0],3);
  }
  else {mode='contest';subjects=anchor?nearest(anchor,6):active.slice(0,6);}
  if(!subjects?.length)subjects=visible.length?visible.slice(0,1):marbles.slice(0,1);
  if(!subjects.length)return {mode:'empty',position:new THREE.Vector3(8,9,18),target:new THREE.Vector3(),fov:42,subjects:[]};
  const bodyPoints=subjects.map(m=>world(arena,m.x,m.y,m.elevation+(m.radius??280)));
  const center=new THREE.Box3().setFromPoints(bodyPoints).getCenter(new THREE.Vector3()),points=bodyPoints.slice();
  if(mode==='champion'){
    const entering=memory.mode!=='champion';
    if(entering){memory.winnerStarted=now;memory.championRig=-1;}
    const pan=reducedMotion?0:THREE.MathUtils.clamp((now-memory.winnerStarted)/7000,0,1)*.25;
    const view=chooseChampionView(arena,center.toArray(),aspect,pan,memory.championRig);
    const editorialCut=entering||view.rig!==memory.championRig;
    memory.championRig=view.rig;memory.mode=mode;
    return {mode,position:new THREE.Vector3(...view.position),target:new THREE.Vector3(...view.target),fov:33,subjects:subjects.map(m=>m.id),phase:'result',clearance:view.clearance,editorialCut};
  }
  let direction,fov=41,minimum=6.5,padding=1.05;
  if(mode==='opening'){direction=new THREE.Vector3(stage%2?-.34:.35,.40,1);fov=43;minimum=15;padding=1.1;center.z-=1.5;}
  else if(['ramp-approach','airborne','landing','underpass','ramp-exit'].includes(mode)){
    const r=arena.ramps.find(v=>v.id===encounter.featureId),side=center.x>1?-1:center.x<-1?1:stage===3?1:-1;
    direction=new THREE.Vector3(side,.32,.27);fov=42;minimum=8.8;padding=.7;
    if(r){const px=THREE.MathUtils.clamp(subjects[0].x,r.x,r.x+r.width);
      const context=mode==='ramp-approach'||mode==='underpass'?[[r.y+r.height+250,r.endElevation],[r.y,r.startElevation],[r.y-3200,supportHeight(arena,px,r.y-3200)]]
        :mode==='airborne'?[[r.y,r.startElevation],[r.y-3200,supportHeight(arena,px,r.y-3200)]]
          :Math.abs(subjects[0].y-r.y)<5000?[[r.y,r.startElevation]]:[];
      for(const [y,h] of context)points.push(world(arena,px,y,h+280));}
  }else if(mode==='replay-fall'||mode==='fall'){
    direction=new THREE.Vector3(.82,.47,.60);fov=40;minimum=7.2;padding=.75;
    points.push(world(arena,subjects[0].x,subjects[0].y,supportHeight(arena,subjects[0].x,subjects[0].y)+250));
  }else if(mode==='finish-line'){direction=new THREE.Vector3(stage%2?-.62:.62,.38,-.78);fov=39;minimum=6.2;padding=.75;
    points.push(world(arena,subjects[0].x,arena.finishY,supportHeight(arena,subjects[0].x,arena.finishY)+180));}
  else if(mode==='survival'||mode==='survival-duel'){
    direction=new THREE.Vector3(.62,mode==='survival'?.80:.62,.76);fov=40;minimum=mode==='survival'?8.4:6.2;padding=1.0;
    for(const rotor of arena.rotors||[])if([rotor.ax,rotor.ay,rotor.bx,rotor.by].every(Number.isFinite)){
      const dx=rotor.bx-rotor.ax,dy=rotor.by-rotor.ay,body=subjects[0];
      const t=THREE.MathUtils.clamp(((body.x-rotor.ax)*dx+(body.y-rotor.ay)*dy)/(dx*dx+dy*dy||1),0,1);
      points.push(world(arena,rotor.ax+dx*t,rotor.ay+dy*t,rotor.centerElevation));
    }
  }
  else if(mode==='duel'||mode==='contenders'){direction=new THREE.Vector3(stage%2?-.82:.82,.36,.57);fov=39;minimum=6.4;padding=.85;}
  else if(mode==='contact'||mode==='mechanism-approach'){
    direction=new THREE.Vector3(stage%2?-.70:.70,.39,.72);fov=40;minimum=6.1;padding=.8;
    const f=cameraFeature(arena,encounter?.featureId);if(f){const x=f.x+(f.width||0)/2,y=f.y+(f.height||0)/2;
      if(Number.isFinite(x)&&Number.isFinite(y))points.push(world(arena,x,y,(f.baseElevation??supportHeight(arena,x,y))+(f.collisionHeight??500)/2));}
  }else {direction=new THREE.Vector3(stage%2?-.43:.43,.40,.91);minimum=7.0;fov=40;padding=1.2;}
  direction.normalize();
  const fitCenter=new THREE.Box3().setFromPoints(points).getCenter(new THREE.Vector3());
  if(mode!=='opening')center.lerp(fitCenter,.60);
  const right=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),direction).normalize(),up=new THREE.Vector3().crossVectors(direction,right).normalize();
  const tan=Math.tan(THREE.MathUtils.degToRad(fov*.5));let distance=minimum;
  for(const p of points){const relative=p.clone().sub(center),depth=relative.dot(direction);
    distance=Math.max(distance,depth+(Math.abs(relative.dot(right))+padding)/(tan*aspect*.76),depth+(Math.abs(relative.dot(up))+.75)/(tan*.67));}
  // The selected cohort sets the shot's scope. Preserve its computed fit on
  // narrow viewports too; a fixed distance cap clips real opening entrants.
  const position=center.clone().addScaledVector(direction,distance);
  // Ramp coverage uses the opposite flank of its focused cohort, keeping the
  // nearer real rail clear of those bodies while exposing the ramp's profile.
  const aim=center.clone().addScaledVector(right,distance*tan*aspect*.095).addScaledVector(up,distance*tan*.02);
  if(mode==='contest'||mode==='duel'||mode==='contenders'){
    const vy=subjects.reduce((sum,m)=>sum+(m.velocityY||0),0)/subjects.length;
    aim.z+=vy*(snapshot.tickRate||60)*SCALE*.13;
  }
  const cameraX=THREE.MathUtils.clamp(position.x/SCALE+arena.width/2,0,arena.width),cameraY=THREE.MathUtils.clamp(position.z/SCALE+arena.height/2,0,arena.height);
  position.y=Math.max(position.y,supportHeight(arena,cameraX,cameraY)*SCALE+1.4);
  memory.mode=mode;
  return {mode,position,target:aim,fov,subjects:subjects.map(m=>m.id),phase:encounter?.kind||'race'};
}

// Presentation consumes public snapshots. No simulation action or result is produced here.
const canvas=document.getElementById('arena-webgl'),shell=document.querySelector('.broadcast-shell');
const qualitySelect=document.getElementById('quality-select');
let renderer;
try {renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});}
catch(error){console.error('Marble 3D renderer unavailable',error);shell.dataset.renderer='unavailable';}
if(renderer) start();

function start(){
  const profile=window.__marbleBrowserProfile;
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.BasicShadowMap;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xa7c9d6);scene.fog=new THREE.Fog(0xa7c9d6,115,285);
  const environmentStarted=profile?performance.now():0;
  let environment=makeEnvironment(renderer);scene.environment=environment.texture;scene.environmentIntensity=.72;
  profile?.record('main.environment',{durationMs:performance.now()-environmentStarted,restored:false});
  const hemisphere=new THREE.HemisphereLight(0xd4edf4,0x405650,.58);scene.add(hemisphere);
  const sun=new THREE.DirectionalLight(0xffedd0,3.0);sun.position.set(-22,32,15);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.near=.5;sun.shadow.camera.far=120;
  sun.shadow.camera.left=-22;sun.shadow.camera.right=22;sun.shadow.camera.top=22;sun.shadow.camera.bottom=-22;
  sun.shadow.bias=-.0003;sun.shadow.normalBias=.025;scene.add(sun,sun.target);
  const fill=new THREE.DirectionalLight(0x8dccdf,.32);fill.position.set(20,15,-20);scene.add(fill);
  const camera=new THREE.PerspectiveCamera(42,16/9,.08,310),target=new THREE.Vector3();
  const vp=new THREE.Matrix4(),axis=new THREE.Vector3(),quaternion=new THREE.Quaternion();
  const shadowProbe=new THREE.Vector3();
  const mats=materials();mats.stone.map.name='persistent-stone';
  const racers=new Map(),particlePool=[];let venue=null,course=null,venueLighting=null,courseLighting=null;
  const viewProbe=new THREE.Vector3();
  let latest=null,previous=null,receivedAt=0,interval=100,arenaId='',lastTick=-1,frameTime=0,quality='';
  let previousPosition=new THREE.Vector3(),previousTarget=new THREE.Vector3(),cameraReady=false,shot='establishing',shotStarted=0;
  const cameraMemory=createCameraMemory();let cameraFocusIds=[];
  let viewport={width:1280,height:720},lastSize='',lastEvent=-1,frameCount=0,fpsStart=performance.now();
  const software=(()=>{const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');return /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER)));})();
  const frameDeltas=[];
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const qualityFactors={low:.65,balanced:1,high:1.25,ultra:1.5};
  let adaptive=software?.65:1,slowFrames=0,goodFrames=0;
  let wasReplay=false,contextLost=false;
  renderer.transmissionResolutionScale=.5;

  const effectMaterial=new THREE.MeshBasicMaterial({color:0xf4cf7d,transparent:true,opacity:.65,depthWrite:false});
  const effectGeo=new THREE.RingGeometry(.3,.36,40);
  for(let i=0;i<16;i++){const mesh=new THREE.Mesh(effectGeo,effectMaterial.clone());mesh.rotation.x=-Math.PI/2;mesh.visible=false;scene.add(mesh);particlePool.push({mesh,start:-Infinity});}

  function accept(next){
    if(!next||next.version!==1||!next.arena||!next.camera)return;
    if(latest&&next.tick===latest.tick&&next.arena.id===latest.arena.id&&next.lifecycle===latest.lifecycle)return;
    const now=performance.now(),acceptStarted=profile?now:0;interval=Math.max(30,Math.min(220,now-receivedAt));
    previous=latest&&latest.arena.id===next.arena.id&&next.tick>=latest.tick?latest:null;
    latest=next;receivedAt=now;
    if(next.arena.id!==arenaId){
      if(venue){scene.remove(venue);venueLighting?.dispose();venue.userData.disposeVenue();}if(course){scene.remove(course.group);courseLighting?.dispose();disposeGroup(course.group);}
      arenaId=next.arena.id;venue=buildCoastalVenue(next.arena,mats,{world,supportHeight,SCALE});course=buildCourse(next.arena,mats);scene.add(venue,course.group);
      venueLighting=createWorldLighting(venue);courseLighting=createWorldLighting(course.group);lastSize='';
      for(const group of racers.values())group.userData.previous=null;
      cameraReady=false;shot='establishing';shotStarted=now;lastEvent=-1;
      scene.fog.color.set(next.arena.course?.mode==='survival'?0xa6c6cf:0xa7c9d6);scene.background.copy(scene.fog.color);
    }
    for(const marble of next.marbles){if(!racers.has(marble.id)){const mesh=makeMarble(marble,quality||'balanced',{software});racers.set(marble.id,mesh);scene.add(mesh);}else refreshMarbleAppearance(racers.get(marble.id),marble);}
    for(const surface of next.arena.surfaces||[]){const mesh=course.surfaces.get(surface.id);if(mesh){mesh.visible=surface.active!==false;
      if(surface.deactivatesAtRoundTick!==undefined){const until=surface.deactivatesAtRoundTick-(next.round.elapsedTicks??0);mesh.material.emissive.setHex(until>0&&until<=180?0xc36f29:0);mesh.material.emissiveIntensity=until>0&&until<=180?.16+.12*Math.sin(next.tick*.11):0;}
    }}
    course.group.traverse(mesh=>{if(mesh.userData.surfaceId){const s=next.arena.surfaces?.find(s=>s.id===mesh.userData.surfaceId);if(s)mesh.visible=s.active!==false;}});
    for(const event of next.events||[]){
      if(event.seq<=lastEvent)continue;
      if(event.type==='marble-qualified'||event.type==='marble-launched'){
        const m=next.marbles.find(m=>m.id===event.data.marbleId);
        if(m){const particle=particlePool.find(p=>now-p.start>1400);if(particle){particle.start=now;particle.mesh.position.copy(world(next.arena,m.x,m.y,(m.supportElevation??m.elevation)+18));particle.mesh.visible=true;}}
      }
      lastEvent=Math.max(lastEvent,event.seq);
    }
    profile?.record('main.accept',{durationMs:performance.now()-acceptStarted,tick:next.tick,arena:next.arena.id,racers:racers.size});
  }
  window.addEventListener('marble-snapshot',event=>accept(event.detail));
  if(window.marbleLatestSnapshot)accept(window.marbleLatestSnapshot);

  function resize(){
    const rect=canvas.getBoundingClientRect();if(rect.width<1||rect.height<1)return;
    quality=qualitySelect?.value||'balanced';const factor=qualityFactors[quality]||1;
    const pixelRatio=Math.min(window.devicePixelRatio||1,quality==='ultra'?2:1.5)*factor*adaptive;
    const bufferWidth=Math.max(1,Math.floor(rect.width*pixelRatio)),bufferHeight=Math.max(1,Math.floor(rect.height*pixelRatio));
    const key=`${rect.width}-${rect.height}-${bufferWidth}-${bufferHeight}-${quality}`;
    if(key===lastSize)return;lastSize=key;viewport={width:rect.width,height:rect.height};
    // Canvas allocation and GL viewport use the same integer extent. Keep
    // Three's internal pixel ratio at1; CSS dimensions still define projection.
    renderer.setSize(bufferWidth,bufferHeight,false);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();
    renderer.shadowMap.enabled=quality!=='low';renderer.shadowMap.type=software?THREE.BasicShadowMap:THREE.PCFSoftShadowMap;
    const shadowSize=quality==='ultra'?2048:quality==='high'?1536:software?512:1024;
    sun.shadow.mapSize.set(shadowSize,shadowSize);
    for(const marble of racers.values())configureMarbleQuality(marble,quality,{software});
    venueLighting?.apply(quality==='low'?'diffuse':software&&quality==='balanced'?'specular':'pbr');
    courseLighting?.apply(quality==='low'?'diffuse':'pbr');
    shell.dataset.worldShading=(venueLighting?.mode||'pbr')+'/'+(courseLighting?.mode||'pbr');
    shell.dataset.quality=quality;
  }
  function interpolated(now){
    const t=Math.min(1,Math.max(0,(now-receivedAt)/interval));
    const before=new Map((previous?.marbles||[]).map(m=>[m.id,m]));
    return latest.marbles.map(m=>{const p=before.get(m.id);if(!p||m.status==='eliminated'||Math.hypot(p.x-m.x,p.y-m.y)>6000)return m;
      return {...m,x:THREE.MathUtils.lerp(p.x,m.x,t),y:THREE.MathUtils.lerp(p.y,m.y,t),elevation:THREE.MathUtils.lerp(p.elevation,m.elevation,t)};
    });
  }
  function triangle(t,period,amplitude,phase=0){const p=Math.max(2,period),half=Math.floor(p/2),step=((t+phase)%p+p)%p;return Math.round(-amplitude+Math.min(step,p-step)*amplitude*2/half);}
  function updateMachines(now){
    const alpha=Math.min(1,(now-receivedAt)/interval);
    for(const surface of latest.arena.surfaces||[]){const mesh=course.surfaces.get(surface.id);if(mesh){mesh.visible=surface.active!==false;
      if(surface.deactivatesAtRoundTick!==undefined){const until=surface.deactivatesAtRoundTick-(latest.round.elapsedTicks??0);mesh.material.emissive.setHex(until>0&&until<=180?0xc36f29:0);mesh.material.emissiveIntensity=until>0&&until<=180?.16+.12*Math.sin(latest.tick*.11):0;}
    }}
    course.group.traverse(mesh=>{if(mesh.userData.surfaceId){const surface=latest.arena.surfaces?.find(s=>s.id===mesh.userData.surfaceId);if(surface)mesh.visible=surface.active!==false;}});
    for(const s of latest.arena.sweepers||[]){
      const mesh=course.dynamic.get(s.id);if(!mesh)continue;
      const tick=latest.round?.roundTick??latest.tick;const offset=triangle(tick,s.periodTicks,s.amplitude,s.phaseTicks);
      const x=s.x??s.baseX+(s.axis==='x'?offset:0),y=s.y??s.baseY+(s.axis==='y'?offset:0);
      mesh.position.copy(world(latest.arena,x+s.width/2,y+s.height/2,(s.baseElevation??supportHeight(latest.arena,x,y))+(s.collisionHeight??800)/2));
    }
    for(const r of latest.arena.rotors||[]){
      const group=course.dynamic.get(r.id);if(!group||![r.ax,r.ay,r.bx,r.by].every(Number.isFinite))continue;
      const old=previous?.arena.rotors?.find(v=>v.id===r.id);
      const ax=old?THREE.MathUtils.lerp(old.ax,r.ax,alpha):r.ax,ay=old?THREE.MathUtils.lerp(old.ay,r.ay,alpha):r.ay;
      const bx=old?THREE.MathUtils.lerp(old.bx,r.bx,alpha):r.bx,by=old?THREE.MathUtils.lerp(old.by,r.by,alpha):r.by;
      const a=world(latest.arena,ax,ay,r.centerElevation),b=world(latest.arena,bx,by,r.centerElevation),delta=b.clone().sub(a),bar=group.getObjectByName('capsule-bar');
      const rad=r.radius*SCALE;bar.position.copy(a).add(b).multiplyScalar(.5);bar.scale.set(rad,delta.length(),rad);bar.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
      group.getObjectByName('cap-a').position.copy(a);group.getObjectByName('cap-b').position.copy(b);group.getObjectByName('cap-a').scale.setScalar(rad);group.getObjectByName('cap-b').scale.setScalar(rad);
    }
  }
  function directCamera(marbles,now,dt,highlight){
    const pose=planBroadcastCamera(latest,marbles,cameraMemory,{aspect:camera.aspect,
      favouriteId:window.marbleFavouriteId??null,replay:wasReplay,highlight,now,reducedMotion:reduced.matches});
    const changed=pose.mode!==shot;
    if(changed){shot=pose.mode;shotStarted=now;window.dispatchEvent(new CustomEvent('marble-camera-shot',{detail:{mode:shot,focusIds:pose.subjects}}));}
    const previousFov=camera.fov;camera.fov=pose.fov;
    // An explicit result-shot cut avoids sweeping the previous race camera through a rail.
    // Do not interpolate a champion orbit through unverified intermediate geometry.
    if(!cameraReady||pose.mode==='champion'){camera.position.copy(pose.position);previousTarget.copy(pose.target);cameraReady=true;}
    else {
      const transition=now-shotStarted<650;
      const positionRate=reduced.matches?5.5:transition?3.5:7.5;
      camera.position.lerp(pose.position,1-Math.exp(-dt*positionRate));
      previousTarget.lerp(pose.target,1-Math.exp(-dt*(transition?4.5:10)));
    }
    camera.lookAt(previousTarget);if(previousFov!==camera.fov)camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const focus=pose.subjects.map(id=>marbles.find(m=>m.id===id)).filter(Boolean);
    const lightFocus=focus.length?focus.reduce((sum,m)=>sum.add(world(latest.arena,m.x,m.y,m.elevation)),new THREE.Vector3()).multiplyScalar(1/focus.length):pose.target;
    sun.target.position.lerp(lightFocus,Math.min(1,dt*7));sun.position.copy(sun.target.position).add(new THREE.Vector3(-22,32,15));
    shell.dataset.cameraFraming=shot;shell.dataset.cameraFocusCount=String(pose.subjects.length);
    cameraFocusIds=pose.subjects;
    shell.dataset.cameraClearance=pose.clearance||'unverified';
    shell.dataset.editorialCut=String(Boolean(pose.editorialCut));
  }
  function frame(now){
    requestAnimationFrame(frame);if(document.hidden||contextLost||renderer.getContext().isContextLost())return;
    const frameStarted=profile?performance.now():0;
    const dt=frameTime?Math.min(.25,(now-frameTime)/1000):1/60;
    if(frameTime){frameDeltas.push(now-frameTime);if(frameDeltas.length>1800)frameDeltas.shift();}frameTime=now;
    if(!latest)return;resize();
    const liveLatest=latest,livePrevious=previous;
    const replay=window.MarbleReplayDirector?.getFrame(now)||null;
    if(Boolean(replay)!==wasReplay){cameraReady=false;shot=replay?'finish':'pack';shotStarted=now;for(const mesh of racers.values())mesh.userData.previous=null;wasReplay=Boolean(replay);}
    if(replay){latest=replay.snapshot;previous=null;}
    // Adaptive resolution only affects display. Logical physics tick and playback speed are unchanged.
    if(dt>.04){slowFrames++;goodFrames=0;}else {goodFrames++;slowFrames=Math.max(0,slowFrames-1);}
    if(slowFrames>20&&adaptive>.5){adaptive=Math.max(.5,adaptive-.08);lastSize='';slowFrames=0;}
    if(goodFrames>600&&adaptive<(software?.65:1)){adaptive=Math.min(1,adaptive+.04);lastSize='';goodFrames=0;}
    const marbles=replay?latest.marbles:interpolated(now);
    for(const m of marbles){const mesh=racers.get(m.id);if(!mesh)continue;mesh.visible=m.status!=='eliminated';
      const p=world(latest.arena,m.x,m.y,m.elevation+(m.radius??280));
      const old=mesh.userData.previous;
      if(old&&mesh.visible){const dx=p.x-old.x,dz=p.z-old.z,r=(m.radius??280)*SCALE,travel=Math.hypot(dx,dz);
        if(m.grounded&&travel>1e-6&&travel<3){axis.set(dz,0,-dx).normalize();quaternion.setFromAxisAngle(axis,travel/r);mesh.quaternion.premultiply(quaternion);mesh.userData.angularVelocity.copy(axis).multiplyScalar(travel/r/Math.max(dt,.001));}
        else if(!m.grounded){const omega=mesh.userData.angularVelocity,angle=omega.length()*dt;if(angle>0){quaternion.setFromAxisAngle(axis.copy(omega).normalize(),angle);mesh.quaternion.premultiply(quaternion);}}
      }
      mesh.position.copy(p);mesh.userData.previous=p.clone();
    }
    updateMachines(now);directCamera(marbles,now,dt,replay?.highlight);
    // Use CSS pixel bounds rather than the reduced render-buffer size. A
    // conservative perspective bound includes off-axis displacement and near
    // radius; close shots and transmitting bodies retain their full mesh.
    const focal=viewport.height/(2*Math.tan(camera.fov*Math.PI/360));
    const detailCounts={micro:0,near:0,full:0};
    for(const m of marbles){const group=racers.get(m.id);if(!group?.visible)continue;
      viewProbe.copy(group.position).applyMatrix4(camera.matrixWorldInverse);
      const r=(m.radius??280)*SCALE,z=-viewProbe.z;
      const diameter=z>r?2*focal*r/(z-r)*(1+Math.hypot(viewProbe.x,viewProbe.y)/(z-r)):Infinity;
      const tier=setProjectedMarbleDetail(group,diameter,shot==='champion'&&cameraFocusIds.includes(m.id));detailCounts[tier]++;
    }
    // V5's software capture spent work shadowing the entire dispersed field.
    // Keep a guard band around both the actual body and its ground projection;
    // off-screen racers cannot add a shadow pass unless that shadow is visible.
    for(const m of marbles){const group=racers.get(m.id);if(!group)continue;
      shadowProbe.copy(group.position).project(camera);
      const bodyVisible=Math.abs(shadowProbe.x)<1.2&&Math.abs(shadowProbe.y)<1.2&&shadowProbe.z<1;
      const elevation=Math.max(0,group.position.y-(m.supportElevation??m.elevation)*SCALE);
      shadowProbe.set(group.position.x+elevation*22/32,group.position.y-elevation,group.position.z-elevation*15/32).project(camera);
      const shadowVisible=Math.abs(shadowProbe.x)<1.2&&Math.abs(shadowProbe.y)<1.2&&shadowProbe.z<1;
      group.userData.body.castShadow=bodyVisible||shadowVisible;
    }
    for(const p of particlePool){const age=(now-p.start)/1400;p.mesh.visible=age>=0&&age<1&&!reduced.matches;if(p.mesh.visible){p.mesh.scale.setScalar(1+age*3);p.mesh.material.opacity=(1-age)*.5;}}
    profile?.record('main.prepare',{durationMs:performance.now()-frameStarted,tick:latest.tick,arena:arenaId});
    profile?.beforeRender('arena-webgl');
    const renderStarted=profile?performance.now():0;
    renderer.render(scene,camera);
    const renderDuration=profile?performance.now()-renderStarted:0;
    profile?.afterRender('arena-webgl');
    profile?.record('main.render',{durationMs:renderDuration,tick:latest.tick,arena:arenaId,
      drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,
      textures:renderer.info.memory.textures,width:canvas.width,height:canvas.height,quality,software,detailCounts,worldShading:shell.dataset.worldShading});
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const priorSubmission=window.marbleRenderFrame;
    window.marbleRenderFrame={snapshot:latest,marbles,viewProjection:Array.from(vp.elements),renderedAt:now,arenaId,replay:Boolean(replay),replayFirstTick:replay?.firstTick??null,cameraMode:shot,cameraFocusIds,cameraClearance:shell.dataset.cameraClearance,editorialCut:shell.dataset.editorialCut==='true'};
    // Optional evidence tap observes actual render submissions, not simulation changes.
    window.marbleCaptureObserveSubmission?.(window.marbleRenderFrame,performance.now());
    shell.classList.add('webgl-ready');shell.dataset.renderer='webgl2';shell.dataset.renderEngine='three-0.186.0';shell.dataset.renderTick=String(latest.tick);shell.dataset.renderArena=arenaId;
    const submitted=window.marbleRenderFrame;
    // Broadcast graphics advance only after a real scene submission.
    // Coalesce identical snapshots/shot cohorts to avoid per-RAF DOM work.
    if(priorSubmission?.snapshot!==submitted.snapshot||priorSubmission.replay!==submitted.replay||priorSubmission.cameraMode!==submitted.cameraMode||
      priorSubmission.cameraFocusIds?.join(',')!==submitted.cameraFocusIds?.join(',')){
      window.dispatchEvent(new CustomEvent('marble-frame-submitted',{detail:submitted}));
    }
    if(replay)window.dispatchEvent(new CustomEvent('marble-replay-frame',{detail:latest}));
    frameCount++;if(now-fpsStart>=1000){const fps=frameCount*1000/(now-fpsStart);frameCount=0;fpsStart=now;
      shell.dataset.renderFps=fps.toFixed(1);window.marbleRenderTelemetry={renderer:'Three.js WebGL2',fps,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,tick:latest.tick,arena:arenaId,measuredAt:now,adaptiveResolution:adaptive,effectivePixelScale:canvas.width/viewport.width,softwareRenderer:software,shot,cameraPosition:camera.position.toArray(),cameraTarget:previousTarget.toArray(),visibleBodies:marbles.filter(m=>m.status!=='eliminated').map(m=>{const p=world(latest.arena,m.x,m.y,m.elevation+(m.radius??280)).project(camera);return{id:m.id,x:p.x,y:p.y,inFrame:Math.abs(p.x)<.98&&Math.abs(p.y)<.94}}),frameDeltas:frameDeltas.slice(-300)};
    }
    latest=liveLatest;previous=livePrevious;
  }
  function releaseLostContextResources(){
    // Release old-context listeners/handles while deletion is a no-op in the
    // lost context. Geometry arrays and canvas-backed texture sources survive.
    // GPU-generated PMREM/shadow targets require regeneration after restoration.
    scene.environment=null;environment?.dispose();environment=null;
    venueLighting?.dispose();courseLighting?.dispose();
    const geometries=new Set(),materials=new Set(),textures=new Set();
    scene.traverse(object=>{
      if(object.isInstancedMesh)object.dispose();
      if(object.geometry)geometries.add(object.geometry);
      for(const material of Array.isArray(object.material)?object.material:[object.material])if(material)materials.add(material);
      if(object.shadow){object.shadow.map?.dispose();object.shadow.mapPass?.dispose();object.shadow.map=null;object.shadow.mapPass=null;}
    });
    for(const material of materials)for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
    for(const geometry of geometries)geometry.dispose();
    for(const material of materials)material.dispose();
    for(const texture of textures)texture.dispose();
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();contextLost=true;shell.classList.remove('webgl-ready');shell.dataset.renderer='context-lost';
    window.marbleRenderFrame=null;
    window.dispatchEvent(new CustomEvent('marble-render-unavailable'));
    releaseLostContextResources();
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    // Three registered its restoration listener first. Its caches are fresh
    // before this application-owned generated environment is rebuilt.
    const restoredStarted=profile?performance.now():0;
    environment=makeEnvironment(renderer);scene.environment=environment.texture;
    profile?.record('main.environment',{durationMs:performance.now()-restoredStarted,restored:true});
    venueLighting=venue?createWorldLighting(venue):null;courseLighting=course?createWorldLighting(course.group):null;
    contextLost=false;cameraReady=false;lastSize='';frameTime=0;
  });
  qualitySelect?.addEventListener('change',()=>{lastSize='';adaptive=software?.65:1;});
  window.addEventListener('resize',()=>{lastSize='';},{passive:true});
  requestAnimationFrame(frame);
}
