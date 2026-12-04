// Presentation-only obstruction solver for cinematic 3D cameras. No gameplay state changes.
export function clearCamera(focus,desired,buildings){
  // On phone screens, keep the near squad visible behind actual city roofs.
  // This presentation-only eyeline adjustment never touches simulation state.
  if(typeof window!=='undefined'&&window.innerWidth<=740){
    const candidate=composeMobileDirectorEye(focus,desired,buildings);
    if(candidate.blockers<candidate.baselineBlockers)desired=candidate.eye;
  }
  const dx=desired[0]-focus[0],dy=desired[1]-focus[1],dz=desired[2]-focus[2];
  const span=Math.hypot(dx,dy,dz);
  if(!Number.isFinite(span)||span<0.01)return desired;
  const minSpan=.9,steps=40;
  let first=1;
  for(const b of buildings){
    if(!b.roofVisible)continue;
    const halfW=b.w*.5+.25,halfH=b.h*.5+.25;
    // A near-camera hero can be standing in a building's footprint. Don't snap for that structure.
    if(Math.abs(focus[0]-b.x)<halfW&&Math.abs(focus[2]-b.y)<halfH)continue;
    const top=b.kind==='safehouse'?5.55:2.7+b.floors*1.25+.5;
    // Sample along focal ray from hero to camera; choose the nearest actual occluder.
    for(let i=3;i<steps;i++){
      const t=i/steps;
      if(t>=first)break;
      const x=focus[0]+dx*t,y=focus[1]+dy*t,z=focus[2]+dz*t;
      if(y<top+.55&&Math.abs(x-b.x)<halfW&&Math.abs(z-b.y)<halfH){
        first=t;break;
      }
    }
  }
  if(first>=1)return desired;
  const clamped=Math.min(1,Math.max(minSpan/span,first-.085));
  return[
    focus[0]+dx*clamped,
    focus[1]+dy*clamped+Math.min(2.2,(1-clamped)*2.5),
    focus[2]+dz*clamped,
  ];
}


/**
 * Keep a living, nearby squad member inside narrow mobile director shots.
 * This only changes the presentation target; the authoritative simulation
 * and the actual director decision remain untouched.
 */
export function anchorMobileAction(focus,survivors,{radius=28,blend=.9}={}){
  if(!focus||!Number.isFinite(focus.x)||!Number.isFinite(focus.y))return focus;
  let nearest=null,nearestDistance=Infinity;
  for(const survivor of survivors){
    if(!survivor?.alive||!Number.isFinite(survivor.x)||!Number.isFinite(survivor.y))continue;
    const distance=Math.hypot(survivor.x-focus.x,survivor.y-focus.y);
    if(distance<nearestDistance){nearest=survivor;nearestDistance=distance;}
  }
  if(!nearest||nearestDistance>radius)return focus;
  const weight=Math.max(0,Math.min(1,blend));
  return {x:focus.x+(nearest.x-focus.x)*weight,
    y:focus.y+(nearest.y-focus.y)*weight};
}

/** Deterministic, presentation-only roof obstruction count on camera ray. */
export function cameraRoofOccluders(focus,eye,buildings){
  if(!focus?.every(Number.isFinite)||!eye?.every(Number.isFinite))return Infinity;
  let blocked=0,dx=eye[0]-focus[0],dz=eye[2]-focus[2];
  for(const b of buildings){
    if(!b.roofVisible||!Number.isFinite(b.x)||!Number.isFinite(b.y))continue;
    const hw=b.w*.5+.08,hh=b.h*.5+.08;
    if(Math.abs(focus[0]-b.x)<b.w*.5-.03&&Math.abs(focus[2]-b.y)<b.h*.5-.03)continue;
    let enter=.005,exit=.998,miss=false;
    for(const [o,d,c,h] of [[focus[0],dx,b.x,hw],[focus[2],dz,b.y,hh]]){
      if(Math.abs(d)<1e-6){if(Math.abs(o-c)>h)miss=true;continue;}
      const t0=(c-h-o)/d,t1=(c+h-o)/d;
      enter=Math.max(enter,Math.min(t0,t1));exit=Math.min(exit,Math.max(t0,t1));
    }
    if(miss||enter>exit)continue;
    const roof=b.kind==='safehouse'?5.55:2.7+b.floors*1.25+1.18;
    if(focus[1]+(eye[1]-focus[1])*enter<roof+.6)blocked++;
  }
  return blocked;
}
/** Loop 49: alternate bounded mobile director sightlines; no simulation writes. */
export function composeMobileDirectorEye(focus,desired,buildings){
  const baseline=cameraRoofOccluders(focus,desired,buildings);
  let best={eye:[...desired],baselineBlockers:baseline,blockers:baseline,yawOffset:0,lift:0};
  if(!Number.isFinite(baseline)||baseline===0)return best;
  const dx=desired[0]-focus[0],dz=desired[2]-focus[2];
  let score=baseline*20;
  for(const yaw of [0,-.4,.4,-.8,.8,-1.2,1.2]){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(const lift of [0,3.5,7]){
      const eye=[focus[0]+dx*c-dz*s,desired[1]+lift,focus[2]+dx*s+dz*c];
      const blockers=cameraRoofOccluders(focus,eye,buildings);
      const candidate=blockers*20+Math.abs(yaw)*1.6+lift*.12;
      if(candidate<score-1e-6){score=candidate;best={eye,baselineBlockers:baseline,blockers,yawOffset:yaw,lift};}
    }
  }
  return best;
}

// Desktop action shot scale; camera presentation only, never simulation state.
export function desktopDirectorActionRange(mode,baseline,{width,height}={}){
  if(!Number.isFinite(baseline)||baseline<=0)return baseline;
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<1024||height<600)return baseline;
  const close={squad:15.8,defense:17.2,'survivor-follow':14.5,rescue:14.2,scavenge:16.4,interior:14.5}[mode];
  return Number.isFinite(close)?Math.max(12,Math.min(baseline,close)):baseline;
}

/** Stable outdoor sightline selection plus a camera that fits the actual room. */
export function cameraVolumeOccluders(focus,eye,volumes=[]){
  return volumes.reduce((count,box)=>{
    let enter=.035,exit=.995;
    for(let axis=0;axis<3;axis++){
      const delta=eye[axis]-focus[axis];
      if(Math.abs(delta)<1e-7){if(focus[axis]<box.min[axis]||focus[axis]>box.max[axis])return count;continue;}
      const a=(box.min[axis]-focus[axis])/delta,b=(box.max[axis]-focus[axis])/delta;
      enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
      if(enter>exit)return count;
    }
    return count+1;
  },0);
}
export function createSceneCamera(){
  let yaw=0,lift=0,distanceScale=1,clearSeconds=0;
  const rotate=(focus,desired,angle,height,scale=1)=>{
    const dx=(desired[0]-focus[0])*scale,dz=(desired[2]-focus[2])*scale,c=Math.cos(angle),s=Math.sin(angle);
    return [focus[0]+dx*c-dz*s,focus[1]+(desired[1]-focus[1])*Math.max(.55,scale)+height,focus[2]+dx*s+dz*c];
  };
  return {reset(){yaw=0;lift=0;distanceScale=1;clearSeconds=0;},solve(focus,desired,buildings,{dt=1/60,roomId=null,volumes=[]}={}){
    const room=buildings.find(b=>b.id===roomId&&b.kind!=='safehouse');
    if(room){
      const margin=.38,halfX=room.w*.5-margin,halfZ=room.h*.5-margin;
      const radius=Math.min(2.8,Math.max(1.5,Math.min(room.w,room.h)*.44));
      const dx=desired[0]-focus[0],dz=desired[2]-focus[2],base=Math.atan2(dz,dx);
      let best=null,bestScore=Infinity;
      for(const turn of [0,-.45,.45,-.9,.9,-1.4,1.4,-2,2,Math.PI]){
        const angle=base+turn;
        const eye=[Math.max(room.x-halfX,Math.min(room.x+halfX,focus[0]+Math.cos(angle)*radius)),
          Math.max(1.85,Math.min(2.35,desired[1])),
          Math.max(room.y-halfZ,Math.min(room.y+halfZ,focus[2]+Math.sin(angle)*radius))];
        const span=Math.hypot(eye[0]-focus[0],eye[2]-focus[2]);
        const score=Math.max(0,1.6-span)*12+Math.abs(turn)*.6;
        if(score<bestScore){best=eye;bestScore=score;}
      }
      return best;
    }
    // The refuge is open-sided. Other room walls remain physical when their roofs are hidden.
    const opaque=buildings.filter(b=>b.kind!=='safehouse').map(b=>({...b,roofVisible:true}));
    const blockersAt=eye=>{
      const dx=eye[0]-focus[0],dz=eye[2]-focus[2],length=Math.hypot(dx,dz)||1;
      // Torso and both shoulders must remain visible. A single center ray can
      // be clear while half the followed person disappears behind a corner.
      let total=0;
      for(const side of [-.24,0,.24]){
        const point=[focus[0]+dz/length*side,focus[1],focus[2]-dx/length*side];
        total+=cameraRoofOccluders(point,eye,opaque)+cameraVolumeOccluders(point,eye,volumes);
      }
      return total;
    };
    const original=blockersAt(desired);
    clearSeconds=original===0?clearSeconds+dt:0;
    let current=rotate(focus,desired,yaw,lift,distanceScale);
    if(blockersAt(current)>0){
      let best={yaw,lift,distanceScale,score:Infinity};
      const base=Math.atan2(desired[2]-focus[2],desired[0]-focus[0]);
      const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
      // The district's narrow passages run along building axes. Exact axial
      // candidates can see down an 0.8m alley that coarse yaw steps all miss.
      const axial=[0,Math.PI/2,Math.PI,-Math.PI/2].map(angle=>wrap(angle-base));
      const angles=[yaw,0,...axial,-.4,.4,-.8,.8,-1.2,1.2,-1.7,1.7,-2.3,2.3,Math.PI];
      for(const scale of [1,.70,.45])for(const angle of angles)for(const height of [0,1.0]){
        const eye=rotate(focus,desired,angle,height,scale),blockers=blockersAt(eye);
        const score=blockers*80+Math.abs(wrap(angle-yaw))*1.4+Math.abs(angle)*.12+height*.7+(1-scale)*3;
        if(score<best.score)best={yaw:angle,lift:height,distanceScale:scale,score};
      }
      // A clear alternate sightline takes precedence over flying into a wall.
      yaw=best.yaw;lift=best.lift;distanceScale=best.distanceScale;clearSeconds=0;current=rotate(focus,desired,yaw,lift,distanceScale);
    }else if(clearSeconds>3){
      const nextYaw=yaw*(1-Math.min(1,dt*.65)),nextLift=lift*(1-Math.min(1,dt*.65));
      const nextScale=distanceScale+(1-distanceScale)*Math.min(1,dt*.65);
      const next=rotate(focus,desired,nextYaw,nextLift,nextScale);
      if(blockersAt(next)===0){yaw=nextYaw;lift=nextLift;distanceScale=nextScale;current=next;}
    }
    return current;
  }};
}
