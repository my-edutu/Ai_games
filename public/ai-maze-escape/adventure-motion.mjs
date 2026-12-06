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

export function visibleGuardianMode(snapshot) {
  const visible=new Set(snapshot?.visibleCells??[]);
  const priorities={pursue:4,pursuit:4,investigate:3,search:2,patrol:1};
  return (snapshot?.threats??[]).filter(t=>visible.has(t.cell))
    .sort((a,b)=>(priorities[b.mode]??0)-(priorities[a.mode]??0))[0]??null;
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
