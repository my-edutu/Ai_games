'use strict';

// These cases reproduce observed defects in the real streamed authority at
// 0e42eb4bd5020c84bc3c66f448087d2b81fc12f3. They deliberately import the same
// compiled TypeScript module as serve-complete-runtime.cjs, not the historical
// stand-alone campaign model used by game7.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MarbleRuntime,
  NamedRng,
  advanceMarbleRound,
  applyTournamentRules,
  generateMarbleArena,
  parseMarbleConfig,
  stepMarblePhysics,
  validateMarbleArena,
} = require('../../../../dist/games/marble-survival/src/index.js');

function isolatedState(seed) {
  const runtime = MarbleRuntime.create({
    rosterSize: 2,
    roundQuotas: [1, 1, 1, 1, 1],
    roundIntroTicks: 0,
    frictionPermille: 1000,
  }, seed);
  const state = structuredClone(runtime.state);
  for (const key of ['obstacles', 'bumpers', 'hazards', 'windZones', 'sweepers', 'ramps']) {
    state.arena[key] = [];
  }
  state.marbles.forEach((marble, index) => {
    marble.position = { x: 10000 + index * 5000, y: 8000 };
    marble.velocity = { x: 0, y: 0 };
    marble.traits.topSpeed = 360;
    marble.elevation = 0;
    marble.verticalVelocity = 0;
    marble.grounded = true;
  });
  return state;
}

function idleActions(state) {
  return state.activeIds.map(marbleId => ({
    marbleId,
    steerX: 0,
    steerY: 0,
    boostPermille: 1000,
    intent: 'holding-line',
    confidence: 'high',
  }));
}

function advanceWithEntrants(entrantIds, nextRoundIndex) {
  const runtime = MarbleRuntime.create({}, 'gauntlet-20261204-start-grid');
  const state = structuredClone(runtime.state);
  state.roundIndex = nextRoundIndex - 1;
  state.roundNumber = nextRoundIndex;
  state.currentQuota = state.config.roundQuotas[state.roundIndex];
  state.lifecycle = 'round-result';
  state.activeIds = [];
  state.qualifiedIds = [...entrantIds];
  for (const marble of state.marbles) {
    marble.status = entrantIds.includes(marble.id) ? 'qualified' : 'eliminated';
    marble.roundStatus = entrantIds.includes(marble.id) ? 'finished' : 'out';
  }
  const result = advanceMarbleRound(state, runtime.rng).state;
  return {
    state: result,
    entrants: result.marbles.filter(marble => result.activeIds.includes(marble.id)),
  };
}

test('finish order uses the actual crossing before a later collision changes velocity', t => {
  const state = isolatedState('gauntlet-20261204-post-line-contact');
  state.roundIndex = 4;
  state.roundNumber = 5;
  state.currentQuota = 1;
  state.arena.obstacles = [{
    id: 'past-finish-block', kind: 'block', x: 9900, y: 800, width: 200, height: 20,
  }];
  state.marbles[0].position = { x: 10000, y: 1400 };
  state.marbles[0].velocity = { x: 0, y: -360 };
  state.marbles[1].position = { x: 15000, y: 1350 };
  state.marbles[1].velocity = { x: 0, y: -300 };

  const finishPlane = state.arena.finishY + state.config.marbleRadius;
  const trueCrossings = state.marbles.map(marble =>
    (marble.position.y - finishPlane) / -marble.velocity.y);
  assert.ok(trueCrossings[1] < trueCrossings[0], 'fixture marble 1 crosses first');

  const physics = stepMarblePhysics(state, idleActions(state));
  assert.equal(physics.integrityIssue, undefined);
  assert.ok(physics.contacts.some(contact =>
    contact.marbleId === 0 && contact.colliderId === 'past-finish-block'));
  const result = applyTournamentRules(physics.state, physics.contacts);
  t.diagnostic(JSON.stringify({
    finishPlane,
    trueCrossings,
    final: physics.state.marbles.map(marble => ({ id: marble.id, y: marble.position.y, vy: marble.velocity.y })),
    qualification: result.events.filter(event => event.type === 'marble-qualified'),
  }));
  assert.equal(result.state.result?.championId, 1,
    'a rebound after the finish must not turn a later crossing into fraction zero');
});

test('a marble below a pit lip cannot teleport onto the deck by moving sideways', t => {
  const state = isolatedState('gauntlet-20261204-pit-sidewall');
  state.activeIds = [0];
  state.marbles[1].status = 'eliminated';
  state.marbles[1].roundStatus = 'out';
  state.arena.hazards = [{
    id: 'open-well', kind: 'pit', x: 9000, y: 7000, width: 1000, height: 2000,
  }];
  const marble = state.marbles[0];
  marble.position = { x: 9900, y: 8000 };
  marble.velocity = { x: 300, y: 0 };
  marble.elevation = -250;
  marble.verticalVelocity = -100;
  marble.grounded = false;

  const physics = stepMarblePhysics(state, idleActions(state));
  assert.equal(physics.integrityIssue, undefined);
  const after = physics.state.marbles[0];
  t.diagnostic(JSON.stringify({ before: { x: 9900, elevation: -250, verticalVelocity: -100 },
    after: { x: after.position.x, elevation: after.elevation, verticalVelocity: after.verticalVelocity, grounded: after.grounded },
    contacts: physics.contacts }));
  assert.ok(after.elevation < 0,
    'without upward momentum or an authored lift, crossing the pit wall cannot add 250 units of height');
});

test('opposing fast marbles collide when their swept spheres graze between substeps', t => {
  const state = isolatedState('gauntlet-20261204-pair-sweep');
  state.marbles[0].position = { x: 10000, y: 8000 };
  state.marbles[0].velocity = { x: 360, y: 0 };
  state.marbles[1].position = { x: 10250, y: 8555 };
  state.marbles[1].velocity = { x: -360, y: 0 };

  const radiusSum = state.config.marbleRadius * 2;
  const minimumSweptDistance = Math.abs(state.marbles[1].position.y - state.marbles[0].position.y);
  assert.ok(minimumSweptDistance < radiusSum, 'the continuous paths overlap before passing each other');
  const physics = stepMarblePhysics(state, idleActions(state));
  assert.equal(physics.integrityIssue, undefined);
  t.diagnostic(JSON.stringify({ radiusSum, minimumSweptDistance,
    final: physics.state.marbles.map(marble => ({ id: marble.id, ...marble.position })), contacts: physics.contacts }));
  assert.ok(physics.contacts.some(contact => contact.kind === 'marble'),
    'endpoint-only overlap checks must not miss the 555-unit closest approach of 560-unit spheres');
});

test('a final with no surviving competitors cannot emit an undefined champion', t => {
  const state = isolatedState('gauntlet-20261204-empty-final');
  state.roundIndex = 4;
  state.roundNumber = 5;
  state.currentQuota = 1;
  state.roundTick = state.config.roundTimeoutTicks;
  state.arena.hazards = [{
    id: 'final-kill-plane', kind: 'kill-zone', x: 5000, y: 5000, width: 15000, height: 5000,
  }];

  const result = applyTournamentRules(state, []);
  assert.equal(result.state.activeIds.length, 0);
  assert.equal(result.state.qualifiedIds.length, 0);
  t.diagnostic(JSON.stringify({ lifecycle: result.state.lifecycle, result: result.state.result,
    events: result.events.map(event => event.type) }));
  assert.notEqual(result.state.result?.kind, 'champion',
    'total elimination must close through an explicit no-winner outcome, never a fabricated champion');
  assert.equal(result.events.some(event => event.type === 'tournament-champion'), false);
});

test('the default championship keeps validated physical obstacles instead of silently falling back', t => {
  const config = parseMarbleConfig();
  const arena = generateMarbleArena(config, 4, NamedRng.fromSeed('broadcast-1'));
  const validation = validateMarbleArena(arena, config);
  assert.equal(validation.valid, true, JSON.stringify(validation.issues));
  t.diagnostic(JSON.stringify({ id: arena.id, fallbackUsed: arena.fallbackUsed,
    obstacles: arena.obstacles.length, bumpers: arena.bumpers.length, sweepers: arena.sweepers.length }));
  assert.equal(arena.fallbackUsed, false,
    'the ordinary mirrored final must satisfy its own clearance validator');
  assert.ok(arena.obstacles.length + arena.bumpers.length + arena.sweepers.length > 0,
    'the decisive final needs its authored physical challenge');
});

test('the final four uses the whole centered start grid for its four actual entrants', t => {
  const { state, entrants } = advanceWithEntrants([1, 8, 19, 30], 3);
  assert.equal(entrants.length, 4);
  const centerX = entrants.reduce((sum, marble) => sum + marble.position.x, 0) / entrants.length;
  const span = Math.max(...entrants.map(marble => marble.position.x))
    - Math.min(...entrants.map(marble => marble.position.x));
  t.diagnostic(JSON.stringify({ width: state.arena.width, centerX, span,
    entrants: entrants.map(marble => ({ id: marble.id, ...marble.position })) }));
  assert.ok(Math.abs(centerX - state.arena.width / 2) <= state.config.marbleRadius,
    'survivors must not inherit only the leftmost four slots of the original 32-racer grid');
  assert.ok(span >= state.arena.width / 3, 'the four-racer grid must provide a meaningful lateral spread');
});

test('the championship gives its two entrants mirrored starts at the same finish distance', t => {
  const { state, entrants } = advanceWithEntrants([7, 23], 4);
  assert.equal(entrants.length, 2);
  t.diagnostic(JSON.stringify({ width: state.arena.width,
    entrants: entrants.map(marble => ({ id: marble.id, ...marble.position })) }));
  assert.ok(Math.abs(entrants[0].position.x + entrants[1].position.x - state.arena.width) <= 1,
    'a mirrored duel must not start both finalists in the far-left original roster slots');
  assert.equal(entrants[0].position.y, entrants[1].position.y,
    'the finalists must start at the same physical distance from the finish');
});

test('automatic tournament renewal preserves each racer identity and personality', t => {
  const runtime = MarbleRuntime.create({}, 'broadcast-1');
  const identity = marble => ({
    id: marble.id, number: marble.number, name: marble.name, archetype: marble.archetype,
    palette: marble.palette, pattern: marble.pattern, icon: marble.icon, traits: marble.traits,
  });
  const before = structuredClone(runtime.state.marbles.map(identity));
  runtime.restart();
  const after = runtime.state.marbles.map(identity);
  t.diagnostic(JSON.stringify({ before: before.slice(0, 2), after: after.slice(0, 2) }));
  assert.equal(after.length, before.length);
  for (let index = 0; index < before.length; index += 1) {
    assert.deepEqual(after[index], before[index],
      `changing the course seed must preserve recognized racer ${before[index].id}`);
  }
});

test('a completed tournament record and champion history survive the next tournament', t => {
  const runtime = MarbleRuntime.create({ roundIntroTicks: 0 }, 'broadcast-1');
  const maximumSteps = (runtime.config.roundTimeoutTicks + 2) * runtime.config.roundQuotas.length;
  for (let step = 0; step < maximumSteps && !runtime.state.result; step += 1) runtime.step();
  assert.equal(runtime.state.result?.kind, 'champion', 'fixture must finish a real five-round tournament');
  const before = structuredClone(runtime.state.records);
  assert.ok(Number.isInteger(before.lastChampionId));
  assert.ok(before.fastestTournamentTicks > 0);
  runtime.restart();
  t.diagnostic(JSON.stringify({ before, after: runtime.state.records }));
  for (const field of ['fastestTournamentTicks', 'closestFinishGap', 'championStreak', 'lastChampionId']) {
    assert.equal(runtime.state.records[field], before[field],
      `restart must preserve the session record field ${field}`);
  }
});
