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
