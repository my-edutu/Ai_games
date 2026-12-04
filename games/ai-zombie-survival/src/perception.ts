import type { Barricade, Building, Civilian, GameState, LootNode, Survivor, Vec2, Zombie } from './types.js';
import { buildingDoor, insideBuilding, segmentIntersectsBuilding } from './navigation.js';
import { stagedResources } from './inventory.js';

export const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);

export function lineOfSight(a: Vec2, b: Vec2, buildings: Building[]): boolean {
  for (const building of buildings) {
    if (building.kind === 'safehouse') continue; // The shelter footprint is an open courtyard.
    const aInside = insideBuilding(a, building), bInside = insideBuilding(b, building);
    if (aInside && bInside) continue;
    if (!segmentIntersectsBuilding(a, b, building, -.08)) continue;
    if (aInside !== bInside) {
      const door = buildingDoor(building), outside = aInside ? b : a;
      // Doorway vision is a narrow cone, not transparency through every facade.
      const crossingY = building.y + building.h / 2;
      const t = (crossingY - a.y) / ((b.y - a.y) || 1e-9);
      const crossingX = a.x + t * (b.x - a.x);
      if (outside.y >= crossingY && t >= 0 && t <= 1 && Math.abs(crossingX - door.x) < .8) continue;
    }
    return false;
  }
  return true;
}

export interface SurvivorObservation {
  tick: number;
  enemies: Pick<Zombie, 'id' | 'x' | 'y' | 'health' | 'archetype' | 'action' | 'facing'>[];
  allies: Pick<Survivor, 'id' | 'name' | 'x' | 'y' | 'health' | 'thirst' | 'hunger' | 'ammo' | 'plan' | 'action' | 'escortCivilianId'>[];
  civilians: Pick<Civilian, 'id' | 'name' | 'x' | 'y' | 'buildingId' | 'state' | 'escortId'>[];
  loot: Pick<LootNode, 'id' | 'x' | 'y' | 'kind' | 'amount' | 'buildingId'>[];
  barricades: Pick<Barricade, 'id' | 'x' | 'y' | 'hp' | 'maxHp'>[];
  home: boolean;
}

function remember<T extends { id: string; lastSeenTick: number }>(list: T[], item: T, cap: number): void {
  const index = list.findIndex(known => known.id === item.id);
  if (index >= 0) list[index] = item;
  else list.push(item);
  list.sort((a, b) => b.lastSeenTick - a.lastSeenTick || a.id.localeCompare(b.id));
  if (list.length > cap) list.length = cap;
}

export function observeSurvivor(game: GameState, survivor: Survivor): SurvivorObservation {
  const home = distance(survivor, game.safeHouse) < 5.2;
  const vision = (game.time.phase === 'night' ? 10 : 16) * (1 - game.weather.intensity * .22) + (home && game.safeHouse.features.includes('lookout') ? 4 : 0);
  const seen = (point: Vec2, radius = vision) => distance(survivor, point) <= radius && lineOfSight(survivor, point, game.buildings);
  const observation: SurvivorObservation = { tick: game.tick, enemies: [], allies: [], civilians: [], loot: [], barricades: [], home };
  for (const building of game.buildings) {
    const edgeDistance = Math.hypot(Math.max(0, Math.abs(survivor.x - building.x) - building.w / 2), Math.max(0, Math.abs(survivor.y - building.y) - building.h / 2));
    const facade = { x: Math.max(building.x - building.w / 2 - .1, Math.min(building.x + building.w / 2 + .1, survivor.x)), y: Math.max(building.y - building.h / 2 - .1, Math.min(building.y + building.h / 2 + .1, survivor.y)) };
    if (building.kind !== 'safehouse' && (edgeDistance > vision || (!seen(facade, vision + 1) && !insideBuilding(survivor, building)))) continue;
    const prior = survivor.memory.buildings.find(memory => memory.id === building.id);
    remember(survivor.memory.buildings, { id: building.id, kind: building.kind, x: building.x, y: building.y, lastSeenTick: game.tick, searched: (prior?.searched ?? false) || insideBuilding(survivor, building, -.5) }, 32);
  }
  for (const zombie of game.zombies) {
    if (zombie.health <= 0 || !seen(zombie, Math.min(vision, 13))) continue;
    observation.enemies.push({ id: zombie.id, x: zombie.x, y: zombie.y, health: zombie.health, archetype: zombie.archetype, action: zombie.action, facing: zombie.facing });
    remember(survivor.memory.threats, { id: zombie.id, x: zombie.x, y: zombie.y, lastSeenTick: game.tick }, 12);
  }
  survivor.memory.threats = survivor.memory.threats.filter(threat => game.tick - threat.lastSeenTick < 30 * 18);
  for (const other of game.survivors) {
    if (!other.alive || other.id === survivor.id || !seen(other, 11)) continue;
    observation.allies.push({ id: other.id, name: other.name, x: other.x, y: other.y, health: other.health, thirst: other.thirst, hunger: other.hunger, ammo: other.ammo, plan: { ...other.plan }, action: other.action, escortCivilianId: other.escortCivilianId });
  }
  for (const civilian of game.civilians) {
    // Trapped people can be heard crying out at short range through a wall.
    const heard = civilian.state === 'trapped' && distance(survivor, civilian) < 8;
    if (!heard && !seen(civilian)) continue;
    observation.civilians.push({ id: civilian.id, name: civilian.name, x: civilian.x, y: civilian.y, buildingId: civilian.buildingId, state: civilian.state, escortId: civilian.escortId });
    if (civilian.state === 'trapped') remember(survivor.memory.civilians, { id: civilian.id, name: civilian.name, x: civilian.x, y: civilian.y, buildingId: civilian.buildingId, lastSeenTick: game.tick }, 8);
    else survivor.memory.civilians = survivor.memory.civilians.filter(memory => memory.id !== civilian.id);
  }
  for (const loot of game.loot) {
    const building = game.buildings.find(candidate => candidate.id === loot.buildingId);
    if (!building || !insideBuilding(survivor, building) || !seen(loot, 7)) continue;
    observation.loot.push({ id: loot.id, x: loot.x, y: loot.y, kind: loot.kind, amount: loot.amount, buildingId: loot.buildingId });
    remember(survivor.memory.loot, { id: loot.id, x: loot.x, y: loot.y, kind: loot.kind, amount: loot.amount, buildingId: loot.buildingId, lastSeenTick: game.tick }, 24);
    const knownBuilding = survivor.memory.buildings.find(memory => memory.id === building.id);
    if (knownBuilding) knownBuilding.searched = true;
  }
  for (const barricade of game.barricades) if (seen(barricade, 13)) {
    observation.barricades.push({ id: barricade.id, x: barricade.x, y: barricade.y, hp: barricade.hp, maxHp: barricade.maxHp });
  }
  if (home) {
    survivor.memory.homeResources = { ...game.resources };
    survivor.memory.homeStagedResources = stagedResources(game);
    survivor.memory.homeStorageCapacity = game.safeHouse.storageCapacity;
    survivor.memory.homeObservedTick = game.tick;
  }
  observation.enemies.sort((a, b) => distance(survivor, a) - distance(survivor, b) || a.id.localeCompare(b.id));
  return observation;
}

export function shareKnowledge(game: GameState): void {
  if (game.tick % 90 !== 0) return;
  // Exchange copies, so the current pass cannot relay knowledge across an entire chain in one tick.
  const sources = game.survivors.filter(survivor => survivor.alive).map(survivor => ({ id: survivor.id, x: survivor.x, y: survivor.y, memory: structuredClone(survivor.memory) }));
  for (const survivor of game.survivors) {
    if (!survivor.alive) continue;
    for (const source of sources) {
      if (source.id === survivor.id || distance(survivor, source) > 5) continue;
      for (const memory of source.memory.buildings) if (!survivor.memory.buildings.some(known => known.id === memory.id && known.lastSeenTick >= memory.lastSeenTick)) remember(survivor.memory.buildings, { ...memory }, 32);
      for (const memory of source.memory.loot) if (!survivor.memory.loot.some(known => known.id === memory.id && known.lastSeenTick >= memory.lastSeenTick)) remember(survivor.memory.loot, { ...memory }, 24);
      for (const memory of source.memory.civilians) if (!survivor.memory.civilians.some(known => known.id === memory.id && known.lastSeenTick >= memory.lastSeenTick)) remember(survivor.memory.civilians, { ...memory }, 8);
      if (source.memory.homeObservedTick > survivor.memory.homeObservedTick) {
        survivor.memory.homeResources = source.memory.homeResources ? { ...source.memory.homeResources } : null;
        survivor.memory.homeStagedResources = source.memory.homeStagedResources ? { ...source.memory.homeStagedResources } : null;
        survivor.memory.homeStorageCapacity = source.memory.homeStorageCapacity;
        survivor.memory.homeObservedTick = source.memory.homeObservedTick;
      }
      survivor.memory.lastSharedTick = game.tick;
    }
  }
}

export function observeZombie(game: GameState, zombie: Zombie): { id: string; x: number; y: number; buildingId: string | null } | null {
  const radius = (game.time.phase === 'night' ? 8.5 : 10.5) * (1 - game.weather.intensity * .2);
  let nearest: { id: string; x: number; y: number; buildingId: string | null } | null = null, nearestDistance = Infinity;
  for (const survivor of game.survivors) {
    if (!survivor.alive) continue;
    const d = distance(zombie, survivor);
    if (d > radius || d >= nearestDistance || !lineOfSight(zombie, survivor, game.buildings)) continue;
    const angle = Math.atan2(survivor.y - zombie.y, survivor.x - zombie.x);
    const facing = Math.cos(angle - zombie.facing);
    if (d > 3.5 && facing < -.2) continue;
    nearestDistance = d;
    nearest = { id: survivor.id, x: survivor.x, y: survivor.y, buildingId: survivor.insideBuildingId };
  }
  return nearest;
}
