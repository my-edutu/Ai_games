import type {MazeWorld} from '../state/types';
import {passageNeighbors} from '../generation/solver';

// This validator owns full truth. Its witness is never supplied to the agent.
// State is position × two ternary rotors × two read flags: at most 6,732 nodes.
export function solveResonanceWorld(world:MazeWorld):{cells:number[];keyOrder:string[];doorOrder:string[];expansions:number}|null {
  const puzzle=world.adventure;if(!puzzle||puzzle.dials.length!==2||puzzle.inscriptions.length!==2)return null;
  const tide=puzzle.dials.find(d=>d.symbol==='tide'),sun=puzzle.dials.find(d=>d.symbol==='sun');
  if(!tide||!sun||puzzle.targetSetting<0||puzzle.targetSetting>2||puzzle.offset<1||puzzle.offset>2)return null;
  if(puzzle.inscriptions.find(i=>i.fact.kind==='tide')?.fact.value!==puzzle.targetSetting
    ||puzzle.inscriptions.find(i=>i.fact.kind==='sun-offset')?.fact.value!==puzzle.offset)return null;
  const size=world.width*world.height,capacity=size*36;
  const encode=(cell:number,t:number,s:number,read:number)=>(((read*3+t)*3+s)*size)+cell;
  const decode=(n:number)=>{const cell=n%size;n=Math.floor(n/size);const s=n%3;n=Math.floor(n/3);return{cell,s,t:n%3,read:Math.floor(n/3)};};
  const first=encode(world.start,tide.setting,sun.setting,0),parent=new Int32Array(capacity);parent.fill(-2);parent[first]=-1;
  const queue=[first];let goal=-1;
  for(let q=0;q<queue.length;q++){
    const id=queue[q]!,{cell,t,s,read}=decode(id);
    if(cell===world.exit&&read===3){goal=id;break;}
    const candidates:number[]=[];
    for(const next of passageNeighbors(world,cell)){
      if(world.blockedCells.includes(next)||world.traps.includes(next))continue;
      const door=world.doors.find(d=>(d.a===cell&&d.b===next)||(d.b===cell&&d.a===next));
      if(door&&!door.open&&(!door.requiredMechanismId||t!==puzzle.targetSetting||s!==(t+puzzle.offset)%3))continue;
      candidates.push(encode(next,t,s,read));
    }
    for(let i=0;i<puzzle.inscriptions.length;i++)if(puzzle.inscriptions[i]!.cell===cell)candidates.push(encode(cell,t,s,read|(1<<i)));
    if(cell===tide.cell)candidates.push(encode(cell,(t+1)%3,s,read));
    if(cell===sun.cell)candidates.push(encode(cell,t,(s+1)%3,read));
    for(const next of candidates)if(parent[next]===-2){parent[next]=id;queue.push(next);}
  }
  if(goal<0)return null;
  const cells:number[]=[];for(let at=goal;at!==-1;at=parent[at]!)cells.push(decode(at).cell);cells.reverse();
  return {cells,keyOrder:[],doorOrder:[puzzle.bridgeId],expansions:queue.length};
}
