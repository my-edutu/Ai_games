import { NamedRng } from '../../../../packages/seeded-rng/src/index';
import { surfaceSupportAt } from '../physics/course';
import type {
  ArenaBlock, ArenaFeatures, ArenaSurface, ArenaValidationIssue,
  ArenaValidationReport, MarbleArena, MarbleConfig, RoundArchetype, Vec2,
} from '../state/types';

const ARCHETYPES: RoundArchetype[] = ['seeding-sprint', 'gate-gauntlet', 'hazard-circuit', 'final-four', 'championship'];
const TITLES = ['Harbour Descent', 'Clockwork Causeway', 'Tidal Observatory', 'Skybridge Knockout', 'Crown Descent'];

/** Entrant-sized grids; no survivor inherits the first slots of a larger grid. */
export function createRoundSpawnPoints(config: MarbleConfig, arena: MarbleArena, count: number): Vec2[] {
  if (arena.course?.mode === 'survival') {
    const radius = Math.min(arena.width, arena.height) * 0.29;
    return Array.from({ length: count }, (_, index) => {
      const angle = (index + 0.5) * Math.PI * 2 / count;
      return { x: Math.round(arena.width / 2 + Math.cos(angle) * radius),
        y: Math.round(arena.height / 2 + Math.sin(angle) * radius) };
    });
  }
  const minimumSpacing = config.marbleRadius * 2 + 80;
  const columns = Math.min(count, Math.max(1, Math.floor((arena.width - config.marbleRadius * 4) / minimumSpacing)));
  const rows = Math.ceil(count / columns);
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns);
    const inRow = Math.min(columns, count - row * columns);
    const column = index % columns;
    return { x: Math.round(arena.width * (column + 1) / (inRow + 1)),
      y: arena.spawnY - (rows - 1 - row) * minimumSpacing };
  });
}

function summarize(arena: MarbleArena): ArenaFeatures {
  const colliderCount = arena.obstacles.length + arena.bumpers.length + arena.sweepers.length + (arena.rotors?.length ?? 0);
  const hazardArea = arena.hazards.reduce((sum, hazard) => sum + hazard.width * hazard.height, 0);
  return {
    archetype: arena.archetype, colliderCount,
    expectedContactLoad: colliderCount * 3 + arena.sweepers.length * 12 + arena.bumpers.length * 4,
    bottlenecks: arena.obstacles.length + arena.sweepers.length,
    hazardDensityPermille: Math.round(hazardArea * 1000 / (arena.width * arena.height)),
    windIntensity: arena.windZones.reduce((max, wind) => Math.max(max, Math.abs(wind.forceX) + Math.abs(wind.forceY)), 0),
    routeAsymmetryPermille: arena.roundIndex === 4 ? 0 : 100,
    difficultyScore: 20 + arena.roundIndex * 12 + arena.sweepers.length * 8 + arena.hazards.length * 7,
  };
}

function addDeck(arena: MarbleArena, roundIndex: number): void {
  const grades = roundIndex === 0 ? [80, 100, 80, 100]
    : roundIndex === 1 ? [90, 110, 70, 100]
      : roundIndex === 3 ? [70, 110, 80, 100] : [80, 100, 80, 100];
  let elevation = 0;
  let y = 0;
  arena.surfaces = grades.map((grade, index): ArenaSurface => {
    const nextY = Math.round(arena.height * (index + 1) / grades.length);
    const surface = { id: `deck-${roundIndex}-${index}`, x: 0, y, width: arena.width,
      height: nextY - y, baseElevation: elevation, slopeXPermille: 0, slopeYPermille: grade };
    elevation += Math.round(surface.height * grade / 1000);
    y = nextY;
    return surface;
  });
}

function baseAt(arena: MarbleArena, x: number, y: number): number {
  return surfaceSupportAt(arena, { x, y }, 0)?.elevation ?? 0;
}

function addRaceContent(arena: MarbleArena, config: MarbleConfig, rng: NamedRng): void {
  const { width, height, roundIndex } = arena;
  const radius = config.marbleRadius;
  // Segment rails use the same slope as their supporting deck. The renderer
  // receives baseElevation and the physical collisionHeight, not a taller prop.
  for (const surface of arena.surfaces ?? []) {
    for (const side of ['left', 'right']) {
      arena.obstacles.push({ id: `${surface.id}-rail-${side}`, kind: 'block',
        x: side === 'left' ? 0 : width - 180, y: surface.y, width: 180, height: surface.height,
        baseElevation: surface.baseElevation, collisionHeight: 900, slopeYPermille: surface.slopeYPermille });
    }
  }
  const levels = [0.76, 0.58, 0.37];
  for (let index = 0; index < levels.length; index++) {
    const y = Math.round(height * levels[index]);
    const blockWidth = Math.round(width * 0.13);
    const mirrored = roundIndex === 4;
    const centers = mirrored ? [width * 0.23, width * 0.77]
      : [width * (index % 2 === 0 ? 0.36 : 0.64)];
    for (let side = 0; side < centers.length; side++) {
      const x = Math.round(centers[side] - blockWidth / 2);
      arena.obstacles.push({ id: `gate-${roundIndex}-${index}-${side}`, kind: 'block',
        x, y, width: blockWidth, height: Math.max(360, radius * 2),
        baseElevation: baseAt(arena, x + blockWidth / 2, y), collisionHeight: 760 });
    }
  }
  // Skybridge machinery sits on the approach, never suspended inside the jump
  // opening. Its impulse is an observable contact, not an invisible launch.
  const bumperLevels = roundIndex === 3 ? [0.73, 0.66, 0.28] : [0.69, 0.49, 0.28];
  for (let index = 0; index < bumperLevels.length; index++) {
    const y = Math.round(height * bumperLevels[index]);
    const offset = width * (index % 2 === 0 ? 0.12 : 0.2);
    for (const side of [-1, 1]) {
      const x = Math.round(width / 2 + offset * side);
      arena.bumpers.push({ id: `bumper-${roundIndex}-${index}-${side}`, kind: 'bumper', x, y,
        radius: Math.max(360, radius + 120), restitutionPermille: 850,
        baseElevation: baseAt(arena, x, y), collisionHeight: 780,
        launchSpeed: roundIndex === 3 && index === 1 ? Math.min(config.maxVerticalSpeed, 80) : undefined });
    }
  }
  if (roundIndex === 1 || roundIndex === 3) {
    const rampY = Math.round(height * 0.51);
    const rampHeight = Math.round(Math.min(6000, height * 0.08));
    const x = Math.round(width * (roundIndex === 3 ? 0.1 : 0.26));
    const rampWidth = Math.round(width * (roundIndex === 3 ? 0.8 : 0.48));
    arena.ramps.push({ id: `factory-ramp-${roundIndex}-0`, kind: 'ramp',
      x, y: rampY, width: rampWidth, height: rampHeight, axis: 'y',
      startElevation: baseAt(arena, width / 2, rampY) + Math.min(1200, Math.round(height * 0.015)),
      endElevation: baseAt(arena, width / 2, rampY + rampHeight) });
    const sweeperY = Math.round(height * 0.31);
    arena.sweepers.push({ id: `sweeper-${roundIndex}-0`, kind: 'sweeper',
      baseX: Math.round(width / 2 - 1700), baseY: sweeperY,
      width: 3400, height: 220, axis: 'x', amplitude: Math.round(width * 0.23),
      periodTicks: 480, phaseTicks: rng.nextInt(`arena-machine-${roundIndex}`, 480),
      restitutionPermille: 820, baseElevation: baseAt(arena, width / 2, sweeperY), collisionHeight: 660 });
  }
  if (roundIndex === 3) {
    const lipY = Math.round(height * 0.51);
    const gapLength = Math.min(2200, Math.round(height * 0.03));
    // The gap starts at the uphill lip. About 100 units/tick plus the real
    // 1.2m elevation gives ~3.3m of flight; contact-slowed marbles can fall
    // short. Continuous 2.4m side causeways provide a longer lateral bypass.
    arena.hazards.push({ id: 'skybridge-jump-gap', kind: 'pit', x: Math.round(width * 0.1),
      y: lipY - gapLength, width: Math.round(width * 0.8), height: gapLength });
    arena.safeLanes = [Math.round(width * 0.05), Math.round(width / 3),
      Math.round(width * 2 / 3), Math.round(width * 0.95)];
  }
}

function addSurvivalContent(arena: MarbleArena, config: MarbleConfig, rng: NamedRng): void {
  const margin = Math.round(arena.width / 6);
  const size = arena.width - margin * 2;
  const outer = [0, 1, 2, 3, 5, 6, 7, 8];
  for (let index = outer.length - 1; index > 0; index--) {
    const selected = rng.nextInt('arena-survival-collapse', index + 1);
    [outer[index], outer[selected]] = [outer[selected], outer[index]];
  }
  arena.surfaces = Array.from({ length: 9 }, (_, index) => {
    const col = index % 3;
    const row = Math.floor(index / 3);
    const x = margin + Math.round(size * col / 3);
    const y = margin + Math.round(size * row / 3);
    return { id: `observatory-tile-${index}`, x, y,
      width: margin + Math.round(size * (col + 1) / 3) - x,
      height: margin + Math.round(size * (row + 1) / 3) - y,
      baseElevation: 0, slopeXPermille: 0, slopeYPermille: 0,
      deactivatesAtRoundTick: index === 4 ? undefined : 900 + outer.indexOf(index) * 135 };
  });
  arena.rotors = [{ id: 'observatory-arm', x: arena.width / 2, y: arena.height / 2,
    centerElevation: Math.max(220, Math.round(config.marbleRadius * 0.8)),
    halfLength: Math.round(arena.width * 0.25), radius: Math.max(150, Math.round(config.marbleRadius * 0.55)),
    periodTicks: 660, phaseTicks: rng.nextInt('arena-survival-rotor', 660), direction: 1, startsAtRoundTick: 480 }];
}

export function validateMarbleArena(arena: MarbleArena, config: MarbleConfig): ArenaValidationReport {
  const issues: ArenaValidationIssue[] = [];
  if (arena.width !== config.worldWidth || arena.height > config.worldHeight || arena.height < 8000)
    issues.push({ code: 'world-bounds', detail: 'Arena exceeds its configured physical world envelope.' });
  if (arena.spawnPoints.length < 1 || arena.spawnPoints.length > config.rosterSize)
    issues.push({ code: 'spawn-count', detail: 'Spawn count must cover the current entrants within the roster cap.' });
  if (!(arena.finishY > config.marbleRadius && arena.finishY < arena.spawnY))
    issues.push({ code: 'finish-order', detail: 'Finish must be inside the arena and below the starting band.' });
  for (let index = 0; index < arena.spawnPoints.length; index++) {
    const point = arena.spawnPoints[index];
    if (point.x < config.marbleRadius || point.x > arena.width - config.marbleRadius
        || point.y < config.marbleRadius || point.y > arena.height - config.marbleRadius)
      issues.push({ code: 'spawn-out-of-bounds', entityId: `spawn-${index}`, detail: 'Spawn exceeds marble-safe arena bounds.' });
    if (arena.course && !surfaceSupportAt(arena, point))
      issues.push({ code: 'spawn-out-of-bounds', entityId: `spawn-${index}`, detail: 'Spawn lacks a physical supporting surface.' });
    for (let other = index + 1; other < arena.spawnPoints.length; other++) {
      const next = arena.spawnPoints[other];
      if ((point.x - next.x) ** 2 + (point.y - next.y) ** 2 < (config.marbleRadius * 2) ** 2)
        issues.push({ code: 'spawn-overlap', entityId: `spawn-${index}:${other}`, detail: 'Spawn spheres overlap.' });
    }
  }
  const colliderCount = arena.obstacles.length + arena.bumpers.length + arena.sweepers.length + (arena.rotors?.length ?? 0);
  if (colliderCount > config.maxColliders) issues.push({ code: 'collider-budget', detail: 'Physical collider budget exceeded.' });
  if (arena.features.expectedContactLoad > config.maxContactsPerTick)
    issues.push({ code: 'contact-budget', detail: 'Expected contact count exceeds the declared budget.' });
  for (const rectangle of [...arena.obstacles, ...arena.hazards, ...arena.ramps, ...(arena.surfaces ?? [])]) {
    if (rectangle.x < 0 || rectangle.y < 0 || rectangle.width <= 0 || rectangle.height <= 0
        || rectangle.x + rectangle.width > arena.width || rectangle.y + rectangle.height > arena.height)
      issues.push({ code: 'geometry-out-of-bounds', entityId: rectangle.id, detail: 'Physical rectangle exceeds arena bounds.' });
  }
  for (const bumper of arena.bumpers) {
    if (bumper.launchSpeed !== undefined && (!Number.isSafeInteger(bumper.launchSpeed)
        || bumper.launchSpeed < 0 || bumper.launchSpeed > config.maxVerticalSpeed))
      issues.push({ code: 'geometry-out-of-bounds', entityId: bumper.id, detail: 'Launch exceeds vertical impulse limit.' });
  }
  for (const ramp of arena.ramps) {
    if (![ramp.startElevation, ramp.endElevation].every(value => Number.isSafeInteger(value) && value >= 0 && value <= config.worldHeight))
      issues.push({ code: 'geometry-out-of-bounds', entityId: ramp.id, detail: 'Ramp elevation exceeds deterministic limits.' });
  }
  return { valid: issues.length === 0, issues, features: arena.features };
}

/** Authored geometry with seeded machine phases, never an empty success fallback. */
export function generateMarbleArena(config: MarbleConfig, roundIndex: number, rng: NamedRng, entrantCount = config.rosterSize): MarbleArena {
  if (!Number.isInteger(roundIndex) || roundIndex < 0 || roundIndex > 4) throw new RangeError('roundIndex');
  if (!Number.isInteger(entrantCount) || entrantCount < 1 || entrantCount > config.rosterSize) throw new RangeError('entrantCount');
  const mode = roundIndex === 2 ? 'survival' : 'race';
  const height = mode === 'survival' ? Math.min(config.worldWidth, config.worldHeight) : config.worldHeight;
  const arena: MarbleArena = {
    schemaVersion: 3, generatorVersion: 'marble-arena-v3',
    id: `arena-${roundIndex}-${rng.nextInt(`arena-id-${roundIndex}`, 1000000)}`,
    roundIndex, archetype: ARCHETYPES[roundIndex], width: config.worldWidth, height,
    spawnY: height - config.marbleRadius - 700, finishY: config.marbleRadius + 700,
    spawnPoints: [], safeLanes: [Math.round(config.worldWidth / 3), Math.round(config.worldWidth * 2 / 3)],
    checkpoints: [0.8, 0.6, 0.4, 0.2].map(fraction => ({ x: config.worldWidth / 2, y: Math.round(height * fraction) })),
    obstacles: [], bumpers: [], hazards: [], windZones: [], sweepers: [], ramps: [], surfaces: [], rotors: [],
    course: { mode, title: TITLES[roundIndex], killElevation: -3000 },
    features: {} as ArenaFeatures, repairCount: 0, fallbackUsed: false,
  };
  if (mode === 'survival') addSurvivalContent(arena, config, rng);
  else { addDeck(arena, roundIndex); addRaceContent(arena, config, rng); }
  arena.spawnPoints = createRoundSpawnPoints(config, arena, entrantCount);
  arena.features = summarize(arena);
  const validation = validateMarbleArena(arena, config);
  if (!validation.valid) {
    // A malformed authored arena is an explicit technical failure. Silently
    // replacing a championship with an empty track would change the contest.
    throw new RangeError(`invalid-marble-arena:${JSON.stringify(validation.issues)}`);
  }
  return arena;
}
