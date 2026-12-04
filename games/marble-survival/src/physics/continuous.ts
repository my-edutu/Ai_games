import type { ArenaBumper, ArenaRotor, IntegrityIssue, MarbleCompetitor, MarbleState, PhysicsContact, Vec2 } from '../state/types';
import { divideRound } from './fixed';
import { GeometryBudgetError, sphereCastPrism, sphereCastCylinder, sphereCastCapsule, sphereCastMovingCapsule } from './collision-geometry';
import { courseLiveTick, pointInRectangle, rotorTransform, spherePlaneContactFoot, surfaceIsActive, surfaceSupportAt } from './course';

export interface ContinuousRectangle {
  id: string; x: number; y: number; width: number; height: number;
  kind: 'obstacle' | 'sweeper'; restitutionPermille: number; velocity: Vec2;
  baseElevation: number; collisionHeight: number; slopeYPermille: number;
}
interface Normal { x: number; y: number; z: number }
interface Body { marble: MarbleCompetitor; x: number; y: number; z: number; inert?: boolean }
interface Plane { id: string; x: number; y: number; width: number; height: number;
  baseElevation: number; slopeXPermille: number; slopeYPermille: number; cutByPits: boolean; velocity?: Vec2; circleRadius?: number;
  finiteEdges?: boolean; boundaryEdges?: { a: Normal; b: Normal }[]; coplanarFaces?: Plane[] }
interface Hit {
  key: string; time: number; first: Body; second?: Body; normal: Normal;
  kind: PhysicsContact['kind']; colliderId?: string; restitution: number;
  machineVelocity?: Vec2; bumper?: ArenaBumper;
  surfaceEdge?: boolean;
  lethal?: { cause: string; hazardId: string };
}

function recordSegment(body: Body, state: MarbleState, fromTime: number, duration: number,
  lethalAtEndpoint = false): void {
  const marble = body.marble;
  if (state.arena.course?.mode === 'survival' || marble.finishCrossing?.tick === state.tick) return;
  const plane = state.arena.finishY + state.config.marbleRadius;
  const velocity = marble.velocity.y;
  if (velocity >= 0 || body.y < plane || body.y + velocity * duration > plane) return;
  const travelTime = (body.y - plane) / -velocity;
  // The segment ends at an already selected physical event. Decide endpoint
  // precedence on this same unquantized segment; comparing a rational finish
  // with a separately rounded trigger timestamp changes exact 1/3 and 2/3 ties.
  if (lethalAtEndpoint && travelTime >= duration) return;
  const x = body.x + marble.velocity.x * travelTime;
  const z = body.z + marble.verticalVelocity * travelTime;
  if (x < state.config.marbleRadius || x > state.arena.width - state.config.marbleRadius) return;
  const support = surfaceSupportAt(state.arena, { x, y: plane }, courseLiveTick(state), z + 12);
  if (!support || z < support.elevation - 12) return;
  // Uninterrupted integer-origin paths retain their exact rational timestamp.
  // Irrational sphere-contact times are committed to a trillionth of a tick;
  // comparisons use integer cross-products, without an outcome epsilon.
  if (fromTime === 0 && Number.isSafeInteger(body.y) && Number.isSafeInteger(velocity)) {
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
  const prism = { ...rectangle, x: rectangle.x + rectangle.velocity.x * elapsed,
    y: rectangle.y + rectangle.velocity.y * elapsed };
  const velocity = { x: body.marble.velocity.x - rectangle.velocity.x,
    y: body.marble.velocity.y - rectangle.velocity.y, z: body.marble.verticalVelocity };
  const hit = sphereCastPrism({ x: body.x, y: body.y, z: body.z + radius }, velocity, radius, prism, duration);
  if (!hit) return null;
  const top = hit.feature === 'top';
  const normalSpeed = Math.abs(velocity.x * hit.normal.x + velocity.y * hit.normal.y + velocity.z * hit.normal.z);
  const kind = top ? 'surface' : rectangle.kind;
  return { ...hit, key: `${kind}:${rectangle.id}:${body.marble.id}`, kind, first: body,
    colliderId: rectangle.id, restitution: top ? (normalSpeed > 18 ? 0.22 : 0) : rectangle.restitutionPermille / 1000,
    machineVelocity: rectangle.velocity };
}

function bumperHit(body: Body, bumper: ArenaBumper, radius: number, duration: number): Hit | null {
  const velocity = { ...body.marble.velocity, z: body.marble.verticalVelocity };
  const cylinder = { ...bumper, baseElevation: bumper.baseElevation ?? 0,
    collisionHeight: bumper.collisionHeight ?? ((bumper.launchSpeed ?? 0) > 0 ? 1050 : 780) };
  const hit = sphereCastCylinder({ x: body.x, y: body.y, z: body.z + radius }, velocity, radius, cylinder, duration);
  if (!hit) return null;
  const top = hit.feature === 'top';
  const normalSpeed = Math.abs(velocity.x * hit.normal.x + velocity.y * hit.normal.y + velocity.z * hit.normal.z);
  const kind = top ? 'surface' : 'bumper';
  return { ...hit, key: `${kind}:${bumper.id}:${body.marble.id}`, kind, first: body, colliderId: bumper.id,
    restitution: top ? (normalSpeed > 18 ? 0.22 : 0) : bumper.restitutionPermille / 1000, bumper };
}

function rotorHit(body: Body, rotor: ArenaRotor, state: MarbleState, elapsed: number, duration: number): Hit | null {
  const transform = rotorTransform(rotor, courseLiveTick(state));
  const a = { x: transform.ax + transform.velocityAX * elapsed, y: transform.ay + transform.velocityAY * elapsed, z: rotor.centerElevation };
  const b = { x: transform.bx + transform.velocityBX * elapsed, y: transform.by + transform.velocityBY * elapsed, z: rotor.centerElevation };
  const va = { x: transform.velocityAX, y: transform.velocityAY, z: 0 };
  const vb = { x: transform.velocityBX, y: transform.velocityBY, z: 0 };
  const velocity = { ...body.marble.velocity, z: body.marble.verticalVelocity };
  const hit = sphereCastMovingCapsule({ x: body.x, y: body.y, z: body.z + state.config.marbleRadius }, velocity,
    state.config.marbleRadius, a, b, va, vb, rotor.radius, duration);
  if (!hit) return null;
  const ax = a.x + va.x * hit.time; const ay = a.y + va.y * hit.time;
  const bx = b.x + vb.x * hit.time; const by = b.y + vb.y * hit.time;
  const dx = bx - ax; const dy = by - ay;
  const along = Math.max(0, Math.min(1, ((body.x + velocity.x * hit.time - ax) * dx
    + (body.y + velocity.y * hit.time - ay) * dy) / (dx * dx + dy * dy || 1)));
  return { ...hit, key: `rotor:${rotor.id}:${body.marble.id}`, kind: 'rotor', first: body,
    colliderId: rotor.id, restitution: 0.65,
    machineVelocity: { x: va.x + (vb.x - va.x) * along, y: va.y + (vb.y - va.y) * along } };
}

function physicalPlanes(state: MarbleState, rectangles: ContinuousRectangle[]): Plane[] {
  const planes: Plane[] = state.arena.course
    ? (state.arena.surfaces ?? []).filter(surface => surfaceIsActive(surface, courseLiveTick(state))).map(surface => ({ ...surface, cutByPits: true, finiteEdges: true }))
    : [{ id: 'legacy-flat-floor', x: 0, y: 0, width: state.arena.width, height: state.arena.height,
      baseElevation: 0, slopeXPermille: 0, slopeYPermille: 0, cutByPits: true }];
  for (const ramp of state.arena.ramps) planes.push({ id: ramp.id, x: ramp.x, y: ramp.y, width: ramp.width, height: ramp.height,
    baseElevation: ramp.startElevation, slopeXPermille: ramp.axis === 'x' ? divideRound((ramp.endElevation - ramp.startElevation) * 1000, ramp.width) : 0,
    slopeYPermille: ramp.axis === 'y' ? divideRound((ramp.endElevation - ramp.startElevation) * 1000, ramp.height) : 0, cutByPits: false, finiteEdges: true });
  for (const rectangle of rectangles) planes.push({ id: rectangle.id, x: rectangle.x, y: rectangle.y,
    width: rectangle.width, height: rectangle.height, baseElevation: rectangle.baseElevation + rectangle.collisionHeight,
    slopeXPermille: 0, slopeYPermille: rectangle.slopeYPermille, cutByPits: false, velocity: rectangle.velocity });
  for (const bumper of state.arena.bumpers) planes.push({ id: bumper.id, x: bumper.x - bumper.radius, y: bumper.y - bumper.radius,
    width: bumper.radius * 2, height: bumper.radius * 2, baseElevation: (bumper.baseElevation ?? 0) + (bumper.collisionHeight ?? ((bumper.launchSpeed ?? 0) > 0 ? 1050 : 780)),
    slopeXPermille: 0, slopeYPermille: 0, cutByPits: false, circleRadius: bumper.radius });
  const coplanarGroups = new Map<string, Plane[]>();
  for (const plane of planes) {
    // Equal integer normals and scaled plane constants define the same plane;
    // matching normal translation preserves that equality during this slice.
    // This is geometric identity, with no distance or outcome epsilon.
    const key = [plane.slopeXPermille, plane.slopeYPermille, planeConstant(plane),
      plane.slopeXPermille * (plane.velocity?.x ?? 0) + plane.slopeYPermille * (plane.velocity?.y ?? 0)].join(':');
    const group = coplanarGroups.get(key) ?? [];
    if (!coplanarGroups.has(key)) coplanarGroups.set(key, group);
    group.push(plane); plane.coplanarFaces = group;
    if (plane.finiteEdges) plane.boundaryEdges = finitePlaneEdges(plane, state);
  }
  return planes;
}

function planeConstant(plane: Plane): number {
  return plane.baseElevation * 1000 - plane.slopeXPermille * plane.x - plane.slopeYPermille * plane.y;
}

function finitePlaneEdges(plane: Plane, state: MarbleState): { a: Normal; b: Normal }[] {
  let patches = [{ x: plane.x, y: plane.y, width: plane.width, height: plane.height }];
  if (plane.cutByPits) for (const pit of state.arena.hazards.filter(hazard => hazard.kind === 'pit')) {
    const remaining: typeof patches = [];
    for (const patch of patches) {
      const left = Math.max(patch.x, pit.x), right = Math.min(patch.x + patch.width, pit.x + pit.width);
      const top = Math.max(patch.y, pit.y), bottom = Math.min(patch.y + patch.height, pit.y + pit.height);
      if (left >= right || top >= bottom) { remaining.push(patch); continue; }
      if (patch.x < left) remaining.push({ ...patch, width: left - patch.x });
      if (right < patch.x + patch.width) remaining.push({ ...patch, x: right, width: patch.x + patch.width - right });
      if (patch.y < top) remaining.push({ x: left, y: patch.y, width: right - left, height: top - patch.y });
      if (bottom < patch.y + patch.height) remaining.push({ x: left, y: bottom, width: right - left, height: patch.y + patch.height - bottom });
    }
    patches = remaining;
  }
  const at = (x: number, y: number): Normal => ({ x, y, z: plane.baseElevation
    + (x - plane.x) * plane.slopeXPermille / 1000 + (y - plane.y) * plane.slopeYPermille / 1000 });
  return patches.flatMap(patch => {
    const vertices = [at(patch.x, patch.y), at(patch.x + patch.width, patch.y),
      at(patch.x + patch.width, patch.y + patch.height), at(patch.x, patch.y + patch.height)];
    return vertices.map((a, index) => ({ a, b: vertices[(index + 1) % 4] }));
  });
}

function planeContains(plane: Plane, point: Vec2, elapsed: number, state: MarbleState): boolean {
  const x = plane.x + (plane.velocity?.x ?? 0) * elapsed;
  const y = plane.y + (plane.velocity?.y ?? 0) * elapsed;
  const inside = plane.circleRadius !== undefined
    ? (point.x - x - plane.circleRadius) ** 2 + (point.y - y - plane.circleRadius) ** 2 <= plane.circleRadius ** 2
    : point.x >= x && point.x <= x + plane.width && point.y >= y && point.y <= y + plane.height;
  return inside && (!plane.cutByPits || !state.arena.hazards.some(hazard => hazard.kind === 'pit' && pointInRectangle(point, hazard)));
}

function planeBottomHeight(plane: Plane, x: number, y: number, elapsed: number, radius: number): number {
  const sx = plane.slopeXPermille / 1000; const sy = plane.slopeYPermille / 1000;
  // Canonical coordinates keep equal planes numerically identical even when
  // their authored rectangles have different local origins.
  return (planeConstant(plane) + (x - (plane.velocity?.x ?? 0) * elapsed) * plane.slopeXPermille
    + (y - (plane.velocity?.y ?? 0) * elapsed) * plane.slopeYPermille) / 1000
    + radius * (Math.hypot(sx, sy, 1) - 1);
}

function planeHits(body: Body, state: MarbleState, planes: Plane[], elapsed: number, duration: number): Hit[] {
  const hits: Hit[] = [];
  for (const plane of planes) {
    const sx = plane.slopeXPermille / 1000; const sy = plane.slopeYPermille / 1000;
    const length = Math.hypot(sx, sy, 1);
    const floor = planeBottomHeight(plane, body.x, body.y, elapsed, state.config.marbleRadius);
    const tangentNumerator = plane.slopeXPermille * (body.marble.velocity.x - (plane.velocity?.x ?? 0))
      + plane.slopeYPermille * (body.marble.velocity.y - (plane.velocity?.y ?? 0));
    // Integer slopes and tick velocities give an exact integer numerator. A
    // response-generated fractional tangent uses the identical stored quotient,
    // so it remains a constraint rather than an artificial approaching contact.
    const velocity = body.marble.verticalVelocity === tangentNumerator / 1000 ? 0
      : (body.marble.verticalVelocity * 1000 - tangentNumerator) / 1000;
    const distance = body.z - floor;
    if (velocity < 0 && distance >= -2) {
      const time = Math.max(0, -distance / velocity);
      const center = { x: body.x + body.marble.velocity.x * time, y: body.y + body.marble.velocity.y * time };
      const foot = spherePlaneContactFoot(center, plane.slopeXPermille, plane.slopeYPermille, state.config.marbleRadius);
      if (time <= duration && planeContains(plane, foot, elapsed + time, state)) {
        // Finite bounds apply to the contact foot. At a bank seam that foot
        // reaches the raised face before the marble's center enters its XY box.
        hits.push({ key: `surface:${plane.id}:${body.marble.id}`, kind: 'surface', first: body, time,
          normal: { x: -sx / length, y: -sy / length, z: 1 / length }, machineVelocity: plane.velocity,
          restitution: state.arena.course && Math.abs(velocity / length) > 18 ? 0.22 : 0, colliderId: plane.id });
      }
    }
    const relativeVelocity = { x: body.marble.velocity.x - (plane.velocity?.x ?? 0),
      y: body.marble.velocity.y - (plane.velocity?.y ?? 0), z: body.marble.verticalVelocity };
    for (const [index, edge] of (plane.boundaryEdges ?? []).entries()) {
      const translate = (point: Normal) => ({ x: point.x + (plane.velocity?.x ?? 0) * elapsed,
        y: point.y + (plane.velocity?.y ?? 0) * elapsed, z: point.z });
      const edgeHit = sphereCastCapsule({ x: body.x, y: body.y, z: body.z + state.config.marbleRadius },
        relativeVelocity, state.config.marbleRadius, translate(edge.a), translate(edge.b), 0, duration);
      if (!edgeHit) continue;
      const center = { x: body.x + body.marble.velocity.x * edgeHit.time,
        y: body.y + body.marble.velocity.y * edgeHit.time,
        z: body.z + state.config.marbleRadius + body.marble.verticalVelocity * edgeHit.time };
      const signedDistance = (center.z - planeBottomHeight(plane, center.x, center.y, elapsed + edgeHit.time, 0)) / length;
      const projection = { x: center.x + sx * signedDistance / length, y: center.y + sy * signedDistance / length };
      // A finite edge is exposed only outside the entire active coplanar union.
      // Checking this rectangle alone turns ordinary support quantization into
      // a collision with its neighbor's artificial subdivision boundary.
      const covered = (plane.coplanarFaces ?? [plane]).some(face =>
        planeContains(face, projection, elapsed + edgeHit.time, state));
      if (signedDistance < 0 || covered) continue;
      const speed = relativeVelocity.x * edgeHit.normal.x + relativeVelocity.y * edgeHit.normal.y + relativeVelocity.z * edgeHit.normal.z;
      hits.push({ ...edgeHit, key: `surface:${plane.id}:edge-${index}:${body.marble.id}`, kind: 'surface',
        first: body, colliderId: plane.id, machineVelocity: plane.velocity, surfaceEdge: true,
        restitution: Math.abs(speed) > 18 ? 0.22 : 0 });
    }
  }
  return hits;
}

function supportingNormal(body: Body, planes: Plane[], elapsed: number, state: MarbleState): Normal | null {
  if (!body.marble.grounded) return null;
  let selected: Plane | null = null; let highest = -Infinity;
  for (const plane of planes) {
    const foot = spherePlaneContactFoot({ x: body.x, y: body.y }, plane.slopeXPermille, plane.slopeYPermille, state.config.marbleRadius);
    if (!planeContains(plane, foot, elapsed, state)) continue;
    const height = planeBottomHeight(plane, body.x, body.y, elapsed, state.config.marbleRadius);
    if (Math.abs(body.z - height) <= 4 && height > highest) { highest = height; selected = plane; }
  }
  if (!selected) return null;
  const sx = selected.slopeXPermille / 1000; const sy = selected.slopeYPermille / 1000;
  const length = Math.hypot(sx, sy, 1);
  return { x: -sx / length, y: -sy / length, z: 1 / length };
}

function triggerHit(body: Body, state: MarbleState, duration: number): Hit | null {
  if (body.marble.finishCrossing?.tick === state.tick || body.marble.recoveryUntilTick >= state.tick) return null;
  let hit: Hit | null = null;
  if (body.marble.shieldCharges === 0) for (const hazard of state.arena.hazards) {
    if (hazard.kind !== 'kill-zone') continue;
    let enter = 0; let leave = duration;
    for (const [position, velocity, lower, upper] of [[body.x, body.marble.velocity.x, hazard.x, hazard.x + hazard.width],
      [body.y, body.marble.velocity.y, hazard.y, hazard.y + hazard.height]]) {
      if (velocity === 0) { if (position < lower || position > upper) { leave = -1; break; } }
      else { const first = (lower - position) / velocity; const second = (upper - position) / velocity;
        enter = Math.max(enter, Math.min(first, second)); leave = Math.min(leave, Math.max(first, second)); }
    }
    if (enter <= leave && enter <= duration && leave >= 0) hit = choose(hit, { key: `hazard:${hazard.id}:${body.marble.id}`,
      kind: 'hazard', first: body, time: enter, normal: { x: 0, y: 0, z: 0 }, restitution: 0,
      colliderId: hazard.id, lethal: { cause: hazard.kind, hazardId: hazard.id } });
  }
  const kill = state.arena.course?.killElevation ?? -500;
  const time = body.z <= kill ? 0 : body.marble.verticalVelocity < 0 ? (kill - body.z) / body.marble.verticalVelocity : Infinity;
  if (time >= 0 && time <= duration) {
    const point = { x: body.x + body.marble.velocity.x * time, y: body.y + body.marble.velocity.y * time };
    const pit = state.arena.hazards.find(hazard => hazard.kind === 'pit' && pointInRectangle(point, hazard));
    if ((state.arena.course || pit) && (!pit || body.marble.shieldCharges === 0)) hit = choose(hit, {
      key: `hazard:${pit?.id ?? 'course-edge'}:${body.marble.id}`, kind: 'hazard', first: body, time,
      normal: { x: 0, y: 0, z: 0 }, restitution: 0, colliderId: pit?.id ?? 'course-edge',
      lethal: { cause: pit ? 'pit' : 'fell-off', hazardId: pit?.id ?? 'course-edge' } });
  }
  return hit;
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

function respond(hit: Hit, state: MarbleState, planes: Plane[], elapsed: number): PhysicsContact {
  const first = hit.first.marble; const second = hit.second?.marble; const n = hit.normal;
  const relative = second
    ? (second.velocity.x - first.velocity.x) * n.x + (second.velocity.y - first.velocity.y) * n.y
      + (second.verticalVelocity - first.verticalVelocity) * n.z
    : (first.velocity.x - (hit.machineVelocity?.x ?? 0)) * n.x
      + (first.velocity.y - (hit.machineVelocity?.y ?? 0)) * n.y + first.verticalVelocity * n.z;
  const apply = (body: Body, direction: Normal, amount: number) => {
    const marble = body.marble;
    const floorNormal = supportingNormal(body, planes, elapsed, state);
    // Collision velocities remain continuous for the rest of this fixed tick.
    // Rounding each small impulse to zero can leave an approaching contact
    // unchanged forever. The outer solver commits integer state once per tick.
    marble.velocity.x += direction.x * amount; marble.velocity.y += direction.y * amount;
    marble.verticalVelocity = Math.max(-state.config.maxVerticalSpeed,
      Math.min(state.config.maxVerticalSpeed, marble.verticalVelocity + direction.z * amount));
    if (floorNormal) {
      const outgoing = marble.velocity.x * floorNormal.x + marble.velocity.y * floorNormal.y + marble.verticalVelocity * floorNormal.z;
      if (outgoing > 4) marble.grounded = false;
    } else if (direction.z * amount > 1) marble.grounded = false;
  };
  if (second && hit.second) {
    const admissible = (body: Body, direction: Normal): Normal => {
      const floorNormal = supportingNormal(body, planes, elapsed, state);
      if (!floorNormal) return direction;
      const intoFloor = direction.x * floorNormal.x + direction.y * floorNormal.y + direction.z * floorNormal.z;
      return intoFloor < 0 ? { x: direction.x - intoFloor * floorNormal.x,
        y: direction.y - intoFloor * floorNormal.y, z: direction.z - intoFloor * floorNormal.z } : direction;
    };
    const firstDirection = admissible(hit.first, { x: -n.x, y: -n.y, z: -n.z });
    const secondDirection = admissible(hit.second, n);
    const inverseMass = -(firstDirection.x * n.x + firstDirection.y * n.y + firstDirection.z * n.z) / first.traits.massPermille
      + (secondDirection.x * n.x + secondDirection.y * n.y + secondDirection.z * n.z) / second.traits.massPermille;
    const impulse = inverseMass > 0 ? Math.max(0, -(1 + hit.restitution) * relative / inverseMass) : 0;
    apply(hit.first, firstDirection, impulse / first.traits.massPermille);
    apply(hit.second, secondDirection, impulse / second.traits.massPermille);
  } else apply(hit.first, n, Math.max(0, -(1 + hit.restitution) * relative));
  let launchSpeed: number | undefined;
  if (hit.bumper && relative < 0 && first.grounded && (hit.bumper.launchSpeed ?? 0) > 0) {
    first.verticalVelocity = Math.min(state.config.maxVerticalSpeed, hit.bumper.launchSpeed!);
    first.grounded = false; launchSpeed = first.verticalVelocity;
  }
  if (hit.surfaceEdge) first.grounded = false;
  else if (hit.kind === 'surface') {
    const outgoing = first.velocity.x * n.x + first.velocity.y * n.y + first.verticalVelocity * n.z;
    first.grounded = outgoing < 4;
    if (first.grounded && n.z > 0) {
      const plane = planes.find(candidate => candidate.id === hit.colliderId);
      // Preserve the supporting plane's exact tangent constraint. The same
      // scaled expression is used by planeHits, including machine translation.
      first.verticalVelocity = plane
        ? (plane.slopeXPermille * (first.velocity.x - (plane.velocity?.x ?? 0))
          + plane.slopeYPermille * (first.velocity.y - (plane.velocity?.y ?? 0))) / 1000
        : (-n.x * (first.velocity.x - (hit.machineVelocity?.x ?? 0))
          - n.y * (first.velocity.y - (hit.machineVelocity?.y ?? 0))) / n.z;
    }
  }
  return { key: hit.key, kind: hit.kind, marbleId: first.id, ...(second ? { otherMarbleId: second.id } : {}),
    ...(hit.colliderId ? { colliderId: hit.colliderId } : {}), ...(launchSpeed ? { launchSpeed } : {}), impulse: Math.round(Math.max(0, -relative)) };
}

/** Shared earliest-event timeline: every impulse invalidates all future TOIs. */
function advanceContinuousMotionUnchecked(state: MarbleState, active: MarbleCompetitor[],
  rectangles: ContinuousRectangle[], substep: number, substeps: number,
  addContact: (contact: PhysicsContact) => void, budget: { used: number }): IntegrityIssue | undefined {
  const bodies: Body[] = active.map(marble => ({ marble, x: marble.position.x, y: marble.position.y, z: marble.elevation }));
  const planes = physicalPlanes(state, rectangles);
  const duration = 1 / substeps;
  let elapsed = 0;
  while (elapsed <= duration) {
    const remaining = duration - elapsed;
    let hit: Hit | null = null;
    for (let first = 0; first < bodies.length; first++) {
      const body = bodies[first];
      if (body.inert) continue;
      for (let second = first + 1; second < bodies.length; second++) if (!bodies[second].inert) hit = choose(hit,
        pairHit(body, bodies[second], state.config.marbleRadius * 2, remaining, state.config.marbleRestitutionPermille / 1000));
      for (const rectangle of rectangles) hit = choose(hit, rectangleHit(body, rectangle, state.config.marbleRadius, elapsed, remaining));
      for (const bumper of state.arena.bumpers) hit = choose(hit, bumperHit(body, bumper, state.config.marbleRadius, remaining));
      for (const rotor of state.arena.rotors ?? []) hit = choose(hit, rotorHit(body, rotor, state, substep / substeps + elapsed, remaining));
      hit = choose(hit, triggerHit(body, state, remaining));
      for (const candidate of planeHits(body, state, planes, elapsed, remaining)) hit = choose(hit, candidate);
      for (const candidate of boundaryHits(body, state, remaining)) hit = choose(hit, candidate);
    }
    const travel = hit ? hit.time : remaining;
    for (const body of bodies) {
      if (body.inert) continue;
      recordSegment(body, state, substep / substeps + elapsed, travel, !!hit?.lethal && hit.first === body);
      body.x += body.marble.velocity.x * travel;
      body.y += body.marble.velocity.y * travel;
      body.z += body.marble.verticalVelocity * travel;
    }
    elapsed = Math.min(duration, elapsed + travel);
    if (!hit) break;
    if (hit.lethal) {
      const timestamp = { numerator: Math.round((substep / substeps + elapsed) * 1_000_000_000_000), denominator: 1_000_000_000_000 };
      // A finish strictly before the terminal trigger has already been earned.
      // recordSegment excludes this endpoint's lethal/finish coincidence before
      // either timestamp is rounded. Existing finishes suppress triggerHit.
      if (hit.first.marble.finishCrossing?.tick !== state.tick) {
        hit.first.marble.finishCrossing = null;
        hit.first.inert = true;
        addContact({ key: hit.key, kind: 'hazard', marbleId: hit.first.marble.id, colliderId: hit.colliderId,
          impulse: 0, lethal: { ...timestamp, ...hit.lethal } });
      }
    } else addContact(respond(hit, state, planes, elapsed));
    budget.used++;
    if (budget.used > state.config.maxContactsPerTick) return { code: 'contact-overflow',
      detail: `Continuous contact budget exhausted in substep ${substep}; remaining physical time was not simulated.` };
  }
  for (const body of bodies) {
    // Internal slices share exact coordinates. Integer position is committed
    // once by the outer solver at the fixed-tick boundary, never mid-flight.
    body.marble.position = { x: body.x, y: body.y };
    body.marble.elevation = body.z;
  }
  return undefined;
}

export function advanceContinuousMotion(state: MarbleState, active: MarbleCompetitor[], rectangles: ContinuousRectangle[],
  substep: number, substeps: number, addContact: (contact: PhysicsContact) => void, budget: { used: number }): IntegrityIssue | undefined {
  try { return advanceContinuousMotionUnchecked(state, active, rectangles, substep, substeps, addContact, budget); }
  catch (error) {
    if (error instanceof GeometryBudgetError) return { code: 'contact-overflow',
      detail: `${error.message} Remaining physical time was not simulated.` };
    throw error;
  }
}
