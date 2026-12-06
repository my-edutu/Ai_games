/** Cosmetic movement consumes witnessed legal travel, never a private route. */
export function witnessedMotionPath(previous, current) {
  if (!current || !Number.isSafeInteger(current.currentCell)) return [];
  const end = current.currentCell;
  if (!previous || previous.runToken !== current.runToken || previous.currentCell === end)
    return [end];
  if ((current.adventure?.recoveries ?? 0) > (previous.adventure?.recoveries ?? 0)) return [end];
  const known = new Map(current.cells.map(cell => [cell.cell, cell]));
  const open = (a,b) => {
    if (!known.get(a)?.neighbors?.includes(b) || !known.get(b)?.neighbors?.includes(a)) return false;
    return !current.doors.some(door => !door.open && ((door.a===a&&door.b===b)||(door.a===b&&door.b===a)));
  };
  const route = current.travelledRoute ?? [];
  // Use the newest contiguous occurrence consistent with the elapsed public ticks.
  const delta = Math.max(1,current.tick-previous.tick);
  for (let i=route.length-2;i>=Math.max(0,route.length-1-delta);i--) {
    if (route[i]!==previous.currentCell) continue;
    const path=route.slice(i);
    if (path.at(-1)===end && path.every((cell,index)=>index===0||open(path[index-1],cell))) return path;
  }
  if (open(previous.currentCell,end)) return [previous.currentCell,end];
  // A checkpoint relocation or lost packet must not turn into travel through a wall.
  return [end];
}

export function sampleWitnessedPath(points, progress) {
  if (!points.length) return {x:0,y:0,z:0,heading:0,moving:false};
  if (points.length===1) return {...points[0],heading:0,moving:false};
  const phase=Math.max(0,Math.min(1,progress))*(points.length-1);
  const index=Math.min(points.length-2,Math.floor(phase));
  const a=points[index],b=points[index+1],t=phase-index;
  return {x:a.x+(b.x-a.x)*t,y:(a.y??0)+((b.y??0)-(a.y??0))*t,z:a.z+(b.z-a.z)*t,
    heading:Math.atan2(b.x-a.x,b.z-a.z),moving:progress<1};
}

/** A one-cell public push shares the actual trolley's movement fraction.
 * The first part is a small stance approach within Pip's occupied cell; it
 * starts at the displayed root, including any previous interaction offset.
 * Nothing here chooses a path, moves a load, or changes simulation state.
 */
export function ballastPushPose({from,to,start,phase,progress,cellSize=3.2}) {
  const dx=to?.x-from?.x,dz=to?.z-from?.z,length=Math.hypot(dx,dz);
  if(!from||!to||!start||!Number.isFinite(dx+dz+start.x+start.z+phase+progress)
    ||Math.abs(length-cellSize)>1e-5||(Math.abs(dx)>1e-5&&Math.abs(dz)>1e-5)
    ||progress<0||progress>1)throw new Error('Invalid witnessed ballast displacement');
  const x=dx/length,z=dz/length,t=Math.max(0,Math.min(1,phase/.22)),approach=t*t*(3-2*t);
  const goalX=from.x-x*1.65,goalZ=from.z-z*1.65;
  return{x:start.x+(goalX-start.x)*approach+dx*progress,
    y:from.y??0,z:start.z+(goalZ-start.z)*approach+dz*progress,
    heading:Math.atan2(x,z),approaching:phase<.22};
}

export function visibleGuardianMode(snapshot) {
  const visible=new Set(snapshot?.visibleCells??[]);
  const priorities={pursue:4,pursuit:4,investigate:3,search:2,patrol:1};
  return (snapshot?.threats??[]).filter(t=>visible.has(t.cell))
    .sort((a,b)=>(priorities[b.mode]??0)-(priorities[a.mode]??0))[0]??null;
}

export function isCheckpointRecovery(previous,current) {
  return !!previous&&!!current&&previous.runToken===current.runToken
    &&(current.adventure?.recoveries??0)>(previous.adventure?.recoveries??0);
}

/** A presentation-only cut between two confirmed places, never invented travel.
 * Both sides of the relocation require an actual opaque draw. Even a very slow
 * frame or a resumed tab cannot consume those two observable boundaries.
 */
export function createCheckpointTransition({outSeconds=.42,inSeconds=.62}={}) {
  if(!(outSeconds>0&&Number.isFinite(outSeconds)&&inSeconds>0&&Number.isFinite(inSeconds)))
    throw new Error('Invalid checkpoint fade duration');
  let phase='clear',elapsed=0,oldDrawn=false,newDrawn=false;
  const ease=value=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
  return {
    get phase(){return phase;},
    get opacity(){return phase==='clear'?0:phase==='out'?ease(elapsed/outSeconds):phase==='hold'?1:1-ease(elapsed/inSeconds);},
    get canSwap(){return phase==='hold'&&oldDrawn;},
    begin(){if(phase!=='clear')return false;phase='out';elapsed=0;oldDrawn=false;newDrawn=false;return true;},
    advance(delta){
      if(!Number.isFinite(delta)||delta<0)throw new Error('Invalid checkpoint delta');
      if(phase==='out'){elapsed+=delta;if(elapsed>=outSeconds){phase='hold';elapsed=0;}}
      else if(phase==='in'&&newDrawn){elapsed+=delta;if(elapsed>=inSeconds){phase='clear';elapsed=0;}}
    },
    swapped(){
      if(phase!=='hold'||!oldDrawn)throw new Error('Checkpoint relocation requires an opaque draw');
      phase='in';elapsed=0;newDrawn=false;
    },
    drawn(){if(phase==='hold')oldDrawn=true;else if(phase==='in')newDrawn=true;},
    reset(){phase='clear';elapsed=0;oldDrawn=false;newDrawn=false;}
  };
}

/** Fit complete already-rendered bodies at a fixed bearing and elevation.
 * The solve has no map, agent intent, undisclosed position or rule input.
 * Its result is still subject to the world's separate structural sightlines.
 */
export function fitObservedCamera({target,bounds,aspect,pitch,minDistance,maxDistance=96,
  verticalFov=42,bearing={x:7,z:12.2},safe={left:-.94,right:.94,bottom:-.76,top:.88}}) {
  if(!(aspect>0&&Number.isFinite(aspect)&&Number.isFinite(pitch)&&minDistance>0&&maxDistance>=minDistance))
    throw new Error('Invalid observed camera geometry');
  const length=Math.hypot(bearing.x,bearing.z),bx=bearing.x/length,bz=bearing.z/length,
    c=Math.cos(pitch),s=Math.sin(pitch),tanY=Math.tan(verticalFov*Math.PI/360),tanX=tanY*aspect;
  if(!(length>0&&tanY>0&&safe.left<0&&safe.right>0&&safe.bottom<0&&safe.top>0))
    throw new Error('Invalid observed camera projection');
  let requiredDistance=minDistance;
  for(const box of bounds){
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
      const dx=x-target.x,dy=y-target.y,dz=z-target.z;
      if(!Number.isFinite(dx+dy+dz))throw new Error('Invalid observed body bounds');
      const horizontal=dx*bz-dz*bx,vertical=-dx*bx*s+dy*c-dz*bz*s,
        towardEye=dx*bx*c+dy*s+dz*bz*c;
      requiredDistance=Math.max(requiredDistance,towardEye+.25,
        towardEye+Math.abs(horizontal)/(tanX*(horizontal<0?-safe.left:safe.right))+.001,
        towardEye+Math.abs(vertical)/(tanY*(vertical<0?-safe.bottom:safe.top))+.001);
    }
  }
  const distance=Math.min(maxDistance,requiredDistance);
  return{distance,requiredDistance,limited:requiredDistance>maxDistance,
    position:{x:target.x+bx*c*distance,y:target.y+s*distance,z:target.z+bz*c*distance}};
}

/** Prefer the clearest actual body samples, then the lowest useful elevation.
 * Occlusion counts are ordered by subject importance, not added into a score
 * that could sacrifice the explorer for a sufficiently large crowd.
 */
export function chooseClearObservedCamera({fromPitch,toPitch,occlusionAt,focusOffsets=[{x:0,z:0}],...projection}) {
  if(!Number.isFinite(fromPitch)||!Number.isFinite(toPitch)||fromPitch>toPitch||typeof occlusionAt!=='function')
    throw new Error('Invalid observed clearance search');
  if(!Array.isArray(focusOffsets)||!focusOffsets.length||focusOffsets.length>7
    ||focusOffsets.some(offset=>!Number.isFinite(offset.x+offset.z)||Math.hypot(offset.x,offset.z)>1.25))
    throw new Error('Invalid observed focus offset');
  let best=null;
  const less=(a,b)=>{for(let i=0;i<a.length;i++){if(a[i]!==b[i])return a[i]<b[i];}return false;};
  for(let step=0;step<=12;step++){
    const pitch=fromPitch+(toPitch-fromPitch)*step/12;
    for(const offset of focusOffsets){
      const target={x:projection.target.x+offset.x,y:projection.target.y,z:projection.target.z+offset.z};
      const fitted=fitObservedCamera({...projection,target,pitch}),occlusion=occlusionAt(fitted.position);
      if(!Array.isArray(occlusion)||occlusion.length!==3||occlusion.some(n=>!Number.isSafeInteger(n)||n<0))
        throw new Error('Invalid observed occlusion counts');
      if(!best||less(occlusion,best.occlusion))best={...fitted,target,pitch,focusOffset:{...offset},occlusion:[...occlusion]};
      if(occlusion.every(n=>n===0))return best;
    }
  }
  return best;
}

/** Body-height samples are a bounded visibility proxy, not a pixel-visibility
 * proof. Hiding deliberately protects the lower body; traversal must also
 * preserve the foot/ground relationship identified by the independent critic.
 */
export function observedBodySightlines(body,bounds,concealed=false) {
  const height=bounds.max.y-bounds.min.y,horizontal=Math.hypot(7,12.2);
  if(!(height>0&&Number.isFinite(height+body.x+body.y+body.z+bounds.min.y)))
    throw new Error('Invalid observed sightline geometry');
  const samples=[];
  for(const fraction of concealed?[.55,.87]:[.10,.55,.87])for(const side of [-.24,0,.24])
    samples.push({x:body.x+side*12.2/horizontal,y:bounds.min.y+height*fraction,z:body.z-side*7/horizontal});
  return samples;
}
