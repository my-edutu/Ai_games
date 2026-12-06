import type {MazeAction} from '../../../../packages/game-contracts/src/index';
import type {MazeEvent,MazeState} from '../state/types';
import type {MazeStepResult} from '../rules/step';
import {passageNeighbors} from '../generation/solver';
import {refreshAdventureKnowledge} from './knowledge';
import {adventureMovement} from './interactions';
import {ballastMatches} from './ballast-search';
import {BALLAST_HISTORY_LIMIT} from './ballast-types';

export function ballastOccupied(state:Pick<MazeState,'world'>,cell:number):boolean {
  return !!state.world.ballast?.trolleys.some(t=>t.cell===cell);
}
export function applyBallastInteraction(state:MazeState,action:MazeAction):MazeStepResult {
  const current=state.explorer.cell,openNeighbors=passageNeighbors(state.world,current);
  const fail=(reason:string):MazeStepResult=>({state:structuredClone(state),events:[],accepted:false,reason,openNeighbors});
  const puzzle=state.world.ballast,known=state.adventure?.ballast,target=action.targetCell??current;
  if(!puzzle||!known)return fail('no-ballast-mechanism');
  const trolley=puzzle.trolleys.find(t=>t.cell===target);
  const atWinch=target===current&&current===puzzle.winch.cell;
  if(!trolley&&!atWinch)return fail('no-interactable');
  const solid=(cell:number)=>state.world.blockedCells.includes(cell)||state.world.traps.includes(cell)
    ||ballastOccupied(state,cell)||state.world.threats.some(g=>g.active&&g.cell===cell);
  const edge=(a:number,b:number)=>passageNeighbors(state.world,a).includes(b)
    &&passageNeighbors(state.world,b).includes(a)&&!state.world.doors.some(d=>!d.open
      &&((d.a===a&&d.b===b)||(d.a===b&&d.b===a)));
  if(trolley){
    const destination=trolley.cell+(trolley.cell-current);
    if(!edge(current,trolley.cell))return fail('trolley-out-of-reach');
    if(puzzle.pushHistory.length>=BALLAST_HISTORY_LIMIT)return fail('return-winch-required');
    if(!puzzle.railCells.includes(destination)||!edge(trolley.cell,destination))return fail('trolley-off-rail');
    if(solid(destination))return fail('trolley-destination-occupied');
  }else if(known.winch?.instructionsRead&&puzzle.pushHistory.length){
    const last=puzzle.pushHistory.at(-1)!,load=puzzle.trolleys.find(t=>t.id===last.id);
    if(!load||load.cell!==last.to||!edge(last.from,last.to))return fail('return-tether-inconsistent');
    if(solid(last.from)||last.from===current)return fail('return-destination-occupied');
  }else if(known.winch?.instructionsRead)return fail('return-winch-empty');
  const next=structuredClone(state),p=next.world.ballast!,k=next.adventure!,b=k.ballast!;
  const events:Omit<MazeEvent,'seq'>[]=[];next.tick++;k.hidden=false;next.meaningfulEventTick=next.tick;
  if(trolley){
    const load=p.trolleys.find(t=>t.id===trolley.id)!,from=load.cell,to=from+(from-current);
    load.cell=to;load.lastMovedTick=next.tick;
    const push={id:load.id,from,to,actorFrom:current,tick:next.tick};p.pushHistory.push(push);b.returnTrail.push({...push});
    next.explorer.cell=from;next.explorer.steps++;next.explorer.route.push(from);
    next.ai.recentCells=[...next.ai.recentCells,from].slice(-64);
    if(state.explorer.route.includes(from))next.stats.backtracks++;
    adventureMovement(next,from);k.hidden=false;k.experiments++;
    k.lastAction={kind:'push',cell:from,tick:next.tick,label:`Push the ${load.mass===1?'single':'double'}-stone trolley along the rail`};
    k.lastNoise={cell:to,tick:next.tick,strength:5};
    // An accepted physical push is the actor's own witnessed transition.
    b.trolleys[load.id]={...load,lastSeenTick:next.tick};
    events.push({tick:next.tick,type:'move',data:{from:current,to:from}},
      {tick:next.tick,type:'ballast-pushed',data:{id:load.id,from,to,actorFrom:current,actorTo:from,mass:load.mass}});
  }else if(!b.winch?.instructionsRead){
    b.winch={...p.winch,instructionsRead:true};
    k.lastNoise=null;k.lastAction={kind:'read',cell:current,tick:next.tick,
      label:'Match the trolley stones to the pressure sockets; the winch reverses each push'};
    events.push({tick:next.tick,type:'ballast-instructions-read',data:{id:p.winch.id,cell:current}});
  }else{
    const last=p.pushHistory.pop()!,load=p.trolleys.find(t=>t.id===last.id)!;
    load.cell=last.from;load.lastMovedTick=next.tick;b.returnTrail.pop();
    // The return reverses one of Pip's remembered pushes. This inferred object
    // state does not claim a fresh sighting across unseen terrain.
    const remembered=b.trolleys[load.id];if(remembered)b.trolleys[load.id]={...load,lastSeenTick:remembered.lastSeenTick};
    k.lastAction={kind:'return',cell:current,tick:next.tick,label:'Crank the tether: one trolley rolls back one rail section'};
    k.lastNoise={cell:current,tick:next.tick,strength:5};
    events.push({tick:next.tick,type:'ballast-returned',data:{id:load.id,from:last.to,to:last.from,
      actorCell:current,winchId:p.winch.id,remaining:p.pushHistory.length}});
  }
  for(const plate of p.plates){
    const was=puzzle.trolleys.some(t=>t.cell===plate.cell&&t.mass===plate.requiredMass);
    const engaged=p.trolleys.some(t=>t.cell===plate.cell&&t.mass===plate.requiredMass);
    if(was!==engaged)events.push({tick:next.tick,type:'ballast-plate-changed',data:{id:plate.id,cell:plate.cell,engaged}});
  }
  if(!p.solved&&ballastMatches(p.trolleys,p.plates)){
    p.solved=true;p.releaseProof={tick:next.tick,pushes:p.pushHistory.map(push=>({...push}))};
    next.world.doors.find(d=>d.id===p.bridgeId)!.open=true;next.stats.doorsOpened++;
    events.push({tick:next.tick,type:'ballast-bridge-opened',data:{id:p.bridgeId}});
  }
  refreshAdventureKnowledge(next);
  return {state:next,events,accepted:true,openNeighbors};
}
