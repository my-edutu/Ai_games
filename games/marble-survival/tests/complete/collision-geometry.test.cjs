'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  sphereCastPrism, spherePrismOverlap, sphereCastCapsule, sphereCapsuleOverlap,
  sphereCastCylinder, sphereCylinderOverlap, sphereCastMovingCapsule,
} = require('../../../../dist/games/marble-survival/src/physics/collision-geometry.js');

const zero = { x: 0, y: 0, z: 0 };
const block = { x: 5000, y: 4500, width: 500, height: 1000, baseElevation: 0, collisionHeight: 780, slopeYPermille: 0 };
function near(actual, expected, tolerance = 1e-9) { assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`); }
function normal(hit, expected, tolerance = 1e-9) {
  assert.ok(hit); near(Math.hypot(hit.normal.x, hit.normal.y, hit.normal.z), 1);
  for (const axis of ['x', 'y', 'z']) near(hit.normal[axis], expected[axis], tolerance);
}

test('a sphere above the block edge passes with its true 3D clearance', () => {
  const center = { x: 4700, y: 5000, z: 1059 };
  const clearance = Math.hypot(100, 279) - 280;
  assert.ok(clearance > 16);
  assert.equal(sphereCastPrism(center, { x: 200, y: 0, z: 0 }, 280, block, 1), null);
  assert.equal(spherePrismOverlap({ ...center, x: 4900 }, 280, block), null);
});

test('face, finite top edge and vertex have distinct physical contact times and normals', () => {
  const side = sphereCastPrism({ x: 4700, y: 5000, z: 400 }, { x: 200, y: 0, z: 0 }, 280, block, 1);
  near(side.time, 0.1); normal(side, { x: -1, y: 0, z: 0 }); assert.equal(side.feature, 'side');
  const radialX = Math.sqrt(280 ** 2 - 260 ** 2);
  const edge = sphereCastPrism({ x: 4700, y: 5000, z: 1040 }, { x: 200, y: 0, z: 0 }, 280, block, 1);
  near(edge.time, (300 - radialX) / 200);
  normal(edge, { x: -radialX / 280, y: 0, z: 260 / 280 }); assert.equal(edge.feature, 'edge');
  const corner = sphereCastPrism({ x: 4000, y: 3500, z: -1000 }, { x: 1000, y: 1000, z: 1000 }, 280, block, 1);
  near(corner.time, 1 - 280 / (1000 * Math.sqrt(3)));
  normal(corner, { x: -1 / Math.sqrt(3), y: -1 / Math.sqrt(3), z: -1 / Math.sqrt(3) });
});

test('sloped top and underside contacts use perpendicular sphere distance', () => {
  const prism = { ...block, baseElevation: 10, slopeYPermille: 80 };
  const length = Math.hypot(0.08, 1);
  const top = sphereCastPrism({ x: 5250, y: 5000, z: 1200 }, { x: 0, y: -200, z: -400 }, 280, prism, 1);
  near(top.time, (370 - 280 * length) / 384);
  normal(top, { x: 0, y: -0.08 / length, z: 1 / length }); assert.equal(top.feature, 'top');
  const bottom = sphereCastPrism({ x: 5250, y: 5000, z: -400 }, { x: 0, y: 0, z: 500 }, 280, prism, 1);
  near(bottom.time, (450 - 280 * length) / 500);
  normal(bottom, { x: 0, y: 0.08 / length, z: -1 / length }); assert.equal(bottom.feature, 'bottom');
});

test('edge overlap correction follows the nearest 3D surface instead of a lateral disc', () => {
  const overlap = spherePrismOverlap({ x: 4900, y: 5000, z: 1000 }, 280, block);
  const distance = Math.hypot(100, 220);
  near(overlap.penetration, 280 - distance);
  normal(overlap, { x: -100 / distance, y: 0, z: 220 / distance });
  const centre = spherePrismOverlap({ x: 5250, y: 5000, z: 700 }, 280, block);
  near(centre.penetration, 360); normal(centre, { x: 0, y: 0, z: 1 });
});

test('generated stationary rotor endpoint graze is detected continuously', () => {
  const a = { x: 6000, y: 12000, z: 224 }, b = { x: 18000, y: 12000, z: 224 };
  const center = { x: 18410, y: 12140, z: 280 }, velocity = { x: 0, y: -280, z: 0 };
  const expected = (140 - Math.sqrt(434 ** 2 - 410 ** 2 - 56 ** 2)) / 280;
  const hit = sphereCastCapsule(center, velocity, 280, a, b, 154, 1);
  near(hit.time, expected); assert.ok(hit.time > 0.03 && hit.time < 0.04);
  const swapped = sphereCastCapsule(center, velocity, 280, b, a, 154, 1);
  near(swapped.time, expected); normal(swapped, hit.normal);
  assert.equal(sphereCastCapsule(center, velocity, 280, a, b, 154, 0.02), null);
  const overlap = sphereCapsuleOverlap({ x: 18410, y: 12000, z: 280 }, 280, a, b, 154);
  near(overlap.penetration, 434 - Math.hypot(410, 56));
});

test('capsule side, point-degenerate capsule and separating contact remain finite', () => {
  const a = { x: -1000, y: 0, z: 0 }, b = { x: 1000, y: 0, z: 0 };
  const side = sphereCastCapsule({ x: 0, y: 500, z: 0 }, { x: 0, y: -1000, z: 0 }, 100, a, b, 80, 1);
  near(side.time, 0.32); normal(side, { x: 0, y: 1, z: 0 });
  const point = sphereCastCapsule({ x: 500, y: 0, z: 0 }, { x: -1000, y: 0, z: 0 }, 100, zero, zero, 80, 1);
  near(point.time, 0.32); normal(point, { x: 1, y: 0, z: 0 });
  assert.equal(sphereCastCapsule({ x: 0, y: 180, z: 0 }, { x: 0, y: 100, z: 0 }, 100, a, b, 80, 1), null);
});

test('finite cylinders have real top, side and rounded rim contacts', () => {
  const cylinder = { x: 5000, y: 5000, radius: 360, baseElevation: 0, collisionHeight: 780 };
  const top = sphereCastCylinder({ x: 5000, y: 5000, z: 1080 }, { x: 0, y: 0, z: -100 }, 280, cylinder, 1);
  near(top.time, 0.2); normal(top, { x: 0, y: 0, z: 1 }); assert.equal(top.feature, 'top');
  const side = sphereCastCylinder({ x: 5700, y: 5000, z: 400 }, { x: -200, y: 0, z: 0 }, 280, cylinder, 1);
  near(side.time, 0.3); normal(side, { x: 1, y: 0, z: 0 });
  const rim = sphereCastCylinder({ x: 5660, y: 5000, z: 1040 }, { x: -200, y: 0, z: 0 }, 280, cylinder, 1);
  near(rim.time, (300 - Math.sqrt(280 ** 2 - 260 ** 2)) / 200, 1e-8);
  assert.equal(rim.feature, 'edge'); assert.ok(rim.normal.z > 0.92);
  assert.equal(sphereCastCylinder({ x: 5660, y: 5000, z: 1059 }, { x: -200, y: 0, z: 0 }, 280, cylinder, 1), null);
  const overlap = sphereCylinderOverlap({ x: 5460, y: 5000, z: 1000 }, 280, cylinder);
  normal(overlap, { x: 100 / Math.hypot(100, 220), y: 0, z: 220 / Math.hypot(100, 220) });
});

test('linear moving capsules use relative motion and do not skip deforming endpoints', () => {
  const a = { x: -1000, y: -500, z: 0 }, b = { x: 1000, y: -500, z: 0 };
  const translating = sphereCastMovingCapsule(zero, zero, 100, a, b, { x: 0, y: 1000, z: 0 }, { x: 0, y: 1000, z: 0 }, 80, 1);
  near(translating.time, 0.32); normal(translating, { x: 0, y: 1, z: 0 });
  const changing = sphereCastMovingCapsule(zero, zero, 100, a, b, { x: 0, y: 1000, z: 0 }, { x: 0, y: 500, z: 0 }, 80, 1);
  assert.ok(changing && changing.time > 0.4 && changing.time < 0.45);
  // Independent line-to-origin distance at the returned contact.
  const ay = -500 + 1000 * changing.time, by = -500 + 500 * changing.time;
  const lineDistance = Math.abs(-1000 * by - 1000 * ay) / Math.hypot(2000, by - ay);
  near(lineDistance, 180, 2e-7);
  assert.equal(sphereCastMovingCapsule(zero, zero, 100, a, b, { x: 0, y: -1000, z: 0 }, { x: 0, y: -500, z: 0 }, 80, 1), null);
});

test('boundary-time impacts are retained and separating surfaces cannot create repeated impacts', () => {
  const center = { x: 4520, y: 5000, z: 400 };
  const boundary = sphereCastPrism(center, { x: 200, y: 0, z: 0 }, 280, block, 1);
  near(boundary.time, 1);
  assert.equal(sphereCastPrism({ x: 4720, y: 5000, z: 400 }, { x: -200, y: 0, z: 0 }, 280, block, 1), null);
  assert.throws(() => sphereCastCapsule(zero, { x: NaN, y: 0, z: 0 }, 1, zero, zero, 1, 1), RangeError);
});

test('a deforming capsule can be touched, separated from, and entered again during one tick', () => {
  const radius = 280, machineRadius = 154, z = 56;
  const y = Math.sqrt((radius + machineRadius) ** 2 - z ** 2);
  const center = { x: 0, y, z }, velocity = { x: 360, y: 1, z: 0 };
  const hit = sphereCastMovingCapsule(center, velocity, radius,
    { x: -6000, y: 0, z: 0 }, { x: 6000, y: 0, z: 0 },
    { x: 0, y: -60, z: 0 }, { x: 0, y: 60, z: 0 }, machineRadius, 1);
  assert.ok(hit && hit.time > 0.2 && hit.time < 0.4, 'separating time-zero contact cannot hide the later impact');
  const slope = hit.time / 100;
  const distance = Math.hypot((y + hit.time - slope * 360 * hit.time) / Math.hypot(1, slope), z);
  near(distance, radius + machineRadius, 1e-7);
});
