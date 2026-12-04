'use strict';
// Actual emitted citizen body geometry, not proxy bones or screenshot metrics.
// Terrain and unrelated world props are fixtures; original primitives, garments,
// face, rig, body transforms and joint palettes execute unchanged from the game.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const source = fs.readFileSync(process.env.TINY_KINGDOM_SOURCE ||
  path.join(__dirname, '../public/tiny-kingdom/index.html'), 'utf8');
function between(first, next) {
  const start = source.indexOf(first), end = source.indexOf(next, start + first.length);
  assert.ok(start >= 0 && end > start, 'Production boundaries: ' + first);
  return source.slice(start, end);
}
const production = [
  between('function tri(a,b,c,col)', "const SEASONS="),
  between('const ACTIVE_WORK_ACTIVITIES=', ' // G141:'),
  between('function isWorkingAtSite(', ' // Deterministic, physically reachable'),
  between('function isMarketUnloading(', 'function getMarketHandoffs('),
  between('const COURIER_CART_GRIP=', 'function getBuilderConstructionIntent('),
  between('function rawOccupationalPerformance(', ' // W270 LIVE RENDERING SPINE.'),
  between('const OCCUPATIONAL_REACH_POSES=', '// W102:'),
  between('function citizenRigAuthoritativeKey(', 'function getCitizenRigCacheAudit('),
  between('function citizenRigPose(', '// W47 real citizen footwear:'),
  between('function renderRollingBoot(', '// Witness actual commute'),
  between('function limbSegment(', '// EXACT original live cart:'),
  between('function villager(', 'function stoneBoulder('),
  between('function tagWorkSkinRange(', 'let workingResidentCache='),
  between('function workSkinPoint(', '// W129: a worker keeps'),
  between('function workSkinTags(', 'function getWorkingSkinAudit(')
].join('\n');

function setup(job = 'gatherer', mode = 'work', beat = .37, index = 0) {
  const activities = { farmer: 'Harvesting grain', gatherer: 'Foraging the hillside',
    builder: 'Constructing cottages', forester: 'Cutting timber',
    craftsperson: 'Making household goods', merchant: 'Bartering at market' };
  const p = { name: 'Original body fixture', job, x: 0, z: 0, target: [.8, .3],
    phase: mode === 'work' ? 1.7 : beat * 7, path: [], activity: activities[job], energy: 70, hunger: 20,
    workTimer: .8, food: 3, money: 12 };
  if (mode !== 'work') {
    p.activity = 'Traveling to ' + job + ' work'; p.path = [[.8, .3]];
  }
  if (mode === 'haul') p.delivery = { id: 'fixture-cargo', escrowed: true,
    stage: 'travel', amount: 1.4, destination: [.8, .3] };
  const people = Array.from({ length: index + 1 }, (_, i) => i === index ? p : { name: 'unused ' + i });
  const context = vm.createContext({
    Float32Array, Float64Array, Uint16Array, Uint32Array, Math, Number, Array, Map, Set, WeakMap,
    people, names: Array(12), state: { t: 13.866666666666642 }, selectedCitizen: index,
    follow: true, presentationEpoch: 1, data: [], currentMaterial: 0, workSkinCapture: [],
    MATERIAL: { GENERAL: 0 }, HOME_MEAL_ACTION_HOURS: 1,
    citizenRigTime: NaN, citizenRigEpoch: -1, citizenRigCache: new WeakMap(),
    citizenRigEntries: 0, citizenRigBuilds: 0, citizenRigHits: 0, citizenRigResets: 0,
    citizenRigIdentityMisses: 0, cameraOnlyPoseReuses: 0,
    villageVisualLod: { compactFacingCount: 0, compactTurnedCitizens: 0, compactFacingVertexError: 0 },
    terrain: () => 0, getPhysicalGreeting: () => null,
    verifiedHouseholdMealEvidence: () => null, actualForgeHandTarget: () => null,
    getAuthenticWorkGesture: () => ({ stage: 'working', progress: beat, timerHours: .8 }),
    courierTransferMotion: () => ({ cycle: .47, reach: .7,
      targetRight: [.22, .63, .42], targetLeft: [-.22, .65, .42] }),
    // These are separate props, not head, torso, clothing or limb geometry.
    emitWorkdayHandTool: () => {}, emitStreetCargo: () => {}, renderCommuterLantern: () => {}
  });
  vm.runInContext(`const rgb=hex=>[(hex>>16&255)/255,(hex>>8&255)/255,(hex&255)/255];
    function materialScope(id,make){const old=currentMaterial;currentMaterial=id;
      try{return make()}finally{currentMaterial=old}}
    function occupationalPerformance(p){return rawOccupationalPerformance(p)}
    ${production}`, context, { timeout: 1000 });
  return { context, p, index, before: JSON.stringify(p), mode, beat };
}

function emitBody(f, compact = false) {
  const c = f.context, spans = {}, base = {}, top = {}, collarBase = [];
  c.data = []; c.workSkinCapture = [];
  const wrap = (name, before, after) => {
    const original = c[name];
    c[name] = function (...args) {
      const start = c.data.length;
      if (before) before(start, args);
      const result = original(...args);
      if (after) after(start, c.data.length, args);
      return result;
    };
    return () => { c[name] = original; };
  };
  const restores = [];
  restores.push(wrap('tailoredGarment', null, (start, end) => { spans.torso = [start, end]; }));
  restores.push(wrap('renderRealVillageWorkwear', null, (start, end, args) => {
    if (args[8]) spans.torso = [start, end];
  }));
  const noteNeck = start => {
    spans.faceStart = start;
    const neckStart = spans.neckStart;
    if (neckStart === undefined) return;
    let lo = Infinity, hi = -Infinity;
    for (let i = neckStart; i < start; i += 10) { lo = Math.min(lo, c.data[i + 1]); hi = Math.max(hi, c.data[i + 1]); }
    base.indices = []; top.indices = [];
    for (let i = neckStart; i < start; i += 10) {
      if (Math.abs(c.data[i + 1] - lo) < 1e-9) base.indices.push(i);
      if (Math.abs(c.data[i + 1] - hi) < 1e-9) top.indices.push(i);
    }
  };
  // Record the real neck primitive before the original skull is emitted.
  // Both old cylinder and repaired tapered neck are run, never substituted.
  const scale = .92 + (f.index % 5) * .045;
  if (typeof c.renderCitizenNeck === 'function') {
    restores.push(wrap('renderCitizenNeck', start => { spans.neckStart = start; },
      (_start, end) => { spans.neckEnd = end; noteNeck(end); }));
  } else if (!compact) {
    restores.push(wrap('cylinder', (start, args) => {
      if (Math.abs(args[1] - 1.16 * scale) < 1e-9 && Math.abs(args[3] - .12 * scale) < 1e-9)
        spans.neckStart = start;
    }));
  } else {
    restores.push(wrap('taperedMedievalLimb', (start, args) => {
      if (Math.abs(args[0][1] - 1.17 * scale) < 1e-9 && Math.abs(args[1][1] - 1.29 * scale) < 1e-9)
        spans.neckStart = start;
    }, (_start, end) => {
      if (spans.neckStart !== undefined && spans.neckEnd === undefined) {
        spans.neckEnd = end; noteNeck(end);
      }
    }));
  }
  restores.push(wrap('sculptedFace', (start, args) => {
    if (spans.neckEnd === undefined) { spans.neckEnd = start; noteNeck(start); }
    spans.skull = [start, start + args[6].meshTriangles * 30];
  }));
  let compactFace = false;
  restores.push(wrap('renderCompactOriginalFace', () => { compactFace = true; },
    () => { compactFace = false; }));
  restores.push(wrap('ellipsoid', start => {
    // The first ellipsoid in the real compact face is its hair volume,
    // immediately after all jaw/skull shell triangles have been emitted.
    if (compactFace && !spans.skull) spans.skull = [spans.neckEnd, start];
  }));
  if (typeof c.renderCitizenCollar === 'function')
    restores.push(wrap('renderCitizenCollar', null, (start, end) => {
      spans.collar = [start, end];
      let low = Infinity;
      for (let i = start; i < end; i += 10) low = Math.min(low, c.data[i + 1]);
      for (let i = start; i < end; i += 10)
        if (Math.abs(c.data[i + 1] - low) < 1e-9) collarBase.push(i);
    }));
  try { if (compact) c.compactVillager(f.p, true); else c.villager(f.p, true); }
  finally { for (const restore of restores.reverse()) restore(); }
  assert.ok(spans.neckStart !== undefined && spans.neckEnd > spans.neckStart, 'Actual neck emitted');
  assert.ok(spans.torso?.[1] > spans.torso?.[0], 'Actual torso emitted');
  const mesh = new Float64Array(c.data);
  const tags = c.workSkinTags(mesh.length / 10, c.workSkinCapture);
  assert.equal(JSON.stringify(f.p), f.before, 'Body emission preserves authority');
  return { mesh, tags, spans, base: base.indices, top: top.indices, collarBase, triangles: mesh.length / 30 };
}

function centroid(mesh, indices) {
  assert.ok(indices.length);
  return [0, 1, 2].map(axis => indices.reduce((sum, i) => sum + mesh[i + axis], 0) / indices.length);
}
// Slice the actual triangles horizontally and test a point against their
// intersections. The open-neck compact coat is supported without inventing
// a cap or treating an axis-aligned bound as anatomical connectivity.
function insideSlice(mesh, span, point) {
  const hits = [];
  for (let i = span[0]; i < span[1]; i += 30) {
    const cut = [];
    for (let edge = 0; edge < 3; edge++) {
      const a = i + edge * 10, b = i + ((edge + 1) % 3) * 10;
      const ay = mesh[a + 1] - point[1], by = mesh[b + 1] - point[1];
      if ((ay <= 0 && by > 0) || (by <= 0 && ay > 0)) {
        const t = ay / (ay - by);
        cut.push([mesh[a] + t * (mesh[b] - mesh[a]), mesh[a + 2] + t * (mesh[b + 2] - mesh[a + 2])]);
      }
    }
    if (cut.length !== 2) continue;
    const [a, b] = cut;
    if ((a[1] <= point[2] && b[1] > point[2]) || (b[1] <= point[2] && a[1] > point[2])) {
      const x = a[0] + (point[2] - a[1]) / (b[1] - a[1]) * (b[0] - a[0]);
      if (x > point[0]) hits.push(x);
    }
  }
  hits.sort((a, b) => a - b);
  const distinct = hits.filter((v, i) => !i || Math.abs(v - hits[i - 1]) > 1e-7);
  return distinct.length % 2 === 1;
}

const subtract = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function segmentMeetsTriangle(a, b, triangle) {
  const direction = subtract(b, a), e1 = subtract(triangle[1], triangle[0]),
    e2 = subtract(triangle[2], triangle[0]), h = cross(direction, e2), determinant = dot(e1, h);
  if (Math.abs(determinant) < 1e-10) return false;
  const inverse = 1 / determinant, s = subtract(a, triangle[0]), u = inverse * dot(s, h);
  if (u < 0 || u > 1) return false;
  const q = cross(s, e1), v = inverse * dot(direction, q);
  if (v < 0 || u + v > 1) return false;
  const distance = inverse * dot(e2, q);
  return distance >= 0 && distance <= 1;
}
function surfacesMeet(mesh, first, second) {
  for (let i = first[0]; i < first[1]; i += 30) {
    const a = [0, 10, 20].map(k => Array.from(mesh.subarray(i + k, i + k + 3)));
    for (let j = second[0]; j < second[1]; j += 30) {
      const b = [0, 10, 20].map(k => Array.from(mesh.subarray(j + k, j + k + 3)));
      for (let edge = 0; edge < 3; edge++)
        if (segmentMeetsTriangle(a[edge], a[(edge + 1) % 3], b) ||
          segmentMeetsTriangle(b[edge], b[(edge + 1) % 3], a)) return true;
    }
  }
  return false;
}
function sleeveEntersCoat(mesh, sleeve, coat) {
  if (surfacesMeet(mesh, sleeve, coat)) return true;
  // A buried sleeve may be contained without intersecting the coat surface.
  // Treat actual interior vertices as overlap, not as a disconnected limb.
  for (let i = sleeve[0]; i < sleeve[1]; i += 10)
    if (insideSlice(mesh, coat, Array.from(mesh.subarray(i, i + 3)))) return true;
  return false;
}

function assertConnected(body, t, label) {
  const { mesh, spans } = body;
  const base = centroid(mesh, body.base), top = centroid(mesh, body.top);
  let coatTop = -Infinity;
  for (let i = spans.torso[0]; i < spans.torso[1]; i += 10) coatTop = Math.max(coatTop, mesh[i + 1]);
  if (base[1] > coatTop)
    t.diagnostic(label + ': neck base minus highest coat vertex = ' + (base[1] - coatTop) + ' m');
  assert.ok(insideSlice(mesh, spans.torso, base), label + ': actual neck base must enter the emitted coat');
  if (spans.skull) assert.ok(insideSlice(mesh, spans.skull, top), label + ': actual neck top must enter the emitted jaw');
  for (const i of body.base)
    assert.ok(insideSlice(mesh, spans.torso, Array.from(mesh.subarray(i, i + 3))),
      label + ': whole open neck base must stay buried in the coat');
  if (spans.skull) for (const i of body.top)
    assert.ok(insideSlice(mesh, spans.skull, Array.from(mesh.subarray(i, i + 3))),
      label + ': whole open neck top must stay buried in the jaw');
  if (spans.collar) {
    for (const i of body.collarBase)
      assert.ok(insideSlice(mesh, spans.torso, Array.from(mesh.subarray(i, i + 3))),
        label + ': fitted collar lower ring must enter the original coat');
    for (let i = spans.collar[0] / 10; i < spans.collar[1] / 10; i++)
      assert.equal(body.tags[i], 0, 'Cloth collar stays on the original torso joint');
  }
  for (let i = spans.neckStart / 10; i < spans.neckEnd / 10; i++)
    assert.equal(body.tags[i], 11, 'Every neck vertex retains the original head joint');
  assert.ok(Array.from(mesh).every(Number.isFinite), 'Actual geometry remains finite');
}

test('actual detailed neck bridges the emitted coat and jaw in walking, work and haul poses', t => {
  for (const mode of ['walk', 'work', 'haul'])
    for (const job of ['farmer', 'gatherer'])
      for (const beat of [0, .1, .37, .6]) {
        const f = setup(job, mode, beat, job === 'gatherer' ? 8 : 6);
        assertConnected(emitBody(f), t, job + '/' + mode + '/' + beat);
      }
  t.diagnostic('24 actual detailed poses: whole neck ends buried, collar attached, original joint ownership');
});

test('the original compact body also has a connected neck at its real LOD', t => {
  for (const mode of ['walk', 'work', 'haul']) {
    const f = setup('gatherer', mode, .37, 8);
    assertConnected(emitBody(f, true), t, 'compact/' + mode);
  }
  t.diagnostic('3 actual compact poses: whole neck ends buried in both coat and jaw');
});

test('actual retained GPU neck and sleeves stay connected through work, walking and hauling', t => {
  for (const compact of [false, true])
   for (const job of ['farmer', 'gatherer', 'builder', 'forester', 'craftsperson', 'merchant'])
    for (const mode of ['work', 'walk', 'haul']) {
    const f = setup(job, mode, 0, job === 'gatherer' ? 8 : 6), c = f.context;
    const body = emitBody(f, compact), bindRig = c.citizenRigPose(f.p);
    const angle = Math.atan2(bindRig.acting.focus[0] - f.p.x, bindRig.acting.focus[1] - f.p.z);
    const root = { x: f.p.x, z: f.p.z, ground: 0, angle, scale: .92 + (f.index % 5) * .045 };
    const point = compact ? c.workSkinPoint : c.workSkinDetailedPoint;
    const bind = c.workSkinSegments(bindRig, c.citizenEmbodiedPose(f.p, f.index, bindRig), root, point);
    for (const beat of [.1, .37, .6]) {
      c.getAuthenticWorkGesture = () => ({ stage: 'working', progress: beat, timerHours: .8 });
      if (mode !== 'work') f.p.phase = beat * 7;
      c.state.t += 1 / 30;
      const rig = c.citizenRigPose(f.p);
      const live = c.workSkinSegments(rig, c.citizenEmbodiedPose(f.p, f.index, rig), root, point);
      const palette = bind.map((bone, joint) => new Float32Array(c.workSkinRigidMatrix(bone, live[joint])));
      assert.ok(palette.every(matrix => Array.from(matrix).every(Number.isFinite)));
      const mesh = new Float64Array(new Float32Array(body.mesh));
      for (let i = 0; i < mesh.length; i += 10) {
        const m = palette[body.tags[i / 10]], q = [mesh[i], mesh[i + 1], mesh[i + 2]];
        for (let axis = 0; axis < 3; axis++) mesh[i + axis] = m[axis] * q[0] + m[4 + axis] * q[1] + m[8 + axis] * q[2] + m[12 + axis];
      }
      const label = 'GPU/' + (compact ? 'compact' : 'detailed') + '/' + job + '/' + mode + '/' + beat;
      assertConnected({ ...body, mesh }, t, label);
      for (const joint of [4, 9]) {
        const span = c.workSkinCapture.find(part => part.joint === joint);
        assert.ok(sleeveEntersCoat(mesh, [span.from * 10, span.to * 10], body.spans.torso),
          label + ': retained sleeve ' + joint + ' stays in the coat');
      }
    }
  }
  t.diagnostic('108 retained Float32 body poses across both LODs and six occupations: neck/collar and 216 shoulder checks');
});

test('head proportions and body triangle budget stay bounded', t => {
  const f = setup('gatherer', 'haul', .37, 8), body = emitBody(f);
  const anatomy = f.context.getCitizenAnatomy();
  assert.equal(anatomy.headVerticalScale, .54);
  assert.equal(anatomy.headHorizontalScale, .68);
  assert.equal(anatomy.neckPivot, 1.26);
  assert.ok((body.spans.neckEnd - body.spans.neckStart) / 30 <= 24);
  assert.ok(!body.spans.collar || (body.spans.collar[1] - body.spans.collar[0]) / 30 <= 16);
  assert.ok(body.triangles <= 1826, 'Actual fixture stays within its previous emitted-body budget');
  t.diagnostic('actual detailed fixture body triangles: ' + body.triangles);
});

test('actual neck and cloth keep human materials when the caller is drawing wood', t => {
  const materials = (mesh, span) => {
    const values = new Set();
    for (let i = span[0]; i < span[1]; i += 10) values.add(mesh[i + 9]);
    return [...values];
  };
  for (const compact of [false, true]) for (const mode of ['work', 'walk', 'haul']) {
    const f = setup('gatherer', mode, .37, 11), c = f.context;
    const ordinary = emitBody(f, compact);
    // The real render loop enters both resident management and the live
    // detailed-body path with currentMaterial=MATERIAL.WOOD. A material-0
    // fixture alone cannot expose skin inheriting the architecture atlas.
    c.currentMaterial = 6;
    const body = emitBody(f, compact), label = (compact ? 'compact' : 'detailed') + '/' + mode;
    const ranges = {
      neck: [body.spans.neckStart, body.spans.neckEnd],
      torso: body.spans.torso,
      ...(body.spans.collar ? { collar: body.spans.collar } : {})
    };
    const actual = Object.fromEntries(Object.entries(ranges)
      .map(([name, span]) => [name, materials(body.mesh, span)]));
    t.diagnostic(label + ': actual emitted material IDs ' + JSON.stringify(actual));
    for (const [name, values] of Object.entries(actual))
      assert.deepEqual(values, [0], label + ': ' + name + ' must use GENERAL, not architectural timber');
    assert.deepEqual(materials(body.mesh, body.spans.skull), [0], label + ': skin stays consistent with the face');
    assert.equal(c.currentMaterial, 6, label + ': original caller material is restored');
    assert.equal(body.mesh.length, ordinary.mesh.length, label + ': same triangle/vertex count');
    for (let i = 0; i < body.mesh.length; i++)
      assert.equal(body.mesh[i], ordinary.mesh[i], label + (i % 10 === 9
        ? ': complete human material stream is independent of the caller at '
        : ': positions, normals and vertex colors stay exact at ') + i);
    assert.deepEqual(body.tags, ordinary.tags, label + ': all original joint tags stay exact');
    if (mode === 'haul') {
      // These remain separate props. Check the real body's call boundary,
      // rather than allowing a body-wide scope to recolor its live cart.
      const props = [];
      c.emitStreetCargo = () => { props.push(['cart', c.currentMaterial]); };
      c.renderCommuterLantern = () => { props.push(['lantern', c.currentMaterial]); };
      c.data = []; c.workSkinCapture = [];
      if (compact) c.compactVillager(f.p); else c.villager(f.p);
      assert.deepEqual(props, [['cart', 6], ['lantern', 6]], label + ': original external prop material routing stays outside body scope');
      assert.equal(c.currentMaterial, 6, label + ': prop call boundaries preserve caller material');
      assert.equal(JSON.stringify(f.p), f.before, label + ': original delivery authority remains unchanged');
    }
  }
  t.diagnostic('6 actual detailed/compact body emissions: GENERAL skin and cloth, restored WOOD caller, exact geometry and joint tags');
});

test('actual upper-sleeve surfaces enter the coat throughout original work IK', t => {
  for (const compact of [false, true])
    for (const job of ['farmer', 'gatherer', 'builder', 'forester', 'craftsperson', 'merchant'])
      for (const beat of [0, .095, .1, .13, .245, .37, .49]) {
        const f = setup(job, 'work', beat, job === 'gatherer' ? 8 : 6), body = emitBody(f, compact);
        for (const joint of [4, 9]) {
          const span = f.context.workSkinCapture.find(part => part.joint === joint);
          assert.ok(sleeveEntersCoat(body.mesh, [span.from * 10, span.to * 10], body.spans.torso),
            [compact ? 'compact' : 'detailed', job, beat, 'sleeve joint ' + joint].join('/') +
            ': actual sleeve triangles must intersect the original coat');
        }
      }
  t.diagnostic('168 actual CPU shoulder checks: six occupations, seven work beats, both sleeves and LODs');
});
