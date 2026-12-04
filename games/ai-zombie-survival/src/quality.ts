import type{GameState}from'./types.js';
import { RESOURCE_KINDS, STAGED_SUPPLY_CAP, shelterStorageCapacity, stagedResources } from './inventory.js';
export interface ValidationIssue{severity:'error'|'warning';code:string;message:string}

function validateSurvivalState(game: GameState): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const error = (code: string, message: string) => issues.push({ severity: 'error', code, message });
  if (game.version !== 4) error('unsupported-version', String(game.version));
  for (const survivor of game.survivors) {
    for (const field of ['health', 'stamina', 'infection', 'hunger', 'thirst', 'fatigue', 'morale'] as const) {
      const value = survivor[field];
      if (!Number.isFinite(value) || value < 0 || value > 100) error('survivor-range', `${survivor.id}:${field}`);
    }
    if (!Number.isSafeInteger(survivor.ammo) || survivor.ammo < 0 || survivor.ammo > 48) error('ammunition-invalid', survivor.id);
    if (survivor.alive && survivor.health <= 0) error('alive-without-health', survivor.id);
    if (!survivor.memory || !survivor.plan || !survivor.personality || !Array.isArray(survivor.relationships)) { error('agent-contract-missing', survivor.id); continue; }
    if (Object.values(survivor.personality).some(value => !Number.isFinite(value) || value < 0 || value > 1)) error('personality-invalid', survivor.id);
    if (survivor.relationships.length > 12 || survivor.relationships.some(relation => !Number.isFinite(relation.bond) || relation.bond < 0 || relation.bond > 100)) error('relationship-invalid', survivor.id);
    for (const [field, limit] of [['buildings', 32], ['loot', 24], ['civilians', 8], ['threats', 12]] as const) {
      const memories = survivor.memory[field];
      if (!Array.isArray(memories) || memories.length > limit) error('memory-unbounded', `${survivor.id}:${field}`);
      else if (memories.some(memory => !Number.isFinite(memory.x) || !Number.isFinite(memory.y) || !Number.isSafeInteger(memory.lastSeenTick) || memory.lastSeenTick > game.tick)) error('memory-invalid', `${survivor.id}:${field}`);
    }
    if (!survivor.rations || Object.values(survivor.rations).some(value => !Number.isFinite(value) || value < 0)) error('rations-invalid', survivor.id);
    if (!Number.isFinite(survivor.memory.homeStorageCapacity) || survivor.memory.homeStorageCapacity <= 0 || survivor.memory.homeStorageCapacity > 240 || !('homeStagedResources' in survivor.memory) || (survivor.memory.homeStagedResources && Object.values(survivor.memory.homeStagedResources).some(value => !Number.isFinite(value) || value < 0 || value > STAGED_SUPPLY_CAP))) error('shelter-memory-invalid', survivor.id);
  }
  for (const zombie of game.zombies) {
    if (![zombie.health, zombie.speed, zombie.facing, zombie.wanderHeading].every(Number.isFinite) || zombie.health < 0) error('zombie-invalid', zombie.id);
    if (zombie.memory && (!Number.isFinite(zombie.memory.x) || !Number.isFinite(zombie.memory.y) || zombie.memory.expiresTick < zombie.memory.lastSeenTick)) error('zombie-memory-invalid', zombie.id);
  }
  for (const loot of game.loot) if (!Number.isFinite(loot.amount) || loot.amount < 0 || !Number.isFinite(loot.searched)) error('loot-invalid', loot.id);
  for (const barricade of game.barricades) if (!Number.isFinite(barricade.hp) || barricade.hp < 0 || barricade.hp > barricade.maxHp + .00001) error('barricade-invalid', barricade.id);
  if (!Number.isFinite(game.safeHouse.storageCapacity) || game.safeHouse.storageCapacity <= 0 || game.safeHouse.storageCapacity > 240) error('storage-capacity-invalid', String(game.safeHouse.storageCapacity));
  for (const kind of RESOURCE_KINDS) {
    const value = game.resources[kind], capacity = shelterStorageCapacity(game, kind);
    if (!Number.isFinite(value) || value < 0) error('resource-invalid', kind);
    else if (value > capacity + 1e-8) error('resource-capacity-exceeded', `${kind}: ${value} > ${capacity}`);
  }
  if (game.events.length > 160 || game.audit.length > 128) error('history-unbounded', 'event or audit cap exceeded');
  if (game.survivors.length > 30 || game.zombies.filter(zombie => zombie.health > 0).length > 384 || game.zombies.length > 448) error('entities-unbounded', 'entity cap exceeded');
  if (!game.session || !Array.isArray(game.session.history) || game.session.history.length > 8 || !Number.isSafeInteger(game.session.run) || game.session.run < 1 || !Number.isSafeInteger(game.session.intermissionTicks) || game.session.intermissionTicks < 0 || game.session.intermissionTicks > 360) error('session-invalid', 'invalid bounded chapter state');
  if (!Array.isArray(game.waves) || game.waves.length > 384) error('waves-unbounded', 'invalid reinforcement history');
  if (!game.migration || !Number.isSafeInteger(game.migration.remaining) || game.migration.remaining < 0 || game.migration.remaining > 128 || !Number.isSafeInteger(game.migration.arrivals) || game.migration.remaining + game.migration.arrivals !== 128) error('migration-invalid', 'invalid finite external population');
  if (!Array.isArray(game.stagedSupplies) || game.stagedSupplies.length > 6) error('staging-invalid', 'invalid bounded shelter staging');
  else {
    const kinds = new Set<string>();
    for (const cache of game.stagedSupplies) {
      if (kinds.has(cache.kind) || !RESOURCE_KINDS.includes(cache.kind) || !Number.isFinite(cache.amount) || cache.amount < 0 || cache.amount > STAGED_SUPPLY_CAP || !Number.isFinite(cache.x) || !Number.isFinite(cache.y) || Math.hypot(cache.x - game.safeHouse.x, cache.y - game.safeHouse.y) >= 5.2) error('staging-invalid', cache.id);
      kinds.add(cache.kind);
    }
  }
  if (!game.rngStreams || Object.values(game.rngStreams).some(seed => !Number.isSafeInteger(seed) || seed <= 0 || seed > 0xffffffff)) error('random-stream-invalid', 'invalid seeded stream state');
  return issues;
}
export function validateWorld(g:GameState):ValidationIssue[]{const out=validateSurvivalState(g);const ids=new Set<string>();for(const e of [...g.survivors,...g.civilians,...g.zombies,...g.buildings,...g.barricades,...g.loot,...(g.stagedSupplies??[])]){if(ids.has(e.id))out.push({severity:'error',code:'duplicate-id',message:e.id});ids.add(e.id);if(!Number.isFinite(e.x)||!Number.isFinite(e.y))out.push({severity:'error',code:'non-finite',message:e.id})}const buildingIds=new Set(g.buildings.map(b=>b.id));for(const l of g.loot)if(!buildingIds.has(l.buildingId))out.push({severity:'error',code:'orphan-loot',message:l.id});for(const c of g.civilians)if(c.buildingId&&!buildingIds.has(c.buildingId))out.push({severity:'error',code:'orphan-civilian',message:c.id});for(const s of g.survivors)if(s.carrying>0&&!s.carryingKind)out.push({severity:'error',code:'untyped-carry',message:s.id});const city=g.buildings.filter(b=>b.kind!=='safehouse');for(let i=0;i<city.length;i++){if(Math.hypot(city[i].x,city[i].y)<=10)out.push({severity:'error',code:'safehouse-obstruction',message:city[i].id});for(let j=i+1;j<city.length;j++){const a=city[i],b=city[j],ox=Math.abs(a.x-b.x)<(a.w+b.w)/2+.2,oy=Math.abs(a.y-b.y)<(a.h+b.h)/2+.2;if(ox&&oy)out.push({severity:'error',code:'building-overlap',message:`${a.id}/${b.id}`})}}for(const d of g.districts)if(!g.buildings.some(b=>b.district===d.kind))out.push({severity:'error',code:'empty-district',message:d.kind});if(!g.buildings.some(b=>b.kind==='safehouse'))out.push({severity:'error',code:'missing-safehouse',message:'safehouse'});return out}
export function buildBroadcastView(g:GameState){return{progress:{primary:`DAY ${g.time.day} · ${g.time.phase.toUpperCase()}`,milestone:g.progression.milestone,next:`DAY ${g.progression.nextMilestoneDay}`},objective:g.objective,danger:{threatPercent:Math.round(g.hordePressure*100),safeHouseIntegrity:Math.round(g.safeHouse.integrity),status:g.status},resources:{food:Math.round(g.resources.food),water:Math.round(g.resources.water),medicine:Math.round(g.resources.medicine),ammo:Math.round(g.resources.ammo),materials:Math.round(g.resources.materials)},staged:stagedResources(g),rescued:g.score.rescued,civiliansRemaining:g.civilians.filter(c=>c.state!=='safe'&&c.state!=='dead').length,survivorIntents:g.survivors.filter(s=>s.alive).slice(0,6).map(s=>({name:s.name,role:s.role,goal:s.goal,intent:s.intent,action:s.action,confidence:Math.round(s.confidence*100),fallback:s.fallback,hunger:Math.round(s.hunger),thirst:Math.round(s.thirst),fatigue:Math.round(s.fatigue),knownBuildings:s.memory.buildings.length})),session:{chapter:g.session.run,nextArrivalSeconds:Math.ceil(g.session.intermissionTicks/30),previousGroups:g.session.history.length,retiredBodies:g.session.retiredBodies},pattern:g.progression.pattern}}
export function selectAudioState(g:GameState){const recent=g.events.slice(-12);let mode:'calm'|'tension'|'crisis'|'failure'|'recovery'='calm';if(g.status!=='running')mode='failure';else if(g.hordePressure>.75||g.safeHouse.integrity<35)mode='crisis';else if(recent.some(e=>e.type==='heal'||e.type==='barricade-repair'||e.type==='rescue')&&g.hordePressure<.4)mode='recovery';else if(g.hordePressure>.35||g.survivors.some(s=>s.threat>.65))mode='tension';return{mode,maxVoices:mode==='crisis'?24:mode==='tension'?18:14,ducking:mode==='crisis'?.35:.15}}
export function selectQualityTier(i:{zombieCount:number;hordePressure:number;frameMs:number}){const name=i.frameMs>22||i.zombieCount>350?'low':i.frameMs>14||i.zombieCount>180?'medium':'high';return{name,particleDensity:name==='high'?1:name==='medium'?.55:.25,shadowQuality:name==='high'?1:name==='medium'?.6:.25,distantAnimationRate:name==='high'?1:name==='medium'?.5:.25,criticalCueScale:1}}
export function healthSnapshot(g:GameState){const errors=validateWorld(g);for(const[k,v]of Object.entries(g.resources))if(!Number.isFinite(v)||v<0)errors.push({severity:'error',code:'resource-invalid',message:k});if(g.events.length>160)errors.push({severity:'error',code:'events-unbounded',message:String(g.events.length)});const status=errors.some(x=>x.severity==='error')?'quarantine':g.safeHouse.integrity<20?'degraded':'healthy';return{status,errors,tick:g.tick,eventCount:g.events.length,auditCount:g.audit.length}}
