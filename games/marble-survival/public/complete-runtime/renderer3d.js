import * as THREE from '/vendor/three.module.js';
import {SCALE,world,supportHeight,makeEnvironment,materials,buildCourse,makeMarble,refreshMarbleAppearance,disposeGroup} from './coastal-art.js';
import {buildCoastalVenue} from './coastal-environment.js';

// Presentation consumes public snapshots. No simulation action or result is produced here.
const canvas=document.getElementById('arena-webgl'),shell=document.querySelector('.broadcast-shell');
const qualitySelect=document.getElementById('quality-select');
let renderer;
try {renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});}
catch(error){console.error('Marble 3D renderer unavailable',error);shell.dataset.renderer='unavailable';}
if(renderer) start();

function start(){
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.BasicShadowMap;
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xbddde6);scene.fog=new THREE.Fog(0xbddde6,70,190);
  const environment=makeEnvironment(renderer);scene.environment=environment.texture;scene.environmentIntensity=.8;
  const hemisphere=new THREE.HemisphereLight(0xd5edf3,0x8f8168,1.25);scene.add(hemisphere);
  const sun=new THREE.DirectionalLight(0xffe7ba,2.6);sun.position.set(-24,40,18);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.near=.5;sun.shadow.camera.far=120;
  sun.shadow.camera.left=-22;sun.shadow.camera.right=22;sun.shadow.camera.top=22;sun.shadow.camera.bottom=-22;
  sun.shadow.bias=-.0003;sun.shadow.normalBias=.025;scene.add(sun,sun.target);
  const fill=new THREE.DirectionalLight(0x9bdae7,.75);fill.position.set(20,15,-20);scene.add(fill);
  const camera=new THREE.PerspectiveCamera(42,16/9,.08,250),target=new THREE.Vector3();
  const vp=new THREE.Matrix4(),axis=new THREE.Vector3(),quaternion=new THREE.Quaternion();
  const mats=materials();mats.stone.map.name='persistent-stone';
  const racers=new Map(),particlePool=[];let venue=null,course=null;
  let latest=null,previous=null,receivedAt=0,interval=100,arenaId='',lastTick=-1,frameTime=0,quality='';
  let previousPosition=new THREE.Vector3(),previousTarget=new THREE.Vector3(),cameraReady=false,shot='establishing',shotStarted=0;
  let viewport={width:1280,height:720},lastSize='',lastEvent=-1,frameCount=0,fpsStart=performance.now();
  const software=(()=>{const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');return /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER)));})();
  const frameDeltas=[];
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const qualityFactors={low:.65,balanced:1,high:1.25,ultra:1.5};
  let adaptive=software?.65:1,slowFrames=0,goodFrames=0;
  let wasReplay=false;
  renderer.transmissionResolutionScale=.5;

  const effectMaterial=new THREE.MeshBasicMaterial({color:0xf4cf7d,transparent:true,opacity:.65,depthWrite:false});
  const effectGeo=new THREE.RingGeometry(.3,.36,40);
  for(let i=0;i<16;i++){const mesh=new THREE.Mesh(effectGeo,effectMaterial.clone());mesh.rotation.x=-Math.PI/2;mesh.visible=false;scene.add(mesh);particlePool.push({mesh,start:-Infinity});}

  function accept(next){
    if(!next||next.version!==1||!next.arena||!next.camera)return;
    if(latest&&next.tick===latest.tick&&next.arena.id===latest.arena.id&&next.lifecycle===latest.lifecycle)return;
    const now=performance.now();interval=Math.max(30,Math.min(220,now-receivedAt));
    previous=latest&&latest.arena.id===next.arena.id&&next.tick>=latest.tick?latest:null;
    latest=next;receivedAt=now;
    if(next.arena.id!==arenaId){
      if(venue){scene.remove(venue);venue.userData.disposeVenue();}if(course){scene.remove(course.group);disposeGroup(course.group);}
      arenaId=next.arena.id;venue=buildCoastalVenue(next.arena,mats,{world,supportHeight,SCALE});course=buildCourse(next.arena,mats);scene.add(venue,course.group);
      for(const group of racers.values())group.userData.previous=null;
      cameraReady=false;shot='establishing';shotStarted=now;lastEvent=-1;
      scene.fog.color.set(next.arena.course?.mode==='survival'?0xb8d2d5:0xbddde6);scene.background.copy(scene.fog.color);
    }
    for(const marble of next.marbles){if(!racers.has(marble.id)){const mesh=makeMarble(marble,quality||'balanced');racers.set(marble.id,mesh);scene.add(mesh);}else refreshMarbleAppearance(racers.get(marble.id),marble);}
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
  }
  window.addEventListener('marble-snapshot',event=>accept(event.detail));
  if(window.marbleLatestSnapshot)accept(window.marbleLatestSnapshot);

  function resize(){
    const rect=canvas.getBoundingClientRect();if(rect.width<1||rect.height<1)return;
    quality=qualitySelect?.value||'balanced';const factor=qualityFactors[quality]||1;
    const pixelRatio=Math.min(window.devicePixelRatio||1,quality==='ultra'?2:1.5)*factor*adaptive;
    const key=`${Math.round(rect.width)}-${Math.round(rect.height)}-${pixelRatio.toFixed(2)}-${quality}`;
    if(key===lastSize)return;lastSize=key;viewport={width:rect.width,height:rect.height};
    renderer.setPixelRatio(pixelRatio);renderer.setSize(rect.width,rect.height,false);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();
    renderer.shadowMap.enabled=quality!=='low';const shadowSize=quality==='ultra'?2048:quality==='high'?1536:software?512:1024;
    sun.shadow.mapSize.set(shadowSize,shadowSize);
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
  function directCamera(marbles,now,dt){
    const active=marbles.filter(m=>m.status!=='eliminated'),byId=new Map(active.map(m=>[m.id,m]));
    const directive=latest.camera.directive||{},live=latest.lifecycle==='active';
    const champion=byId.get(latest.camera.championId);const elapsed=now-shotStarted;
    let desired='pack';
    if(wasReplay)desired='finish';
    else if(champion&&(latest.lifecycle==='intermission'||latest.lifecycle==='tournament-result'))desired='winner';
    else if(latest.lifecycle==='round-intro'||latest.round.introRemaining>0||(latest.round.introRemaining===undefined&&latest.tick<60)||!cameraReady)desired='establishing';
    else if(directive.mode==='finish')desired='finish';
    else if(directive.mode==='danger')desired='danger';
    else if(active.length<=4)desired='duel';
    else if(directive.mode==='cut-line')desired='cut-line';
    if(desired!==shot&&(elapsed>4500||desired==='winner'||!cameraReady)){shot=desired;shotStarted=now;}
    let subjects=active;
    if(shot==='winner'&&champion)subjects=[champion];
    else if(['danger','cut-line','finish'].includes(shot)){
      const focused=(directive.focusIds||[]).map(id=>byId.get(id)).filter(Boolean);if(focused.length)subjects=focused;
    } else if(shot==='pack'&&active.length>8){
      const ids=latest.leaderboard.filter(e=>e.status!=='qualified'&&e.status!=='eliminated').slice(0,8).map(e=>e.id);subjects=ids.map(id=>byId.get(id)).filter(Boolean);
    }
    if(!subjects.length)subjects=active.length?active:marbles.slice(0,1);
    const points=subjects.map(m=>world(latest.arena,m.x,m.y,m.elevation+(m.radius??280)));
    const bounds=new THREE.Box3().setFromPoints(points),center=bounds.getCenter(new THREE.Vector3()),span=bounds.getSize(new THREE.Vector3());
    let distance,position;
    if(shot==='winner'){
      // The actual winning marble, at its true finish location. No obstructing trophy sculpture.
      distance=3.0;target.copy(center);position=new THREE.Vector3(center.x+1.7,center.y+1.2,center.z+2.5);camera.fov=36;
    }else{
      camera.fov=42;
      const spread=Math.max(span.x/camera.aspect,span.z*.68,span.y*.9,shot==='establishing'?8:5.7);
      distance=Math.max(11,spread/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)))*1.4);
      distance=Math.min(45,distance);
      target.copy(center);target.z-=shot==='establishing'?4.3:1.3;
      const side=shot==='duel'?distance*.22:shot==='danger'?-distance*.2:distance*.12;
      position=new THREE.Vector3(center.x+side,Math.max(center.y+distance*.52,3.5),center.z+distance*1.02);
      // Widen the shot to keep racing bodies out of the right standings exclusion zone.
      target.x+=Math.min(2.4,distance*.08);
    }
    if(!cameraReady){camera.position.copy(position);previousTarget.copy(target);cameraReady=true;}
    else {const damping=reduced.matches?Math.min(1,dt*4):1-Math.exp(-dt*2.2);camera.position.lerp(position,damping);previousTarget.lerp(target,damping);}
    camera.lookAt(previousTarget);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const lightFocus=new THREE.Vector3(center.x,center.y,center.z);
    sun.target.position.lerp(lightFocus,Math.min(1,dt*3));sun.position.copy(sun.target.position).add(new THREE.Vector3(-24,40,18));
    shell.dataset.cameraFraming=shot;shell.dataset.cameraFocusCount=String(subjects.length);
  }
  function frame(now){
    requestAnimationFrame(frame);if(document.hidden)return;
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
    updateMachines(now);directCamera(marbles,now,dt);
    for(const p of particlePool){const age=(now-p.start)/1400;p.mesh.visible=age>=0&&age<1&&!reduced.matches;if(p.mesh.visible){p.mesh.scale.setScalar(1+age*3);p.mesh.material.opacity=(1-age)*.5;}}
    renderer.render(scene,camera);
    vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    window.marbleRenderFrame={snapshot:latest,marbles,viewProjection:Array.from(vp.elements),renderedAt:now,arenaId,replay:Boolean(replay)};
    if(replay)window.dispatchEvent(new CustomEvent('marble-replay-frame',{detail:latest}));
    shell.classList.add('webgl-ready');shell.dataset.renderer='webgl2';shell.dataset.renderEngine='three-0.186.0';shell.dataset.renderTick=String(latest.tick);shell.dataset.renderArena=arenaId;
    frameCount++;if(now-fpsStart>=1000){const fps=frameCount*1000/(now-fpsStart);frameCount=0;fpsStart=now;
      shell.dataset.renderFps=fps.toFixed(1);window.marbleRenderTelemetry={renderer:'Three.js WebGL2',fps,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,tick:latest.tick,arena:arenaId,measuredAt:now,adaptiveResolution:adaptive,effectivePixelScale:renderer.getPixelRatio(),softwareRenderer:software,shot,cameraPosition:camera.position.toArray(),cameraTarget:previousTarget.toArray(),visibleBodies:marbles.filter(m=>m.status!=='eliminated').map(m=>{const p=world(latest.arena,m.x,m.y,m.elevation+(m.radius??280)).project(camera);return{id:m.id,x:p.x,y:p.y,inFrame:Math.abs(p.x)<.98&&Math.abs(p.y)<.94}}),frameDeltas:frameDeltas.slice(-300)};
    }
    latest=liveLatest;previous=livePrevious;
  }
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();shell.classList.remove('webgl-ready');shell.dataset.renderer='context-lost';});
  canvas.addEventListener('webglcontextrestored',()=>{cameraReady=false;lastSize='';});
  qualitySelect?.addEventListener('change',()=>{lastSize='';adaptive=software?.65:1;});
  window.addEventListener('resize',()=>{lastSize='';},{passive:true});
  requestAnimationFrame(frame);
}
