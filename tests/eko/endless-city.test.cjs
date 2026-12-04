const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const THREE = require('three');

let modulePromise;
function loadCity() {
  modulePromise ||= fs.readFile(path.join(__dirname, '../../public/eko-run/endless/city.js'), 'utf8')
    .then((source) => import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`));
  return modulePromise;
}

const snapshot = (distance) => Object.freeze({
  distance,
  district: Object.freeze({ index: Math.floor(distance / 350) % 6 }),
});

test('all six practice origins render the selected district and retain it through progression and quality changes', async () => {
  const { createCity } = await loadCity();
  const scene = new THREE.Scene();
  const city = createCity(THREE, { scene });
  const names = ['yaba', 'balogun', 'marina', 'oshodi', 'victoria', 'bridge'];
  for (let origin = 0; origin < 6; origin++) {
    city.update({ distance: 0, district: { index: origin }, visualCondition: 'night' }, 0, 0);
    assert.equal(city.metrics().district, names[origin]);
    assert.equal(city.metrics().districtOrigin, origin);
    const near = scene.getObjectByName(`city-segment:0:${names[origin]}`);
    assert.ok(near, `practice ${names[origin]} must rebuild the actual near scenery`);
    for (const quality of ['low', 'high', 'balanced']) {
      city.setQuality(quality);
      assert.equal(city.metrics().district, names[origin]);
      assert.equal(city.metrics().districtOrigin, origin);
      assert.equal(city.metrics().condition, 'night');
    }
    city.update({ distance: 365, district: { index: (origin + 1) % 6 } }, 21, 0);
    assert.equal(city.metrics().district, names[(origin + 1) % 6]);
    assert.equal(city.metrics().districtOrigin, origin);
    assert.ok(scene.getObjectByName(`city-segment:12:${names[(origin + 1) % 6]}`));
  }
  city.dispose();
});

test('city streaming stays bounded through districts, reset, quality changes and large distance', async () => {
  const { createCity } = await loadCity();
  const scene = new THREE.Scene();
  const unrelated = new THREE.Group();
  scene.add(unrelated);
  const city = createCity(THREE, { scene });
  for (const distance of [0, 31.9, 32, 350, 701, 1049, 1750, 2099, 99999, 1000000, 0]) {
    city.update(snapshot(distance), distance / 18, 1 / 60);
    const m = city.metrics();
    assert.equal(m.segments, 7);
    assert.ok(m.frontDistance >= 160, JSON.stringify(m));
    assert.ok(m.drawCallsEstimate <= 35, JSON.stringify(m));
    assert.ok(m.triangles < 70000, JSON.stringify(m));
    assert.ok(m.geometryBytes < 12 * 1024 * 1024, JSON.stringify(m));
  }
  for (const quality of ['low', 'high', 'balanced', 'low', 'balanced']) {
    city.setQuality(quality);
    city.update(snapshot(352), 20, 1 / 60);
    assert.equal(city.metrics().quality, quality);
    assert.equal(city.metrics().segments, 7);
  }
  city.dispose();
  city.dispose();
  assert.equal(city.metrics().disposed, true);
  assert.deepEqual(scene.children, [unrelated]);
});

test('presentation leaves immutable snapshots unchanged and all buffers finite', async () => {
  const { createCity } = await loadCity();
  const scene = new THREE.Scene();
  const city = createCity(THREE, { scene });
  const state = snapshot(742.25);
  const before = JSON.stringify(state);
  city.update(state, 51.3, 1 / 60);
  assert.equal(JSON.stringify(state), before);
  scene.traverse((object) => {
    if (!object.geometry) return;
    for (const attribute of Object.values(object.geometry.attributes)) {
      for (const value of attribute.array) assert.ok(Number.isFinite(value));
    }
  });
  city.dispose();
});

test('Marina water stays seaward of the quay and leaves land beneath the buildings', async () => {
  const { createCity } = await loadCity();
  const scene = new THREE.Scene();
  const city = createCity(THREE, { scene });
  city.update({ distance: 0, district: { index: 2 } }, 0, 0);
  let waterVertices = 0;
  scene.traverse((object) => {
    if (!object.name.startsWith('city-solid:')) return;
    const position = object.geometry.attributes.position;
    const surface = object.geometry.attributes.citySurface;
    for (let i = 0; i < surface.count; i++) {
      if (surface.getX(i) !== 2) continue;
      waterVertices++;
      assert.ok(position.getX(i) < -7.29, `water enters Marina land at x=${position.getX(i)}`);
      assert.ok(position.getY(i) < 0, 'water stays below the quay top');
    }
  });
  assert.ok(waterVertices > 0, 'the waterfront must retain an actual water surface');
  city.dispose();
});

test('static dressing keeps the eight-metre decision corridor clear at character height', async () => {
  const { createCity } = await loadCity();
  const scene = new THREE.Scene();
  const city = createCity(THREE, { scene });
  for (const distance of [0, 350, 700, 1050, 1400, 1750, 1960]) {
    city.update(snapshot(distance), 4, 1 / 60);
    scene.traverse((object) => {
      if (!object.name.startsWith('city-solid:')) return;
      const p = object.geometry.attributes.position.array;
      const indices = object.geometry.index.array;
      for (let i = 0; i < indices.length; i += 3) {
        const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
        const minX = Math.min(p[a], p[b], p[c]);
        const maxX = Math.max(p[a], p[b], p[c]);
        const minY = Math.min(p[a + 1], p[b + 1], p[c + 1]);
        const maxY = Math.max(p[a + 1], p[b + 1], p[c + 1]);
        assert.ok(!(minX < 3.99 && maxX > -3.99 && maxY > 0.15 && minY < 4.25),
          `${object.name} obscures lane with bounds x=[${minX},${maxX}],y=[${minY},${maxY}]`);
      }
    });
  }
  city.dispose();
});

test('same observation reconstructs the same static city independently of update history', async () => {
  const { createCity } = await loadCity();
  const a = new THREE.Scene();
  const b = new THREE.Scene();
  const first = createCity(THREE, { scene: a });
  const second = createCity(THREE, { scene: b });
  for (let distance = 0; distance < 740; distance += 37) first.update(snapshot(distance), 2, 0.01);
  first.update(snapshot(740), 40, 1 / 60);
  second.update(snapshot(740), 40, 1 / 60);
  function fingerprint(scene) {
    const rows = [];
    scene.traverse((object) => {
      if (!object.name.startsWith('city-solid:')) return;
      const array = object.geometry.attributes.position.array;
      let sum = 0;
      for (let i = 0; i < array.length; i++) sum += array[i] * ((i % 17) + 1);
      rows.push([object.name, array.length, sum]);
    });
    return rows.sort((x, y) => x[0].localeCompare(y[0]));
  }
  assert.deepEqual(fingerprint(a), fingerprint(b));
  first.dispose();
  second.dispose();
});
