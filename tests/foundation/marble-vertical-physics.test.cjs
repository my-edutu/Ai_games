'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MarbleRuntime,
  NamedRng,
  createMarbleSnapshot,
  restoreMarbleSnapshot,
  generateMarbleArena,
  marbleStateChecksum,
  parseMarbleConfig,
  stepMarblePhysics,
  surfaceSupportAt,
} = require('../../dist/games/marble-survival/src/index.js');

test('physics v5 initializes supported vertical state and versioned snapshot contract', () => {
  const config = parseMarbleConfig({
    rosterSize: 4,
    roundQuotas: [2, 1, 1, 1, 1],
    roundIntroTicks: 0,
  });

  assert.equal(config.gravityPerTick, 3);
  assert.equal(config.maxVerticalSpeed, 480);

  const runtime = MarbleRuntime.create(config, 'vertical-contract');
  assert.equal(runtime.state.determinismVersion, 'marble-physics-v5');

  for (const marble of runtime.state.marbles) {
    const support = surfaceSupportAt(runtime.state.arena, marble.position);
    assert.ok(support, 'initial marbles require an actual declared support surface');
    assert.equal(marble.elevation, support.elevation);
    assert.equal(marble.verticalVelocity, 0);
    assert.equal(marble.grounded, true);
    assert.equal(Number.isSafeInteger(marble.elevation), true);
    assert.equal(Number.isSafeInteger(marble.verticalVelocity), true);
  }

  const snapshot = createMarbleSnapshot(runtime);
  assert.equal(snapshot.deterministicVersion, 'marble-physics-v5');
  assert.equal(snapshot.payload.state.determinismVersion, 'marble-physics-v5');
});

test('clockwork generation contains a bounded authoritative ramp with accessible jump and supported bypass routes', () => {
  const config = parseMarbleConfig({
    rosterSize: 8,
    roundQuotas: [4, 2, 1, 1, 1],
  });
  const arena = generateMarbleArena(config, 1, NamedRng.fromSeed('factory-ramp-generation'));

  assert.ok(Array.isArray(arena.ramps));
  assert.ok(arena.ramps.length >= 1);
  const ramp = arena.ramps[0];
  assert.equal(ramp.kind, 'ramp');
  assert.equal(ramp.axis, 'y');
  assert.ok(Number.isSafeInteger(ramp.startElevation));
  assert.ok(Number.isSafeInteger(ramp.endElevation));
  assert.notEqual(ramp.startElevation, ramp.endElevation);
  assert.ok(ramp.x >= 0 && ramp.x + ramp.width <= arena.width);
  assert.ok(ramp.y >= 0 && ramp.y + ramp.height <= arena.height);

  const jumpLanes=arena.safeLanes.filter(lane=>lane>=ramp.x+config.marbleRadius
    &&lane<=ramp.x+ramp.width-config.marbleRadius);
  const bypassLanes=arena.safeLanes.filter(lane=>lane<=ramp.x-config.marbleRadius
    ||lane>=ramp.x+ramp.width+config.marbleRadius);
  assert.ok(jumpLanes.length>0,'the authored ramp must have an accessible jump route');
  assert.ok(bypassLanes.length>0,'the authored course must also expose a supported bypass');
  assert.equal(jumpLanes.length+bypassLanes.length,arena.safeLanes.length,
    'every published route candidate must clear either side of the ramp edge by a marble radius');
  for(const lane of arena.safeLanes) {
    const jumping=jumpLanes.includes(lane);
    for(const fraction of [0,.25,.5,.75,1]) {
      const y=Math.round(ramp.y+ramp.height*fraction),support=surfaceSupportAt(arena,{x:lane,y});
      assert.ok(support,`route ${lane} needs actual support at ramp station ${fraction}`);
      if(jumping) {
        const expected=ramp.startElevation+Math.round((ramp.endElevation-ramp.startElevation)*(y-ramp.y)/ramp.height);
        assert.equal(support.elevation,expected);
        if(fraction>0&&fraction<1)assert.equal(support.surfaceId,ramp.id,'the raised interior must be the published ramp');
      } else assert.notEqual(support.surfaceId,ramp.id,'a bypass must use the authored deck beside the ramp');
    }
  }
});

test('ramp traversal changes authoritative elevation and stays replay deterministic', () => {
  const runtime = MarbleRuntime.create({
    rosterSize: 2,
    roundQuotas: [1, 1, 1, 1, 1],
    roundIntroTicks: 0,
    frictionPermille: 1_000,
    gravityPerTick: 18,
    worldHeight: 16_000,
  }, 'vertical-ramp-replay');

  const state = structuredClone(runtime.state);
  state.arena.obstacles = [];
  state.arena.bumpers = [];
  state.arena.hazards = [];
  state.arena.windZones = [];
  state.arena.sweepers = [];
  delete state.arena.course;
  state.arena.surfaces = [];
  state.arena.rotors = [];
  for (const marble of state.marbles) {
    marble.elevation = 0; marble.verticalVelocity = 0; marble.grounded = true;
  }
  state.arena.ramps = [{
    id: 'test-ramp',
    kind: 'ramp',
    x: 9_000,
    y: 9_000,
    width: 6_000,
    height: 3_000,
    axis: 'y',
    startElevation: 1_200,
    endElevation: 0,
  }];
  state.activeIds = [0];
  state.marbles[1].status = 'eliminated';
  state.marbles[1].roundStatus = 'out';
  state.eliminatedIds = [1];
  const marble = state.marbles[0];
  marble.position = { x: 12_000, y: 12_500 };
  marble.velocity = { x: 0, y: -300 };
  marble.elevation = 0;
  marble.verticalVelocity = 0;
  marble.grounded = true;

  let left = state;
  let right = structuredClone(state);
  let peakElevation = 0;
  const actions = [{
    marbleId: 0,
    steerX: 0,
    steerY: 0,
    boostPermille: 1_000,
    intent: 'holding-line',
    confidence: 'high',
  }];

  for (let tick = 0; tick < 24; tick += 1) {
    const nextLeft = stepMarblePhysics(left, actions);
    const nextRight = stepMarblePhysics(right, actions);
    assert.equal(nextLeft.integrityIssue, undefined);
    assert.equal(nextRight.integrityIssue, undefined);
    assert.equal(marbleStateChecksum(nextLeft.state), marbleStateChecksum(nextRight.state), `vertical tick ${tick}`);
    left = nextLeft.state;
    right = nextRight.state;
    peakElevation = Math.max(peakElevation, left.marbles[0].elevation);
  }

  assert.ok(peakElevation >= 800, `expected meaningful ramp elevation, got ${peakElevation}`);
  assert.ok(left.marbles[0].elevation >= 0);
  assert.ok(Math.abs(left.marbles[0].verticalVelocity) <= left.config.maxVerticalSpeed);
});
test('v5 snapshots restore, while pre-upgrade v3 and v4 physics checkpoints fail closed', () => {
  const runtime = MarbleRuntime.create({
    rosterSize: 4,
    roundQuotas: [2, 1, 1, 1, 1],
    roundIntroTicks: 0,
  }, 'gauntlet-determinism-version');
  const current = createMarbleSnapshot(runtime);
  assert.equal(current.deterministicVersion, 'marble-physics-v5');
  const restored = restoreMarbleSnapshot(current);
  assert.equal(restored.state.determinismVersion, 'marble-physics-v5');
  assert.equal(marbleStateChecksum(restored.state), marbleStateChecksum(runtime.state));

  // Both older solvers have incompatible force, support and result semantics.
  for (const version of ['marble-physics-v3', 'marble-physics-v4']) {
    const legacy = { ...current, deterministicVersion: version };
    assert.throws(
      () => restoreMarbleSnapshot(legacy),
      error => error && error.code === 'version',
      'old physics replays must never be treated as current v5 authority',
    );
  }
});
