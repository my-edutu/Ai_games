import{applyBallastInteraction}from './ballast-interactions';
import type {MazeAction} from '../../../../packages/game-contracts/src/index';
import type {MazeState,MazeEvent} from '../state/types';
import type {MazeStepResult} from '../rules/step';
import {passageNeighbors} from '../generation/solver';
import {refreshAdventureKnowledge} from './knowledge';

export function applyAdventureInteraction(state:MazeState,action:MazeAction):MazeStepResult {
  if(state.world.ballast)return applyBallastInteraction(state,action);
  const neighbors=passageNeighbors(state.world,state.explorer.cell),cell=action.targetCell??state.explorer.cell;
  const fail=(reason:string):MazeStepResult=>({state:structuredClone(state),events:[],accepted:false,reason,openNeighbors:neighbors});
  if(!state.world.adventure||!state.adventure||cell!==state.explorer.cell)return fail('interaction-out-of-reach');
  const next=structuredClone(state),puzzle=next.world.adventure!,knowledge=next.adventure!,events:Omit<MazeEvent,'seq'>[]=[];
  const inscription=puzzle.inscriptions.find(item=>item.cell===cell);
  const dial=puzzle.dials.find(item=>item.cell===cell);
  if(!inscription&&!dial)return fail('no-interactable');
  next.tick++;knowledge.hidden=false;
  if(inscription){
    if(!knowledge.readIds.includes(inscription.id))knowledge.readIds.push(inscription.id);
    knowledge.readIds.sort();
    knowledge.lastAction={kind:'read',cell,tick:next.tick,label:inscription.fact.kind==='tide'
      ? `The tide mark is ${inscription.fact.value+1}`
      : `The sun follows the tide by ${inscription.fact.value} marks`};
    events.push({tick:next.tick,type:'inscription-read',data:{id:inscription.id,cell,fact:{...inscription.fact}}});
  }else if(dial){
    dial.setting=(dial.setting+1)%dial.modulus;dial.lastTurnTick=next.tick;knowledge.experiments++;
    knowledge.lastAction={kind:'tune',cell,tick:next.tick,label:`Turn the ${dial.symbol} dial to mark ${dial.setting+1}`};
    knowledge.lastNoise={cell,tick:next.tick,strength:5};
    events.push({tick:next.tick,type:'mechanism-turned',data:{id:dial.id,cell,symbol:dial.symbol,setting:dial.setting}});
    const tide=puzzle.dials.find(item=>item.symbol==='tide')!,sun=puzzle.dials.find(item=>item.symbol==='sun')!;
    const bridge=next.world.doors.find(door=>door.id===puzzle.bridgeId)!;
    // A solved configuration latches the real collision boundary. A wrong
    // experiment remains a normal legal action and makes audible local noise.
    if(!bridge.open&&tide.setting===puzzle.targetSetting&&sun.setting===(tide.setting+puzzle.offset)%3){
      bridge.open=true;puzzle.solved=true;next.stats.doorsOpened++;
      events.push({tick:next.tick,type:'resonance-bridge-opened',data:{id:bridge.id}});
    }else if(!bridge.open)events.push({tick:next.tick,type:'mechanism-unresolved',data:{id:dial.id,cell}});
  }
  next.meaningfulEventTick=next.tick;
  refreshAdventureKnowledge(next);
  return {state:next,events,accepted:true,openNeighbors:neighbors};
}

export function adventureMovement(state:MazeState,cell:number):void {
  const k=state.adventure;if(!k)return;
  k.hidden=!!(state.world.adventure??state.world.ballast)?.coverCells.includes(cell);k.lastAction={kind:'travel',cell,tick:state.tick,label:'Follow a discovered passage'};
  k.lastNoise=k.hidden?null:{cell,tick:state.tick,strength:1};
  if(state.world.checkpoints.includes(cell))k.checkpointCell=cell;
  state.explorer.route=state.explorer.route.slice(-512);
}

export function adventureWait(state:MazeState):Omit<MazeEvent,'seq'>[] {
  const k=state.adventure,puzzle=state.world.adventure??state.world.ballast;if(!k||!puzzle)return [];
  k.lastNoise=null;k.hidden=puzzle.coverCells.includes(state.explorer.cell);
  if(!k.hidden)return [];
  k.lastAction={kind:'hide',cell:state.explorer.cell,tick:state.tick,label:'Stay quiet behind the reeds'};
  return [{tick:state.tick,type:'cover-used',data:{cell:state.explorer.cell}}];
}

export function recoverAdventure(state:MazeState):{state:MazeState;events:Omit<MazeEvent,'seq'>[]} {
  const next=structuredClone(state),k=next.adventure!;
  const from=next.explorer.cell,fromCover=k.hidden;next.tick++;k.recoveries++;
  if(next.world.ballast&&(next.world.ballast.trolleys.some(t=>t.cell===k.checkpointCell)||next.world.blockedCells.includes(k.checkpointCell))){
    const safe=next.world.checkpoints.filter(cell=>next.discoveredCells.includes(cell)&&!next.world.blockedCells.includes(cell)&&!next.world.ballast!.trolleys.some(t=>t.cell===cell)).sort((a,b)=>a-b)[0];
    if(safe===undefined)throw new Error('ballast recovery has no unoccupied learned checkpoint');k.checkpointCell=safe;
  }
  next.explorer.cell=k.checkpointCell;
  if((next.world.adventure??next.world.ballast)!.coverCells.includes(from)&&!k.failedCoverCells.includes(from))k.failedCoverCells.push(from);
  next.explorer.health=1;next.explorer.route.push(k.checkpointCell);next.explorer.route=next.explorer.route.slice(-512);
  next.ai.recentCells=[k.checkpointCell];next.ai.plannedPath=[];next.ai.targetCell=null;
  next.ai.mode='revising-map';next.ai.explanation=fromCover
    ? 'Thornback found the hiding place. Return to the checkpoint and try another route.'
    : 'Caught in the open. Return to the checkpoint with the inscriptions remembered.';
  next.meaningfulEventTick=next.tick;k.hidden=false;k.lastNoise=null;
  k.lastAction={kind:'recover',cell:k.checkpointCell,tick:next.tick,label:'Return to the last safe lantern'};
  for(const guardian of next.world.threats)if(guardian.brain){
    guardian.brain.mode='stunned';guardian.brain.lastKnownCell=from;guardian.brain.evidenceTick=next.tick;
    guardian.brain.searchUntilTick=next.tick+7;guardian.pausedUntilTick=next.tick+4;
    if(k.ballast&&guardian.cell===from)k.dangerMemory[guardian.id]={cell:from,tick:next.tick,mode:'stunned'};
  }
  return {state:next,events:[{tick:next.tick,type:'checkpoint-recovery',data:{from,cell:k.checkpointCell,recoveries:k.recoveries,fromCover}}]};
}
