'use strict';
// Exercise the production camera scorer against geometric foreground cases.
// These tests establish projection correctness, not a rendered quality verdict.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const sourcePath = process.env.TINY_KINGDOM_SOURCE ||
  path.join(__dirname, '../public/tiny-kingdom/index.html');
const source = fs.readFileSync(sourcePath, 'utf8');
const start = source.indexOf('function marketCourierPostSightline(');
assert.ok(start >= 0, 'Production market post scorer must exist');
const end = source.indexOf('\n/* W67', start);
assert.ok(end > start, 'Production market post scorer boundary must exist');
const scorer = source.slice(start, end);

function assess(posts, eye, target, lens = { tanHorizontal: 0.5, tanVertical: 0.8 }) {
  // Original fixed roadside lamps are beyond these small test scenes.
  const original = JSON.stringify({ posts, eye, target, lens });
  const context = vm.createContext({
    terrain: () => 0,
    physicalCameraProjection: () => lens,
    physicalMarketUprights: () => posts,
    physicalReceivingHallPosts: () => []
  });
  vm.runInContext(scorer, context, { timeout: 1000 });
  const result = context.marketCourierPostSightline(eye, target);
  assert.equal(JSON.stringify({ posts, eye, target, lens }), original,
    'Scoring a camera must not move its subject or physical posts');
  for (const key of ['centerCover', 'workerCoreCover', 'workerFaceCover']) {
    assert.ok(Number.isFinite(result[key]) && result[key] >= 0 && result[key] <= 1,
      key + ' must remain a bounded finite fraction');
  }
  return result;
}

test('a tall foreground post remains visible when both endpoints are clipped', () => {
  // Looking down at a nearby worker: the bottom lies beyond the worker's
  // depth plane and the top lies behind the near plane. The middle crosses
  // the camera-to-worker ray at y=1.6m and must still obstruct it.
  const view = assess([{ x: 0, z: 0.35, height: 2.7, width: 0.145 }],
    [0, 2.3, 0], [0, 0.9, 0.7]);
  assert.equal(view.postsInFrame, 1);
  assert.ok(view.workerCoreCover > 0.5, 'Actual intervening timber covers the worker');
  assert.ok(view.workerFaceCover > 0, 'Actual intervening timber covers the face');
});

test('clipping one endpoint retains the rest of the foreground post', () => {
  const view = assess([{ x: 0, z: 0.35, height: 1.8, width: 0.145 }],
    [0, 2.3, 0], [0, 0.9, 0.7]);
  assert.equal(view.postsInFrame, 1);
  assert.ok(view.workerCoreCover > 0.7,
    'The visible middle cannot collapse to a small circle at the top endpoint');
});

test('post thickness crossing either clipping plane is still projected', () => {
  for (const z of [0.12, 2.89]) {
    const view = assess([{ x: 0, z, height: 2.0, width: 0.2 }],
      [0, 1, 0], [0, 1, 3]);
    assert.equal(view.postsInFrame, 1, 'Visible timber thickness at depth ' + z);
    assert.ok(view.workerCoreCover > 0);
  }
});

test('out-of-frame, behind-camera and wholly behind-worker posts stay excluded', () => {
  for (const post of [
    { x: 3, z: 0.35, height: 2.7, width: 0.145 },
    { x: 0, z: -1, height: 2.7, width: 0.145 },
    { x: 0, z: 6, height: 2.7, width: 0.145 }
  ]) {
    const view = assess([post], [0, 1, 0], [0, 1, 3]);
    assert.equal(view.postsInFrame, 0, JSON.stringify(post));
    assert.equal(view.workerCoreCover, 0);
    assert.equal(view.workerFaceCover, 0);
    assert.equal(view.nearestPostMetres, null);
  }
  // A near-plane-straddling box to the side must not become full-frame cover.
  const side = assess([{ x: 3, z: 0.35, height: 2.7, width: 0.145 }],
    [0, 2.3, 0], [0, 0.9, 0.7]);
  assert.equal(side.postsInFrame, 0);
});

test('the same foreground timber is detected across portrait and landscape lenses', () => {
  for (const tanHorizontal of [0.44, 0.9, 1.3]) {
    const view = assess([{ x: 0, z: 1, height: 2.7, width: 0.145 }],
      [0, 2.3, 0], [0, 0.9, 2], { tanHorizontal, tanVertical: 0.8 });
    assert.equal(view.postsInFrame, 1);
    assert.ok(view.workerCoreCover > 0);
  }
});

test('every direct foreground ray intersection survives the clipped bound', () => {
  // Independent construction: put a real post on the eye-to-worker segment.
  // Sweep eye heights, pitch and distances without reusing projection math.
  let cases = 0;
  for (const eyeY of [0.7, 1.3, 2.3, 3.8])
    for (const targetY of [0.5, 0.9, 1.3])
      for (const distanceZ of [0.7, 2, 5])
        for (const fraction of [0.25, 0.5, 0.75]) {
          const crossingY = eyeY + (targetY - eyeY) * fraction;
          const post = { x: 0, z: distanceZ * fraction,
            height: crossingY + 0.8, width: 0.145 };
          const view = assess([post], [0, eyeY, 0], [0, targetY, distanceZ]);
          assert.equal(view.postsInFrame, 1,
            JSON.stringify({ eyeY, targetY, distanceZ, fraction }));
          assert.ok(view.workerCoreCover > 0);
          cases++;
        }
  assert.equal(cases, 108);
});
