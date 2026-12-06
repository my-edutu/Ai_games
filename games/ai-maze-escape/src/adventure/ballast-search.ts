import type {MazeAction} from '../../../../packages/game-contracts/src/index';
import type {BallastPlate,BallastTrolley} from './ballast-types';
import {BALLAST_SEARCH_LIMIT} from './ballast-types';

// Pure, bounded mechanics search. Callers construct this model explicitly:
// policy from learned cells, generation validator from complete truth. This
// module has no MazeWorld, seed, guardian brain or hidden-state input.
export interface BallastSearchModel {
  width:number;
  currentCell:number;
  neighbors:ReadonlyMap<number,readonly number[]>;
  railCells:readonly number[];
  trolleys:ReadonlyArray<Pick<BallastTrolley,'id'|'cell'|'mass'>>;
  plates:readonly BallastPlate[];
}
export interface BallastSearchResult {
  status:'solved'|'incomplete'|'budget';
  actions:MazeAction[];
  cells:number[];
  expansions:number;
  pushes:number;
}
export function ballastMatches(trolleys:ReadonlyArray<Pick<BallastTrolley,'cell'|'mass'>>,plates:readonly BallastPlate[]):boolean {
  return plates.length===2&&trolleys.length===2&&plates.every(p=>trolleys.some(t=>t.cell===p.cell&&t.mass===p.requiredMass));
}
export function searchBallast(model:BallastSearchModel,limit=BALLAST_SEARCH_LIMIT):BallastSearchResult {
  const budget=Math.max(1,Math.min(BALLAST_SEARCH_LIMIT,Math.floor(limit))),rails=new Set(model.railCells);
  const trolleys=[...model.trolleys].sort((a,b)=>a.id.localeCompare(b.id));
  const empty=(status:BallastSearchResult['status'],expansions=0):BallastSearchResult=>({status,actions:[],cells:[],expansions,pushes:0});
  if(model.width!==17||model.neighbors.size>187||model.railCells.length>24)return empty('incomplete');
  if(trolleys.length!==2||model.plates.length!==2||!model.neighbors.has(model.currentCell))return empty('incomplete');
  const flood=(start:number,positions:number[])=>{
    const occupied=new Set(positions),parent=new Map<number,number|null>([[start,null]]),queue=[start];
    for(let q=0;q<queue.length;q++)for(const next of model.neighbors.get(queue[q]!)??[]){
      if(occupied.has(next)||parent.has(next)||!model.neighbors.has(next)
        ||!model.neighbors.get(next)!.includes(queue[q]!))continue;
      parent.set(next,queue[q]!);queue.push(next);
    }
    return {parent,region:Math.min(...queue)};
  };
  type Node={cell:number;positions:number[];parent:number;segment:MazeAction[];pushes:number};
  const nodes:Node[]=[{cell:model.currentCell,positions:trolleys.map(t=>t.cell),parent:-1,segment:[],pushes:0}];
  const firstFlood=flood(model.currentCell,nodes[0]!.positions);
  const visited=new Set([`${nodes[0]!.positions.join(',')}:${firstFlood.region}`]);
  let expansions=0,capped=false;
  for(let q=0;q<nodes.length;q++){
    if(expansions>=budget)return empty('budget',expansions);
    const node=nodes[q]!;expansions++;
    if(ballastMatches(trolleys.map((t,i)=>({...t,cell:node.positions[i]!})),model.plates)){
      const segments:MazeAction[][]=[];for(let n=q;n>0;n=nodes[n]!.parent)segments.push(nodes[n]!.segment);
      const actions=segments.reverse().flat(),cells=[model.currentCell];let current=model.currentCell;
      for(const a of actions){current=a.targetCell!;cells.push(current);}
      return {status:'solved',actions,cells,expansions,pushes:node.pushes};
    }
    const reach=flood(node.cell,node.positions);
    for(let i=0;i<trolleys.length;i++)for(const delta of [-model.width,1,model.width,-1]){
      const from=node.positions[i]!,to=from+delta,stance=from-delta;
      if(!rails.has(to)||node.positions.includes(to)||!reach.parent.has(stance)
        ||!model.neighbors.get(stance)?.includes(from)||!model.neighbors.get(from)?.includes(stance)
        ||!model.neighbors.get(from)?.includes(to)||!model.neighbors.get(to)?.includes(from))continue;
      const positions=[...node.positions];positions[i]=to;
      const signature=`${positions.join(',')}:${flood(from,positions).region}`;
      if(visited.has(signature))continue;if(nodes.length>=budget){capped=true;continue;}visited.add(signature);
      const route:number[]=[];for(let at:number|null=stance;at!==null;at=reach.parent.get(at)??null)route.push(at);
      route.reverse();
      nodes.push({cell:from,positions,parent:q,pushes:node.pushes+1,
        segment:[...route.slice(1).map(targetCell=>({kind:'move' as const,targetCell})),{kind:'interact',targetCell:from}]});
    }
  }
  return empty(capped?'budget':'incomplete',expansions);
}
