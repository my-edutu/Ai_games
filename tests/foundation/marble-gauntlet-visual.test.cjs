'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadThreePresentation, arenaFixture, marbleFixture, snapshotFixture, deepFreeze,
  graphStats, assertFiniteGraph, productionFunction, disposeMaterials } = require('./helpers/marble-three.cjs');

// Migration of retired ornament assertions:
// - Five neon biomes/hero props/crowds/LEDs -> one coastal venue and public HTML HUD.
// - Reactor rims -> flush paint clipped to real pit openings.
// - Role attachments -> the actual rolling-surface design/material factory.
// - Shader-glow/contact-shadow strings -> physical materials and native shadows.
// These contracts protect truth and budgets. They do not certify beauty,
// antialiasing, shadows, readability, occlusion, GPU speed or commercial quality.

function rayDown(THREE, art, arena, objects, x, y) {
  objects.forEach(object => object.updateMatrixWorld(true));
  return new THREE.Raycaster(art.world(arena, x, y, 100000), new THREE.Vector3(0,-1,0))
    .intersectObjects(objects.filter(object => object.visible), true);
}

test('real floor triangles preserve published sloped support and open pit topology', async () => {
  const { THREE, art } = await loadThreePresentation();
  const surface = { id: 'slope', x: 0, y: 0, width: 12000, height: 48000,
    baseElevation: 1000, slopeXPermille: 80, slopeYPermille: 45, active: true };
  const pit = { id: 'opening', kind: 'pit', x: 4200, y: 18000, width: 3600, height: 6000 };
  const arena = deepFreeze(arenaFixture({ surfaces: [surface], hazards: [pit] }));
  const palette = art.materials(), course = art.buildCourse(arena, palette);
  assertFiniteGraph(course.group);
  for (const [x,y] of [[1000,10000], [11000,38000], [4100,21000], [7900,21000]]) {
    const hits = rayDown(THREE, art, arena, [...course.surfaces.values()], x, y);
    assert.ok(hits.length); assert.ok(Math.abs(hits[0].point.y - art.surfaceHeight(surface,x,y) * art.SCALE) < 1e-5);
  }
  for (const [x,y] of [[4300,18100], [6000,21000], [7700,23900]]) {
    assert.equal(rayDown(THREE, art, arena, [...course.surfaces.values()], x, y).length, 0, 'pit has no support triangles');
    assert.equal(rayDown(THREE, art, arena, [course.group], x, y).length, 0, 'flush paint does not bridge the empty pit');
  }
  const mesh = course.surfaces.get(surface.id), p = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal;
  let area = 0;
  for (let i = 0; i < p.count; i += 3) if (n.getY(i) > .5) {
    area += Math.abs((p.getX(i+1)-p.getX(i))*(p.getZ(i+2)-p.getZ(i))
      -(p.getX(i+2)-p.getX(i))*(p.getZ(i+1)-p.getZ(i))) / 2;
  }
  assert.ok(Math.abs(area - (arena.width*arena.height-pit.width*pit.height)*art.SCALE**2) < 1e-4);
  art.disposeGroup(course.group); disposeMaterials(palette);
});

test('published ramp remains a 12mm support plate over the real lower deck', async () => {
  const { THREE, art } = await loadThreePresentation();
  const ramp = { id: 'clearance', x: 4500, y: 18000, width: 3000, height: 4000,
    axis: 'y', startElevation: 1600, endElevation: 1600 };
  const arena = deepFreeze(arenaFixture({ ramps: [ramp] }));
  const palette = art.materials(), course = art.buildCourse(arena, palette), rampMeshes = [];
  course.group.traverse(object => { if (object.material === palette.ramp) rampMeshes.push(object); });
  assert.ok(rampMeshes.length);
  const bounds = new THREE.Box3(); rampMeshes.forEach(mesh => bounds.union(new THREE.Box3().setFromObject(mesh)));
  assert.ok(Math.abs(bounds.max.y - 1.6) < 1e-6);
  assert.ok(Math.abs(bounds.max.y - bounds.min.y - .012) < 1e-6, 'no invented solid wedge or thick skirt');
  const lower = rayDown(THREE, art, arena, [...course.surfaces.values()], 6000,20000)[0];
  assert.ok(lower); assert.ok(Math.abs(lower.point.y - 1) < 1e-6);
  assert.ok(bounds.min.y - lower.point.y > .560, '560mm marble retains lower passage clearance');
  art.disposeGroup(course.group); disposeMaterials(palette);
});

test('obstacle and bumper decorations stay within their published collision bounds', async () => {
  const { THREE, art } = await loadThreePresentation();
  const obstacle = { id: 'block', x: 2000, y: 12000, width: 1700, height: 600, baseElevation: 1000, collisionHeight: 900 };
  const bumper = { id: 'spring', x: 8000, y: 16000, radius: 550, baseElevation: 1000, collisionHeight: 1050, launchSpeed: 180 };
  const arena = deepFreeze(arenaFixture({ course: { mode: 'survival' }, obstacles: [obstacle], bumpers: [bumper] }));
  const palette = art.materials(), course = art.buildCourse(arena, palette);
  const allowed = [new THREE.Box3(art.world(arena,2000,12000,1000),art.world(arena,3700,12600,1900)),
    new THREE.Box3(art.world(arena,7450,15450,1000),art.world(arena,8550,16550,2050))];
  let pieces = 0;
  course.group.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    mesh.geometry.computeBoundingBox();
    for (let i = 0; i < mesh.count; i++) {
      const matrix = new THREE.Matrix4(); mesh.getMatrixAt(i,matrix);
      const bounds = mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
      assert.ok(allowed.some(box => box.clone().expandByScalar(1e-6).containsBox(bounds)), 'visual cap cannot create an absent collider');
      pieces++;
    }
  });
  assert.equal(pieces, 4, 'two published machines and their contained caps');
  art.disposeGroup(course.group); disposeMaterials(palette);
});

test('deactivated survival surfaces disappear through the actual machine update', async () => {
  const { THREE, art } = await loadThreePresentation();
  const surface = { id: 'tile', x: 0, y: 0, width: 12000, height: 48000,
    baseElevation: 1000, slopeXPermille: 0, slopeYPermille: 0, active: true, deactivatesAtRoundTick: 400 };
  const arena = arenaFixture({ course: { mode: 'survival' }, surfaces: [surface] });
  const palette = art.materials(), course = art.buildCourse(arena,palette), mesh = course.surfaces.get('tile');
  const bindings = { THREE, course, latest: deepFreeze(snapshotFixture({ arena: { ...arena, surfaces: [{...surface,active:false}] } })),
    previous: null, receivedAt: 0, interval: 100, world: art.world, supportHeight: art.supportHeight, SCALE: art.SCALE };
  productionFunction('updateMachines',bindings)(100);
  assert.equal(mesh.visible,false);
  assert.equal(course.group.children.length,1, 'no decorative paint remains over the removed survival tile');
  assert.notStrictEqual(mesh.material,palette.stone);
  art.disposeGroup(course.group); disposeMaterials(palette);
});

test('all 64 identities have distinct authored surface combinations and actual material maps', async () => {
  const { THREE, art } = await loadThreePresentation();
  const signatures = new Set(), motifs = new Set(), fingerprints = new Set(), repeatedPalette = [];
  for (let id = 0; id < 64; id++) {
    const marble = deepFreeze(marbleFixture(id)), design = art.marbleDesign(marble), group = art.makeMarble(marble);
    const material = group.userData.body.material;
    signatures.add(design.signature); motifs.add(design.patternName); fingerprints.add(material.map.image.paint.hash);
    assert.deepEqual(group.userData.design, design);
    assert.equal(material.map.colorSpace, THREE.SRGBColorSpace);
    assert.equal(material.roughnessMap.colorSpace, THREE.NoColorSpace);
    assert.strictEqual(material.roughnessMap, material.metalnessMap);
    assert.equal(material.map.image.width,512); assert.equal(material.map.image.height,256);
    assert.ok(material.map.image.paint.text.some(item => item.text === String(id+1)), 'public number is painted');
    if ([0,12,24].includes(id)) repeatedPalette.push({ motif:design.patternName, finish:design.finishName, hash:material.map.image.paint.hash });
    art.disposeGroup(group);
  }
  assert.equal(signatures.size,64); assert.equal(motifs.size,8);
  assert.equal(fingerprints.size,64, 'large paint commands differ even without numbers and subpixel grain');
  assert.equal(new Set(repeatedPalette.map(item=>item.motif)).size,3, '#1/#13/#25 do not repeat one motif');
  assert.equal(new Set(repeatedPalette.map(item=>item.finish)).size,3);
});

for (const [width,height,mode] of [[24000,96000,'race'], [12000,48000,'race'], [24000,24000,'survival']]) {
  test('coastal venue obeys static resource and playable-space contracts ' + width + 'x' + height, async () => {
    const { art, environment } = await loadThreePresentation();
    const arena = deepFreeze(arenaFixture({ width,height,course:{mode},surfaces:[{id:'deck',x:0,y:0,width,height,baseElevation:0,slopeXPermille:0,slopeYPermille:0}] }));
    const before = JSON.stringify(arena), venue = environment.buildCoastalVenue(arena, null, art), stats = graphStats(venue);
    assertFiniteGraph(venue);
    assert.ok(stats.meshes <= 73, 'at most 8 material groups x 9 spatial bins plus sea'); assert.ok(stats.triangles <= 80000);
    assert.ok(venue.userData.coastalBudget.spatialRegions===9);
    assert.ok(stats.meshes>9,'venue has independently cullable regions');
    assert.ok(stats.materials.size <= 12); assert.equal(stats.textures.size,1);
    assert.equal(venue.userData.coastalBudget.drawCalls,stats.meshes);
    assert.equal(venue.userData.coastalBudget.triangles,stats.triangles);
    assert.equal(venue.userData.coastalBudget.textureBytes,65536);
    assert.equal(venue.userData.coastalBudget.measuredGPU,false);
    assert.equal(venue.userData.waterY,-10); assert.equal(venue.userData.presentationOnly,true);
    venue.traverse(object => {
      if (!object.isMesh) return;
      assert.equal(object.castShadow,false); assert.equal(object.receiveShadow,false);
      assert.equal(object.material.transmission || 0,0);
      const p=object.geometry.attributes.position;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i)/art.SCALE+width/2,y=p.getZ(i)/art.SCALE+height/2;
        if(x>1&&x<width-1&&y>1&&y<height-1) assert.ok(p.getY(i)<-.05, 'scenery within the playable footprint stays below the deck');
      }
    });
    assert.equal(JSON.stringify(arena),before);
    venue.userData.disposeVenue();
  });
}
