import * as THREE from './vendor/three.module.js';
import {createExplorer,createWarden} from './characters.js';
import {createAdventureWorld,cellPosition,groundHeight,CELL_SIZE} from './adventure-world.js';
import {witnessedMotionPath,sampleWitnessedPath,ballastPushPose,visibleGuardianMode,fitObservedCamera,createCheckpointTransition,isCheckpointRecovery,
  observedBodySightlines,observedHeadSightlines,observedActionSightlines,observedCompositionTarget,createObservedCameraMemory,observedBridgeStage,chooseComposedObservedCamera} from './adventure-motion.mjs';
import {batchArticulatedRig,visibleRigPart} from './adventure-rig.js';
import {adventureExplorerPose} from './adventure-pose.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const damp=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));

/** A single public-state scene. Camera and art cannot issue game commands. */
export function createMazeScene(canvas,initialSettings={},onStatus) {
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const device=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unavailable';
  const software=/swiftshader|llvmpipe|software/i.test(device);
  const balanced=initialSettings.quality!=='high'&&software;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.10;
  // Native software rendering uses the existing contact shadows. Dynamic
  // shadow-map rendering was measured at 400–780ms/frame in the first capture.
  renderer.shadowMap.enabled=!balanced;
  renderer.shadowMap.type=balanced?THREE.PCFShadowMap:THREE.PCFSoftShadowMap;
  // Count the world and the occasional transition overlay as one actual draw.
  renderer.info.autoReset=false;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#091b25');
  scene.fog=new THREE.FogExp2('#102a33',.020);
  const camera=new THREE.PerspectiveCamera(42,1,.15,180);
  const checkpoint=createCheckpointTransition(),veilScene=new THREE.Scene(),veilCamera=new THREE.OrthographicCamera(-1,1,1,-1,.1,2);
  veilCamera.position.z=1;
  const veilGeometry=new THREE.PlaneGeometry(2,2),veilMaterial=new THREE.MeshBasicMaterial({color:'#06131a',transparent:true,opacity:0,depthTest:false,depthWrite:false,toneMapped:false});
  const veil=new THREE.Mesh(veilGeometry,veilMaterial);veil.frustumCulled=false;veilScene.add(veil);
  const world=createAdventureWorld({balanced});scene.add(world.group);
  const hemisphere=new THREE.HemisphereLight('#b0d7e6','#13292b',1.05);scene.add(hemisphere);
  const moon=new THREE.DirectionalLight('#b4d5df',2.0);moon.position.set(-17,26,-13);
  moon.castShadow=true;moon.shadow.mapSize.set(balanced?1024:2048,balanced?1024:2048);
  Object.assign(moon.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:1,far:72});
  moon.shadow.bias=-.00025;moon.shadow.normalBias=.035;moon.shadow.radius=3;
  scene.add(moon,moon.target);
  const warm=new THREE.DirectionalLight('#ffcf93',.72);warm.position.set(10,12,16);scene.add(warm);
  const rim=new THREE.DirectionalLight('#6cc6bf',.52);rim.position.set(2,9,-14);scene.add(rim);
  const lamp=new THREE.PointLight('#ffd791',9,7,2);scene.add(lamp);

  const explorer=batchArticulatedRig(adventureExplorerPose(createExplorer({balanced,adventure:true})));explorer.group.scale.setScalar(1.12);scene.add(explorer.group);
  const explorerLamp=explorer.group.getObjectByName('lantern cage');
  const wardens=new Map();
  // Reuse contact shadows and a bounded set of water-lit atmospheric motes.
  const contactCanvas=document.createElement('canvas');contactCanvas.width=64;contactCanvas.height=64;
  const ctx=contactCanvas.getContext('2d'),gradient=ctx.createRadialGradient(32,32,1,32,32,32);
  gradient.addColorStop(0,'rgba(0,0,0,.58)');gradient.addColorStop(.5,'rgba(0,0,0,.24)');gradient.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const contactTexture=new THREE.CanvasTexture(contactCanvas);
  const contactGeometry=new THREE.PlaneGeometry(1,1);
  const contactMaterial=new THREE.MeshBasicMaterial({map:contactTexture,transparent:true,depthWrite:false,opacity:.65});
  const contact=new THREE.Mesh(contactGeometry,contactMaterial);contact.rotation.x=-Math.PI/2;contact.scale.set(1.5,1.2,1);scene.add(contact);
  const moteCount=balanced?70:150,moteData=new Float32Array(moteCount*3);
  for(let i=0;i<moteCount;i++) {moteData[i*3]=(Math.sin(i*71.7)*.5+.5)*60-30;moteData[i*3+1]=.4+(i%11)*.48;moteData[i*3+2]=(Math.sin(i*19.1)*.5+.5)*50-25;}
  const moteGeometry=new THREE.BufferGeometry();moteGeometry.setAttribute('position',new THREE.BufferAttribute(moteData,3));
  const moteMaterial=new THREE.PointsMaterial({color:'#b5dfcd',size:.035,transparent:true,opacity:.4,depthWrite:false,sizeAttenuation:true});
  const motes=new THREE.Points(moteGeometry,moteMaterial);scene.add(motes);

  let settings={...initialSettings},frame=null,previous=null,disposed=false,lost=false,presentation=null;
  const pending=[];let lastReceived='',presentedFrames=0,significant=false,droppedFrames=0,renderedProgress=0;
  const important=value=>value?.snapshot?.lifecycle==='result'||value?.snapshot?.tick===0
    ||(value?.snapshot?.adventure?.activity?.tick===value?.snapshot?.tick
      &&['read','tune','push','return','recover'].includes(value.snapshot.adventure.activity.kind));
  let lastNow=0,time=0,motionStart=0,motionDuration=.9,points=[],heading=0,frames=0,cameraMode='follow';
  let size={width:1,height:1},first=true,actionAge=99,lastActionTick=-1,lastActionKind='travel',runToken='';
  let relocated=false,stanceX=0,stanceZ=0,continuingTune=false;
  let checkpointFrame=null,arrivalAge=0,arrivalDraws=0,arriving=false;
  let ballastStage=null;
  const target=new THREE.Vector3();
  const cameraFocusOffset=new THREE.Vector3();
  const pose=new THREE.Vector3(),lastPose=new THREE.Vector3(),look=new THREE.Vector3(),lampPosition=new THREE.Vector3();
  const handTarget=new THREE.Vector3();
  const sightline=new THREE.Vector3();
  const cameraRadius=12.2,basePitch=.46,maxPitch=1.24,cameraMemory=createObservedCameraMemory();
  const explorerHead=explorer.group.getObjectByName('curious head');
  const explorerCueParts=collectCameraCues(explorer.group,false);
  let lastShot=null,lastShotKey='',cameraBearing=Math.atan2(7,12.2),lastBridgeStage=null;
  let cameraPitch=basePitch,clearanceLimited=false,framingDistance=cameraRadius;
  const pieceBounds=new THREE.Box3(),projected=new THREE.Vector3();
  const frameTimes=[];let percentiles={},renderCpuMs=0,drawCpuMs=0;
  function point(cell,snapshot){const p=cellPosition(cell,snapshot.width,snapshot.height);return {x:p.x,y:groundHeight(cell,snapshot),z:p.z};}
  function newWarden(threat,snapshot){
    const model=batchArticulatedRig(createWarden({balanced,adventure:true}));model.group.scale.setScalar(1.02);scene.add(model.group);
    const p=point(threat.cell,snapshot);model.group.position.set(p.x,p.y,p.z);
    const shadow=new THREE.Mesh(contactGeometry,contactMaterial);shadow.rotation.x=-Math.PI/2;shadow.scale.set(2.8,2.6,1);scene.add(shadow);
    return {model,shadow,cueParts:collectCameraCues(model.group,true),cell:threat.cell,from:{...p},to:{...p},start:time,heading:0,threat,active:true};
  }
  function removeWarden(entry){entry.model.dispose();scene.remove(entry.shadow);}
  function update(value){
    if(disposed||!value?.snapshot)return;
    const key=`${value.snapshot.publicChecksum}:${value.scene}`;
    if(lastReceived===key)return;lastReceived=key;
    // Coalesce ordinary travel through its witnessed route. Retain real reads,
    // turns, recoveries and results until their approach, contact and release
    // have appeared in at least five actual draws.
    // This bounded queue cannot manufacture an event absent from public input.
    const last=pending.at(-1);
    if(last&&!important(last)&&!important(value)&&last.snapshot.runToken===value.snapshot.runToken)pending[pending.length-1]=value;
    else pending.push(value);
    if(pending.length>16){const index=pending.findIndex(item=>!important(item));pending.splice(Math.max(0,index),1);droppedFrames++;}
  }
  function applyFrame(value){
    if(disposed||!value?.snapshot)return;
    const s=value.snapshot;
    if(!Array.isArray(s.cells)||!Number.isSafeInteger(s.currentCell))throw new Error('Invalid public maze frame');
    const reset=runToken!==s.runToken;
    if(reset){
      runToken=s.runToken;previous=null;first=true;lastActionTick=-1;frameTimes.length=0;percentiles={};
      stanceX=0;stanceZ=0;cameraPitch=basePitch;framingDistance=cameraRadius;cameraFocusOffset.set(0,0,0);
      cameraMemory.reset();lastShot=null;lastShotKey='';cameraBearing=Math.atan2(7,12.2);lastBridgeStage=null;
      checkpoint.reset();checkpointFrame=null;arrivalAge=0;arrivalDraws=0;arriving=false;ballastStage=null;
      for(const entry of wardens.values())removeWarden(entry);wardens.clear();
    }
    if(!previous||previous.tick!==s.tick||reset){
      continuingTune=!!previous&&previous.currentCell===s.currentCell
        &&previous.adventure?.activity?.kind==='tune'&&s.adventure?.activity?.kind==='tune';
      const route=witnessedMotionPath(previous,s);
      points=route.map(cell=>point(cell,s));
      relocated=!!previous&&route.length===1&&previous.currentCell!==s.currentCell;
      motionStart=time;
      const physicalBallast=s.adventure?.activity?.tick===s.tick&&['push','return'].includes(s.adventure.activity.kind);
      motionDuration=clamp((value.stepDurationMs??1100)/1000,.2,physicalBallast?5.4:3);
      if(route.length>1 && previous) {
        // Starting from the previous visible pose prevents a polling seam.
        const a=points[0];
        if(Math.hypot(explorer.group.position.x-a.x,explorer.group.position.z-a.z)<CELL_SIZE*.75)
          points[0]={x:explorer.group.position.x,y:a.y,z:explorer.group.position.z};
        // The route now starts at the actual body, including its old interaction
        // stance. Applying that stance again would introduce a second displacement.
        stanceX=0;stanceZ=0;
      }
      if(reset||relocated){pose.set(points[0].x,points[0].y,points[0].z);lastPose.copy(pose);}
      const activity=s.adventure?.activity;
      if(activity&&activity.tick!==lastActionTick){lastActionTick=activity.tick;lastActionKind=activity.kind;actionAge=0;}
      world.update(s);
      const staged=world.ballastAction?.();ballastStage=null;
      if(physicalBallast&&staged?.tick===s.tick&&staged.kind===activity.kind){
        ballastStage={...staged,start:{x:explorer.group.position.x,y:0,z:explorer.group.position.z},
          from:point(staged.fromCell,s),to:point(staged.toCell,s),waitingForRoute:false};
        // If a history gap retained several witnessed cells, draw that real
        // approach first. The push itself is only the final adjacent edge.
        const prelude=staged.kind==='push'?points.slice(0,-1):points;
        if(prelude.length>1){
          points=prelude;ballastStage.waitingForRoute=true;
          motionDuration=clamp((points.length-1)*.9,.9,3);
        }
        stanceX=0;stanceZ=0;
      }
      const visible=new Set(s.visibleCells),observed=new Set();
      for(const threat of s.threats){
        if(!visible.has(threat.cell))continue;
        observed.add(threat.id);
        let entry=wardens.get(threat.id);
        if(!entry){entry=newWarden(threat,s);wardens.set(threat.id,entry);}
        const to=point(threat.cell,s),old=entry.cell;
        const reappeared=!entry.active;entry.active=true;entry.model.group.visible=true;entry.shadow.visible=true;
        entry.from={x:entry.model.group.position.x,y:entry.model.group.position.y,z:entry.model.group.position.z};
        entry.to=to;entry.start=time;entry.threat=threat;
        if(reappeared)entry.from={...to};
        if(old!==threat.cell){
          const known=new Map(s.cells.map(c=>[c.cell,c]));
          const adjacent=known.get(old)?.neighbors.includes(threat.cell)&&known.get(threat.cell)?.neighbors.includes(old);
          if(!adjacent)entry.from={...to};
          else entry.heading=Math.atan2(to.x-entry.from.x,to.z-entry.from.z);
        }
        entry.cell=threat.cell;
      }
      // A witnessed guardian keeps one dormant rig through lost sight. Rebuilding
      // its meshes and shader programs at every glimpse caused repeated stalls.
      // Dormant rigs never render, animate, illuminate or provide camera targets.
      for(const [id,entry]of wardens)if(!observed.has(id)){entry.active=false;entry.model.group.visible=false;entry.shadow.visible=false;}
      previous=s;
    }
    frame=value;significant=important(value);presentedFrames=0;renderedProgress=0;
  }
  function resize(){
    if(disposed)return;
    const r=canvas.getBoundingClientRect();size={width:Math.max(1,r.width),height:Math.max(1,r.height)};
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,balanced?1:1.65));
    renderer.setSize(size.width,size.height,false);camera.aspect=size.width/size.height;camera.updateProjectionMatrix();
  }
  function collectCameraCues(root,guardian){
    // Resolve original connected joints once. The body fit continues to use
    // every physical part; these named cues protect gaze, armor and the action
    // plane that the nine root-centred R9 rays missed in actual captures.
    const names=guardian?['warden mask','armored body',...[-1,1].flatMap(side=>[
      `rooted guardian readable pupil ${side}`,`flared elytron ${side}`,`articulated guardian facial shell ${side}`,
      `articulated guardian shoulder guard ${side}`,`foreleg pincer ${side}`,`articulated tidal sail ${side}`])]:
      ['curious head','eye -1','eye 1','breathing torso','ankle -1','ankle 1','shoulder -1','shoulder 1'];
    const entries=names.map(name=>root.getObjectByName(name)).filter(Boolean);
    if(!guardian)root.traverse(object=>{if(object.name==='glove')entries.push(object);});
    return entries;
  }
  function cameraCues(parts,concealed=false){
    const cues=[];
    for(const part of parts){
      if(concealed&&!['curious head','eye -1','eye 1'].includes(part.name))continue;
      let visible=true;for(let node=part;node;node=node.parent)if(!node.visible&&!node.userData.batchOriginallyVisible){visible=false;break;}
      // Named pupil meshes are hidden only because their original triangles
      // are drawn in the rigid batch; visibleRigPart knows that contract.
      if(!visible&&part.isMesh){let root=part;while(root.parent&&!root.userData.physicalRigParts)root=root.parent;
        visible=!!root.userData.physicalRigParts&&visibleRigPart(part,root);}
      if(!visible)continue;
      const p=part.getWorldPosition(new THREE.Vector3());cues.push({x:p.x,y:p.y,z:p.z,name:part.name});
    }
    return cues;
  }
  function measureBody(root,subtree=null){
    const bounds=new THREE.Box3();
    if(root.userData.physicalRigParts){
      root.updateMatrixWorld(true);bounds.makeEmpty();
      for(const part of root.userData.physicalRigParts){
        if(!visibleRigPart(part,root))continue;
        if(subtree){let ancestor=part;while(ancestor&&ancestor!==subtree)ancestor=ancestor.parent;if(!ancestor)continue;}
        if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();
        pieceBounds.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld);bounds.union(pieceBounds);
      }
    }else bounds.setFromObject(root);
    return bounds;
  }
  function projectBody(bounds){
    let left=1,right=-1,top=-1,bottom=1;
    for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
      projected.set(x,y,z).project(camera);left=Math.min(left,projected.x);right=Math.max(right,projected.x);top=Math.max(top,projected.y);bottom=Math.min(bottom,projected.y);
    }
    return {left,right,top,bottom,inFrame:left>=-.94&&right<=.94&&top<=.88&&bottom>=-.76};
  }
  function render(now){
    if(disposed||lost)return;
    const cpuStart=performance.now();
    const wall=lastNow?Math.max(0,(now-lastNow)/1000):1/60;lastNow=now;
    const dt=Math.min(.07,wall);time+=wall;actionAge+=wall;
    const presentationDelta=Math.min(1,wall);
    checkpoint.advance(presentationDelta);
    // An approach must be drawn at its endpoint before a read/turn can replace
    // it. Elapsed wall time alone does not prove that the arrival was presented.
    // Start a new beat after advancing this clock, so a preceding slow frame
    // cannot consume the new interaction or recovery before its first image.
    const complete=renderedProgress>=1&&presentedFrames>=(significant||relocated?5:1)
      &&!presentation?.status?.readingPending&&!presentation?.status?.bridgePending&&!presentation?.status?.ballastPending;
    if(checkpoint.canSwap&&checkpointFrame){
      const returned=checkpointFrame;checkpointFrame=null;
      applyFrame(returned);checkpoint.swapped();
    }else if(checkpoint.phase==='clear'&&pending.length&&(!frame||complete)){
      const next=pending.shift();
      if(isCheckpointRecovery(frame?.snapshot,next.snapshot)){checkpointFrame=next;checkpoint.begin();}
      else applyFrame(next);
    }
    if(!frame?.snapshot)return;
    if(ballastStage?.waitingForRoute&&renderedProgress>=1&&presentedFrames>0){
      ballastStage.waitingForRoute=false;
      ballastStage.start={x:explorer.group.position.x,y:0,z:explorer.group.position.z};
      points=[point(frame.snapshot.currentCell,frame.snapshot)];
      motionStart=time;motionDuration=5.4;presentedFrames=0;renderedProgress=0;
    }
    frameTimes.push(wall*1000);if(frameTimes.length>1800)frameTimes.shift();
    const s=frame.snapshot,action=s.adventure?.activity;
    const progress=settings.reducedMotion?1:clamp((time-motionStart)/motionDuration,0,1);
    const beatPhase=Math.min(progress,presentedFrames/4);
    const sampled=sampleWitnessedPath(points,progress);
    lastPose.copy(pose);pose.set(sampled.x,sampled.y,sampled.z);
    let routeDisplacement=points.length>1?Math.hypot(pose.x-lastPose.x,pose.z-lastPose.z):0;
    let approaching=points.length>1&&progress<1;
    if(routeDisplacement>.00005)heading=sampled.heading;
    const guardian=visibleGuardianMode(s),danger=guardian?.mode==='pursue'?1:guardian?.mode==='investigate'?.65:guardian?.mode==='search'?.45:0;
    const activeBallast=ballastStage&&!ballastStage.waitingForRoute;
    const interaction=(significant&&['read','tune'].includes(lastActionKind)&&!approaching)||!!activeBallast;
    const winchRead=interaction&&lastActionKind==='read'&&s.adventure?.ballast?.winch?.cell===s.currentCell;
    const activeObject=interaction?(s.adventure?.dials??[]).find(d=>d.cell===s.currentCell)
      ??(s.adventure?.inscriptions??[]).find(d=>d.cell===s.currentCell)
      ??(winchRead?s.adventure.ballast.winch:null):null;
    let interactionPose=null,settled=false;const oldStanceX=stanceX,oldStanceZ=stanceZ;
    if(activeObject){
      const tuning=lastActionKind==='tune',opening=!tuning&&!winchRead&&beatPhase<.48;
      const goalX=(tuning||winchRead)? .52 : opening? -1.0 : .38,goalZ=(tuning||winchRead)? -.19 : opening? -.35 : -.24;
      heading=tuning||opening||winchRead?Math.PI:Math.atan2(-.87-goalX,-.72-goalZ);
      stanceX=damp(stanceX,goalX,tuning?9:6,presentationDelta);stanceZ=damp(stanceZ,goalZ,tuning?9:6,presentationDelta);
      settled=Math.hypot(stanceX-goalX,stanceZ-goalZ)<.07;
      interactionPose={kind:lastActionKind,phase:settled?beatPhase:0,hold:continuingTune,approaching:!settled};
    }else{stanceX=damp(stanceX,0,12,presentationDelta);stanceZ=damp(stanceZ,0,12,presentationDelta);}
    // Animate the actual prop before solving the connected arm against its
    // moving handle. A previous-frame target would leave one frame of sliding.
    world.animate(time,presentationDelta,{...settings,
      holdBridge:interaction&&lastActionKind==='tune'&&(!settled||beatPhase<.86),activeMechanism:interaction&&activeObject
      ?{cell:s.currentCell,phase:settled?beatPhase:0}:null,
      activeBallast:activeBallast?{tick:ballastStage.tick,phase:beatPhase}:null});
    if(interactionPose&&!winchRead&&(lastActionKind==='tune'||beatPhase<.48)&&world.interactionAnchor(s.currentCell,handTarget))
      interactionPose.target=handTarget;
    pose.x+=stanceX;pose.z+=stanceZ;
    if(activeBallast){
      const staged=world.ballastAction();
      if(staged.kind==='push'){
        const pushed=ballastPushPose({...ballastStage,phase:beatPhase,progress:staged.progress,cellSize:CELL_SIZE});
        pose.set(pushed.x,pushed.y,pushed.z);heading=pushed.heading;approaching=pushed.approaching;
      }else{
        const station=point(staged.winchCell,s),t=clamp(beatPhase/.22,0,1),ease=t*t*(3-2*t);
        pose.set(THREE.MathUtils.lerp(ballastStage.start.x,station.x+.52,ease),station.y,
          THREE.MathUtils.lerp(ballastStage.start.z,station.z-.19,ease));
        heading=Math.PI;approaching=beatPhase<.22;
      }
      routeDisplacement=Math.hypot(pose.x-lastPose.x,pose.z-lastPose.z);settled=!approaching;
      interactionPose={kind:staged.kind,phase:beatPhase,approaching};
      if(!approaching&&world.ballastAnchor(staged.kind,handTarget))interactionPose.target=handTarget;
    }
    const destination=points.at(-1);
    // Authority may finish a step before its visible approach has arrived.
    // All result cues use the same physical arrival, including the intent line.
    const resultPending=!!s.result&&points.length>1&&(progress<1||Math.hypot(pose.x-destination.x,pose.z-destination.z)>.05);
    const shownResult=resultPending?null:s.result;
    if(shownResult?.reason==='escape'){
      if(arriving)arrivalAge+=presentationDelta;
      else{arriving=true;arrivalAge=0;arrivalDraws=0;}
    }else{arriving=false;arrivalAge=0;arrivalDraws=0;}
    const arrivalPhase=clamp(Math.min(arrivalAge/1.8,arrivalDraws/5),0,1);
    const displacement=relocated&&presentedFrames===0?0:Math.hypot(pose.x-lastPose.x,pose.z-lastPose.z);
    const stanceMoving=Math.hypot(stanceX-oldStanceX,stanceZ-oldStanceZ)>.001;
    // The first image of an unfinished route can have zero displacement.
    // It is still an approach, so a future concealed destination must not
    // crouch Pip or label him hidden while he remains beside the inscription.
    const moving=approaching||routeDisplacement>.00005||stanceMoving;
    const recovering=significant&&lastActionKind==='recover'&&beatPhase<1;
    const threatPosition=guardian?(wardens.get(guardian.id)?.model.group.position??point(guardian.cell,s)):null;
    const attentionHeading=threatPosition?Math.atan2(threatPosition.x-pose.x,threatPosition.z-pose.z):undefined;
    explorer.group.position.copy(pose);
    explorer.update({time,delta:dt,moving,heading,danger,reducedMotion:settings.reducedMotion,result:shownResult,
      presentationDelta,arrivalPhase,guardianMode:guardian?.mode??null,
      travelDistance:moving?displacement:0,recovery:recovering?{phase:beatPhase}:null,
      hidden:s.adventure?.hidden===true&&!moving,interaction:interactionPose,
      attentionHeading,attentionStrength:guardian?.mode==='pursue'?.65:guardian?.mode==='investigate'?.35:0});
    contact.position.set(pose.x,sampled.y+.018,pose.z);
    if(explorerLamp){explorer.group.updateMatrixWorld(true);explorerLamp.getWorldPosition(lampPosition);lamp.position.copy(lampPosition);}
    else lamp.position.set(pose.x+.4,pose.y+1.2,pose.z+.4);
    lamp.intensity=s.adventure?.hidden&&!moving?1.4:9;
    for(const entry of wardens.values()){
      if(!entry.active)continue;
      const t=settings.reducedMotion?1:clamp((time-entry.start)/motionDuration,0,1);
      const beforeX=entry.model.group.position.x,beforeZ=entry.model.group.position.z;
      entry.model.group.position.set(THREE.MathUtils.lerp(entry.from.x,entry.to.x,t),THREE.MathUtils.lerp(entry.from.y,entry.to.y,t),THREE.MathUtils.lerp(entry.from.z,entry.to.z,t));
      const travelled=Math.hypot(entry.model.group.position.x-beforeX,entry.model.group.position.z-beforeZ);
      entry.displayTravelDistance=travelled;
      const threat=entry.threat,walking=travelled>.00005;
      const looking=Math.atan2(pose.x-entry.model.group.position.x,pose.z-entry.model.group.position.z);
      const hasTarget=threat.mode==='pursue'&&s.adventure?.hidden!==true;
      const h=walking?entry.heading:hasTarget?looking:entry.heading;
      entry.model.update({time,delta:dt,moving:walking,heading:h,danger:threat.mode==='pursue'?1:.3,
        presentationDelta,travelDistance:travelled,guardianMode:threat.mode,
        attentionHeading:hasTarget?looking:undefined,attentionStrength:hasTarget?.65:0,
        reducedMotion:settings.reducedMotion,result:shownResult,lanternParried:threat.lanternParried===true});
      entry.shadow.position.copy(entry.model.group.position);entry.shadow.position.y+=.025;
    }
    const activeWardens=[...wardens.values()].filter(entry=>entry.active);
    world.presentActors?.(presentationDelta,{explorer:{position:pose,hidden:s.adventure?.hidden===true&&!moving,moving},
      guardians:activeWardens.map(entry=>({position:entry.model.group.position,radius:1.16})),
      arrival:{result:shownResult,elapsedSeconds:arrivalPhase*1.8},reducedMotion:settings.reducedMotion});
    const aspect=camera.aspect,concealed=s.adventure?.hidden===true&&!moving;
    // Every projected body remains mandatory. Only presently rendered public
    // guardians enter this relationship; dormant rigs supply no camera data.
    const heroBox=measureBody(explorer.group),headBox=measureBody(explorer.group,explorerHead),
      wardenBoxes=new Map(activeWardens.map(entry=>[entry,measureBody(entry.model.group)]));
    const prop=activeBallast?world.ballastObject():interaction&&activeObject?world.interactionObject(s.currentCell):null;
    const load=activeBallast?world.ballastMovingObject?.():null;
    const refuge=shownResult?.reason==='escape'?world.arrivalObject?.():null;
    const propBox=prop?measureBody(prop):null,loadBox=load&&load!==prop?measureBody(load):null,refugeBox=refuge?measureBody(refuge):null;
    const knownCells=new Set(s.cells.map(cell=>cell.cell)),declaredBridge=s.adventure?.bridge;
    const publicBridge=declaredBridge&&knownCells.has(declaredBridge.a)&&knownCells.has(declaredBridge.b)
      ?{id:declaredBridge.id,open:declaredBridge.open,a:point(declaredBridge.a,s),b:point(declaredBridge.b,s)}:null;
    const bridgeStage=observedBridgeStage({bridge:publicBridge,position:pose,
      direction:{x:Math.sin(heading),z:Math.cos(heading)},moving,previous:lastBridgeStage});
    lastBridgeStage=bridgeStage;
    const operatingBridge=!!publicBridge&&((interaction&&lastActionKind==='tune')||world.bridgePending());
    const bridgeObject=bridgeStage||operatingBridge?world.bridgeObject?.():null;
    const bridgeBox=bridgeObject?measureBody(bridgeObject):null;
    const subjects=[heroBox,...wardenBoxes.values(),...(propBox?[propBox]:[]),...(loadBox?[loadBox]:[]),
      ...(refugeBox?[refugeBox]:[]),...(bridgeBox?[bridgeBox]:[])];
    // Prepare the whole witnessed push before its load starts moving. The
    // physical start/end corridor remains in the shot through contact/release.
    if(activeBallast&&propBox){
      const staged=world.ballastAction(),movingBox=staged.kind==='push'?propBox:loadBox;
      if(movingBox&&staged.position){
        subjects.push(movingBox.clone().translate(new THREE.Vector3(ballastStage.from.x-staged.position.x,0,ballastStage.from.z-staged.position.z)),
          movingBox.clone().translate(new THREE.Vector3(ballastStage.to.x-staged.position.x,0,ballastStage.to.z-staged.position.z)));
      }
      if(staged.kind==='push'){
        const end=ballastPushPose({...ballastStage,phase:1,progress:1,cellSize:CELL_SIZE});
        subjects.push(heroBox.clone().translate(new THREE.Vector3(ballastStage.start.x-pose.x,0,ballastStage.start.z-pose.z)),
          heroBox.clone().translate(new THREE.Vector3(end.x-pose.x,0,end.z-pose.z)));
      }
    }
    // The future body is on already witnessed travel. The receiving point is
    // only the far endpoint of the same currently disclosed open support.
    const upcoming=approaching?sampleWitnessedPath(points,Math.min(1,progress+.9/motionDuration)):null;
    const futureBox=upcoming?heroBox.clone().translate(new THREE.Vector3(upcoming.x-pose.x,upcoming.y-pose.y,upcoming.z-pose.z)):null;
    if(futureBox)subjects.push(futureBox);
    if(bridgeStage)subjects.push(heroBox.clone().translate(new THREE.Vector3(bridgeStage.receiving.x-pose.x,
      bridgeStage.receiving.y-pose.y,bridgeStage.receiving.z-pose.z)));
    const poseCell=Math.round(pose.z/CELL_SIZE+(s.height-1)/2)*s.width+Math.round(pose.x/CELL_SIZE+(s.width-1)/2);
    const room=(s.adventure?.landmarks??[]).find(landmark=>landmark.cells.includes(poseCell));
    const roomCells=(room?.cells??[]).filter(cell=>knownCells.has(cell)),roomAnchor=roomCells.length
      ?roomCells.map(cell=>point(cell,s)).reduce((sum,p)=>({x:sum.x+p.x/roomCells.length,z:sum.z+p.z/roomCells.length}),{x:0,z:0}):null;
    const shotKey=arriving?'arrival':activeBallast?`${lastActionKind}:${ballastStage.tick}`:interaction?`${lastActionKind}:${s.currentCell}`
      :bridgeStage?.key??`${concealed?'cover':'travel'}:${room?.id??poseCell}`;
    const focusKey=`${shotKey}|${activeWardens.map(entry=>entry.threat.id).sort().join(',')}`;
    const requestedFocus=observedCompositionTarget({bounds:subjects,groundY:pose.y,roomAnchor,
      lead:moving&&!interaction&&!bridgeStage&&subjects.length<=2?{x:Math.sin(heading)*.5,z:Math.cos(heading)*.5}:null});
    const focus=cameraMemory.focus({key:focusKey,target:requestedFocus,hold:interaction||arriving||!!bridgeStage,
      delta:presentationDelta,reset:first});target.set(focus.x,focus.y,focus.z);
    const heroCues=cameraCues(explorerCueParts,concealed),actionCues=[];
    if(activeBallast)for(const side of [-1,1]){
      const p=new THREE.Vector3();if(world.ballastAnchor(world.ballastAction().kind,p,side))actionCues.push({x:p.x,y:p.y,z:p.z});
    }else if(interactionPose?.target)actionCues.push({x:handTarget.x,y:handTarget.y,z:handTarget.z});
    const heroSamples=concealed?observedHeadSightlines(headBox,undefined,heroCues):observedBodySightlines(pose,heroBox,false,heroCues.concat(actionCues));
    const guardianSamples=activeWardens.flatMap(entry=>observedBodySightlines(entry.model.group.position,wardenBoxes.get(entry),false,cameraCues(entry.cueParts)));
    const supportSamples=bridgeStage?.support??[];
    const anticipatedSamples=upcoming?observedBodySightlines(upcoming,futureBox):[];
    if(activeBallast){
      const staged=world.ballastAction();
      if(staged.kind==='push'&&staged.position){
        const to=ballastPushPose({...ballastStage,phase:1,progress:1,cellSize:CELL_SIZE});
        // The real handle can anticipate the accepted remaining route before
        // contact. A translated working body is valid only once its connected
        // glove has physically reached that handle, not during the approach.
        const bodyPlane=heroCues.filter(p=>['curious head','eye -1','eye 1','glove','breathing torso'].includes(p.name));
        const workingHand=heroCues.find(p=>p.name==='glove');
        const sweep=[...observedActionSightlines(bodyPlane,{from:pose,to,current:pose,
          contact:{hand:workingHand,anchor:actionCues[0],approaching}}),
          ...observedActionSightlines(actionCues,{from:staged.position,to:ballastStage.to,current:staged.position})];
        for(const sample of sweep){
          const t=sample.sweepFraction;sample.trolleyOffset={object:prop,
            x:(ballastStage.to.x-staged.position.x)*t,y:0,z:(ballastStage.to.z-staged.position.z)*t};
        }
        anticipatedSamples.push(...sweep);
      }
    }
    const coverageGroups=[heroSamples,guardianSamples,supportSamples,anticipatedSamples];
    const currentWallSamples=coverageGroups.slice(0,3).flat();
    // A prop centre chooses real facade cuts but cannot test its own solid.
    for(const box of [propBox,loadBox,bridgeBox].filter(Boolean))currentWallSamples.push({x:(box.min.x+box.max.x)/2,
      y:(box.min.y+box.max.y)/2,z:(box.min.z+box.max.z)/2});
    const wallHitsAt=(eye,{currentOnly=false,futureOnly=false,knownCuts=[]}={})=>{
      const samples=currentOnly?currentWallSamples:futureOnly?anticipatedSamples:[...currentWallSamples,...anticipatedSamples];
      return[...new Set([...knownCuts,...(samples.length?world.cameraWallHits?.(eye,samples)??[]:[])])];
    };
    let currentRayTests=0,anticipatedRayTests=0;
    const obstruction=(eye,cutawayKeys,{currentOnly=false,futureOnly=false,stopAfter=null}={})=>{
      const counts=[0,0,0,0];let equal=!!stopAfter;
      for(let i=futureOnly?3:0;i<(currentOnly?3:4);i++){
        for(const sample of coverageGroups[i]){
          if(i===3)anticipatedRayTests++;else currentRayTests++;
          sightline.set(sample.x,sample.y,sample.z);
          counts[i]+=Number(world.viewBlocked(eye,sightline,{cutawayKeys,trolleyOffset:sample.trolleyOffset}));
          if(equal&&counts[i]>stopAfter[i])return null;
        }
        if(equal&&counts[i]<stopAfter[i])equal=false;
      }
      return counts;
    };
    const preferredPitch=cameraMode==='overview'?.68:concealed?.54:basePitch;
    const minDistance=cameraRadius*(cameraMode==='overview'?1.55:cameraMode==='detail'?.82:1)*(interaction?.96:arriving?.94:1);
    // Apply distance memory before the search, so the chosen safe eye already
    // uses the distance that will actually be drawn. A second search is not
    // needed merely because a remembered pullback differs from the first fit.
    const heldDistance=cameraMemory.distance(minDistance,presentationDelta,first);
    const projection={target,bounds:subjects,aspect,minDistance:heldDistance};
    const wanted=chooseComposedObservedCamera({...projection,preferredPitch,maxPitch,
      previous:focusKey===lastShotKey?lastShot:null,wallHitsAt,occlusionAt:obstruction});
    const wantedBearing=Math.atan2(wanted.bearing.x,wanted.bearing.z);
    const easedPitch=first||settings.reducedMotion?wanted.pitch:damp(cameraPitch,wanted.pitch,wanted.pitch>cameraPitch?5:1.4,presentationDelta);
    const easedBearing=first||settings.reducedMotion?wantedBearing:damp(cameraBearing,wantedBearing,4,presentationDelta);
    const easedOffset={x:first||settings.reducedMotion?wanted.focusOffset.x:damp(cameraFocusOffset.x,wanted.focusOffset.x,4,presentationDelta),
      z:first||settings.reducedMotion?wanted.focusOffset.z:damp(cameraFocusOffset.z,wanted.focusOffset.z,4,presentationDelta)};
    const fitAt=(pitch,bearing,offset)=>{
      const focus={x:target.x+offset.x,y:target.y,z:target.z+offset.z};
      const fitted=fitObservedCamera({...projection,target:focus,minDistance:heldDistance,pitch,bearing});
      return{...fitted,target:focus,pitch,bearing,focusOffset:{...offset},cutawayKeys:wallHitsAt(fitted.position,{currentOnly:true})};
    };
    let fitted=fitAt(easedPitch,{x:Math.sin(easedBearing),z:Math.cos(easedBearing)},easedOffset);
    // Reuse the already checked, fully fitted chosen eye if easing crosses an
    // actual blocker. Never launch another exhaustive prediction search.
    if(obstruction(fitted.position,fitted.cutawayKeys,{currentOnly:true}).slice(0,3).some(count=>count>0))fitted=wanted;
    else if(wanted.occlusion[3]===0&&anticipatedSamples.length){
      fitted.cutawayKeys=wallHitsAt(fitted.position,{futureOnly:true,knownCuts:fitted.cutawayKeys});
      if(obstruction(fitted.position,fitted.cutawayKeys,{futureOnly:true})[3]>0)fitted=wanted;
    }
    const cameraCutaways=cameraMemory.cutaways(fitted.cutawayKeys,presentationDelta);
    world.setCameraCutaways?.(cameraCutaways);
    cameraPitch=fitted.pitch;cameraBearing=Math.atan2(fitted.bearing.x,fitted.bearing.z);
    framingDistance=cameraMemory.distance(fitted.distance,0);cameraFocusOffset.set(fitted.focusOffset.x,0,fitted.focusOffset.z);
    lastShot=fitted;lastShotKey=focusKey;
    camera.position.set(fitted.position.x,fitted.position.y,fitted.position.z);
    camera.lookAt(fitted.target.x,fitted.target.y,fitted.target.z);camera.updateMatrixWorld(true);
    const cameraOcclusionSamples=obstruction(fitted.position,cameraCutaways);
    clearanceLimited=cameraOcclusionSamples.some(count=>count>0);
    const heroBounds=projectBody(heroBox),guardianBounds=new Map(activeWardens.map(entry=>[entry,projectBody(wardenBoxes.get(entry))]));
    moon.position.set(pose.x-17,26,pose.z-13);moon.target.position.set(pose.x,0,pose.z);
    if(!settings.reducedMotion)motes.position.y=Math.sin(time*.2)*.12;
    canvas.style.opacity='1';
    const checkpointPhase=checkpoint.phase,checkpointOpacity=checkpoint.opacity;
    const drawStart=performance.now();renderer.info.reset();renderer.render(scene,camera);
    if(checkpointOpacity>0){
      veilMaterial.opacity=checkpointOpacity;
      const autoClear=renderer.autoClear;renderer.autoClear=false;renderer.render(veilScene,veilCamera);renderer.autoClear=autoClear;
    }
    drawCpuMs=performance.now()-drawStart;checkpoint.drawn();if(arriving)arrivalDraws++;
    frames++;presentedFrames++;renderedProgress=progress;first=false;renderCpuMs=performance.now()-cpuStart;
    presentation={frame,status:{runToken:s.runToken,frameId:frames,moving,interaction:!!interactionPose,
      interactionKind:interactionPose?.kind??null,interactionPhase:interactionPose?.phase??null,
      readingPending:interaction&&lastActionKind==='read'&&(beatPhase<.90||!settled),
      tuningPending:interaction&&lastActionKind==='tune'&&(beatPhase<.86||!settled),bridgePending:world.bridgePending(),recovering,
      ballastPending:world.ballastPending?.()===true,ballastPhase:activeBallast?beatPhase:null,
      ballastMotion:activeBallast?world.ballastAction():null,
      covered:s.adventure?.hidden===true&&!moving,resultPending,relocated,checkpointPhase,checkpointOpacity,arrivalPhase,
      travelDistance:relocated?0:displacement,
      explorerPosition:{x:pose.x,y:pose.y,z:pose.z},
      cameraPosition:{x:camera.position.x,y:camera.position.y,z:camera.position.z},
      cameraTarget:{...fitted.target},
      cameraRight:{x:camera.matrixWorld.elements[0],z:camera.matrixWorld.elements[2]},
      guardians:[...wardens.entries()].filter(([,entry])=>entry.active).map(([id,entry])=>({id,cell:entry.cell,visible:true,
        position:{x:entry.model.group.position.x,y:entry.model.group.position.y,z:entry.model.group.position.z},
        inFrame:guardianBounds.get(entry).inFrame,mode:entry.threat.mode,
        lanternParried:entry.threat.lanternParried===true,travelDistance:entry.displayTravelDistance??0}))}};
    if(frames%15===0){
      const sorted=frameTimes.slice().sort((a,b)=>a-b),pct=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]??0;
      percentiles={p50:pct(.5),p95:pct(.95),p99:pct(.99),sampleCount:sorted.length};
    }
      window.__MAZE_3D__={renderer:'webgl',edition:s.adventure?.ballast?'tideglass-ballast':'tideglass-adventure',frames,softwareRenderer:software,device,
        renderedTick:s.tick,renderedRunToken:s.runToken,renderCpuMs,drawCpuMs,lightingProfile:'physical',pixelRatio:renderer.getPixelRatio(),
        queuedPresentationFrames:pending.length,droppedPresentationFrames:droppedFrames,significantBeat:significant?lastActionKind:null,
        presentationProgress:progress,interactionPhase:interactionPose?.phase??null,recoveryPhase:recovering?beatPhase:null,
        checkpointPhase,checkpointOpacity,arrivalPhase,ballastPhase:activeBallast?beatPhase:null,ballastPending:world.ballastPending?.()===true,
        presentedFrames,explorerHeading:heading,explorerMoving:moving,explorerTravelDistance:displacement,
        width:size.width,height:size.height,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
        geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,
        frameMs:percentiles,
        explorerPosition:{x:pose.x,y:pose.y,z:pose.z},explorerPhysicalBounds:heroBounds,explorerModelFullyInFrame:heroBounds.inFrame,
        wardensInFrame:[...wardens.values()].filter(entry=>entry.active).length,
        guardianPhysicalBounds:activeWardens.map(entry=>guardianBounds.get(entry)),
        cameraPosition:{x:camera.position.x,y:camera.position.y,z:camera.position.z},cameraTarget:{...fitted.target},
        cameraFramingLimited:fitted.limited,cameraFramingDistance:framingDistance,cameraFocusOffset:{...fitted.focusOffset},cameraOcclusionSamples,
        cameraShot:shotKey,cameraCutaways,cameraBearing,cameraSolverCandidates:wanted.searchEvaluations,cameraPredictionCandidates:wanted.anticipationEvaluations,
        cameraCurrentRayTests:currentRayTests,cameraAnticipatedRayTests:anticipatedRayTests,cameraAnticipatedEvaluated:anticipatedSamples.length>0,cameraSupportEvaluated:supportSamples.length>0,
        world:world.diagnostics(),rigBatches:explorer.batchStats,cameraMode,cameraPitch,clearanceLimited,
        cameraSightlineMethod:concealed?'connected-hidden-face-v4':'connected-body-action-v4',
        cameraCueCounts:coverageGroups.map(samples=>samples.length),
        explorerStructuralSightlineBlocked:cameraOcclusionSamples[0]>0,contextLost:false};
  }
  function setSettings(value){settings={...settings,...value};renderer.toneMappingExposure=settings.highContrast?1.24:1.10;}
  function setCameraMode(value){cameraMode=['follow','overview','detail'].includes(value)?value:'follow';}
  function contextLost(event){event.preventDefault();lost=true;onStatus?.('recovering');}
  function contextRestored(){lost=false;lastNow=0;first=true;onStatus?.('ready');}
  canvas.addEventListener('webglcontextlost',contextLost);canvas.addEventListener('webglcontextrestored',contextRestored);
  canvas.dataset.renderer='webgl';resize();
  function dispose(){
    if(disposed)return;disposed=true;
    canvas.removeEventListener('webglcontextlost',contextLost);canvas.removeEventListener('webglcontextrestored',contextRestored);
    explorer.dispose();for(const entry of wardens.values())removeWarden(entry);wardens.clear();world.dispose();
    contactGeometry.dispose();contactMaterial.dispose();contactTexture.dispose();moteGeometry.dispose();moteMaterial.dispose();
    veilGeometry.dispose();veilMaterial.dispose();veilScene.clear();checkpoint.reset();checkpointFrame=null;
    moon.shadow.map?.dispose();renderer.dispose();scene.clear();frameTimes.length=0;frame=null;previous=null;
  }
  return {update,render,resize,setSettings,setCameraMode,dispose,presentation:()=>presentation};
}
