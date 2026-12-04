import type { GameState, Resources, Survivor } from './types.js';

export const RESOURCE_KINDS: (keyof Resources)[] = ['food', 'water', 'medicine', 'ammo', 'materials', 'fuel'];
export const RESOURCE_CAPS: Resources = { food: 120, water: 120, medicine: 40, ammo: 240, materials: 160, fuel: 80 };
// One physical cache per kind, enough for all authored city stock, with a hard finite bound.
export const STAGED_SUPPLY_CAP = 1000;
export const emptyResources = (): Resources => ({ food: 0, water: 0, medicine: 0, ammo: 0, materials: 0, fuel: 0 });

export function stagedResources(game: GameState): Resources {
  const result = emptyResources();
  for (const cache of game.stagedSupplies) result[cache.kind] += cache.amount;
  return result;
}

export function rememberedShelterResources(survivor: Survivor): Resources {
  const result = emptyResources();
  for (const kind of RESOURCE_KINDS) result[kind] = (survivor.memory.homeResources?.[kind] ?? 0) + (survivor.memory.homeStagedResources?.[kind] ?? 0);
  return result;
}

export function shelterAvailable(game: GameState, kind: keyof Resources): number {
  return game.resources[kind] + game.stagedSupplies.filter(cache => cache.kind === kind).reduce((sum, cache) => sum + cache.amount, 0);
}

export function shelterStorageCapacity(game: GameState, kind: keyof Resources): number {
  return Math.min(RESOURCE_CAPS[kind], game.safeHouse.storageCapacity);
}

export function shelterFreeCapacity(game: GameState, kind: keyof Resources): number {
  const storedRoom = Math.max(0, shelterStorageCapacity(game, kind) - game.resources[kind]);
  const cache = game.stagedSupplies.find(candidate => candidate.kind === kind);
  return storedRoom + Math.max(0, STAGED_SUPPLY_CAP - (cache?.amount ?? 0));
}

// A transfer only accepts what the actual main container and physical cache can hold.
// Callers retain any unaccepted cargo, or leave an uncollected yield outside inventory.
export function putInShelter(game: GameState, kind: keyof Resources, requested: number) {
  const offered = Math.max(0, requested);
  const stored = Math.min(offered, Math.max(0, shelterStorageCapacity(game, kind) - game.resources[kind]));
  game.resources[kind] += stored;
  const staged = stageSupply(game, kind, offered - stored);
  return { stored, staged, accepted: stored + (staged?.amount ?? 0) };
}

export function takeFromShelter(game: GameState, kind: keyof Resources, requested: number): number {
  let remaining = Math.max(0, requested);
  const stored = Math.min(remaining, game.resources[kind]);
  game.resources[kind] = Math.max(0, game.resources[kind] - stored);
  remaining -= stored;
  for (const cache of game.stagedSupplies) {
    if (cache.kind !== kind || remaining <= 0) continue;
    const taken = Math.min(remaining, cache.amount);
    cache.amount = Math.max(0, cache.amount - taken);
    remaining -= taken;
  }
  return Math.max(0, requested - remaining);
}

export function personalAvailable(survivor: Survivor, kind: keyof Resources): number {
  const ration = kind === 'food' || kind === 'water' || kind === 'medicine' ? survivor.rations[kind] : 0;
  return ration + (survivor.carryingKind === kind ? survivor.carrying : 0);
}

export function rationAvailable(game: GameState, survivor: Survivor, kind: 'food' | 'water' | 'medicine'): number {
  const home = Math.hypot(survivor.x - game.safeHouse.x, survivor.y - game.safeHouse.y) < 5.2;
  return personalAvailable(survivor, kind) + (home ? shelterAvailable(game, kind) : 0);
}

export function consumeRation(game: GameState, survivor: Survivor, kind: 'food' | 'water' | 'medicine'): boolean {
  if (rationAvailable(game, survivor, kind) < 1) return false;
  let remaining = 1;
  if (survivor.carryingKind === kind) {
    const taken = Math.min(remaining, survivor.carrying);
    survivor.carrying -= taken; remaining -= taken;
    if (survivor.carrying <= 0) { survivor.carrying = 0; survivor.carryingKind = null; }
  }
  const personal = Math.min(remaining, survivor.rations[kind]);
  survivor.rations[kind] -= personal; remaining -= personal;
  if (remaining > 0) takeFromShelter(game, kind, remaining);
  return true;
}

export function stageSupply(game: GameState, kind: keyof Resources, requested: number): { amount: number; id: string; x: number; y: number } | null {
  let cache = game.stagedSupplies.find(candidate => candidate.kind === kind);
  const amount = Math.min(Math.max(0, requested), STAGED_SUPPLY_CAP - (cache?.amount ?? 0));
  if (amount <= 0) return null;
  if (!cache) {
    const slot = RESOURCE_KINDS.indexOf(kind);
    cache = { id: `staged-${kind}`, kind, amount: 0, x: game.safeHouse.x + (slot % 3 - 1) * 1.4, y: game.safeHouse.y + 2.4 + Math.floor(slot / 3) * .8 };
    game.stagedSupplies.push(cache);
  }
  cache.amount += amount;
  return { amount, id: cache.id, x: cache.x, y: cache.y };
}
