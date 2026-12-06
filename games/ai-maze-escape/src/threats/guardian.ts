import type {MazeEvent,MazeState,MazeWorld,MazeThreat} from '../state/types';
import {passageNeighbors,solveMaze} from '../generation/solver';

function closed(world:MazeWorld,a:number,b:number):boolean {
  return world.doors.some(d=>!d.open&&((d.a===a&&d.b===b)||(d.a===b&&d.b===a)));
}
function path(world:MazeWorld,a:number,b:number){return solveMaze(world,{start:a,goal:b,
  blockedCells:[...world.blockedCells,...(world.ballast?.trolleys.map(t=>t.cell)??[])],isEdgeBlocked:(x,y)=>closed(world,x,y)});}
// A trolley is solid to feet but can itself be the audible source. Acoustic
// distance follows passages and closed barriers without deleting that source.
function acousticPath(world:MazeWorld,a:number,b:number){return solveMaze(world,{start:a,goal:b,
  blockedCells:world.blockedCells,isEdgeBlocked:(x,y)=>closed(world,x,y)});}
function evidencePath(world:MazeWorld,a:number,b:number){
  if(!world.ballast?.trolleys.some(t=>t.cell===b))return path(world,a,b);
  // Stop beside an occupied source instead of trying to walk through it.
  return passageNeighbors(world,b).filter(n=>!closed(world,b,n))
    .map(cell=>({cell,route:path(world,a,cell)})).filter(item=>item.route)
    .sort((x,y)=>x.route!.length-y.route!.length||x.cell-y.cell)[0]?.route??null;
}
export function guardianSees(world:MazeWorld,g:MazeThreat,target:number,hidden=false):boolean {
  const dx=target%world.width-g.cell%world.width,dz=Math.floor(target/world.width)-Math.floor(g.cell/world.width);
  const distance=Math.abs(dx)+Math.abs(dz);
  if(distance===0)return true;
  if(hidden||distance>4||(dx!==0&&dz!==0))return false;
  const offset=dx?Math.sign(dx):Math.sign(dz)*world.width;
  if(distance>1&&g.brain?.mode==='patrol'&&g.brain.facing===-offset)return false;
  let cell=g.cell;
  for(let i=0;i<distance;i++){
    const next=cell+offset;if(world.blockedCells.includes(next)||world.ballast?.trolleys.some(t=>t.cell===next)
      ||!passageNeighbors(world,cell).includes(next)||closed(world,cell,next))return false;
    cell=next;
  }
  return true;
}

export function stepAdventureGuardians(state:MazeState,options:{lanternCounter?:boolean}={}) {
  const next=structuredClone(state),events:Omit<MazeEvent,'seq'>[]=[],k=next.adventure!;
  let encounters=0,captured=false;
  for(const g of next.world.threats){
    if(!g.active||!g.brain)continue;
    const brain=g.brain,oldMode=brain.mode;
    if((g.pausedUntilTick??0)>next.tick)continue;
    if(g.cell===next.explorer.cell&&brain.mode!=='stunned'){captured=true;encounters++;continue;}
    if(brain.mode==='stunned'){brain.mode='search';brain.searchUntilTick=next.tick+5;g.lanternParried=false;}
    const sees=guardianSees(next.world,g,next.explorer.cell,k.hidden);
    const noise=k.lastNoise?.tick===next.tick?k.lastNoise:null;
    const heardPath=noise?acousticPath(next.world,g.cell,noise.cell):null;
    if(sees){brain.mode='pursue';brain.lastKnownCell=next.explorer.cell;brain.evidenceTick=next.tick;brain.suspicion=100;}
    else if(noise&&heardPath&&heardPath.length-1<=noise.strength){
      brain.mode='investigate';brain.lastKnownCell=noise.cell;brain.evidenceTick=next.tick;brain.suspicion=65;
    }else if(brain.mode==='pursue'){brain.mode='search';brain.searchUntilTick=next.tick+8;brain.suspicion=70;}
    else if((brain.mode==='search'||brain.mode==='investigate')&&next.tick-brain.evidenceTick>10){
      brain.mode='patrol';brain.lastKnownCell=null;brain.suspicion=0;
    }
    const distance=Math.abs(g.cell%next.world.width-next.explorer.cell%next.world.width)
      +Math.abs(Math.floor(g.cell/next.world.width)-Math.floor(next.explorer.cell/next.world.width));
    // A visible aimed lantern is a finite defensive interaction, independent
    // of puzzle progress. No offscreen target or permanent stun is permitted.
    if(options.lanternCounter&&!k.hidden&&next.visibleCells.includes(g.cell)&&distance<=2
      &&guardianSees(next.world,{...g,brain:{...brain,mode:'pursue'}},next.explorer.cell,false)
      &&next.tick-(g.lastSeenTick??-100)>=9){
      brain.mode='stunned';brain.suspicion=0;g.lanternParried=true;g.pausedUntilTick=next.tick+3;g.lastSeenTick=next.tick;
      if(k.ballast)k.ballast.lastCounterTick=next.tick;
      events.push({tick:next.tick,type:'guardian-lantern-parry',data:{id:g.id,cell:g.cell}});
    }else{
      const cadence=brain.mode==='pursue'?2:3;
      if(next.tick%cadence===0){
        let target:number|null=brain.lastKnownCell;
        if(brain.mode==='patrol'){
          if(g.cell===g.route[brain.patrolCursor])brain.patrolCursor=(brain.patrolCursor+1)%g.route.length;
          target=g.route[brain.patrolCursor]??brain.homeCell;
        }else if(target===g.cell){
          brain.mode='search';
          // Search expands around the last actual evidence; selecting among
          // legal neighbors uses time only as deterministic sweep ordering.
          const options=passageNeighbors(next.world,g.cell).filter(n=>!closed(next.world,g.cell,n)&&!next.world.ballast?.trolleys.some(t=>t.cell===n)).sort((a,b)=>a-b);
          target=options[Math.floor(next.tick/3)%Math.max(1,options.length)]??null;
        }
        if(target!==null){const route=evidencePath(next.world,g.cell,target),destination=route?.[1];
          if(destination!==undefined){const from=g.cell;g.cell=destination;brain.facing=destination-from;
            events.push({tick:next.tick,type:'threat-move',data:{id:g.id,cell:g.cell}});}
          else if(route?.length===1&&next.world.ballast?.trolleys.some(t=>t.cell===target)&&!noise){
            brain.mode='search';brain.searchUntilTick=next.tick+5;
          }
        }
      }
    }
    if(oldMode!==brain.mode&&next.visibleCells.includes(g.cell))events.push({tick:next.tick,type:'guardian-state-changed',data:{id:g.id,mode:brain.mode,cell:g.cell}});
    if(g.cell===next.explorer.cell&&brain.mode!=='stunned'){captured=true;encounters++;}
    else if(passageNeighbors(next.world,next.explorer.cell).includes(g.cell))encounters++;
  }
  next.stats.threatEncounters+=encounters;
  return {state:next,events,captured,encounters};
}
