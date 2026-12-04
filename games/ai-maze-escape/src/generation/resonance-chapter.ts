import type {NamedRng} from '../../../../packages/seeded-rng/src/index';
import type {MazeWorld} from '../state/types';
import type {AdventureLandmark} from '../adventure/types';

// A versioned room grammar: seeded reflection, an optional traversable archive
// route, and independent symbolic constraints. Cosmetic randomness never enters
// this stream. The bridge is the only connection to the final conservatory.
export function buildResonanceChapter(rng:NamedRng):MazeWorld {
  const width=17,height=11,passages=Array<number>(width*height).fill(0),active=new Set<number>();
  const variant=rng.nextInt('resonance-v1:topology',8);
  const transform=(cell:number)=>{
    let x=cell%width,z=Math.floor(cell/width);
    if(variant&1)x=width-1-x;if(variant&2)z=height-1-z;
    return z*width+x;
  };
  const connect=(a:number,b:number)=>{
    const dx=b%width-a%width,dz=Math.floor(b/width)-Math.floor(a/width);
    const bits=dx===1&&dz===0?[2,8]:dx===-1&&dz===0?[8,2]:dz===1&&dx===0?[4,1]:dz===-1&&dx===0?[1,4]:null;
    if(!bits)throw new Error('resonance-v1 nonadjacent passage');
    passages[a]|=bits[0]!;passages[b]|=bits[1]!;
  };
  const path=(cells:number[])=>{const ids=cells.map(transform);ids.forEach(cell=>active.add(cell));for(let i=1;i<ids.length;i++)connect(ids[i-1]!,ids[i]!);};
  const room=(z0:number,z1:number,x0:number,x1:number)=>{
    const cells:number[]=[];
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      const cell=z*width+x;cells.push(cell);active.add(transform(cell));
      if(x<x1)connect(transform(cell),transform(cell+1));
      if(z<z1)connect(transform(cell),transform(cell+width));
    }
    return cells.map(transform);
  };
  const landmarks:AdventureLandmark[]=[
    {id:'echo-landing',title:'Echo Landing',style:'landing',cells:room(2,4,1,4)},
    {id:'tidal-orrery',title:'The Tidal Orrery',style:'orrery',cells:room(3,7,7,10)},
    {id:'star-archive',title:'The Star Archive',style:'archive',cells:room(1,2,8,11)},
    {id:'glass-conservatory',title:'The Glass Conservatory',style:'conservatory',cells:room(5,7,12,15)},
  ];
  path([72,73,74,75]); // west passage to the orrery
  path([71,88,105,106,107,108,109]); // a distinct lower route, useful during pursuit
  path([59,42]); // archive stair is an actual reciprocal connection
  if(variant&4)path([38,39,40,41,42]); // upper alternative, no bridge bypass
  path([112,113,114]);
  path([134,151,168]);
  const start=transform(36),exit=transform(168),outside=transform(185);
  connect(exit,outside);
  const seen=new Set<number>([outside]),queue=[outside];
  for(let i=0;i<queue.length;i++){
    const cell=queue[i]!,x=cell%width,z=Math.floor(cell/width);
    for(const [dx,dz] of [[0,-1],[1,0],[0,1],[-1,0]]){
      const nx=x+dx!,nz=z+dz!;if(nx<0||nx>=width||nz<0||nz>=height)continue;
      const next=nz*width+nx;if(active.has(next)||seen.has(next))continue;
      seen.add(next);queue.push(next);connect(cell,next);
    }
  }
  // Room loops can enclose a small courtyard. Give each such component one
  // entrance (a side discovery), never two entrances that bypass the bridge.
  for(let origin=0;origin<width*height;origin++){
    if(active.has(origin)||seen.has(origin))continue;
    const pocket=[origin];seen.add(origin);let entrance:[number,number]|null=null;
    for(let i=0;i<pocket.length;i++){
      const cell=pocket[i]!,x=cell%width,z=Math.floor(cell/width);
      for(const [dx,dz] of [[0,-1],[1,0],[0,1],[-1,0]]){
        const nx=x+dx!,nz=z+dz!;if(nx<0||nx>=width||nz<0||nz>=height)continue;
        const next=nz*width+nx;
        if(active.has(next)){entrance??=[cell,next];continue;}
        if(seen.has(next))continue;seen.add(next);pocket.push(next);connect(cell,next);
      }
    }
    if(!entrance)throw new Error('resonance-v1 courtyard has no boundary');
    connect(entrance[0],entrance[1]);
  }
  const target=rng.nextInt('resonance-v1:constraints',3),offset=1+rng.nextInt('resonance-v1:constraints',2);
  const tideInitial=(target+1+rng.nextInt('resonance-v1:initial-dials',2))%3;
  const sunInitial=(target+offset+1+rng.nextInt('resonance-v1:initial-dials',2))%3;
  const clueSwap=rng.nextInt('resonance-v1:inscriptions',2)===1;
  const tideClue=transform(clueSwap?27:35),sunClue=transform(clueSwap?35:27);
  const route=[76,77,94,111,110,93].map(transform),guardian=route[2]!;
  return {schemaVersion:1,layoutId:'tideglass-resonance-v1',width,height,profile:'chambers',passages,start,exit,
    keys:[],traps:[],blockedCells:[],clues:[tideClue,sunClue].sort((a,b)=>a-b),checkpoints:[start,transform(126)],
    doors:[{id:'resonance-bridge',a:transform(112),b:transform(113),requiredKeyId:null,requiredMechanismId:'twin-sluice',open:false,critical:true,temporaryUntilTick:null}],
    threats:[{id:'threat-1',cell:guardian,route,routeIndex:2,direction:1,lastSeenTick:null,active:true,
      brain:{mode:'patrol',lastKnownCell:null,evidenceTick:-1,searchUntilTick:0,suspicion:0,facing:transform(111)-guardian,homeCell:guardian,patrolCursor:2}}],
    adventure:{version:1,variant,targetSetting:target,offset,solved:false,
      dials:[{id:'tide-dial',cell:transform(71),symbol:'tide',setting:tideInitial,modulus:3,lastTurnTick:-1},
        {id:'sun-dial',cell:transform(126),symbol:'sun',setting:sunInitial,modulus:3,lastTurnTick:-1}],
      inscriptions:[{id:'tide-inscription',cell:tideClue,title:'The tide inscription',fact:{kind:'tide',value:target,modulus:3}},
        {id:'sun-inscription',cell:sunClue,title:'The sun inscription',fact:{kind:'sun-offset',value:offset,modulus:3}}],
      landmarks,coverCells:[92,109,43,70].map(transform),bridgeId:'resonance-bridge'}};
}
