const test = require('node:test');
const assert = require('node:assert/strict');
const { BattleRoyaleRuntime } = require('../../dist/games/ai-battle-royale/src/runtime.js');
const { checksum } = require('../../dist/packages/replay/src/index.js');

const clone = value => JSON.parse(JSON.stringify(value));
const byId = agents => [...agents].sort((a, b) => a.id.localeCompare(b.id));
function running(seed = 'policy-fixture', count = 3) {
  const runtime = new BattleRoyaleRuntime(seed, { agentCount: count });
  for (let i = 0; i < 60; i++) runtime.step();
  return runtime;
}
function rehash(checkpoint, mutate) {
  const result = clone(checkpoint); mutate(result);
  const { checksum: ignored, ...payload } = result; result.checksum = checksum(payload);
  return result;
}

test('policy observations project visible evidence and cannot expose private opponent state', () => {
  const runtime = running();
  assert.equal(typeof runtime.observationFor, 'function', 'authority must expose the exact bounded observation used by its policy');
  const [self, hidden, visible] = runtime.state.agents;
  Object.assign(self, { x: -8, z: 0, nextDecision: runtime.state.tick + 1, cooldown: 1000, path: [] });
  Object.assign(hidden, { x: 8, z: 0, nextDecision: 1000, cooldown: 1000, path: [] });
  Object.assign(visible, { x: -8, z: 12, nextDecision: 1000, cooldown: 1000, path: [] });
  const before = runtime.observationFor(self.id);
  assert.equal(before.enemies.some(enemy => enemy.id === hidden.id), false);
  assert.equal(before.enemies.some(enemy => enemy.id === visible.id), true);
  for (const enemy of before.enemies) {
    assert.deepEqual(Object.keys(enemy).sort(), ['action', 'distance', 'id', 'name', 'x', 'yaw', 'z']);
    for (const privateKey of ['hp', 'shield', 'ammo', 'medkits', 'path', 'goal', 'targetId', 'cooldown', 'nextDecision']) assert.equal(enemy[privateKey], undefined);
  }
  assert.ok(Object.isFrozen(before) && Object.isFrozen(before.enemies[0]));
  const untouched = BattleRoyaleRuntime.restore(runtime.checkpoint());
  Object.assign(hidden, { x: 15, z: 1, hp: 1, shield: 0, medkits: 0, weapon: 'Longshot', ammo: 1 });
  Object.assign(visible, { hp: 1, shield: 0, medkits: 0, ammo: 1, targetId: self.id });
  assert.deepEqual(runtime.observationFor(self.id), before, 'unseen actors and visible opponents’ private resources do not alter observations');
  untouched.step(); runtime.step();
  const keys = ['goal', 'path', 'intent', 'strategy', 'targetId'];
  const control = untouched.state.agents.find(agent => agent.id === self.id);
  for (const key of keys) assert.deepEqual(self[key], control[key], `${key} must not depend on private perturbations`);
});

test('individual personality survives seeds and matches and changes purposeful tactical choices', () => {
  const a = new BattleRoyaleRuntime('personality-a', { matchTicks: 200, intermissionTicks: 20 });
  const b = new BattleRoyaleRuntime('personality-b', { matchTicks: 200, intermissionTicks: 20 });
  const initial = a.snapshot().agents.map(agent => [agent.id, agent.personality]);
  assert.ok(new Set(initial.map(entry => entry[1])).size >= 5, 'roster must have stable distinct policy identities');
  assert.deepEqual(b.snapshot().agents.map(agent => [agent.id, agent.personality]), initial);
  for (let tick = 0; tick < 600; tick++) a.step();
  assert.ok(a.snapshot().matchId >= 2);
  assert.deepEqual(a.snapshot().agents.map(agent => [agent.id, agent.personality]), initial);
  assert.equal(typeof a.observationFor, 'function');
  const { chooseDecision, personalityFor } = require('../../dist/games/ai-battle-royale/src/policy.js');
  const observation = clone(a.observationFor(a.snapshot().agents[0].id));
  Object.assign(observation.self, { x: -30, z: 10, hp: 70, shield: 20, medkits: 0, ammo: 20, weapon: 'Pulse Rifle', busy: false, hitAge: 0, pathActive: false });
  observation.tick = 100; observation.zone = { x: 7, z: 7, radius: 62, stage: 0, nextRadius: 46, secondsToShrink: 20 };
  observation.enemies = [{ id: 'visible-opponent', name: 'VISIBLE OPPONENT', x: -18, z: 10, distance: 12, yaw: -Math.PI / 2, action: 'firing' }];
  observation.loot = [];
  observation.cover = [{ x: -36, z: 10, distance: 6, protected: true }];
  const aggressive = chooseDecision(observation, personalityFor('sol'));
  const cautious = chooseDecision(observation, personalityFor('nyx'));
  assert.notEqual(aggressive.strategy, cautious.strategy);
  assert.equal(cautious.strategy, 'evade');
  assert.ok(['engage', 'reposition'].includes(aggressive.strategy));
  assert.notDeepEqual(aggressive.goal, cautious.goal);
});

test('reversing authority actor and loot arrays does not change per-ID trajectories or outcomes', () => {
  const a = new BattleRoyaleRuntime('permutation-regression');
  const b = new BattleRoyaleRuntime('permutation-regression');
  for (let tick = 0; tick < 900; tick++) {
    b.state.agents.reverse(); b.state.loot.reverse();
    a.step(); b.step();
    if (tick % 50 === 0) assert.deepEqual(byId(a.snapshot().agents), byId(b.snapshot().agents), `tick ${tick}`);
  }
  assert.deepEqual(a.checkpoint(), b.checkpoint(), 'canonical evidence must not retain container-order accidents');
});

test('matched encounters produce different legal trajectories for stable personalities', () => {
  const traces = [], { walkable } = require('../../dist/games/ai-battle-royale/src/world.js');
  for (const identity of ['sol', 'nyx', 'cove', 'rivet', 'lux', 'tala']) {
    const runtime = running('matched-encounter', 12);
    const self = runtime.state.agents.find(agent => agent.id === identity);
    const opponent = runtime.state.agents.find(agent => agent.id === (identity === 'nyx' ? 'sol' : 'nyx'));
    for (const actor of runtime.state.agents) Object.assign(actor, { alive: false, hp: 0, action: 'eliminated', strategy: 'eliminated', intent: 'Eliminated', path: [], targetId: null, busyUntil: 0 });
    for (const actor of [self, opponent]) Object.assign(actor, { alive: true, hp: 100, shield: 75, action: 'aiming', strategy: 'engage', intent: 'Assessing visible contact', weapon: 'Pulse Rifle', ammo: 24, nextDecision: 1000, cooldown: 1000 });
    Object.assign(self, { x: -30, z: 10, hp: 70, shield: 20, hitTick: 60, nextDecision: 61, goal: { x: -30, z: 10 } });
    Object.assign(opponent, { x: -18, z: 10, goal: { x: -18, z: 10 } });
    const positions = [], strategies = new Set();
    for (let tick = 0; tick < 50; tick++) {
      runtime.step(); assert.ok(walkable(self)); strategies.add(self.strategy);
      if (tick % 10 === 0) positions.push([self.x, self.z]);
    }
    traces.push({ identity, positions, strategies });
  }
  assert.ok(new Set(traces.map(trace => JSON.stringify(trace.positions))).size >= 4, 'the same encounter must not produce one shared trajectory');
  assert.ok(traces.find(trace => trace.identity === 'nyx').strategies.has('evade'));
  assert.ok(!traces.find(trace => trace.identity === 'sol').strategies.has('evade'));
});

test('short-range contenders use an advancing cover position against observed ranged fire', () => {
  const runtime = running('covered-approach');
  const observation = clone(runtime.observationFor('sol'));
  Object.assign(observation.self, { x: -10, z: 10, hp: 100, shield: 75, ammo: 6, medkits: 2, weapon: 'Scatter Cannon', busy: false, hitAge: 0, pathActive: false });
  observation.weapon = { optimal: 12, range: 25 };
  observation.enemies = [{ id: 'visible-opponent', name: 'VISIBLE OPPONENT', x: 28, z: 10, distance: 38, yaw: -Math.PI / 2, action: 'firing' }];
  observation.cover = [{ x: 5.2, z: 17.3, distance: Math.hypot(15.2, 7.3), protected: true }];
  observation.loot = [];
  const { chooseDecision, personalityFor } = require('../../dist/games/ai-battle-royale/src/policy.js');
  const decision = chooseDecision(observation, personalityFor('sol'));
  assert.deepEqual(decision.goal, { x: 5.2, z: 17.3 });
  assert.equal(decision.strategy, 'engage');
});

test('contested loot resolves by distance and seeded equal-distance tie, not actor iteration order', () => {
  const a = running('contested-loot', 2), b = running('contested-loot', 2);
  for (const runtime of [a, b]) {
    for (const actor of runtime.state.agents) Object.assign(actor, { x: 7, z: 8, shield: 0, path: [], action: 'aiming', busyUntil: 0, nextDecision: 1000, cooldown: 1000 });
    for (const loot of runtime.state.loot) loot.active = false;
    Object.assign(runtime.state.loot[0], { x: 7, z: 8, kind: 'shield', active: true });
  }
  b.state.agents.reverse(); a.step(); b.step();
  assert.deepEqual(byId(a.snapshot().agents), byId(b.snapshot().agents));
  assert.equal(a.snapshot().agents.filter(agent => agent.shield === 40).length, 1);
});

test('same-tick elimination credit is stable under actor order and both legal attacks still occur', () => {
  const a = running('contested-elimination'), b = running('contested-elimination');
  for (const runtime of [a, b]) {
    const [first, second, target] = runtime.state.agents;
    for (const actor of runtime.state.agents) Object.assign(actor, { x: -30, z: 10, hp: 100, shield: 75, path: [], action: 'aiming', busyUntil: 0, nextDecision: 1000, cooldown: 1000, targetId: null });
    Object.assign(first, { x: -32, z: 10, weapon: 'Pulse Rifle', ammo: 24, cooldown: 0, targetId: target.id });
    Object.assign(second, { x: -28, z: 10, weapon: 'Pulse Rifle', ammo: 24, cooldown: 0, targetId: target.id });
    Object.assign(target, { x: -30, z: 15, hp: 5, shield: 0 });
    // This unit fixture fixes accuracy only; it exercises the real simultaneous damage resolver.
    const random = runtime.random.bind(runtime);
    runtime.random = stream => { const actual = random(stream); return stream.startsWith('combat:') ? 0 : actual; };
  }
  b.state.agents.reverse(); a.step(); b.step();
  assert.deepEqual(byId(a.snapshot().agents), byId(b.snapshot().agents));
  assert.equal(a.snapshot().agents.reduce((total, agent) => total + agent.kills, 0), 1);
  assert.equal(a.snapshot().events.filter(event => event.kind === 'shot' && event.tick === a.state.tick).length, 2);
});

test('shot events preserve authoritative hit or miss and immutable shot-time world points', () => {
  const runtime = new BattleRoyaleRuntime('shot-semantics'); let hit = false, miss = false;
  for (let tick = 0; tick < 700; tick++) {
    runtime.step();
    for (const event of runtime.snapshot().events.filter(event => event.kind === 'shot')) {
      assert.ok(event.shot, 'shot carries resolved truth instead of an unconditional target tracer');
      const shot = event.shot;
      assert.equal(typeof shot.hit, 'boolean');
      for (const point of [shot.origin, shot.aim, shot.end]) for (const axis of ['x', 'y', 'z']) assert.ok(Number.isFinite(point[axis]));
      if (shot.hit) { hit = true; assert.ok(shot.nominalDamage > 0); assert.deepEqual(shot.end, shot.aim); }
      else { miss = true; assert.equal(shot.nominalDamage, 0); assert.notDeepEqual(shot.end, shot.aim); }
    }
    if (hit && miss) break;
  }
  assert.ok(hit && miss, 'fixture must actually exercise both resolved outcomes');
  const old = runtime.snapshot(), shot = old.events.find(event => event.kind === 'shot'), preserved = clone(shot);
  for (let tick = 0; tick < 100; tick++) runtime.step();
  assert.deepEqual(shot, preserved);
});

test('misses remain misses at coincident positions and terminate at intervening solid surfaces', () => {
  for (const coincident of [true, false]) {
    const runtime = running(`miss-geometry-${coincident}`, 2), [shooter, target] = runtime.state.agents;
    for (const actor of runtime.state.agents) Object.assign(actor, { x: 7, z: 7, path: [], action: 'aiming', busyUntil: 0, nextDecision: 1000, cooldown: 1000, targetId: null });
    if (!coincident) { Object.assign(shooter, { x: -8, z: 5 }); Object.assign(target, { x: 0, z: 5 }); }
    Object.assign(shooter, { weapon: 'Pulse Rifle', ammo: 24, cooldown: 0, targetId: target.id });
    const random = runtime.random.bind(runtime);
    runtime.random = stream => { const actual = random(stream); return stream.startsWith('combat:') ? .990001 : actual; };
    runtime.step();
    const event = runtime.snapshot().events.findLast(value => value.kind === 'shot' && value.actor === shooter.id);
    assert.equal(event.shot.hit, false); assert.notDeepEqual(event.shot.end, event.shot.aim);
    if (!coincident) {
      assert.ok(event.shot.end.x < -3.99, 'the miss must stop on the west face of the central uplink');
      assert.ok(require('../../dist/games/ai-battle-royale/src/world.js').clearSegment(event.shot.origin, event.shot.end));
    }
    assert.doesNotThrow(() => BattleRoyaleRuntime.restore(runtime.checkpoint()));
  }
});

test('versioned policy memory and shot truth survive exact continuation and reject malformed checkpoints', () => {
  const runtime = new BattleRoyaleRuntime('policy-checkpoint');
  for (let tick = 0; tick < 400; tick++) runtime.step();
  const saved = runtime.checkpoint();
  assert.equal(saved.schemaVersion, 2); assert.equal(saved.version, 'last-light-authority-2');
  assert.equal(runtime.snapshot().authorityVersion, 'last-light-authority-2');
  const restored = BattleRoyaleRuntime.restore(saved);
  for (let tick = 0; tick < 600; tick++) { runtime.step(); restored.step(); }
  assert.deepEqual(runtime.checkpoint(), restored.checkpoint());
  for (const mutate of [
    value => { value.schemaVersion = 1; },
    value => { value.state.agents[0].personality = 'privileged'; },
    value => { value.state.agents[0].visitedSites.push(0); },
    value => { value.state.agents[0].strategy = 'omniscient'; },
    value => { value.state.agents.find(agent => agent.alive).strategy = 'eliminated'; },
    value => { value.state.events.find(event => event.kind === 'shot').shot.privatePlan = 'forbidden'; },
    value => { const shot = value.state.events.find(event => event.kind === 'shot').shot; shot.nominalDamage = shot.hit ? 0 : 100; },
    value => { value.state.events.find(event => event.kind === 'shot' && !event.shot.hit).shot.end = { x: 0, y: 1.5, z: 0 }; },
  ]) assert.throws(() => BattleRoyaleRuntime.restore(rehash(saved, mutate)));
});
