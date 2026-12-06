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
export function observedBodySightlines(body,bounds,concealed=false,criticalPoints=[]) {
  const height=bounds.max.y-bounds.min.y,horizontal=Math.hypot(7,12.2);
  if(!(height>0&&Number.isFinite(height+body.x+body.y+body.z+bounds.min.y)))
    throw new Error('Invalid observed sightline geometry');
  const samples=[];
  for(const fraction of concealed?[.55,.87]:[.10,.55,.87])for(const side of [-.24,0,.24])
    samples.push({x:body.x+side*12.2/horizontal,y:bounds.min.y+height*fraction,z:body.z-side*7/horizontal});
  return appendObservedCues(samples,criticalPoints);
}

// Critical points come from currently posed, connected parts. They extend the
// retained head/body/support rays rather than substituting for those checks.
function appendObservedCues(samples,points) {
  if(!Array.isArray(points)||points.length>48)throw new Error('Invalid observed cue budget');
  for(const p of points){
    if(!p||!Number.isFinite(p.x+p.y+p.z))throw new Error('Invalid physical camera cue');
    samples.push({x:p.x,y:p.y,z:p.z});
  }
  return samples;
}

/** Compose the relationship that is actually being rendered. Centering only
 * Pip forced the old fit to nearly double its distance as a visible guardian
 * moved toward the foreground. Room attraction is small and uses an already
 * disclosed architectural anchor; it cannot introduce another subject.
 */
export function observedCompositionTarget({bounds,groundY=0,lead=null,roomAnchor=null}) {
  if(!Array.isArray(bounds)||!bounds.length||!Number.isFinite(groundY))throw new Error('Invalid observed composition');
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const box of bounds){
    if(!Number.isFinite(box.min.x+box.max.x+box.min.z+box.max.z))throw new Error('Invalid observed composition bounds');
    minX=Math.min(minX,box.min.x);maxX=Math.max(maxX,box.max.x);
    minZ=Math.min(minZ,box.min.z);maxZ=Math.max(maxZ,box.max.z);
  }
  const target={x:(minX+maxX)/2,y:groundY+.95,z:(minZ+maxZ)/2};
  if(lead){target.x+=lead.x;target.z+=lead.z;}
  if(roomAnchor&&bounds.length===1){
    const dx=roomAnchor.x-target.x,dz=roomAnchor.z-target.z,length=Math.hypot(dx,dz);
    if(length>.001){const reach=Math.min(.45,length*.12);target.x+=dx/length*reach;target.z+=dz/length*reach;}
  }
  return target;
}

/** Short lived camera memory, never a memory of a hidden actor or route.
 * A held interaction ignores sub-centimetre pose changes. Travel has a world
 * dead zone. Safety expansion is immediate; contraction and facade restoration
 * require a genuinely clear interval rather than one favourable sample.
 */
export function createObservedCameraMemory({releaseSeconds=1.35,maxCutaways=32}={}) {
  if(!(releaseSeconds>0&&Number.isFinite(releaseSeconds)&&Number.isSafeInteger(maxCutaways)&&maxCutaways>0))
    throw new Error('Invalid observed camera memory');
  let focusKey=null,focusGoal=null,focusValue=null,heldDistance=null,releaseAge=0;
  const walls=new Map(),copy=p=>({x:p.x,y:p.y,z:p.z});
  const deltaOf=delta=>{if(!Number.isFinite(delta)||delta<0)throw new Error('Invalid camera elapsed time');return Math.min(1,delta);};
  return {
    focus({key,target,hold=false,delta,reset=false}){
      const dt=deltaOf(delta);
      if(!target||!Number.isFinite(target.x+target.y+target.z))throw new Error('Invalid observed focus');
      if(reset||!focusValue){focusKey=key;focusGoal=copy(target);focusValue=copy(target);return copy(focusValue);}
      if(key!==focusKey||!hold&&(Math.hypot(target.x-focusGoal.x,target.z-focusGoal.z)>.65||Math.abs(target.y-focusGoal.y)>.18))
        focusGoal=copy(target);
      focusKey=key;
      const amount=1-Math.exp(-3.8*dt);
      for(const axis of ['x','y','z'])focusValue[axis]+=(focusGoal[axis]-focusValue[axis])*amount;
      if(Math.hypot(focusGoal.x-focusValue.x,focusGoal.y-focusValue.y,focusGoal.z-focusValue.z)<.012)focusValue=copy(focusGoal);
      return copy(focusValue);
    },
    distance(required,delta,reset=false){
      const dt=deltaOf(delta);
      if(!(required>0&&Number.isFinite(required)))throw new Error('Invalid observed distance');
      if(reset||heldDistance===null||required>heldDistance){heldDistance=required;releaseAge=0;}
      else if(heldDistance-required>.40){
        releaseAge+=dt;
        if(releaseAge>=releaseSeconds)heldDistance+=(required-heldDistance)*(1-Math.exp(-1.6*dt));
      }else if(dt>0)releaseAge=0;
      return heldDistance;
    },
    cutaways(keys,delta){
      const dt=deltaOf(delta);
      for(const [key,age]of walls){if(age<=dt)walls.delete(key);else walls.set(key,age-dt);}
      for(const key of keys.slice(0,maxCutaways)){
        if(typeof key!=='string')throw new Error('Invalid disclosed wall key');
        if(walls.has(key)||walls.size<maxCutaways)walls.set(key,releaseSeconds);
      }
      return [...walls.keys()].sort();
    },
    reset(){focusKey=null;focusGoal=null;focusValue=null;heldDistance=null;releaseAge=0;walls.clear();}
  };
}

/** Anticipate a currently disclosed open support, not the agent's next route.
 * The returned receiving end is the far end of that same visible span.
 */
export function observedBridgeStage({bridge,position,direction,moving,previous=null}) {
  if(!bridge?.open||!bridge.a||!bridge.b)return null;
  const a=bridge.a,b=bridge.b,dx=b.x-a.x,dz=b.z-a.z,length2=dx*dx+dz*dz;
  if(!(length2>0&&Number.isFinite(length2+position.x+position.z)))return null;
  const t=Math.max(0,Math.min(1,((position.x-a.x)*dx+(position.z-a.z)*dz)/length2));
  const near={x:a.x+dx*t,z:a.z+dz*t},distance=Math.hypot(position.x-near.x,position.z-near.z);
  if(distance>5.6)return null;
  const toX=(a.x+b.x)/2-position.x,toZ=(a.z+b.z)/2-position.z,lookLength=Math.hypot(direction?.x??0,direction?.z??0),toLength=Math.hypot(toX,toZ);
  const forward=lookLength>0&&toLength>0?(toX*direction.x+toZ*direction.z)/(lookLength*toLength):0;
  if(distance>1.15&&(!moving||forward<.28))return null;
  const fromA=Math.hypot(position.x-a.x,position.z-a.z)<=Math.hypot(position.x-b.x,position.z-b.z);
  const key=`bridge:${bridge.id}`,retained=previous?.key===key&&[a,b].some(p=>Math.hypot(p.x-previous.receiving.x,p.z-previous.receiving.z)<1e-6);
  return{key,receiving:{...(retained?previous.receiving:fromA?b:a)},
    support:[.08,.5,.92].map(f=>({x:a.x+dx*f,y:(a.y??0)+((b.y??0)-(a.y??0))*f+.09,z:a.z+dz*f}))};
}

/** Hiding intentionally conceals the torso. Sample the real posed head
 * bounds supplied by the rig; never invent a raised cue or expose the actor.
 */
export function observedHeadSightlines(bounds,bearing={x:7,z:12.2},criticalPoints=[]) {
  const width=bounds.max.x-bounds.min.x,depth=bounds.max.z-bounds.min.z,height=bounds.max.y-bounds.min.y,
    length=Math.hypot(bearing.x,bearing.z),radius=Math.min(width,depth)*.23;
  if(!(width>0&&depth>0&&height>0&&length>0&&Number.isFinite(width+depth+height+length)))throw new Error('Invalid observed head bounds');
  const x=(bounds.min.x+bounds.max.x)/2,z=(bounds.min.z+bounds.max.z)/2,samples=[];
  for(const fraction of [.52,.84])for(const side of [-1,0,1])samples.push({x:x+side*radius*bearing.z/length,
    y:bounds.min.y+height*fraction,z:z-side*radius*bearing.x/length});
  return appendObservedCues(samples,criticalPoints);
}

/** Protect a connected action plane along an already witnessed translation.
 * Sampling at <= .24 m resolves a real .27 m gantry post between pose centres;
 * endpoint pairs and the retained body-width rays cover its finite width.
 * Public pushes are one adjacent 3.2 m edge. No planned route is accepted.
 */
export function observedActionSightlines(points,{from,to,current,contact=null}) {
  if(!Array.isArray(points)||points.length>8||![from,to,current].every(p=>p&&Number.isFinite(p.x+p.y+p.z)))
    throw new Error('Invalid observed action sweep');
  // A walking/unconnected glove is not the future working pose. This gate is
  // optional only for the already real handle path, which needs no actor pose.
  if(contact){
    const {hand,anchor,approaching}=contact;
    if(![hand,anchor].every(p=>p&&Number.isFinite(p.x+p.y+p.z))||approaching||
      Math.hypot(hand.x-anchor.x,hand.y-anchor.y,hand.z-anchor.z)>.075)return[];
  }
  const distance=Math.hypot(to.x-from.x,to.y-from.y,to.z-from.z);
  if(distance>3.201)throw new Error('Action sweep exceeds the witnessed adjacent edge');
  if(distance<.001)return[];
  const steps=Math.max(1,Math.ceil(distance/.24)),samples=[];
  for(let i=0;i<=steps;i++)for(const p of points){
    if(!p||!Number.isFinite(p.x+p.y+p.z))throw new Error('Invalid connected action cue');
    const t=i/steps;samples.push({x:p.x+from.x+(to.x-from.x)*t-current.x,
      y:p.y+from.y+(to.y-from.y)*t-current.y,z:p.z+from.z+(to.z-from.z)*t-current.z,sweepFraction:t});
  }
  return samples;
}

/** A bounded shot search treats an actual foreground facade before changing
 * elevation. A small bearing adjustment can see beside an uncuttable load or
 * post; it cannot cross the scene axis. The world alone decides which actual
 * public pieces are cuttable. All candidates retain the full-body fit.
 */
export function chooseComposedObservedCamera({preferredPitch=.46,maxPitch=1.24,previous=null,
  wallHitsAt=()=>[],occlusionAt,...projection}) {
  if(!(Number.isFinite(preferredPitch)&&Number.isFinite(maxPitch)&&preferredPitch<=maxPitch&&typeof occlusionAt==='function'))
    throw new Error('Invalid observed shot search');
  const baseAngle=Math.atan2(7,12.2),bearingAt=angle=>({x:Math.sin(angle),z:Math.cos(angle)});
  const pitches=[preferredPitch,.54,.62,.68,.84,1.02,maxPitch].filter((p,i,a)=>p>=preferredPitch&&p<=maxPitch&&a.indexOf(p)===i);
  const bearings=[bearingAt(baseAngle),bearingAt(baseAngle+.28),bearingAt(baseAngle-.28),
    bearingAt(baseAngle+.48),bearingAt(baseAngle-.48),bearingAt(baseAngle+.76),bearingAt(baseAngle+.94)];
  const right={x:Math.cos(baseAngle),z:-Math.sin(baseAngle)},offsets=[{x:0,z:0},
    {x:right.x*1.1,z:right.z*1.1},{x:-right.x*1.1,z:-right.z*1.1},
    {x:Math.sin(baseAngle)*.8,z:Math.cos(baseAngle)*.8}];
  // Current physical visibility remains mandatory. Expensive predictions have
  // their own budget, so an unavailable future view cannot cause 392 full
  // searches or drive the camera overhead while the actual action is clear.
  const predictionBudget=32;
  let best=null,evaluations=0,predictions=0;
  const less=(a,b)=>{for(let i=0;i<a.length;i++){if(a[i]!==b[i])return a[i]<b[i];}return false;};
  const validate=coverage=>{
    if(!Array.isArray(coverage)||coverage.length!==4||coverage.some(n=>!Number.isSafeInteger(n)||n<0))
      throw new Error('Invalid observed shot coverage');
    return coverage;
  };
  const predict=shot=>{
    // Extra cutaways only remove registered high facade pieces. Current rays
    // have already passed with a subset of these cuts at the exact same eye.
    shot.cutawayKeys=[...new Set(wallHitsAt(shot.position,{futureOnly:true,knownCuts:shot.cutawayKeys}))].slice(0,32);
    predictions++;
    shot.occlusion=validate(occlusionAt(shot.position,shot.cutawayKeys,{futureOnly:shot.currentClear}));
    shot.predicted=true;return shot;
  };
  const finish=shot=>{
    // If no current-safe candidate was found, report its FULL real residual,
    // never unknown/zero future counts. This is at most one final query.
    if(!shot.predicted)predict(shot);
    return{...shot,searchEvaluations:evaluations,anticipationEvaluations:predictions};
  };
  const evaluate=(pitch,bearing,offset)=>{
    evaluations++;
    const target={x:projection.target.x+offset.x,y:projection.target.y,z:projection.target.z+offset.z};
    const fitted=fitObservedCamera({...projection,target,pitch,bearing});
    const cutawayKeys=[...new Set(wallHitsAt(fitted.position,{currentOnly:true}))].slice(0,32);
    const current=occlusionAt(fitted.position,cutawayKeys,{currentOnly:true,stopAfter:best?.occlusion.slice(0,3)});
    // The callback may stop only after a proven worse CURRENT group. An
    // unmeasured/pruned candidate can never become the selected shot.
    if(current===null&&best)return null;
    validate(current);
    const currentClear=current.slice(0,3).every(n=>n===0),result={...fitted,target,pitch,bearing:{...bearing},
      focusOffset:{...offset},cutawayKeys,currentClear,predicted:false,occlusion:[...current.slice(0,3),Infinity]};
    if(currentClear&&pitch<=.70&&predictions<predictionBudget)predict(result);
    if(!best||less(result.occlusion,best.occlusion))best=result;
    return result;
  };
  // Hold a proven low shot through the same action, including its real cues.
  if(previous&&previous.pitch<=.70&&previous.pitch>=preferredPitch){
    const held=evaluate(previous.pitch,previous.bearing,previous.focusOffset);
    if(held?.predicted&&held.occlusion.every(n=>n===0))return finish(held);
  }
  for(const pitch of pitches){
    // Only an ACTUAL current obstruction can justify an emergency high view.
    if(pitch>.70&&best?.currentClear)break;
    for(const bearing of bearings)for(const offset of offsets){
      const result=evaluate(pitch,bearing,offset);
      if(result?.predicted&&result.occlusion.every(n=>n===0))return finish(result);
      if(result?.currentClear&&pitch>.70)return finish(result);
      if(best?.currentClear&&predictions>=predictionBudget)return finish(best);
    }
  }
  return finish(best);
}
