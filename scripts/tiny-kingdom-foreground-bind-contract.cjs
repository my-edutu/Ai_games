'use strict';
// Production foreground bind, rig and palette code over frozen pose fixtures.
// Probe triangles replace art primitives; the real villager vertex transform
// and all 13 real joint matrices still run. This is not rendered quality/FPS proof.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const source = fs.readFileSync(process.env.TINY_KINGDOM_SOURCE ||
  path.join(__dirname, '../public/tiny-kingdom/index.html'), 'utf8');
function between(first, next, input = source) {
  const start = input.indexOf(first), end = input.indexOf(next, start + first.length);
  assert.ok(start >= 0 && end > start, 'Production boundaries: ' + first);
  return input.slice(start, end);
}

const villager = between('function villager(', 'function stoneBoulder(');
const busy = villager.match(/const busy=[^;]+;/);
assert.ok(busy, 'Read the actual villager busy selector');
const vertexTransform = villager.slice(villager.indexOf('// G093 planted work'));
assert.ok(vertexTransform.includes('const look=busy?rig.acting.focus:'),
  'Read the actual complete villager vertex transform');
const prepare = between('function prepareForegroundResidents(', 'function drawForegroundResidentMesh(');
// This is the actual entry-building path, including its admission predicates,
// skinned flag, source mesh, entry.angle and bindSegments. No angle is supplied
// by the test, and no production statement in this path is replaced.
const bindEntry = between('  const walkingSkin=', '  // A single large near actor', prepare);
const production = [
  between('const ACTIVE_WORK_ACTIVITIES=', ' // G141:'),
  between('function isWorkingAtSite(', ' // Deterministic, physically reachable'),
  between('function isMarketUnloading(', 'function getMarketHandoffs('),
  between('const COURIER_CART_GRIP=', 'function getBuilderConstructionIntent('),
  between('function rawOccupationalPerformance(', ' // W270 LIVE RENDERING SPINE.'),
  between('const OCCUPATIONAL_REACH_POSES=', '// W102:'),
  between('function citizenRigAuthoritativeKey(', 'function getCitizenRigCacheAudit('),
  between('function citizenRigPose(', '// W47 real citizen footwear:'),
  between('function citizenEmbodiedPose(', 'function getCitizenEmbodiment('),
  between('function realWorkerFacing(', '// W278 Phase 1:'),
  between('function realForegroundFacing(', '// Phase 1 real GPU traveler rigs:'),
  between('function isOriginalUnladenTravelStage(', 'function isResidentCommuterCandidate('),
  between('const FOREGROUND_WALKING_SKIN_ENTER_SCREEN_HEIGHT=', '// W511:'),
  between('function realForegroundPoseKey(', '// A real original sculpt'),
  between('function workSkinDetailedPoint(', '// W129: a worker keeps'),
  between('function retainWorkerSkinPalette(', 'function getWorkSkinPaletteAudit('),
  between('function genuineSkinFrameKey(', 'function getWorkingSkinAudit('),
  between('function tagWorkSkinRange(', 'let workingResidentCache=')
].join('\n');

// Emit one triangle for each original bone in the original local space. The
// production villager suffix then applies its real lean/crouch/body/facing pass.
// Off-axis vertices catch a wrongly rotated palette, not just moved endpoints.
const probeVillager = `function villager(p,omitLiveCart=false){
  meshBakes++;
  const x=p.x,z=p.z,y=terrain(x,z),idx=people.indexOf(p),size=.92+(idx%5)*.045;
  const rig=citizenRigPose(p),embodiment=citizenEmbodiedPose(p,idx,rig);
  const vertexStart=data.length;
  ${busy[0]}
  const local=workSkinSegments(rig,embodiment,null,q=>q);
  for(let joint=0;joint<13;joint++){
    const from=data.length,[a,b]=local[joint];
    const offset=[a[0]+.031,a[1]+.017,a[2]-.023];
    for(const q of [a,b,offset])
      data.push(x+q[0]*size,y+q[1]*size,z+q[2]*size,0,1,0,.5,.5,.5,0);
    tagWorkSkinRange(joint,from);
  }
  const bodyEnd=data.length;
  ${vertexTransform}`;

function fixture(overrides = {}, skin = true) {
  const p = {
    name: 'Frozen pose fixture', job: 'gatherer', activity: 'Foraging the hillside',
    x: 3.2, z: -4.7, target: [3.2, -4.7], path: [], phase: 1.7,
    energy: 70, hunger: 20, food: 3, money: 12, workTimer: .8,
    ...overrides
  };
  const before = JSON.stringify(p);
  const context = vm.createContext({
    Float32Array, Map, Set, WeakMap, Math, Number, Array,
    people: [p], state: { t: 32.16666666666742 }, presentationEpoch: 1,
    selectedCitizen: 0, follow: true, liveWorkday: true,
    workingSkinCapable: skin, gpuAvailable: true, foregroundResidentEnabled: true,
    document: { body: { dataset: {} } },
    foregroundResidentCache: new Map(), foregroundResidentPoseBuilds: 0,
    foregroundResidentReuses: 0, foregroundSkinBindBuilds: 0,
    data: [], workSkinCapture: null, currentMaterial: 0, meshBakes: 0,
    citizenRigTime: NaN, citizenRigEpoch: -1, citizenRigCache: new WeakMap(),
    citizenRigEntries: 0, citizenRigBuilds: 0, citizenRigHits: 0,
    citizenRigResets: 0, citizenRigIdentityMisses: 0, cameraOnlyPoseReuses: 0,
    WORK_SKIN_PALETTE_FLOATS: 208, workSkinPaletteAllocations: 0,
    workSkinPaletteReuses: 0, workSkinPaletteFills: 0,
    workSkinSameStateFrameHits: 0, workSkinSameStateFrameMisses: 0,
    terrain: () => .24,
    projectRealCitizenDetail: () => ({ visible: true, heightFraction: .18 }),
    verifiedHouseholdMealEvidence: () => null, getPhysicalGreeting: () => null,
    realRecordedMealMotion: () => ({ active: false, lift: 0 }),
    actualForgeHandTarget: person => person.fixtureForge || null,
    getAuthenticWorkGesture: () => ({ stage: 'working', progress: .37, timerHours: .8 }),
    courierTransferMotion: () => ({ cycle: .47, reach: .7,
      targetRight: [.22, .63, .42], targetLeft: [-.22, .65, .42] }),
    originalWorkToolTopologyKey: () => 'unchanged-fixture-tool',
    carryingCommuterLantern: () => false, climateAt: () => ({ season: 0 }),
    restingActorCounters: () => ({ roles: {} }),
    restingActorDifference: () => ({}), applyRestingActorMetrics: () => {}
  });
  vm.runInContext(production + '\n' + probeVillager + `
    function occupationalPerformance(p){return rawOccupationalPerformance(p)}
    function bindForegroundFixture(p,i,frame,nearPeople){
      ${bindEntry}
      return entry;
    }`, context, { timeout: 1000 });
  const bind = () => context.bindForegroundFixture(p, 0, {}, new Set([0]));
  const entry = bind();
  assert.equal(JSON.stringify(p), before, 'Binding cannot mutate the citizen');
  assert.equal(context.state.t, 32.16666666666742, 'Binding cannot advance the world');
  return { p, context, entry, bind, before };
}

function applyPalette(palette, joint, q) {
  const at = joint * 16;
  return [0, 1, 2].map(axis => palette[at + axis] * q[0] +
    palette[at + 4 + axis] * q[1] + palette[at + 8 + axis] * q[2] +
    palette[at + 12 + axis]);
}

function requireFrozenIdentity(f, t) {
  const { context, entry, p } = f;
  assert.equal(entry.skinned, true, 'The real admission path accepts this fixture');
  const palette = context.workSkinDetailedMatrices(entry, p);
  assert.equal(palette.length, 13 * 16);
  assert.ok(Array.from(palette).every(Number.isFinite), 'All joint matrices are finite');
  const errors = [];
  for (let joint = 0; joint < 13; joint++) {
    let worst = 0;
    for (let vertex = 0; vertex < entry.mesh.length / 10; vertex++) {
      if (entry.joints[vertex] !== joint) continue;
      const q = Array.from(entry.mesh.subarray(vertex * 10, vertex * 10 + 3));
      const transformed = applyPalette(palette, joint, q);
      worst = Math.max(worst, Math.hypot(...transformed.map((v, i) => v - q[i])));
    }
    errors.push(worst);
  }
  const maxError = Math.max(...errors);
  t.diagnostic('unchanged-pose max vertex displacement (m): ' + maxError);
  for (let joint = 0; joint < 13; joint++) {
    for (let endpoint = 0; endpoint < 2; endpoint++) {
      const at = (joint * 3 + endpoint) * 10;
      const meshPoint = Array.from(entry.mesh.subarray(at, at + 3));
      assert.ok(Math.hypot(...meshPoint.map((v, axis) =>
        v - entry.bindSegments[joint][endpoint][axis])) < 1e-6,
      'Joint ' + joint + ' bind root must match the actual villager vertex transform');
    }
    assert.ok(errors[joint] < 1e-6,
      'Unchanged joint ' + joint + ' displaced original vertices by ' + errors[joint] + 'm');
    // XYZ rows must be identity. The fourth row intentionally stores normal
    // metadata, so demanding a literal 4x4 identity would reject valid palettes.
    for (const index of [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14]) {
      const expected = index === 0 || index === 5 || index === 10 ? 1 : 0;
      assert.ok(Math.abs(palette[joint * 16 + index] - expected) < 1e-6,
        'Initial XYZ transform is identity for joint ' + joint + ', element ' + index);
    }
  }
  assert.equal(JSON.stringify(p), f.before, 'Palette calculation cannot mutate authority');
  return palette;
}

test('stationary work with a target at the feet preserves its initial 13-joint pose', t => {
  requireFrozenIdentity(fixture(), t);
});

test('nonzero travel headings cannot override the real work focus at bind time', t => {
  for (const target of [[6.4, -3.1], [-1.2, -8.4], [3.1, .2]]) {
    requireFrozenIdentity(fixture({ target }), t);
  }
});

test('a forge worker binds to its actual anvil focus', t => {
  requireFrozenIdentity(fixture({ job: 'craftsperson', activity: 'Making household goods',
    target: [3.3, -2], fixtureForge: { anvil: [1.1, -5.3], local: [.2, .63, .48] } }), t);
});

test('unloaded travel follows the next waypoint and preserves all initial joints', t => {
  const f = fixture({ activity: 'Traveling to gatherer work',
    target: [-3, 7], path: [[5.1, -5.4], [-3, 7]] });
  requireFrozenIdentity(f, t);
  assert.ok(Math.abs(f.entry.angle - Math.atan2(1.9, -.7)) < 1e-12);
});

test('an escrowed courier keeps the real route-facing body and separate live cart', t => {
  const f = fixture({ activity: 'Traveling to market',
    target: [-3, 7], path: [[5.1, -5.4], [-3, 7]],
    delivery: { id: 'fixture-consignment', escrowed: true, stage: 'travel', amount: 3,
      destination: [-3, 7] } });
  requireFrozenIdentity(f, t);
  assert.equal(f.entry.separateLiveCart, true);
});

test('actual market unloading retains its existing unskinned foreground fallback', () => {
  const f = fixture({ activity: 'Unloading at market', target: [3.2, -4.7],
    delivery: { id: 'fixture-handoff', escrowed: true, stage: 'unloading', amount: 3,
      destination: [3.2, -4.7] } });
  assert.equal(f.context.isMarketUnloading(f.p), true);
  assert.equal(f.entry.skinned, false);
  assert.equal(f.entry.angle, f.context.realForegroundFacing(f.p));
  assert.equal(f.entry.bindSegments, undefined);
});

test('disabling skin leaves a busy CPU resident initial root delta at zero', () => {
  const f = fixture({ target: [-1.2, -8.4] }, false);
  assert.equal(f.entry.skinned, false);
  assert.equal(f.entry.angle, f.context.realForegroundFacing(f.p));
  assert.equal(f.entry.bindSegments, undefined);
});

test('unchanged work reuses the mesh and same palette without new rig solves', t => {
  const f = fixture(), first = f.context.workSkinDetailedMatrices(f.entry, f.p);
  f.context.foregroundResidentCache.set(0, f.entry);
  const counts = () => ({ mesh: f.context.meshBakes, rig: f.context.citizenRigBuilds,
    bind: f.context.foregroundSkinBindBuilds, palettes: f.context.workSkinPaletteAllocations,
    fills: f.context.workSkinPaletteFills });
  const initial = counts();
  for (let i = 0; i < 20; i++) {
    assert.equal(f.bind(), f.entry);
    assert.equal(f.context.workSkinDetailedMatrices(f.entry, f.p), first);
  }
  assert.deepEqual(counts(), initial);
  assert.deepEqual(initial, { mesh: 1, rig: 1, bind: 1, palettes: 1, fills: 1 });
  assert.equal(f.context.foregroundResidentReuses, 20);
  assert.equal(f.context.workSkinSameStateFrameHits, 20);
  assert.equal(JSON.stringify(f.p), f.before);
  t.diagnostic('21 unchanged draws: 1 mesh bake, 1 rig solve, 1 bind, 1 palette fill; 20 reuses');
});
