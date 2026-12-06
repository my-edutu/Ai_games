/**
 * Continuous, three-dimensional geometry only. Coordinates are millimetres;
 * velocities and durations must use the same time unit (the authority uses a
 * fixed tick). All normals point out of the machine and toward the sphere.
 * No function changes a body, selects a winner, or applies an impulse.
 */
export interface Vec3 { x: number; y: number; z: number }
export type ContactFeature = 'top' | 'bottom' | 'side' | 'edge';
export interface SweepHit { time: number; normal: Vec3; feature?: ContactFeature }
export interface GeometryOverlap { normal: Vec3; penetration: number; feature?: ContactFeature }
export interface SlopedPrism {
  x: number; y: number; width: number; height: number;
  baseElevation: number; collisionHeight: number; slopeYPermille: number;
}
export interface Cylinder { x: number; y: number; radius: number; baseElevation: number; collisionHeight: number }

/** Numerical distance convergence tolerance, not a sampled time interval. */
export const GEOMETRY_DISTANCE_TOLERANCE = 1e-7;
const APPROACH_TOLERANCE = 1e-12;
const MAX_ADVANCEMENT_STEPS = 512;

export class GeometryBudgetError extends Error {
  readonly code = 'geometry-sweep-budget';
  constructor(message: string) { super(message); this.name = 'GeometryBudgetError'; }
}

interface DistanceResult { distance: number; normal: Vec3; feature: ContactFeature }
interface Face { normal: Vec3; constant: number; feature: ContactFeature }
interface PrismGeometry { vertices: Vec3[]; faces: Face[] }

const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const subtract = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const scale = (a: Vec3, value: number): Vec3 => ({ x: a.x * value, y: a.y * value, z: a.z * value });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const length = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
const at = (p: Vec3, v: Vec3, time: number): Vec3 => ({ x: p.x + v.x * time, y: p.y + v.y * time, z: p.z + v.z * time });
const unit = (v: Vec3, fallback: Vec3 = { x: 1, y: 0, z: 0 }): Vec3 => {
  const magnitude = length(v); return magnitude > 0 ? scale(v, 1 / magnitude) : fallback;
};
const closing = (velocity: Vec3, normal: Vec3): boolean => dot(velocity, normal) < -APPROACH_TOLERANCE;

function validate(center: Vec3, velocity: Vec3, radius: number, duration: number): void {
  if (![center.x, center.y, center.z, velocity.x, velocity.y, velocity.z, radius, duration].every(Number.isFinite)
    || radius < 0 || duration < 0) throw new RangeError('Sphere sweep requires finite coordinates and non-negative radius/duration.');
}

function insideBounds(center: Vec3, velocity: Vec3, radius: number, duration: number, low: Vec3, high: Vec3): boolean {
  for (const axis of ['x', 'y', 'z'] as const) {
    const end = center[axis] + velocity[axis] * duration;
    if (Math.max(center[axis], end) + radius < low[axis]
      || Math.min(center[axis], end) - radius > high[axis]) return false;
  }
  return true;
}

function earliest(current: SweepHit | null, candidate: SweepHit | null): SweepHit | null {
  return candidate && (!current || candidate.time < current.time) ? candidate : current;
}

function sphereRoot(position: Vec3, velocity: Vec3, radius: number, duration: number): number | null {
  const a = dot(velocity, velocity), b = dot(position, velocity), c = dot(position, position) - radius * radius;
  if (a === 0 || b >= 0) return null;
  if (c <= 0) return 0;
  const discriminant = b * b - a * c;
  if (discriminant < 0) return null;
  // This equivalent quadratic form avoids cancellation close to the surface.
  const time = c / (-b + Math.sqrt(discriminant));
  return time >= 0 && time <= duration ? time : null;
}

function segmentClosest(point: Vec3, a: Vec3, b: Vec3): { point: Vec3; fraction: number; delta: Vec3; distance: number } {
  const axis = subtract(b, a), denominator = dot(axis, axis);
  const fraction = denominator > 0 ? Math.max(0, Math.min(1, dot(subtract(point, a), axis) / denominator)) : 0;
  const closest = add(a, scale(axis, fraction)); const delta = subtract(point, closest);
  return { point: closest, fraction, delta, distance: length(delta) };
}

function perpendicular(a: Vec3, b: Vec3): Vec3 {
  const axis = subtract(b, a);
  return unit(Math.abs(axis.x) < Math.abs(axis.y)
    ? { x: 0, y: -axis.z, z: axis.y }
    : { x: -axis.z, y: 0, z: axis.x }, { x: 1, y: 0, z: 0 });
}

/** Exact straight-line sphere cast against a stationary finite capsule. */
export function sphereCastCapsule(center: Vec3, velocity: Vec3, radius: number,
  a: Vec3, b: Vec3, capsuleRadius: number, duration: number): SweepHit | null {
  validate(center, velocity, radius, duration);
  if (![a.x, a.y, a.z, b.x, b.y, b.z, capsuleRadius].every(Number.isFinite) || capsuleRadius < 0)
    throw new RangeError('Capsule geometry must be finite with a non-negative radius.');
  const expanded = radius + capsuleRadius;
  if (!insideBounds(center, velocity, expanded, duration,
    { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), z: Math.min(a.z, b.z) },
    { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y), z: Math.max(a.z, b.z) })) return null;
  const initial = segmentClosest(center, a, b);
  if (initial.distance - expanded <= GEOMETRY_DISTANCE_TOLERANCE) {
    const normal = unit(initial.delta, perpendicular(a, b));
    return closing(velocity, normal) ? { time: 0, normal, feature: 'edge' } : null;
  }
  let result: SweepHit | null = null;
  const axis = subtract(b, a), axisLengthSquared = dot(axis, axis);
  if (axisLengthSquared > 0) {
    const offset = subtract(center, a);
    const alongPosition = dot(offset, axis) / axisLengthSquared;
    const alongVelocity = dot(velocity, axis) / axisLengthSquared;
    const radialPosition = subtract(offset, scale(axis, alongPosition));
    const radialVelocity = subtract(velocity, scale(axis, alongVelocity));
    const time = sphereRoot(radialPosition, radialVelocity, expanded, duration);
    if (time !== null) {
      const fraction = alongPosition + alongVelocity * time;
      if (fraction >= 0 && fraction <= 1) {
        const normal = unit(at(radialPosition, radialVelocity, time));
        if (closing(velocity, normal)) result = { time, normal, feature: 'side' };
      }
    }
  }
  for (const [index, endpoint] of [a, b].entries()) {
    const offset = subtract(center, endpoint), time = sphereRoot(offset, velocity, expanded, duration);
    if (time === null) continue;
    const fraction = axisLengthSquared > 0 ? dot(subtract(at(center, velocity, time), a), axis) / axisLengthSquared : 0;
    if (axisLengthSquared > 0 && (index === 0 ? fraction > 0 : fraction < 1)) continue;
    const normal = unit(at(offset, velocity, time));
    if (closing(velocity, normal)) result = earliest(result, { time, normal, feature: 'edge' });
  }
  return result;
}

export function sphereCapsuleOverlap(center: Vec3, radius: number, a: Vec3, b: Vec3, capsuleRadius: number): GeometryOverlap | null {
  const closest = segmentClosest(center, a, b), penetration = radius + capsuleRadius - closest.distance;
  return penetration > 0 ? { normal: unit(closest.delta, perpendicular(a, b)), penetration, feature: 'edge' } : null;
}

function prismGeometry(prism: SlopedPrism): PrismGeometry {
  const { x, y, width, height, baseElevation, collisionHeight, slopeYPermille } = prism;
  if (![x, y, width, height, baseElevation, collisionHeight, slopeYPermille].every(Number.isFinite)
    || width <= 0 || height <= 0 || collisionHeight <= 0) throw new RangeError('Prism dimensions must be finite and positive.');
  const slope = slopeYPermille / 1000, slopeLength = Math.hypot(slope, 1);
  const backBase = baseElevation + slope * height;
  const vertices: Vec3[] = [
    { x, y, z: baseElevation }, { x: x + width, y, z: baseElevation },
    { x: x + width, y: y + height, z: backBase }, { x, y: y + height, z: backBase },
    { x, y, z: baseElevation + collisionHeight }, { x: x + width, y, z: baseElevation + collisionHeight },
    { x: x + width, y: y + height, z: backBase + collisionHeight }, { x, y: y + height, z: backBase + collisionHeight },
  ];
  return { vertices, faces: [
    { normal: { x: 0, y: -slope / slopeLength, z: 1 / slopeLength }, constant: (baseElevation + collisionHeight - slope * y) / slopeLength, feature: 'top' },
    { normal: { x: 0, y: slope / slopeLength, z: -1 / slopeLength }, constant: (slope * y - baseElevation) / slopeLength, feature: 'bottom' },
    { normal: { x: -1, y: 0, z: 0 }, constant: -x, feature: 'side' },
    { normal: { x: 1, y: 0, z: 0 }, constant: x + width, feature: 'side' },
    { normal: { x: 0, y: -1, z: 0 }, constant: -y, feature: 'side' },
    { normal: { x: 0, y: 1, z: 0 }, constant: y + height, feature: 'side' },
  ] };
}

const PRISM_EDGES = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
function pointInsidePrism(point: Vec3, faces: Face[]): boolean {
  return faces.every(face => dot(face.normal, point) - face.constant <= GEOMETRY_DISTANCE_TOLERANCE);
}

function prismDistance(center: Vec3, geometry: PrismGeometry): DistanceResult {
  let nearestFace = geometry.faces[0], largestSigned = -Infinity;
  for (const face of geometry.faces) {
    const signed = dot(face.normal, center) - face.constant;
    if (signed > largestSigned) { largestSigned = signed; nearestFace = face; }
  }
  if (largestSigned <= 0) return { distance: largestSigned, normal: nearestFace.normal, feature: nearestFace.feature };
  let result: DistanceResult = { distance: Infinity, normal: nearestFace.normal, feature: 'edge' };
  for (const face of geometry.faces) {
    const signed = dot(face.normal, center) - face.constant;
    const projected = subtract(center, scale(face.normal, signed));
    if (pointInsidePrism(projected, geometry.faces) && Math.abs(signed) < result.distance)
      result = { distance: Math.abs(signed), normal: signed >= 0 ? face.normal : scale(face.normal, -1), feature: face.feature };
  }
  for (const [from, to] of PRISM_EDGES) {
    const closest = segmentClosest(center, geometry.vertices[from], geometry.vertices[to]);
    if (closest.distance < result.distance) result = { distance: closest.distance, normal: unit(closest.delta), feature: 'edge' };
  }
  return result;
}

function prismBroadPhase(center: Vec3, velocity: Vec3, radius: number, prism: SlopedPrism, duration: number): boolean {
  const secondBase = prism.baseElevation + prism.height * prism.slopeYPermille / 1000;
  return insideBounds(center, velocity, radius, duration,
    { x: prism.x, y: prism.y, z: Math.min(prism.baseElevation, secondBase) },
    { x: prism.x + prism.width, y: prism.y + prism.height, z: Math.max(prism.baseElevation, secondBase) + prism.collisionHeight });
}

/** Offset face planes and all twelve finite edge capsules cover the exact rounded prism. */
export function sphereCastPrism(center: Vec3, velocity: Vec3, radius: number, prism: SlopedPrism, duration: number): SweepHit | null {
  validate(center, velocity, radius, duration);
  if (!prismBroadPhase(center, velocity, radius, prism, duration)) return null;
  const geometry = prismGeometry(prism), initial = prismDistance(center, geometry);
  if (initial.distance - radius <= GEOMETRY_DISTANCE_TOLERANCE)
    return closing(velocity, initial.normal) ? { time: 0, normal: initial.normal, feature: initial.feature } : null;
  let result: SweepHit | null = null;
  for (const face of geometry.faces) {
    const speed = dot(face.normal, velocity);
    if (speed >= -APPROACH_TOLERANCE) continue;
    const time = (radius - dot(face.normal, center) + face.constant) / speed;
    if (time < 0 || time > duration) continue;
    const point = subtract(at(center, velocity, time), scale(face.normal, radius));
    if (pointInsidePrism(point, geometry.faces)) result = earliest(result, { time, normal: face.normal, feature: face.feature });
  }
  for (const [from, to] of PRISM_EDGES) {
    const hit = sphereCastCapsule(center, velocity, radius, geometry.vertices[from], geometry.vertices[to], 0, duration);
    if (hit) result = earliest(result, { ...hit, feature: 'edge' });
  }
  return result;
}

export function spherePrismOverlap(center: Vec3, radius: number, prism: SlopedPrism): GeometryOverlap | null {
  if (!prismBroadPhase(center, { x: 0, y: 0, z: 0 }, radius, prism, 0)) return null;
  const closest = prismDistance(center, prismGeometry(prism)), penetration = radius - closest.distance;
  return penetration > 0 ? { normal: closest.normal, penetration, feature: closest.feature } : null;
}

function cylinderDistance(point: Vec3, cylinder: Cylinder): DistanceResult {
  const dx = point.x - cylinder.x, dy = point.y - cylinder.y, radial = Math.hypot(dx, dy);
  const bottom = cylinder.baseElevation, top = bottom + cylinder.collisionHeight;
  const radialNormal = radial > 0 ? { x: dx / radial, y: dy / radial, z: 0 } : { x: 1, y: 0, z: 0 };
  if (radial <= cylinder.radius && point.z >= bottom && point.z <= top) {
    const clearances = [
      { distance: cylinder.radius - radial, normal: radialNormal, feature: 'side' as const },
      { distance: top - point.z, normal: { x: 0, y: 0, z: 1 }, feature: 'top' as const },
      { distance: point.z - bottom, normal: { x: 0, y: 0, z: -1 }, feature: 'bottom' as const },
    ];
    const closest = clearances.reduce((a, b) => a.distance <= b.distance ? a : b);
    return { ...closest, distance: -closest.distance };
  }
  const radialDistance = Math.max(0, radial - cylinder.radius);
  const verticalDistance = point.z < bottom ? point.z - bottom : point.z > top ? point.z - top : 0;
  const delta = { x: radialNormal.x * radialDistance, y: radialNormal.y * radialDistance, z: verticalDistance };
  return { distance: length(delta), normal: unit(delta),
    feature: radialDistance > 0 && verticalDistance !== 0 ? 'edge' : verticalDistance > 0 ? 'top' : verticalDistance < 0 ? 'bottom' : 'side' };
}

function validateCylinder(cylinder: Cylinder): void {
  if (![cylinder.x, cylinder.y, cylinder.radius, cylinder.baseElevation, cylinder.collisionHeight].every(Number.isFinite)
    || cylinder.radius < 0 || cylinder.collisionHeight <= 0) throw new RangeError('Cylinder dimensions must be finite and non-negative, with positive height.');
}

/**
 * Exact cylinder distance (including rounded sphere/rim contact) and continuous
 * conservative advancement. Convexity makes the current distance tangent a
 * lower bound, so each step stays at or before the first possible contact.
 */
export function sphereCastCylinder(center: Vec3, velocity: Vec3, radius: number, cylinder: Cylinder, duration: number): SweepHit | null {
  validate(center, velocity, radius, duration); validateCylinder(cylinder);
  if (!insideBounds(center, velocity, radius, duration,
    { x: cylinder.x - cylinder.radius, y: cylinder.y - cylinder.radius, z: cylinder.baseElevation },
    { x: cylinder.x + cylinder.radius, y: cylinder.y + cylinder.radius, z: cylinder.baseElevation + cylinder.collisionHeight })) return null;
  let time = 0;
  for (let iteration = 0; iteration < MAX_ADVANCEMENT_STEPS; iteration++) {
    const closest = cylinderDistance(at(center, velocity, time), cylinder), gap = closest.distance - radius;
    const rate = dot(velocity, closest.normal);
    if (gap <= GEOMETRY_DISTANCE_TOLERANCE) return rate < -APPROACH_TOLERANCE ? { time, normal: closest.normal, feature: closest.feature } : null;
    if (rate >= -APPROACH_TOLERANCE) return null;
    const step = gap / -rate;
    if (step > duration - time) return null;
    const next = time + step;
    if (!(next > time)) throw new GeometryBudgetError('Cylinder sweep stopped making continuous progress.');
    time = next;
  }
  throw new GeometryBudgetError('Cylinder sweep exceeded its continuous contact convergence budget.');
}

export function sphereCylinderOverlap(center: Vec3, radius: number, cylinder: Cylinder): GeometryOverlap | null {
  validateCylinder(cylinder);
  const closest = cylinderDistance(center, cylinder), penetration = radius - closest.distance;
  return penetration > 0 ? { normal: closest.normal, penetration, feature: closest.feature } : null;
}

function polynomialValue(coefficients: number[], value: number): number {
  let result = 0;
  for (let index = coefficients.length - 1; index >= 0; index--) result = result * value + coefficients[index];
  return result;
}

/** Isolate all real roots using the roots of the derivative as monotone bounds. */
function polynomialRoots(coefficients: number[], low: number, high: number): number[] {
  while (coefficients.length > 1 && coefficients.at(-1) === 0) coefficients = coefficients.slice(0, -1);
  if (coefficients.length < 2) return [];
  if (coefficients.length === 2) {
    const root = -coefficients[0] / coefficients[1];
    return Number.isFinite(root) && root >= low && root <= high ? [root] : [];
  }
  const stationary = polynomialRoots(coefficients.slice(1).map((value, index) => value * (index + 1)), low, high);
  const bounds = [low, ...stationary.filter(value => value > low && value < high), high];
  const roots: number[] = [];
  const evaluationError = 64 * Number.EPSILON * coefficients.reduce((sum, value) => sum + Math.abs(value), 0);
  const addRoot = (root: number) => { if (!roots.some(previous => Math.abs(previous - root) <= 4 * Number.EPSILON)) roots.push(root); };
  for (const bound of bounds) if (Math.abs(polynomialValue(coefficients, bound)) <= evaluationError) addRoot(bound);
  for (let index = 0; index + 1 < bounds.length; index++) {
    let a = bounds[index], b = bounds[index + 1], first = polynomialValue(coefficients, a), last = polynomialValue(coefficients, b);
    if (first === 0 || last === 0 || Math.sign(first) === Math.sign(last)) continue;
    for (let iteration = 0; iteration < 80; iteration++) {
      const middle = (a + b) / 2;
      if (middle === a || middle === b) break;
      const value = polynomialValue(coefficients, middle);
      if (value === 0) { a = b = middle; break; }
      if (Math.sign(value) === Math.sign(first)) { a = middle; first = value; }
      else { b = middle; last = value; }
    }
    addRoot((a + b) / 2);
  }
  return roots.sort((a, b) => a - b);
}

/**
 * Endpoints follow the caller's declared linear trajectories during duration.
 * The cylindrical feature satisfies |p(t) x d(t)|² = R² |d(t)|², a quartic.
 * Derivative-root isolation finds its finite feature contacts; endpoint caps
 * remain quadratic sphere casts. This includes later re-entry after an initially
 * separating touch. It does not claim to represent a curved rotor trajectory.
 */
export function sphereCastMovingCapsule(center: Vec3, velocity: Vec3, radius: number,
  a: Vec3, b: Vec3, velocityA: Vec3, velocityB: Vec3, capsuleRadius: number, duration: number): SweepHit | null {
  validate(center, velocity, radius, duration);
  if (![a.x, a.y, a.z, b.x, b.y, b.z, velocityA.x, velocityA.y, velocityA.z,
    velocityB.x, velocityB.y, velocityB.z, capsuleRadius].every(Number.isFinite) || capsuleRadius < 0)
    throw new RangeError('Moving capsule geometry and endpoint velocities must be finite.');
  if (velocityA.x === velocityB.x && velocityA.y === velocityB.y && velocityA.z === velocityB.z)
    return sphereCastCapsule(center, subtract(velocity, velocityA), radius, a, b, capsuleRadius, duration);
  const endA = at(a, velocityA, duration), endB = at(b, velocityB, duration), expanded = radius + capsuleRadius;
  if (!insideBounds(center, velocity, expanded, duration,
    { x: Math.min(a.x, b.x, endA.x, endB.x), y: Math.min(a.y, b.y, endA.y, endB.y), z: Math.min(a.z, b.z, endA.z, endB.z) },
    { x: Math.max(a.x, b.x, endA.x, endB.x), y: Math.max(a.y, b.y, endA.y, endB.y), z: Math.max(a.z, b.z, endA.z, endB.z) })) return null;
  let result: SweepHit | null = null;
  const initial = segmentClosest(center, a, b);
  const initialNormal = unit(initial.delta, perpendicular(a, b));
  const initialVelocity = add(velocityA, scale(subtract(velocityB, velocityA), initial.fraction));
  if (initial.distance - expanded <= GEOMETRY_DISTANCE_TOLERANCE && closing(subtract(velocity, initialVelocity), initialNormal))
    return { time: 0, normal: initialNormal, feature: 'edge' };
  for (const [index, [endpoint, endpointVelocity]] of [[a, velocityA], [b, velocityB]].entries()) {
    const offset = subtract(center, endpoint), relative = subtract(velocity, endpointVelocity);
    const time = sphereRoot(offset, relative, expanded, duration);
    if (time === null) continue;
    const currentA = at(a, velocityA, time), currentAxis = subtract(at(b, velocityB, time), currentA);
    const squaredLength = dot(currentAxis, currentAxis);
    const fraction = squaredLength > 0 ? dot(subtract(at(center, velocity, time), currentA), currentAxis) / squaredLength : 0;
    if (squaredLength > 0 && (index === 0 ? fraction > 0 : fraction < 1)) continue;
    const normal = unit(at(offset, relative, time));
    if (closing(relative, normal)) result = earliest(result, { time, normal, feature: 'edge' });
  }
  if (duration === 0) return result;
  // Normalize both spatial coordinates and time before polynomial arithmetic.
  // Translation is removed first, preserving accuracy in large world positions.
  let p0 = subtract(center, a), p1 = scale(subtract(velocity, velocityA), duration);
  let d0 = subtract(b, a), d1 = scale(subtract(velocityB, velocityA), duration);
  const coordinateScale = Math.max(length(p0), length(p1), length(d0), length(d1), expanded, 1);
  p0 = scale(p0, 1 / coordinateScale); p1 = scale(p1, 1 / coordinateScale);
  d0 = scale(d0, 1 / coordinateScale); d1 = scale(d1, 1 / coordinateScale);
  const crossCoefficients = [cross(p0, d0), add(cross(p0, d1), cross(p1, d0)), cross(p1, d1)];
  const coefficients = [0, 0, 0, 0, 0];
  for (let first = 0; first < 3; first++) for (let second = 0; second < 3; second++)
    coefficients[first + second] += dot(crossCoefficients[first], crossCoefficients[second]);
  const squaredRadius = (expanded / coordinateScale) ** 2;
  coefficients[0] -= squaredRadius * dot(d0, d0);
  coefficients[1] -= squaredRadius * 2 * dot(d0, d1);
  coefficients[2] -= squaredRadius * dot(d1, d1);
  if (!coefficients.every(Number.isFinite)) throw new GeometryBudgetError('Moving capsule polynomial exceeded finite numerical range.');
  for (const root of polynomialRoots(coefficients, 0, 1)) {
    const time = root * duration, currentA = at(a, velocityA, time), currentB = at(b, velocityB, time);
    const currentCenter = at(center, velocity, time), axis = subtract(currentB, currentA), squaredLength = dot(axis, axis);
    if (squaredLength === 0) continue; // The analytic endpoint spheres cover a collapsed axis.
    const fraction = dot(subtract(currentCenter, currentA), axis) / squaredLength;
    if (fraction < 0 || fraction > 1) continue;
    const delta = subtract(currentCenter, add(currentA, scale(axis, fraction))), distance = length(delta);
    const normal = unit(delta, perpendicular(currentA, currentB));
    const machineVelocity = add(velocityA, scale(subtract(velocityB, velocityA), fraction));
    if (!closing(subtract(velocity, machineVelocity), normal)) continue;
    if (Math.abs(distance - expanded) > GEOMETRY_DISTANCE_TOLERANCE)
      throw new GeometryBudgetError('Moving capsule contact root did not satisfy its true distance constraint.');
    result = earliest(result, { time, normal, feature: 'side' });
  }
  return result;
}
