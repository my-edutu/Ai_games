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
  assert.equal(restored.rulesRevision, 2);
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
