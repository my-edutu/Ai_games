'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const authority = import(pathToFileURL(path.resolve(__dirname, '../../games/eko-street-run/src/endless/authority.mjs')).href);

test('endless authority repeats, restores, and does not mutate its input state', async () => {
  const a = await authority;
  let left = a.createRun({ seed: 'eko-endless-replay', mode: 'player' });
  let right = a.createRun({ seed: 'eko-endless-replay', mode: 'player' });
  const original = JSON.stringify(left);
  a.stepRun(left, ['jump']);
  assert.equal(JSON.stringify(left), original);
  for (let tick = 0; tick < 1800; tick++) {
    const actions = tick % 97 === 0 ? ['jump'] : tick % 131 === 0 ? ['slide'] : tick % 211 === 0 ? ['right'] : tick % 173 === 0 ? ['left'] : [];
    left = a.stepRun(left, actions);
    right = a.stepRun(right, actions);
    if (tick === 800) right = a.restoreRun(a.serializeRun(right));
  }
  assert.equal(a.checksumRun(left), a.checksumRun(right));
  const damaged = JSON.parse(a.serializeRun(left));
  damaged.state.score += 1;
  assert.throws(() => a.restoreRun(JSON.stringify(damaged)), /checksum|integrity/i);
});

test('hidden future content cannot change public pilot observations or decisions', async () => {
  const a = await authority;
  const state = a.createRun({ seed: 'eko-private-future', mode: 'ai' });
  const altered = structuredClone(state);
  altered.seed = 'a-different-hidden-seed';
  altered.hazards = altered.hazards.filter(h => h.distance - state.distance <= 38);
  altered.hazards.push({ id: 'private-future', type: 'bus', lane: 1, x: 0, y: 0, width: 2, height: 3, length: 6, distance: state.distance + 90, resolved: false });
  const first = a.observeRun(state), second = a.observeRun(altered);
  assert.deepEqual(second, first);
  assert.deepEqual(a.decidePilot(second, {}), a.decidePilot(first, {}));
  assert.equal(Object.hasOwn(first, 'seed'), false);
  assert.ok(first.hazards.every(h => h.distance - first.distance <= 38));
});

test('pause freezes logical time; lane changes are continuous and bounded', async () => {
  const a = await authority;
  let state = a.createRun({ seed: 'eko-controls' });
  state = a.stepRun(state, ['right']);
  assert.ok(state.player.x > 0 && state.player.x < 2.4);
  assert.equal(state.player.targetLane, 2);
  for (let i = 0; i < 30; i++) state = a.stepRun(state, []);
  assert.equal(state.player.x, 2.4);
  state = a.stepRun(state, ['pause']);
  const pausedTick = state.tick, pausedDistance = state.distance;
  for (let i = 0; i < 120; i++) state = a.stepRun(state, ['left', 'jump']);
  assert.equal(state.tick, pausedTick);
  assert.equal(state.distance, pausedDistance);
  state = a.stepRun(state, ['resume']);
  assert.equal(state.phase, 'running');
  assert.equal(state.tick, pausedTick, 'lifecycle-only controls do not manufacture simulation ticks');
  state = a.stepRun(state, []);
  assert.equal(state.tick, pausedTick + 1);
});

test('input ordering is preserved and a terminal run never silently restarts', async () => {
  const a = await authority;
  const source = a.createRun({ seed: 'eko-command-order' });
  source.player.x = -2.4; source.player.lane = 0; source.player.targetLane = 0;
  const leftThenRight = a.stepRun(source, ['left', 'right']);
  const rightThenLeft = a.stepRun(source, ['right', 'left']);
  assert.equal(leftThenRight.player.targetLane, 1);
  assert.equal(rightThenLeft.player.targetLane, 0);
  let finished = isolated(a, 'bus');
  finished.lives = 1;
  for (let i = 0; i < 200; i++) finished = a.stepRun(finished, []);
  assert.equal(finished.phase, 'gameover');
  const last = a.checksumRun(finished);
  for (let i = 0; i < 3600; i++) finished = a.stepRun(finished, ['resume', 'left', 'jump']);
  assert.equal(a.checksumRun(finished), last);
});

function isolated(a, type, overrides = {}) {
  const state = a.createRun({ seed: 'eko-contact-' + type });
  state.hazards = [{ id: 'fixture', type, lane: 1, x: 0, y: type === 'canopy' ? 1.1 : 0, width: 1.8, height: type === 'canopy' ? 1.0 : type === 'barrier' ? .82 : 2.8, length: type === 'bus' ? 5.2 : .9, distance: 8, resolved: false, ...overrides }];
  state.coins = [];
  state.nextEncounterDistance = 1000;
  return state;
}

test('jump and slide clear their real colliders, while standing contact costs one life', async () => {
  const a = await authority;
  for (const [type, action] of [['barrier', 'jump'], ['canopy', 'slide']]) {
    let safe = isolated(a, type), hit = isolated(a, type);
    for (let tick = 0; tick < 70; tick++) {
      const distance = 8 - safe.distance;
      const shouldAct = action === 'jump' ? distance <= safe.speed * .33 + .7 : distance <= safe.speed * .25 + .7;
      safe = a.stepRun(safe, shouldAct ? [action] : []);
      hit = a.stepRun(hit, []);
    }
    assert.equal(safe.lives, 3, action + ' must clear its declared obstacle');
    assert.equal(hit.lives, 2, 'standing contact must cost exactly one life');
    assert.ok(hit.events.some(e => e.type === 'player.hit'));
  }
});

test('crossing a bus lane during forward overlap uses swept lateral collision', async () => {
  const a = await authority;
  let state = isolated(a, 'bus', { distance: 1.2, length: 6 });
  state.player.x = -2.4; state.player.lane = 0; state.player.targetLane = 0;
  state = a.stepRun(state, ['right', 'right']);
  for (let i = 0; i < 30; i++) state = a.stepRun(state, []);
  assert.equal(state.lives, 2, 'cannot teleport across an occupied middle lane');
  assert.ok(state.player.hitTicks > 0);
});

test('a hit resets the skill streak and AI assistance stays attached to a record', async () => {
  const a = await authority;
  let state = isolated(a, 'bus');
  state.clearedCount = 25; state.clearStreak = 25; state.combo = 5;
  for (let tick = 0; tick < 70; tick++) state = a.stepRun(state, []);
  assert.equal(state.combo, 1);
  assert.equal(state.clearStreak, 0);
  state.hazards = [{ id: 'clear-after-hit', encounterIndex: 100, type: 'bus', lane: 0, x: -2.4,
    y: 0, width: 1.8, height: 2.8, length: 3, distance: state.distance + 2, resolved: false }];
  for (let tick = 0; tick < 60; tick++) state = a.stepRun(state, []);
  assert.equal(state.combo, 1, 'one clearance cannot restore the old five-times streak');
  state = a.stepRun(state, [{ type: 'set-mode', mode: 'ai' }]);
  state = a.stepRun(state, [{ type: 'set-mode', mode: 'player' }]);
  assert.equal(a.snapshotRun(state).recordMode, 'ai', 'AI-assisted play must never become a human-only record');
});

test('restoration validates collision shapes and provenance even with a recomputed checksum', async () => {
  const a = await authority;
  const state = a.createRun({ seed: 'eko-save-validation' });
  state.hazards[0].width = -2;
  assert.throws(() => a.restoreRun({ version: 1, state, checksum: a.checksumRun(state) }), /invalid|collider|hazard/i);
  const other = a.createRun({ seed: 'eko-save-provenance' });
  other.district.index = 5;
  assert.throws(() => a.restoreRun({ version: 1, state: other, checksum: a.checksumRun(other) }), /district|provenance|invalid/i);
});

test('R1 regression: contact in any generated row forbids clean clearance rewards for the entire encounter', async () => {
  const a = await authority;
  for (const type of ['barrier', 'canopy', 'gap']) {
    let encounter;
    for (let index = 0; index < 8; index++) {
      const candidate = a.generateEncounter('critic-r1-row', index, 8, 0);
      if (candidate.hazards.length === 3 && candidate.hazards.every(h => h.type === type)) encounter = candidate;
    }
    assert.ok(encounter, type + ' fixture must use actual generated content');
    let state = a.createRun({ seed: 'critic-r1-' + type });
    state.hazards = encounter.hazards; state.coins = []; state.nextEncounterDistance = 1000;
    for (let tick = 0; tick < 120; tick++) state = a.stepRun(state, []);
    assert.equal(state.lives, 2, type + ' must reproduce one real contact');
    assert.equal(state.clearedCount, 0, type + ' contact cannot earn a clean clearance');
    assert.equal(state.clearStreak, 0);
    assert.equal(state.trickScore, 0);
    assert.equal(state.events.filter(e => e.type === 'obstacle.cleared').length, 0);
    assert.equal(state.events.filter(e => e.type === 'obstacle.failed').length, 1);
  }
});

test('R1 regression: an encounter settles once after its longest collider and labels only the actual maneuver', async () => {
  const a = await authority;
  let state = a.createRun({ seed: 'critic-mixed-length' });
  state.player.x = 2.4; state.player.lane = 2; state.player.targetLane = 2;
  state.hazards = [
    { id: 'short-barrier', encounterIndex: 0, type: 'barrier', lane: 1, x: 0, y: 0, width: 1.86, height: .82, length: .8, distance: 8, resolved: false },
    { id: 'long-bus', encounterIndex: 0, type: 'bus', lane: 0, x: -2.4, y: 0, width: 1.86, height: 2.75, length: 5.2, distance: 8, resolved: false },
  ];
  state.coins = []; state.nextEncounterDistance = 1000;
  while (state.distance < 9.2) state = a.stepRun(state, []);
  assert.equal(state.clearedCount, 0, 'the longer bus is still alongside the player');
  for (let tick = 0; tick < 150; tick++) state = a.stepRun(state, []);
  const clearances = state.events.filter(e => e.type === 'obstacle.cleared');
  assert.equal(clearances.length, 1);
  assert.equal(clearances[0].action, 'avoid', 'walking in a clear lane is not a jump');
  assert.equal(state.clearedCount, 1);
});

test('R1 regression: a struck bus stays visible through passage but is absent from pilot threats', async () => {
  const a = await authority;
  let state = isolated(a, 'bus', { encounterIndex: 0 });
  while (state.lives === 3) state = a.stepRun(state, []);
  const struck = a.snapshotRun(state).hazards.find(h => h.id === 'fixture');
  assert.ok(struck, 'contact must not delete a full bus at its front bumper');
  assert.equal(struck.resolved, true);
  assert.equal(a.observeRun(state).hazards.some(h => h.id === 'fixture'), false);
  for (let tick = 0; tick < 30; tick++) state = a.stepRun(state, []);
  assert.ok(a.snapshotRun(state).hazards.some(h => h.id === 'fixture'), 'bus body remains through recovery');
  while (a.snapshotRun(state).hazards.some(h => h.id === 'fixture')) state = a.stepRun(state, []);
  assert.ok(state.distance > 8 + 5.2 / 2 + 16, 'retirement happens behind the trailing camera, not at contact');
});

test('R1 regression: slide cancels to jump immediately only when the canopy opening is clear', async () => {
  const a = await authority;
  let open = isolated(a, 'canopy', { distance: 100 });
  open = a.stepRun(open, ['slide']);
  for (let tick = 0; tick < 7; tick++) open = a.stepRun(open, []);
  open = a.stepRun(open, [{ type: 'jump', inputId: 73, actionIndex: 0 }]);
  assert.equal(open.player.slideTicks, 0);
  assert.equal(open.player.grounded, false);
  assert.ok(open.player.y > 0 && open.player.vy > 0);
  assert.equal(open.player.action, 'jump');
  assert.ok(open.events.some(e => e.type === 'player.jumped' && e.inputId === 73));

  let under = isolated(a, 'canopy', { distance: 8, length: 4 });
  under.distance = 8; under.player.slideTicks = 3;
  under = a.stepRun(under, [{ type: 'jump', inputId: 74, actionIndex: 0 }]);
  assert.equal(under.player.grounded, true);
  assert.ok(under.player.slideTicks > 0);
  assert.equal(under.inputResults[0].status, 'buffered');
  for (let tick = 0; tick < 8; tick++) under = a.stepRun(under, []);
  assert.equal(under.lives, 3, 'slide expiry cannot expand the collision body into an overhead opening');
  assert.ok(under.player.slideTicks > 0);

  let exiting = isolated(a, 'canopy', { distance: 8, length: 2 });
  exiting.distance = 9; exiting.player.slideTicks = 20;
  exiting = a.stepRun(exiting, [{ type: 'jump', inputId: 75, actionIndex: 0 }]);
  for (let tick = 0; tick < 4; tick++) exiting = a.stepRun(exiting, []);
  assert.equal(exiting.lives, 3);
  assert.equal(exiting.player.grounded, false, 'a still-buffered jump starts after leaving the opening');
  assert.ok(exiting.events.some(e => e.type === 'player.jumped' && e.inputId === 75));
});

test('R1 naming correction keeps district five in place as the original Island Link', async () => {
  const a = await authority;
  const state = a.createRun({ seed: 'critic-district-name', startDistrict: 5 });
  assert.equal(state.district.index, 5);
  assert.equal(state.district.id, 'island-link');
  assert.equal(state.district.name, 'Island Link');
});

test('R1 saved progress migrates the bridge name and outcome ledger without resetting the run', async () => {
  const a = await authority;
  let legacy = a.createRun({ seed: 'critic-save-migration', startDistrict: 5 });
  for (let tick = 0; tick < 100; tick++) legacy = a.stepRun(legacy, []);
  legacy.district.id = 'third-mainland'; legacy.district.name = 'Third Mainland Bridge';
  delete legacy.rulesRevision; delete legacy.encounterOutcomes; delete legacy.inputResults;
  const restored = a.restoreRun({ version: 1, state: legacy, checksum: a.checksumRun(legacy) });
  assert.equal(restored.tick, legacy.tick);
  assert.equal(restored.distance, legacy.distance);
  assert.equal(restored.score, legacy.score);
  assert.equal(restored.coinCount, legacy.coinCount);
  assert.equal(restored.district.name, 'Island Link');
  assert.equal(restored.rulesRevision, a.ENDLESS_RULE_REVISION);
  assert.ok(Array.isArray(restored.encounterOutcomes));
});

// Verbatim save produced by the preserved, independently fingerprinted R1
// authority at tick206. Do not replace this with a stripped current state.
const genuineR1Save = () => fs.readFileSync(path.resolve(__dirname, 'fixtures/genuine-r1-post-hit-save.json'), 'utf8');
test('R2 migration regression: the genuine R1 middle-lane contact cannot earn a new clean bonus', async () => {
  const a = await authority;
  const serialized = genuineR1Save(), envelope = JSON.parse(serialized);
  assert.equal(envelope.checksum, '908b0499');
  assert.equal(a.checksumRun(envelope.state), envelope.checksum);
  assert.deepEqual(envelope.state.hazards.filter(h => h.encounterIndex === 0).map(h => h.resolved), [false, true, false]);
  assert.ok(envelope.state.hazards.every(h => !Object.hasOwn(h, 'resolution')));
  let state = a.restoreRun(serialized);
  assert.equal(state.tick, 206);
  assert.equal(state.distance, 41.305747);
  assert.equal(state.score, 410);
  assert.equal(state.lives, 2);
  assert.equal(state.encounterOutcomes.find(row => row.id === 'encounter-0').failed, true);
  for (let tick = 0; tick < 41; tick++) state = a.stepRun(state, []);
  assert.equal(state.tick, 247);
  assert.equal(state.trickScore, 0);
  assert.equal(state.clearedCount, 0);
  assert.equal(state.clearStreak, 0);
  assert.equal(state.events.filter(e => e.type === 'obstacle.cleared').length, 0);
  assert.equal(state.events.filter(e => e.type === 'obstacle.failed').length, 1);
});

test('R2 migration regression: legacy failure is independent of lane, hazard order, length and retained events', async () => {
  const a = await authority;
  for (const lane of [0, 1, 2]) for (const order of [[0, 1, 2], [2, 1, 0], [1, 2, 0]]) for (const mixedLengths of [false, true]) {
    // These are declared permutations of the genuine old-format fixture, not
    // claims of independently captured historical runs.
    const legacy = JSON.parse(genuineR1Save()).state;
    const row = legacy.hazards.filter(h => h.encounterIndex === 0);
    row.forEach(h => { h.resolved = h.lane === lane; });
    if (mixedLengths) {
      const long = row.find(h => h.lane !== lane);
      long.type = 'bus'; long.length = 5.2; long.height = 2.75;
    }
    legacy.hazards = [...order.map(index => row[index]), ...legacy.hazards.filter(h => h.encounterIndex !== 0)];
    legacy.player.x = a.LANE_X[lane]; legacy.player.lane = lane; legacy.player.targetLane = lane;
    legacy.events = []; // Bounded history is not evidence that no contact occurred.
    let state = a.restoreRun({ version: 1, state: legacy, checksum: a.checksumRun(legacy) });
    assert.equal(state.encounterOutcomes.find(outcome => outcome.id === 'encounter-0').failed, true, JSON.stringify({ lane, order, mixedLengths }));
    while (state.distance < 48) state = a.stepRun(state, []);
    assert.equal(state.trickScore, 0);
    assert.equal(state.clearedCount, 0);
    assert.equal(state.clearStreak, 0);
  }
  const settled = JSON.parse(genuineR1Save()).state;
  settled.tick = 247; settled.distance = 48.163813;
  settled.hazards.filter(h => h.encounterIndex === 0).forEach(h => { h.resolved = true; });
  settled.lastClearIndex = 0; settled.clearedCount = 1; settled.clearStreak = 1; settled.trickScore = 40;
  settled.score = Math.floor(settled.distance) * 10 + settled.coinCount * 25 + settled.trickScore;
  let state = a.restoreRun({ version: 1, state: settled, checksum: a.checksumRun(settled) });
  assert.equal(state.encounterOutcomes.find(row => row.id === 'encounter-0').settled, true);
  for (let tick = 0; tick < 30; tick++) state = a.stepRun(state, []);
  assert.equal(state.trickScore, 40, 'preserve already-earned legacy points without awarding them again');
  assert.equal(state.clearedCount, 1);
  assert.equal(state.events.filter(e => e.type === 'obstacle.cleared').length, 0);
});

function workerHarness(a) {
  let now = 0, nextTimer = 0, listener, messageCursor = 0;
  const timers = new Map(), messages = [];
  const self = { addEventListener(type, fn) { if (type === 'message') listener = fn; }, postMessage(message) { messages.push(structuredClone(message)); } };
  const context = vm.createContext({ ...a, self, performance: { now: () => now },
    setTimeout(callback, delay) { const id = ++nextTimer; timers.set(id, { due: now + delay, callback }); return id; },
    clearTimeout(id) { timers.delete(id); }, structuredClone });
  const source = fs.readFileSync(path.resolve(__dirname, '../../public/eko-run/endless/runner-worker.js'), 'utf8')
    .replace(/^import\s*\{[\s\S]*?\}\s*from\s*'\/eko\/endless\/authority\.mjs';/, '');
  vm.runInContext(source, context, { filename: 'production-runner-worker.js' });
  function acknowledge() {
    while (messageCursor < messages.length) {
      const m = messages[messageCursor++];
      if (m.type === 'snapshot') listener({ data: { type: 'ack', epoch: m.snapshot.epoch, tick: m.snapshot.tick } });
    }
  }
  return { messages,
    send(data) { listener({ data }); acknowledge(); },
    advance(ms) {
      const end = now + ms;
      let guard = 0;
      while (true) {
        const next = [...timers.entries()].sort((x, y) => x[1].due - y[1].due || x[0] - y[0])[0];
        if (!next || next[1].due > end) break;
        if (++guard > 10000) throw Error('Unbounded worker callback loop');
        now = next[1].due; timers.delete(next[0]); next[1].callback(); acknowledge();
      }
      now = end;
    },
  };
}

test('R1 telemetry regression: worker echoes exact ordered input IDs and handles buffered, no-effect and rejected commands', async () => {
  const a = await authority, worker = workerHarness(a);
  worker.send({ type: 'start', options: { seed: 'critic-input-correlation', mode: 'player' } });
  worker.send({ type: 'input', inputId: 101, actions: ['left', 'left', 'jump'] });
  worker.advance(25);
  const first = worker.messages.filter(m => m.type === 'input-result' && m.inputId === 101);
  assert.deepEqual(first.map(m => [m.actionIndex, m.action, m.status]), [[0, 'left', 'applied'], [1, 'left', 'no-effect'], [2, 'jump', 'applied']]);
  assert.ok(first.every(m => m.appliedTick === 1 && m.epoch === 1));
  worker.send({ type: 'input', inputId: 102, actions: ['jump'] }); worker.advance(25);
  assert.equal(worker.messages.find(m => m.type === 'input-result' && m.inputId === 102)?.status, 'buffered');
  worker.send({ type: 'pause' });
  worker.send({ type: 'input', inputId: 103, actions: ['right'] });
  assert.equal(worker.messages.find(m => m.type === 'input-result' && m.inputId === 103)?.status, 'rejected');
  worker.send({ type: 'resume' });
  worker.send({ type: 'input', inputId: 104, actions: ['right'] });
  worker.send({ type: 'pause' });
  assert.equal(worker.messages.find(m => m.type === 'input-result' && m.inputId === 104)?.status, 'rejected', 'queued input cancelled by pause must be accounted for');
  assert.equal(worker.messages.filter(m => m.type === 'error').length, 0);
});

test('R3 regression: buffered input receives one terminal result after execution, expiry, supersession or restart', async () => {
  const a = await authority, worker = workerHarness(a);
  worker.send({ type: 'start', options: { seed: 'r3-buffer-outcomes', mode: 'player' } });
  worker.send({ type: 'input', inputId: 201, actions: ['jump'] }); worker.advance(25);
  worker.send({ type: 'input', inputId: 202, actions: ['jump'] }); worker.advance(25);
  worker.send({ type: 'pause' }); worker.advance(500);
  assert.equal(worker.messages.filter(m => m.inputId === 202 && m.terminal).length, 0, 'pause must freeze the pending input lifetime');
  worker.send({ type: 'resume' }); worker.advance(150);
  let results = worker.messages.filter(m => m.type === 'input-result' && m.inputId === 202);
  assert.deepEqual(results.map(m => [m.status, !!m.terminal, m.reason]), [['buffered', false, 'airborne'], ['no-effect', true, 'expired']]);
  assert.ok(results[1].appliedTick > results[0].appliedTick);
  assert.ok(results.every(m => m.epoch === 1 && m.actionIndex === 0 && m.action === 'jump'));

  worker.send({ type: 'input', inputId: 203, actions: ['jump', 'jump'] }); worker.advance(25);
  const superseded = worker.messages.filter(m => m.inputId === 203 && m.terminal);
  assert.deepEqual(superseded.map(m => [m.actionIndex, m.status, m.reason]), [[0, 'no-effect', 'superseded']]);
  worker.send({ type: 'restart' });
  assert.ok(worker.messages.some(m => m.inputId === 203 && m.actionIndex === 1 && m.terminal && m.epoch === 1 && m.status === 'rejected' && m.reason === 'run-restarted'));

  const exiting = isolated(a, 'canopy', { distance: 8, length: 2 });
  exiting.distance = 9; exiting.score = 90; exiting.player.slideTicks = 20;
  worker.send({ type: 'start', savedRun: a.serializeRun(exiting) });
  worker.send({ type: 'input', inputId: 204, actions: ['jump'] }); worker.advance(180);
  results = worker.messages.filter(m => m.type === 'input-result' && m.inputId === 204);
  assert.deepEqual(results.map(m => [m.status, !!m.terminal, m.reason]), [['buffered', false, 'overhead-clearance'], ['applied', true, 'executed']]);
  assert.ok(results.every(m => m.epoch === 3));
  worker.advance(500);
  assert.equal(worker.messages.filter(m => m.inputId === 204 && m.terminal).length, 1, 'rolling event history must not resend a terminal outcome');
  assert.equal(worker.messages.filter(m => m.type === 'error').length, 0);
});

test('R3 regression: district encounter rhythms include complete staggered choices, without an eight-row period', async () => {
  const a = await authority, allMultiNames = new Set();
  for (let district = 0; district < 6; district++) {
    const multiNames = new Set(), names = [];
    let rewardForks = 0;
    for (let index = 0; index < 42; index++) {
      const encounter = a.generateEncounter('r3-district-rhythm', index, 50, district);
      names.push(encounter.name);
      const fronts = [...new Set(encounter.hazards.map(h => h.distance))];
      if (fronts.length < 2) continue;
      multiNames.add(encounter.name); allMultiNames.add(encounter.name);
      assert.ok(encounter.hazards.every(h => h.encounterIndex === index));
      for (const front of fronts) {
        const row = encounter.hazards.filter(h => h.distance === front);
        const clear = [0, 1, 2].filter(lane => !row.some(h => h.lane === lane));
        for (const hazard of row.filter(h => ['barrier', 'canopy', 'gap'].includes(h.type))) {
          const rich = encounter.coins.filter(c => c.lane === hazard.lane && Math.abs(c.distance - front) < 10).length;
          if (clear.some(lane => { const safe = encounter.coins.filter(c => c.lane === lane && Math.abs(c.distance - front) < 10).length; return safe > 0 && rich > safe; })) rewardForks++;
        }
      }
      const report = a.validateEncounter(encounter);
      assert.equal(report.valid, true, JSON.stringify({ district, index, name: encounter.name, report }));
      assert.equal(report.witnesses.length, 3);
    }
    assert.ok(multiNames.size >= 3, `district ${district} needs at least three authored multi-front rhythms`);
    assert.ok(rewardForks >= 3, `district ${district} needs actual richer maneuver routes and lower-reward clear routes`);
    assert.ok(names.some((name, index) => index >= 8 && name !== names[index - 8]), 'the old eight-row structural cycle must not persist');
  }
  assert.ok(allMultiNames.size >= 18, 'district identity must include distinct authored geometry, not just reordered shared rows');
});

test('R3 regression: validation reaches the final collider and rejects a later sealed road', async () => {
  const a = await authority;
  const encounter = { index: 0, distance: 42, districtIndex: 0, coins: [], hazards: [] };
  for (let lane = 0; lane < 3; lane++) {
    encounter.hazards.push({ id: 'jump-' + lane, type: 'barrier', lane, x: a.LANE_X[lane], y: 0, width: 1.86, height: .82, length: .8, distance: 42 });
    encounter.hazards.push({ id: 'sealed-' + lane, type: 'bus', lane, x: a.LANE_X[lane], y: 0, width: 1.86, height: 2.75, length: 5.2, distance: 78 });
  }
  assert.equal(a.validateEncounter(encounter).valid, false, 'a validator that stops after the first front misses a guaranteed later collision');
});

test('R3 regression: generated recovery space begins after the actual final collider rear', async () => {
  const a = await authority;
  for (let district = 0; district < 6; district++) for (let seed = 0; seed < 24; seed++) {
    const state = a.createRun({ seed: `r3-spacing-${seed}`, startDistrict: district });
    const rows = new Map();
    for (const h of state.hazards) {
      const row = rows.get(h.encounterIndex) || { first: Infinity, rear: -Infinity };
      row.first = Math.min(row.first, h.distance); row.rear = Math.max(row.rear, h.distance + h.length / 2); rows.set(h.encounterIndex, row);
    }
    const ordered = [...rows.entries()].sort((left, right) => left[0] - right[0]);
    for (let index = 1; index < ordered.length; index++) assert.ok(ordered[index][1].first + 1e-6 >= ordered[index - 1][1].rear + a.RULES.minimumEncounterSpacing, JSON.stringify({ district, seed, ordered }));
    assert.ok(state.nextEncounterDistance + 1e-6 >= ordered.at(-1)[1].rear + a.RULES.minimumEncounterSpacing);
  }
});

test('R3 regression: genuine revision-two progress retains active geometry, outcome history and record provenance', async () => {
  const a = await authority;
  const serialized = fs.readFileSync(path.resolve(__dirname, 'fixtures/genuine-r2-pre-sequence-save.json'), 'utf8');
  const previous = JSON.parse(serialized);
  assert.equal(previous.state.rulesRevision, 2); assert.equal(previous.checksum, '12bbd747');
  let restored = a.restoreRun(serialized);
  assert.equal(restored.rulesRevision, 3);
  for (const field of ['tick', 'distance', 'score', 'coinCount', 'lives', 'assisted', 'mode', 'nextEncounterDistance', 'nextEncounterIndex']) assert.equal(restored[field], previous.state[field], field);
  for (const field of ['hazards', 'coins', 'player', 'encounterOutcomes', 'events']) assert.deepEqual(restored[field], previous.state[field], field);
  const twin = a.restoreRun(a.serializeRun(restored));
  assert.equal(a.checksumRun(twin), a.checksumRun(restored));
  let other = twin;
  for (let tick = 0; tick < 300; tick++) { restored = a.stepRun(restored, []); other = a.stepRun(other, []); }
  assert.equal(a.checksumRun(restored), a.checksumRun(other));
});

test('R3 policy: visible rewards justify truthful intent and one remaining life favors the clear alternative', async () => {
  const a = await authority;
  const base = a.observeRun(a.createRun({ seed: 'r3-visible-risk-choice', mode: 'ai' }));
  base.tick = 18; base.distance = 0; base.speed = 25;
  base.player.x = -2.4; base.player.lane = 0; base.player.targetLane = 0;
  base.hazards = [
    { id: 'approach-bus', type: 'bus', lane: 0, x: -2.4, y: 0, width: 1.86, height: 2.75, length: 5.2, distance: 20 },
    { id: 'reward-canopy', type: 'canopy', lane: 1, x: 0, y: 1.1, width: 1.86, height: .94, length: 1, distance: 20 },
  ];
  base.coins = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(index => ({ id: 'rich-' + index, lane: 1, x: 0, y: .4, distance: 12 + index * 2 }));
  base.coins.push(...[0, 1, 2].map(index => ({ id: 'clear-' + index, lane: 2, x: 2.4, y: 1.05, distance: 18 + index * 2 })));
  const seen = { 'approach-bus': 0, 'reward-canopy': 0 };
  const confident = a.decidePilot({ ...base, lives: 3 }, { seen });
  const cautious = a.decidePilot({ ...base, lives: 1 }, { seen });
  assert.equal(confident.memory.goalLane, 1);
  assert.match(confident.intent, /richer slide/i);
  assert.equal(cautious.memory.goalLane, 2);
  assert.match(cautious.intent, /clear lane/i);
  assert.equal(Object.hasOwn(base, 'seed'), false);
});

test('R3 scoring: the public result breakdown is derived without changing score or pilot information', async () => {
  const a = await authority;
  const state = a.restoreRun(fs.readFileSync(path.resolve(__dirname, 'fixtures/genuine-r2-pre-sequence-save.json'), 'utf8'));
  const snapshot = a.snapshotRun(state);
  assert.deepEqual(snapshot.scoreBreakdown, { distance: Math.floor(state.distance) * 10, collectibles: state.coinCount * 25, flow: state.trickScore });
  assert.equal(Object.values(snapshot.scoreBreakdown).reduce((total, score) => total + score, 0), snapshot.score);
  assert.equal(Object.hasOwn(a.observeRun(state), 'scoreBreakdown'), false);
  assert.deepEqual(a.snapshotRun(a.restoreRun(a.serializeRun(state))).scoreBreakdown, snapshot.scoreBreakdown);
});

test('R3 telemetry: restored pending metadata cannot acknowledge a new epoch command with a reused input ID', async () => {
  const a = await authority, worker = workerHarness(a);
  let saved = a.createRun({ seed: 'r3-old-input-epoch' });
  saved = a.stepRun(saved, ['jump']);
  saved = a.stepRun(saved, [{ type: 'jump', inputId: 301, actionIndex: 0 }]);
  worker.send({ type: 'start', savedRun: a.serializeRun(saved) });
  worker.send({ type: 'input', inputId: 301, actions: ['jump'] }); worker.advance(25);
  assert.equal(worker.messages.filter(m => m.inputId === 301 && m.terminal).length, 0, 'an old session buffer is not the new request');
  worker.advance(150);
  const terminal = worker.messages.filter(m => m.inputId === 301 && m.terminal);
  assert.equal(terminal.length, 1);
  assert.equal(terminal[0].reason, 'expired');
  assert.equal(terminal[0].epoch, 1);
});

function sequenceState(a, encounter, entryLane = 1, lives = 3) {
  const state = a.createRun({ seed: 'r3-physical-sequence', mode: 'ai', difficulty: 'hard', startDistrict: encounter.districtIndex });
  state.distance = encounter.distance - a.RULES.observationRange;
  state.speed = 25; state.score = Math.floor(state.distance) * 10; state.lives = lives;
  state.player.x = a.LANE_X[entryLane]; state.player.lane = entryLane; state.player.targetLane = entryLane;
  state.hazards = structuredClone(encounter.hazards); state.coins = structuredClone(encounter.coins);
  state.encounterOutcomes = []; state.nextEncounterIndex = encounter.index + 1; state.nextEncounterDistance = 100000;
  return state;
}

test('R3 low-life policy clears every authored spatial variant from all entry lanes at 25 m/s', async () => {
  const a = await authority, variants = new Map();
  for (let sample = 0; sample < 6000; sample++) {
    const encounter = a.generateEncounter('r3-caution-variant-' + sample, sample % 42, 8442, sample % 6);
    const shape = JSON.stringify([
      encounter.hazards.map(h => [h.type, h.lane, h.distance, h.width, h.height, h.length, h.y]).sort(),
      encounter.coins.map(c => [c.lane, c.distance, c.y]).sort(),
    ]);
    variants.set(shape, encounter);
  }
  assert.equal(variants.size, 120, '18 district phrases × six lane permutations, plus four shared rows × three reward lanes');
  let traversals = 0;
  for (const encounter of variants.values()) for (const lives of [1, 2]) for (const lane of [0, 1, 2]) {
    let state = sequenceState(a, encounter, lane, lives), memory = {};
    const rear = Math.max(...encounter.hazards.map(h => h.distance + h.length / 2));
    for (let tick = 0; tick < 512 && state.distance - a.RULES.halfLength <= rear + .5; tick++) {
      let actions = [];
      if (tick % a.RULES.decisionTicks === 0) { const decision = a.decidePilot(a.observeRun(state), memory); memory = decision.memory; actions = decision.actions; }
      state = a.stepRun(state, actions);
      assert.equal(state.lives, lives, JSON.stringify({ sequence: encounter.name, lane, lives, tick, distance: state.distance, events: state.events.slice(-3) }));
    }
    assert.ok(state.distance - a.RULES.halfLength > rear);
    assert.equal(state.clearedCount, 1, 'the complete sequence awards one outcome');
    traversals++;
  }
  console.log('Eko cautious-policy validation:', JSON.stringify({ spatialVariants: variants.size, traversals, speed: 25, remainingLives: [1, 2], entryLanes: 3 }));
});

test('R3 compound outcome: a first-front contact remains a failed encounter after that geometry retires', async () => {
  const a = await authority;
  let encounter;
  for (let index = 0; index < 7; index++) {
    const candidate = a.generateEncounter('r3-compound-failure', index, 8442, 0);
    if (candidate.name === 'yaba-campus-switch') encounter = candidate;
  }
  assert.ok(encounter);
  const firstBarrier = encounter.hazards.find(h => h.distance === encounter.distance && h.type === 'barrier');
  let state = sequenceState(a, encounter, firstBarrier.lane), memory = {};
  state.coins = [];
  while (state.lives === 3) state = a.stepRun(state, []);
  const firstRear = Math.max(...encounter.hazards.filter(h => h.distance === encounter.distance).map(h => h.distance + h.length / 2));
  const finalRear = Math.max(...encounter.hazards.map(h => h.distance + h.length / 2));
  while (state.distance - a.RULES.halfLength <= finalRear + .5) {
    let actions = [];
    if (state.tick % 6 === 0) { const decision = a.decidePilot(a.observeRun(state), memory); memory = decision.memory; actions = decision.actions; }
    state = a.stepRun(state, actions);
    if (state.distance > firstRear + a.RULES.renderBehindDistance && state.distance - a.RULES.halfLength <= finalRear) {
      assert.ok(!state.hazards.some(h => h.id === firstBarrier.id), 'the earlier collider has retired');
      assert.equal(state.encounterOutcomes[0].failed, true);
      assert.equal(state.encounterOutcomes[0].settled, false);
    }
  }
  assert.equal(state.trickScore, 0); assert.equal(state.clearedCount, 0);
  assert.equal(state.events.filter(e => e.type === 'obstacle.cleared').length, 0);
  assert.equal(state.events.filter(e => e.type === 'obstacle.failed').length, 1);
});

test('authored encounter corpus has a verified physical escape and bounded warning window', async () => {
  const a = await authority;
  const types = new Set();
  let sampled = 0, minimumWarning = Infinity;
  for (const difficulty of ['easy', 'normal', 'hard']) {
    for (let sample = 0; sample < 10000; sample++) {
      const index = sample % 200;
      const encounter = a.generateEncounter('eko-grammar-' + difficulty + '-' + sample, index, 50 + index * 36, sample % 6);
      const report = a.validateEncounter(encounter);
      assert.equal(report.valid, true, JSON.stringify({ difficulty, sample, index, report }));
      assert.ok(report.warningSeconds >= 1.1);
      assert.equal(report.witnesses.length, 3, 'all three entry lanes need a physical escape');
      sampled++; minimumWarning = Math.min(minimumWarning, report.warningSeconds);
      encounter.hazards.forEach(h => types.add(h.type));
    }
  }
  for (const type of ['bus', 'barrier', 'canopy', 'cones', 'gap']) assert.ok(types.has(type), type);
  console.log('Eko encounter validation:', JSON.stringify({ sampled, perDifficulty: 10000, conservativeSpeed: 25, minimumWarningSeconds: minimumWarning, exhaustive: false }));
});

test('ten-minute seeded autoplay stays legal, moving, bounded and varied', async () => {
  const a = await authority;
  const report = [];
  for (const [seed, difficulty] of [['eko-endurance-01', 'normal'], ['eko-endurance-02', 'normal'], ['eko-endurance-03', 'normal'], ['eko-endurance-04', 'normal'], ['eko-endurance-easy-01', 'easy'], ['eko-endurance-easy-02', 'easy'], ['eko-endurance-hard-01', 'hard'], ['eko-endurance-hard-02', 'hard']]) {
    let state = a.createRun({ seed, mode: 'ai', difficulty }), memory = {}, commands = [];
    const used = new Set();
    let longestStationary = 0, stationary = 0, maxHazards = 0, maxCoins = 0;
    for (let tick = 0; tick < 60 * 60 * 10; tick++) {
      if (tick % 6 === 0) {
        const plan = a.decidePilot(a.observeRun(state), memory);
        memory = plan.memory; commands = plan.actions;
        commands.forEach(command => used.add(typeof command === 'string' ? command : command.type));
      }
      const prior = state.distance;
      state = a.stepRun(state, commands); commands = [];
      stationary = state.distance <= prior ? stationary + 1 : 0;
      longestStationary = Math.max(longestStationary, stationary);
      maxHazards = Math.max(maxHazards, state.hazards.length);
      maxCoins = Math.max(maxCoins, state.coins.length);
      assert.notEqual(state.phase, 'gameover', JSON.stringify({ seed, tick, distance: state.distance, events: state.events.slice(-5) }));
    }
    assert.ok(longestStationary <= 120, 'autoplay must not stall longer than two seconds');
    assert.ok(state.distance > 8000);
    assert.ok(state.coinCount > 50);
    assert.ok(maxHazards <= 48 && maxCoins <= 160, JSON.stringify({ maxHazards, maxCoins }));
    for (const type of ['jump', 'slide', 'left', 'right']) assert.ok(used.has(type), seed + ' missing ' + type);
    report.push({ seed, difficulty, distance: state.distance, coinCount: state.coinCount, lives: state.lives, maxHazards, maxCoins, longestStationary });
  }
  console.log('Eko endless endurance:', JSON.stringify(report));
});
