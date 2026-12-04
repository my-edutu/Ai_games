'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { createRuntime } = require('../../games/marble-survival/scripts/serve-complete-runtime.cjs');

test('browser runtime snapshots are produced from the live MarbleRuntime authority', () => {
  const runtime = createRuntime({ seed: 'server-authority' });

  assert.ok(runtime.authority, 'server runtime must expose its authoritative MarbleRuntime instance for operations/testing');
  const first = runtime.currentSnapshot();
  assert.equal(first.version, 1);
  assert.equal(first.tick, runtime.authority.state.tick);
  assert.equal(first.lifecycle, runtime.authority.state.lifecycle);
  assert.equal(JSON.stringify(first).includes('server-authority'), false, 'presentation snapshot must not leak the authority seed');

  for (let index = 0; index < 12; index += 1) runtime.advance();
  const second = runtime.currentSnapshot();

  assert.equal(second.tick, runtime.authority.state.tick, 'browser tick must be the authority tick, not a synthetic presentation counter');
  assert.equal(second.round.index, runtime.authority.state.roundIndex);
  assert.equal(second.round.number, runtime.authority.state.roundNumber);
  assert.deepEqual(
    second.marbles.map((marble) => marble.id).sort((a, b) => a - b),
    runtime.authority.state.marbles.map((marble) => marble.id).sort((a, b) => a - b),
  );
});

test('browser runtime does not advance authority while paused and restart preserves the operator hold', () => {
  const runtime = createRuntime({ seed: 'server-pause' });
  const before = runtime.authority.state.tick;

  runtime.state.paused = true;
  for (let index = 0; index < 5; index += 1) runtime.advance();
  assert.equal(runtime.authority.state.tick, before);

  runtime.restart();
  assert.equal(runtime.state.paused, true, 'restart must not silently override an operator pause');
  const restartedTick = runtime.authority.state.tick;
  for (let index = 0; index < 5; index += 1) runtime.advance();
  assert.equal(runtime.authority.state.tick, restartedTick, 'paused restart must remain frozen for deterministic evidence capture');

  runtime.state.paused = false;
  for (let index = 0; index < 5; index += 1) runtime.advance();
  assert.equal(runtime.currentSnapshot().tick, runtime.authority.state.tick);
  assert.equal(runtime.events.some((event) => event.type === 'near-miss' && event.synthetic === true), false);
});

test('server attaches one deterministic camera directive to the presentation snapshot', () => {
  const runtime = createRuntime({ seed: 'server-camera' });
  const first = runtime.currentSnapshot();

  assert.ok(first.camera.directive, 'presentation snapshot must carry the tested camera directive');
  assert.equal(first.camera.directive.mode, 'overview');
  assert.ok(Array.isArray(first.camera.directive.focusIds));
  assert.equal(first.camera.directive.issuedAtTick, first.tick);

  const repeated = runtime.currentSnapshot();
  assert.deepEqual(repeated.camera.directive, first.camera.directive, 're-reading the same authority tick must not thrash the shot');

  runtime.advance();
  const next = runtime.currentSnapshot();
  assert.ok(['overview', 'cut-line', 'danger', 'finish', 'victory'].includes(next.camera.directive.mode));
  assert.ok(next.camera.directive.holdUntilTick >= next.camera.directive.issuedAtTick);
});

test('presentation replay seals only after official champion adjudication and never mutates live authority', () => {
  const runtime = createRuntime({ seed: 'server-replay-v5', replayFrameCap: 240,
    config: { rosterSize: 8, roundQuotas: [4, 3, 2, 2, 1], roundIntroTicks: 0,
      roundResultTicks: 0, roundTimeoutTicks: 1800, intermissionTicks: 3 } });

  for (let index = 0; index < 5; index += 1) {
    runtime.currentSnapshot();
    runtime.advance();
  }
  assert.equal(runtime.currentReplay().available, false, 'ordinary racing snapshots must not create a replay result');

  // v5 replay requires a recorded physical event. Assigning a champion state
  // directly cannot create footage or prove that a finish ever happened.
  for (let index = 0; index < 12000 && runtime.authority.state.lifecycle !== 'tournament-result'; index += 1) runtime.advance();
  assert.equal(runtime.authority.state.result?.kind, 'champion');
  const champion = runtime.authority.state.marbles.find(marble => marble.id === runtime.authority.state.result.championId);
  assert.equal(runtime.currentReplay().available, true, 'official finish seals replay without a viewer poll');

  const authorityBeforeReplayRead = JSON.stringify(runtime.authority.state);
  const finalSnapshot = runtime.currentSnapshot();
  const replay = runtime.currentReplay();

  assert.equal(finalSnapshot.camera.championId, champion.id);
  assert.equal(replay.available, true);
  assert.equal(replay.championId, champion.id);
  assert.ok(replay.frames.length >= 2 && replay.frames.length <= 240);
  assert.equal(replay.frames.at(-1).camera.championId, champion.id, 'sealed replay must end on the official champion snapshot');
  assert.ok(['marble-qualified','physics-contact','marble-eliminated'].includes(replay.highlight.type));
  assert.equal(JSON.stringify(replay).includes('server-replay-v5'), false, 'replay payload must contain presentation data only');
  assert.equal(JSON.stringify(runtime.authority.state), authorityBeforeReplayRead, 'reading/sealing replay must not mutate authority state');

  const replayBeforeAdvance = JSON.stringify(replay);
  runtime.advance();
  assert.equal(runtime.authority.state.lifecycle, 'intermission', 'live authority must continue after champion even when replay is available');
  assert.equal(JSON.stringify(runtime.currentReplay()), replayBeforeAdvance, 'sealed replay must remain stable while live authority continues');
});

test('evidence-only result latch pauses only after authority officially adjudicates a champion', () => {
  const runtime = createRuntime({
    seed: 'server-replay-v5',
    pauseOnTournamentResult: true,
    config: {
      rosterSize: 8,
      roundQuotas: [4, 3, 2, 2, 1],
      roundIntroTicks: 0,
      roundResultTicks: 0,
      roundTimeoutTicks: 1800,
      intermissionTicks: 3,
    },
  });

  // A body already placed on the line is not an integrator-recorded crossing.
  // Exercise the production race and latch only after its real final finish.
  for (let index = 0; index < 12000 && runtime.authority.state.lifecycle !== 'tournament-result'; index += 1) {
    runtime.advance();
    if (runtime.authority.state.lifecycle !== 'tournament-result') assert.equal(runtime.state.paused, false);
  }
  const adjudicated = runtime.authority.state;
  assert.equal(adjudicated.lifecycle, 'tournament-result');
  assert.equal(adjudicated.result?.kind, 'champion');
  assert.equal(runtime.state.paused, true, 'evidence latch must pause only after the official result exists');

  const championId = adjudicated.result.championId;
  const snapshot = runtime.currentSnapshot();
  const replay = runtime.currentReplay();
  assert.equal(snapshot.camera.championId, championId);
  assert.equal(snapshot.camera.directive.mode, 'victory');
  assert.equal(replay.available, true, 'official result should be sealed before evidence is held');
  assert.equal(replay.championId, championId);

  const heldTick = runtime.authority.state.tick;
  for (let index = 0; index < 12; index += 1) runtime.advance();
  assert.equal(runtime.authority.state.tick, heldTick, 'latched evidence result must not advance into intermission');
  assert.equal(runtime.authority.state.lifecycle, 'tournament-result');

  runtime.state.paused = false;
  runtime.advance();
  assert.equal(runtime.authority.state.lifecycle, 'intermission', 'explicit resume restores normal production progression');
});
