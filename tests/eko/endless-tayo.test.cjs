'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const THREE = require('three');

let factory;
async function actor() {
  if (!factory) {
    const source = fs.readFileSync(path.resolve(__dirname, '../../public/eko-run/endless/tayo.js'), 'utf8');
    ({ createTayo: factory } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64')));
  }
  return factory(THREE);
}
const frame = (overrides = {}, extras = {}) => ({
  tick: 120, distance: 12, speed: 10, phase: 'running',
  player: { x: 0, y: 0, vy: 0, vx: 0, lane: 1, targetLane: 1,
    slideTicks: 0, grounded: true, hitTicks: 0, action: 'run', ...overrides }, ...extras
});
const deepFreeze = value => {
  if (value && typeof value === 'object') { Object.freeze(value); Object.values(value).forEach(deepFreeze); }
  return value;
};
function visibleStats(root) {
  let draws = 0, triangles = 0;
  root.traverseVisible(node => {
    if (!node.isMesh) return;
    draws += Array.isArray(node.material) ? Math.max(1, node.geometry.groups.length) : 1;
    triangles += (node.geometry.index ? node.geometry.index.count : node.geometry.attributes.position.count) / 3;
  });
  return { draws, triangles };
}

test('authored Tayo uses continuous weighted surfaces and a measured mobile geometry budget', async () => {
  const a = await actor();
  const skins = [];
  a.root.traverse(node => { if (node.isSkinnedMesh) skins.push(node); });
  assert.ok(skins.length >= 3, 'body, skin and accessories must share the actual articulated skeleton');
  assert.ok(skins[0].skeleton.bones.length >= 20);
  let blendedVertices = 0;
  for (const mesh of skins) {
    const weights = mesh.geometry.attributes.skinWeight;
    for (let i = 0; i < weights.count; i++) {
      const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
      assert.ok(Math.abs(sum - 1) < 1e-5, 'every surface vertex needs normalized skeletal weights');
      if (weights.getY(i) > 0) blendedVertices++;
    }
  }
  assert.ok(blendedVertices > 250, 'continuous cloth must deform across joints instead of stacked rigid limbs');
  a.update(frame(), 0, 0, { menu: true, reducedMotion: true });
  a.root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(a.root);
  assert.ok(bounds.max.y >= 1.75 && bounds.max.y <= 1.95, String(bounds.max.y));
  assert.ok(bounds.min.y >= -.035, String(bounds.min.y));
  assert.ok(a.metrics.provenance.includes('original'));
  for (const id of a.metrics.outfitIds) {
    a.setOutfit(id);
    const stats = visibleStats(a.root);
    assert.ok(stats.draws < 28, JSON.stringify(stats));
    assert.ok(stats.triangles < 12000, JSON.stringify(stats));
    assert.equal(a.metrics.drawCalls, stats.draws);
    assert.equal(a.metrics.triangles, stats.triangles);
  }
  a.dispose();
});

test('pose updates consume frozen snapshots and leave caller-owned root transforms intact', async () => {
  const a = await actor();
  a.root.position.set(1.7, .6, -2);
  a.root.rotation.y = .2;
  const f = deepFreeze(frame({ y: .6, vy: 4, grounded: false, action: 'jump' }));
  const serialized = JSON.stringify(f);
  a.update(f, 2, 1 / 60);
  assert.deepEqual(a.root.position.toArray(), [1.7, .6, -2]);
  assert.equal(a.root.rotation.y, .2);
  assert.equal(JSON.stringify(f), serialized);
  a.root.traverse(node => assert.ok(node.matrix.elements.every(Number.isFinite), node.name));
  a.dispose();
});

test('stance foot advances with world distance while remaining planted at ground level', async () => {
  const a = await actor();
  const stride = a.metrics.strideDistance;
  const pose = d => {
    a.update(frame({}, { distance: stride * 2 + d }), d, 1 / 60, { reducedMotion: true });
    a.root.updateMatrixWorld(true);
    return a.root.getObjectByName('left-ankle').getWorldPosition(new THREE.Vector3());
  };
  const p1 = pose(.15), p2 = pose(.30);
  assert.ok(Math.abs(p1.y - p2.y) < .015, `${p1.y}, ${p2.y}`);
  assert.ok(Math.abs((p2.z - p1.z) - .15) < .025, `${p2.z - p1.z}`);
  a.dispose();
});

test('running cadence remains readable at the actual 22m/s limit without phase jumps on acceleration', async () => {
  for (const speed of [12, 22, 25]) {
    const a = await actor();
    let cycles = 0, previous = 0;
    for (let tick = 0; tick <= 120; tick++) {
      a.update(frame({}, { tick, speed, distance: speed * tick / 60 }), tick / 60, 1 / 60);
      const phase = a.metrics.stridePhase;
      if (tick) cycles += (phase - previous + 1) % 1;
      previous = phase;
    }
    assert.ok(cycles / 2 >= 1.6 && cycles / 2 <= 2.5, `${speed}m/s produces ${cycles / 2} complete gait cycles/s`);
    a.dispose();
  }
  const a = await actor(), ankle = a.root.getObjectByName('left-ankle');
  a.update(frame({}, { tick: 0, distance: .10, speed: 12 }), 0, 1 / 60);
  const before = ankle.getWorldPosition(new THREE.Vector3());
  const phaseBefore = a.metrics.stridePhase;
  a.update(frame({}, { tick: 1, distance: .25, speed: 22 }), 1 / 60, 1 / 60);
  const after = ankle.getWorldPosition(new THREE.Vector3());
  assert.ok(a.metrics.stridePhase > phaseBefore && a.metrics.stridePhase - phaseBefore < .04);
  assert.ok(Math.abs(after.z - before.z - .15) < .012, 'speed changes cannot move an already planted foot');
  assert.ok(Math.abs(after.y - before.y) < .008);
  a.dispose();
});

test('a hard-speed lane lean does not pull the contact ankle above the road', async () => {
  const a = await actor();
  a.update(frame({ vx: 14, targetLane: 2 }, { tick: 1, distance: .01, speed: 25 }), 1 / 60, 1 / 60);
  const foot = a.root.getObjectByName('left-ankle').getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(foot.y - .10) < .008, `contact ankle lifted to ${foot.y}`);
  a.dispose();
});

test('slide exits rise over 100ms with a planted lead foot and slide-to-jump responds immediately', async () => {
  const a = await actor(), pelvis = a.root.getObjectByName('pelvis');
  a.update(frame({ slideTicks: 20, action: 'slide' }, { tick: 1, distance: 0, speed: 12 }), 0, 1 / 60);
  const slideY = pelvis.position.y;
  a.update(frame({}, { tick: 2, distance: .2, speed: 12 }), 1 / 60, 1 / 60);
  assert.ok(pelvis.position.y > slideY && pelvis.position.y < .55, `${pelvis.position.y}: release must blend, not pop upright`);
  const foot1 = a.root.getObjectByName('left-ankle').getWorldPosition(new THREE.Vector3());
  a.update(frame({}, { tick: 3, distance: .4, speed: 12 }), 2 / 60, 1 / 60);
  const foot2 = a.root.getObjectByName('left-ankle').getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(foot2.z - foot1.z - .2) < .015, 'lead foot stays against the road through slide recovery');
  assert.ok(Math.abs(foot2.y - foot1.y) < .012);
  for (let tick = 4; tick <= 9; tick++) a.update(frame({}, { tick, distance: (tick - 1) * .2, speed: 12 }), tick / 60, 1 / 60);
  assert.ok(pelvis.position.y > .8, 'slide recovery reaches the running posture within 120ms');
  a.update(frame({ slideTicks: 20, action: 'slide' }, { tick: 10, distance: 2, speed: 12 }), .2, 1 / 60);
  a.update(frame({ grounded: false, y: .08, vy: 8.8, slideTicks: 0, action: 'jump' }, { tick: 11, distance: 2.2, speed: 12 }), .216, 1 / 60);
  assert.equal(a.metrics.state, 'ascent');
  assert.ok(pelvis.position.y > slideY + .1, 'a new jump immediately releases the slide fold');
  assert.deepEqual(a.metrics.footContacts, [false, false]);
  a.dispose();
});

test('slide, airborne, lane lean and reduced motion retain semantic pose differences', async () => {
  const a = await actor();
  const pelvis = a.root.getObjectByName('pelvis');
  a.update(frame(), 1, 1 / 60);
  const runHeight = pelvis.position.y;
  a.update(frame({ slideTicks: 30, action: 'slide' }), 1.1, 1 / 60);
  assert.ok(pelvis.position.y < runHeight - .28, 'slide posture reacts on its first presentation frame');
  a.update(frame({ y: 1, vy: 2, grounded: false, action: 'jump' }), 1.2, 1 / 60);
  assert.ok(pelvis.position.y > .8);
  a.update(frame({ vx: 5, lane: 1, targetLane: 2 }), 1.3, 1 / 60);
  assert.ok(pelvis.rotation.z < -.025, 'upper body leans toward the commanded lane');
  a.update(frame({ slideTicks: 30, action: 'slide' }), 1.4, 1 / 60, { reducedMotion: true });
  assert.ok(pelvis.position.y < .6, 'reduced motion preserves slide silhouette');
  a.dispose();
});

test('the folded slide leg and all visible clothing remain above the road', async () => {
  const a = await actor(), v = new THREE.Vector3();
  a.update(frame({ slideTicks: 30, action: 'slide' }), 1, 1 / 60);
  a.root.updateMatrixWorld(true);
  for (const id of a.metrics.outfitIds) {
    a.setOutfit(id);
    a.root.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, v); v.applyMatrix4(mesh.matrixWorld);
        assert.ok(v.y >= -.002, `${id}: ${mesh.name} vertex ${i} at ${v.y}`);
        assert.ok(v.y <= 1.02, `${id}: slide silhouette must clear the 1.10m canopy, ${mesh.name} at ${v.y}`);
      }
    });
  }
  a.dispose();
});

test('all original outfit identifiers stay compatible and teardown releases owned resources once', async () => {
  const a = await actor();
  assert.deepEqual(a.metrics.outfitIds, [
    'lagos-streetwear', 'yoruba-agbada-fila', 'igbo-isi-agu-red-cap', 'hausa-baban-riga-cap'
  ]);
  const geometries = new Set(), materials = new Set();
  a.root.traverse(node => {
    if (!node.isMesh) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material);
  });
  let geometryDisposals = 0, materialDisposals = 0;
  for (const geo of geometries) geo.addEventListener('dispose', () => geometryDisposals++);
  for (const material of materials) material.addEventListener('dispose', () => materialDisposals++);
  a.setOutfit('street');
  assert.equal(a.metrics.activeOutfit, 'lagos-streetwear');
  assert.equal(a.setOutfit('unrecognized-costume'), false);
  a.dispose(); a.dispose();
  assert.equal(geometryDisposals, geometries.size);
  assert.equal(materialDisposals, materials.size);
});
