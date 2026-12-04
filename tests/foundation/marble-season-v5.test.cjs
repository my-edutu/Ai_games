'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MarbleRuntime,
  createInitialMarbleState,
  createMarbleSnapshot,
  restoreMarbleSnapshot,
  marbleStateChecksum,
  parseMarbleConfig,
  targetVectorForMarble,
} = require('../../dist/games/marble-survival/src/index.js');

const SHORT = { rosterSize: 4, roundQuotas: [2, 2, 2, 2, 1], roundIntroTicks: 0, roundResultTicks: 3, intermissionTicks: 3 };
const identities = state => state.marbles.map(({ id, seedRank, name, number, palette, pattern, icon, archetype, traits }) =>
  ({ id, seedRank, name, number, palette, pattern, icon, archetype, traits }));

test('v5 declares the course scale, gravity, and deliberate result pacing', () => {
  const config = parseMarbleConfig();
  assert.equal(config.worldHeight, 96_000);
  assert.equal(config.gravityPerTick, 3);
  assert.equal(config.frictionPermille, 999);
  assert.equal(config.roundTimeoutTicks, 3_600);
  assert.equal(config.roundIntroTicks, 180);
  assert.equal(config.roundResultTicks, 150);
  assert.equal(config.intermissionTicks, 240);
  assert.throws(() => parseMarbleConfig({ roundResultTicks: -1 }), /roundResultTicks/);
  assert.throws(() => parseMarbleConfig({ roundResultTicks: 1.5 }), /roundResultTicks/);
  assert.equal(MarbleRuntime.create(SHORT, 'version-v5').state.determinismVersion, 'marble-physics-v5');
});

test('restart preserves season identity, careers and aggregate records while resetting run statistics', () => {
  const runtime = MarbleRuntime.create(SHORT, 'stable-season');
  const originalIdentities = identities(runtime.state);
  const firstTournamentSeed = runtime.state.tournamentSeed;
  const seasonId = runtime.state.season?.id;
  assert.ok(seasonId, 'a season has a stable identifier');
  assert.deepEqual(runtime.state.marbles[0].career, { tournaments: 0, championships: 0, qualifications: 0 });
  runtime.state.marbles[0].career = { tournaments: 4, championships: 2, qualifications: 11 };
  runtime.state.marbles[0].impactCount = 12;
  runtime.state.marbles[0].recoveryCount = 3;
  runtime.state.marbles[0].overtakes = 7;
  runtime.state.marbles[0].shieldCharges = 2;
  runtime.state.records = { eligible: false, category: 'assisted', fastestTournamentTicks: 900,
    closestFinishGap: 2, championStreak: 2, lastChampionId: 0 };
  runtime.state.season.completedTournaments = 4;
  runtime.state.season.recentResults = [{ runIndex: 0, kind: 'champion', championId: 0, tournamentTicks: 900 }];
  const savedCareer = structuredClone(runtime.state.marbles[0].career);
  const savedSeason = structuredClone(runtime.state.season);
  runtime.restart();
  assert.deepEqual(identities(runtime.state), originalIdentities);
  assert.notEqual(runtime.state.tournamentSeed, firstTournamentSeed);
  assert.equal(runtime.state.runIndex, 1);
  assert.deepEqual(runtime.state.marbles[0].career, savedCareer);
  assert.deepEqual(runtime.state.season, savedSeason);
  assert.deepEqual(runtime.state.records, { eligible: true, category: 'standard', fastestTournamentTicks: 900,
    closestFinishGap: 2, championStreak: 2, lastChampionId: 0 });
  for (const marble of runtime.state.marbles) {
    assert.equal(marble.impactCount, 0);
    assert.equal(marble.recoveryCount, 0);
    assert.equal(marble.overtakes, 0);
    assert.equal(marble.shieldCharges, 0);
    assert.equal(marble.finishTick, null);
    assert.deepEqual(marble.velocity, { x: 0, y: 0 });
  }
  assert.deepEqual(identities(createInitialMarbleState(runtime.config, 'stable-season', 7).state), originalIdentities);
});

test('initial course placement uses real support elevation and a seeded spawn permutation', () => {
  const runtime = MarbleRuntime.create(SHORT, 'supported-spawn');
  assert.deepEqual(runtime.state.roundEntrantIds, runtime.state.activeIds);
  assert.equal(runtime.state.roundResultRemaining, 0);
  assert.ok(runtime.state.arena.surfaces?.length, 'generated v5 courses declare physical support surfaces');
  for (const marble of runtime.state.marbles) {
    const heights = runtime.state.arena.surfaces.filter(surface =>
      marble.position.x >= surface.x && marble.position.x <= surface.x + surface.width
      && marble.position.y >= surface.y && marble.position.y <= surface.y + surface.height)
      .map(surface => Math.round(surface.baseElevation
        + (marble.position.x - surface.x) * surface.slopeXPermille / 1000
        + (marble.position.y - surface.y) * surface.slopeYPermille / 1000));
    assert.ok(heights.includes(marble.elevation), `marble ${marble.id} must start on its declared support`);
    assert.equal(marble.grounded, true);
  }
  const twin = MarbleRuntime.create(SHORT, 'supported-spawn');
  assert.equal(marbleStateChecksum(runtime.state), marbleStateChecksum(twin.state));
  assert.notDeepEqual(runtime.state.marbles.map(m => m.position), runtime.state.arena.spawnPoints,
    'roster order must not permanently select starting slots');
});

test('round results hold for their configured ticks before the next course starts', () => {
  const runtime = MarbleRuntime.create(SHORT, 'result-hold');
  runtime.state.lifecycle = 'round-result';
  runtime.state.roundResultRemaining = 3;
  runtime.state.qualifiedIds = [0, 1];
  runtime.state.activeIds = [];
  runtime.state.marbles.forEach(m => { m.status = m.id < 2 ? 'qualified' : 'eliminated'; m.roundStatus = m.id < 2 ? 'finished' : 'out'; });
  const positions = runtime.state.marbles.map(m => ({ ...m.position }));
  const tournamentTick = runtime.state.tournamentTick;
  for (let remaining = 2; remaining >= 0; remaining--) {
    runtime.step();
    assert.equal(runtime.state.lifecycle, 'round-result');
    assert.equal(runtime.state.roundResultRemaining, remaining);
    assert.equal(runtime.state.roundIndex, 0);
    assert.equal(runtime.state.tournamentTick, tournamentTick, 'presentation hold does not inflate tournament performance time');
    assert.deepEqual(runtime.state.marbles.map(m => m.position), positions);
  }
  runtime.step();
  assert.equal(runtime.state.lifecycle, 'active');
  assert.equal(runtime.state.roundIndex, 1);
  assert.deepEqual(runtime.state.roundEntrantIds, [0, 1]);
});

test('all-out tournaments report no winner and restart after a bounded intermission', () => {
  const runtime = MarbleRuntime.create(SHORT, 'no-survivors-v5');
  runtime.state.arena.hazards = [{ id: 'all-out-fixture', kind: 'kill-zone', x: -100_000, y: -100_000, width: 300_000, height: 300_000 }];
  runtime.step();
  assert.equal(runtime.state.lifecycle, 'tournament-result');
  assert.equal(runtime.state.result.kind, 'no-winner');
  assert.equal(runtime.state.result.reason, 'no-survivors');
  assert.equal(runtime.state.season.completedTournaments, 1);
  assert.deepEqual(runtime.state.season.recentResults.map(r => [r.kind, r.championId]), [['no-winner', null]]);
  const careerTotals = runtime.state.marbles.map(m => ({ ...m.career }));
  const restored = restoreMarbleSnapshot(createMarbleSnapshot(runtime));
  runtime.step();
  restored.step();
  assert.equal(runtime.state.lifecycle, 'intermission');
  for (let i = 0; i < SHORT.intermissionTicks; i++) { runtime.step(); restored.step(); }
  assert.equal(runtime.state.runIndex, 1);
  assert.equal(runtime.state.lifecycle, 'active');
  assert.equal(runtime.state.season.completedTournaments, 1, 'intermission and restart do not count the result twice');
  assert.deepEqual(runtime.state.marbles.map(m => m.career), careerTotals);
  assert.equal(marbleStateChecksum(restored.state), marbleStateChecksum(runtime.state), 'restored all-out history survives the same restart');
});

test('course agents never use a forward motor or airborne steering and choose geometry rather than ID parity', () => {
  const runtime = MarbleRuntime.create(SHORT, 'grounded-policy');
  const state = runtime.state;
  for (const marble of state.marbles) {
    const action = targetVectorForMarble(state, marble.id);
    assert.equal(action.y, 0);
    assert.ok(Math.abs(action.x) <= 200);
    marble.grounded = false;
    assert.deepEqual(targetVectorForMarble(state, marble.id), { x: 0, y: 0 });
    marble.grounded = true;
  }
  const one = state.marbles[0], two = state.marbles[1];
  two.position = { ...one.position };
  two.velocity = { ...one.velocity };
  two.traits = { ...one.traits };
  assert.deepEqual(targetVectorForMarble(state, one.id), targetVectorForMarble(state, two.id),
    'equivalent physical observations and personality must not select routes by roster parity');
  state.arena.course = { mode: 'survival', title: 'Interior steering fixture', killElevation: -5_000 };
  state.arena.surfaces = [{ id: 'island', x: 4_000, y: 5_000, width: 8_000, height: 6_000,
    baseElevation: 0, slopeXPermille: 0, slopeYPermille: 0 }];
  one.position = { x: 4_050, y: 5_050 };
  one.velocity = { x: 0, y: 0 };
  const interior = targetVectorForMarble(state, one.id);
  assert.ok(interior.x > 0 && interior.x <= 200 && interior.y > 0 && interior.y <= 200,
    'survival steering seeks the physical island interior with bounded force');
  one.grounded = false;
  assert.deepEqual(targetVectorForMarble(state, one.id), { x: 0, y: 0 });
});

test('bounded race steering anticipates a visible gate without responding to distant geometry', () => {
  const runtime = MarbleRuntime.create(SHORT, 'finite-awareness');
  const state = runtime.state, marble = state.marbles[0];
  marble.position = { x: 12_000, y: 60_000 };
  marble.velocity = { x: 0, y: -200 };
  state.arena.hazards = [];
  state.arena.safeLanes = [6_000, 18_000];
  state.arena.surfaces = [{ id: 'approach', x: 0, y: 0, width: state.arena.width, height: state.arena.height,
    baseElevation: 0, slopeXPermille: 0, slopeYPermille: 0 }];
  state.arena.obstacles = [{ id: 'visible-gate', kind: 'block', x: 9_000, y: 47_500, width: 6_000, height: 1_000 }];
  const visible = targetVectorForMarble(state, marble.id);
  assert.ok(visible.x < 0 && visible.x >= -200, 'a gate one second ahead requires an early bounded lateral choice');
  assert.equal(visible.y, 0);
  state.arena.obstacles[0].y = 20_000;
  assert.deepEqual(targetVectorForMarble(state, marble.id), { x: 0, y: 0 },
    'geometry outside the observation horizon must not dictate the current line');
});

test('v5 snapshot restore continues exact replay and explicitly rejects v4 snapshots', () => {
  const runtime = MarbleRuntime.create(SHORT, 'checkpoint-v5');
  for (let i = 0; i < 120; i++) runtime.step();
  const snapshot = createMarbleSnapshot(runtime);
  assert.equal(snapshot.deterministicVersion, 'marble-physics-v5');
  const restored = restoreMarbleSnapshot(snapshot);
  for (let i = 0; i < 180; i++) { runtime.step(); restored.step(); }
  assert.equal(marbleStateChecksum(restored.state), marbleStateChecksum(runtime.state));
  assert.deepEqual(restored.getPendingEvents(), runtime.getPendingEvents());
  assert.throws(() => restoreMarbleSnapshot({ ...snapshot, deterministicVersion: 'marble-physics-v4' }),
    error => error?.code === 'version' && /v4/.test(error.message));
});

test('JSON checkpoints preserve replay and events across an actual marble contact', () => {
  const runtime = MarbleRuntime.create(SHORT, 'wire-checkpoint-v5');
  runtime.state.marbles[1].position = { ...runtime.state.marbles[0].position,
    x: runtime.state.marbles[0].position.x + runtime.config.marbleRadius };
  runtime.state.marbles[1].elevation = runtime.state.marbles[0].elevation;
  runtime.step();
  assert.ok(runtime.getPendingEvents().some(event => event.type === 'physics-contact'));
  const snapshot = createMarbleSnapshot(runtime);
  const serialized = JSON.stringify(snapshot);
  const restored = restoreMarbleSnapshot(JSON.parse(serialized));
  assert.equal(marbleStateChecksum(restored.state), marbleStateChecksum(runtime.state));
  assert.deepEqual(restored.getPendingEvents(), runtime.getPendingEvents());
  for (let i = 0; i < 60; i++) { runtime.step(); restored.step(); }
  assert.equal(marbleStateChecksum(restored.state), marbleStateChecksum(runtime.state));
  assert.equal(JSON.stringify(snapshot), serialized, 'continuing a live run does not mutate its checkpoint');
});

test('v5 checkpoints accept physical open-edge falls and reject corrupt season contracts', () => {
  const runtime = MarbleRuntime.create(SHORT, 'open-edge-checkpoint');
  const marble = runtime.state.marbles[0];
  marble.position = { x: -500, y: 10_000 };
  marble.elevation = -1_200;
  marble.verticalVelocity = -40;
  marble.grounded = false;
  const restored = restoreMarbleSnapshot(createMarbleSnapshot(runtime));
  assert.equal(restored.state.marbles[0].elevation, -1_200);
  assert.equal(marbleStateChecksum(restored.state), marbleStateChecksum(runtime.state));
  for (const mutate of [
    state => { state.marbles[0].career.tournaments = -1; },
    state => { state.marbles[0].career = null; },
    state => { state.roundEntrantIds.push(999); },
    state => { state.roundResultRemaining = -1; },
    state => { state.marbles[0].elevation = -100; state.marbles[0].grounded = true; },
    state => { state.marbles[0].elevation = -100_000; state.marbles[0].grounded = false; },
    state => { state.season.recentResults = [{ runIndex: 0, kind: 'champion', championId: 999, tournamentTicks: 300 }]; },
  ]) {
    const invalid = MarbleRuntime.create(SHORT, 'invalid-contract');
    mutate(invalid.state);
    assert.throws(() => restoreMarbleSnapshot(createMarbleSnapshot(invalid)), error => error?.code === 'state');
  }
});

test('checkpoints reject nonfinite authority before JSON can turn corruption into null', () => {
  for (const mutate of [
    state => { state.records.fastestTournamentTicks = Infinity; },
    state => { state.records.closestFinishGap = NaN; },
    state => { state.marbles[0].traits.massPermille = NaN; },
  ]) {
    const runtime = MarbleRuntime.create(SHORT, 'nonfinite-checkpoint');
    mutate(runtime.state);
    assert.throws(() => createMarbleSnapshot(runtime), error => error?.code === 'state');
    assert.throws(() => marbleStateChecksum(runtime.state), /non-finite/i);
  }
});

test('checkpoints reconcile membership, lifecycle, identity, and season career totals', () => {
  for (const mutate of [
    state => { state.qualifiedIds = [state.activeIds[0]]; },
    state => { state.result = { kind: 'technical', reason: 'forged', tournamentTicks: 0, recordCategory: 'standard' }; },
    state => { state.marbles[0].career = { tournaments: 100, championships: 99, qualifications: 100 }; },
    state => { state.marbles[0].traits.massPermille += 1; },
    state => { state.marbles[0].name = state.marbles[1].name; },
    state => { state.season.completedTournaments = 1; state.marbles.forEach(m => { m.career.tournaments = 1; }); },
  ]) {
    const runtime = MarbleRuntime.create(SHORT, 'reconciled-checkpoint');
    mutate(runtime.state);
    assert.throws(() => restoreMarbleSnapshot(createMarbleSnapshot(runtime)), error => error?.code === 'state');
  }
});
