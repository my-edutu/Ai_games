'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
test('ordinary turns follow the interpolated neck without snapping or mutating snapshots', async () => {
  const {buildMotion} = await import('../../public/snake-stream/motion.mjs');
  const snap = (cells, movementStep) => Object.freeze({width:10,height:6,runToken:'same',movementStep,snake:Object.freeze(cells.map(cell=>Object.freeze({cell})))});
  const previous = snap([22,21,20], 1);
  const current = snap([32,22,21], 2);
  const before = JSON.stringify([previous,current]);
  for (const alpha of [0,.25,.5,.75,1]) {
    const pose = buildMotion(current,previous,alpha);
    const length = Math.hypot(1-alpha,alpha);
    assert.ok(Math.abs(pose.direction.x-(1-alpha)/length)<1e-8);
    assert.ok(Math.abs(pose.direction.z-alpha/length)<1e-8);
  }
  assert.equal(JSON.stringify([previous,current]),before);
});
