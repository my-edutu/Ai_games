'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MarbleRuntime, NamedRng, parseMarbleConfig, generateMarbleArena, generateChampionshipTiebreakArena,
  surfaceSupportAt, validateMarbleArena,
} = require('../../../../dist/games/marble-survival/src/index.js');

function arenaAt(round, count, seed = 'authored-course-contract', overrides = {}) {
  const config = parseMarbleConfig(overrides);
  const arena = generateMarbleArena(config, round, NamedRng.fromSeed(seed), count);
  return { config, arena };
}

function openIntervals(arena, obstacles, radius) {
  const occupied = obstacles.map(block => [Math.max(radius, block.x - radius),
    Math.min(arena.width - radius, block.x + block.width + radius)]).sort((a, b) => a[0] - b[0]);
  let cursor = radius;
  const output = [];
  for (const [left, right] of occupied) {
    if (left > cursor) output.push([cursor, left]);
    cursor = Math.max(cursor, right);
  }
  if (cursor < arena.width - radius) output.push([cursor, arena.width - radius]);
  return output;
}

test('authored venues publish distinct physical extents and valid actual entrant grids', () => {
  const entrants = [32, 16, 8, 4, 2];
  const arenas = entrants.map((count, round) => arenaAt(round, count));
  const raceExtents = arenas.filter(({ arena }) => arena.course.mode === 'race')
    .map(({ arena }) => `${arena.width}:${arena.height}`);
  assert.equal(new Set(raceExtents).size, raceExtents.length,
    'each racing stage has its own actual footprint, not only a different display name');
  for (const { arena, config } of arenas) {
    assert.equal(validateMarbleArena(arena, config).valid, true);
    for (const point of arena.spawnPoints) assert.ok(surfaceSupportAt(arena, point), 'every published start has real support');
    assert.ok(arena.obstacles.every(block => block.x >= 0 && block.y >= 0
      && block.x + block.width <= arena.width && block.y + block.height <= arena.height));
  }
  const final = arenas[4].arena;
  assert.ok(new Set(final.surfaces.map(surface => surface.x)).size > 2,
    'the championship includes genuine narrowing and widening support geometry');
  assert.ok(final.surfaces.some(surface => surface.slopeXPermille < 0));
  assert.ok(final.surfaces.some(surface => surface.slopeXPermille > 0));
});

test('Harbour, Clockwork and Skybridge remove protected straight paths through successive aperture rows', () => {
  for (const round of [0, 1, 3]) {
    const { arena, config } = arenaAt(round, round === 0 ? 32 : 16);
    const rows = new Map();
    for (const block of arena.obstacles.filter(block => block.id.startsWith(`aperture-${round}-`))) {
      if (!rows.has(block.y)) rows.set(block.y, []);
      rows.get(block.y).push(block);
    }
    assert.ok(rows.size >= (round === 3 ? 2 : 3));
    let common = [[config.marbleRadius, arena.width - config.marbleRadius]];
    for (const blocks of rows.values()) {
      const intervals = openIntervals(arena, blocks, config.marbleRadius);
      assert.ok(intervals.length >= 2, 'a row must offer more than one physical route');
      for (const [left, right] of intervals) {
        assert.ok(right - left >= 80, 'an aperture retains usable sphere clearance');
        assert.ok(arena.safeLanes.some(x => x > left && x < right),
          'the planner receives an actual clear center for every opening');
      }
      common = common.flatMap(a => intervals.map(b => [Math.max(a[0], b[0]), Math.min(a[1], b[1])])
        .filter(([left, right]) => right > left));
    }
    assert.deepEqual(common, [], 'no marble-sized straight line bypasses all physical aperture rows');
  }
});

test('Crown entrants begin with mirrored height and must converge through the shared throat', () => {
  const { arena, config } = arenaAt(4, 2);
  const [left, right] = arena.spawnPoints;
  assert.equal(left.y, right.y);
  assert.equal(left.x + right.x, arena.width);
  assert.equal(surfaceSupportAt(arena, left).elevation, surfaceSupportAt(arena, right).elevation,
    'neither starting slot begins with extra gravitational potential');
  const throat = arena.obstacles.filter(block => block.id.startsWith('crown-shared-throat-'));
  assert.equal(throat.length, 2);
  for (const point of [left, right]) assert.ok(throat.some(block => point.x + config.marbleRadius > block.x
    && point.x - config.marbleRadius < block.x + block.width), 'both original parallel lines meet an actual throat wall');
  const gap = throat[1].x - (throat[0].x + throat[0].width);
  assert.ok(gap > config.marbleRadius * 2 && gap < config.marbleRadius * 4,
    'one sphere fits comfortably while two cannot pass abreast');
  assert.ok(arena.rotors.length > 0 && arena.sweepers.length > 0);
  assert.ok(arena.obstacles.filter(block => block.id.startsWith('crown-convergence-wing-')).length >= 4,
    'narrow approaches have a collision-led recovery path before the missing floor');
});

test('Crown sudden death withdraws real support symmetrically within its physical heat', () => {
  const config = parseMarbleConfig();
  const arena = generateChampionshipTiebreakArena(config, NamedRng.fromSeed('crown-extra-heat'), 2);
  assert.equal(arena.roundIndex, 4);
  assert.equal(arena.course.mode, 'survival');
  assert.equal(arena.course.title, 'Crown sudden death');
  assert.equal(validateMarbleArena(arena, config).valid, true);
  assert.equal(arena.spawnPoints[0].y, arena.spawnPoints[1].y);
  assert.equal(arena.spawnPoints[0].x + arena.spawnPoints[1].x, arena.width);
  const area = tick => arena.surfaces.filter(surface => surface.deactivatesAtRoundTick === undefined
    || surface.deactivatesAtRoundTick > tick).reduce((sum, surface) => sum + surface.width * surface.height, 0);
  const stages = [...new Set(arena.surfaces.map(surface => surface.deactivatesAtRoundTick).filter(Number.isFinite))].sort((a, b) => a - b);
  assert.ok(stages.length >= 3 && stages.at(-1) < config.tickRate * 30);
  for (const tick of stages) assert.ok(area(tick) < area(tick - 1), 'each withdrawal removes collision support at its published time');
  assert.ok(area(stages.at(-1)) > 0, 'the heat retains a physically contestable final refuge');
  for (const surface of arena.surfaces) {
    const center = { x: surface.x + surface.width / 2, y: surface.y + surface.height / 2 };
    const mirrored = { x: arena.width - center.x, y: center.y };
    for (const tick of [0, ...stages]) assert.equal(!!surfaceSupportAt(arena, center, tick), !!surfaceSupportAt(arena, mirrored, tick));
  }
});

test('machine choices are reproducible before play and preserve published motion bounds', () => {
  for (const round of [0, 1, 2, 3, 4]) {
    const a = arenaAt(round, round === 4 ? 2 : 8, 'phase-contract').arena;
    const b = arenaAt(round, round === 4 ? 2 : 8, 'phase-contract').arena;
    assert.deepEqual(a, b);
    for (const rotor of a.rotors) {
      assert.ok(rotor.x - rotor.halfLength - rotor.radius >= 0 && rotor.x + rotor.halfLength + rotor.radius <= a.width);
      assert.ok(rotor.y - rotor.halfLength - rotor.radius >= 0 && rotor.y + rotor.halfLength + rotor.radius <= a.height);
    }
    for (const gate of a.sweepers) {
      const dx = gate.axis === 'x' ? gate.amplitude : 0, dy = gate.axis === 'y' ? gate.amplitude : 0;
      assert.ok(gate.baseX - dx >= 0 && gate.baseX + gate.width + dx <= a.width);
      assert.ok(gate.baseY - dy >= 0 && gate.baseY + gate.height + dy <= a.height);
    }
  }
});

test('the Crown clock clears its supporting banks throughout a rotation on long and compact courses', () => {
  for (const worldHeight of [8000, 16000, 96000]) {
    const { arena } = arenaAt(4, 2, 'clock-footing', { worldHeight });
    const arm = arena.rotors[0];
    const reach = arm.halfLength + arm.radius;
    assert.ok(arm.y - reach > Math.round(arena.height * 0.48));
    assert.ok(arm.y + reach < Math.round(arena.height * 0.62));
    for (let sample = 0; sample < 128; sample++) {
      const angle = sample * Math.PI * 2 / 128;
      const support = surfaceSupportAt(arena, { x: arm.x + Math.cos(angle) * reach,
        y: arm.y + Math.sin(angle) * reach });
      assert.ok(support);
      assert.ok(arm.centerElevation - arm.radius >= support.elevation,
        'the real capsule bottom clears the highest floor anywhere under its sweep');
    }
  }
});

test('representative participant populations retain separated starts in every generated format', () => {
  for (const rosterSize of [8, 16, 32, 64]) {
    const config = parseMarbleConfig({ rosterSize });
    for (const round of [0, 1, 2, 3, 4]) {
      const count = round === 0 ? rosterSize : Math.max(2, config.roundQuotas[round - 1]);
      const arena = generateMarbleArena(config, round, NamedRng.fromSeed(`population-${rosterSize}-${round}`), count);
      assert.equal(validateMarbleArena(arena, config).valid, true);
    }
    const sudden = generateChampionshipTiebreakArena(config, NamedRng.fromSeed(`population-sudden-${rosterSize}`), Math.min(4, rosterSize));
    assert.equal(validateMarbleArena(sudden, config).valid, true);
  }
});

test('a production Crown heat creates real clock and competitor encounters from either mirrored slot', () => {
  for (const reverse of [false, true]) {
    const runtime = MarbleRuntime.create({ roundIntroTicks: 0, roundResultTicks: 0 }, 'crown-course-0');
    const state = runtime.state;
    state.roundIndex = 4; state.roundNumber = 5; state.currentQuota = 1;
    state.roundTick = 0; state.tick = 0; state.tournamentTick = 0; state.lifecycle = 'active';
    state.roundEntrantIds = [0, 1]; state.activeIds = [0, 1]; state.qualifiedIds = [];
    state.eliminatedIds = state.marbles.slice(2).map(marble => marble.id); state.roundResults = [];
    state.roundIntroRemaining = 0; state.roundResultRemaining = 0;
    state.arena = generateMarbleArena(runtime.config, 4, runtime.rng, 2);
    for (const [index, marble] of state.marbles.entries()) {
      marble.status = index < 2 ? 'active' : 'eliminated';
      marble.roundStatus = index < 2 ? 'racing' : 'out';
      if (index >= 2) continue;
      marble.position = { ...state.arena.spawnPoints[reverse ? 1 - index : index] };
      marble.elevation = surfaceSupportAt(state.arena, marble.position).elevation;
      marble.velocity = { x: 0, y: 0 }; marble.verticalVelocity = 0; marble.grounded = true;
      marble.finishCrossing = null; marble.lastPhysicsTick = -1;
    }
    runtime.drainEvents();
    let clockContacts = 0, competitorContacts = 0, steps = 0;
    while (!['tournament-result', 'quarantined'].includes(runtime.state.lifecycle) && steps++ < 7000) {
      runtime.step();
      for (const event of runtime.drainEvents()) if (event.type === 'physics-contact' && event.data.impulse > 1) {
        if (event.data.colliderId === 'crown-clock-arm') clockContacts++;
        if (event.data.kind === 'marble') competitorContacts++;
      }
    }
    assert.equal(runtime.state.lifecycle, 'tournament-result', 'the real authority must resolve the heat without quarantine');
    assert.ok(clockContacts > 0 && competitorContacts > 0, 'physical encounters replace the old independent, untouched lines');
    assert.equal(runtime.state.result.kind, 'champion');
    const winner = runtime.state.marbles.find(marble => marble.id === runtime.state.result.championId);
    assert.ok(winner.finishCrossing, 'this reproducible representative final is decided by a simulated finish crossing');
  }
});
