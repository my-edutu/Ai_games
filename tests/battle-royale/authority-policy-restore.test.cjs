const test = require('node:test');
const assert = require('node:assert/strict');
const { BattleRoyaleRuntime } = require('../../dist/games/ai-battle-royale/src/runtime.js');
const { checksum } = require('../../dist/packages/replay/src/index.js');

const clone = value => JSON.parse(JSON.stringify(value));
function changed(checkpoint, mutate) {
  const copy = clone(checkpoint); mutate(copy);
  const { checksum: ignored, ...payload } = copy; copy.checksum = checksum(payload);
  return copy;
}
function earlyCheckpoint() {
  const runtime = new BattleRoyaleRuntime('independent-restore-contradictions', { agentCount: 2 });
  for (let i = 0; i < 100; i++) runtime.step();
  const saved = runtime.checkpoint();
  assert.equal(saved.state.agents.filter(agent => agent.alive).length, 2);
  assert.deepEqual(saved.state.events.map(event => event.kind), ['deployment', 'start']);
  return saved;
}
function causalEncounter() {
  const runtime = new BattleRoyaleRuntime('restore-causal-evidence', { agentCount: 3 });
  for (let tick = 0; tick < 60; tick++) runtime.step();
  for (const [index, actor] of runtime.state.agents.entries()) Object.assign(actor, {
    x: [-32, -28, -40][index], z: 10, hp: 100, shield: 75, weapon: 'Pulse Rifle', ammo: 24,
    path: [], action: 'aiming', strategy: 'engage', intent: 'Engaging', busyUntil: 0,
    nextDecision: 1000, cooldown: 1000, targetId: null,
  });
  // Controlled encounter fixtures still advance the genuine named combat streams.
  const random = runtime.random.bind(runtime);
  runtime.random = stream => { const actual = random(stream); return stream.startsWith('combat:') ? 0 : actual; };
  return runtime;
}
function laterShooterCheckpoint() {
  const runtime = causalEncounter(), [first, target, later] = runtime.state.agents;
  Object.assign(first, { cooldown: 0, targetId: target.id });
  Object.assign(target, { hp: 5, shield: 0 });
  Object.assign(later, { cooldown: 62, targetId: first.id });
  runtime.step(); runtime.step();
  const saved = runtime.checkpoint(), death = saved.state.events.find(event => event.kind === 'elimination');
  assert.equal(death.actor, first.id); assert.equal(death.tick, 61);
  assert.equal(saved.state.agents.find(agent => agent.id === later.id).fireTick, 62);
  assert.doesNotThrow(() => BattleRoyaleRuntime.restore(saved));
  return saved;
}
function reassignDeath(saved, killer) {
  return changed(saved, value => {
    const death = value.state.events.find(event => event.kind === 'elimination');
    value.state.agents.find(agent => agent.id === death.actor).kills--;
    death.actor = killer;
    if (killer !== null) value.state.agents.find(agent => agent.id === killer).kills++;
  });
}

test('independent A1: restore rejects population-incompatible and unearned elimination totals', () => {
  const saved = earlyCheckpoint();
  for (const mutate of [
    value => value.state.agents.forEach(agent => { agent.kills = 11; }),
    value => { value.state.agents[0].kills = 1; },
  ]) assert.throws(() => BattleRoyaleRuntime.restore(changed(saved, mutate)));
});

test('independent A2: every checkpoint retains mandatory generation and evidenced combat streams', () => {
  const saved = earlyCheckpoint();
  for (const key of ['spawns', 'loot']) assert.throws(() => BattleRoyaleRuntime.restore(changed(saved, value => { delete value.rng.streams[key]; })));
  const runtime = new BattleRoyaleRuntime('restore-first-shot');
  for (let tick = 0; tick < 500 && !runtime.checkpoint().state.agents.some(agent => agent.fireTick >= 60); tick++) runtime.step();
  const fired = runtime.checkpoint(), actor = fired.state.agents.find(agent => agent.fireTick >= 60);
  assert.ok(actor, 'fixture must contain a genuine shot');
  assert.throws(() => BattleRoyaleRuntime.restore(changed(fired, value => { delete value.rng.streams[`combat:${actor.id}`]; })));
});

test('independent A3: event timestamps and lifecycle declarations agree with the saved match', () => {
  const saved = earlyCheckpoint();
  for (const mutate of [
    value => { value.state.events[0].tick = value.state.tick; },
    value => { Object.assign(value.state.events[0], { kind: 'result', actor: value.state.agents[0].id, target: null, text: 'Fake championship' }); },
    value => { value.state.events[1].actor = value.state.agents[0].id; },
  ]) assert.throws(() => BattleRoyaleRuntime.restore(changed(saved, mutate)));
});

test('independent A4: later firing cannot justify credit without a hit in the complete death tick', () => {
  const saved = laterShooterCheckpoint();
  assert.throws(() => BattleRoyaleRuntime.restore(reassignDeath(saved, 'cove')));
});

test('independent A4: storm credit requires storm exposure at the fixed death position', () => {
  const saved = laterShooterCheckpoint();
  const death = saved.state.events.find(event => event.kind === 'elimination');
  assert.ok(Math.hypot(death.x - 7, death.z - 7) < 62, 'fixture death is inside the uncontracted safe area');
  assert.throws(() => BattleRoyaleRuntime.restore(reassignDeath(saved, null)));
});

test('complete retained damage evidence rejects credit to a smaller same-tick contributor', () => {
  const runtime = causalEncounter(), [first, target, second] = runtime.state.agents;
  Object.assign(first, { weapon: 'Longshot', ammo: 5, cooldown: 0, targetId: target.id });
  Object.assign(second, { cooldown: 0, targetId: target.id });
  Object.assign(target, { hp: 10, shield: 0 });
  runtime.step();
  const saved = runtime.checkpoint();
  assert.deepEqual(saved.state.events.filter(event => event.kind === 'shot' && event.tick === 61).map(event => event.shot.nominalDamage), [20, 5]);
  assert.doesNotThrow(() => BattleRoyaleRuntime.restore(saved));
  assert.throws(() => BattleRoyaleRuntime.restore(reassignDeath(saved, second.id)));
});

test('retained causes preserve equal contributions and both lawful mixed storm/bullet outcomes', () => {
  const tiedRuntime = causalEncounter(), [first, target, second] = tiedRuntime.state.agents;
  Object.assign(first, { cooldown: 0, targetId: target.id });
  Object.assign(second, { cooldown: 0, targetId: target.id });
  Object.assign(target, { hp: 10, shield: 0 });
  tiedRuntime.step();
  const tied = tiedRuntime.checkpoint();
  assert.ok(['sol', 'cove'].includes(tied.state.events.find(event => event.kind === 'elimination').actor));
  assert.ok(Object.hasOwn(tied.rng.streams, 'elimination-ties'));
  assert.doesNotThrow(() => BattleRoyaleRuntime.restore(tied));

  for (const [hp, killer] of [[5.05, 'sol'], [.05, null]]) {
    const runtime = causalEncounter(), [shooter, victim] = runtime.state.agents;
    for (const actor of runtime.state.agents) actor.z = -55;
    Object.assign(shooter, { cooldown: 0, targetId: victim.id });
    Object.assign(victim, { hp, shield: 0 });
    runtime.step();
    const saved = runtime.checkpoint();
    assert.equal(saved.state.events.find(event => event.kind === 'elimination').actor, killer);
    assert.ok(saved.state.events.some(event => event.kind === 'shot' && event.tick === 61 && event.shot.hit));
    assert.doesNotThrow(() => BattleRoyaleRuntime.restore(saved));
  }
});

test('terminal storm retains priority over a simultaneous shot even at the safe center', () => {
  const runtime = new BattleRoyaleRuntime('restore-terminal-mixed', { agentCount: 3, matchTicks: 200 });
  for (let tick = 0; tick < 60; tick++) runtime.step();
  for (const actor of runtime.state.agents) Object.assign(actor, {
    x: 7, z: 7, hp: 100, shield: 75, path: [], action: 'aiming', strategy: 'hold', intent: 'Holding',
    busyUntil: 0, nextDecision: 300, cooldown: 300, targetId: null,
  });
  while (runtime.state.tick < 259) runtime.step();
  const [first, target] = runtime.state.agents;
  Object.assign(first, { weapon: 'Pulse Rifle', ammo: 24, cooldown: 0, targetId: target.id });
  const random = runtime.random.bind(runtime);
  runtime.random = stream => { const actual = random(stream); return stream.startsWith('combat:') ? 0 : actual; };
  runtime.step();
  const saved = runtime.checkpoint();
  assert.equal(saved.state.tick, 260); assert.equal(saved.state.phase, 'intermission');
  assert.equal(saved.state.agents.filter(actor => actor.alive).length, 0);
  assert.ok(saved.state.events.some(event => event.kind === 'shot' && event.shot.hit));
  assert.ok(saved.state.events.filter(event => event.kind === 'elimination').every(event => event.actor === null));
  assert.doesNotThrow(() => BattleRoyaleRuntime.restore(saved));
  assert.throws(() => BattleRoyaleRuntime.restore(changed(saved, value => {
    value.state.events.find(event => event.kind === 'elimination' && event.target === target.id).actor = first.id;
    value.state.agents.find(actor => actor.id === first.id).kills++;
  })));
});

test('a clipped first death tick may legitimately omit the credited shot', () => {
  const runtime = new BattleRoyaleRuntime('restore-tail-window');
  for (let tick = 0; tick < 536; tick++) runtime.step();
  const saved = runtime.checkpoint(), first = saved.state.events[0];
  const death = saved.state.events.find(event => event.kind === 'elimination' && event.tick === first.tick);
  assert.equal(saved.state.events.length, 80); assert.ok(first.id > 1); assert.ok(death?.actor);
  assert.ok(!saved.state.events.some(event => event.kind === 'shot' && event.tick === death.tick && event.actor === death.actor && event.target === death.target && event.shot.hit));
  assert.deepEqual(BattleRoyaleRuntime.restore(saved).checkpoint(), saved);
});

test('genuine initial, first-shot, terminal and rollover states retain exact continuation', () => {
  const runtime = new BattleRoyaleRuntime('restore-boundaries', { matchTicks: 200, intermissionTicks: 20 });
  const saved = [runtime.checkpoint()]; let firstShot = false, terminal = false;
  for (let tick = 0; tick < 500; tick++) {
    runtime.step();
    const checkpoint = runtime.checkpoint();
    if (!firstShot && checkpoint.state.agents.some(agent => agent.fireTick >= 60)) { firstShot = true; saved.push(checkpoint); }
    if (!terminal && checkpoint.state.phase === 'intermission') { terminal = true; saved.push(checkpoint); }
    if (checkpoint.state.matchId === 2 && checkpoint.state.phase === 'countdown') { saved.push(checkpoint); break; }
  }
  assert.ok(firstShot && terminal); assert.equal(saved.at(-1).state.matchId, 2);
  for (const checkpoint of saved) {
    const a = BattleRoyaleRuntime.restore(checkpoint), b = BattleRoyaleRuntime.restore(clone(checkpoint));
    assert.deepEqual(a.checkpoint(), checkpoint);
    for (let tick = 0; tick < 25; tick++) { a.step(); b.step(); }
    assert.deepEqual(a.checkpoint(), b.checkpoint());
  }
  const ended = saved.find(value => value.state.phase === 'intermission');
  assert.equal(ended.state.events.at(-1).kind, 'result');
  assert.throws(() => BattleRoyaleRuntime.restore(changed(ended, value => { value.state.events.at(-1).actor = value.state.winner === value.state.agents[0].id ? value.state.agents[1].id : value.state.agents[0].id; })));
});

test('retained elimination evidence accounts for trades, storm deaths and bounded event tails', () => {
  const runtime = new BattleRoyaleRuntime('restore-evidence-accounting', { agentCount: 2 });
  for (let tick = 0; tick < 60; tick++) runtime.step();
  const [first, second] = runtime.state.agents;
  for (const actor of runtime.state.agents) Object.assign(actor, { x: actor === first ? -32 : -28, z: 10, hp: 5, shield: 0, weapon: 'Pulse Rifle', ammo: 24, action: 'aiming', strategy: 'engage', intent: 'Engaging', busyUntil: 0, nextDecision: 1000, cooldown: 0, targetId: actor === first ? second.id : first.id, path: [] });
  const random = runtime.random.bind(runtime);
  runtime.random = stream => { const actual = random(stream); return stream.startsWith('combat:') ? 0 : actual; };
  runtime.step();
  const trade = runtime.checkpoint();
  assert.equal(trade.state.phase, 'intermission'); assert.equal(trade.state.winner, null);
  assert.deepEqual(trade.state.agents.map(agent => agent.kills), [1, 1]);
  assert.doesNotThrow(() => BattleRoyaleRuntime.restore(trade));
  assert.throws(() => BattleRoyaleRuntime.restore(changed(trade, value => { value.state.agents[0].kills = 0; })));

  const stormRuntime = new BattleRoyaleRuntime('restore-storm-accounting', { agentCount: 2, matchTicks: 200 });
  for (let tick = 0; tick < 60; tick++) stormRuntime.step();
  for (const actor of stormRuntime.state.agents) Object.assign(actor, { x: 7, z: 7, hp: 100, shield: 75, path: [], action: 'aiming', strategy: 'hold', intent: 'Holding', busyUntil: 0, nextDecision: 300, targetId: null });
  while (stormRuntime.state.phase !== 'intermission') stormRuntime.step();
  const storm = stormRuntime.checkpoint();
  assert.equal(storm.state.agents.filter(agent => agent.alive).length, 0);
  assert.equal(storm.state.events.filter(event => event.kind === 'elimination' && event.actor === null).length, 2);
  assert.doesNotThrow(() => BattleRoyaleRuntime.restore(storm));
  assert.throws(() => BattleRoyaleRuntime.restore(changed(storm, value => { value.state.agents[0].kills = 1; })));

  const tailRuntime = new BattleRoyaleRuntime('restore-tail-window');
  for (let tick = 0; tick < 600; tick++) tailRuntime.step();
  const tail = tailRuntime.checkpoint();
  assert.equal(tail.state.events.length, 80); assert.ok(tail.state.events[0].id > 2);
  assert.doesNotThrow(() => BattleRoyaleRuntime.restore(tail), 'trimmed deployment/start events are not required to remain');
  assert.throws(() => BattleRoyaleRuntime.restore(changed(tail, value => {
    const event = value.state.events.at(-1); event.kind = 'result'; event.actor = value.state.agents[0].id; event.target = null; event.shot = null;
  })));
});
