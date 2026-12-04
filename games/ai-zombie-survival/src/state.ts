import type { GameState, NavigationRoute, SurvivorMemory } from './types.js';

function cloneRoute(route: NavigationRoute | undefined): NavigationRoute | undefined {
  return route ? { ...route, points: route.points.map(point => ({ ...point })) } : undefined;
}

function cloneMemory(memory: SurvivorMemory): SurvivorMemory {
  return {
    ...memory,
    buildings: memory.buildings.map(building => ({ ...building })),
    loot: memory.loot.map(loot => ({ ...loot })),
    civilians: memory.civilians.map(civilian => ({ ...civilian })),
    threats: memory.threats.map(threat => ({ ...threat })),
    homeResources: memory.homeResources ? { ...memory.homeResources } : null,
    homeStagedResources: memory.homeStagedResources ? { ...memory.homeStagedResources } : null,
  };
}

/** A complete detached v4 copy. Explicit fixed schemas avoid the structured-clone hot-path cost. */
export function cloneGameState(state: GameState): GameState {
  return {
    ...state,
    rngStreams: { ...state.rngStreams }, runConfig: { ...state.runConfig },
    survivors: state.survivors.map(survivor => ({
      ...survivor, personality: { ...survivor.personality }, relationships: survivor.relationships.map(relation => ({ ...relation })),
      memory: cloneMemory(survivor.memory), plan: { ...survivor.plan }, rations: { ...survivor.rations },
      ...('route' in survivor ? { route: cloneRoute(survivor.route) } : {}),
    })),
    civilians: state.civilians.map(civilian => ({ ...civilian, ...('route' in civilian ? { route: cloneRoute(civilian.route) } : {}) })),
    zombies: state.zombies.map(zombie => ({ ...zombie, memory: zombie.memory ? { ...zombie.memory } : null, ...('route' in zombie ? { route: cloneRoute(zombie.route) } : {}) })),
    barricades: state.barricades.map(barricade => ({ ...barricade })),
    loot: state.loot.map(loot => ({ ...loot })), buildings: state.buildings.map(building => ({ ...building })), districts: state.districts.map(district => ({ ...district })),
    resources: { ...state.resources }, time: { ...state.time }, weather: { ...state.weather },
    safeHouse: { ...state.safeHouse, features: [...state.safeHouse.features] },
    events: state.events.map(event => ({ ...event })), audit: state.audit.map(entry => ({ ...entry })),
    progression: { ...state.progression }, objective: { ...state.objective }, score: { ...state.score },
    session: { ...state.session, startingKit: { ...state.session.startingKit }, history: state.session.history.map(chapter => ({ ...chapter, members: chapter.members.map(member => ({ ...member })) })) },
    waves: state.waves.map(wave => ({ ...wave })),
    migration: { ...state.migration },
    stagedSupplies: state.stagedSupplies.map(cache => ({ ...cache })),
  };
}
