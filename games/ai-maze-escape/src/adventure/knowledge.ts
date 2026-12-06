import{refreshBallastKnowledge,ballastObservation}from './ballast-knowledge';
import type {MazeState} from '../state/types';
import type {AdventureKnowledge,AdventureObservation} from './types';

export function emptyAdventureKnowledge(start:number):AdventureKnowledge {
  return {version:1,readIds:[],dials:{},inscriptions:{},landmarks:{},coverCells:[],bridge:null,
    checkpointCell:start,recoveries:0,failedCoverCells:[],hidden:false,lastNoise:null,
    lastAction:{kind:'travel',cell:start,tick:0,label:'Explore the forgotten shoreline'},dangerMemory:{},experiments:0};
}

// Only this perception adapter reads the private authored objects. Stored
// knowledge changes on a current visible witness; remembered doors/dials never
// refresh from their off-screen authoritative values.
export function refreshAdventureKnowledge(state:MazeState):void {
  const world=state.world.adventure??state.world.ballast,knowledge=state.adventure;
  if(!world||!knowledge)return;
  refreshBallastKnowledge(state);
  const visible=new Set(state.visibleCells);
  for(const dial of state.world.adventure?.dials??[])if(visible.has(dial.cell))knowledge.dials[dial.id]={...dial};
  for(const inscription of state.world.adventure?.inscriptions??[])if(visible.has(inscription.cell)||knowledge.readIds.includes(inscription.id)){
    const read=knowledge.readIds.includes(inscription.id);
    knowledge.inscriptions[inscription.id]={id:inscription.id,cell:inscription.cell,title:inscription.title,read,
      ...(read?{fact:{...inscription.fact}}:{})};
  }
  for(const landmark of world.landmarks){
    const disclosed=landmark.cells.filter(cell=>state.discoveredCells.includes(cell));
    if(disclosed.length)knowledge.landmarks[landmark.id]={...landmark,cells:disclosed};
  }
  knowledge.coverCells=world.coverCells.filter(cell=>state.discoveredCells.includes(cell));
  const bridge=state.world.doors.find(door=>door.id===world.bridgeId);
  if(bridge&&(visible.has(bridge.a)||visible.has(bridge.b)))
    knowledge.bridge={id:bridge.id,a:bridge.a,b:bridge.b,open:bridge.open};
  for(const threat of state.world.threats)if(threat.active&&threat.brain&&visible.has(threat.cell))
    knowledge.dangerMemory[threat.id]={cell:threat.cell,tick:state.tick,mode:threat.brain.mode};
}

export function adventureObservation(state:MazeState):AdventureObservation|undefined {
  const k=state.adventure;if(!k)return undefined;
  return {version:1,...(k.ballast?{ballast:ballastObservation(k.ballast)}:{}),title:k.ballast?'The Tideglass Ballast Hall':'The Tideglass Observatory',dials:Object.values(k.dials).map(d=>({...d})),
    inscriptions:Object.values(k.inscriptions).map(i=>structuredClone(i)),
    landmarks:Object.values(k.landmarks).map(l=>({...l,cells:[...l.cells]})),coverCells:[...k.coverCells],
    bridge:k.bridge?{...k.bridge}:null,checkpointCell:k.checkpointCell,recoveries:k.recoveries,failedCoverCells:[...k.failedCoverCells],
    hidden:k.hidden,activity:{...k.lastAction},experiments:k.experiments,
    dangerMemory:Object.entries(k.dangerMemory).map(([id,m])=>({id,...m})).sort((a,b)=>a.id.localeCompare(b.id))};
}
