'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = process.env.MARBLE_PRESENTATION_TEST_ROOT || path.resolve(__dirname, '../..');
const api = require(path.join(root, 'dist/games/marble-survival/src/index.js'));
const { createRuntime } = require(path.join(root, 'games/marble-survival/scripts/serve-complete-runtime.cjs'));

function state() {
  const runtime = api.MarbleRuntime.create({ rosterSize: 4, roundIntroTicks: 0 }, 'broadcast-event-pressure');
  runtime.state.tick = 500;
  return runtime.state;
}
function contact(seq, impulse = 2, tick = 500) {
  return { seq, tick, type: 'physics-contact', data: { kind: 'surface', marbleId: 0, colliderId: 'real-support', impulse } };
}

test('qualification and elimination signals survive a larger same-tick contact burst', () => {
  const events = [
    { seq: 0, tick: 500, type: 'marble-qualified', data: { marbleId: 1, finishRank: 1, crossingFraction: 0.25 } },
    { seq: 1, tick: 500, type: 'marble-eliminated', data: { marbleId: 2, cause: 'pit', hazardId: 'gap' } },
    ...Array.from({ length: 512 }, (_, i) => contact(i + 2)),
  ];
  const before = JSON.stringify(events);
  const snapshot = api.createMarblePresentationSnapshot(state(), events);
  assert.ok(snapshot.events.some(event => event.seq === 0));
  assert.ok(snapshot.events.some(event => event.seq === 1));
  assert.ok(snapshot.events.length <= 160, 'public feed remains bounded independently of physical contact volume');
  assert.equal(JSON.stringify(events), before, 'presentation cannot rewrite authority events');
  assert.equal(Object.isFrozen(snapshot.events), true);
});

test('contact pressure preserves the strongest recent impact without letting private events occupy the public budget', () => {
  const events = [contact(0, 450), ...Array.from({ length: 128 }, (_, i) => contact(i + 1)),
    ...Array.from({ length: 256 }, (_, i) => ({ seq: 129 + i, tick: 500, type: 'private-diagnostic', data: { token: 'never-publish' } }))];
  const snapshot = api.createMarblePresentationSnapshot(state(), events);
  assert.ok(snapshot.events.some(event => event.seq === 0));
  assert.ok(snapshot.events.length <= 16);
  assert.equal(JSON.stringify(snapshot).includes('never-publish'), false);
  assert.deepEqual(snapshot.events.map(event => event.seq), snapshot.events.map(event => event.seq).sort((a, b) => a - b));
});

test('server drains the whole bounded authority batch before composing the current frame', () => {
  const runtime = createRuntime({ seed: 'broadcast-drain-pressure', config: { rosterSize: 4 }, checkpointPath: null });
  // Synthetic queue pressure exercises delivery only, not a claim about a real
  // physical finish. It reproduces an outcome event arriving after >64 contacts.
  for (let i = 0; i < 160; i++) runtime.authority.emit('physics-contact', { kind: 'surface', marbleId: 0, impulse: 2 });
  runtime.authority.emit('marble-qualified', { marbleId: 1, finishRank: 1, crossingFraction: 0.25 });
  const resultSequence = runtime.authority.getNextEventSequence() - 1;
  runtime.advance();
  assert.equal(runtime.authority.getPendingEvents().length, 0);
  assert.ok(runtime.currentSnapshot().events.some(event => event.seq === resultSequence));
  assert.ok(runtime.events.length <= 160);
  assert.equal(runtime.authority.state.qualifiedIds.length, 0, 'a broadcast fixture cannot qualify the competitor');
});

test('bounded public retention resets at the real tournament boundary and excludes future events', () => {
  const current = state(); current.tick = 3; current.runIndex = 1;
  const events = [
    { seq: 0, tick: 2, type: 'tournament-champion', data: { championId: 1 } },
    { seq: 1, tick: 0, type: 'tournament-restarted', data: { runIndex: 1 } },
    { seq: 2, tick: 0, type: 'round-started', data: { roundIndex: 0, quota: 2 } },
    { seq: 3, tick: 4, type: 'marble-qualified', data: { marbleId: 2, finishRank: 1 } },
  ];
  assert.deepEqual(api.createMarblePresentationSnapshot(current, events).events.map(event => event.seq), [2]);
  const full = Array.from({ length: 192 }, (_, seq) => ({ seq, tick: 500, type: 'marble-qualified', data: { marbleId: seq % 64, finishRank: 1 } }));
  const selected = api.createMarblePresentationSnapshot(state(), full).events;
  assert.equal(selected.length, 128);
  assert.equal(selected[0].seq, 64);
  assert.equal(selected.at(-1).seq, 191);
});
