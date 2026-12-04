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

test('integrated wardrobe and running pixels survive balanced/low/high shadow transitions', { timeout: 240000 }, async () => {
  // This is a real WebGL regression for disappearing clothing. Counts and
  // visible=true cannot detect a draw that retains an obsolete shader variant.
  // A freshly compiled copy of the same materials is the independent reference;
  // no geometry, pose, camera, light, city or palette changes between the images.
  const { spawn } = require('node:child_process');
  const { chromium } = require('playwright');
  const crypto = require('node:crypto');
  const base = path.resolve(__dirname, '../..'), port = 4212;
  const evidence = process.env.EKO_TAYO_RENDER_EVIDENCE;
  if (evidence) fs.mkdirSync(evidence, { recursive: true });
  const server = spawn(process.execPath, ['scripts/serve-eko-run.cjs'], {
    cwd: base, env: { ...process.env, EKO_PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe']
  });
  let browser;
  const results = [], errors = [];
  let servedMainHash;
  try {
    await new Promise((resolve, reject) => {
      server.stdout.on('data', data => String(data).includes('live at') && resolve());
      server.once('exit', code => reject(Error(`render fixture server exited ${code}`)));
      setTimeout(() => reject(Error('render fixture server timeout')), 15000).unref();
    });
    browser = await chromium.launch({ headless: true,
      args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    // Expose existing module references only in this request. The served source
    // on disk and production API remain unchanged; the probe is disclosed here.
    await page.route('**/eko/endless/main.js', async route => {
      const response = await route.fetch();
      const source = process.env.EKO_TAYO_RENDER_MAIN_SOURCE
        ? fs.readFileSync(process.env.EKO_TAYO_RENDER_MAIN_SOURCE, 'utf8') : await response.text();
      servedMainHash = crypto.createHash('sha256').update(source).digest('hex');
      await route.fulfill({ response, body: source + `
window.__TAYO_RENDER_PROBE__=()=>({THREE,hero,scene,camera,renderer,applyQuality,setOutfit,
  stop(){cancelAnimationFrame(animateId);worker.postMessage({type:'pause'});},
  resume(){animateId=requestAnimationFrame(render);}});` });
    });
    await page.goto(`http://127.0.0.1:${port}/eko/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__EKO_AUDIT__);
    await page.locator('#open-wardrobe').click();
    await page.waitForTimeout(650);
    await page.evaluate(() => window.__TAYO_RENDER_PROBE__().stop());
    for (const view of ['wardrobe', 'right-lane']) {
      if (view === 'right-lane') {
        await page.locator('#wardrobe button[aria-label="Close wardrobe"]').click();
        await page.evaluate(() => {
          window.__TAYO_RENDER_PROBE__().resume();
          window.__EKO_TEST_START__({ mode: 'player', seed: 'tayo-material-regression', difficulty: 'easy' });
        });
        await page.waitForFunction(() => window.__EKO_RENDER_STATE__()?.tick > 2);
        await page.evaluate(() => window.__EKO_TEST_ACTION__('right'));
        await page.waitForFunction(() => window.__EKO_RENDER_STATE__()?.player.lane === 2);
        await page.waitForTimeout(200);
        await page.evaluate(() => window.__TAYO_RENDER_PROBE__().stop());
      }
      const qualities = ['balanced', 'low', 'high', 'low'];
      for (let transition = 0; transition < qualities.length; transition++) {
        const quality = qualities[transition];
        const outfits = await page.evaluate(() => window.__TAYO_RENDER_PROBE__().hero.metrics.outfitIds);
        for (const outfit of outfits) {
          const label = `${view}-${transition}-${quality}-${outfit}`;
          const sample = await page.evaluate(({ quality, outfit, saveImages }) => {
            const { THREE, hero, scene, camera, renderer, applyQuality, setOutfit } = window.__TAYO_RENDER_PROBE__();
            // Establish the chosen palette before changing shader support. A
            // shadow pass can upload geometry under the next render.frame, so
            // combining both edits would conflate a one-frame vertex upload
            // delay with the persistent missing-body program regression.
            setOutfit(outfit); renderer.render(scene, camera);
            const viewport = renderer.getViewport(new THREE.Vector4());
            applyQuality(quality); renderer.setViewport(viewport);
            const gl = renderer.getContext(), width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
            const read = () => {
              const pixels = new Uint8Array(width * height * 4);
              gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
              return pixels;
            };
            renderer.render(scene, camera);
            const actual = read(), actualImage = saveImages ? renderer.domElement.toDataURL('image/png') : null;
            const originals = [], clones = new Map();
            hero.root.traverse(mesh => {
              if (!mesh.isMesh) return;
              originals.push([mesh, mesh.material]);
              if (!clones.has(mesh.material)) clones.set(mesh.material, mesh.material.clone());
              mesh.material = clones.get(mesh.material);
            });
            renderer.render(scene, camera);
            const reference = read(), referenceImage = saveImages ? renderer.domElement.toDataURL('image/png') : null;
            hero.root.visible = false; renderer.render(scene, camera); const background = read(); hero.root.visible = true;
            let heroPixels = 0, differingPixels = 0;
            for (let i = 0; i < actual.length; i += 4) {
              const difference = (a, b) => Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]));
              if (difference(reference, background) > 5) heroPixels++;
              if (difference(actual, reference) > 5) differingPixels++;
            }
            for (const [mesh, material] of originals) mesh.material = material;
            for (const material of clones.values()) material.dispose();
            renderer.render(scene, camera);
            return { width, height, heroPixels, differingPixels, actualImage, referenceImage,
              quality, outfit, metrics: { ...hero.metrics }, player: window.__EKO_RENDER_STATE__()?.player || null };
          }, { quality, outfit, saveImages: !!evidence });
          const { actualImage, referenceImage, ...stats } = sample;
          results.push({ label, ...stats });
          if (evidence) {
            fs.writeFileSync(path.join(evidence, label + '.png'), Buffer.from(actualImage.split(',')[1], 'base64'));
            if (sample.differingPixels > 5) fs.writeFileSync(path.join(evidence, label + '-fresh-material-reference.png'), Buffer.from(referenceImage.split(',')[1], 'base64'));
          }
        }
      }
    }
    const failures = results.filter(s => s.heroPixels < 100 || s.differingPixels > Math.max(5, s.heroPixels * .015));
    assert.deepEqual(errors, [], 'integrated rendering must not emit errors');
    assert.deepEqual(failures.map(({ label, heroPixels, differingPixels }) => ({ label, heroPixels, differingPixels })), [],
      'actual character pixels must match the same pose with freshly compiled materials');
  } finally {
    if (evidence) {
      const hashes = {};
      for (const file of ['public/eko-run/endless/main.js', 'public/eko-run/endless/tayo.js', 'tests/eko/endless-tayo.test.cjs']) {
        hashes[file] = crypto.createHash('sha256').update(fs.readFileSync(path.join(base, file))).digest('hex');
      }
      if (servedMainHash) hashes['public/eko-run/endless/main.js'] = servedMainHash;
      fs.writeFileSync(path.join(evidence, 'render-regression.json'), JSON.stringify({
        capturedAt: new Date().toISOString(), sourceHashes: hashes,
        method: 'Integrated WebGL scene; palette established before quality change; frozen pose/camera; actual framebuffer compared to freshly compiled same-material reference. Request-only reference exposure, no geometry/physics changes. main.js hash identifies bytes actually served, including an explicitly selected historical source when present. SwiftShader is not phone performance evidence.',
        historicalMainSource: process.env.EKO_TAYO_RENDER_MAIN_SOURCE || null,
        errors, results
      }, null, 2));
    }
    await browser?.close(); server.kill();
  }
});
