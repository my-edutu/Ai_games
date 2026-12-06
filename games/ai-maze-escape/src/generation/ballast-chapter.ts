import type {NamedRng} from '../../../../packages/seeded-rng/src/index';
import type {MazeWorld} from '../state/types';
import type {BallastWorld} from '../adventure/ballast-types';

// Original authored rail grammars. The same game rules validate every seeded
// instance; neither the board nor a solved route is passed to the normal agent.
export function buildBallastChapter(rng:NamedRng):MazeWorld {
  const width=17,height=11,passages=Array<number>(width*height).fill(0),active=new Set<number>();
  const reflection=rng.nextInt('ballast-v1:orientation',4),shape=rng.nextInt('ballast-v1:grammar',3);
  const at=(x:number,z:number)=>z*width+x;
  const transform=(cell:number)=>{
    let x=cell%width,z=Math.floor(cell/width);
    if(reflection&1)x=width-1-x;if(reflection&2)z=height-1-z;
    return at(x,z);
  };
  const connect=(a:number,b:number)=>{
    const dx=b%width-a%width,dz=Math.floor(b/width)-Math.floor(a/width);
    const bits=dx===1&&dz===0?[2,8]:dx===-1&&dz===0?[8,2]:dz===1&&dx===0?[4,1]:dz===-1&&dx===0?[1,4]:null;
    if(!bits)throw new Error('ballast-v1 nonadjacent passage');
    passages[a]|=bits[0]!;passages[b]|=bits[1]!;
  };
  const path=(points:number[])=>{const ids=points.map(transform);ids.forEach(c=>active.add(c));
    for(let i=1;i<ids.length;i++)connect(ids[i-1]!,ids[i]!);};
  const room=(x0:number,x1:number,z0:number,z1:number)=>{
    const ids:number[]=[];
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const cell=at(x,z);ids.push(transform(cell));active.add(transform(cell));
      if(x<x1)connect(transform(cell),transform(cell+1));
      if(z<z1)connect(transform(cell),transform(cell+width));
    }
    return ids;
  };
  const landing=room(1,3,4,6),hall=room(5,11,2,8),harbor=room(12,15,4,6);
  path([at(3,5),at(4,5),at(5,5)]);
  // A separate walkable northern approach makes circling a loaded track real.
  path([at(3,4),at(4,4),at(4,3),at(5,3)]);
  path([at(11,5),at(12,5)]);
  const row=shape===1?4:5;
  const rails=[...Array.from({length:5},(_,i)=>at(6+i,row)),
    ...Array.from({length:shape===1?4:5},(_,i)=>at(8,(shape===1?4:3)+i)),at(7,row+1)];
  if(shape===1)rails.push(at(7,6),at(9,6));
  if(shape===2)rails.push(at(8,6),at(9,6),at(10,6));
  const railCells=[...new Set(rails.map(transform))].sort((a,b)=>a-b);
  const start=transform(at(1,5)),exit=transform(at(15,6)),outside=transform(at(15,7));
  connect(exit,outside);
  // Unvisited exterior space has exactly one connection, beyond the hidden
  // exit. It cannot bypass the physical counterweight bridge.
  const seen=new Set<number>([outside]),queue=[outside];
  for(let i=0;i<queue.length;i++){
    const cell=queue[i]!,x=cell%width,z=Math.floor(cell/width);
    for(const [dx,dz] of [[0,-1],[1,0],[0,1],[-1,0]]){
      const nx=x+dx!,nz=z+dz!;if(nx<0||nx>=width||nz<0||nz>=height)continue;
      const next=at(nx,nz);if(active.has(next)||seen.has(next))continue;
      seen.add(next);queue.push(next);connect(cell,next);
    }
  }
  // Any enclosed non-playable pocket has one real entrance, never a bypass.
  for(let origin=0;origin<width*height;origin++){
    if(active.has(origin)||seen.has(origin))continue;
    const pocket=[origin];seen.add(origin);let entrance:[number,number]|null=null;
    for(let i=0;i<pocket.length;i++){
      const cell=pocket[i]!,x=cell%width,z=Math.floor(cell/width);
      for(const [dx,dz]of [[0,-1],[1,0],[0,1],[-1,0]]){
        const nx=x+dx!,nz=z+dz!;if(nx<0||nx>=width||nz<0||nz>=height)continue;
        const next=at(nx,nz);if(active.has(next)){entrance??=[cell,next];continue;}
        if(seen.has(next))continue;seen.add(next);pocket.push(next);connect(cell,next);
      }
    }
    if(!entrance)throw new Error('ballast-v1 courtyard without entrance');
    connect(entrance[0],entrance[1]);
  }
  const swap=rng.nextInt('ballast-v1:loads',2)===1;
  const massA=swap?2:1,massB=swap?1:2;
  const ballast:BallastWorld={version:1,variant:shape*4+reflection,
    grammar:shape===0?'crossing':shape===1?'long-siding':'dogleg',solved:false,releaseProof:null,
    trolleys:[{id:'amber-trolley',cell:transform(at(8,row)),mass:massA,lastMovedTick:-1},
      {id:'jade-trolley',cell:transform(at(7,row)),mass:massB,lastMovedTick:-1}],
    plates:[{id:'harbor-load',cell:transform(at(10,shape===2?6:row)),requiredMass:massA},
      {id:'tower-load',cell:transform(at(8,shape===1?7:3)),requiredMass:massB}],
    railCells,winch:{id:'return-winch',cell:transform(at(3,5))},pushHistory:[],bridgeId:'ballast-bridge',
    landmarks:[{id:'rope-landing',title:'The Rope Landing',style:'landing',cells:landing},
      {id:'ballast-hall',title:'The Ballast Hall',style:'ballast',cells:hall},
      {id:'return-house',title:'The Return Winch',style:'winch',cells:[transform(at(3,5))]},
      {id:'quiet-harbor',title:'The Quiet Harbor',style:'conservatory',cells:harbor}],
    coverCells:[at(5,3),at(5,7),at(10,8),at(10,2)].map(transform)};
  const route=[at(10,2),at(11,2),at(11,3),at(10,3)].map(transform),guardian=route[0]!;
  return {schemaVersion:1,layoutId:'tideglass-ballast-v1',width,height,profile:'chambers',passages,start,exit,
    keys:[],traps:[],clues:[],blockedCells:[],checkpoints:[start,transform(at(5,7))],
    doors:[{id:ballast.bridgeId,a:transform(at(11,5)),b:transform(at(12,5)),requiredKeyId:null,
      requiredMechanismId:'weighted-ballast',open:false,critical:true,temporaryUntilTick:null}],
    threats:[{id:'threat-1',cell:guardian,route,routeIndex:0,direction:1,lastSeenTick:null,active:true,
      brain:{mode:'patrol',lastKnownCell:null,evidenceTick:-1,searchUntilTick:0,suspicion:0,
        facing:route[1]!-guardian,homeCell:guardian,patrolCursor:0}}],ballast};
}
