import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createGame} from '../dist/simulation.js';
import {createVegetationPass, decodeVegetationMesh, generateVegetationSites, isVegetationSiteClear} from '../web/vegetation-pass.js';

test('seeded understory and tree placements protect the city access routes and authority', () => {
  const layouts = new Set();
  for (const seed of [1, 42, 2026, 538119]) {
    const game = createGame({seed, survivorCount: 2, zombieCount: 3});
    const original = JSON.stringify(game);
    const points = generateVegetationSites(game);
    assert.deepEqual(generateVegetationSites(game), points);
    assert.equal(JSON.stringify(game), original);
    assert.ok(points.length >= 90 && points.length <= 420, String(points.length));
    const trees = points.filter(point => point.species === 'tree');
    assert.ok(trees.length >= 8 && trees.length <= 30, String(trees.length));
    for (const p of points) assert.ok(isVegetationSiteClear(game, p.x, p.z, p.clearance));
    assert.ok(points.every(p => p.scale > 0 && Number.isFinite(p.yaw)));
    layouts.add(JSON.stringify(points.slice(0, 6)));
    const building = game.buildings.find(b => b.kind !== 'safehouse');
    assert.equal(isVegetationSiteClear(game, building.x, building.y + building.h / 2 + .9, .30), false);
    assert.equal(isVegetationSiteClear(game, 3, -8, .2), false);
    const cache = {...game, stagedSupplies: [{x: -30.25, y: 4.5, kind: 'food', amount: 3}]};
    assert.equal(isVegetationSiteClear(cache, -30.25, 4.5, .2), false);
  }
  assert.equal(layouts.size, 4);
});

test('the bundled scans contain indexed, progressively reduced meshes and alpha atlases', async () => {
  const base = new URL('../web/assets/vegetation/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', base)));
  assert.equal(manifest.version, 1);
  assert.deepEqual([...new Set(manifest.models.map(m => m.kind))].sort(), ['fern', 'shrub', 'tree']);
  for (const model of manifest.models) {
    let previous = Infinity;
    for (const lod of ['near', 'mid', 'far']) {
      const source = await readFile(new URL(model.lods[lod], base));
      const mesh = decodeVegetationMesh(source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength));
      assert.ok(mesh.triangles > 0 && mesh.triangles < previous, model.id + '/' + lod);
      assert.ok(mesh.vertexCount < 65535 && mesh.extent[1] > .10);
      assert.ok(mesh.indices.every(i => i < mesh.vertexCount));
      previous = mesh.triangles;
    }
  }
  for (const atlas of manifest.atlases) {
    assert.ok(atlas.transparentFraction > .07 && atlas.transparentFraction < .98);
    for (const file of [atlas.color, atlas.surface]) {
      const image = await readFile(new URL(file, base));
      assert.equal(image.toString('ascii', 0, 4), 'RIFF');
      assert.equal(image.toString('ascii', 8, 12), 'WEBP');
    }
  }
  assert.throws(() => decodeVegetationMesh(new ArrayBuffer(8)), /header/);
  assert.equal(typeof createVegetationPass, 'function');
});

test('the tree trunk stays closed above the planting plane at all three distances', async () => {
  const root = new URL('../web/assets/vegetation/', import.meta.url);
  for (const lod of ['near', 'mid', 'far']) {
    const file = await readFile(new URL('tree-' + lod + '.vgt', root));
    const mesh = decodeVegetationMesh(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
    const view = new DataView(mesh.vertices.buffer, mesh.vertices.byteOffset, mesh.vertices.byteLength);
    const key = i => [0, 2, 4].map(offset => view.getUint16(i * 16 + offset, true)).join(',');
    const above = i => mesh.minimum[1] + mesh.extent[1] * view.getUint16(i * 16 + 2, true) / 65535 > .002;
    const edges = new Map();
    for (let f = 0; f < mesh.indices.length; f += 3) {
      const face = mesh.indices.subarray(f, f + 3);
      if (mesh.vertices[face[0] * 16 + 9] !== 0) continue;
      for (let i = 0; i < 3; i++) {
        const a = face[i], b = face[(i + 1) % 3];
        if (!above(a) || !above(b)) continue;
        const edge = [key(a), key(b)].sort().join('|');
        edges.set(edge, (edges.get(edge) ?? 0) + 1);
      }
    }
    assert.ok(edges.size > 50);
    assert.equal([...edges.values()].filter(count => count === 1).length, 0, lod);
  }
});

function recordingContext() {
  let next = 1, current = 0;
  const calls = [], enabled = new Set(), flags = new Map(), constants = new Map();
  const gl = new Proxy({}, {
    get(target, key) {
      if (typeof key !== 'string') return target[key];
      if (/^[A-Z0-9_]+$/.test(key)) {
        if (!constants.has(key)) constants.set(key, next++);
        return constants.get(key);
      }
      if (key === 'getParameter') return name => name === gl.CURRENT_PROGRAM ? current : flags.get(name) ?? 0;
      if (key === 'getUniformLocation') return (_, name) => name;
      if (key === 'getShaderParameter' || key === 'getProgramParameter') return () => true;
      if (key === 'isEnabled') return cap => enabled.has(cap);
      return (...args) => {
        calls.push([key, ...args]);
        if (key.startsWith('create')) return {type: key, id: next++};
        if (key === 'useProgram') current = args[0];
        if (key === 'pixelStorei') flags.set(args[0], args[1]);
        if (key === 'enable') enabled.add(args[0]);
        if (key === 'disable') enabled.delete(args[0]);
      };
    },
  });
  return {gl, calls};
}
const fixture = new URL('../web/assets/vegetation/manifest.json', import.meta.url);
const fetchLocal = async url => {
  const data = await readFile(url);
  return {
    ok: true, json: async () => JSON.parse(data),
    arrayBuffer: async () => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
  };
};
async function imageStub(url) {
  const manifest = JSON.parse(await readFile(fixture));
  const asset = manifest.atlases.find(a => url.pathname.endsWith(a.color) || url.pathname.endsWith(a.surface));
  return {width: asset.width, height: asset.height, close() {}};
}
test('retained draws share alpha with shadows, respect budgets and reuse static uploads', async () => {
  const {gl, calls} = recordingContext();
  const oldProgram = {id: 'world'};
  gl.useProgram(oldProgram);
  gl.enable(gl.CULL_FACE);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
  const pass = createVegetationPass(gl, {software: true, manifestUrl: fixture, fetcher: fetchLocal, imageLoader: imageStub});
  assert.equal(await pass.ready, true);
  assert.equal(gl.getParameter(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL), gl.BROWSER_DEFAULT_WEBGL);
  const staticCount = calls.filter(c => c[0] === 'bufferData').length;
  assert.equal(staticCount, 12 * 3);
  const game = createGame({seed: 2026, survivorCount: 1, zombieCount: 1});
  const authority = JSON.stringify(game);
  const eye = [0, 4, 13];
  const vp = [.019,0,0,0, 0,.055,0,0, 0,0,.019,0, 0,0,0,1];
  pass.update(game, {vp, eye, time: 0});
  pass.render({vp, eye});
  pass.renderShadow({vp});
  const a = pass.snapshot();
  assert.equal(a.state, 'ready');
  assert.equal(a.meshUploads, 12);
  assert.ok(a.sites > a.visible && a.visible > 40 && a.visible <= 144);
  assert.ok(a.triangles > 800 && a.triangles <= 29500);
  assert.equal(a.visible, a.near + a.mid + a.far);
  assert.ok(a.near <= 7 && a.mid <= 45);
  assert.ok(a.drawCalls >= 3 && a.drawCalls <= 12);
  assert.equal(a.shadowDrawCalls, a.drawCalls);
  assert.equal(gl.isEnabled(gl.CULL_FACE), true);
  assert.equal(gl.getParameter(gl.CURRENT_PROGRAM), oldProgram);
  const shaders = calls.filter(c => c[0] === 'shaderSource').map(c => c[2]);
  assert.ok(shaders.filter(source => source.includes('discard')).length === 2);
  assert.ok(shaders.some(source => source.includes('shadeDiffuse') && source.includes('atmosphericHaze')));
  pass.update(structuredClone(game), {vp: vp.slice(), eye: eye.slice(), time: 3});
  assert.equal(pass.snapshot().instanceUploads, a.instanceUploads, 'wind is a uniform, and paused cameras preserve instance rows');
  const tree = generateVegetationSites(game).find(p => p.species === 'tree');
  const withCache = {...game, stagedSupplies: [{x: tree.x, y: tree.z, kind: 'food', amount: 1}]};
  pass.update(withCache, {vp, eye, time: 3});
  assert.ok(pass.snapshot().instanceUploads > a.instanceUploads);
  const hiddenVP = vp.slice();
  hiddenVP[12] = 30;
  pass.update(game, {vp: hiddenVP, eye, time: 4});
  pass.render({vp: hiddenVP, eye});
  assert.equal(pass.snapshot().visible, 0);
  assert.equal(pass.snapshot().drawCalls, 0);
  assert.equal(calls.filter(c => c[0] === 'bufferData').length, staticCount);
  assert.equal(JSON.stringify(game), authority);
  pass.dispose();
  pass.dispose();
  assert.equal(pass.snapshot().state, 'disposed');
  assert.equal(calls.filter(c => c[0] === 'deleteTexture').length, 6);
  assert.equal(calls.filter(c => c[0] === 'deleteBuffer').length, 36);
  assert.equal(calls.filter(c => c[0] === 'deleteVertexArray').length, 12);
  assert.equal(calls.filter(c => c[0] === 'deleteProgram').length, 2);
});
test('an incomplete load releases decoded images and a disposed pass cannot publish late resources', async () => {
  const {gl, calls} = recordingContext();
  let closed = 0;
  const badImage = async url => {
    if (url.pathname.endsWith('tree-color.webp')) throw Error('unavailable scan');
    const image = await imageStub(url);
    return {...image, close: () => { closed++; }};
  };
  const failed = createVegetationPass(gl, {manifestUrl: fixture, fetcher: fetchLocal, imageLoader: badImage});
  assert.equal(await failed.ready, false);
  assert.equal(failed.snapshot().state, 'error');
  assert.match(failed.snapshot().error, /unavailable scan/);
  assert.equal(closed, 5);
  assert.equal(calls.filter(c => c[0] === 'createBuffer').length, 0);
  let finish;
  const blocked = new Promise(resolve => { finish = resolve; });
  const late = createVegetationPass(gl, {manifestUrl: fixture, fetcher: async url => { await blocked; return fetchLocal(url); }, imageLoader: imageStub});
  late.dispose();
  finish();
  assert.equal(await late.ready, false);
  assert.equal(late.snapshot().state, 'disposed');
  assert.equal(calls.filter(c => c[0] === 'createBuffer').length, 0);
});
