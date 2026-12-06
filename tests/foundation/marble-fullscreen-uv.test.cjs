'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadThreePresentation, arenaFixture, productionFunction, disposeMaterials } = require('./helpers/marble-three.cjs');

// The retired raw-WebGL sky/FXAA fullscreen triangle no longer exists. Three
// renders directly. Preserve full-viewport coordinate and surface-UV contracts;
// native compositor coverage and antialiasing quality are still browser gates.
for (const [width, height] of [[1920,1080], [1280,720], [390,844]]) {
  test('actual perspective/overlay projection spans the CSS viewport ' + width + 'x' + height, async () => {
    const { THREE } = await loadThreePresentation();
    const camera = new THREE.PerspectiveCamera(42, width / height, .05, 600);
    camera.position.set(8, 6, 14); camera.lookAt(0, 1, 0); camera.updateMatrixWorld(true);
    const matrix = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).toArray();
    const project = productionFunction('projectWithWebglMatrix', { width, height }, 'identity-overlay.js');
    for (const [u,v] of [[0,0], [1,0], [0,1], [1,1], [.5,.5], [.25,.75]]) {
      const point = new THREE.Vector3(u * 2 - 1, 1 - v * 2, .5).unproject(camera);
      const pixel = project(point.toArray(), matrix);
      assert.ok(pixel);
      assert.ok(Math.abs(pixel.x - u * width) < 1e-7);
      assert.ok(Math.abs(pixel.y - v * height) < 1e-7);
    }
    const behind = camera.position.clone().add(new THREE.Vector3(0, 0, 2).applyQuaternion(camera.quaternion));
    assert.equal(project(behind.toArray(), matrix), null, 'no labels behind the camera');
  });
}

test('actual split floor meshes keep 2.4m world UVs across pit cuts and sloped surface seams', async () => {
  const { THREE, art } = await loadThreePresentation();
  const arena = arenaFixture({
    surfaces: [
      { id: 'lower', x: 0, y: 0, width: 12000, height: 24000, baseElevation: 1000, slopeXPermille: 75, slopeYPermille: 45, active: true },
      { id: 'upper', x: 0, y: 24000, width: 12000, height: 24000, baseElevation: 2080, slopeXPermille: 75, slopeYPermille: 45, active: true },
    ], hazards: [{ id: 'pit', kind: 'pit', x: 4200, y: 22000, width: 3600, height: 4000 }],
  });
  const palette = art.materials(), course = art.buildCourse(arena, palette), seam = new Map();
  let shared = 0;
  for (const mesh of course.surfaces.values()) {
    const position = mesh.geometry.attributes.position, uv = mesh.geometry.attributes.uv;
    assert.equal(position.count, uv.count);
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) / art.SCALE + arena.width / 2;
      const y = position.getZ(i) / art.SCALE + arena.height / 2;
      assert.ok(Math.abs(uv.getX(i) - x / 2400) < 1e-5);
      assert.ok(Math.abs(uv.getY(i) - y / 2400) < 1e-5);
      const key = x.toFixed(2) + ':' + y.toFixed(2);
      if (seam.has(key)) {
        const old = seam.get(key);
        assert.ok(Math.abs(old[0] - uv.getX(i)) < 1e-6 && Math.abs(old[1] - uv.getY(i)) < 1e-6);
        shared++;
      } else seam.set(key, [uv.getX(i), uv.getY(i)]);
    }
    assert.equal(mesh.material.map.wrapS, THREE.RepeatWrapping);
    assert.equal(mesh.material.map.wrapT, THREE.RepeatWrapping);
  }
  assert.ok(shared > 0, 'fixture exercises shared positions across emitted pieces');
  art.disposeGroup(course.group); disposeMaterials(palette);
});

test('floor UV module size stays constant when the authority changes course dimensions', async () => {
  const { art } = await loadThreePresentation();
  const palette = art.materials();
  for (const [width, height] of [[6000, 24000], [12000,48000], [24000,96000]]) {
    const arena = arenaFixture({ width, height, surfaces: [{ id: 'deck', x: 0, y: 0,
      width, height, baseElevation: 0, slopeXPermille: 0, slopeYPermille: 0 }] });
    const course = art.buildCourse(arena, palette), uv = course.surfaces.get('deck').geometry.attributes.uv;
    const u = [], v = []; for (let i = 0; i < uv.count; i++) { u.push(uv.getX(i)); v.push(uv.getY(i)); }
    assert.ok(Math.abs(Math.max(...u) - Math.min(...u) - width / 2400) < 1e-5);
    assert.ok(Math.abs(Math.max(...v) - Math.min(...v) - height / 2400) < 1e-5);
    art.disposeGroup(course.group);
  }
  disposeMaterials(palette);
});
