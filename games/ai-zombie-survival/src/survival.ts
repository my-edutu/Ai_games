import type { Building, PlanKind, Resources, Survivor, SurvivorAction, Vec2 } from './types.js';
import type { SurvivorObservation } from './perception.js';
import { distance } from './perception.js';
import { personalAvailable, rememberedShelterResources, RESOURCE_CAPS, STAGED_SUPPLY_CAP } from './inventory.js';

export interface SurvivorDecision {
  kind: PlanKind; action: SurvivorAction; targetId: string | null; buildingId: string | null;
  x: number; y: number; goal: string; intent: string; confidence: number; fallback?: boolean;
}
export interface PolicyContext { tick: number; home: Vec2; safeHouseLevel: number }
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function decision(s: Survivor, kind: PlanKind, action: SurvivorAction, goal: string, intent: string, target: Vec2 = s, targetId: string | null = null, buildingId: string | null = null, confidence = .8): SurvivorDecision {
  return { kind, action, goal, intent, x: target.x, y: target.y, targetId, buildingId, confidence };
}

function scarcity(s: Survivor, kind: keyof Resources): number {
  const stock = rememberedShelterResources(s);
  const supply = stock[kind];
  const capacity = Math.min(RESOURCE_CAPS[kind], s.memory.homeStorageCapacity);
  const personalNeed = kind === 'water' ? s.thirst >= 48 : kind === 'food' ? s.hunger >= 52 : kind === 'ammo' ? s.ammo < 6 : kind === 'medicine' ? s.health < 58 : false;
  if (supply >= capacity && !personalNeed) return -80;
  if (kind === 'water') return 16 + s.thirst * .5 + Math.max(0, 18 - supply) * 2;
  if (kind === 'food') return 12 + s.hunger * .45 + Math.max(0, 18 - supply) * 1.6;
  if (kind === 'ammo') return (s.ammo < 6 ? 60 : 10) + Math.max(0, 24 - supply);
  if (kind === 'medicine') return (s.health < 55 ? 45 : 6) + Math.max(0, 5 - supply) * 4;
  if (kind === 'materials') return s.role === 'engineer' ? 38 : Math.max(0, 16 - supply);
  return supply < 5 ? 14 : 3;
}

function expectedStock(kind: Building['kind']): (keyof Resources)[] {
  const kinds: Record<Building['kind'], (keyof Resources)[]> = {
    apartment: ['food', 'water'], shop: ['food', 'materials'], supermarket: ['food', 'water'],
    hospital: ['medicine', 'water'], police: ['ammo', 'medicine'], warehouse: ['materials', 'ammo'], fuel: ['fuel', 'materials'], safehouse: [],
  };
  return kinds[kind];
}

function retreat(s: Survivor, observation: SurvivorObservation, context: PolicyContext): SurvivorDecision {
  const enemies = observation.enemies;
  let target: Vec2 = context.home;
  if (enemies.length) {
    // Choose among eight observed escape directions; never ask where hidden enemies are.
    let best = -Infinity;
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4, point = { x: clamp(s.x + Math.cos(angle) * 6, -53, 53), y: clamp(s.y + Math.sin(angle) * 6, -49, 49) };
      const clearance = Math.min(...enemies.map(enemy => distance(enemy, point)));
      const score = clearance - distance(point, context.home) * .14;
      if (score > best) { best = score; target = point; }
    }
  }
  return decision(s, 'retreat', 'retreat', 'Stay alive and regroup', s.ammo <= 0 ? 'Out of rounds; break contact' : s.health < 30 ? 'Wounded; retreat toward cover' : 'Outnumbered; open a safer route', target, null, null, .94);
}

/** Pure bounded policy: only personal memory and the supplied local observation are available. */
export function chooseSurvivorAction(s: Survivor, observation: SurvivorObservation, context: PolicyContext): SurvivorDecision {
  const nearest = observation.enemies[0], nearestDistance = nearest ? distance(s, nearest) : Infinity;
  const close = observation.enemies.filter(enemy => distance(s, enemy) < 5.5).length;
  const stock = rememberedShelterResources(s);
  const homeDistance = distance(s, context.home);
  const atHome = observation.home;
  const courageLimit = 2 + Math.floor(s.personality.bravery * 5);
  const hasMedicine = personalAvailable(s, 'medicine') + (atHome ? stock.medicine : 0) >= 1;
  const reckless = s.personality.bravery > .9 && s.personality.discipline < .4;
  const approaching = nearest && ['pursue', 'attack', 'detect'].includes(nearest.action);
  // Restraint means avoiding unnecessary noise, not waiting until a charging threat can land a bite.
  const engageRange = 7.3;
  if (nearestDistance < 6 && (s.health < 22 || s.ammo <= 0 || close > courageLimit || (s.personality.bravery < .38 && close >= 2))) return retreat(s, observation, context);
  if (nearest && nearestDistance < engageRange && s.ammo > 0 && (approaching || nearestDistance < 3.4 || reckless)) return decision(s, 'combat', 'attack', 'Protect the nearby group', close > 2 ? 'Cover the street while the group moves' : 'Fire at the approaching infected', nearest, nearest.id, null, .95);
  if (s.escortCivilianId) return decision(s, 'rescue', 'rescue', 'Bring the civilian home', 'Keep the civilian close and reach shelter', context.home, s.escortCivilianId, 'safehouse', .97);

  const aid = observation.allies.map(ally => ({ ally, bond: s.relationships.find(relation => relation.survivorId === ally.id)?.bond ?? 0 }))
    .filter(({ ally, bond }) => ally.health < 60 && s.personality.empathy * .65 + bond / 100 * .6 > .7)
    .sort((a, b) => a.ally.health - b.ally.health || b.bond - a.bond)[0];
  if (aid && hasMedicine && nearestDistance > 5 && context.tick - s.lastAidTick >= 90) return decision(s, 'assist', 'assist', 'Help an injured companion', `Treat ${aid.ally.name}; stay with the group`, aid.ally, aid.ally.id, null, .91);

  const reloadThreshold = 2 + Math.floor(s.personality.discipline * 6);
  if (s.ammo < reloadThreshold && stock.ammo >= 1 && nearestDistance > 5) return decision(s, 'reload', atHome ? 'reload' : 'move', 'Replenish ammunition', atHome ? 'Load rounds from shelter supplies' : 'Return to the known ammunition stock', context.home, 'safehouse', 'safehouse', .94);
  const canDrink = personalAvailable(s, 'water') + (atHome ? stock.water : 0) >= 1;
  const canEat = personalAvailable(s, 'food') + (atHome ? stock.food : 0) >= 1;
  if (s.thirst >= 48 && canDrink && nearestDistance > 5) return decision(s, 'needs', 'drink', 'Recover from thirst', 'Take time to drink clean water', s, null, null, .98);
  if (s.hunger >= 52 && canEat && nearestDistance > 5) return decision(s, 'needs', 'eat', 'Recover from hunger', 'Eat a ration before moving on', s, null, null, .95);
  if (s.health < 58 && hasMedicine && nearestDistance > 6) return decision(s, 'heal', 'heal', 'Treat wounds before the next trip', 'Use a medical dressing and rest briefly', s, s.id, null, .94);
  if (s.carrying > 0) {
    const kind = s.carryingKind;
    if (atHome && kind && (s.memory.homeResources?.[kind] ?? 0) >= Math.min(RESOURCE_CAPS[kind], s.memory.homeStorageCapacity) && (s.memory.homeStagedResources?.[kind] ?? 0) >= STAGED_SUPPLY_CAP) {
      return decision(s, 'patrol', 'idle', 'Keep the surplus safe', 'Both stores are full; keep this pack and watch the shelter', s, null, null, .9);
    }
    return decision(s, 'return', 'move', 'Bring recovered supplies home', `Deliver ${s.carrying} ${kind ?? 'supplies'}; stage any surplus at shelter`, context.home, 'safehouse', 'safehouse', .95);
  }
  if ((s.thirst > 67 && stock.water >= 1) || (s.hunger > 72 && stock.food >= 1)) return decision(s, 'needs', 'move', 'Reach food and water', 'Return to the last known shelter supplies', context.home, 'safehouse', 'safehouse', .91);

  const resting = s.action === 'rest' && (s.fatigue > 20 || s.stamina < 85);
  if ((s.fatigue > 62 || s.stamina < 25 || resting) && nearestDistance > 7) {
    if (homeDistance < 5.5 || (s.insideBuildingId && nearestDistance > 11)) return decision(s, 'rest', 'rest', 'Recover before another journey', s.insideBuildingId ? 'Rest inside this searched building' : 'Rest at the shelter while others keep watch', s, null, s.insideBuildingId, .88);
    return decision(s, 'rest', 'move', 'Find a place to rest', 'Return to shelter before exhaustion', context.home, 'safehouse', 'safehouse', .84);
  }
  if (nearest && nearestDistance < 10 && s.ammo > 0 && (approaching || reckless) && (s.role === 'defender' || reckless)) return decision(s, 'combat', 'aim', 'Keep danger away from the group', 'Watch the approaching infected from a distance', nearest, nearest.id, null, .85);

  const damaged = observation.barricades.filter(barricade => barricade.hp < barricade.maxHp * .86).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.id.localeCompare(b.id))[0];
  if (s.role === 'engineer' && damaged && (stock?.materials ?? 0) > .1 && nearestDistance > 6) return decision(s, 'repair', 'repair', damaged.hp <= 0 ? 'Rebuild the breached defense' : 'Strengthen the shelter', damaged.hp <= 0 ? 'Use salvaged materials to rebuild this barricade' : 'Repair the most damaged barricade', damaged, damaged.id, null, .92);

  const claimed = (targetId: string) => observation.allies.some(ally => ally.plan.targetId === targetId && ['rescue', 'loot', 'explore'].includes(ally.plan.kind));
  const civilian = s.memory.civilians.filter(known => !claimed(known.id)).sort((a, b) => distance(s, a) - distance(s, b) || a.id.localeCompare(b.id))[0];
  const urgentNeed = s.thirst > 74 || s.hunger > 82;
  if (civilian && !urgentNeed && (s.role === 'leader' || s.role === 'medic' || s.personality.empathy > .7)) return decision(s, 'rescue', 'rescue', 'Rescue the person who was heard', `Reach ${civilian.name} and escort them home`, civilian, civilian.id, civilian.buildingId, .85);

  const riskCost = (point: Vec2) => s.memory.threats.reduce((sum, threat) => sum + (context.tick - threat.lastSeenTick < 300 ? Math.max(0, 9 - distance(point, threat)) * (1.2 - s.personality.bravery * .7) : 0), 0);
  const canExplore = ['scout', 'scavenger', 'leader'].includes(s.role) || urgentNeed || (stock?.food ?? 0) < 8 || (stock?.water ?? 0) < 8 || (s.ammo === 0 && (stock?.ammo ?? 0) === 0);
  if (canExplore) {
    const lootChoice = s.memory.loot.filter(known => known.amount > 0 && !claimed(known.id)).map(known => ({ known, value: scarcity(s, known.kind) - distance(s, known) * .6 - riskCost(known) }))
      .filter(choice => choice.value > 0).sort((a, b) => b.value - a.value || a.known.id.localeCompare(b.known.id))[0];
    const buildingChoice = s.memory.buildings.filter(known => known.kind !== 'safehouse' && !known.searched && !claimed(known.id)).map(known => ({ known, value: Math.max(...expectedStock(known.kind).map(kind => scarcity(s, kind))) - distance(s, known) * .8 - riskCost(known) - 12 }))
      .filter(choice => choice.value > 0).sort((a, b) => b.value - a.value || a.known.id.localeCompare(b.known.id))[0];
    if (buildingChoice && (!lootChoice || buildingChoice.value > lootChoice.value)) {
      const building = buildingChoice.known;
      return decision(s, 'explore', 'move', 'Search a building seen from the street', `Check the ${building.kind}; supplies are still unknown`, building, building.id, building.id, .7);
    }
    if (lootChoice) {
      const loot = lootChoice.known;
      return decision(s, 'loot', distance(s, loot) < 1 ? 'scavenge' : 'move', 'Find what the group needs', `Search the remembered ${loot.kind} cache`, loot, loot.id, loot.buildingId, .82);
    }
    const frontier = s.memory.frontier, angle = frontier % 8 * Math.PI / 4;
    const radius = Math.min(48, 13 + Math.floor(frontier / 8) * 10);
    const point = { x: context.home.x + Math.cos(angle) * radius, y: context.home.y + Math.sin(angle) * radius };
    return decision(s, 'explore', 'move', urgentNeed ? 'Find a new source of supplies' : 'Explore the next street', 'Survey an unexplored direction', point, null, null, .6);
  }
  const roleAngle = s.role === 'defender' ? .2 : s.role === 'medic' ? 2.3 : 4.1;
  const point = { x: context.home.x + Math.cos(roleAngle) * 4.8, y: context.home.y + Math.sin(roleAngle) * 4.8 };
  if (distance(s, point) < .6) return decision(s, 'patrol', 'idle', 'Keep a watch near the shelter', s.role === 'medic' ? 'Hold medical cover for returning companions' : 'Watch the nearby approaches', point, null, null, .74);
  return decision(s, 'patrol', 'move', 'Keep a watch near the shelter', 'Take a position on the shelter perimeter', point, null, null, .74);
}

/** Physiology has continuous costs; calories, water and sleep are separate from combat stamina. */
export function updateNeeds(s: Survivor, dt: number, restingAtShelter: boolean): void {
  const moving = ['move', 'retreat', 'rescue'].includes(s.action);
  const working = ['repair', 'scavenge', 'attack'].includes(s.action);
  s.hunger = clamp(s.hunger + (.5 + (moving ? .06 : 0)) * dt, 0, 100);
  s.thirst = clamp(s.thirst + (.85 + (moving ? .12 : 0)) * dt, 0, 100);
  if (s.action === 'rest') s.fatigue = clamp(s.fatigue - (restingAtShelter ? 2.8 : 1.6) * dt, 0, 100);
  else s.fatigue = clamp(s.fatigue + (.12 + (moving ? .16 : working ? .12 : 0)) * dt, 0, 100);
  const maximum = clamp(100 - Math.max(0, s.thirst - 35) * .42 - Math.max(0, s.hunger - 45) * .3 - s.fatigue * .28, 18, 100);
  const change = s.action === 'rest' ? 8 : moving ? (s.action === 'retreat' ? -2.9 : -1.35) : working ? -.35 : 2;
  s.stamina = clamp(s.stamina + change * dt, 0, maximum);
  if (s.thirst > 92) s.health -= (s.thirst - 92) * .09 * dt;
  if (s.hunger > 94) s.health -= (s.hunger - 94) * .07 * dt;
  if (s.infection > 35) s.health -= (s.infection - 35) * .006 * dt;
  if (s.thirst > 75 || s.hunger > 80 || s.health < 35) s.morale = clamp(s.morale - .15 * dt, 0, 100);
  else if (restingAtShelter && s.action === 'rest') s.morale = clamp(s.morale + .25 * dt, 0, 100);
  s.health = clamp(s.health, 0, 100);
}
