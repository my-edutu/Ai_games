import type { ArenaBumper, IntegrityIssue, MarbleCompetitor, MarbleState, PhysicsContact, Vec2 } from '../state/types';
import { clampInteger, divideRound } from './fixed';
import { courseLiveTick, pointInRectangle, surfaceIsActive, surfaceSupportAt } from './course';

export interface ContinuousRectangle {
  id: string; x: number; y: number; width: number; height: number;
  kind: 'obstacle' | 'sweeper'; restitutionPermille: number; velocity: Vec2;
  baseElevation: number; collisionHeight: number; slopeYPermille: number;
}
interface Normal { x: number; y: number; z: number }
interface Body { marble: MarbleCompetitor; x: number; y: number; z: number; inert?: boolean }
interface Plane { id: string; x: number; y: number; width: number; height: number;
  baseElevation: number; slopeXPermille: number; slopeYPermille: number; cutByPits: boolean }
interface Hit {
  key: string; time: number; first: Body; second?: Body; normal: Normal;
  kind: PhysicsContact['kind']; colliderId?: string; restitution: number;
  machineVelocity?: Vec2; bumper?: ArenaBumper;
  lethal?: { cause: string; hazardId: string };
}

function circleTime(x: number, y: number, dx: number, dy: number, radius: number, duration: number): number | null {
  const c = x * x + y * y - radius * radius;
  const b = x * dx + y * dy;
  if (b >= 0) return null;
  if (c <= 0) return 0;
  const a = dx * dx + dy * dy;
  const discriminant = b * b - a * c;
  if (a === 0 || discriminant < 0) return null;
  const time = (-b - Math.sqrt(discriminant)) / a;
  return time >= 0 && time <= duration ? time : null;
}

function recordSegment(body: Body, state: MarbleState, fromTime: number, duration: number): void {
  const marble = body.marble;
  if (state.arena.course?.mode === 'survival' || marble.finishCrossing?.tick === state.tick) return;
  const plane = state.arena.finishY + state.config.marbleRadius;
  const velocity = marble.velocity.y;
  if (velocity >= 0 || body.y < plane || body.y + velocity * duration > plane) return;
  const travelTime = (body.y - plane) / -velocity;
  const x = body.x + marble.velocity.x * travelTime;
  const z = body.z + marble.verticalVelocity * travelTime;
  if (x < state.config.marbleRadius || x > state.arena.width - state.config.marbleRadius) return;
  const support = surfaceSupportAt(state.arena, { x, y: plane }, courseLiveTick(state));
  if (!support || z < support.elevation - 12) return;
  // Uninterrupted integer-origin paths retain their exact rational timestamp.
  // Irrational sphere-contact times are committed to a trillionth of a tick;
  // comparisons use integer cross-products, without an outcome epsilon.
  if (fromTime === 0 && Number.isSafeInteger(body.y)) {
    marble.finishCrossing = { tick: state.tick, numerator: body.y - plane, denominator: -velocity };
  } else {
    marble.finishCrossing = { tick: state.tick,
      numerator: Math.round((fromTime + travelTime) * 1_000_000_000_000), denominator: 1_000_000_000_000 };
  }
}

function choose(current: Hit | null, candidate: Hit | null): Hit | null {
  if (!candidate) return current;
  return !current || candidate.time < current.time
    || (candidate.time === current.time && candidate.key < current.key) ? candidate : current;
}

function pairHit(first: Body, second: Body, radius: number, duration: number, restitution: number): Hit | null {
  const p = { x: second.x - first.x, y: second.y - first.y, z: second.z - first.z };
  const v = { x: second.marble.velocity.x - first.marble.velocity.x,
    y: second.marble.velocity.y - first.marble.velocity.y,
    z: second.marble.verticalVelocity - first.marble.verticalVelocity };
  const b = p.x * v.x + p.y * v.y + p.z * v.z;
  if (b >= 0) return null;
  const a = v.x * v.x + v.y * v.y + v.z * v.z;
  if (a === 0) return null;
  const c = p.x * p.x + p.y * p.y + p.z * p.z - radius * radius;
  const discriminant = b * b - a * c;
  if (discriminant < 0) return null;
  const time = c <= 0 ? 0 : (-b - Math.sqrt(discriminant)) / a;
  if (time < 0 || time > duration) return null;
  const at = { x: p.x + v.x * time, y: p.y + v.y * time, z: p.z + v.z * time };
  const length = Math.hypot(at.x, at.y, at.z);
  const normal = length ? { x: at.x / length, y: at.y / length, z: at.z / length } : { x: 1, y: 0, z: 0 };
  return { key: `marble:${first.marble.id}:${second.marble.id}`, kind: 'marble', first, second, time, normal, restitution };
}

function rectangleHit(body: Body, rectangle: ContinuousRectangle, radius: number,
  elapsed: number, duration: number): Hit | null {
  const left = rectangle.x + rectangle.velocity.x * elapsed;
  const top = rectangle.y + rectangle.velocity.y * elapsed;
  const right = left + rectangle.width; const bottom = top + rectangle.height;
  const vx = body.marble.velocity.x - rectangle.velocity.x;
  const vy = body.marble.velocity.y - rectangle.velocity.y;
  const candidates: { time: number; normal: Normal }[] = [];
  if (vx > 0) {
    const time = (left - radius - body.x) / vx;
    const y = body.y + vy * time;
    if (time >= 0 && time <= duration && y >= top && y <= bottom) candidates.push({ time, normal: { x: -1, y: 0, z: 0 } });
  } else if (vx < 0) {
    const time = (right + radius - body.x) / vx;
    const y = body.y + vy * time;
    if (time >= 0 && time <= duration && y >= top && y <= bottom) candidates.push({ time, normal: { x: 1, y: 0, z: 0 } });
  }
  if (vy > 0) {
    const time = (top - radius - body.y) / vy;
    const x = body.x + vx * time;
    if (time >= 0 && time <= duration && x >= left && x <= right) candidates.push({ time, normal: { x: 0, y: -1, z: 0 } });
  } else if (vy < 0) {
    const time = (bottom + radius - body.y) / vy;
    const x = body.x + vx * time;
    if (time >= 0 && time <= duration && x >= left && x <= right) candidates.push({ time, normal: { x: 0, y: 1, z: 0 } });
  }
  for (const x of [left, right]) for (const y of [top, bottom]) {
    const time = circleTime(body.x - x, body.y - y, vx, vy, radius, duration);
    if (time === null) continue;
    const dx = body.x - x + vx * time; const dy = body.y - y + vy * time;
    // A corner circle is only exposed in its own exterior quadrant.
    if ((x === left ? dx > 0 : dx < 0) || (y === top ? dy > 0 : dy < 0)) continue;
    const length = Math.hypot(dx, dy);
    if (length) candidates.push({ time, normal: { x: dx / length, y: dy / length, z: 0 } });
  }
  let result: Hit | null = null;
  for (const candidate of candidates) {
    const atY = body.y + body.marble.velocity.y * candidate.time;
    const z = body.z + body.marble.verticalVelocity * candidate.time;
    const base = rectangle.baseElevation + (atY - rectangle.y) * rectangle.slopeYPermille / 1000;
    if (z + radius * 2 <= base || z >= base + rectangle.collisionHeight) continue;
    result = choose(result, { ...candidate, key: `${rectangle.kind}:${rectangle.id}:${body.marble.id}`,
      first: body, kind: rectangle.kind, colliderId: rectangle.id,
      restitution: rectangle.restitutionPermille / 1000, machineVelocity: rectangle.velocity });
  }
  return result;
}

function bumperHit(body: Body, bumper: ArenaBumper, radius: number, duration: number): Hit | null {
  const time = circleTime(body.x - bumper.x, body.y - bumper.y,
    body.marble.velocity.x, body.marble.velocity.y, radius + bumper.radius, duration);
  if (time === null) return null;
  const z = body.z + body.marble.verticalVelocity * time;
  const base = bumper.baseElevation ?? 0;
  if (z + radius * 2 <= base || z >= base + (bumper.collisionHeight ?? ((bumper.launchSpeed ?? 0) > 0 ? 1050 : 780))) return null;
  const dx = body.x - bumper.x + body.marble.velocity.x * time;
  const dy = body.y - bumper.y + body.marble.velocity.y * time;
  const length = Math.hypot(dx, dy);
  if (!length) return null;
  return { key: `bumper:${bumper.id}:${body.marble.id}`, kind: 'bumper', first: body, time,
    normal: { x: dx / length, y: dy / length, z: 0 }, restitution: bumper.restitutionPermille / 1000,
    colliderId: bumper.id, bumper };
}

function planeHits(body: Body, state: MarbleState, duration: number): Hit[] {
  const radius = state.config.marbleRadius;
  const planes = state.arena.course ? (state.arena.surfaces ?? []).filter(surface => surfaceIsActive(surface, courseLiveTick(state))) : [{
    id: 'legacy-floor', x: 0, y: 0, width: state.arena.width, height: state.arena.height,
    baseElevation: 0, slopeXPermille: 0, slopeYPermille: 0,
  }];
  for (const ramp of state.arena.ramps) planes.push({ id: ramp.id, x: ramp.x, y: ramp.y, width: ramp.width, height: ramp.height,
    baseElevation: ramp.startElevation, slopeXPermille: ramp.axis === 'x' ? divideRound((ramp.endElevation - ramp.startElevation) * 1000, ramp.width) : 0,
    slopeYPermille: ramp.axis === 'y' ? divideRound((ramp.endElevation - ramp.startElevation) * 1000, ramp.height) : 0 });
  const hits: Hit[] = [];
  for (const plane of planes) {
    const sx = plane.slopeXPermille / 1000; const sy = plane.slopeYPermille / 1000;
    const length = Math.hypot(sx, sy, 1);
    const offset = state.arena.course ? radius * (length - 1) : 0;
    const floor = plane.baseElevation + (body.x - plane.x) * sx + (body.y - plane.y) * sy + offset;
    const velocity = body.marble.verticalVelocity - sx * body.marble.velocity.x - sy * body.marble.velocity.y;
    const distance = body.z - floor;
    if (velocity >= 0 || distance < -2 || (body.marble.grounded && distance <= 2)) continue;
    const time = Math.max(0, -distance / velocity);
    if (time > duration) continue;
    const point = { x: body.x + body.marble.velocity.x * time, y: body.y + body.marble.velocity.y * time };
    if (!pointInRectangle(point, plane) || state.arena.hazards.some(hazard => hazard.kind === 'pit' && pointInRectangle(point, hazard))) continue;
    if (state.arena.course) {
      const support = surfaceSupportAt(state.arena, point, courseLiveTick(state));
      if (!support || support.surfaceId !== plane.id) continue;
    }
    hits.push({ key: `surface:${plane.id}:${body.marble.id}`, kind: 'surface', first: body, time,
      normal: { x: -sx / length, y: -sy / length, z: 1 / length },
      restitution: state.arena.course && Math.abs(velocity / length) > 18 ? 0.22 : 0, colliderId: plane.id });
  }
  return hits;
}

function boundaryHits(body: Body, state: MarbleState, duration: number): Hit[] {
  const radius = state.config.marbleRadius;
  const limits: { lowX: number; highX: number; lowY: number; highY: number; kind: 'world' | 'pit-wall'; id: string; restitution: number }[] = [];
  if (!state.arena.course) limits.push({ lowX: radius, highX: state.arena.width - radius, lowY: radius,
    highY: state.arena.height - radius, kind: 'world', id: 'world', restitution: state.config.worldRestitutionPermille / 1000 });
  for (const pit of state.arena.hazards) {
    if (pit.kind !== 'pit' || !pointInRectangle({ x: body.x, y: body.y }, pit)) continue;
    const lip = state.arena.course ? Math.max(0, ...(state.arena.surfaces ?? []).filter(surface => pointInRectangle({ x: body.x, y: body.y }, surface))
      .map(surface => surface.baseElevation + (body.x - surface.x) * surface.slopeXPermille / 1000 + (body.y - surface.y) * surface.slopeYPermille / 1000)) : 0;
    if (body.z >= lip) continue;
    limits.push({ lowX: pit.x + radius, highX: pit.x + pit.width - radius, lowY: pit.y + radius,
      highY: pit.y + pit.height - radius, kind: 'pit-wall', id: pit.id, restitution: 0.5 });
  }
  const hits: Hit[] = [];
  for (const limit of limits) {
    const axes = [{ p: body.x, v: body.marble.velocity.x, low: limit.lowX, high: limit.highX, axis: 'x' },
      { p: body.y, v: body.marble.velocity.y, low: limit.lowY, high: limit.highY, axis: 'y' }];
    for (const axis of axes) {
      if (axis.v === 0) continue;
      const time = ((axis.v < 0 ? axis.low : axis.high) - axis.p) / axis.v;
      if (time < 0 || time > duration) continue;
      const sign = axis.v < 0 ? 1 : -1;
      hits.push({ key: `${limit.kind}:${limit.id}:${axis.axis}:${body.marble.id}`, kind: limit.kind,
        first: body, time, normal: { x: axis.axis === 'x' ? sign : 0, y: axis.axis === 'y' ? sign : 0, z: 0 },
        restitution: limit.restitution, colliderId: limit.id });
    }
  }
  return hits;
}

function respond(hit: Hit, state: MarbleState): PhysicsContact {
  const first = hit.first.marble; const second = hit.second?.marble; const n = hit.normal;
  const relative = second
    ? (second.velocity.x - first.velocity.x) * n.x + (second.velocity.y - first.velocity.y) * n.y
      + (second.verticalVelocity - first.verticalVelocity) * n.z
    : (first.velocity.x - (hit.machineVelocity?.x ?? 0)) * n.x
      + (first.velocity.y - (hit.machineVelocity?.y ?? 0)) * n.y + first.verticalVelocity * n.z;
  const impulse = Math.max(0, -(1 + hit.restitution) * relative);
  const total = first.traits.massPermille + (second?.traits.massPermille ?? 0);
  const firstShare = second ? -impulse * second.traits.massPermille / total : impulse;
  const apply = (marble: MarbleCompetitor, share: number) => {
    marble.velocity.x += Math.round(n.x * share); marble.velocity.y += Math.round(n.y * share);
    marble.verticalVelocity = clampInteger(marble.verticalVelocity + Math.round(n.z * share), -state.config.maxVerticalSpeed, state.config.maxVerticalSpeed);
    if (n.z * share > 1) marble.grounded = false;
  };
  apply(first, firstShare);
  if (second) apply(second, impulse * first.traits.massPermille / total);
  let launchSpeed: number | undefined;
  if (hit.bumper && impulse > 0 && first.grounded && (hit.bumper.launchSpeed ?? 0) > 0) {
    first.verticalVelocity = Math.min(state.config.maxVerticalSpeed, hit.bumper.launchSpeed!);
    first.grounded = false; launchSpeed = first.verticalVelocity;
  }
  if (hit.kind === 'surface') {
    const outgoing = first.velocity.x * n.x + first.velocity.y * n.y + first.verticalVelocity * n.z;
    first.grounded = outgoing < 4;
  }
  return { key: hit.key, kind: hit.kind, marbleId: first.id, ...(second ? { otherMarbleId: second.id } : {}),
    ...(hit.colliderId ? { colliderId: hit.colliderId } : {}), ...(launchSpeed ? { launchSpeed } : {}), impulse: Math.round(Math.max(0, -relative)) };
}

/** Shared earliest-event timeline: every impulse invalidates all future TOIs. */
export function advanceContinuousMotion(state: MarbleState, active: MarbleCompetitor[],
  rectangles: ContinuousRectangle[], substep: number, substeps: number,
  addContact: (contact: PhysicsContact) => void): IntegrityIssue | undefined {
  const bodies: Body[] = active.map(marble => ({ marble, x: marble.position.x, y: marble.position.y, z: marble.elevation }));
  const duration = 1 / substeps;
  let elapsed = 0; let contactCount = 0;
  while (elapsed < duration) {
    const remaining = duration - elapsed;
    let hit: Hit | null = null;
    for (let first = 0; first < bodies.length; first++) {
      const body = bodies[first];
      for (let second = first + 1; second < bodies.length; second++) hit = choose(hit,
        pairHit(body, bodies[second], state.config.marbleRadius * 2, remaining, state.config.marbleRestitutionPermille / 1000));
      for (const rectangle of rectangles) hit = choose(hit, rectangleHit(body, rectangle, state.config.marbleRadius, elapsed, remaining));
      for (const bumper of state.arena.bumpers) hit = choose(hit, bumperHit(body, bumper, state.config.marbleRadius, remaining));
      for (const candidate of planeHits(body, state, remaining)) hit = choose(hit, candidate);
      for (const candidate of boundaryHits(body, state, remaining)) hit = choose(hit, candidate);
    }
    const travel = hit ? hit.time : remaining;
    for (const body of bodies) {
      recordSegment(body, state, substep / substeps + elapsed, travel);
      body.x += body.marble.velocity.x * travel;
      body.y += body.marble.velocity.y * travel;
      body.z += body.marble.verticalVelocity * travel;
    }
    elapsed += travel;
    if (!hit) break;
    addContact(respond(hit, state));
    contactCount++;
    if (contactCount > state.config.maxContactsPerTick) return { code: 'contact-overflow',
      detail: `Continuous contact budget exhausted in substep ${substep}; remaining physical time was not simulated.` };
  }
  for (const body of bodies) {
    body.marble.position = { x: Math.round(body.x), y: Math.round(body.y) };
    body.marble.elevation = Math.round(body.z);
  }
  return undefined;
}
