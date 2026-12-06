import {NamedRng} from '../../../../packages/seeded-rng/src/index';
import {checksum,stableSerialize} from '../../../../packages/replay/src/index';
import {parseMazeConfig} from '../config/schema';
import {buildBallastChapter} from '../generation/ballast-chapter';
import {passageNeighbors,solveMaze} from '../generation/solver';
import {computeVisibleCells} from '../ai/observation';
import {ballastMatches} from '../adventure/ballast-search';
import {BALLAST_HISTORY_LIMIT} from '../adventure/ballast-types';
import type {BallastPush} from '../adventure/ballast-types';
import {hasRecoverableBallastSolution} from '../adventure/ballast-solver';
import type {MazeWorld} from '../state/types';
import type {MazeSnapshotEnvelope} from './snapshot';

const CHAPTER='tideglass-ballast-v1',MODES=['patrol','investigate','pursue','search','stunned'];
function requireValue(value:unknown,label:string):asserts value {if(!value)throw new Error(label);}
function object(value:unknown,label:string){requireValue(value!==null&&typeof value==='object'&&!Array.isArray(value),label);}
function integer(value:unknown,label:string,min=0,max=Number.MAX_SAFE_INTEGER){requireValue(Number.isSafeInteger(value)&&(value as number)>=min&&(value as number)<=max,label);}
function list(value:unknown,label:string,max:number){requireValue(Array.isArray(value)&&value.length<=max,label);}
function bool(value:unknown,label:string){requireValue(typeof value==='boolean',label);}
function same(a:unknown,b:unknown,label:string){requireValue(stableSerialize(a)===stableSerialize(b),label);}
function immutableShape(w:MazeWorld){
  const p=w.ballast!;
  return {schemaVersion:w.schemaVersion,layoutId:w.layoutId,width:w.width,height:w.height,profile:w.profile,
    passages:w.passages,start:w.start,exit:w.exit,keys:w.keys,traps:w.traps,clues:w.clues,
    doors:w.doors.map(d=>({id:d.id,a:d.a,b:d.b,requiredKeyId:d.requiredKeyId,requiredMechanismId:d.requiredMechanismId,
      requiredGuardianId:d.requiredGuardianId,critical:d.critical})),
    guardians:w.threats.map(g=>({id:g.id,route:g.route,homeCell:g.brain?.homeCell})),
    puzzle:{version:p.version,variant:p.variant,grammar:p.grammar,railCells:p.railCells,plates:p.plates,winch:p.winch,
      bridgeId:p.bridgeId,landmarks:p.landmarks,coverCells:p.coverCells,trolleys:p.trolleys.map(t=>({id:t.id,mass:t.mass}))}};
}
export function isBallastSnapshot(e:MazeSnapshotEnvelope):boolean {
  return e.config?.layoutId===CHAPTER||e.state?.config?.layoutId===CHAPTER||e.state?.world?.layoutId===CHAPTER
    ||e.state?.world?.ballast!==undefined||e.state?.adventure?.ballast!==undefined;
}
export function validateBallastSnapshot(e:MazeSnapshotEnvelope):void {
  object(e.config,'config');object(e.state,'state');object(e.rng,'rng');
  const c=parseMazeConfig(e.config),s=e.state,w=s.world,k=s.adventure;
  requireValue(c.layoutId===CHAPTER,'ballast config');same(c,e.config,'canonical config');same(s.config,c,'state config disagreement');
  object(w,'world');object(k,'adventure knowledge');requireValue(!!k,'adventure knowledge');
  object(w.ballast,'ballast world');object(k.ballast,'ballast knowledge');requireValue(!w.adventure,'mixed puzzle families');
  requireValue(typeof e.seed==='string'&&e.seed.length>0,'seed');requireValue(s.seed===e.seed&&e.rng.seed===e.seed,'seed disagreement');
  requireValue(['partial-observation','oracle-test','wait-test'].includes(e.policy),'policy');
  requireValue(s.schemaVersion===1&&typeof s.runId==='string'&&s.runId.length>0,'state identity');
  integer(s.tick,'tick',0,c.maxTicks+1);integer(s.meaningfulEventTick,'meaningful tick',0,s.tick);
  requireValue(['running','result','intermission'].includes(s.lifecycle),'lifecycle');integer(s.intermissionRemaining,'intermission',0,c.intermissionTicks);
  const size=c.width*c.height;
  const cell=(n:unknown,label:string)=>integer(n,label,0,size-1);
  const cells=(values:number[],label:string,max=size,unique=true)=>{
    list(values,label,max);for(const n of values)cell(n,label);if(unique)requireValue(new Set(values).size===values.length,`${label} duplicates`);
  };
  list(w.doors,'doors',1);list(w.threats,'guardians',1);
  const p=w.ballast!,b=k.ballast!,initial=buildBallastChapter(NamedRng.fromSeed(e.seed)),original=initial.ballast!;
  list(p.trolleys,'trolleys',2);list(p.plates,'plates',2);same(immutableShape(w),immutableShape(initial),'immutable ballast shape');
  cells(w.blockedCells,'blocked cells');cells(w.checkpoints,'checkpoints');
  requireValue(initial.checkpoints.every(n=>w.checkpoints.includes(n)),'missing original checkpoint');
  requireValue(!w.blockedCells.includes(w.start)&&!w.blockedCells.includes(w.exit)&&!w.blockedCells.includes(p.winch.cell),'blocked recovery or terminal');
  const bridge=w.doors[0]!;bool(p.solved,'solved latch');bool(bridge.open,'bridge open');
  requireValue(p.solved===bridge.open&&bridge.temporaryUntilTick===null,'bridge latch disagreement');
  if(ballastMatches(p.trolleys,p.plates))requireValue(p.solved,'unreleased matching ballast');
  for(const t of p.trolleys){cell(t.cell,'trolley cell');integer(t.lastMovedTick,'trolley move tick',-1,s.tick);
    requireValue(p.railCells.includes(t.cell)&&!w.blockedCells.includes(t.cell),'trolley off rail or inside solid');}
  requireValue(new Set(p.trolleys.map(t=>t.cell)).size===2,'overlapping trolleys');
  // Reconstruct only Pip's retained push stack. Reverse cranks remove its last
  // entry, so this is a reversible-action invariant, not a generation oracle.
  const replayPushes=(history:BallastPush[],label:string)=>{
    list(history,label,BALLAST_HISTORY_LIMIT);
    const positions=new Map(original.trolleys.map(t=>[t.id,t.cell]));let previousPushTick=0,actor=initial.start;
    for(const h of history){object(h,'push entry');cell(h.from,'push from');cell(h.to,'push to');cell(h.actorFrom,'push stance');
      integer(h.tick,'push tick',1,s.tick);requireValue(h.tick>previousPushTick,'push order');
      requireValue(positions.get(h.id)===h.from&&!Array.from(positions.values()).includes(h.to),'push occupancy');
      requireValue(!Array.from(positions.values()).includes(h.actorFrom),'occupied push stance');
      requireValue(h.to-h.from===h.from-h.actorFrom&&p.railCells.includes(h.from)&&p.railCells.includes(h.to)
        &&passageNeighbors(w,h.from).includes(h.to)&&passageNeighbors(w,h.to).includes(h.from)
        &&passageNeighbors(w,h.from).includes(h.actorFrom)&&passageNeighbors(w,h.actorFrom).includes(h.from),'nonphysical push');
      // A gap may contain walking, waits, reversed experiments or a declared
      // checkpoint setback. It cannot place a pushing stance instantaneously.
      const walking=(start:number)=>solveMaze(initial,{start,goal:h.actorFrom,blockedCells:positions.values(),
        isEdgeBlocked:(a,b)=>initial.doors.some(d=>!d.open&&((d.a===a&&d.b===b)||(d.a===b&&d.b===a)))});
      let minimum=(walking(actor)?.length??Infinity)-1;
      if(previousPushTick>0&&k.recoveries>0)for(const checkpoint of w.checkpoints)
        minimum=Math.min(minimum,walking(checkpoint)?.length??Infinity);
      requireValue(h.tick-previousPushTick>=minimum+1,'impossible push timing');
      positions.set(h.id,h.to);previousPushTick=h.tick;actor=h.from;
    }
    return positions;
  };
  const positions=replayPushes(p.pushHistory,'push history');
  for(const t of p.trolleys)requireValue(positions.get(t.id)===t.cell,'trolley history disagreement');
  if(p.solved){
    object(p.releaseProof,'earned release proof');requireValue(!!p.releaseProof,'earned release proof');
    integer(p.releaseProof.tick,'release tick',1,s.tick);
    const released=replayPushes(p.releaseProof.pushes,'release push proof');
    requireValue(p.releaseProof.pushes.length>0&&p.releaseProof.pushes.at(-1)?.tick===p.releaseProof.tick,'release causation');
    requireValue(ballastMatches(original.trolleys.map(t=>({...t,cell:released.get(t.id)!})),p.plates),'unearned release proof');
    requireValue(s.stats.doorsOpened===1&&k.experiments>=p.releaseProof.pushes.length,'release accounting');
  }else requireValue(p.releaseProof===null&&s.stats.doorsOpened===0,'unearned release metadata');
  for(const g of w.threats){cell(g.cell,'guardian cell');bool(g.active,'guardian active');object(g.brain,'guardian brain');
    requireValue(!w.blockedCells.includes(g.cell)&&!p.trolleys.some(t=>t.cell===g.cell),'guardian in solid cell');
    const brain=g.brain!;requireValue(MODES.includes(brain.mode),'guardian mode');
    if(brain.lastKnownCell!==null)cell(brain.lastKnownCell,'guardian remembered cell');
    integer(brain.evidenceTick,'guardian evidence tick',-1,s.tick);integer(brain.searchUntilTick,'guardian search deadline');
    integer(brain.suspicion,'guardian suspicion',0,100);integer(brain.patrolCursor,'guardian cursor',0,g.route.length-1);
    requireValue([1,-1,w.width,-w.width].includes(brain.facing),'guardian facing');integer(g.routeIndex,'guardian route index',0,g.route.length-1);
    requireValue(g.direction===1||g.direction===-1,'guardian direction');
    if(g.lastSeenTick!==null)integer(g.lastSeenTick,'guardian defense tick',0,s.tick);
    if(g.pausedUntilTick!==undefined)integer(g.pausedUntilTick,'guardian pause');if(g.lanternParried!==undefined)bool(g.lanternParried,'guardian lantern');
  }
  object(s.explorer,'explorer');cell(s.explorer.cell,'explorer cell');integer(s.explorer.steps,'steps',0,s.tick);integer(s.explorer.health,'health',0,1);
  requireValue(!w.blockedCells.includes(s.explorer.cell)&&!p.trolleys.some(t=>t.cell===s.explorer.cell),'explorer in solid cell');
  same(s.explorer.inventory,[],'chapter inventory');cells(s.explorer.route,'travelled route',512,false);
  requireValue(s.explorer.route.at(-1)===s.explorer.cell,'route endpoint');
  const travelCount=s.explorer.steps+k.recoveries,completeRoute=travelCount<512;
  requireValue(s.explorer.route.length===Math.min(512,travelCount+1),'route accounting');
  if(completeRoute)requireValue(s.explorer.route[0]===initial.start,'route origin');
  let jumps=0;
  for(let i=1;i<s.explorer.route.length;i++)if(!passageNeighbors(w,s.explorer.route[i-1]!).includes(s.explorer.route[i]!)){
    requireValue(w.checkpoints.includes(s.explorer.route[i]!),'nonphysical travelled route');jumps++;
  }
  requireValue(jumps<=k.recoveries,'unearned route relocation');
  cells(s.visibleCells,'visible cells');cells(s.discoveredCells,'discovered cells');const discovered=new Set(s.discoveredCells);
  requireValue(s.visibleCells.every(n=>discovered.has(n)),'visible undiscovered cell');
  // Terminal movement intentionally freezes the last running perception;
  // the shared runtime does not perform another exploration scan after exit.
  if(e.policy!=='oracle-test'&&s.lifecycle==='running')same(s.visibleCells,computeVisibleCells(w,s.explorer.cell,c.visibilityRadius),'visible cell disagreement');
  // A recomputed integrity checksum is not evidence that unseen facts were
  // observed. Bound possible witnesses by real retained travel, elapsed time
  // and the irreversible gate's release time. Older truncated travel permits
  // historical possibilities, but cannot authorize an impossible tick-zero
  // sighting. Accepted audience reveals are explicit alternate evidence.
  const origins=completeRoute?[...new Set(s.explorer.route)]:Array.from({length:size},(_,n)=>n);
  const minimumWitness=[new Map<number,number>(),new Map<number,number>()];
  for(const open of [false,true]){
    const historical={...initial,blockedCells:[],doors:initial.doors.map(d=>({...d,open}))};
    const distances=new Map<number,number>([[initial.start,0]]),queue=[initial.start];
    for(let q=0;q<queue.length;q++)for(const next of passageNeighbors(historical,queue[q]!)){
      if(distances.has(next)||historical.doors.some(d=>!d.open&&((d.a===queue[q]&&d.b===next)||(d.a===next&&d.b===queue[q]))))continue;
      distances.set(next,distances.get(queue[q]!)!+1);queue.push(next);
    }
    const map=minimumWitness[Number(open)]!;
    for(const origin of origins){const earliest=distances.get(origin);if(earliest===undefined)continue;
      for(const seen of computeVisibleCells(historical,origin,c.visibilityRadius))map.set(seen,Math.min(map.get(seen)??Infinity,earliest));}
  }
  const possibleWitness=(where:number,tick:number)=>{
    if(e.policy==='oracle-test')return true;
    const gateOpen=!!p.releaseProof&&p.releaseProof.tick<=tick;
    if((minimumWitness[Number(gateOpen)]!.get(where)??Infinity)<=tick)return true;
    return Object.values(s.influence.applied).some(record=>record.effectId==='reveal-frontier'&&record.status==='applied'
      &&record.applicationCount===1&&record.tick<=tick&&record.candidateId===`reveal-frontier:${checksum({cell:where})}`);
  };
  for(const known of s.discoveredCells)requireValue(possibleWitness(known,s.tick),'unwitnessed discovered cell');
  requireValue(k.version===1&&b.version===1,'knowledge version');integer(k.recoveries,'recoveries');integer(k.experiments,'push count',p.pushHistory.length);
  if(b.lastCounterTick!==null)integer(b.lastCounterTick,'own lantern counter tick',0,s.tick);
  cell(k.checkpointCell,'checkpoint');requireValue(w.checkpoints.includes(k.checkpointCell)&&discovered.has(k.checkpointCell),'unknown checkpoint');
  bool(k.hidden,'hidden');requireValue(!k.hidden||p.coverCells.includes(s.explorer.cell),'hidden outside cover');
  cells(k.coverCells,'known cover');cells(k.failedCoverCells,'failed cover');
  requireValue([...k.coverCells,...k.failedCoverCells].every(n=>p.coverCells.includes(n)&&discovered.has(n)),'false cover memory');
  same(k.readIds,[],'rotor read ids');same(k.dials,{},'rotor memory');same(k.inscriptions,{},'rotor inscriptions');
  same(b.returnTrail,p.pushHistory,'own push memory disagreement');cells(b.railCells,'known rails');
  same(b.railCells,p.railCells.filter(n=>discovered.has(n)),'rail knowledge disagreement');
  object(b.trolleys,'known trolleys');
  for(const [id,t]of Object.entries(b.trolleys)){object(t,'known trolley');const actual=p.trolleys.find(a=>a.id===id);requireValue(!!actual,'unknown trolley');
    requireValue(t.id===id&&t.mass===actual.mass&&p.railCells.includes(t.cell)&&discovered.has(t.cell),'trolley memory identity');
    integer(t.lastSeenTick,'trolley witness tick',0,s.tick);integer(t.lastMovedTick,'remembered trolley move',-1,s.tick);
    requireValue(possibleWitness(t.cell,t.lastSeenTick),'impossible trolley witness');
  }
  object(b.plates,'known plates');
  for(const [id,plate]of Object.entries(b.plates)){object(plate,'known plate');const actual=p.plates.find(a=>a.id===id);requireValue(!!actual,'unknown plate');
    requireValue(plate.id===id&&plate.cell===actual.cell&&plate.requiredMass===actual.requiredMass&&discovered.has(plate.cell),'plate memory identity');
    bool(plate.engaged,'plate engagement');integer(plate.lastSeenTick,'plate witness tick',0,s.tick);
    requireValue(possibleWitness(plate.cell,plate.lastSeenTick),'impossible socket witness');
  }
  if(b.winch!==null){object(b.winch,'known winch');requireValue(b.winch.id===p.winch.id&&b.winch.cell===p.winch.cell&&discovered.has(b.winch.cell),'winch memory identity');bool(b.winch.instructionsRead,'winch instructions');}
  object(k.landmarks,'known landmarks');
  for(const [id,l]of Object.entries(k.landmarks)){object(l,'landmark');const actual=p.landmarks.find(a=>a.id===id);requireValue(!!actual,'unknown landmark');
    requireValue(l.id===id&&l.title===actual.title&&l.style===actual.style,'landmark identity');cells(l.cells,'landmark cells');
    requireValue(l.cells.every(n=>actual.cells.includes(n)&&discovered.has(n)),'undiscovered landmark');}
  if(k.bridge!==null){object(k.bridge,'known bridge');requireValue(k.bridge.id===bridge.id&&k.bridge.a===bridge.a&&k.bridge.b===bridge.b,'bridge memory identity');
    bool(k.bridge.open,'remembered bridge');requireValue(!k.bridge.open||bridge.open,'unearned bridge memory');
    requireValue(discovered.has(bridge.a)||discovered.has(bridge.b),'undiscovered bridge');}
  object(k.dangerMemory,'guardian memory');
  for(const [id,m]of Object.entries(k.dangerMemory)){object(m,'guardian memory entry');requireValue(w.threats.some(g=>g.id===id),'unknown guardian memory');
    cell(m.cell,'guardian memory cell');integer(m.tick,'guardian memory tick',0,s.tick);requireValue(MODES.includes(m.mode)&&discovered.has(m.cell),'guardian memory state');}
  if(k.lastNoise!==null){object(k.lastNoise,'noise');cell(k.lastNoise.cell,'noise cell');integer(k.lastNoise.tick,'noise tick',0,s.tick);integer(k.lastNoise.strength,'noise strength',0,5);}
  object(k.lastAction,'last action');cell(k.lastAction.cell,'last action cell');integer(k.lastAction.tick,'action tick',0,s.tick);
  requireValue(['travel','read','push','return','hide','recover'].includes(k.lastAction.kind)&&typeof k.lastAction.label==='string'&&k.lastAction.label.length<=240,'action');
  object(s.belief,'belief');object(s.belief.cells,'belief cells');integer(s.belief.revision,'belief revision');integer(s.belief.lastUpdatedTick,'belief tick',0,s.tick);
  for(const [id,entry]of Object.entries(s.belief.cells)){object(entry,'belief cell');cell(entry.cell,'belief cell id');requireValue(id===String(entry.cell)&&discovered.has(entry.cell),'false belief identity');
    cells(entry.neighbors,'believed neighbors',4);same([...entry.neighbors].sort((a,b)=>a-b),passageNeighbors(w,entry.cell).sort((a,b)=>a-b),'false believed passage');
    integer(entry.lastSeenTick,'cell witness tick',0,s.tick);integer(entry.confidencePermille,'cell confidence',0,1000);integer(entry.visits,'cell visits');
    for(const flag of [entry.trap,entry.blocked,entry.checkpoint,entry.clue,entry.exit])bool(flag,'belief flag');
    requireValue(possibleWitness(entry.cell,entry.lastSeenTick),'impossible cell witness');
    requireValue(entry.exit===(entry.cell===w.exit)&&entry.trap===w.traps.includes(entry.cell)&&entry.clue===w.clues.includes(entry.cell),'false immutable belief fact');
    requireValue(!entry.blocked||w.blockedCells.includes(entry.cell),'false blocked memory');
    requireValue(!entry.checkpoint||w.checkpoints.includes(entry.cell),'false checkpoint memory');
    if(s.visibleCells.includes(entry.cell)&&entry.lastSeenTick===s.tick)
      requireValue(entry.blocked===w.blockedCells.includes(entry.cell)&&entry.checkpoint===w.checkpoints.includes(entry.cell),'false visible belief fact');}
  cells(s.belief.frontiers,'frontiers');object(s.belief.doors,'belief doors');
  for(const [id,d]of Object.entries(s.belief.doors)){requireValue(id===bridge.id&&d.id===id&&d.a===bridge.a&&d.b===bridge.b&&d.requiredKeyId===null,'believed door');
    bool(d.open,'belief door open');requireValue(!d.open||bridge.open,'belief unearned door');integer(d.lastSeenTick,'door witness tick',0,s.tick);}
  same(s.belief.keys,{},'belief keys');object(s.belief.threats,'belief threats');
  for(const [id,t]of Object.entries(s.belief.threats)){requireValue(w.threats.some(g=>g.id===id)&&t.id===id,'believed guardian identity');cell(t.cell,'believed guardian cell');integer(t.lastSeenTick,'threat witness tick',0,s.tick);}
  object(s.ai,'ai');cells(s.ai.recentCells,'recent cells',64,false);cells(s.ai.plannedPath,'planned route',size,false);if(s.ai.targetCell!==null)cell(s.ai.targetCell,'goal');
  requireValue(Number.isFinite(s.ai.confidence)&&s.ai.confidence>=0&&s.ai.confidence<=1,'intent confidence');
  for(const n of [s.ai.decisions,s.ai.fallbackCount,s.ai.replans,s.ai.nodeExpansions])integer(n,'ai counter');
  object(s.stats,'stats');for(const n of Object.values(s.stats))integer(n,'stat counter');
  object(s.influence,'influence');list(s.influence.queued,'influence queue',32);object(s.influence.applied,'influence records');list(s.influence.seenIds,'influence ids',512);
  cells(s.influence.hintPath,'hint path',12,false);object(s.influence.chatVsAi,'audience state');
  for(const n of [s.influence.fogUntilTick,s.influence.hintUntilTick,s.influence.threatPauseUntilTick,s.influence.chatVsAi.roundsCompleted,s.influence.chatVsAi.pressure])integer(n,'influence counter');
  if(s.lifecycle==='running')requireValue(s.result===undefined,'running result');
  else {object(s.result,'terminal result');requireValue(s.result?.tick===s.tick,'terminal tick');if(s.result?.reason==='escape')requireValue(s.explorer.cell===w.exit&&p.solved,'false escape');}
  requireValue(hasRecoverableBallastSolution(w,s.explorer.cell),'unrecoverable restored ballast configuration');
  object(e.rng.streams,'rng streams');for(const n of Object.values(e.rng.streams))integer(n,'rng stream',0,0xffffffff);
  integer(e.nextEventSeq,'next event sequence');list(e.events,'events',1000000);let previous=-1;
  for(const event of e.events){object(event,'event');integer(event.seq,'event sequence',0,e.nextEventSeq-1);requireValue(event.seq>previous,'unordered events');
    previous=event.seq;integer(event.tick,'event tick');requireValue(typeof event.type==='string','event type');}
}
