import { RESOURCE_KINDS, RESOURCE_CAPS, STAGED_SUPPLY_CAP } from '../dist/inventory.js';

// Additive migration for the earlier v4 inventory schema. Preserve every world
// outcome and quantity; an absent cache array means this feature did not exist.
// Present-but-invalid fields are deliberately left to the normal validator.
export function upgradeRecoveryState(game) {
  if (game?.version !== 4 || !Array.isArray(game.survivors)) return game;
  const missingCaches = !Object.hasOwn(game, 'stagedSupplies');
  const survivors = game.survivors.map(survivor => {
    if (!survivor.memory || typeof survivor.memory !== 'object') return survivor;
    const memory = survivor.memory;
    const missingStock = !Object.hasOwn(memory, 'homeStagedResources');
    const missingCapacity = !Object.hasOwn(memory, 'homeStorageCapacity');
    if (!missingStock && !missingCapacity) return survivor;
    return { ...survivor, memory: { ...memory,
      ...(missingStock ? { homeStagedResources: null } : {}),
      ...(missingCapacity ? { homeStorageCapacity: 80 } : {}) } };
  });
  let result = !missingCaches && survivors.every((s, i) => s === game.survivors[i])
    ? game : { ...game, survivors, ...(missingCaches ? { stagedSupplies: [] } : {}) };
  // Earlier v4 rain collection could exceed a shelf's effective capacity. Move
  // those exact units to a visible pile; never delete a player's saved supplies.
  if (Array.isArray(result.stagedSupplies) && Number.isFinite(result.safeHouse?.storageCapacity)) {
    for (let slot = 0; slot < RESOURCE_KINDS.length; slot++) {
      const kind = RESOURCE_KINDS[slot], capacity = Math.min(RESOURCE_CAPS[kind], result.safeHouse.storageCapacity);
      const excess = result.resources?.[kind] - capacity;
      if (!(excess > 0) || !Number.isFinite(excess)) continue;
      const existing = result.stagedSupplies.find(cache => cache.kind === kind);
      if (excess + (existing?.amount || 0) > STAGED_SUPPLY_CAP) continue;
      if (result === game) result = { ...game, resources: { ...game.resources }, stagedSupplies: game.stagedSupplies.map(cache => ({ ...cache })) };
      else {
        if (result.resources === game.resources) result.resources = { ...game.resources };
        if (result.stagedSupplies === game.stagedSupplies) result.stagedSupplies = game.stagedSupplies.map(cache => ({ ...cache }));
      }
      const cache = result.stagedSupplies.find(value => value.kind === kind);
      if (cache) cache.amount += excess;
      else result.stagedSupplies.push({ id: `staged-${kind}`, kind, amount: excess,
        x: result.safeHouse.x + (slot % 3 - 1) * 1.4, y: result.safeHouse.y + 2.4 + Math.floor(slot / 3) * .8 });
      result.resources[kind] = capacity;
    }
  }
  return result;
}

export function recoveryCandidates(serialized) {
  return serialized.flatMap(body => {
    if (typeof body !== 'string' || body.length > 2000000) return [];
    try {
      const saved = JSON.parse(body);
      return saved && [2, 3].includes(saved.schema) && Number.isFinite(saved.savedAt)
        ? [{ ...saved, game: upgradeRecoveryState(saved.game) }] : [];
    } catch { return []; }
  }).sort((a, b) => b.savedAt - a.savedAt);
}
