import type {
  ArenaBlock,
  ArenaBumper,
  ArenaRamp,
  ArenaRotor,
  ArenaSweeper,
  MarbleAction,
  MarbleCompetitor,
  MarbleConfig,
  MarbleState,
  PhysicsContact,
  PhysicsStepResult,
  Vec2
} from '../state/types';
import { FIXED_SCALE, clampInteger, clampMagnitude, divideRound, dotPermille, integerSqrt, normalizePermille, triangleWave } from './fixed';
import { courseLiveTick, pointInRectangle, rotorTransform, surfaceSupportAt, type SurfaceSupport } from './course';
import { advanceContinuousMotion } from './continuous';

const POSITION_LIMIT = 10_000_000;
const VELOCITY_PREFILTER_MULTIPLIER = 8;
/** Approximate authoritative collision envelopes (millimetre-scale fixed points).
 * These heights match the physical machine silhouettes in the WebGL arena.
 * Full top-face/rotating rigid-body collision remains a separate Gauntlet gate. */
const BLOCK_COLLIDER_TOP = 760;
const SWEEPER_COLLIDER_TOP = 660;
const BUMPER_COLLIDER_TOP = 780;
// Matches the illuminated reactor well below the zero-height track surface.
// Pit floors are terminal, not a new platform on which to resume racing.
const PIT_FLOOR_DEPTH = 900;

interface Rectangle {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: 'obstacle' | 'sweeper';
  restitutionPermille: number;
  velocity: Vec2;
  baseElevation: number;
  collisionHeight: number;
  slopeYPermille: number;
}

function cloneState(state: MarbleState): MarbleState {
  return {
    ...state,
    marbles: state.marbles.map(marble => ({
      ...marble,
      position: { ...marble.position },
      velocity: { ...marble.velocity },
      traits: { ...marble.traits }
    })),
    activeIds: [...state.activeIds],
    roundEntrantIds: [...state.roundEntrantIds],
    qualifiedIds: [...state.qualifiedIds],
    eliminatedIds: [...state.eliminatedIds],
    roundResults: state.roundResults.map(result => ({ ...result, qualifierIds: [...result.qualifierIds], eliminatedIds: [...result.eliminatedIds] })),
    records: { ...state.records },
    season: { ...state.season, recentResults: state.season.recentResults.map(result => ({ ...result })) },
    influence: { ...state.influence },
    arena: state.arena
  };
}

function insideRectangle(position: Vec2, rectangle: { x: number; y: number; width: number; height: number }): boolean {
  return position.x >= rectangle.x && position.x <= rectangle.x + rectangle.width && position.y >= rectangle.y && position.y <= rectangle.y + rectangle.height;
}

function rampElevationAt(ramp: ArenaRamp, position: Vec2): number | null {
  if (!insideRectangle(position, ramp)) return null;
  const length = ramp.axis === 'x' ? ramp.width : ramp.height;
  if (length <= 0) return null;
  const offset = ramp.axis === 'x' ? position.x - ramp.x : position.y - ramp.y;
  const clampedOffset = Math.max(0, Math.min(length, offset));
  return ramp.startElevation + divideRound((ramp.endElevation - ramp.startElevation) * clampedOffset, length);
}

function supportElevation(state: MarbleState, position: Vec2): number | null {
  if (state.arena.course) return surfaceSupportAt(state.arena, position, courseLiveTick(state))?.elevation ?? null;
  let support: number | null = null;
  for (const ramp of state.arena.ramps) {
    const elevation = rampElevationAt(ramp, position);
    if (elevation === null) continue;
    support = support === null ? elevation : Math.max(support, elevation);
  }
  return support;
}

function isInsideOpenPit(state: MarbleState, position: Vec2): boolean {
  return state.arena.hazards.some(hazard =>
    hazard.kind === 'pit' && insideRectangle(position, hazard)
  );
}

function gravityDelta(config: MarbleConfig, substep: number, substeps: number): number {
  const before = divideRound(config.gravityPerTick * substep, substeps);
  const after = divideRound(config.gravityPerTick * (substep + 1), substeps);
  return after - before;
}

function advanceVertical(
  marble: MarbleCompetitor,
  previousSupport: number | null,
  nextSupport: number | null,
  config: MarbleConfig,
  substep: number,
  substeps: number,
  pitOpen: boolean,
  previousElevation: number
): void {
  if (pitOpen) {
    // The floor was cut away. Detach from the support and let the marble
    // descend physically until the terminal reactor depth is reached.
    // Never clamp it back onto the invisible y=0 racing surface.
    if (marble.grounded) {
      marble.grounded = false;
      marble.verticalVelocity = Math.min(0, marble.verticalVelocity);
    }
    marble.elevation = Math.max(-PIT_FLOOR_DEPTH, marble.elevation);
    marble.verticalVelocity = clampInteger(
      marble.verticalVelocity - gravityDelta(config, substep, substeps),
      -config.maxVerticalSpeed,
      config.maxVerticalSpeed
    );
    return;
  }
  if (marble.grounded) {
    if (nextSupport !== null) {
      marble.elevation = nextSupport;
      marble.verticalVelocity = clampInteger((nextSupport - previousElevation) * substeps, -config.maxVerticalSpeed, config.maxVerticalSpeed);
      marble.grounded = true;
      return;
    }
    if (previousSupport === null || marble.elevation <= 0) {
      marble.elevation = 0;
      marble.verticalVelocity = 0;
      marble.grounded = true;
      return;
    }
    marble.grounded = false;
  }

  marble.verticalVelocity = clampInteger(
    marble.verticalVelocity - gravityDelta(config, substep, substeps),
    -config.maxVerticalSpeed,
    config.maxVerticalSpeed
  );
  const landingElevation = nextSupport ?? 0;
  if (marble.verticalVelocity <= 0 && marble.elevation <= landingElevation) {
    marble.elevation = landingElevation;
    marble.verticalVelocity = 0;
    marble.grounded = true;
  } else {
    marble.elevation = Math.max(0, marble.elevation);
  }
}

function sweeperVelocity(sweeper: ArenaSweeper, tick: number): number {
  return triangleWave(tick + 1, sweeper.periodTicks, sweeper.amplitude, sweeper.phaseTicks)
    - triangleWave(tick, sweeper.periodTicks, sweeper.amplitude, sweeper.phaseTicks);
}

function sweeperRectangle(sweeper: ArenaSweeper, tick: number, substep: number, substeps: number): Rectangle {
  const startOffset = triangleWave(tick, sweeper.periodTicks, sweeper.amplitude, sweeper.phaseTicks);
  const delta = sweeperVelocity(sweeper, tick);
  const offset = startOffset + divideRound(delta * (substep + 1), substeps);
  return {
    id: sweeper.id,
    x: sweeper.baseX + (sweeper.axis === 'x' ? offset : 0),
    y: sweeper.baseY + (sweeper.axis === 'y' ? offset : 0),
    width: sweeper.width,
    height: sweeper.height,
    kind: 'sweeper',
    restitutionPermille: sweeper.restitutionPermille,
    velocity: sweeper.axis === 'x' ? { x: delta, y: 0 } : { x: 0, y: delta }
    ,baseElevation: sweeper.baseElevation ?? 0,
    collisionHeight: sweeper.collisionHeight ?? SWEEPER_COLLIDER_TOP,
    slopeYPermille: 0
  };
}

function blockRectangle(block: ArenaBlock): Rectangle {
  return {
    id: block.id,
    x: block.x,
    y: block.y,
    width: block.width,
    height: block.height,
    kind: 'obstacle',
    restitutionPermille: 860,
    velocity: { x: 0, y: 0 }
    ,baseElevation: block.baseElevation ?? 0,
    collisionHeight: block.collisionHeight ?? BLOCK_COLLIDER_TOP,
    slopeYPermille: block.slopeYPermille ?? 0
  };
}

function reflect(velocity: Vec2, normal: Vec2, restitutionPermille: number): { velocity: Vec2; impulse: number } {
  const along = dotPermille(velocity, normal);
  if (along >= 0) return { velocity, impulse: 0 };
  const factor = FIXED_SCALE + restitutionPermille;
  return {
    velocity: {
      x: velocity.x - divideRound(factor * along * normal.x, FIXED_SCALE * FIXED_SCALE),
      y: velocity.y - divideRound(factor * along * normal.y, FIXED_SCALE * FIXED_SCALE)
    },
    impulse: Math.abs(along)
  };
}

function resolveWorld(marble: MarbleCompetitor, state: MarbleState): PhysicsContact[] {
  if (state.arena.course) return []; // Only the authored rails/platforms can stop a falling or flying body.
  const contacts: PhysicsContact[] = [];
  const radius = state.config.marbleRadius;
  const bounds = [
    { axis: 'x' as const, minimum: radius, maximum: state.arena.width - radius, lowNormal: { x: FIXED_SCALE, y: 0 }, highNormal: { x: -FIXED_SCALE, y: 0 }, lowKey: 'left', highKey: 'right' },
    { axis: 'y' as const, minimum: radius, maximum: state.arena.height - radius, lowNormal: { x: 0, y: FIXED_SCALE }, highNormal: { x: 0, y: -FIXED_SCALE }, lowKey: 'top', highKey: 'bottom' }
  ];
  for (const bound of bounds) {
    const value = marble.position[bound.axis];
    if (value < bound.minimum) {
      marble.position[bound.axis] = bound.minimum;
      const reflected = reflect(marble.velocity, bound.lowNormal, state.config.worldRestitutionPermille);
      marble.velocity = reflected.velocity;
      contacts.push({ key: `world:${bound.lowKey}:${marble.id}`, kind: 'world', marbleId: marble.id, colliderId: bound.lowKey, impulse: reflected.impulse });
    } else if (value > bound.maximum) {
      marble.position[bound.axis] = bound.maximum;
      const reflected = reflect(marble.velocity, bound.highNormal, state.config.worldRestitutionPermille);
      marble.velocity = reflected.velocity;
      contacts.push({ key: `world:${bound.highKey}:${marble.id}`, kind: 'world', marbleId: marble.id, colliderId: bound.highKey, impulse: reflected.impulse });
    }
  }
  return contacts;
}

function resolveRectangle(marble: MarbleCompetitor, rectangle: Rectangle, radius: number): PhysicsContact | null {
  const base = rectangle.baseElevation + divideRound((marble.position.y - rectangle.y) * rectangle.slopeYPermille, 1000);
  if (marble.elevation + radius * 2 <= base) return null;
  // A marble flying completely above the body must not be knocked sideways
  // by its ground-plane silhouette.
  const colliderTop = base + rectangle.collisionHeight;
  if (marble.elevation >= colliderTop) return null;
  const closestX = Math.max(rectangle.x, Math.min(marble.position.x, rectangle.x + rectangle.width));
  const closestY = Math.max(rectangle.y, Math.min(marble.position.y, rectangle.y + rectangle.height));
  const dx = marble.position.x - closestX;
  const dy = marble.position.y - closestY;
  const distanceSquared = dx * dx + dy * dy;
  if (distanceSquared >= radius * radius) return null;
  let normal: Vec2;
  let penetration: number;
  if (distanceSquared === 0) {
    const left = Math.abs(marble.position.x - rectangle.x);
    const right = Math.abs(rectangle.x + rectangle.width - marble.position.x);
    const top = Math.abs(marble.position.y - rectangle.y);
    const bottom = Math.abs(rectangle.y + rectangle.height - marble.position.y);
    const minimum = Math.min(left, right, top, bottom);
    if (minimum === left) normal = { x: -FIXED_SCALE, y: 0 };
    else if (minimum === right) normal = { x: FIXED_SCALE, y: 0 };
    else if (minimum === top) normal = { x: 0, y: -FIXED_SCALE };
    else normal = { x: 0, y: FIXED_SCALE };
    penetration = radius + minimum;
  } else {
    const distance = integerSqrt(distanceSquared);
    normal = normalizePermille({ x: dx, y: dy });
    penetration = radius - distance;
  }
  marble.position.x += divideRound(normal.x * penetration, FIXED_SCALE);
  marble.position.y += divideRound(normal.y * penetration, FIXED_SCALE);
  const relativeVelocity = {
    x: marble.velocity.x - rectangle.velocity.x,
    y: marble.velocity.y - rectangle.velocity.y
  };
  const reflected = reflect(relativeVelocity, normal, rectangle.restitutionPermille);
  marble.velocity = {
    x: reflected.velocity.x + rectangle.velocity.x,
    y: reflected.velocity.y + rectangle.velocity.y
  };
  return {
    key: `${rectangle.kind}:${rectangle.id}:${marble.id}`,
    kind: rectangle.kind,
    marbleId: marble.id,
    colliderId: rectangle.id,
    impulse: reflected.impulse
  };
}

function resolveBumper(marble: MarbleCompetitor, bumper: ArenaBumper, marbleRadius: number, stateMaxVerticalSpeed: number): PhysicsContact | null {
  const base = bumper.baseElevation ?? 0;
  if (marble.elevation + marbleRadius * 2 <= base) return null;
  // Electric spring tops are physically taller than ordinary bumpers;
  // the collision envelope tracks the actual 3D crest rather than its base.
  const top = base + (bumper.collisionHeight ?? ((bumper.launchSpeed ?? 0) > 0 ? 1_050 : BUMPER_COLLIDER_TOP));
  if (marble.elevation >= top) return null;
  const dx = marble.position.x - bumper.x;
  const dy = marble.position.y - bumper.y;
  const minimum = marbleRadius + bumper.radius;
  const distanceSquared = dx * dx + dy * dy;
  if (distanceSquared >= minimum * minimum) return null;
  const normal = distanceSquared === 0 ? { x: marble.id % 2 === 0 ? FIXED_SCALE : -FIXED_SCALE, y: 0 } : normalizePermille({ x: dx, y: dy });
  const distance = distanceSquared === 0 ? 0 : integerSqrt(distanceSquared);
  const penetration = minimum - distance;
  marble.position.x += divideRound(normal.x * penetration, FIXED_SCALE);
  marble.position.y += divideRound(normal.y * penetration, FIXED_SCALE);
  const reflected = reflect(marble.velocity, normal, bumper.restitutionPermille);
  marble.velocity = reflected.velocity;
  const launched = reflected.impulse > 0 && marble.grounded && (bumper.launchSpeed ?? 0) > 0;
  if (launched) {
    // Physical launch only after an approaching, authoritative contact; not
    // from an arbitrary renderer animation or spectator event.
    marble.verticalVelocity = Math.min(stateMaxVerticalSpeed, bumper.launchSpeed ?? 0);
    marble.grounded = false;
  }
  return { key: `bumper:${bumper.id}:${marble.id}`, kind: 'bumper', marbleId: marble.id, colliderId: bumper.id, impulse: reflected.impulse, launchSpeed: launched ? marble.verticalVelocity : undefined };
}

function resolveMarblePair(first: MarbleCompetitor, second: MarbleCompetitor, state: MarbleState): PhysicsContact | null {
  const radius = state.config.marbleRadius;
  const minimum = radius * 2;
  const heightDelta = second.elevation - first.elevation;
  if (Math.abs(heightDelta) >= minimum) return null;
  const dx = second.position.x - first.position.x;
  const dy = second.position.y - first.position.y;
  const distanceSquared = dx * dx + dy * dy + heightDelta * heightDelta;
  if (distanceSquared >= minimum * minimum) return null;

  if (heightDelta !== 0) {
    // Full three-dimensional sphere centres: a marble passing above another
    // must not collide based on its X/Y shadow alone. All operations remain
    // integer/fixed-point so the authoritative outcome can be replayed.
    const distance = integerSqrt(distanceSquared);
    const normal = distance === 0
      ? { x: FIXED_SCALE, y: 0, z: 0 }
      : {
          x: divideRound(dx * FIXED_SCALE, distance),
          y: divideRound(dy * FIXED_SCALE, distance),
          z: divideRound(heightDelta * FIXED_SCALE, distance)
        };
    const penetration = minimum - distance;
    const totalMass = first.traits.massPermille + second.traits.massPermille;
    const firstMove = divideRound(penetration * second.traits.massPermille, totalMass);
    const secondMove = penetration - firstMove;
    first.position.x -= divideRound(normal.x * firstMove, FIXED_SCALE);
    first.position.y -= divideRound(normal.y * firstMove, FIXED_SCALE);
    second.position.x += divideRound(normal.x * secondMove, FIXED_SCALE);
    second.position.y += divideRound(normal.y * secondMove, FIXED_SCALE);
    const eligibleFloor = (marble: MarbleCompetitor): number => {
      const support = state.arena.course
        ? surfaceSupportAt(state.arena, marble.position, courseLiveTick(state), marble.elevation + 4)?.elevation ?? null
        : supportElevation(state, marble.position) ?? 0;
      if (isInsideOpenPit(state, marble.position) || support === null) return -POSITION_LIMIT;
      // Positional separation cannot acquire an overhead platform. Only a
      // surface already beneath this body's pre-separation bottom can constrain
      // its downward correction. Falling/landing is resolved separately.
      if (state.arena.course && marble.elevation < support - 4) return -POSITION_LIMIT;
      return support;
    };
    const firstFloor = eligibleFloor(first);
    const secondFloor = eligibleFloor(second);
    const firstHeight = Math.max(firstFloor, first.elevation - divideRound(normal.z * firstMove, FIXED_SCALE));
    const secondHeight = Math.max(secondFloor, second.elevation + divideRound(normal.z * secondMove, FIXED_SCALE));
    first.grounded = first.grounded && firstHeight === firstFloor;
    second.grounded = second.grounded && secondHeight === secondFloor;
    first.elevation = firstHeight;
    second.elevation = secondHeight;

    const relative = divideRound(
      (second.velocity.x - first.velocity.x) * normal.x
        + (second.velocity.y - first.velocity.y) * normal.y
        + (second.verticalVelocity - first.verticalVelocity) * normal.z,
      FIXED_SCALE
    );
    let impulse = 0;
    if (relative < 0) {
      const numerator = -(FIXED_SCALE + state.config.marbleRestitutionPermille) * relative;
      const firstShare = divideRound(numerator * second.traits.massPermille, FIXED_SCALE * totalMass);
      const secondShare = divideRound(numerator * first.traits.massPermille, FIXED_SCALE * totalMass);
      first.velocity.x -= divideRound(normal.x * firstShare, FIXED_SCALE);
      first.velocity.y -= divideRound(normal.y * firstShare, FIXED_SCALE);
      second.velocity.x += divideRound(normal.x * secondShare, FIXED_SCALE);
      second.velocity.y += divideRound(normal.y * secondShare, FIXED_SCALE);
      first.verticalVelocity = clampInteger(first.verticalVelocity - divideRound(normal.z * firstShare, FIXED_SCALE), -state.config.maxVerticalSpeed, state.config.maxVerticalSpeed);
      second.verticalVelocity = clampInteger(second.verticalVelocity + divideRound(normal.z * secondShare, FIXED_SCALE), -state.config.maxVerticalSpeed, state.config.maxVerticalSpeed);
      if (first.grounded && first.verticalVelocity > 0) first.grounded = false;
      if (second.grounded && second.verticalVelocity > 0) second.grounded = false;
      impulse = -relative;
    }
    return { key: `marble:${first.id}:${second.id}`, kind: 'marble', marbleId: first.id, otherMarbleId: second.id, impulse };
  }
  const normal = distanceSquared === 0 ? { x: ((first.id + second.id) & 1) === 0 ? FIXED_SCALE : -FIXED_SCALE, y: 0 } : normalizePermille({ x: dx, y: dy });
  const distance = distanceSquared === 0 ? 0 : integerSqrt(distanceSquared);
  const penetration = minimum - distance;
  const totalMass = first.traits.massPermille + second.traits.massPermille;
  const firstMove = divideRound(penetration * second.traits.massPermille, totalMass);
  const secondMove = penetration - firstMove;
  first.position.x -= divideRound(normal.x * firstMove, FIXED_SCALE);
  first.position.y -= divideRound(normal.y * firstMove, FIXED_SCALE);
  second.position.x += divideRound(normal.x * secondMove, FIXED_SCALE);
  second.position.y += divideRound(normal.y * secondMove, FIXED_SCALE);

  const relative = dotPermille({ x: second.velocity.x - first.velocity.x, y: second.velocity.y - first.velocity.y }, normal);
  let impulse = 0;
  if (relative < 0) {
    const restitution = state.config.marbleRestitutionPermille;
    const numerator = -(FIXED_SCALE + restitution) * relative;
    const firstShare = divideRound(numerator * second.traits.massPermille, FIXED_SCALE * totalMass);
    const secondShare = divideRound(numerator * first.traits.massPermille, FIXED_SCALE * totalMass);
    first.velocity.x -= divideRound(normal.x * firstShare, FIXED_SCALE);
    first.velocity.y -= divideRound(normal.y * firstShare, FIXED_SCALE);
    second.velocity.x += divideRound(normal.x * secondShare, FIXED_SCALE);
    second.velocity.y += divideRound(normal.y * secondShare, FIXED_SCALE);
    impulse = Math.abs(relative);
  }
  return { key: `marble:${first.id}:${second.id}`, kind: 'marble', marbleId: first.id, otherMarbleId: second.id, impulse };
}

function addContact(store: Map<string, PhysicsContact>, contact: PhysicsContact | null, cap: number): void {
  if (!contact) return;
  const previous = store.get(contact.key);
  if (previous) {
    // A separation overlap can be recorded earlier in a tick than the impact.
    // Never lose the later authoritative launch event to per-tick deduplication.
    if ((contact.launchSpeed ?? 0) > (previous.launchSpeed ?? 0) || contact.impulse > previous.impulse)
      store.set(contact.key, { ...contact, launchSpeed: Math.max(contact.launchSpeed ?? 0, previous.launchSpeed ?? 0) || undefined });
    return;
  }
  if (store.size >= cap) return;
  store.set(contact.key, contact);
}

function validateState(state: MarbleState) {
  const identifiers = new Set<number>();
  for (const marble of state.marbles) {
    if (identifiers.has(marble.id)) return { code: 'duplicate-marble-id' as const, detail: `Duplicate marble ID ${marble.id}.` };
    identifiers.add(marble.id);
    for (const value of [marble.position.x, marble.position.y]) {
      if (!Number.isSafeInteger(value) || Math.abs(value) > POSITION_LIMIT) return { code: 'numeric-range' as const, detail: `Marble ${marble.id} position exceeds deterministic range.` };
    }
    for (const value of [marble.velocity.x, marble.velocity.y]) {
      if (!Number.isSafeInteger(value)) return { code: 'numeric-range' as const, detail: `Marble ${marble.id} velocity is outside deterministic integer range.` };
    }
    if (!Number.isSafeInteger(marble.elevation)
      || marble.elevation < (state.arena.course ? -POSITION_LIMIT : -PIT_FLOOR_DEPTH) || marble.elevation > POSITION_LIMIT
      || (!state.arena.course && marble.elevation < 0 && !isInsideOpenPit(state, marble.position))) {
      return { code: 'numeric-range' as const, detail: `Marble ${marble.id} elevation exceeds deterministic range.` };
    }
    if (!Number.isSafeInteger(marble.verticalVelocity) || Math.abs(marble.verticalVelocity) > state.config.maxVerticalSpeed) {
      return { code: 'numeric-range' as const, detail: `Marble ${marble.id} vertical velocity exceeds deterministic range.` };
    }
    if (typeof marble.grounded !== 'boolean') return { code: 'state-invariant' as const, detail: `Marble ${marble.id} grounded flag is invalid.` };
  }
  return undefined;
}

function sphereSupportHeight(support: SurfaceSupport, radius: number): number {
  const length = integerSqrt(1000000 + support.slopeXPermille ** 2 + support.slopeYPermille ** 2);
  return support.elevation + divideRound(radius * (length - 1000), 1000);
}

function projectOntoSurface(marble: MarbleCompetitor, support: SurfaceSupport, restitution = 0): number {
  const sx = support.slopeXPermille;
  const sy = support.slopeYPermille;
  const denominator = 1000000 + sx * sx + sy * sy;
  const normalVelocity = marble.verticalVelocity * 1000 - sx * marble.velocity.x - sy * marble.velocity.y;
  if (normalVelocity >= 0 && restitution > 0) return 0;
  const multiplier = 1000 + restitution;
  marble.velocity.x += divideRound(normalVelocity * sx * multiplier, denominator * 1000);
  marble.velocity.y += divideRound(normalVelocity * sy * multiplier, denominator * 1000);
  marble.verticalVelocity -= divideRound(normalVelocity * multiplier, denominator);
  return Math.abs(divideRound(normalVelocity, integerSqrt(denominator)));
}

function courseSupport(state: MarbleState, marble: MarbleCompetitor, previousElevation: number): SurfaceSupport | null {
  let support = surfaceSupportAt(state.arena, marble.position, courseLiveTick(state), Math.max(previousElevation, marble.elevation) + 12);
  // Tops of solid machines support an airborne ball only when approached from
  // above. Their side silhouettes cannot secretly lift a grounded marble.
  for (const block of state.arena.obstacles) {
    if (!pointInRectangle(marble.position, block)) continue;
    const top = (block.baseElevation ?? 0) + (block.collisionHeight ?? BLOCK_COLLIDER_TOP)
      + divideRound((marble.position.y - block.y) * (block.slopeYPermille ?? 0), 1000);
    if (previousElevation + 4 < top || (support && support.elevation >= top)) continue;
    support = { elevation: top, slopeXPermille: 0, slopeYPermille: block.slopeYPermille ?? 0, surfaceId: block.id };
  }
  return support;
}

function advanceCourseVertical(marble: MarbleCompetitor, state: MarbleState,
  previousSupport: SurfaceSupport | null, substep: number, substeps: number, previousElevation: number): PhysicsContact | null {
  const nextSupport = courseSupport(state, marble, previousElevation);
  const floor = nextSupport ? sphereSupportHeight(nextSupport, state.config.marbleRadius) : null;
  if (marble.grounded && nextSupport && floor !== null) {
    // A departing ramp lip preserves its tangent velocity. Grounding requires
    // a nearby continuous support and a non-separating normal velocity; an
    // arbitrarily lower deck is never a downward teleport destination.
    const outgoingNormal = marble.verticalVelocity * 1000 - nextSupport.slopeXPermille * marble.velocity.x
      - nextSupport.slopeYPermille * marble.velocity.y;
    if (Math.abs(floor - marble.elevation) <= 12 && outgoingNormal <= 4000) {
      projectOntoSurface(marble, nextSupport);
      marble.elevation = floor;
      marble.verticalVelocity = divideRound(marble.velocity.x * nextSupport.slopeXPermille
        + marble.velocity.y * nextSupport.slopeYPermille, 1000);
      return null;
    }
  }
  marble.grounded = false;
  marble.verticalVelocity = clampInteger(marble.verticalVelocity
    - gravityDelta(state.config, substep, substeps), -state.config.maxVerticalSpeed, state.config.maxVerticalSpeed);
  if (nextSupport && floor !== null && previousElevation >= floor - 12 && marble.elevation <= floor) {
    const incoming = marble.verticalVelocity * 1000 - nextSupport.slopeXPermille * marble.velocity.x
      - nextSupport.slopeYPermille * marble.velocity.y;
    if (incoming <= 0) {
      marble.elevation = floor;
      const impulse = projectOntoSurface(marble, nextSupport, Math.abs(incoming) > 18000 ? 220 : 0);
      const outgoingNormal = marble.verticalVelocity * 1000 - nextSupport.slopeXPermille * marble.velocity.x
        - nextSupport.slopeYPermille * marble.velocity.y;
      marble.grounded = outgoingNormal < 4000;
      return { key: `surface:${nextSupport.surfaceId}:${marble.id}`, kind: 'surface', marbleId: marble.id,
        colliderId: nextSupport.surfaceId, impulse };
    }
  }
  return null;
}

function resolvePitWalls(marble: MarbleCompetitor, previousPosition: Vec2, state: MarbleState): PhysicsContact | null {
  const pit = state.arena.hazards.find(hazard => hazard.kind === 'pit' && pointInRectangle(previousPosition, hazard));
  if (!pit) return null;
  const surroundingHeight = state.arena.course
    ? Math.max(0, ...(state.arena.surfaces ?? []).map(surface =>
      surface.baseElevation + divideRound((previousPosition.y - surface.y) * surface.slopeYPermille, 1000))) : 0;
  if (marble.elevation >= surroundingHeight) return null;
  const radius = state.config.marbleRadius;
  const limits = { left: pit.x + radius, right: pit.x + pit.width - radius,
    top: pit.y + radius, bottom: pit.y + pit.height - radius };
  let normal: Vec2 | null = null;
  if (marble.position.x > limits.right && marble.velocity.x > 0) { marble.position.x = limits.right; normal = { x: -1000, y: 0 }; }
  else if (marble.position.x < limits.left && marble.velocity.x < 0) { marble.position.x = limits.left; normal = { x: 1000, y: 0 }; }
  if (marble.position.y > limits.bottom && marble.velocity.y > 0) { marble.position.y = limits.bottom; normal = { x: 0, y: -1000 }; }
  else if (marble.position.y < limits.top && marble.velocity.y < 0) { marble.position.y = limits.top; normal = { x: 0, y: 1000 }; }
  if (!normal) return null;
  const reflected = reflect(marble.velocity, normal, 500);
  marble.velocity = reflected.velocity;
  return { key: `pit-wall:${pit.id}:${marble.id}`, kind: 'pit-wall', marbleId: marble.id,
    colliderId: pit.id, impulse: reflected.impulse };
}

function resolveRotor(marble: MarbleCompetitor, rotor: ArenaRotor, state: MarbleState,
  substep: number, substeps: number): PhysicsContact | null {
  const transform = rotorTransform(rotor, courseLiveTick(state));
  const fraction = (substep + 1) / substeps;
  const ax = transform.ax + transform.velocityAX * fraction;
  const ay = transform.ay + transform.velocityAY * fraction;
  const bx = transform.bx + transform.velocityBX * fraction;
  const by = transform.by + transform.velocityBY * fraction;
  const dx = bx - ax; const dy = by - ay;
  const along = Math.max(0, Math.min(1, ((marble.position.x - ax) * dx + (marble.position.y - ay) * dy) / (dx * dx + dy * dy || 1)));
  const closestX = ax + dx * along; const closestY = ay + dy * along;
  const offset = { x: marble.position.x - closestX, y: marble.position.y - closestY,
    z: marble.elevation + state.config.marbleRadius - rotor.centerElevation };
  const distance = Math.sqrt(offset.x ** 2 + offset.y ** 2 + offset.z ** 2);
  const minimum = state.config.marbleRadius + rotor.radius;
  if (distance >= minimum) return null;
  const normal = distance > 0 ? { x: offset.x / distance, y: offset.y / distance, z: offset.z / distance }
    : { x: 1, y: 0, z: 0 };
  const penetration = minimum - distance;
  marble.position.x += Math.round(normal.x * penetration);
  marble.position.y += Math.round(normal.y * penetration);
  marble.elevation += Math.round(normal.z * penetration);
  const machineVX = transform.velocityAX + (transform.velocityBX - transform.velocityAX) * along;
  const machineVY = transform.velocityAY + (transform.velocityBY - transform.velocityAY) * along;
  const relative = (marble.velocity.x - machineVX) * normal.x + (marble.velocity.y - machineVY) * normal.y
    + marble.verticalVelocity * normal.z;
  if (relative < 0) {
    const impulse = -relative * 1.65;
    marble.velocity.x += Math.round(normal.x * impulse);
    marble.velocity.y += Math.round(normal.y * impulse);
    marble.verticalVelocity = clampInteger(marble.verticalVelocity + Math.round(normal.z * impulse),
      -state.config.maxVerticalSpeed, state.config.maxVerticalSpeed);
    if (normal.z * impulse > 1) marble.grounded = false;
  }
  return { key: `rotor:${rotor.id}:${marble.id}`, kind: 'rotor', marbleId: marble.id,
    colliderId: rotor.id, impulse: Math.round(Math.max(0, -relative)) };
}

function applyCourseForces(marble: MarbleCompetitor, state: MarbleState, action: MarbleAction | undefined): void {
  const support = courseSupport(state, marble, marble.elevation);
  if (marble.grounded && support) {
    const sx = support.slopeXPermille; const sy = support.slopeYPermille;
    const denominator = 1000000 + sx * sx + sy * sy;
    let forceX = divideRound(-state.config.gravityPerTick * sx * 1000000, denominator);
    let forceY = divideRound(-state.config.gravityPerTick * sy * 1000000, denominator);
    if (action) {
      const strength = state.arena.course?.mode === 'survival' ? 800 : 400;
      forceX += divideRound(clampInteger(action.steerX, -200, 200) * strength, 1000);
      if (state.arena.course?.mode === 'survival') forceY += divideRound(clampInteger(action.steerY, -200, 200) * strength, 1000);
      marble.intent = action.intent; marble.confidence = action.confidence;
    }
    const residueX = (marble.forceRemainderX ?? 0) + forceX;
    const residueY = (marble.forceRemainderY ?? 0) + forceY;
    const dvx = Math.trunc(residueX / 1000); const dvy = Math.trunc(residueY / 1000);
    marble.forceRemainderX = residueX - dvx * 1000; marble.forceRemainderY = residueY - dvy * 1000;
    marble.velocity.x += dvx; marble.velocity.y += dvy;
    // Deterministic fractional drag is needed at slow rolling speeds: rounding
    // every tiny force to zero would prevent a real gentle slope from working.
    marble.forceRemainderX += -marble.velocity.x * (1000 - state.config.frictionPermille);
    marble.forceRemainderY += -marble.velocity.y * (1000 - state.config.frictionPermille);
    projectOntoSurface(marble, support);
  }
  for (const zone of state.arena.windZones) if (insideRectangle(marble.position, zone)) {
    marble.velocity.x += zone.forceX; marble.velocity.y += zone.forceY;
  }
  if (state.influence.effectUntilTick >= state.tick) {
    marble.velocity.x += state.influence.globalWindX; marble.velocity.y += state.influence.globalWindY;
  }
  const prefilter = state.config.maxSpeed * VELOCITY_PREFILTER_MULTIPLIER;
  marble.velocity.x = clampInteger(marble.velocity.x, -prefilter, prefilter);
  marble.velocity.y = clampInteger(marble.velocity.y, -prefilter, prefilter);
  marble.velocity = clampMagnitude(marble.velocity, state.config.maxSpeed);
}

function applyForces(marble: MarbleCompetitor, state: MarbleState, action: MarbleAction | undefined): void {
  if (state.arena.course) { applyCourseForces(marble, state, action); return; }
  if (action && marble.grounded) {
    const steerX = clampInteger(action.steerX, -FIXED_SCALE, FIXED_SCALE);
    const steerY = clampInteger(action.steerY, -FIXED_SCALE, FIXED_SCALE);
    const boost = clampInteger(action.boostPermille, 800, 1_200);
    marble.velocity.x += divideRound(steerX * marble.traits.acceleration * boost, FIXED_SCALE * FIXED_SCALE);
    marble.velocity.y += divideRound(steerY * marble.traits.acceleration * boost, FIXED_SCALE * FIXED_SCALE);
    marble.intent = action.intent;
    marble.confidence = action.confidence;
  }
  for (const zone of state.arena.windZones) {
    if (insideRectangle(marble.position, zone)) {
      marble.velocity.x += zone.forceX;
      marble.velocity.y += zone.forceY;
    }
  }
  if (state.influence.effectUntilTick >= state.tick) {
    marble.velocity.x += state.influence.globalWindX;
    marble.velocity.y += state.influence.globalWindY;
  }
  marble.velocity.x = divideRound(marble.velocity.x * state.config.frictionPermille, FIXED_SCALE);
  marble.velocity.y = divideRound(marble.velocity.y * state.config.frictionPermille, FIXED_SCALE);
  const prefilter = state.config.maxSpeed * VELOCITY_PREFILTER_MULTIPLIER;
  marble.velocity.x = clampInteger(marble.velocity.x, -prefilter, prefilter);
  marble.velocity.y = clampInteger(marble.velocity.y, -prefilter, prefilter);
  const limit = Math.min(state.config.maxSpeed, marble.traits.topSpeed);
  marble.velocity = clampMagnitude(marble.velocity, limit);
}

export function stepMarblePhysics(state: MarbleState, actions: MarbleAction[]): PhysicsStepResult {
  const initialIssue = validateState(state);
  if (initialIssue) return { state, contacts: [], integrityIssue: initialIssue };
  const next = cloneState(state);
  const actionById = new Map(actions.map(action => [action.marbleId, action]));
  const active = next.marbles.filter(marble => marble.status === 'active' && marble.roundStatus === 'racing').sort((a, b) => a.id - b.id);
  for (const marble of active) {
    marble.lastPhysicsTick = next.tick;
    applyForces(marble, next, actionById.get(marble.id));
  }
  const maximumMarbleVelocity = active.reduce((maximum, marble) => Math.max(maximum, Math.abs(marble.velocity.x), Math.abs(marble.velocity.y), Math.abs(marble.verticalVelocity)), 0);
  const maximumSweeperVelocity = next.arena.sweepers.reduce((maximum, sweeper) => Math.max(maximum, Math.abs(sweeperVelocity(sweeper, next.tick))), 0);
  const maximumRotorVelocity = (next.arena.rotors ?? []).reduce((maximum, rotor) => {
    const transform = rotorTransform(rotor, courseLiveTick(next));
    return Math.max(maximum, Math.abs(transform.velocityAX), Math.abs(transform.velocityAY), Math.abs(transform.velocityBX), Math.abs(transform.velocityBY));
  }, 0);
  const maximumMotion = Math.max(maximumMarbleVelocity, maximumSweeperVelocity, maximumRotorVelocity);
  const substeps = Math.max(1, Math.min(next.config.maxSubsteps, Math.ceil(maximumMotion / Math.max(1, next.config.marbleRadius))));
  const contacts = new Map<string, PhysicsContact>();
  const rectangles = next.arena.obstacles.map(blockRectangle);

  for (let substep = 0; substep < substeps; substep++) {
    // Resolve only pre-existing penetration before time advances. These
    // positional corrections are not travelled paths and cannot score a finish.
    const sweepers = next.arena.sweepers.map(sweeper => sweeperRectangle(sweeper,
      next.arena.course ? courseLiveTick(next) : next.tick, substep - 1, substeps));
    for (const marble of active) {
      for (const contact of resolveWorld(marble, next)) addContact(contacts, contact, next.config.maxContactsPerTick);
      for (const rectangle of [...rectangles, ...sweepers]) addContact(contacts,
        resolveRectangle(marble, rectangle, next.config.marbleRadius), next.config.maxContactsPerTick);
      for (const bumper of next.arena.bumpers) addContact(contacts,
        resolveBumper(marble, bumper, next.config.marbleRadius, next.config.maxVerticalSpeed), next.config.maxContactsPerTick);
    }
    for (let iteration = 0; iteration < next.config.collisionIterations; iteration++) {
      for (let first = 0; first < active.length; first++) for (let second = first + 1; second < active.length; second++)
        addContact(contacts, resolveMarblePair(active[first], active[second], next), next.config.maxContactsPerTick);
    }
    const previous = new Map(active.map(marble => [marble.id, { position: { ...marble.position }, elevation: marble.elevation,
      support: supportElevation(next, marble.position), courseSupport: next.arena.course ? courseSupport(next, marble, marble.elevation) : null }]));
    const continuousIssue = advanceContinuousMotion(next, active, [...rectangles, ...sweepers], substep, substeps,
      contact => addContact(contacts, contact, next.config.maxContactsPerTick));
    if (continuousIssue) return { state: next, contacts: [...contacts.values()], integrityIssue: continuousIssue };
    for (const marble of active) {
      const before = previous.get(marble.id)!;
      addContact(contacts, resolvePitWalls(marble, before.position, next), next.config.maxContactsPerTick);
      // The survival rotor uses the published endpoint capsule at bounded
      // substeps. It cannot decide a race finish; its angular CCD remains a
      // separately bounded approximation to the event-driven translating shapes.
      for (const rotor of next.arena.rotors ?? []) addContact(contacts,
        resolveRotor(marble, rotor, next, substep, substeps), next.config.maxContactsPerTick);
      const pitOpen = isInsideOpenPit(next, marble.position) && marble.recoveryUntilTick < next.tick;
      if (next.arena.course) addContact(contacts,
        advanceCourseVertical(marble, next, before.courseSupport, substep, substeps, before.elevation), next.config.maxContactsPerTick);
      else advanceVertical(marble, before.support, supportElevation(next, marble.position), next.config,
        substep, substeps, pitOpen, before.elevation);
    }
    // Millimetre rounding can create a small overlap. End-time separation is
    // intentionally excluded from travelled finish segments.
    for (let iteration = 0; iteration < next.config.collisionIterations; iteration++) {
      for (let first = 0; first < active.length; first++) for (let second = first + 1; second < active.length; second++)
        addContact(contacts, resolveMarblePair(active[first], active[second], next), next.config.maxContactsPerTick);
    }
  }

  const contacted = new Set<number>();
  for (const contact of contacts.values()) {
    contacted.add(contact.marbleId);
    if (contact.otherMarbleId !== undefined) contacted.add(contact.otherMarbleId);
  }
  for (const id of contacted) {
    const marble = next.marbles.find(candidate => candidate.id === id);
    if (marble) marble.impactCount++;
  }
  const finalIssue = validateState(next);
  if (finalIssue) return { state: next, contacts: [...contacts.values()], integrityIssue: finalIssue };
  return { state: next, contacts: [...contacts.values()] };
}
