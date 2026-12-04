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
  surfaceSupportAt,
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
  // The adversarial cases are isolated flat-world fixtures, not authored
  // downhill courses. Explicitly remove the v5 supporting course geometry.
  delete state.arena.course;
  state.arena.surfaces = [];
  state.arena.rotors = [];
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

function threeMarbleFinishFixture(seed) {
  const state = isolatedState(seed);
  state.config.rosterSize = 3;
  state.marbles.push({ ...structuredClone(state.marbles[1]), id: 2, number: 3,
    position: { x: 15000, y: 1440 }, velocity: { x: 0, y: -300 } });
  state.activeIds = [0, 1, 2];
  state.roundEntrantIds = [0, 1, 2];
  state.roundIndex = 4; state.roundNumber = 5; state.currentQuota = 1;
  state.marbles.forEach((marble, index) => { marble.traits.massPermille = 1000; marble.roundSeedRank = index + 1; });
  return state;
}

test('an early pair impulse replaces the future free path before deciding a finish', () => {
  const state = threeMarbleFinishFixture('gauntlet-20261204-pair-before-line');
  state.marbles[0].position = { x: 10000, y: 1440 };
  state.marbles[0].velocity = { x: 0, y: -360 };
  state.marbles[1].position = { x: 10550, y: 1270 };
  state.marbles[1].velocity = { x: -180, y: 300 };
  assert.ok(Math.hypot(550, 170) > state.config.marbleRadius * 2);
  const physics = stepMarblePhysics(state, idleActions(state));
  assert.equal(physics.integrityIssue, undefined);
  assert.ok(physics.contacts.some(contact => contact.kind === 'marble'));
  const a = physics.state.marbles[0].finishCrossing;
  const c = physics.state.marbles[2].finishCrossing;
  assert.ok(a && c && a.numerator / a.denominator > c.numerator / c.denominator,
    'a contact before the line delays A behind the independently moving C');
  assert.equal(applyTournamentRules(physics.state, physics.contacts).state.result?.championId, 2);
});

test('a pair impulse after the finish preserves the already completed crossing', () => {
  const state = threeMarbleFinishFixture('gauntlet-20261204-pair-after-line');
  state.marbles[0].position = { x: 10000, y: 1300 };
  state.marbles[0].velocity = { x: 0, y: -360 };
  state.marbles[1].position = { x: 10620, y: 1300 };
  state.marbles[1].velocity = { x: -360, y: 0 };
  state.marbles[2].position = { x: 15000, y: 1290 };
  state.marbles[2].velocity = { x: 0, y: -200 };
  const physics = stepMarblePhysics(state, idleActions(state));
  assert.equal(physics.integrityIssue, undefined);
  assert.ok(physics.contacts.some(contact => contact.kind === 'marble'));
  const a = physics.state.marbles[0].finishCrossing;
  assert.equal(a.numerator / a.denominator, 40 / 360);
  assert.equal(applyTournamentRules(physics.state, physics.contacts).state.result?.championId, 0);
});

test('a three-sphere contact chain reschedules both impacts and conserves elastic momentum', () => {
  const state = threeMarbleFinishFixture('gauntlet-20261204-contact-chain');
  state.config.marbleRestitutionPermille = 1000;
  state.marbles.forEach((marble, index) => {
    marble.position = { x: 10000 + index * 600, y: 8000 };
    marble.velocity = { x: index === 0 ? 360 : 0, y: 0 };
  });
  const physics = stepMarblePhysics(state, idleActions(state));
  assert.equal(physics.integrityIssue, undefined);
  assert.deepEqual(physics.state.marbles.map(marble => marble.velocity.x), [0, 0, 360]);
  assert.deepEqual(physics.state.marbles.map(marble => marble.position.x), [10040, 10640, 11480]);
  assert.equal(physics.state.marbles.reduce((total, marble) => total + marble.velocity.x, 0), 360);
  assert.equal(physics.state.marbles.reduce((total, marble) => total + marble.velocity.x ** 2, 0), 360 ** 2);
  const reversed = structuredClone(state); reversed.marbles.reverse();
  const reordered = stepMarblePhysics(reversed, idleActions(reversed));
  assert.deepEqual(reordered.state.marbles.slice().sort((a,b) => a.id-b.id).map(m => ({ p:m.position, v:m.velocity })),
    physics.state.marbles.map(m => ({ p:m.position, v:m.velocity })));
});

test('a pair-chain wall rebound reschedules return collisions within the remaining tick', () => {
  const state = threeMarbleFinishFixture('gauntlet-20261204-contact-chain-wall');
  state.config.marbleRestitutionPermille = 1000;
  state.marbles.forEach((marble, index) => {
    marble.position = { x: 10000 + index * 600, y: 8000 };
    marble.velocity = { x: index === 0 ? 360 : 0, y: 0 };
  });
  state.arena.obstacles = [{ id:'chain-wall', kind:'block', x:11580, y:7000, width:200, height:2000 }];
  const physics = stepMarblePhysics(state, idleActions(state));
  assert.equal(physics.integrityIssue, undefined);
  assert.ok(physics.contacts.some(contact => contact.colliderId === 'chain-wall'));
  assert.deepEqual(physics.state.marbles.map(marble => marble.velocity.x), [-310, 0, 0]);
  assert.deepEqual(physics.state.marbles.map(marble => marble.position.x), [10025, 10600, 11200]);
  for (let index=1; index<3; index++) assert.ok(physics.state.marbles[index].position.x - physics.state.marbles[index-1].position.x >= 560);
});

test('closest finish records the physical gap across adjacent ticks in milliticks', () => {
  let state = threeMarbleFinishFixture('gauntlet-20261204-adjacent-tick-gap');
  state.config.rosterSize = 4;
  state.marbles.push({ ...structuredClone(state.marbles[2]), id: 3, number: 4,
    position: { x: 20000, y: 8000 }, velocity: { x: 0, y: 0 } });
  state.activeIds = [0,1,2,3]; state.roundEntrantIds = [0,1,2,3];
  state.roundIndex = 0; state.roundNumber = 1; state.currentQuota = 2;
  state.marbles[0].position = { x: 4000, y: 1350 }; state.marbles[0].velocity = { x: 0, y: -100 };
  state.marbles[1].position = { x: 9000, y: 1370 }; state.marbles[1].velocity = { x: 0, y: -100 };
  state.marbles[2].position = { x: 15000, y: 8000 }; state.marbles[2].velocity = { x: 0, y: 0 };
  let physics = stepMarblePhysics(state, idleActions(state));
  state = applyTournamentRules(physics.state, physics.contacts).state;
  assert.deepEqual(state.qualifiedIds, [0]);
  assert.equal(state.records.closestFinishGap, null);
  state.tick++; state.roundTick++; state.tournamentTick++;
  physics = stepMarblePhysics(state, idleActions(state));
  state = applyTournamentRules(physics.state, physics.contacts).state;
  assert.equal(state.records.closestFinishGap, 200,
    'crossings at tick0+.9 and tick1+.1 are separated by 200 milliticks');
});

test('an uphill launch lip produces continuous takeoff, apex and landing on the lower deck', () => {
  let state = isolatedState('gauntlet-20261204-real-ramp-flight');
  state.arena.course = { mode: 'race', title: 'Ballistic ramp fixture', killElevation: -3000 };
  state.arena.surfaces = [{ id: 'landing-deck', x: 0, y: 0, width: state.arena.width,
    height: state.arena.height, baseElevation: 0, slopeXPermille: 0, slopeYPermille: 0 }];
  state.arena.ramps = [{ id: 'launch-ramp', kind: 'ramp', x: 9000, y: 20000, width: 6000, height: 3000,
    axis: 'y', startElevation: 1200, endElevation: 0 }];
  state.activeIds = [0];
  state.marbles[1].status = 'eliminated'; state.marbles[1].roundStatus = 'out';
  const marble = state.marbles[0];
  marble.position = { x: 12000, y: 20500 }; marble.velocity = { x: 0, y: -90 };
  marble.elevation = 1022; marble.verticalVelocity = 36; marble.grounded = true;
  let takeoff = null; let apex = 0; let descending = false; let landed = false;
  for (let tick = 0; tick < 140 && !landed; tick++) {
    const before = state.marbles[0];
    const out = stepMarblePhysics(state, idleActions(state));
    assert.equal(out.integrityIssue, undefined);
    state = out.state;
    const current = state.marbles[0];
    if (!takeoff && current.position.y < 20000) {
      takeoff = { ...current };
      assert.equal(current.grounded, false, 'the unsupported lip detaches the ball');
      assert.ok(current.elevation >= before.elevation - 4, 'the lower deck cannot snap the ball down');
      assert.ok(current.verticalVelocity > 0, 'uphill tangent momentum survives the lip');
    }
    apex = Math.max(apex, current.elevation);
    if (takeoff && current.verticalVelocity < 0) descending = true;
    if (descending && current.grounded && current.elevation === 0) landed = true;
  }
  assert.ok(takeoff);
  assert.ok(apex > 1300, `expected a ballistic apex beyond the 1200-unit lip, got ${apex}`);
  assert.ok(descending && landed, 'the same authoritative body must descend and land on the lower deck');
});

test('the authored Skybridge gap rewards incoming momentum and retains a supported side bypass', () => {
  function traverse(speed, sideBypass) {
    let state = isolatedState(`skybridge-momentum-${speed}-${sideBypass}`);
    state.arena = generateMarbleArena(state.config, 3, NamedRng.fromSeed('skybridge-momentum'), 2);
    // Isolate the published ramp/opening/support. Approaching machinery can
    // alter momentum in a tournament; this probe measures the route itself.
    state.arena.obstacles = []; state.arena.bumpers = []; state.arena.sweepers = [];
    state.activeIds = [0]; state.marbles[1].status = 'eliminated'; state.marbles[1].roundStatus = 'out';
    const ramp = state.arena.ramps[0];
    const gap = state.arena.hazards.find(hazard => hazard.id === 'skybridge-jump-gap');
    assert.equal(gap.y + gap.height, ramp.y, 'the opening starts immediately at the takeoff lip');
    const marble = state.marbles[0];
    marble.position = { x: sideBypass ? state.arena.width * 0.05 : state.arena.width / 2, y: ramp.y + 400 };
    const support = surfaceSupportAt(state.arena, marble.position);
    marble.elevation = support.elevation + Math.round(state.config.marbleRadius * (Math.hypot(1, support.slopeYPermille / 1000) - 1));
    marble.velocity = { x: 0, y: -speed }; marble.verticalVelocity = Math.round(-speed * support.slopeYPermille / 1000);
    marble.grounded = true;
    let airborne = false;
    for (let tick = 0; tick < 200; tick++) {
      const out = stepMarblePhysics(state, idleActions(state));
      assert.equal(out.integrityIssue, undefined);
      state = out.state;
      const current = state.marbles[0];
      airborne ||= !current.grounded;
      if (current.elevation <= state.arena.course.killElevation) return { fell: true, airborne, cleared: false };
      if (current.position.y < gap.y - state.config.marbleRadius && current.grounded) return { fell: false, airborne, cleared: true };
    }
    return { fell: false, airborne, cleared: false };
  }
  const fast = traverse(120, false);
  const slow = traverse(30, false);
  const bypass = traverse(30, true);
  assert.deepEqual(fast, { fell: false, airborne: true, cleared: true });
  assert.equal(slow.fell, true, 'insufficient incoming momentum must remain a real failure');
  assert.equal(bypass.cleared, true, 'the side causeway provides an actual slower supported route');
  assert.equal(bypass.fell, false);
});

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

test('a wall after the finish cannot rewrite an earlier crossing within the same solver slice', () => {
  const state = isolatedState('gauntlet-20261204-same-slice-finish');
  state.roundIndex = 4;
  state.roundNumber = 5;
  state.currentQuota = 1;
  state.arena.obstacles = [{ id: 'past-line', kind: 'block', x: 9900, y: 900, width: 200, height: 20 }];
  state.marbles[0].position = { x: 10000, y: 1300 };
  state.marbles[0].velocity = { x: 0, y: -360 };
  state.marbles[1].position = { x: 15000, y: 1290 };
  state.marbles[1].velocity = { x: 0, y: -200 };
  const plane = state.arena.finishY + state.config.marbleRadius;
  const crossings = state.marbles.map(marble => (marble.position.y - plane) / -marble.velocity.y);
  assert.ok(crossings[0] < crossings[1]);
  const physics = stepMarblePhysics(state, idleActions(state));
  assert.equal(physics.integrityIssue, undefined);
  assert.ok(physics.contacts.some(contact => contact.colliderId === 'past-line'));
  assert.equal(physics.state.marbles[0].finishCrossing.numerator / physics.state.marbles[0].finishCrossing.denominator,
    crossings[0], 'crossing must retain its true incoming trajectory time');
  const result = applyTournamentRules(physics.state, physics.contacts);
  assert.equal(result.state.result?.championId, 0);
});

test('a wall before the finish cannot grant a crossing through its solid face', () => {
  const state = isolatedState('gauntlet-20261204-blocked-finish');
  state.roundIndex = 4;
  state.roundNumber = 5;
  state.currentQuota = 1;
  state.arena.obstacles = [{ id: 'before-line', kind: 'block', x: 9900, y: 1000, width: 200, height: 20 }];
  state.marbles[0].position = { x: 10000, y: 1320 };
  state.marbles[0].velocity = { x: 0, y: -360 };
  state.marbles[1].position = { x: 15000, y: 1290 };
  state.marbles[1].velocity = { x: 0, y: -200 };
  const physics = stepMarblePhysics(state, idleActions(state));
  assert.equal(physics.integrityIssue, undefined);
  assert.ok(physics.contacts.some(contact => contact.colliderId === 'before-line'));
  assert.equal(physics.state.marbles[0].finishCrossing, null,
    'a free integration prediction through a wall is not actual travel');
  const result = applyTournamentRules(physics.state, physics.contacts);
  assert.equal(result.state.result?.championId, 1);
});

test('colliding airborne spheres below a platform cannot acquire its overhead support', () => {
  const state = isolatedState('gauntlet-20261204-overhead-pair');
  state.arena.course = { mode: 'race', title: 'Overhead platform fixture', killElevation: -3000 };
  state.arena.surfaces = [{ id: 'overhead', x: 5000, y: 5000, width: 15000, height: 10000,
    baseElevation: 2000, slopeXPermille: 0, slopeYPermille: 0 }];
  state.marbles[0].position = { x: 10000, y: 8000 };
  state.marbles[0].velocity = { x: 100, y: 0 };
  state.marbles[1].position = { x: 10336, y: 8000 };
  state.marbles[1].velocity = { x: -100, y: 0 };
  state.marbles[1].elevation = 448;
  for (const marble of state.marbles) marble.grounded = false;
  assert.equal(Math.hypot(336, 448), state.config.marbleRadius * 2,
    'fixture begins tangent without an initial interpenetration');
  const physics = stepMarblePhysics(state, idleActions(state));
  assert.equal(physics.integrityIssue, undefined);
  assert.ok(physics.contacts.some(contact => contact.kind === 'marble'));
  assert.ok(physics.state.marbles.every(marble => marble.elevation + state.config.marbleRadius * 2 < 2000),
    'both spheres must remain below the physically unreachable overhead platform');
  assert.ok(physics.state.marbles.every(marble => !marble.grounded));
  assert.equal(physics.contacts.some(contact => contact.kind === 'surface'), false);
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
  marble.position = { x: 9650, y: 8000 };
  marble.velocity = { x: 360, y: 0 };
  marble.elevation = -300;
  marble.verticalVelocity = -100;
  marble.grounded = false;

  const physics = stepMarblePhysics(state, idleActions(state));
  assert.equal(physics.integrityIssue, undefined);
  const after = physics.state.marbles[0];
  assert.ok(marble.position.x + state.config.marbleRadius < 10000,
    'fixture starts wholly inside the pit, without an existing sidewall overlap');
  t.diagnostic(JSON.stringify({ before: { x: 9650, elevation: -300, verticalVelocity: -100 },
    after: { x: after.position.x, elevation: after.elevation, verticalVelocity: after.verticalVelocity, grounded: after.grounded },
    contacts: physics.contacts }));
  assert.ok(after.elevation < 0,
    'without upward momentum or an authored lift, crossing the pit wall cannot add 300 units of height');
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

test('total elimination immediately closes a final without a winner, preserves records and automatically restarts', t => {
  const state = isolatedState('gauntlet-20261204-empty-final');
  state.roundIndex = 4;
  state.roundNumber = 5;
  state.currentQuota = 1;
  state.roundTick = 0;
  state.records = { ...state.records, fastestTournamentTicks: 1234,
    closestFinishGap: 7, championStreak: 3, lastChampionId: 1 };
  state.arena.hazards = [{
    id: 'final-kill-plane', kind: 'kill-zone', x: 5000, y: 5000, width: 15000, height: 5000,
  }];

  const runtime = MarbleRuntime.create(state.config, state.rootSeed);
  runtime.state = state;
  runtime.drainEvents();
  const beforeRecords = structuredClone(state.records);
  const originalRunIndex = state.runIndex;
  runtime.step();
  const events = runtime.drainEvents();
  assert.equal(runtime.state.activeIds.length, 0);
  assert.equal(runtime.state.qualifiedIds.length, 0);
  t.diagnostic(JSON.stringify({ lifecycle: runtime.state.lifecycle, result: runtime.state.result,
    records: runtime.state.records, events: events.map(event => event.type) }));
  assert.equal(runtime.state.lifecycle, 'tournament-result',
    'zero survivors must close immediately, even at round tick zero');
  assert.equal(runtime.state.result?.kind, 'no-winner');
  assert.equal(runtime.state.result?.reason, 'no-survivors');
  assert.ok(events.some(event => event.type === 'tournament-no-winner'
    && event.data?.reason === 'no-survivors'), 'the no-winner cause must be authoritative and auditable');
  assert.equal(events.some(event => event.type === 'tournament-champion'), false);
  assert.deepEqual(runtime.state.records, beforeRecords,
    'a no-winner tournament cannot create or overwrite a champion or finish record');

  for (let step = 0; step < runtime.config.intermissionTicks + 3
      && runtime.state.runIndex === originalRunIndex; step += 1) {
    runtime.step();
    events.push(...runtime.drainEvents());
  }
  assert.equal(runtime.state.runIndex, originalRunIndex + 1, 'a no-winner result must not leave a dead stream');
  assert.equal(runtime.state.lifecycle, 'active');
  assert.equal(runtime.state.roundIndex, 0);
  assert.equal(runtime.state.activeIds.length, runtime.config.rosterSize);
  assert.equal(runtime.state.result, undefined);
  assert.deepEqual(runtime.state.records, beforeRecords);
  assert.equal(events.filter(event => event.type === 'tournament-no-winner').length, 1,
    'intermission and renewal must not duplicate the terminal event');
  assert.equal(events.some(event => event.type === 'tournament-champion'), false);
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

test('the final four gives its actual entrants centered, mirrored, equal-distance starts with clearance', t => {
  const { state, entrants } = advanceWithEntrants([1, 8, 19, 30], 3);
  assert.equal(entrants.length, 4);
  const centerX = entrants.reduce((sum, marble) => sum + marble.position.x, 0) / entrants.length;
  const span = Math.max(...entrants.map(marble => marble.position.x))
    - Math.min(...entrants.map(marble => marble.position.x));
  t.diagnostic(JSON.stringify({ width: state.arena.width, centerX, span,
    entrants: entrants.map(marble => ({ id: marble.id, ...marble.position })) }));
  assert.ok(Math.abs(centerX - state.arena.width / 2) <= state.config.marbleRadius,
    'survivors must not inherit only the leftmost four slots of the original 32-racer grid');
  const ordered = entrants.slice().sort((left, right) => left.position.x - right.position.x);
  for (let index = 0; index < ordered.length; index += 1) {
    assert.ok(Math.abs(ordered[index].position.x + ordered[ordered.length - index - 1].position.x - state.arena.width) <= 1,
      'the actual entrant grid must be mirror-symmetric around the course center');
    assert.equal(ordered[index].position.y, ordered[0].position.y, 'all four racers start at equal finish distance');
    if (index > 0) assert.ok(ordered[index].position.x - ordered[index - 1].position.x >= state.config.marbleRadius * 2,
      'the start grid must not overlap physical marble spheres');
  }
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
  // A real prior-session record makes reset detection meaningful: null -> null
  // would not test whether a measured closest finish survives renewal.
  runtime.state.records.closestFinishGap = 7;
  runtime.state.records.fastestTournamentTicks = 200;
  runtime.state.records.lastChampionId = 17;
  runtime.state.records.championStreak = 2;
  const maximumSteps = (runtime.config.roundTimeoutTicks + 2) * runtime.config.roundQuotas.length;
  for (let step = 0; step < maximumSteps && !runtime.state.result; step += 1) runtime.step();
  assert.equal(runtime.state.result?.kind, 'champion', 'fixture must finish a real five-round tournament');
  const before = structuredClone(runtime.state.records);
  assert.ok(Number.isInteger(before.lastChampionId));
  assert.ok(before.fastestTournamentTicks > 0);
  assert.ok(Number.isInteger(before.closestFinishGap) && before.closestFinishGap >= 0);
  runtime.restart();
  t.diagnostic(JSON.stringify({ before, after: runtime.state.records }));
  for (const field of ['fastestTournamentTicks', 'closestFinishGap', 'championStreak', 'lastChampionId']) {
    assert.equal(runtime.state.records[field], before[field],
      `restart must preserve the session record field ${field}`);
  }
});

test('a resolved tournament cannot append duplicate results or increment champion history twice', t => {
  const runtime = MarbleRuntime.create({ roundIntroTicks: 0 }, 'gauntlet-20261204-result-idempotence');
  const maximumSteps = (runtime.config.roundTimeoutTicks + 2) * runtime.config.roundQuotas.length;
  for (let step = 0; step < maximumSteps && !runtime.state.result; step += 1) runtime.step();
  assert.equal(runtime.state.result?.kind, 'champion');
  const terminal = structuredClone(runtime.state);
  const repeated = applyTournamentRules(runtime.state, []);
  t.diagnostic(JSON.stringify({ before: { records: terminal.records, roundCount: terminal.roundResults.length },
    after: { records: repeated.state.records, roundCount: repeated.state.roundResults.length },
    events: repeated.events.map(event => event.type) }));
  assert.deepEqual(repeated.state.records, terminal.records,
    'already resolved results cannot increment championStreak again');
  assert.deepEqual(repeated.state.roundResults, terminal.roundResults,
    'one tournament must retain exactly its original five round results');
  assert.deepEqual(repeated.state.result, terminal.result);
  assert.deepEqual(repeated.events, [], 'terminal results are emitted exactly once');
});
