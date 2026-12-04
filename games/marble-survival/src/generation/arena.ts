import { NamedRng } from '../../../../packages/seeded-rng/src/index';
import { surfaceSupportAt } from '../physics/course';
import type {
  ArenaBlock, ArenaFeatures, ArenaSurface, ArenaValidationIssue,
  ArenaValidationReport, MarbleArena, MarbleConfig, RoundArchetype, Vec2,
} from '../state/types';

const ARCHETYPES: RoundArchetype[] = ['seeding-sprint', 'gate-gauntlet', 'hazard-circuit', 'final-four', 'championship'];
const TITLES = ['Harbour Descent', 'Clockwork Causeway', 'Tidal Observatory', 'Skybridge Knockout', 'Crown Confluence'];

/** Entrant-sized grids; no survivor inherits the first slots of a larger grid. */
export function createRoundSpawnPoints(config: MarbleConfig, arena: MarbleArena, count: number): Vec2[] {
  if (arena.course?.mode === 'survival') {
    if (arena.roundIndex === 4) {
      const spacing = config.marbleRadius * 2 + 80;
      const startWidth = Math.round(arena.width * 0.72) - config.marbleRadius * 2;
      const columns = Math.max(1, Math.min(count, Math.floor(startWidth / spacing)));
      const rows = Math.ceil(count / columns);
      return Array.from({ length: count }, (_, index) => {
        const row = Math.floor(index / columns), inRow = Math.min(columns, count - row * columns);
        return { x: Math.round((arena.width - startWidth) / 2 + startWidth * (index % columns + 1) / (inRow + 1)),
          y: Math.round(arena.height * 0.84) - config.marbleRadius - (rows - 1 - row) * spacing };
      });
    }
    const radius = Math.min(arena.width, arena.height) * 0.29;
    return Array.from({ length: count }, (_, index) => {
      const angle = (index + 0.5) * Math.PI * 2 / count;
      return { x: Math.round(arena.width / 2 + Math.cos(angle) * radius),
        y: Math.round(arena.height / 2 + Math.sin(angle) * radius) };
    });
  }
  if (arena.roundIndex === 4 && count <= 4) {
    const spacing = Math.max(config.marbleRadius * 2 + 80, Math.min(1600, Math.round(arena.width * 0.22)));
    return Array.from({ length: count }, (_, index) => ({
      x: Math.round(arena.width / 2 + (index - (count - 1) / 2) * spacing), y: arena.spawnY,
    }));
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

function addOuterRails(arena: MarbleArena): void {
  const bands = new Map<string, { y: number; height: number; left: number; right: number; slope: number }>();
  for (const surface of arena.surfaces ?? []) {
    const key = `${surface.y}:${surface.height}`;
    const band = bands.get(key);
    if (band) { band.left = Math.min(band.left, surface.x); band.right = Math.max(band.right, surface.x + surface.width); }
    else bands.set(key, { y: surface.y, height: surface.height, left: surface.x, right: surface.x + surface.width, slope: surface.slopeYPermille });
  }
  let index = 0;
  for (const band of bands.values()) {
    for (const side of ['left', 'right']) {
      const x = side === 'left' ? band.left : band.right - 180;
      arena.obstacles.push({ id: `outer-rail-${arena.roundIndex}-${index}-${side}`, kind: 'block', x, y: band.y,
        width: 180, height: band.height, baseElevation: baseAt(arena, x + 90, band.y), collisionHeight: 900,
        slopeYPermille: band.slope });
    }
    index++;
  }
}

/** A joined banked approach, gentle clock plaza, shared throat and widening finish. */
function addChampionshipContent(arena: MarbleArena, config: MarbleConfig, rng: NamedRng): void {
  const center = arena.width / 2, radius = config.marbleRadius;
  const spineWidth = Math.min(Math.round(arena.width * 0.4), Math.max(900, Math.round(radius * 2.4)));
  const neckWidth = Math.min(arena.width, Math.max(Math.round(arena.width * 0.36), spineWidth + radius * 4));
  const zones = [
    { until: 0.22, width: Math.max(neckWidth, Math.round(arena.width * 0.6)), grade: 150 },
    { until: 0.48, width: neckWidth, grade: 140 },
    { until: 0.62, width: Math.max(neckWidth, Math.round(arena.width * 0.65)), grade: 35 },
    { until: 1, width: arena.width, grade: 140 },
  ];
  let y = 0, elevation = 0;
  arena.surfaces = [];
  for (let index = 0; index < zones.length; index++) {
    const zone = zones[index], end = Math.round(arena.height * zone.until), height = end - y;
    const left = Math.round(center - zone.width / 2), right = Math.round(center + zone.width / 2);
    const spineLeft = Math.round(center - spineWidth / 2), spineRight = Math.round(center + spineWidth / 2);
    const bank = 180;
    for (const section of [
      { x: left, width: spineLeft - left, slope: -bank, base: elevation + Math.round((spineLeft - left) * bank / 1000) },
      { x: spineLeft, width: spineRight - spineLeft, slope: 0, base: elevation },
      { x: spineRight, width: right - spineRight, slope: bank, base: elevation },
    ]) if (section.width > 0) arena.surfaces.push({ id: `crown-zone-${index}-${section.x}`, x: section.x, y,
      width: section.width, height, baseElevation: section.base, slopeXPermille: section.slope, slopeYPermille: zone.grade });
    elevation += Math.round(height * zone.grade / 1000); y = end;
  }
  addOuterRails(arena);
  // A narrower downstream deck is a visible aperture, not an unguarded trap.
  // These uphill-facing wings stand on the broad approach and allow a marble
  // to rebound and roll down the bank towards the same central opening.
  for (let index = 1; index < zones.length; index++) {
    const downstream = zones[index - 1], approach = zones[index];
    if (approach.width <= downstream.width) continue;
    const boundary = Math.round(arena.height * zones[index - 1].until);
    const broadLeft = Math.round(center - approach.width / 2), broadRight = Math.round(center + approach.width / 2);
    const narrowLeft = Math.round(center - downstream.width / 2), narrowRight = Math.round(center + downstream.width / 2);
    for (const [side, x, width, inside] of [
      ['left', broadLeft, narrowLeft - broadLeft, narrowLeft],
      ['right', narrowRight, broadRight - narrowRight, narrowRight],
    ] as const) if (width > 0) arena.obstacles.push({ id: `crown-convergence-wing-${index}-${side}`, kind: 'block',
      x, y: boundary, width, height: Math.max(240, radius),
      baseElevation: baseAt(arena, inside, boundary), collisionHeight: Math.max(1200, radius * 3),
      slopeYPermille: approach.grade });
  }
  const opening = Math.min(neckWidth - 360, Math.max(1000, Math.round(radius * 2.25)));
  const gateY = Math.round(arena.height * 0.385), gateDepth = Math.max(420, radius * 2);
  const left = Math.round(center - neckWidth / 2), gapLeft = Math.round(center - opening / 2), gapRight = Math.round(center + opening / 2);
  for (const [side, x, width] of [['left', left, gapLeft - left], ['right', gapRight, Math.round(center + neckWidth / 2) - gapRight]] as const)
    if (width > 0) arena.obstacles.push({ id: `crown-shared-throat-${side}`, kind: 'block', x, y: gateY, width, height: gateDepth,
      baseElevation: baseAt(arena, center, gateY), collisionHeight: Math.max(1200, radius * 3), slopeYPermille: 140 });
  const clockY = Math.round(arena.height * 0.555);
  const availableClockSpan = Math.min(clockY - Math.round(arena.height * 0.48),
    Math.round(arena.height * 0.62) - clockY) - 40;
  const armRadius = Math.min(Math.max(140, Math.round(radius * 0.5)), Math.floor(availableClockSpan * 0.3));
  const armLength = Math.min(Math.round(arena.width * 0.22), Math.max(1500, radius * 5), availableClockSpan - armRadius);
  // The clock clears the highest bank beneath its complete rotation. A gentle
  // longitudinal grade lets stalled marbles roll again under gravity alone.
  const bankRise = Math.max(0, armLength - spineWidth / 2) * 180 / 1000;
  const armElevation = Math.max(Math.round(radius * 0.85), Math.ceil(bankRise + armLength * 35 / 1000 + armRadius + 40));
  arena.rotors = [{ id: 'crown-clock-arm', x: center, y: clockY,
    centerElevation: baseAt(arena, center, clockY) + armElevation,
    halfLength: armLength, radius: armRadius, periodTicks: 420,
    phaseTicks: rng.nextInt('crown-clock-phase', 420), direction: 1 }];
  const crossingY = Math.round(arena.height * 0.29), crossingWidth = Math.max(700, radius * 2);
  arena.sweepers.push({ id: 'crown-crossing-gate', kind: 'sweeper', baseX: Math.round(center - crossingWidth / 2), baseY: crossingY,
    width: crossingWidth, height: Math.max(320, radius), axis: 'x', amplitude: Math.max(0, Math.round(neckWidth / 2 - crossingWidth / 2 - 220)),
    periodTicks: 300, phaseTicks: rng.nextInt('crown-crossing-phase', 300), restitutionPermille: 800,
    baseElevation: baseAt(arena, center, crossingY), collisionHeight: Math.max(760, Math.round(radius * 2.6)) });
  arena.safeLanes = [Math.round(center - Math.max(40, (opening - radius * 2) * 0.25)),
    Math.round(center + Math.max(40, (opening - radius * 2) * 0.25))];
}

/** Staggered apertures have no shared straight line through successive rows. */
function addApertureRows(arena: MarbleArena, config: MarbleConfig): void {
  const radius = config.marbleRadius;
  const cells = Math.max(2, Math.min(4, Math.floor(arena.width / (radius * 10))));
  const pitch = arena.width / cells;
  const gapWidth = Math.round(pitch / 2);
  const levels = arena.roundIndex === 0 ? [0.77, 0.55, 0.33]
    : arena.roundIndex === 1 ? [0.79, 0.40, 0.19] : [0.84, 0.66];
  const candidateLanes = new Set<number>();
  for (let row = 0; row < levels.length; row++) {
    const y = Math.round(arena.height * levels[row]), depth = Math.max(300, radius);
    const centers = Array.from({ length: cells + (row % 2 === 0 ? 0 : 1) }, (_, index) =>
      Math.round((index + (row % 2 === 0 ? 0.5 : 0)) * pitch));
    const openings = centers.map(center => ({ left: Math.max(180, Math.round(center - gapWidth / 2)),
      right: Math.min(arena.width - 180, Math.round(center + gapWidth / 2)) }));
    let cursor = 0, segment = 0;
    const grade = surfaceSupportAt(arena, { x: arena.width / 2, y })?.slopeYPermille ?? 0;
    for (const opening of [...openings, { left: arena.width, right: arena.width }]) {
      const blockWidth = opening.left - cursor;
      if (blockWidth > 0) {
        arena.obstacles.push({ id: `aperture-${arena.roundIndex}-${row}-${segment}`, kind: 'block',
          x: cursor, y, width: blockWidth, height: depth,
          baseElevation: baseAt(arena, cursor + blockWidth / 2, y),
          collisionHeight: Math.max(850, radius * 3), slopeYPermille: grade });
        // A round, grounded leading nose turns a central impact into a visible
        // lateral deflection. It cannot propel a marble without actual contact.
        if (blockWidth > radius * 4) {
          const guideRadius = Math.min(Math.round(pitch * 0.1), Math.max(420, Math.round(radius * 1.8)));
          const guideY = y + depth;
          const guideX = Math.round(cursor + blockWidth / 2);
          arena.bumpers.push({ id: `aperture-guide-${arena.roundIndex}-${row}-${segment}`, kind: 'bumper',
            x: guideX, y: guideY, radius: guideRadius, restitutionPermille: 740,
            baseElevation: baseAt(arena, guideX, guideY), collisionHeight: Math.max(850, radius * 3) });
        }
        segment++;
      }
      if (opening.right - opening.left > radius * 2 + 80)
        candidateLanes.add(Math.round((opening.left + opening.right) / 2));
      cursor = opening.right;
    }
  }
  arena.safeLanes = [...candidateLanes].sort((a, b) => a - b);
}

function addRaceContent(arena: MarbleArena, config: MarbleConfig, rng: NamedRng): void {
  const { width, height, roundIndex } = arena;
  const radius = config.marbleRadius;
  // Segment rails use the same slope as their supporting deck. The renderer
  // receives baseElevation and the physical collisionHeight, not a taller prop.
  addOuterRails(arena);
  addApertureRows(arena, config);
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
    const x = Math.round(width * (roundIndex === 3 ? 0.1 : 0.28));
    const rampWidth = Math.round(width * (roundIndex === 3 ? 0.8 : 0.44));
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
    arena.safeLanes = [...new Set([...arena.safeLanes, Math.round(width * 0.05), Math.round(width / 3),
      Math.round(width * 2 / 3), Math.round(width * 0.95)])].sort((a, b) => a - b);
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
  if (arena.width > config.worldWidth || arena.width < config.marbleRadius * 4 || arena.height > config.worldHeight || arena.height < 8000)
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
    if (bumper.radius <= 0 || bumper.x - bumper.radius < 0 || bumper.y - bumper.radius < 0
        || bumper.x + bumper.radius > arena.width || bumper.y + bumper.radius > arena.height)
      issues.push({ code: 'geometry-out-of-bounds', entityId: bumper.id, detail: 'Physical cylinder exceeds arena bounds.' });
    if (bumper.launchSpeed !== undefined && (!Number.isSafeInteger(bumper.launchSpeed)
        || bumper.launchSpeed < 0 || bumper.launchSpeed > config.maxVerticalSpeed))
      issues.push({ code: 'geometry-out-of-bounds', entityId: bumper.id, detail: 'Launch exceeds vertical impulse limit.' });
  }
  for (const sweeper of arena.sweepers) {
    const dx = sweeper.axis === 'x' ? sweeper.amplitude : 0, dy = sweeper.axis === 'y' ? sweeper.amplitude : 0;
    if (sweeper.width <= 0 || sweeper.height <= 0 || sweeper.amplitude < 0 || sweeper.periodTicks <= 0
        || sweeper.baseX - dx < 0 || sweeper.baseY - dy < 0
        || sweeper.baseX + sweeper.width + dx > arena.width || sweeper.baseY + sweeper.height + dy > arena.height)
      issues.push({ code: 'geometry-out-of-bounds', entityId: sweeper.id, detail: 'Moving prism leaves its declared arena envelope.' });
  }
  for (const rotor of arena.rotors ?? []) {
    const reach = rotor.halfLength + rotor.radius;
    if (rotor.halfLength <= 0 || rotor.radius <= 0 || rotor.periodTicks <= 0
        || rotor.x - reach < 0 || rotor.y - reach < 0 || rotor.x + reach > arena.width || rotor.y + reach > arena.height)
      issues.push({ code: 'geometry-out-of-bounds', entityId: rotor.id, detail: 'Rotating capsule leaves its declared arena envelope.' });
  }
  for (const lane of arena.safeLanes) if (!Number.isFinite(lane) || lane < config.marbleRadius || lane > arena.width - config.marbleRadius)
    issues.push({ code: 'geometry-out-of-bounds', detail: 'Published route candidate exceeds marble-safe arena bounds.' });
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
  const width = roundIndex === 4 ? Math.min(config.worldWidth, Math.max(10000, config.marbleRadius * 12))
    : roundIndex === 1 ? Math.min(config.worldWidth, Math.max(18000, config.marbleRadius * 24)) : config.worldWidth;
  const height = mode === 'survival' ? Math.min(width, config.worldHeight)
    : roundIndex === 4 ? Math.min(config.worldHeight, 42000)
      : roundIndex === 0 ? Math.max(8000, Math.round(config.worldHeight * 0.78))
        : roundIndex === 1 ? Math.max(8000, Math.round(config.worldHeight * 0.72)) : config.worldHeight;
  const arena: MarbleArena = {
    schemaVersion: 3, generatorVersion: 'marble-arena-v3',
    id: `arena-${roundIndex}-${rng.nextInt(`arena-id-${roundIndex}`, 1000000)}`,
    roundIndex, archetype: ARCHETYPES[roundIndex], width, height,
    spawnY: height - config.marbleRadius - 700, finishY: config.marbleRadius + 700,
    spawnPoints: [], safeLanes: [Math.round(width / 3), Math.round(width * 2 / 3)],
    checkpoints: [0.8, 0.6, 0.4, 0.2].map(fraction => ({ x: width / 2, y: Math.round(height * fraction) })),
    obstacles: [], bumpers: [], hazards: [], windZones: [], sweepers: [], ramps: [], surfaces: [], rotors: [],
    course: { mode, title: TITLES[roundIndex], killElevation: -3000 },
    features: {} as ArenaFeatures, repairCount: 0, fallbackUsed: false,
  };
  if (mode === 'survival') addSurvivalContent(arena, config, rng);
  else if (roundIndex === 4) addChampionshipContent(arena, config, rng);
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

/** One extra, physically decided championship heat; lifecycle limits belong to the rules. */
export function generateChampionshipTiebreakArena(config: MarbleConfig, rng: NamedRng, entrantCount: number): MarbleArena {
  const arena = generateMarbleArena(config, 2, rng, entrantCount);
  arena.id = `crown-sudden-death-${arena.id}`;
  arena.roundIndex = 4;
  arena.archetype = 'championship';
  arena.course = { mode: 'survival', title: 'Crown sudden death', killElevation: -3000 };
  const diameterForGrid = Math.ceil((config.marbleRadius * 2 + 80) * Math.sqrt(entrantCount) / 0.30);
  arena.width = Math.min(config.worldWidth, config.worldHeight, Math.max(12000, config.marbleRadius * 16, diameterForGrid));
  arena.height = arena.width;
  arena.spawnY = Math.round(arena.height * 0.84) - config.marbleRadius;
  arena.finishY = config.marbleRadius + 700;
  arena.safeLanes = [Math.round(arena.width / 2)];
  arena.checkpoints = [];
  arena.surfaces = [];
  const margin = Math.round(arena.width * 0.14), size = arena.width - margin * 2;
  const tileBoundary = (index: number): number => margin + Math.round(size * index / 3);
  // All four corners withdraw together, then the four arms of the cross.
  // Opposite starts receive the same floor lifetime; mechanical timing is
  // fixed before the heat and does not inspect any competitor or prediction.
  for (let index = 0; index < 9; index++) {
    if (index === 4) continue;
    const col = index % 3, row = Math.floor(index / 3);
    arena.surfaces.push({ id: `crown-sudden-outer-${index}`, x: tileBoundary(col), y: tileBoundary(row),
      width: tileBoundary(col + 1) - tileBoundary(col), height: tileBoundary(row + 1) - tileBoundary(row),
      baseElevation: 0, slopeXPermille: 0, slopeYPermille: 0,
      deactivatesAtRoundTick: col !== 1 && row !== 1 ? 600 : 960 });
  }
  const centerStart = tileBoundary(1), centerSize = tileBoundary(2) - centerStart;
  for (let index = 0; index < 9; index++) {
    const col = index % 3, row = Math.floor(index / 3);
    const x = centerStart + Math.round(centerSize * col / 3), y = centerStart + Math.round(centerSize * row / 3);
    arena.surfaces.push({ id: `crown-sudden-core-${index}`, x, y,
      width: centerStart + Math.round(centerSize * (col + 1) / 3) - x,
      height: centerStart + Math.round(centerSize * (row + 1) / 3) - y,
      baseElevation: 0, slopeXPermille: 0, slopeYPermille: 0,
      deactivatesAtRoundTick: index === 4 ? undefined : 1350 });
  }
  const phase = rng.nextInt('crown-sudden-clock-phase', 41) - 20;
  arena.rotors = [{ id: 'crown-sudden-clock', x: Math.round(arena.width / 2), y: Math.round(arena.height / 2),
    centerElevation: Math.max(220, Math.round(config.marbleRadius * 0.8)),
    halfLength: Math.round(arena.width * 0.375), radius: Math.max(150, Math.round(config.marbleRadius * 0.55)),
    periodTicks: 480, phaseTicks: (phase + 480) % 480,
    direction: rng.nextInt('crown-sudden-clock-direction', 2) === 0 ? -1 : 1, startsAtRoundTick: 90 }];
  arena.spawnPoints = createRoundSpawnPoints(config, arena, entrantCount);
  arena.features = summarize(arena);
  const validation = validateMarbleArena(arena, config);
  if (!validation.valid) throw new RangeError(`invalid-championship-tiebreak-arena:${JSON.stringify(validation.issues)}`);
  return arena;
}
