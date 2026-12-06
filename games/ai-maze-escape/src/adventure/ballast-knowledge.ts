import type {MazeState} from '../state/types';
import type {BallastKnowledge,BallastObservation} from './ballast-types';

export function emptyBallastKnowledge():BallastKnowledge {
  return {version:1,lastCounterTick:null,trolleys:{},plates:{},railCells:[],winch:null,returnTrail:[]};
}
export function refreshBallastKnowledge(state:MazeState):void {
  const p=state.world.ballast,k=state.adventure?.ballast;if(!p||!k)return;
  const visible=new Set(state.visibleCells),discovered=new Set(state.discoveredCells);
  for(const trolley of p.trolleys)if(visible.has(trolley.cell))
    k.trolleys[trolley.id]={...trolley,lastSeenTick:state.tick};
  for(const plate of p.plates)if(visible.has(plate.cell))k.plates[plate.id]={...plate,
    engaged:p.trolleys.some(t=>t.cell===plate.cell&&t.mass===plate.requiredMass),lastSeenTick:state.tick};
  k.railCells=p.railCells.filter(cell=>discovered.has(cell));
  if(visible.has(p.winch.cell))k.winch={...p.winch,instructionsRead:k.winch?.instructionsRead??false};
}
export function ballastObservation(k:BallastKnowledge):BallastObservation {
  return {version:1,lastCounterTick:k.lastCounterTick,trolleys:Object.values(k.trolleys).map(t=>({...t})).sort((a,b)=>a.id.localeCompare(b.id)),
    plates:Object.values(k.plates).map(p=>({...p})).sort((a,b)=>a.id.localeCompare(b.id)),
    railCells:[...k.railCells],winch:k.winch?{...k.winch}:null,pendingReturns:k.returnTrail.length};
}
