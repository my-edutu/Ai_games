import * as THREE from './vendor/three.module.js';
import {createExplorer,createWarden} from './characters.js';
import {createAdventureWorld,cellPosition,groundHeight,CELL_SIZE} from './adventure-world.js';
import {witnessedMotionPath,sampleWitnessedPath,visibleGuardianMode} from './adventure-motion.mjs';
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
  const scene=new THREE.Scene();
  scene.background=new THREE.Color('#091b25');
  scene.fog=new THREE.FogExp2('#102a33',.020);
  const camera=new THREE.PerspectiveCamera(42,1,.15,180);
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
      &&['read','tune','recover'].includes(value.snapshot.adventure.activity.kind));
  let lastNow=0,time=0,motionStart=0,motionDuration=.9,points=[],heading=0,frames=0,cameraMode='follow';
  let size={width:1,height:1},first=true,actionAge=99,lastActionTick=-1,lastActionKind='travel',runToken='';
  let relocated=false,cameraDistance=1,stanceX=0,stanceZ=0,continuingTune=false;
  const target=new THREE.Vector3(),desiredTarget=new THREE.Vector3(),desiredCamera=new THREE.Vector3();
  const pose=new THREE.Vector3(),lastPose=new THREE.Vector3(),look=new THREE.Vector3(),lampPosition=new THREE.Vector3();
  const handTarget=new THREE.Vector3(),objectFocus=new THREE.Vector3();
  const sightline=new THREE.Vector3(),cameraCandidate=new THREE.Vector3();
  const cameraHorizontal=Math.hypot(7,12.2),cameraRadius=Math.hypot(cameraHorizontal,8.2),basePitch=Math.atan2(8.2,cameraHorizontal),maxPitch=1.13;
  let cameraPitch=basePitch,clearanceLimited=false;
  const bounds=new THREE.Box3(),pieceBounds=new THREE.Box3(),projected=new THREE.Vector3();
  const frameTimes=[];let percentiles={},renderCpuMs=0,drawCpuMs=0;
  function point(cell,snapshot){const p=cellPosition(cell,snapshot.width,snapshot.height);return {x:p.x,y:groundHeight(cell,snapshot),z:p.z};}
  function newWarden(threat,snapshot){
    const model=batchArticulatedRig(createWarden({balanced}));model.group.scale.setScalar(1.02);scene.add(model.group);
    const p=point(threat.cell,snapshot);model.group.position.set(p.x,p.y,p.z);
    const shadow=new THREE.Mesh(contactGeometry,contactMaterial);shadow.rotation.x=-Math.PI/2;shadow.scale.set(2.8,2.6,1);scene.add(shadow);
    return {model,shadow,cell:threat.cell,from:{...p},to:{...p},start:time,heading:0,threat,active:true};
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
      stanceX=0;stanceZ=0;cameraPitch=basePitch;
      for(const entry of wardens.values())removeWarden(entry);wardens.clear();
    }
    if(!previous||previous.tick!==s.tick||reset){
      continuingTune=!!previous&&previous.currentCell===s.currentCell
        &&previous.adventure?.activity?.kind==='tune'&&s.adventure?.activity?.kind==='tune';
      const route=witnessedMotionPath(previous,s);
      points=route.map(cell=>point(cell,s));
      relocated=!!previous&&route.length===1&&previous.currentCell!==s.currentCell;
      motionStart=time;
      motionDuration=clamp((value.stepDurationMs??1100)/1000,.2,3);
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
  function physicalFrame(root){
    if(root.userData.physicalRigParts){
      root.updateMatrixWorld(true);bounds.makeEmpty();
      for(const part of root.userData.physicalRigParts){
        if(!visibleRigPart(part,root))continue;
        if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();
        pieceBounds.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld);bounds.union(pieceBounds);
      }
    }else bounds.setFromObject(root);
    let left=1,right=-1,top=-1,bottom=1;
    for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
      projected.set(x,y,z).project(camera);left=Math.min(left,projected.x);right=Math.max(right,projected.x);top=Math.max(top,projected.y);bottom=Math.min(bottom,projected.y);
    }
    return {left,right,top,bottom,inFrame:left>=-.96&&right<=.96&&top<=.93&&bottom>=-.80};
  }
  function bodyOccluded(eye,body){
    // Three torso samples make a doorway post a real obstruction, while the
    // cover plants still conceal Pip naturally. This reads public geometry.
    for(const side of [-.24,0,.24]){
      sightline.set(body.x+side*12.2/cameraHorizontal,body.y+.95,body.z-side*7/cameraHorizontal);
      if(world.viewBlocked(eye,sightline))return true;
    }
    return false;
  }
  function cameraAtPitch(out,pitch,distance,recoveryLift=0){
    const horizontal=Math.cos(pitch)*cameraRadius*distance;
    return out.set(target.x+7/cameraHorizontal*horizontal,target.y+Math.sin(pitch)*cameraRadius*distance+recoveryLift,
      target.z+12.2/cameraHorizontal*horizontal);
  }
  function render(now){
    if(disposed||lost)return;
    const cpuStart=performance.now();
    const wall=lastNow?Math.max(0,(now-lastNow)/1000):1/60;lastNow=now;
    const dt=Math.min(.07,wall);time+=wall;actionAge+=wall;
    // An approach must be drawn at its endpoint before a read/turn can replace
    // it. Elapsed wall time alone does not prove that the arrival was presented.
    // Start a new beat after advancing this clock, so a preceding slow frame
    // cannot consume the new interaction or recovery before its first image.
    const complete=renderedProgress>=1&&presentedFrames>=(significant||relocated?5:1)
      &&!presentation?.status?.readingPending&&!presentation?.status?.bridgePending;
    if(pending.length&&(!frame||complete))applyFrame(pending.shift());
    if(!frame?.snapshot)return;
    const presentationDelta=Math.min(1,wall);
    frameTimes.push(wall*1000);if(frameTimes.length>1800)frameTimes.shift();
    const s=frame.snapshot,action=s.adventure?.activity;
    const progress=settings.reducedMotion?1:clamp((time-motionStart)/motionDuration,0,1);
    const beatPhase=Math.min(progress,presentedFrames/4);
    const sampled=sampleWitnessedPath(points,progress);
    lastPose.copy(pose);pose.set(sampled.x,sampled.y,sampled.z);
    const routeDisplacement=points.length>1?Math.hypot(pose.x-lastPose.x,pose.z-lastPose.z):0;
    const approaching=points.length>1&&progress<1;
    if(routeDisplacement>.00005)heading=sampled.heading;
    const guardian=visibleGuardianMode(s),danger=guardian?.mode==='pursue'?1:guardian?.mode==='investigate'?.65:guardian?.mode==='search'?.45:0;
    const interaction=significant&&['read','tune'].includes(lastActionKind)&&!approaching;
    const activeObject=interaction?(s.adventure?.dials??[]).find(d=>d.cell===s.currentCell)
      ??(s.adventure?.inscriptions??[]).find(d=>d.cell===s.currentCell):null;
    let interactionPose=null,settled=false;const oldStanceX=stanceX,oldStanceZ=stanceZ;
    if(activeObject){
      const tuning=lastActionKind==='tune',opening=!tuning&&beatPhase<.48;
      const goalX=tuning?.52:opening?-1.0:.38,goalZ=tuning?-.19:opening?-.35:-.24;
      heading=tuning||opening?Math.PI:Math.atan2(-.87-goalX,-.72-goalZ);
      stanceX=damp(stanceX,goalX,tuning?9:6,presentationDelta);stanceZ=damp(stanceZ,goalZ,tuning?9:6,presentationDelta);
      settled=Math.hypot(stanceX-goalX,stanceZ-goalZ)<.07;
      if(settled)interactionPose={kind:lastActionKind,phase:beatPhase,hold:continuingTune};
    }else{stanceX=damp(stanceX,0,12,presentationDelta);stanceZ=damp(stanceZ,0,12,presentationDelta);}
    // Animate the actual prop before solving the connected arm against its
    // moving handle. A previous-frame target would leave one frame of sliding.
    world.animate(time,presentationDelta,{...settings,
      holdBridge:interaction&&lastActionKind==='tune'&&(!settled||beatPhase<.86),activeMechanism:interaction&&activeObject
      ?{cell:s.currentCell,phase:settled?beatPhase:0}:null});
    if(interactionPose&&(lastActionKind==='tune'||beatPhase<.48)&&world.interactionAnchor(s.currentCell,handTarget))
      interactionPose.target=handTarget;
    pose.x+=stanceX;pose.z+=stanceZ;
    const destination=points.at(-1);
    // Authority may finish a step before its visible approach has arrived.
    // All result cues use the same physical arrival, including the intent line.
    const resultPending=!!s.result&&points.length>1&&(progress<1||Math.hypot(pose.x-destination.x,pose.z-destination.z)>.05);
    const shownResult=resultPending?null:s.result;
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
      presentationDelta,travelDistance:moving?displacement:0,recovery:recovering?{phase:beatPhase}:null,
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
      const search=threat.mode==='search';
      const h=walking?entry.heading:threat.mode==='pursue'?looking:search?entry.heading+Math.sin(time*1.3)*.55:entry.heading;
      entry.model.update({time,delta:dt,moving:walking,heading:h,danger:threat.mode==='pursue'?1:.3,
        presentationDelta,travelDistance:travelled,
        attentionHeading:threat.mode==='pursue'?looking:undefined,attentionStrength:threat.mode==='pursue'?.65:0,
        reducedMotion:settings.reducedMotion,result:shownResult,lanternParried:threat.lanternParried===true});
      entry.shadow.position.copy(entry.model.group.position);entry.shadow.position.y+=.025;
    }
    const aspect=camera.aspect,portrait=aspect<.8;
    desiredTarget.copy(pose);desiredTarget.y+=portrait?.22:.55;
    // Anticipation uses only already observed movement, never the hidden exit.
    if(moving&&!interaction){desiredTarget.x+=Math.sin(heading)*.75;desiredTarget.z+=Math.cos(heading)*.75;}
    const encounter=!recovering&&guardian&&wardens.get(guardian.id)?.active&&threatPosition
      &&Math.hypot(threatPosition.x-pose.x,threatPosition.z-pose.z)<CELL_SIZE*(danger>.3?3:2);
    if(encounter){
      desiredTarget.x=THREE.MathUtils.lerp(desiredTarget.x,threatPosition.x,portrait?.4:.3);
      desiredTarget.z=THREE.MathUtils.lerp(desiredTarget.z,threatPosition.z,portrait?.4:.3);
    }
    const prop=interaction&&activeObject?world.interactionObject(s.currentCell):null;
    if(prop){prop.getWorldPosition(objectFocus);objectFocus.y+=.9;desiredTarget.lerp(objectFocus,.32);}
    let distance=cameraMode==='detail'?.75:cameraMode==='overview'?1.7:1;
    if(portrait)distance*=1.08;
    if(interaction)distance*=.91;
    if(shownResult?.reason==='escape')distance*=1.12;
    cameraDistance=damp(cameraDistance,distance,1.3,presentationDelta);
    if(first){target.copy(desiredTarget);cameraDistance=distance;}
    else target.lerp(desiredTarget,1-Math.exp(-(settings.reducedMotion?10:2.5)*presentationDelta));
    // Rise over disclosed construction without orbiting or shrinking the
    // protagonist. The upcoming point belongs to the route already witnessed
    // in this public frame, so this cannot anticipate an undiscovered exit.
    const upcoming=approaching?sampleWitnessedPath(points,Math.min(1,progress+.75/motionDuration)):null;
    const recoveryLift=recovering?4*(1-.5*beatPhase):0;
    let requiredPitch=basePitch;
    for(let step=0;step<=10;step++){
      requiredPitch=basePitch+(maxPitch-basePitch)*step/10;
      cameraAtPitch(cameraCandidate,requiredPitch,cameraDistance,recoveryLift);
      if(!bodyOccluded(cameraCandidate,pose)&&(!upcoming||!bodyOccluded(cameraCandidate,upcoming))
        &&(!encounter||!bodyOccluded(cameraCandidate,threatPosition)))break;
    }
    cameraPitch=first||settings.reducedMotion?requiredPitch:damp(cameraPitch,requiredPitch,requiredPitch>cameraPitch?5:.9,presentationDelta);
    cameraAtPitch(desiredCamera,cameraPitch,cameraDistance,recoveryLift);
    if(first||settings.reducedMotion)camera.position.copy(desiredCamera);
    else camera.position.lerp(desiredCamera,1-Math.exp(-3*presentationDelta));
    camera.lookAt(target);camera.updateMatrixWorld(true);
    // Fixed bearing is preserved during emergency fit; no orbit or unexplained cut.
    let heroBounds=physicalFrame(explorer.group),encounterBounds=encounter?physicalFrame(wardens.get(guardian.id).model.group):null,
      propBounds=prop?physicalFrame(prop):null;
    for(let fit=0;fit<12&&(!heroBounds.inFrame||(encounterBounds&&!encounterBounds.inFrame)||(propBounds&&!propBounds.inFrame));fit++){
      camera.position.sub(target).multiplyScalar(1.08).add(target);camera.lookAt(target);camera.updateMatrixWorld(true);
      heroBounds=physicalFrame(explorer.group);encounterBounds=encounter?physicalFrame(wardens.get(guardian.id).model.group):null;propBounds=prop?physicalFrame(prop):null;
    }
    // A slow renderer must not spend several presented images catching up to
    // a blocked sightline. Clear the current body before drawing, keeping the
    // bearing and fitted camera radius; anticipation normally avoids this step.
    clearanceLimited=false;
    if(bodyOccluded(camera.position,pose)){
      const fittedDistance=camera.position.distanceTo(target)/cameraRadius;
      let clear=false;
      for(let step=0;step<=10;step++){
        const pitch=basePitch+(maxPitch-basePitch)*step/10;
        cameraAtPitch(cameraCandidate,pitch,fittedDistance,recoveryLift);
        if(bodyOccluded(cameraCandidate,pose))continue;
        camera.position.copy(cameraCandidate);cameraPitch=Math.max(cameraPitch,pitch);clear=true;break;
      }
      clearanceLimited=!clear;
      camera.lookAt(target);camera.updateMatrixWorld(true);
      heroBounds=physicalFrame(explorer.group);encounterBounds=encounter?physicalFrame(wardens.get(guardian.id).model.group):null;
    }
    moon.position.set(pose.x-17,26,pose.z-13);moon.target.position.set(pose.x,0,pose.z);
    if(!settings.reducedMotion)motes.position.y=Math.sin(time*.2)*.12;
    canvas.style.opacity=relocated||recovering?String(.48+.52*beatPhase):'1';
    const drawStart=performance.now();renderer.render(scene,camera);drawCpuMs=performance.now()-drawStart;
    frames++;presentedFrames++;renderedProgress=progress;first=false;renderCpuMs=performance.now()-cpuStart;
    presentation={frame,status:{runToken:s.runToken,frameId:frames,moving,interaction:!!interactionPose,
      interactionKind:interactionPose?.kind??null,interactionPhase:interactionPose?.phase??null,
      readingPending:interaction&&lastActionKind==='read'&&(beatPhase<.90||!settled),
      tuningPending:interaction&&lastActionKind==='tune'&&(beatPhase<.86||!settled),bridgePending:world.bridgePending(),recovering,
      covered:s.adventure?.hidden===true&&!moving,resultPending,relocated,
      travelDistance:relocated?0:displacement,
      explorerPosition:{x:pose.x,y:pose.y,z:pose.z},
      cameraPosition:{x:camera.position.x,y:camera.position.y,z:camera.position.z},
      cameraTarget:{x:target.x,y:target.y,z:target.z},
      cameraRight:{x:camera.matrixWorld.elements[0],z:camera.matrixWorld.elements[2]},
      guardians:[...wardens.entries()].filter(([,entry])=>entry.active).map(([id,entry])=>({id,cell:entry.cell,visible:true,
        position:{x:entry.model.group.position.x,y:entry.model.group.position.y,z:entry.model.group.position.z},
        inFrame:physicalFrame(entry.model.group).inFrame,mode:entry.threat.mode,
        lanternParried:entry.threat.lanternParried===true,travelDistance:entry.displayTravelDistance??0}))}};
    if(frames%15===0){
      const sorted=frameTimes.slice().sort((a,b)=>a-b),pct=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]??0;
      percentiles={p50:pct(.5),p95:pct(.95),p99:pct(.99),sampleCount:sorted.length};
    }
      window.__MAZE_3D__={renderer:'webgl',edition:'tideglass-adventure',frames,softwareRenderer:software,device,
        renderedTick:s.tick,renderedRunToken:s.runToken,renderCpuMs,drawCpuMs,lightingProfile:'physical',pixelRatio:renderer.getPixelRatio(),
        queuedPresentationFrames:pending.length,droppedPresentationFrames:droppedFrames,significantBeat:significant?lastActionKind:null,
        presentationProgress:progress,interactionPhase:interactionPose?.phase??null,recoveryPhase:recovering?beatPhase:null,
        presentedFrames,explorerHeading:heading,explorerMoving:moving,explorerTravelDistance:displacement,
        width:size.width,height:size.height,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
        geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,
        frameMs:percentiles,
        explorerPosition:{x:pose.x,y:pose.y,z:pose.z},explorerPhysicalBounds:heroBounds,explorerModelFullyInFrame:heroBounds.inFrame,
        wardensInFrame:[...wardens.values()].filter(entry=>entry.active).length,
        guardianPhysicalBounds:[...wardens.values()].filter(entry=>entry.active).map(entry=>physicalFrame(entry.model.group)),
        world:world.diagnostics(),rigBatches:explorer.batchStats,cameraMode,cameraPitch,clearanceLimited,
        explorerStructuralSightlineBlocked:bodyOccluded(camera.position,pose),contextLost:false};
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
    moon.shadow.map?.dispose();renderer.dispose();scene.clear();frameTimes.length=0;frame=null;previous=null;
  }
  return {update,render,resize,setSettings,setCameraMode,dispose,presentation:()=>presentation};
}
