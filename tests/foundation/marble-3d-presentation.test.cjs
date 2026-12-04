'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadThreePresentation, arenaFixture, marbleFixture, snapshotFixture, deepFreeze,
  cameraForPose, identityHarness, productionFunction, disposeMaterials } = require('./helpers/marble-three.cjs');

test('actual Three modules load; absent WebGL fails closed without claiming a completed frame', async () => {
  const { THREE, art, director, bootstrap } = await loadThreePresentation();
  assert.equal(THREE.REVISION, '186');
  for (const name of ['buildCourse', 'makeMarble', 'configureMarbleQuality', 'disposeGroup']) assert.equal(typeof art[name], 'function');
  assert.equal(typeof director.planBroadcastCamera, 'function');
  assert.equal(bootstrap.shell.dataset.renderer, 'unavailable');
  assert.equal(bootstrap.shell.classList.contains('webgl-ready'), false);
  assert.ok(bootstrap.initializationErrors.some(error => /creating WebGL context/.test(error)));
});

test('world conversion and sphere dimensions preserve public coordinates and radius', async () => {
  const { THREE, art } = await loadThreePresentation();
  const arena = arenaFixture(), marble = deepFreeze(marbleFixture(0, { radius: 310 }));
  assert.deepEqual(art.world(arena, 9000, 11000, 2450).toArray(), [3, 2.45, -13]);
  const group = art.makeMarble(marble, 'balanced');
  const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
  for (const dimension of size) assert.ok(Math.abs(dimension - .620) < 1e-6);
  assert.ok(group.userData.body.material.isMeshPhysicalMaterial);
  assert.equal(group.userData.body.name, 'rolling-body');
  art.disposeGroup(group);
});

test('production interpolation preserves immutable snapshots and rejects teleport blending', async () => {
  const { THREE } = await loadThreePresentation();
  const before = marbleFixture(0, { x: 3000, y: 31000, elevation: 1000 });
  const after = marbleFixture(0, { x: 3400, y: 30000, elevation: 1400 });
  const bindings = { THREE, latest: deepFreeze(snapshotFixture({ marbles: [after] })),
    previous: deepFreeze(snapshotFixture({ marbles: [before] })), receivedAt: 200, interval: 100 };
  const interpolate = productionFunction('interpolated', bindings);
  const mid = interpolate(250)[0];
  assert.equal(mid.x, 3200); assert.equal(mid.y, 30500); assert.equal(mid.elevation, 1200);
  assert.equal(interpolate(150)[0].x, before.x); assert.equal(interpolate(500)[0].x, after.x);
  bindings.latest = deepFreeze(snapshotFixture({ marbles: [{ ...after, x: 11000 }] }));
  assert.strictEqual(interpolate(250)[0], bindings.latest.marbles[0], 'large discontinuity uses the new public body');
  bindings.latest = deepFreeze(snapshotFixture({ marbles: [{ ...after, status: 'eliminated' }] }));
  assert.strictEqual(interpolate(250)[0], bindings.latest.marbles[0], 'eliminated bodies are not fabricated between states');
  assert.equal(before.x, 3000); assert.equal(after.x, 3400);
});

test('production machine update places exact published sweeper and rotor geometry', async () => {
  const { THREE, art } = await loadThreePresentation();
  const sweeper = { id: 'sweeper', x: 3200, y: 19000, width: 2400, height: 400,
    baseElevation: 1500, collisionHeight: 720, axis: 'x', amplitude: 800, periodTicks: 180, phaseTicks: 0 };
  const rotor = { id: 'rotor', x: 6000, y: 16000, ax: 4300, ay: 15100, bx: 7700, by: 16900,
    centerElevation: 2200, radius: 190, halfLength: 1924, periodTicks: 180 };
  const snapshot = deepFreeze(snapshotFixture({ arena: arenaFixture({ sweepers: [sweeper], rotors: [rotor] }) }));
  const palette = art.materials(), course = art.buildCourse(snapshot.arena, palette);
  const bindings = { THREE, latest: snapshot, previous: null, course, receivedAt: 0, interval: 100,
    world: art.world, supportHeight: art.supportHeight, SCALE: art.SCALE };
  bindings.triangle = productionFunction('triangle', bindings);
  productionFunction('updateMachines', bindings)(100);
  const sweeperMesh = course.dynamic.get(sweeper.id);
  assert.deepEqual(sweeperMesh.position.toArray(), art.world(snapshot.arena, 4400, 19200, 1860).toArray());
  assert.deepEqual(sweeperMesh.scale.toArray(), [2.4, .72, .4]);
  const assembly = course.dynamic.get(rotor.id), bar = assembly.getObjectByName('capsule-bar');
  const a = art.world(snapshot.arena, rotor.ax, rotor.ay, rotor.centerElevation);
  const b = art.world(snapshot.arena, rotor.bx, rotor.by, rotor.centerElevation);
  assert.deepEqual(assembly.getObjectByName('cap-a').position.toArray(), a.toArray());
  assert.deepEqual(assembly.getObjectByName('cap-b').position.toArray(), b.toArray());
  assert.ok(Math.abs(bar.scale.y - a.distanceTo(b)) < 1e-10);
  const aligned = new THREE.Vector3(0, 1, 0).applyQuaternion(bar.quaternion);
  assert.ok(aligned.distanceTo(b.clone().sub(a).normalize()) < 1e-10);
  assert.equal(assembly.children.length, 3, 'capsule only; no invented solid pivot');
  art.disposeGroup(course.group); disposeMaterials(palette);
});

test('factory and planner accept frozen public data without authority writes', async () => {
  const { art, director } = await loadThreePresentation();
  const snapshot = deepFreeze(snapshotFixture()), before = JSON.stringify(snapshot);
  const palette = art.materials(), course = art.buildCourse(snapshot.arena, palette);
  const mesh = art.makeMarble(snapshot.marbles[0]);
  director.planBroadcastCamera(snapshot, snapshot.marbles, director.createCameraMemory(), { favouriteId: 3 });
  art.refreshMarbleAppearance(mesh, snapshot.marbles[0]);
  assert.equal(JSON.stringify(snapshot), before);
  art.disposeGroup(mesh); art.disposeGroup(course.group); disposeMaterials(palette);
});

test('production camera smoothing has the same fixed-pose result at 60Hz and 120Hz', async () => {
  const { THREE, art, director } = await loadThreePresentation();
  const snapshot = deepFreeze(snapshotFixture({ marbles: [marbleFixture(0), marbleFixture(1)] }));
  const run = frequency => {
    const camera = new THREE.PerspectiveCamera(39, 16 / 9, .05, 600);
    camera.position.set(20, 15, 30);
    const bindings = { THREE, latest: snapshot, camera, cameraMemory: director.createCameraMemory(),
      planBroadcastCamera: director.planBroadcastCamera, window: { marbleFavouriteId: null, dispatchEvent() {} },
      wasReplay: false, reduced: { matches: false }, shot: 'duel', shotStarted: 0, cameraReady: true,
      previousTarget: new THREE.Vector3(), sun: new THREE.DirectionalLight(), shell: { dataset: {} },
      world: art.world, cameraFocusIds: [] };
    const direct = productionFunction('directCamera', bindings);
    for (let i = 0; i < frequency; i++) direct(snapshot.marbles, 2000 + i * 1000 / frequency, 1 / frequency);
    return { position: camera.position, target: bindings.previousTarget };
  };
  const a = run(60), b = run(120);
  assert.ok(a.position.distanceTo(b.position) < 1e-10);
  assert.ok(a.target.distanceTo(b.target) < 1e-10);
});

for (const dpr of [1, 2, 3]) {
  test('identity uses the actual Three projection and displayed sphere top at DPR ' + dpr, async () => {
    const { THREE, art, director } = await loadThreePresentation();
    const snapshot = deepFreeze(snapshotFixture({ marbles: [marbleFixture(0)] }));
    const displayed = { ...snapshot.marbles[0], x: snapshot.marbles[0].x + 170, elevation: 1220 };
    const pose = director.planBroadcastCamera(snapshot, [displayed], director.createCameraMemory());
    const camera = cameraForPose(THREE, pose), vp = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const frame = { snapshot, marbles: [displayed], arenaId: snapshot.arena.id,
      viewProjection: vp.toArray(), renderedAt: 100, cameraFocusIds: [displayed.id] };
    const h = identityHarness(frame, { dpr });
    const text = h.draw(1600).find(item => item.text === String(displayed.number));
    const point = art.world(snapshot.arena, displayed.x, displayed.y, displayed.elevation + displayed.radius * 2).project(camera);
    assert.ok(text, 'the real overlay emits the public identity');
    assert.ok(Math.abs(text.x - (point.x * .5 + .5) * 1280) < 1e-8);
    assert.ok(Math.abs(text.y - ((.5 - point.y * .5) * 720 - 28 + .5)) < 1e-8);
    assert.equal(h.shell.dataset.identityTick, String(snapshot.tick));
    assert.equal(h.canvas.width, 1280 * Math.min(dpr, 2));
  });
}
