import type {MazeWorld} from '../state/types';
import {passageNeighbors,solveMaze} from '../generation/solver';
import {searchBallast} from './ballast-search';
import {BALLAST_HISTORY_LIMIT} from './ballast-types';

export function validateBallastStructure(world:MazeWorld):string[] {
  const p=world.ballast;if(!p)return [];
  const reasons:string[]=[],size=world.width*world.height;
  const validCell=(cell:number)=>Number.isSafeInteger(cell)&&cell>=0&&cell<size;
  const rail=new Set(p.railCells);
  if(p.version!==1||world.layoutId!=='tideglass-ballast-v1'||world.adventure)reasons.push('ballast-version');
  if(p.railCells.length<8||p.railCells.length>24||rail.size!==p.railCells.length||p.railCells.some(c=>!validCell(c)))reasons.push('ballast-rails');
  if(p.trolleys.length!==2||new Set(p.trolleys.map(t=>t.id)).size!==2
    ||new Set(p.trolleys.map(t=>t.cell)).size!==2||new Set(p.trolleys.map(t=>t.mass)).size!==2
    ||p.trolleys.some(t=>!rail.has(t.cell)||![1,2].includes(t.mass)))reasons.push('ballast-loads');
  if(p.plates.length!==2||new Set(p.plates.map(t=>t.id)).size!==2||new Set(p.plates.map(t=>t.cell)).size!==2
    ||new Set(p.plates.map(t=>t.requiredMass)).size!==2||p.plates.some(t=>!rail.has(t.cell)||![1,2].includes(t.requiredMass)))reasons.push('ballast-sockets');
  const bridge=world.doors.find(d=>d.id===p.bridgeId);
  if(!bridge||bridge.requiredMechanismId!=='weighted-ballast'||bridge.requiredKeyId!==null||bridge.open!==p.solved)reasons.push('ballast-latch');
  if(!validCell(p.winch.cell)||rail.has(p.winch.cell)||world.blockedCells.includes(p.winch.cell))reasons.push('ballast-winch');
  if(p.railCells.some(c=>!passageNeighbors(world,c).some(n=>rail.has(n)&&passageNeighbors(world,n).includes(c))))reasons.push('ballast-disconnected-rail');
  const occupancy=[...world.blockedCells,...p.trolleys.map(t=>t.cell)];
  if(!solveMaze(world,{start:world.start,goal:p.winch.cell,blockedCells:occupancy,
    isEdgeBlocked:(a,b)=>world.doors.some(d=>!d.open&&((d.a===a&&d.b===b)||(d.a===b&&d.b===a)))}))reasons.push('ballast-inaccessible-winch');
  return reasons;
}

// Full-world witness stays at the generation/restore validation boundary.
// The normal policy neither imports this adapter nor receives its result.
export function solveBallastWorld(world:MazeWorld,start=world.start) {
  const p=world.ballast;if(!p||validateBallastStructure(world).length)return null;
  const bridge=world.doors.find(d=>d.id===p.bridgeId);if(!bridge)return null;
  const denied=new Set([...world.blockedCells,...world.traps]);
  const neighbors=new Map<number,number[]>();
  for(let cell=0;cell<world.width*world.height;cell++)if(!denied.has(cell))neighbors.set(cell,
    passageNeighbors(world,cell).filter(next=>!denied.has(next)&&!world.doors.some(d=>!d.open
      &&((d.a===cell&&d.b===next)||(d.a===next&&d.b===cell)))));
  const solution=p.solved?{status:'solved',actions:[],cells:[start],expansions:0,pushes:0}
    :searchBallast({width:world.width,currentCell:start,neighbors,railCells:p.railCells,trolleys:p.trolleys,plates:p.plates});
  if(solution.status!=='solved')return null;
  const positions=new Map(p.trolleys.map(t=>[t.id,t.cell]));let actor=start;
  for(const action of solution.actions){
    if(action.kind==='interact'){
      const trolley=[...positions.entries()].find(([,cell])=>cell===action.targetCell);
      if(!trolley)return null;positions.set(trolley[0],action.targetCell!+(action.targetCell!-actor));
    }
    actor=action.targetCell!;
  }
  const exitRoute=solveMaze(world,{start:actor,goal:world.exit,blockedCells:[...denied,...positions.values()],
    isEdgeBlocked:(a,b)=>world.doors.some(d=>d.id!==bridge.id&&!d.open&&((d.a===a&&d.b===b)||(d.a===b&&d.b===a)))});
  if(!exitRoute)return null;
  return {cells:[...(solution.cells.length?solution.cells:[start]),...exitRoute.slice(1)],keyOrder:[],
    doorOrder:[bridge.id],expansions:solution.expansions,actions:solution.actions,pushes:solution.pushes};
}

// Cold restore validation accepts a real recoverable mistake, while rejecting
// imported obstacles that remove the mandatory solution and its return route.
// Moving guardians are omitted: this proves physical configuration, not a
// guarantee of winning a timed encounter. Maximum 96 reverse displacements.
export function hasRecoverableBallastSolution(world:MazeWorld,actor:number):boolean {
  const p=world.ballast;if(!p)return false;
  if(!p.solved&&p.plates.some(plate=>world.blockedCells.includes(plate.cell)))return false;
  if(solveBallastWorld(world,actor))return true;
  if(p.solved||p.pushHistory.length===0||p.pushHistory.length>BALLAST_HISTORY_LIMIT)return false;
  const route=solveMaze(world,{start:actor,goal:p.winch.cell,blockedCells:[...world.blockedCells,...p.trolleys.map(t=>t.cell)],
    isEdgeBlocked:(a,b)=>world.doors.some(d=>!d.open&&((d.a===a&&d.b===b)||(d.a===b&&d.b===a)))});
  if(!route)return false;
  const recovered=structuredClone(world),loads=recovered.ballast!;
  while(loads.pushHistory.length){
    const push=loads.pushHistory.pop()!,trolley=loads.trolleys.find(t=>t.id===push.id);
    if(!trolley||trolley.cell!==push.to||world.blockedCells.includes(push.from)
      ||loads.trolleys.some(t=>t.id!==push.id&&t.cell===push.from)
      ||!passageNeighbors(world,push.to).includes(push.from)
      ||world.doors.some(d=>!d.open&&((d.a===push.from&&d.b===push.to)||(d.a===push.to&&d.b===push.from))))return false;
    trolley.cell=push.from;
    if(solveBallastWorld(recovered,loads.winch.cell))return true;
  }
  return false;
}
