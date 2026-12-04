import type { GameConfig, GameEvent, GameState, Survivor, ViewerInfluence, Zombie } from './types.js';
import { insideBuilding, navigateStep } from './navigation.js';
import { createBarricades, createBuildings, createCivilians, createDistricts, createSurvivors, createZombies } from './world.js';
import { deriveSeed, randomRange } from './random.js';
import { distance, lineOfSight, observeSurvivor, observeZombie, shareKnowledge } from './perception.js';
import { chooseSurvivorAction, updateNeeds, type SurvivorDecision } from './survival.js';
import { cloneGameState } from './state.js';
import { consumeRation, putInShelter, rationAvailable, shelterAvailable, shelterFreeCapacity, takeFromShelter } from './inventory.js';

const FIXED = 1 / 30;
const MAX_LIVING_ZOMBIES = 384;
const MAX_ZOMBIE_BODIES = 64;
const INTERMISSION_TICKS = 30 * 12;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function pushEvent(game: GameState, event: Omit<GameEvent, 'id' | 'time'>): void {
  game.events.push({ ...event, id: ++game.eventSeq, time: game.time.elapsed });
  game.progression.lastMeaningfulTick = game.tick;
  if (game.events.length > 160) game.events.splice(0, game.events.length - 160);
}

function phaseAt(elapsed: number) {
  const day = Math.floor(elapsed / 120) + 1, fraction = elapsed % 120 / 120;
  if (fraction < .12) return { day, phase: 'dawn' as const, phaseProgress: fraction / .12 };
  if (fraction < .58) return { day, phase: 'day' as const, phaseProgress: (fraction - .12) / .46 };
  if (fraction < .72) return { day, phase: 'sunset' as const, phaseProgress: (fraction - .58) / .14 };
  return { day, phase: 'night' as const, phaseProgress: (fraction - .72) / .28 };
}

export function createGame(config: GameConfig = {}): GameState {
  const seed = (config.seed ?? 1337) >>> 0 || 1;
  const runConfig = { survivorCount: clamp(Math.floor(config.survivorCount ?? 6), 1, 12), zombieCount: clamp(Math.floor(config.zombieCount ?? 96), 0, MAX_LIVING_ZOMBIES) };
  const rngStreams = { world: deriveSeed(seed, 'world-v4'), weather: deriveSeed(seed, 'weather-v4'), horde: deriveSeed(seed, 'horde-v4'), agents: deriveSeed(seed, 'agents-v4') };
  let survivors, zombies, buildings, loot, civilians;
  [survivors, rngStreams.agents] = createSurvivors(rngStreams.agents, runConfig.survivorCount);
  [buildings, loot, rngStreams.world] = createBuildings(rngStreams.world);
  [civilians, rngStreams.world] = createCivilians(rngStreams.world, buildings);
  [zombies, rngStreams.horde] = createZombies(rngStreams.horde, runConfig.zombieCount);
  const game: GameState = {
    version: 4, seed, rng: rngStreams.horde, rngStreams, tick: 0, status: 'running', runConfig,
    session: { run: 1, totalTicks: 0, totalKills: 0, totalRescued: 0, bestDays: 0, intermissionTicks: 0, chapterStartedTick: 0, history: [], retiredBodies: 0,
      startingKit: { food: 0, water: 0, medicine: survivors.reduce((sum, survivor) => sum + survivor.rations.medicine, 0), ammo: survivors.reduce((sum, survivor) => sum + survivor.ammo, 0) } },
    survivors, civilians, zombies, buildings, loot, barricades: createBarricades(), districts: createDistricts(), stagedSupplies: [],
    resources: { food: 32, water: 38, medicine: 10, ammo: 62, materials: 28, fuel: 14 },
    time: { elapsed: 0, day: 1, phase: 'dawn', phaseProgress: 0 }, weather: { kind: 'clear', intensity: 0 }, waves: [],
    migration: { remaining: 128, nextEligibleTick: 0, lastNoiseEventId: 0, arrivals: 0 },
    safeHouse: { x: 0, y: 0, radius: 8, integrity: 100, level: 1, storageCapacity: 80, features: ['barricades', 'basic-storage'] },
    events: [], audit: [], eventSeq: 0, hordePressure: 0,
    progression: { milestone: 'holdout', nextMilestoneDay: 2, lastMeaningfulTick: 0, quietUntilTick: 0, pattern: 'fortify' },
    objective: { kind: 'rescue', targetId: null, label: 'Search the nearby streets for survivors and supplies', progress: 0 },
    score: { kills: 0, rescued: 0, longestSurvival: 0, hordesSurvived: 0 },
  };
  return game;
}

function move(game: GameState, entity: Parameters<typeof navigateStep>[0], x: number, y: number, speed: number, allow: string | null = null): void {
  const known = 'memory' in entity ? (entity as Survivor).memory?.buildings?.map(building => building.id) : undefined;
  navigateStep(entity, x, y, speed, FIXED, game.buildings, allow, known);
}

function applyDecision(game: GameState, survivor: Survivor, proposal: SurvivorDecision): void {
  // Commit a validated bounded proposal; the policy never holds a reference to authority.
  if (![proposal.x, proposal.y, proposal.confidence].every(Number.isFinite) || Math.abs(proposal.x) > 58 || Math.abs(proposal.y) > 54) return;
  const changed = survivor.plan.kind !== proposal.kind || survivor.plan.targetId !== proposal.targetId || survivor.action !== proposal.action;
  if (changed) {
    survivor.planAgeTicks = 0;
    survivor.actionTicks = 0;
    survivor.plan = { kind: proposal.kind, targetId: proposal.targetId, buildingId: proposal.buildingId, startedTick: game.tick };
    survivor.route = undefined;
  }
  survivor.action = proposal.action;
  survivor.targetX = proposal.x;
  survivor.targetY = proposal.y;
  survivor.goal = proposal.goal;
  survivor.intent = proposal.intent;
  survivor.confidence = proposal.confidence;
  survivor.fallback = proposal.fallback ?? false;
  survivor.decisionTick = game.tick + 18;
}

function loseSurvivor(game: GameState, survivor: Survivor): void {
  if (!survivor.alive) return;
  survivor.alive = false;
  survivor.health = 0;
  survivor.action = 'dead';
  survivor.diedTick = game.tick;
  survivor.route = undefined;
  pushEvent(game, { type: 'survivor-lost', x: survivor.x, y: survivor.y, actorId: survivor.id });
  for (const other of game.survivors) {
    if (!other.alive || distance(other, survivor) > 12 || !lineOfSight(other, survivor, game.buildings)) continue;
    const bond = other.relationships.find(relation => relation.survivorId === survivor.id)?.bond ?? 0;
    other.morale = clamp(other.morale - bond * .12, 0, 100);
  }
}

function takeRation(game: GameState, survivor: Survivor, kind: 'food' | 'water' | 'medicine'): boolean {
  return consumeRation(game, survivor, kind);
}

function reportStaging(game: GameState, staged: ReturnType<typeof putInShelter>['staged'], actorId?: string): void {
  if (staged) pushEvent(game, { type: 'supply-staged', x: staged.x, y: staged.y, actorId, targetId: staged.id, value: staged.amount });
}

function deliver(game: GameState, survivor: Survivor): void {
  if (survivor.carrying <= 0 || !survivor.carryingKind || distance(survivor, game.safeHouse) >= 3.6) return;
  const transfer = putInShelter(game, survivor.carryingKind, survivor.carrying);
  survivor.carrying -= transfer.accepted;
  if (transfer.stored > 0) pushEvent(game, { type: 'deposit', x: survivor.x, y: survivor.y, actorId: survivor.id, value: transfer.stored });
  reportStaging(game, transfer.staged, survivor.id);
  if (survivor.carrying <= 0) { survivor.carrying = 0; survivor.carryingKind = null; }
  if (transfer.accepted > 0) {
    survivor.morale = clamp(survivor.morale + 2, 0, 100);
    survivor.decisionTick = game.tick;
  }
}

function updateInteriors(game: GameState): void {
  for (const building of game.buildings) building.roofVisible = true;
  for (const survivor of game.survivors) {
    survivor.insideBuildingId = null;
    if (!survivor.alive) continue;
    const building = game.buildings.find(candidate => candidate.kind !== 'safehouse' && insideBuilding(survivor, candidate, -.18));
    if (building) { survivor.insideBuildingId = building.id; building.roofVisible = false; }
  }
}

function updateSurvivors(game: GameState): void {
  updateInteriors(game);
  for (const survivor of game.survivors) {
    if (!survivor.alive) { survivor.action = 'dead'; if (survivor.diedTick === null) survivor.diedTick = game.tick; continue; }
    survivor.cooldown = Math.max(0, survivor.cooldown - FIXED);
    survivor.planAgeTicks++;
    deliver(game, survivor);
    updateNeeds(survivor, FIXED, distance(survivor, game.safeHouse) < 5.2);
    if (survivor.health <= 0) { loseSurvivor(game, survivor); continue; }
    const targetDead = survivor.plan.kind === 'combat' && !game.zombies.some(zombie => zombie.id === survivor.plan.targetId && zombie.health > 0);
    if (game.tick >= survivor.decisionTick || (survivor.action === 'idle' && survivor.memory.homeObservedTick < 0) || targetDead) {
      const observation = observeSurvivor(game, survivor);
      survivor.threat = observation.enemies.length ? clamp(1 - distance(survivor, observation.enemies[0]) / 12 + (observation.enemies.length - 1) * .04, 0, 1) : 0;
      applyDecision(game, survivor, chooseSurvivorAction(survivor, observation, { tick: game.tick, home: game.safeHouse, safeHouseLevel: game.safeHouse.level }));
    }
    const beforeX = survivor.x, beforeY = survivor.y;
    const pace = clamp(.52 + survivor.stamina / 200 - Math.max(0, 40 - survivor.health) / 180, .4, 1);
    const speed = (survivor.role === 'scout' ? 3 : 2.65) * pace;
    if (survivor.action === 'attack' || survivor.action === 'aim') {
      const target = game.zombies.find(zombie => zombie.id === survivor.plan.targetId && zombie.health > 0);
      if (target && lineOfSight(survivor, target, game.buildings)) {
        const range = survivor.role === 'defender' ? 8.3 : 7.3;
        const d = distance(survivor, target);
        survivor.facing = Math.atan2(target.y - survivor.y, target.x - survivor.x);
        if (d <= range && survivor.cooldown <= 0 && survivor.ammo > 0) {
          survivor.ammo--;
          survivor.cooldown = survivor.role === 'defender' ? .58 : .72;
          target.health = Math.max(0, target.health - (survivor.role === 'defender' ? 32 : 28));
          target.stagger = .2;
          pushEvent(game, { type: 'shot', x: survivor.x, y: survivor.y, actorId: survivor.id, targetId: target.id });
          if (target.health <= 0) {
            target.action = 'dead'; target.diedTick = game.tick; target.route = undefined;
            survivor.kills++; game.score.kills++; game.session.totalKills++;
            pushEvent(game, { type: 'kill', x: target.x, y: target.y, actorId: survivor.id, targetId: target.id });
          }
        }
      }
    } else if (survivor.action === 'reload') {
      if (distance(survivor, game.safeHouse) >= 5.2) move(game, survivor, game.safeHouse.x, game.safeHouse.y, speed, 'safehouse');
      else if (++survivor.actionTicks >= 42) {
        const amount = Math.min(18 - survivor.ammo, Math.floor(shelterAvailable(game, 'ammo')));
        if (amount > 0) { survivor.ammo += amount; takeFromShelter(game, 'ammo', amount); pushEvent(game, { type: 'reload', x: survivor.x, y: survivor.y, actorId: survivor.id, value: amount }); }
        survivor.actionTicks = 0; survivor.decisionTick = game.tick + 1;
      }
    } else if (survivor.action === 'eat' || survivor.action === 'drink') {
      const needed = survivor.action === 'drink' ? 'water' : 'food';
      if (rationAvailable(game, survivor, needed) < 1) {
        survivor.action = 'idle'; survivor.actionTicks = 0; survivor.decisionTick = game.tick + 1;
        continue;
      }
      if (++survivor.actionTicks >= (survivor.action === 'drink' ? 36 : 54)) {
        const kind = survivor.action === 'drink' ? 'water' : 'food';
        if (takeRation(game, survivor, kind)) {
          if (kind === 'water') survivor.thirst = Math.max(0, survivor.thirst - 52);
          else survivor.hunger = Math.max(0, survivor.hunger - 46);
          pushEvent(game, { type: survivor.action, x: survivor.x, y: survivor.y, actorId: survivor.id, value: 1 });
        }
        survivor.actionTicks = 0; survivor.decisionTick = game.tick + 1;
      }
    } else if (survivor.action === 'heal' || survivor.action === 'assist') {
      const target = survivor.action === 'assist' ? game.survivors.find(other => other.id === survivor.plan.targetId && other.alive) : survivor;
      if (target && distance(survivor, target) > 1) move(game, survivor, target.x, target.y, speed, target.insideBuildingId);
      else if (target && ++survivor.actionTicks >= 60) {
        if (takeRation(game, survivor, 'medicine')) {
          target.health = clamp(target.health + 27, 0, 100); target.infection = Math.max(0, target.infection - 8);
          const event = survivor.action === 'assist' ? 'assist' : 'heal';
          survivor.lastAidTick = game.tick;
          if (event === 'assist') {
            for (const [person, other] of [[survivor, target], [target, survivor]]) {
              const relation = person.relationships.find(known => known.survivorId === other.id);
              if (relation) relation.bond = clamp(relation.bond + 8, 0, 100);
              person.morale = clamp(person.morale + 4, 0, 100);
            }
          }
          pushEvent(game, { type: event, x: survivor.x, y: survivor.y, actorId: survivor.id, targetId: target.id, value: 27 });
        }
        survivor.actionTicks = 0; survivor.decisionTick = game.tick + 1;
      }
    } else if (survivor.action === 'rest') {
      if (survivor.actionTicks++ === 0) pushEvent(game, { type: 'rest', x: survivor.x, y: survivor.y, actorId: survivor.id });
      if (distance(survivor, game.safeHouse) < 5.2 && game.safeHouse.features.includes('medical-cot') && survivor.hunger < 60 && survivor.thirst < 60) survivor.health = clamp(survivor.health + .12 * FIXED, 0, 100);
    } else if (survivor.action === 'repair') {
      const barricade = game.barricades.find(candidate => candidate.id === survivor.plan.targetId);
      if (barricade && distance(survivor, barricade) > .9) move(game, survivor, barricade.x, barricade.y, speed);
      else if (barricade && shelterAvailable(game, 'materials') > 0 && barricade.hp < barricade.maxHp) {
        const amount = Math.min(9 * FIXED, barricade.maxHp - barricade.hp, shelterAvailable(game, 'materials') / .1);
        barricade.hp += amount; takeFromShelter(game, 'materials', amount * .1);
        if (game.tick % 45 === 0) pushEvent(game, { type: 'barricade-repair', x: barricade.x, y: barricade.y, actorId: survivor.id, targetId: barricade.id, value: barricade.hp });
      }
    } else if (survivor.action === 'scavenge') {
      const loot = game.loot.find(candidate => candidate.id === survivor.plan.targetId);
      if (loot && loot.amount > 0 && distance(survivor, loot) < 1 && survivor.insideBuildingId === loot.buildingId) {
        loot.searched += FIXED;
        survivor.actionTicks++;
        if (survivor.actionTicks >= 42 && survivor.carrying === 0) {
          const amount = Math.min(survivor.role === 'scavenger' ? 8 : 6, loot.amount);
          loot.amount -= amount; loot.searched = 0; survivor.carrying = amount; survivor.carryingKind = loot.kind;
          const memory = survivor.memory.loot.find(known => known.id === loot.id);
          if (memory) { memory.amount = loot.amount; memory.lastSeenTick = game.tick; }
          survivor.actionTicks = 0; survivor.decisionTick = game.tick + 1;
          pushEvent(game, { type: 'loot', x: loot.x, y: loot.y, actorId: survivor.id, targetId: loot.id, value: amount });
        }
      } else survivor.decisionTick = game.tick + 1;
    } else if (survivor.action === 'rescue') {
      const civilian = game.civilians.find(candidate => candidate.id === (survivor.escortCivilianId ?? survivor.plan.targetId));
      if (survivor.escortCivilianId && civilian && civilian.state !== 'safe' && civilian.state !== 'dead') {
        if (distance(survivor, civilian) < 2.2) move(game, survivor, game.safeHouse.x, game.safeHouse.y, Math.min(2.2, speed), 'safehouse');
      } else if (Math.hypot(survivor.x - survivor.targetX, survivor.y - survivor.targetY) >= .9) {
        // The goal is a remembered location; hidden changes at that location cannot redirect this trip.
        move(game, survivor, survivor.targetX, survivor.targetY, speed, survivor.plan.buildingId);
      } else if (civilian && civilian.state === 'trapped' && distance(survivor, civilian) < .9 && lineOfSight(survivor, civilian, game.buildings)) {
        civilian.escortId = survivor.id; civilian.state = 'following'; survivor.escortCivilianId = civilian.id;
        pushEvent(game, { type: 'civilian-found', x: civilian.x, y: civilian.y, actorId: survivor.id, targetId: civilian.id });
        survivor.decisionTick = game.tick + 1;
      } else {
        survivor.memory.civilians = survivor.memory.civilians.filter(known => known.id !== survivor.plan.targetId);
        survivor.decisionTick = game.tick + 1;
      }
    } else if (survivor.action === 'retreat') {
      move(game, survivor, survivor.targetX, survivor.targetY, 3.4 * pace, survivor.plan.buildingId);
    } else if (survivor.action === 'move') {
      move(game, survivor, survivor.targetX, survivor.targetY, speed, survivor.plan.buildingId);
      const surveyReached = Math.hypot(survivor.x - survivor.targetX, survivor.y - survivor.targetY) < .8
        || (survivor.route?.points.length === 1 && Math.hypot(survivor.x - survivor.route.points[0].x, survivor.y - survivor.route.points[0].y) < .1);
      if (survivor.plan.kind === 'explore' && !survivor.plan.targetId && surveyReached) {
        survivor.memory.frontier = (survivor.memory.frontier + 1) % 40;
        survivor.decisionTick = game.tick + 1;
      }
    }
    const moved = Math.hypot(survivor.x - beforeX, survivor.y - beforeY);
    if (moved > .008) { survivor.lastProgressTick = game.tick; survivor.stuckTicks = 0; }
    else if (['move', 'retreat'].includes(survivor.action) && Math.hypot(survivor.x - survivor.targetX, survivor.y - survivor.targetY) > 1) {
      survivor.stuckTicks++;
      if (survivor.stuckTicks >= 120) {
        survivor.route = undefined; survivor.memory.frontier = (survivor.memory.frontier + 1) % 40;
        const blocked = survivor.memory.buildings.find(known => known.id === survivor.plan.targetId);
        if (blocked) blocked.searched = true;
        survivor.fallback = true; survivor.intent = 'Route blocked; survey another approach'; survivor.decisionTick = game.tick + 1; survivor.stuckTicks = 0;
      }
    }
    survivor.lastPlanX = survivor.x; survivor.lastPlanY = survivor.y;
  }
  updateInteriors(game);
  shareKnowledge(game);
}

function updateCivilians(game: GameState): void {
  for (const [index, civilian] of game.civilians.entries()) {
    if (civilian.state === 'dead') continue;
    if (civilian.state === 'safe') {
      // Reaching home changes membership, not physical existence. Residents
      // leave the arrival route on foot and keep a distinct place in the yard.
      // These positions are in the open receiving area, clear of equipment and
      // the actual supply caches. No resources or labour are created here.
      const x = game.safeHouse.x + (index % 4 - 1.5) * 1.35;
      const y = game.safeHouse.y - 1.25 - Math.floor(index / 4) * 1.1;
      if (Math.hypot(civilian.x - x, civilian.y - y) > .06) move(game, civilian, x, y, 1.05, 'safehouse');
      civilian.panic = Math.max(0, civilian.panic - .04 * FIXED);
      civilian.buildingId = 'safehouse';
      continue;
    }
    if (civilian.escortId) {
      const escort = game.survivors.find(survivor => survivor.id === civilian.escortId && survivor.alive);
      if (!escort) { civilian.escortId = null; civilian.state = 'trapped'; continue; }
      if (distance(civilian, escort) > .7) move(game, civilian, escort.x - .35 * Math.cos(escort.facing), escort.y - .35 * Math.sin(escort.facing), 2.3, escort.insideBuildingId ?? 'safehouse');
      civilian.state = 'escorting'; civilian.panic = Math.max(0, civilian.panic - .08 * FIXED);
      if (distance(civilian, game.safeHouse) < 3.6) {
        civilian.state = 'safe'; civilian.buildingId = 'safehouse'; civilian.escortId = null; escort.escortCivilianId = null;
        escort.rescued++; game.score.rescued++; game.session.totalRescued++; escort.morale = clamp(escort.morale + 8, 0, 100);
        pushEvent(game, { type: 'rescue', x: civilian.x, y: civilian.y, actorId: escort.id, targetId: civilian.id, value: game.score.rescued });
      }
    }
  }
}

function separateZombies(zombies: Zombie[]): void {
  const cellSize = 1.4, cells = new Map<string, Zombie[]>();
  for (const zombie of zombies) if (zombie.health > 0) {
    const key = `${Math.floor(zombie.x / cellSize)},${Math.floor(zombie.y / cellSize)}`, cell = cells.get(key) ?? [];
    cell.push(zombie); cells.set(key, cell);
  }
  for (const zombie of zombies) if (zombie.health > 0) {
    const cx = Math.floor(zombie.x / cellSize), cy = Math.floor(zombie.y / cellSize);
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (const other of cells.get(`${cx + ox},${cy + oy}`) ?? []) {
      if (other === zombie) continue;
      const dx = zombie.x - other.x, dy = zombie.y - other.y, d = Math.hypot(dx, dy);
      if (d > 0 && d < .45) { const push = (.45 - d) * .16; zombie.x += dx / d * push; zombie.y += dy / d * push; }
    }
  }
}

function updateZombies(game: GameState): void {
  const recentShots = game.events.filter(event => event.type === 'shot' && game.time.elapsed - event.time < .8);
  let nearby = 0;
  for (const zombie of game.zombies) {
    if (zombie.health <= 0) { zombie.action = 'dead'; if (zombie.diedTick === null) zombie.diedTick = game.tick; continue; }
    zombie.distanceToSafeHouse = distance(zombie, game.safeHouse);
    if (zombie.distanceToSafeHouse < 12) nearby++;
    if (zombie.stagger > 0) { zombie.stagger = Math.max(0, zombie.stagger - FIXED); zombie.action = 'stagger'; continue; }
    if (game.tick % 6 === Number(deriveSeed(1, zombie.id) % 6) || !zombie.memory) {
      const seen = observeZombie(game, zombie);
      if (seen) {
        zombie.targetId = seen.id;
        zombie.memory = { x: seen.x, y: seen.y, lastSeenTick: game.tick, expiresTick: game.tick + 180, source: 'sight', buildingId: seen.buildingId };
      } else {
        zombie.targetId = null;
        const heard = recentShots.filter(event => distance(zombie, event) < 20 && (!zombie.memory || event.time * 30 > zombie.memory.lastSeenTick)).sort((a, b) => distance(zombie, a) - distance(zombie, b) || b.id - a.id)[0];
        if (heard) {
          const building = game.buildings.find(candidate => candidate.kind !== 'safehouse' && insideBuilding(heard, candidate));
          zombie.memory = { x: heard.x, y: heard.y, lastSeenTick: game.tick, expiresTick: game.tick + 150, source: 'sound', buildingId: building?.id ?? null };
        }
      }
    }
    if (zombie.memory && game.tick > zombie.memory.expiresTick) { zombie.memory = null; zombie.targetId = null; zombie.route = undefined; }
    const contact = game.survivors.find(survivor => survivor.alive && distance(zombie, survivor) < .75 && lineOfSight(zombie, survivor, game.buildings));
    if (contact) {
      zombie.action = 'attack'; zombie.targetId = contact.id;
      contact.health -= (zombie.archetype === 'brute' ? 8.4 : zombie.archetype === 'runner' ? 5.8 : 5.5) * FIXED;
      contact.infection = clamp(contact.infection + (zombie.archetype === 'runner' ? .8 : .6) * FIXED, 0, 100);
      contact.threat = 1; contact.decisionTick = Math.min(contact.decisionTick, game.tick + 1);
      if (contact.health <= 0) loseSurvivor(game, contact);
      continue;
    }
    if (zombie.memory) {
      const barricade = game.barricades.find(barrier => barrier.hp > 0 && distance(zombie, barrier) < .9 && distance(zombie.memory!, barrier) < distance(zombie, zombie.memory!));
      if (barricade) {
        zombie.action = 'attack';
        barricade.hp = Math.max(0, barricade.hp - (zombie.archetype === 'brute' ? 7.2 : 4.2) * FIXED);
        if (game.tick % 30 === 0) pushEvent(game, { type: 'barricade-hit', x: barricade.x, y: barricade.y, targetId: barricade.id, value: barricade.hp });
        continue;
      }
      zombie.action = zombie.memory.source === 'sight' ? 'pursue' : 'detect';
      move(game, zombie, zombie.memory.x, zombie.memory.y, zombie.speed * (game.time.phase === 'night' ? 1.12 : 1), zombie.memory.buildingId);
      if (distance(zombie, zombie.memory) < .65 && game.tick - zombie.memory.lastSeenTick > 30) { zombie.memory = null; zombie.targetId = null; }
    } else {
      zombie.action = 'wander';
      if (game.tick >= zombie.nextWanderTick) {
        zombie.wanderHeading += (deriveSeed(game.seed, `wander:${zombie.id}:${zombie.nextWanderTick}`) / 4294967296 - .5) * 2.2;
        zombie.nextWanderTick = game.tick + 120;
      }
      let tx = zombie.x + Math.cos(zombie.wanderHeading) * 3, ty = zombie.y + Math.sin(zombie.wanderHeading) * 3;
      if (Math.abs(tx) > 54 || Math.abs(ty) > 49) { zombie.wanderHeading += Math.PI; tx = zombie.x + Math.cos(zombie.wanderHeading) * 3; ty = zombie.y + Math.sin(zombie.wanderHeading) * 3; }
      move(game, zombie, tx, ty, zombie.speed * .34);
    }
  }
  separateZombies(game.zombies);
  game.hordePressure = clamp(nearby / Math.max(12, game.survivors.filter(survivor => survivor.alive).length * 6), 0, 1);
  const bodies = game.zombies.filter(zombie => zombie.health <= 0 && game.tick - (zombie.diedTick ?? game.tick) < 900).slice(-MAX_ZOMBIE_BODIES);
  game.zombies = [...game.zombies.filter(zombie => zombie.health > 0), ...bodies];
  for (const wave of game.waves) {
    wave.remaining = game.zombies.filter(zombie => zombie.health > 0 && zombie.id.startsWith(`z-wave-${wave.spawnTick}-`)).length;
    if (wave.remaining === 0) game.score.hordesSurvived++;
  }
  game.waves = game.waves.filter(wave => wave.remaining > 0);
}

function updateProgression(game: GameState): void {
  const day = game.time.day, previous = game.progression.milestone;
  const milestone = day >= 8 ? 'veteran' : day >= 5 ? 'siege' : day >= 3 ? 'scarcity' : day >= 2 ? 'secured' : 'holdout';
  game.progression.milestone = milestone;
  game.progression.nextMilestoneDay = milestone === 'holdout' ? 2 : milestone === 'secured' ? 3 : milestone === 'scarcity' ? 5 : milestone === 'siege' ? 8 : day + 3;
  game.progression.pattern = game.safeHouse.integrity < 35 ? 'last-stand' : shelterAvailable(game, 'food') < 15 || shelterAvailable(game, 'water') < 15 ? 'scavenge-risk' : game.events.some(event => (event.type === 'assist' || event.type === 'rescue') && game.time.elapsed - event.time < 10) ? 'collapse-recovery' : 'fortify';
  if (previous !== milestone) pushEvent(game, { type: 'milestone', x: 0, y: 0, value: day });
  const desired = Math.min(4, 1 + Math.floor(game.score.rescued / 2) + Math.floor((day - 1) / 3));
  if (desired > game.safeHouse.level && shelterAvailable(game, 'materials') >= 10) {
    game.safeHouse.level = desired; takeFromShelter(game, 'materials', 10); game.safeHouse.storageCapacity = 80 + (desired - 1) * 30;
    const features = ['barricades', 'basic-storage'];
    if (desired >= 2) features.push('generator', 'medical-cot', 'rain-catchment');
    if (desired >= 3) features.push('lookout', 'floodlights', 'garden');
    if (desired >= 4) features.push('reinforced-gate', 'expanded-storage');
    game.safeHouse.features = features;
    pushEvent(game, { type: 'safehouse-upgrade', x: 0, y: 0, value: desired });
  }
  const living = game.survivors.filter(survivor => survivor.alive);
  const escort = living.find(survivor => survivor.escortCivilianId);
  const knownCivilian = living.flatMap(survivor => survivor.memory.civilians)[0];
  const carrier = living.find(survivor => survivor.carrying > 0);
  const criticalNeed = living.find(survivor => survivor.thirst > 70 || survivor.hunger > 80);
  if (escort) game.objective = { kind: 'rescue', targetId: escort.escortCivilianId, label: `${escort.name} is escorting a survivor home`, progress: .6 };
  else if (criticalNeed) game.objective = { kind: 'scavenge', targetId: criticalNeed.id, label: `${criticalNeed.name} needs ${criticalNeed.thirst > 70 ? 'clean water' : 'food'}`, progress: .15 };
  else if (carrier) game.objective = { kind: 'scavenge', targetId: carrier.id, label: `${carrier.name} is bringing ${carrier.carryingKind} home`, progress: .7 };
  else if (knownCivilian) game.objective = { kind: 'rescue', targetId: knownCivilian.id, label: `Reach ${knownCivilian.name}, last heard in the district`, progress: .2 };
  else game.objective = { kind: 'survive', targetId: null, label: `Chapter ${game.session.run}: keep the group supplied through Day ${game.time.day}`, progress: Math.min(1, game.time.phaseProgress) };
}

function environment(game: GameState): void {
  const previous = game.time.phase;
  Object.assign(game.time, phaseAt(game.time.elapsed));
  if (previous !== game.time.phase) pushEvent(game, { type: 'phase', x: 0, y: 0, value: game.time.day });
  if (game.tick % 900 === 0) {
    let roll;
    [roll, game.rngStreams.weather] = randomRange(game.rngStreams.weather, 0, 1);
    game.weather = roll < .18 ? { kind: 'rain', intensity: .65 } : roll < .28 ? { kind: 'fog', intensity: .52 } : roll < .33 ? { kind: 'storm', intensity: .8 } : { kind: 'clear', intensity: 0 };
    const safe = game.civilians.filter(civilian => civilian.state === 'safe').length;
    takeFromShelter(game, 'food', safe * .25);
    takeFromShelter(game, 'water', safe * .4);
    if (game.safeHouse.features.includes('rain-catchment') && ['rain', 'storm'].includes(game.weather.kind)) {
      const caught = putInShelter(game, 'water', 3);
      reportStaging(game, caught.staged);
      if (caught.accepted > 0) pushEvent(game, { type: 'harvest', x: game.safeHouse.x, y: game.safeHouse.y, targetId: 'rain-catchment', value: caught.accepted });
    }
    const availableFood = shelterAvailable(game, 'food'), availableWater = shelterAvailable(game, 'water');
    if (availableFood < 10 || availableWater < 10) pushEvent(game, { type: 'resource-low', x: game.safeHouse.x, y: game.safeHouse.y, value: Math.min(availableFood, availableWater) });
  }
  if (game.tick % 1200 === 0 && game.safeHouse.features.includes('garden') && shelterAvailable(game, 'water') >= 1 && shelterFreeCapacity(game, 'food') >= 2 && game.civilians.filter(civilian => civilian.state === 'safe').length >= 2) {
    takeFromShelter(game, 'water', 1);
    const harvested = putInShelter(game, 'food', 2);
    reportStaging(game, harvested.staged);
    pushEvent(game, { type: 'harvest', x: game.safeHouse.x, y: game.safeHouse.y, targetId: 'garden', value: harvested.accepted });
  }
  const near = game.zombies.filter(zombie => zombie.health > 0 && distance(zombie, game.safeHouse) < 8).length;
  game.safeHouse.integrity = clamp(100 - game.barricades.reduce((sum, barricade) => sum + (1 - barricade.hp / barricade.maxHp) * 18, 0) - near * .45, 0, 100);
}

function migrateTowardNoise(game: GameState): void {
  if (game.tick < game.migration.nextEligibleTick || game.migration.remaining <= 0) return;
  // The surrounding district is finite. Time alone never creates infected or sets their destination.
  // Four recent audible shots near one boundary can attract a nearby off-map group.
  const audible = game.events.filter(event => event.type === 'shot' && event.id > game.migration.lastNoiseEventId && game.time.elapsed - event.time <= 3 && Math.min(56 - Math.abs(event.x), 50 - Math.abs(event.y)) <= 14);
  if (audible.length < 4) return;
  const newest = audible[audible.length - 1];
  const burst = audible.filter(event => distance(event, newest) <= 8);
  if (burst.length < 4) return;
  const heard = { x: burst.reduce((sum, event) => sum + event.x, 0) / burst.length, y: burst.reduce((sum, event) => sum + event.y, 0) / burst.length };
  const living = game.zombies.filter(zombie => zombie.health > 0).length;
  const count = Math.min(4 + Math.floor(burst.length / 2), 10, game.migration.remaining, MAX_LIVING_ZOMBIES - living);
  if (count <= 0) return;
  let fresh;
  [fresh, game.rngStreams.horde] = createZombies(game.rngStreams.horde, count);
  game.rng = game.rngStreams.horde;
  const eastWest = 56 - Math.abs(heard.x) < 50 - Math.abs(heard.y);
  const edge = eastWest ? { x: Math.sign(heard.x) * 56, y: clamp(heard.y, -45, 45) } : { x: clamp(heard.x, -51, 51), y: Math.sign(heard.y) * 50 };
  const building = game.buildings.find(candidate => candidate.kind !== 'safehouse' && insideBuilding(heard, candidate));
  for (let i = 0; i < fresh.length; i++) {
    const zombie = fresh[i], offset = (i - (count - 1) / 2) * .72;
    zombie.id = `z-wave-${game.tick}-${i}`;
    zombie.x = edge.x + (eastWest ? 0 : offset); zombie.y = edge.y + (eastWest ? offset : 0);
    zombie.wanderHeading = Math.atan2(heard.y - zombie.y, heard.x - zombie.x);
    zombie.facing = zombie.wanderHeading; zombie.nextWanderTick = game.tick + 180;
    zombie.distanceToSafeHouse = distance(zombie, game.safeHouse);
    zombie.memory = { ...heard, lastSeenTick: game.tick, expiresTick: game.tick + 300, source: 'sound', buildingId: building?.id ?? null };
  }
  game.zombies.push(...fresh);
  game.waves.push({ spawnTick: game.tick, spawned: count, remaining: count });
  game.migration.remaining -= count; game.migration.arrivals += count;
  game.migration.lastNoiseEventId = newest.id;
  game.migration.nextEligibleTick = game.tick + 30 * 90;
  pushEvent(game, { type: 'horde', x: edge.x, y: edge.y, value: count });
}

function endChapter(game: GameState): void {
  if (game.session.intermissionTicks > 0) return;
  game.status = 'overrun';
  const members = game.survivors.filter(survivor => survivor.chapter === game.session.run);
  const duration = (game.tick - game.session.chapterStartedTick) / 30 / 120;
  game.session.bestDays = Math.max(game.session.bestDays, duration);
  game.session.history.push({ run: game.session.run, startedTick: game.session.chapterStartedTick, endedTick: game.tick, cause: 'all-survivors-lost', members: members.map(({ id, name, role, kills, rescued }) => ({ id, name, role, kills, rescued })), kills: members.reduce((sum, survivor) => sum + survivor.kills, 0), rescued: members.reduce((sum, survivor) => sum + survivor.rescued, 0), days: duration });
  if (game.session.history.length > 8) game.session.history.shift();
  game.session.intermissionTicks = INTERMISSION_TICKS;
  game.objective = { kind: 'survive', targetId: null, label: 'The group was lost. The district and its losses remain.', progress: 0 };
  pushEvent(game, { type: 'chapter-ended', x: 0, y: 0, value: game.session.run });
}

function arriveSuccessors(game: GameState): void {
  game.session.run++;
  game.session.chapterStartedTick = game.tick;
  let arrivals;
  [arrivals, game.rngStreams.agents] = createSurvivors(game.rngStreams.agents, game.runConfig.survivorCount, game.session.run);
  // A declared successor chapter enters from a fixed border route, never a location chosen to dodge threats.
  const entries = [{ x: -51, y: 43 }, { x: 51, y: 43 }, { x: 51, y: -43 }, { x: -51, y: -43 }];
  const entry = entries[(game.session.run - 2) % entries.length];
  for (const survivor of arrivals) {
    survivor.x += entry.x; survivor.y += entry.y; survivor.lastPlanX = survivor.x; survivor.lastPlanY = survivor.y;
    survivor.decisionTick = game.tick; survivor.lastProgressTick = game.tick;
    survivor.goal = 'Search the inherited district'; survivor.intent = 'A new group enters with limited personal supplies';
  }
  const dead = game.survivors.filter(survivor => !survivor.alive);
  const retained = dead.slice(-18);
  game.session.retiredBodies += dead.length - retained.length;
  game.survivors = [...retained, ...arrivals];
  game.session.startingKit = { food: arrivals.length, water: arrivals.length, medicine: arrivals.reduce((sum, survivor) => sum + survivor.rations.medicine, 0), ammo: arrivals.length * 9 };
  game.status = 'running'; game.session.intermissionTicks = 0;
  game.objective = { kind: 'survive', targetId: null, label: `Chapter ${game.session.run}: a new group enters the same depleted district`, progress: 0 };
  pushEvent(game, { type: 'successor-arrival', x: entry.x, y: entry.y, value: arrivals.length });
}

export function stepGame(input: GameState, _dt: number): GameState {
  if (input.version !== 4) throw new Error('Unsupported survival snapshot version; version 4 is required');
  const game = cloneGameState(input);
  game.tick++; game.time.elapsed += FIXED; game.session.totalTicks++;
  game.score.longestSurvival = Math.max(game.score.longestSurvival, game.time.elapsed);
  environment(game);
  migrateTowardNoise(game);
  if (game.status !== 'running') {
    if (game.session.intermissionTicks <= 0) endChapter(game);
    updateZombies(game);
    game.session.intermissionTicks--;
    if (game.session.intermissionTicks <= 0) arriveSuccessors(game);
    return game;
  }
  updateSurvivors(game);
  updateCivilians(game);
  updateZombies(game);
  updateProgression(game);
  if (game.survivors.every(survivor => !survivor.alive)) endChapter(game);
  return game;
}

export function applyViewerInfluence(input: GameState, event: ViewerInfluence): GameState {
  const game = cloneGameState(input);
  if (game.audit.some(entry => entry.externalId === event.id)) return game;
  let accepted = 0, status: 'applied' | 'cooldown' | 'rejected' = 'applied', reason: string | undefined;
  if (!event.id || event.id.length > 128 || !Number.isFinite(event.magnitude)) { status = 'rejected'; reason = 'invalid input'; }
  else {
    const recent = [...game.audit].reverse().find(entry => entry.type === event.type && entry.status === 'applied');
    const cooling = recent && game.tick - recent.tick < 30 * 15;
    if (event.type === 'supply-drop') {
      const offered = cooling ? Math.min(6, clamp(Math.round(event.magnitude), 0, 12)) : clamp(Math.round(event.magnitude), 0, 12);
      const foodRoom = shelterFreeCapacity(game, 'food'), waterRoom = shelterFreeCapacity(game, 'water');
      accepted = offered;
      // Keep the declared package composition: one food per magnitude and one water per two.
      // Nothing enters the world until both parts of the accepted package can be kept.
      while (accepted > 0 && (foodRoom < accepted || waterRoom < Math.floor(accepted / 2))) accepted--;
      const food = putInShelter(game, 'food', accepted);
      const water = putInShelter(game, 'water', Math.floor(accepted / 2));
      reportStaging(game, food.staged); reportStaging(game, water.staged);
      if (cooling) { status = 'cooldown'; reason = 'effect reduced by cooldown'; }
      if (accepted < offered) {
        reason = `${reason ? `${reason}; ` : ''}supply offer reduced to available storage capacity; unaccepted amount not applied`;
        if (accepted === 0) status = 'rejected';
      }
    } else if (event.type === 'district-pressure') { accepted = clamp(event.magnitude, -.15, .15); game.hordePressure = clamp(game.hordePressure + accepted, 0, 1); }
    else accepted = clamp(event.magnitude, 0, 1);
  }
  game.audit.push({ externalId: event.id, type: event.type, acceptedMagnitude: accepted, tick: game.tick, status, reason });
  if (game.audit.length > 128) game.audit.splice(0, game.audit.length - 128);
  pushEvent(game, { type: 'interaction', x: 0, y: 0, value: accepted });
  return game;
}
