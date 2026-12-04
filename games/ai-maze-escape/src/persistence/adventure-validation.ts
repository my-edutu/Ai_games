import {NamedRng} from '../../../../packages/seeded-rng/src/index';
import {stableSerialize} from '../../../../packages/replay/src/index';
import {parseMazeConfig} from '../config/schema';
import {buildResonanceChapter} from '../generation/resonance-chapter';
import {passageNeighbors} from '../generation/solver';
import {solveResonanceWorld} from '../adventure/solver';
import type {MazeWorld} from '../state/types';
import type {MazeSnapshotEnvelope} from './snapshot';

const CHAPTER='tideglass-resonance-v1';
const MODES=['patrol','investigate','pursue','search','stunned'];
function requireValue(condition:unknown,label:string):asserts condition {
  if(!condition)throw new Error(label);
}
function object(value:unknown,label:string):void {
  requireValue(value!==null&&typeof value==='object'&&!Array.isArray(value),label);
}
function integer(value:unknown,label:string,min=0,max=Number.MAX_SAFE_INTEGER):void {
  requireValue(Number.isSafeInteger(value)&&(value as number)>=min&&(value as number)<=max,label);
}
function list(value:unknown,label:string,max=1000000):void {
  requireValue(Array.isArray(value)&&value.length<=max,label);
}
function bool(value:unknown,label:string):void {requireValue(typeof value==='boolean',label);}
function same(actual:unknown,expected:unknown,label:string):void {
  requireValue(stableSerialize(actual)===stableSerialize(expected),label);
}

// Runtime state is not a newly spawned level. Do not call the generation
// validator: an honest pursuit/recovery may put Thornback at the initial spawn.
// This projection includes only fields that this version cannot mutate.
function immutableShape(world:MazeWorld) {
  const p=world.adventure!;
  return {schemaVersion:world.schemaVersion,layoutId:world.layoutId,width:world.width,height:world.height,
    profile:world.profile,passages:world.passages,start:world.start,exit:world.exit,keys:world.keys,
    traps:world.traps,clues:world.clues,
    doors:world.doors.map(d=>({id:d.id,a:d.a,b:d.b,requiredKeyId:d.requiredKeyId,
      requiredMechanismId:d.requiredMechanismId,requiredGuardianId:d.requiredGuardianId,critical:d.critical})),
    guardians:world.threats.map(g=>({id:g.id,route:g.route,homeCell:g.brain?.homeCell})),
    puzzle:{version:p.version,variant:p.variant,targetSetting:p.targetSetting,offset:p.offset,
      bridgeId:p.bridgeId,inscriptions:p.inscriptions,landmarks:p.landmarks,coverCells:p.coverCells,
      dials:p.dials.map(d=>({id:d.id,cell:d.cell,symbol:d.symbol,modulus:d.modulus}))}};
}

export function isAdventureSnapshot(envelope:MazeSnapshotEnvelope):boolean {
  return envelope.config?.layoutId===CHAPTER||envelope.state?.config?.layoutId===CHAPTER
    ||envelope.state?.world?.layoutId===CHAPTER||envelope.state?.adventure!==undefined
    ||envelope.state?.world?.adventure!==undefined;
}

export function validateAdventureSnapshot(envelope:MazeSnapshotEnvelope):void {
  object(envelope.config,'config');object(envelope.state,'state');object(envelope.rng,'rng');
  const c=parseMazeConfig(envelope.config),s=envelope.state,w=s.world,k=s.adventure;
  requireValue(c.layoutId===CHAPTER,'chapter config');same(c,envelope.config,'canonical config');
  same(s.config,c,'state config disagreement');object(w,'world');object(k,'adventure knowledge');
  requireValue(!!k,'adventure knowledge');object(w.adventure,'chapter puzzle');
  requireValue(typeof envelope.seed==='string'&&envelope.seed.length>0,'seed');
  requireValue(s.seed===envelope.seed&&envelope.rng.seed===envelope.seed,'seed disagreement');
  requireValue(['partial-observation','oracle-test','wait-test'].includes(envelope.policy),'policy');
  requireValue(typeof s.runId==='string'&&s.runId.length>0&&s.schemaVersion===1,'state identity');
  integer(s.tick,'tick',0,c.maxTicks+1);integer(s.meaningfulEventTick,'meaningful tick',0,s.tick);
  requireValue(['running','result','intermission'].includes(s.lifecycle),'lifecycle');
  integer(s.intermissionRemaining,'intermission',0,c.intermissionTicks);
  const size=c.width*c.height;
  const cell=(value:unknown,label:string)=>integer(value,label,0,size-1);
  const cells=(value:number[],label:string,max=size,unique=true)=>{
    list(value,label,max);for(const n of value)cell(n,label);
    if(unique)requireValue(new Set(value).size===value.length,`${label} duplicates`);
  };
  list(w.doors,'doors',1);list(w.threats,'guardians',1);list(w.adventure!.dials,'dials',2);
  const initial=buildResonanceChapter(NamedRng.fromSeed(envelope.seed));
  same(immutableShape(w),immutableShape(initial),'immutable chapter shape');
  cells(w.blockedCells,'blocked cells');cells(w.checkpoints,'checkpoints');
  requireValue(initial.checkpoints.every(n=>w.checkpoints.includes(n)),'missing original checkpoint');
  requireValue(!w.blockedCells.includes(w.start)&&!w.blockedCells.includes(w.exit),'blocked terminal');
  const p=w.adventure!,bridge=w.doors[0]!;
  bool(p.solved,'solved latch');bool(bridge.open,'bridge open');
  requireValue(bridge.open===p.solved,'bridge latch disagreement');
  requireValue(bridge.temporaryUntilTick===null,'temporary mechanism latch');
  for(const d of p.dials){integer(d.setting,'dial setting',0,2);integer(d.lastTurnTick,'dial turn tick',-1,s.tick);}
  if(p.dials.every(d=>d.setting===(d.symbol==='tide'?p.targetSetting:(p.targetSetting+p.offset)%3)))
    requireValue(p.solved,'unreleased matching mechanism');
  for(const g of w.threats){
    cell(g.cell,'guardian cell');bool(g.active,'guardian active');object(g.brain,'guardian brain');
    requireValue(!w.blockedCells.includes(g.cell),'guardian in solid cell');
    const b=g.brain!;requireValue(MODES.includes(b.mode),'guardian mode');
    if(b.lastKnownCell!==null)cell(b.lastKnownCell,'guardian remembered cell');
    integer(b.evidenceTick,'guardian evidence tick',-1,s.tick);
    integer(b.searchUntilTick,'guardian search deadline');integer(b.suspicion,'guardian suspicion',0,100);
    integer(b.patrolCursor,'guardian patrol cursor',0,g.route.length-1);
    requireValue([1,-1,w.width,-w.width].includes(b.facing),'guardian facing');
    integer(g.routeIndex,'guardian route index',0,g.route.length-1);
    requireValue(g.direction===1||g.direction===-1,'guardian direction');
    if(g.lastSeenTick!==null)integer(g.lastSeenTick,'guardian defense tick',0,s.tick);
    if(g.pausedUntilTick!==undefined)integer(g.pausedUntilTick,'guardian pause deadline');
    if(g.lanternParried!==undefined)bool(g.lanternParried,'guardian lantern flag');
  }
  // Dynamic obstacles must retain a real interaction route. This solver has
  // no generation-only spawn-clearance or actor-overlap assertions.
  requireValue(solveResonanceWorld(w)!==null,'unsolvable restored mechanism');
  object(s.explorer,'explorer');cell(s.explorer.cell,'explorer cell');
  requireValue(!w.blockedCells.includes(s.explorer.cell),'explorer in solid cell');
  integer(s.explorer.steps,'steps',0,s.tick);integer(s.explorer.health,'health',0,1);
  same(s.explorer.inventory,[],'chapter inventory');cells(s.explorer.route,'travelled route',512,false);
  requireValue(s.explorer.route.at(-1)===s.explorer.cell,'route endpoint');
  cells(s.visibleCells,'visible cells');cells(s.discoveredCells,'discovered cells');
  const discovered=new Set(s.discoveredCells);
  requireValue(s.visibleCells.every(n=>discovered.has(n)),'visible undiscovered cell');
  requireValue(k.version===1,'knowledge version');integer(k.recoveries,'recoveries');
  integer(k.experiments,'adjustments');cell(k.checkpointCell,'checkpoint');
  requireValue(w.checkpoints.includes(k.checkpointCell)&&discovered.has(k.checkpointCell),'unknown checkpoint');
  bool(k.hidden,'hidden');requireValue(!k.hidden||p.coverCells.includes(s.explorer.cell),'hidden outside cover');
  cells(k.coverCells,'known cover');cells(k.failedCoverCells,'failed cover');
  requireValue([...k.coverCells,...k.failedCoverCells].every(n=>p.coverCells.includes(n)&&discovered.has(n)),'false cover memory');
  list(k.readIds,'read ids',2);requireValue(new Set(k.readIds).size===k.readIds.length,'duplicate read id');
  requireValue(k.readIds.every(id=>p.inscriptions.some(i=>i.id===id)),'unknown read id');
  object(k.dials,'known dials');
  for(const [id,d]of Object.entries(k.dials)){
    object(d,'known dial');const actual=p.dials.find(a=>a.id===id);requireValue(actual,'unknown dial');
    requireValue(d.id===id&&d.cell===actual.cell&&d.symbol===actual.symbol&&d.modulus===3&&discovered.has(d.cell),'dial memory identity');
    integer(d.setting,'remembered dial setting',0,2);integer(d.lastTurnTick,'remembered dial tick',-1,s.tick);
    // Remembered settings deliberately need not equal offscreen live settings.
  }
  object(k.inscriptions,'known inscriptions');
  for(const [id,i]of Object.entries(k.inscriptions)){
    object(i,'known inscription');const actual=p.inscriptions.find(a=>a.id===id);requireValue(actual,'unknown inscription');
    requireValue(i.id===id&&i.cell===actual.cell&&i.title===actual.title&&discovered.has(i.cell),'inscription memory identity');
    bool(i.read,'inscription read');requireValue(i.read===k.readIds.includes(id),'read memory disagreement');
    if(i.read)same(i.fact,actual.fact,'learned fact');else requireValue(i.fact===undefined,'unread fact leaked');
  }
  requireValue(k.readIds.every(id=>k.inscriptions[id]?.read),'read fact missing');
  object(k.landmarks,'known landmarks');
  for(const [id,l]of Object.entries(k.landmarks)){
    object(l,'known landmark');const actual=p.landmarks.find(a=>a.id===id);requireValue(actual,'unknown landmark');
    requireValue(l.id===id&&l.title===actual.title&&l.style===actual.style,'landmark identity');
    cells(l.cells,'known landmark cells');requireValue(l.cells.every(n=>actual.cells.includes(n)&&discovered.has(n)),'undiscovered landmark');
  }
  if(k.bridge!==null){
    object(k.bridge,'known bridge');requireValue(k.bridge.id===bridge.id&&k.bridge.a===bridge.a&&k.bridge.b===bridge.b,'bridge memory identity');
    bool(k.bridge.open,'remembered bridge');requireValue(!k.bridge.open||bridge.open,'unearned open memory');
    requireValue(discovered.has(bridge.a)||discovered.has(bridge.b),'undiscovered bridge');
    // A real open bridge and remembered closed bridge is an essential valid state.
  }
  object(k.dangerMemory,'guardian memory');
  for(const [id,m]of Object.entries(k.dangerMemory)){
    object(m,'guardian memory entry');requireValue(w.threats.some(g=>g.id===id),'unknown guardian memory');
    cell(m.cell,'remembered guardian cell');integer(m.tick,'guardian memory tick',0,s.tick);
    requireValue(MODES.includes(m.mode)&&discovered.has(m.cell),'guardian memory state');
  }
  if(k.lastNoise!==null){object(k.lastNoise,'noise');cell(k.lastNoise.cell,'noise cell');
    integer(k.lastNoise.tick,'noise tick',0,s.tick);integer(k.lastNoise.strength,'noise strength',0,5);}
  object(k.lastAction,'last action');cell(k.lastAction.cell,'last action cell');
  integer(k.lastAction.tick,'action tick',0,s.tick);
  requireValue(['travel','read','tune','hide','recover'].includes(k.lastAction.kind)&&typeof k.lastAction.label==='string','action');
  object(s.belief,'belief');object(s.belief.cells,'belief cells');
  integer(s.belief.revision,'belief revision');integer(s.belief.lastUpdatedTick,'belief tick',0,s.tick);
  for(const [id,b]of Object.entries(s.belief.cells)){
    object(b,'belief cell');cell(b.cell,'belief cell id');requireValue(id===String(b.cell)&&discovered.has(b.cell),'false belief identity');
    cells(b.neighbors,'believed neighbors',4);integer(b.lastSeenTick,'cell witness tick',0,s.tick);
    same([...b.neighbors].sort((a,b)=>a-b),passageNeighbors(w,b.cell).sort((a,b)=>a-b),'false believed passage');
    integer(b.confidencePermille,'cell confidence',0,1000);integer(b.visits,'cell visits');
    for(const flag of [b.trap,b.blocked,b.checkpoint,b.clue,b.exit])bool(flag,'belief flag');
  }
  cells(s.belief.frontiers,'frontiers');object(s.belief.doors,'belief doors');
  for(const [id,d]of Object.entries(s.belief.doors)){
    requireValue(id===bridge.id&&d.id===id&&d.a===bridge.a&&d.b===bridge.b&&d.requiredKeyId===null,'believed door');
    bool(d.open,'belief door open');requireValue(!d.open||bridge.open,'belief unearned door');
    integer(d.lastSeenTick,'door witness tick',0,s.tick);
  }
  same(s.belief.keys,{},'belief keys');object(s.belief.threats,'belief threats');
  for(const [id,t]of Object.entries(s.belief.threats)){
    requireValue(w.threats.some(g=>g.id===id)&&t.id===id,'believed guardian identity');
    cell(t.cell,'believed guardian cell');integer(t.lastSeenTick,'threat witness tick',0,s.tick);
  }
  object(s.ai,'ai');cells(s.ai.recentCells,'recent cells',64,false);cells(s.ai.plannedPath,'planned route',size*36,false);
  if(s.ai.targetCell!==null)cell(s.ai.targetCell,'goal');
  requireValue(Number.isFinite(s.ai.confidence)&&s.ai.confidence>=0&&s.ai.confidence<=1,'intent confidence');
  for(const n of [s.ai.decisions,s.ai.fallbackCount,s.ai.replans,s.ai.nodeExpansions])integer(n,'ai counter');
  object(s.stats,'stats');for(const n of Object.values(s.stats))integer(n,'stat counter');
  object(s.influence,'influence');list(s.influence.queued,'influence queue',32);
  object(s.influence.applied,'influence records');list(s.influence.seenIds,'influence ids',512);
  cells(s.influence.hintPath,'hint path',12,false);object(s.influence.chatVsAi,'audience state');
  for(const n of [s.influence.fogUntilTick,s.influence.hintUntilTick,s.influence.threatPauseUntilTick,
    s.influence.chatVsAi.roundsCompleted,s.influence.chatVsAi.pressure])integer(n,'influence counter');
  if(s.lifecycle==='running')requireValue(s.result===undefined,'running result');
  else {object(s.result,'terminal result');requireValue(s.result?.tick===s.tick,'terminal tick');
    if(s.result?.reason==='escape')requireValue(s.explorer.cell===w.exit&&p.solved,'false escape');}
  object(envelope.rng.streams,'rng streams');
  for(const value of Object.values(envelope.rng.streams))integer(value,'rng stream',0,0xffffffff);
  integer(envelope.nextEventSeq,'next event sequence');list(envelope.events,'events');
  let previous=-1;
  for(const e of envelope.events){object(e,'event');integer(e.seq,'event sequence',0,envelope.nextEventSeq-1);
    requireValue(e.seq>previous,'unordered events');previous=e.seq;integer(e.tick,'event tick');
    requireValue(typeof e.type==='string','event type');}
}
