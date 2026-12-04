import type { Barricade, Building, Civilian, District, DistrictKind, LootNode, Resources, Survivor, SurvivorRole, Zombie, ZombieArchetype } from './types.js';
import { deriveSeed, randomInt, randomRange } from './random.js';

const roles: SurvivorRole[] = ['leader', 'scout', 'medic', 'defender', 'scavenger', 'engineer'];
const names = ['Mara', 'Jonah', 'Imani', 'Tariq', 'Ada', 'Luis', 'Nia', 'Eli', 'Sade', 'Reuben', 'Leila', 'Ezra', 'Tomi', 'Aisha', 'Owen', 'Yara', 'Idris', 'Nora', 'Kofi', 'Mina', 'Samir', 'June', 'Tessa', 'Remi'];
const civilianNames = ['Ayo', 'Zuri', 'Kemi', 'Noah', 'Amara'];

export function createDistricts(): District[] {
  const kinds: DistrictKind[] = ['residential', 'commercial', 'medical', 'civic', 'industrial', 'outskirts'];
  return kinds.map((kind, i) => ({ id: `district-${kind}`, kind, x: (i % 3) * 34 - 34, y: Math.floor(i / 3) * 34 - 24, w: 30, h: 30 }));
}

export function createBuildings(seed: number): [Building[], LootNode[], number] {
  const buildings: Building[] = [], loot: LootNode[] = [];
  let rng = seed;
  const slots: [number, number][] = [[-9, -8], [0, -8], [9, -8], [-9, 8], [9, 8]];
  const buildingKinds: Record<DistrictKind, Building['kind'][]> = {
    residential: ['apartment', 'shop', 'supermarket'], commercial: ['shop', 'supermarket', 'police'],
    medical: ['hospital', 'shop', 'apartment'], civic: ['police', 'apartment', 'shop'],
    industrial: ['warehouse', 'fuel', 'warehouse'], outskirts: ['apartment', 'warehouse', 'shop'],
  };
  const stocks: Record<Building['kind'], (keyof Resources)[]> = {
    apartment: ['food', 'water'], shop: ['food', 'materials'], supermarket: ['food', 'water'],
    hospital: ['medicine', 'water'], police: ['ammo', 'medicine'], warehouse: ['materials', 'ammo'],
    fuel: ['fuel', 'materials'], safehouse: [],
  };
  for (const district of createDistricts()) {
    for (let i = 0; i < slots.length; i++) {
      let floors, damage, kindIndex;
      [floors, rng] = randomInt(rng, 1, 5);
      [damage, rng] = randomRange(rng, .08, .65);
      [kindIndex, rng] = randomInt(rng, 0, buildingKinds[district.kind].length);
      const kind = buildingKinds[district.kind][kindIndex];
      const heightRange: Record<Building['kind'], [number, number]> = {
        fuel: [1, 1], warehouse: [1, 2], supermarket: [1, 2], police: [1, 2],
        shop: [1, 3], apartment: [2, 4], hospital: [2, 4], safehouse: [1, 1],
      };
      const [minimumFloors, maximumFloors] = heightRange[kind];
      floors = minimumFloors + Math.floor((floors - 1) * (maximumFloors - minimumFloors + 1) / 4);
      let x = district.x + slots[i][0], y = district.y + slots[i][1];
      if (Math.hypot(x, y) < 12) {
        const angle = Math.atan2(y || 1, x || 1);
        x = Math.cos(angle) * 12.5;
        y = Math.sin(angle) * 12.5;
      }
      const building: Building = {
        id: `b-${buildings.length}`, district: district.kind, kind, x, y,
        w: 6 + (i % 2) * 2, h: 5 + ((i + 1) % 2) * 2, floors, damage,
        roofVisible: true, interiorLit: district.kind === 'medical' || district.kind === 'civic',
      };
      buildings.push(building);
      for (const [stockIndex, kind] of stocks[building.kind].entries()) {
        let amount;
        [amount, rng] = randomInt(rng, 5, 15);
        loot.push({ id: `loot-${loot.length}`, kind, amount, searched: 0, buildingId: building.id, x: building.x + stockIndex * .65 - .3, y: building.y + .3 });
      }
    }
  }
  buildings.push({ id: 'safehouse', district: 'civic', kind: 'safehouse', x: 0, y: 0, w: 10, h: 8, floors: 2, damage: .1, roofVisible: true, interiorLit: true });
  return [buildings, loot, rng];
}

export function createSurvivors(seed: number, count: number, chapter = 1): [Survivor[], number] {
  const survivors: Survivor[] = [];
  let rng = seed;
  for (let i = 0; i < count; i++) {
    let angle, radius, bravery, empathy, discipline;
    [angle, rng] = randomRange(rng, 0, Math.PI * 2);
    [radius, rng] = randomRange(rng, 1.2, 3.3);
    [bravery, rng] = randomRange(rng, .3, .9);
    [empathy, rng] = randomRange(rng, .3, .88);
    [discipline, rng] = randomRange(rng, .35, .95);
    const role = roles[i % roles.length], x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
    if (role === 'medic') empathy = Math.max(empathy, .86);
    if (role === 'defender') bravery = Math.max(bravery, .78);
    if (role === 'engineer') discipline = Math.max(discipline, .82);
    const nameIndex = (i + (chapter - 1) * 6) % names.length;
    const id = chapter === 1 ? `s-${i}` : `s-${chapter}-${i}`;
    survivors.push({
      id, name: names[nameIndex] + (chapter > 4 ? ` ${chapter}` : ''), role, action: 'idle',
      health: 100, stamina: 100, infection: 0, morale: 78 + i % 5, ammo: chapter === 1 ? 18 + i % 3 * 3 : 9,
      hunger: 10 + i % 4 * 2, thirst: 12 + i % 3 * 3, fatigue: 5 + i % 4,
      personality: { bravery, empathy, discipline }, relationships: [],
      memory: { buildings: [{ id: 'safehouse', x: 0, y: 0, kind: 'safehouse', lastSeenTick: 0, searched: true }], loot: [], civilians: [], threats: [], lastSharedTick: 0, homeResources: null, homeStagedResources: null, homeStorageCapacity: 80, homeObservedTick: -1, frontier: i % 8 },
      plan: { kind: 'patrol', targetId: null, buildingId: null, startedTick: 0 },
      rations: { food: chapter > 1 ? 1 : 0, water: chapter > 1 ? 1 : 0, medicine: role === 'medic' ? 2 : 0 },
      actionTicks: 0, decisionTick: i * 3, lastProgressTick: 0, lastAidTick: -900,
      carrying: 0, carryingKind: null, threat: 0, x, y, targetX: 0, targetY: 0, facing: angle,
      cooldown: 0, kills: 0, rescued: 0, alive: true, goal: 'Secure the safe house', intent: 'Survey the nearby street',
      confidence: .7, fallback: false, planAgeTicks: 0, stuckTicks: 0, lastPlanX: x, lastPlanY: y,
      insideBuildingId: null, escortCivilianId: null, diedTick: null, chapter,
    });
  }
  for (const survivor of survivors) {
    survivor.relationships = survivors.filter(other => other.id !== survivor.id).map(other => ({
      survivorId: other.id,
      bond: 40 + deriveSeed(seed, [survivor.id, other.id].sort().join(':')) % 42,
    }));
  }
  return [survivors, rng];
}

export function createCivilians(seed: number, buildings: Building[]): [Civilian[], number] {
  let rng = seed;
  const candidates = buildings.filter(building => building.kind !== 'safehouse');
  const civilians: Civilian[] = [];
  const chosen = new Set<string>();
  for (let i = 0; i < 4; i++) {
    let index;
    [index, rng] = randomInt(rng, 0, candidates.length);
    while (chosen.has(candidates[index].id)) index = (index + 1) % candidates.length;
    const building = candidates[index];
    chosen.add(building.id);
    civilians.push({ id: `c-${i}`, name: civilianNames[i], state: 'trapped', health: 65 + i * 7, facing: 0, escortId: null, buildingId: building.id, x: building.x + .2, y: building.y + .1, panic: .65 });
  }
  return [civilians, rng];
}

export function createZombies(seed: number, count: number): [Zombie[], number] {
  const zombies: Zombie[] = [];
  let rng = seed;
  for (let i = 0; i < count; i++) {
    // Infestation spans the district. Population changes density, not a forced encirclement of the shelter.
    const ring = 15 + Math.sqrt(i / Math.max(1, count)) * 37, angle = (i * 2.399963229728653 + seed % 97 * .031) % (Math.PI * 2);
    let jitter, speed, variant, heading;
    [jitter, rng] = randomRange(rng, -.45, .45);
    [speed, rng] = randomRange(rng, 1.2, 2.25);
    [variant, rng] = randomInt(rng, 0, 9);
    [heading, rng] = randomRange(rng, 0, Math.PI * 2);
    const archetype: ZombieArchetype = variant === 0 ? 'brute' : variant <= 2 ? 'runner' : 'shambler';
    const hp = archetype === 'brute' ? 95 : archetype === 'runner' ? 40 : 54;
    const mult = archetype === 'runner' ? 1.35 : archetype === 'brute' ? .72 : 1;
    const radius = ring + jitter, x = Math.cos(angle) * radius, y = Math.sin(angle) * radius * .85;
    zombies.push({ id: `z-${i}`, action: 'wander', health: hp, maxHealth: hp, speed: speed * mult, facing: heading, variant, archetype,
      targetId: null, x, y, distanceToSafeHouse: radius, stagger: 0, memory: null, wanderHeading: heading, nextWanderTick: 90 + i % 120, diedTick: null });
  }
  return [zombies, rng];
}

export function createBarricades(): Barricade[] {
  const definitions: [number, number, number, Barricade['material']][] = [[7, 0, 0, 'metal'], [-7, 0, Math.PI, 'wood'], [0, 6, Math.PI / 2, 'vehicle'], [0, -6, -Math.PI / 2, 'wood']];
  return definitions.map(([x, y, angle, material], i) => ({ id: `bar-${i}`, x, y, angle, hp: material === 'vehicle' ? 220 : material === 'metal' ? 180 : 130, maxHp: material === 'vehicle' ? 220 : material === 'metal' ? 180 : 130, material }));
}
