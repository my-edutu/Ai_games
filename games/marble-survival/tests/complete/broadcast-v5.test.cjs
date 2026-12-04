'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRuntime, createServer } = require('../../scripts/serve-complete-runtime.cjs');
const { marbleStateChecksum, restoreMarbleSnapshot } = require('../../../../dist/games/marble-survival/src/index.js');

function reachResult(runtime, limit = runtime.authority.config.roundTimeoutTicks + 2) {
  for (let index = 0; index < limit && runtime.authority.state.lifecycle === 'active'; index += 1) runtime.advance();
  assert.equal(runtime.authority.state.lifecycle, 'round-result');
}

function recordedBody(state) {
  return state.marbles.map(marble => ({ id: marble.id, x: marble.position.x, y: marble.position.y,
    elevation: marble.elevation, velocityX: marble.velocity.x, velocityY: marble.velocity.y }));
}

test('replay samples every authority tick and seals an actual finish with no viewer polling', () => {
  const runtime = createRuntime({ seed: 'broadcast-recording', replayFrameCap: 12,
    config: { rosterSize: 8, roundIntroTicks: 0, roundTimeoutTicks: 3600 } });
  const actual = new Map([[runtime.authority.state.tick, recordedBody(runtime.authority.state)]]);
  for (let index = 0; index <= runtime.authority.config.roundTimeoutTicks && runtime.authority.state.lifecycle === 'active'; index += 1) {
    runtime.advance();
    actual.set(runtime.authority.state.tick, recordedBody(runtime.authority.state));
  }
  const replay = runtime.currentReplay();
  assert.equal(runtime.authority.state.roundResults.at(-1)?.resolution, 'quota', 'the authored race must actually finish within its declared time limit');
  assert.equal(replay.available, true, 'capture and sealing must happen in advance(), without currentSnapshot()');
  assert.equal(replay.version, 1);
  assert.equal(replay.sampleEveryTicks, 1);
  assert.equal(replay.tickRate, 60);
  assert.equal(replay.runIndex, 0);
  assert.equal(replay.roundIndex, 0);
  assert.ok(replay.frames.length >= 2 && replay.frames.length <= 12);
  assert.equal(replay.firstTick, replay.frames[0].tick);
  assert.equal(replay.lastTick, replay.frames.at(-1).tick);
  assert.ok(['marble-qualified', 'physics-contact'].includes(replay.highlight.type));
  assert.ok(replay.highlight.tick >= replay.firstTick && replay.highlight.tick <= replay.lastTick);
  for (const [index, frame] of replay.frames.entries()) {
    assert.equal(frame.runIndex, replay.runIndex);
    assert.equal(frame.round.index, replay.roundIndex);
    assert.deepEqual(frame.marbles.map(({ id, x, y, elevation, velocityX, velocityY }) =>
      ({ id, x, y, elevation, velocityX, velocityY })), actual.get(frame.tick));
    if (index > 0) assert.equal(frame.tick-replay.frames[index-1].tick, 1, 'every consecutive physical step is retained');
    assert.ok(frame.camera.directive, 'camera is recorded alongside the actual state');
    assert.ok(Object.isFrozen(frame));
  }
  const before = marbleStateChecksum(runtime.authority.state);
  const payload = JSON.stringify(replay);
  for (let index = 0; index < 20; index += 1) runtime.currentSnapshot();
  assert.equal(marbleStateChecksum(runtime.authority.state), before);
  assert.equal(JSON.stringify(runtime.currentReplay()), payload, 'polling must not add frames or change the sealed clip');
  assert.equal(payload.includes('broadcast-recording'), false, 'replay is public presentation data only');
});

test('recording is bounded to 240 frames and cannot carry a previous round or run into a new intro', () => {
  const runtime = createRuntime({ seed: 'broadcast-recording', replayFrameCap: 5000,
    config: { rosterSize: 8, roundIntroTicks: 1100, roundResultTicks: 2, roundTimeoutTicks: 2600 } });
  reachResult(runtime, 2800);
  const replay = runtime.currentReplay();
  assert.equal(replay.available, true);
  assert.equal(replay.frames.length, 240);
  assert.ok(replay.firstTick > 0, 'old frames are actually evicted');
  runtime.advance(); runtime.advance(); runtime.advance();
  assert.equal(runtime.authority.state.roundIndex, 1);
  assert.equal(runtime.currentReplay().available, false);
  assert.deepEqual(runtime.currentReplay().frames, []);
  runtime.restart();
  assert.equal(runtime.currentReplay().runIndex, 1);
  assert.equal(runtime.currentReplay().available, false);
  assert.deepEqual(runtime.currentReplay().frames, []);
});

test('HTTP replay sends a compact exact event clip while retaining the full recording ring', async () => {
  const created = createServer({ seed: 'broadcast-1', tickIntervalMs: 1000000000,
    config: { rosterSize: 8, roundIntroTicks: 0, roundTimeoutTicks: 1600 } });
  await new Promise(resolve => created.server.listen(0, '127.0.0.1', resolve));
  try {
    reachResult(created.runtime);
    const source = created.runtime.currentReplay();
    const before = JSON.stringify(source);
    const base = `http://127.0.0.1:${created.server.address().port}`;
    const compressed = await fetch(`${base}/api/replay`, { headers: { 'accept-encoding': 'gzip' } });
    assert.equal(compressed.headers.get('content-encoding'), 'gzip');
    assert.equal(compressed.headers.get('vary'), 'Accept-Encoding');
    const clip = await compressed.json();
    assert.ok(clip.frames.length >= 2 && clip.frames.length <= 106);
    assert.ok(clip.lastTick-clip.firstTick <= 105);
    assert.equal(clip.recordedFrameCount, source.frames.length);
    assert.ok(clip.firstTick <= clip.highlight.tick && clip.lastTick >= clip.highlight.tick);
    for (const frame of clip.frames) assert.deepEqual(frame, JSON.parse(JSON.stringify(source.frames.find(actual => actual.tick === frame.tick))));
    const plain = await fetch(`${base}/api/replay`, { headers: { 'accept-encoding': 'gzip;q=0, identity' } });
    assert.equal(plain.headers.get('content-encoding'), null);
    assert.deepEqual(await plain.json(), clip);
    assert.ok(Number(compressed.headers.get('content-length')) < Number(plain.headers.get('content-length')) / 5);
    assert.equal(JSON.stringify(created.runtime.currentReplay()), before, 'delivery cannot crop or mutate the retained recording');
  } finally { await new Promise(resolve => created.server.close(resolve)); }
});

test('an all-out result without a recorded contact or finish does not invent a replay', () => {
  const runtime = createRuntime({ seed: 'broadcast-no-highlight', config: { rosterSize: 2, roundIntroTicks: 0 } });
  for (const marble of runtime.authority.state.marbles) {
    marble.elevation = runtime.authority.state.arena.course.killElevation - 1;
    marble.verticalVelocity = -1;
    marble.grounded = false;
  }
  runtime.advance();
  assert.equal(runtime.authority.state.result?.kind, 'no-winner');
  assert.equal(runtime.currentReplay().available, false);
  assert.equal(runtime.currentReplay().highlight, null);
  assert.equal(runtime.currentSnapshot().broadcast.playbackRemainingTicks, runtime.authority.config.intermissionTicks);
  runtime.advance(); runtime.advance();
  assert.equal(runtime.currentSnapshot().broadcast.intermissionRemaining, runtime.authority.state.intermissionRemaining);
});

test('durable season checkpoint restores a real completed tournament, careers and exact continuation', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'marble-broadcast-'));
  const checkpointPath = path.join(directory, 'season.json');
  try {
    const runtime = createRuntime({ seed: 'durable-broadcast', checkpointPath,
      config: { rosterSize: 2, roundIntroTicks: 0, roundResultTicks: 0, roundTimeoutTicks: 60, intermissionTicks: 3 } });
    for (let index = 0; index < 1000 && runtime.authority.state.lifecycle !== 'tournament-result'; index += 1) runtime.advance();
    assert.equal(runtime.authority.state.result?.kind, 'champion');
    assert.equal(runtime.authority.state.season.completedTournaments, 1);
    const onDisk = JSON.parse(fs.readFileSync(checkpointPath, 'utf8'));
    assert.equal(onDisk.deterministicVersion, 'marble-physics-v5');
    assert.equal(marbleStateChecksum(restoreMarbleSnapshot(onDisk).state), marbleStateChecksum(runtime.authority.state));
    const restored = createRuntime({ checkpointPath });
    assert.equal(restored.seed, 'durable-broadcast', 'an unspecified seed restores the saved season');
    assert.deepEqual(restored.authority.state.marbles.map(m => m.career), runtime.authority.state.marbles.map(m => m.career));
    assert.deepEqual(restored.authority.state.records, runtime.authority.state.records);
    assert.equal(restored.currentReplay().available, false, 'a restored checkpoint cannot manufacture past video frames');
    for (let index = 0; index < 6; index += 1) {
      runtime.advance(); restored.advance();
      assert.equal(marbleStateChecksum(restored.authority.state), marbleStateChecksum(runtime.authority.state));
    }
    assert.equal(restored.authority.state.runIndex, 1);
    assert.equal(restored.authority.state.season.completedTournaments, 1);
    assert.ok(restored.authority.state.marbles.every(m => m.career.tournaments === 1));
    assert.equal(restored.currentReplay().available, false);
    assert.ok(fs.existsSync(checkpointPath + '.bak'), 'one bounded previous checkpoint is retained');
    assert.deepEqual(fs.readdirSync(directory).sort(), ['season.json', 'season.json.bak']);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('checkpoint boot rejects corrupt, v4 and incompatible seed/config without replacing the saved file', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'marble-checkpoint-'));
  const checkpointPath = path.join(directory, 'season.json');
  try {
    createRuntime({ seed: 'saved-season', checkpointPath });
    const original = fs.readFileSync(checkpointPath, 'utf8');
    assert.throws(() => createRuntime({ seed: 'different-season', checkpointPath }), /checkpoint.*seed/i);
    assert.throws(() => createRuntime({ checkpointPath, config: { gravityPerTick: 4 } }), /checkpoint.*config/i);
    assert.equal(fs.readFileSync(checkpointPath, 'utf8'), original);
    const v4 = JSON.parse(original); v4.deterministicVersion = 'marble-physics-v4';
    fs.writeFileSync(checkpointPath, JSON.stringify(v4));
    assert.throws(() => createRuntime({ checkpointPath }), /checkpoint.*v4|checkpoint.*version/i);
    fs.writeFileSync(checkpointPath, '{broken');
    assert.throws(() => createRuntime({ checkpointPath }), /checkpoint/i);
    assert.equal(fs.readFileSync(checkpointPath, 'utf8'), '{broken');
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test('periodic and shutdown checkpoints are private and do not require viewer requests', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'marble-periodic-'));
  const checkpointPath = path.join(directory, 'season.json');
  let server;
  try {
    const created = createServer({ seed: 'periodic-season', checkpointPath, checkpointEveryTicks: 8, tickIntervalMs: 100000 });
    server = created.server;
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    for (let index = 0; index < 8; index += 1) created.runtime.advance();
    assert.equal(JSON.parse(fs.readFileSync(checkpointPath, 'utf8')).createdAtTick, 8);
    created.runtime.advance();
    const base = `http://127.0.0.1:${server.address().port}`;
    assert.equal((await fetch(`${base}/.runtime/season.json`)).status, 404);
    assert.equal((await fetch(`${base}/api/snapshot`)).headers.get('x-content-type-options'), 'nosniff');
    await new Promise(resolve => server.close(resolve)); server = null;
    assert.equal(JSON.parse(fs.readFileSync(checkpointPath, 'utf8')).createdAtTick, 9);
    assert.throws(() => createRuntime({ checkpointPath: path.resolve(__dirname, '../../public/complete-runtime/season.json') }), /checkpoint.*public/i);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

function replayFixture() {
  const frames = Array.from({ length: 31 }, (_, index) => ({
    version: 1, tick: index * 4, runIndex: 3, lifecycle: 'active', season: { id: 'season-test' },
    round: { index: 2, introRemaining: 0 }, arena: { id: 'course-test', width: 24000 },
    marbles: [{ id: 1, x: index * 125, y: index * 200, grounded: true, velocityX: 12, velocityY: 30 }],
    camera: { directive: { mode: 'finish', focusIds: [1] } }, events: [],
  }));
  return { version: 1, available: true, id: 'recorded-test', seasonId: 'season-test', runIndex: 3,
    roundIndex: 2, tickRate: 60, sampleEveryTicks: 4, firstTick: 0, lastTick: 120, sealedAtTick: 120,
    highlight: { seq: 7, type: 'marble-qualified', tick: 100, data: { marbleId: 1, crossingFraction: 0.5 } }, frames };
}

function liveFor(replay, remaining = 150, lifecycle = 'round-result') {
  return { ...replay.frames.at(-1), lifecycle, round: { ...replay.frames.at(-1).round, resultRemaining: remaining },
    broadcast: { tickRate: 60, playbackRemainingTicks: remaining, intermissionRemaining: lifecycle === 'intermission' ? remaining : 0 } };
}

test('client replay shows only recorded frames, labels them and fits the remaining authoritative result window', async () => {
  const { createReplayDirector } = require('../../public/complete-runtime/replay-director.js');
  const replay = replayFixture();
  let now = 1000; let requests = 0;
  const statuses = [];
  const director = createReplayDirector({ now: () => now, fetchReplay: async () => { requests += 1; return replay; },
    onState: status => statuses.push(status) });
  await director.acceptLiveSnapshot(liveFor(replay, 0, 'active'));
  assert.equal(requests, 0, 'live competition is never interrupted for replay');
  await director.acceptLiveSnapshot(liveFor(replay, 90));
  assert.equal(requests, 1);
  const first = director.getFrame(now);
  assert.equal(first.label, 'REPLAY');
  assert.equal(first.runIndex, 3);
  assert.equal(first.roundIndex, 2);
  assert.ok(replay.frames.includes(first.snapshot));
  for (now = 1100; now < 2100; now += 83) {
    const frame = director.getFrame(now);
    if (frame) {
      assert.ok(replay.frames.includes(frame.snapshot), 'positions are exact source snapshots, never synthetic tween frames');
      assert.equal(frame.sourceTick, frame.snapshot.tick);
      assert.ok(frame.firstTick <= 100 && frame.lastTick >= 100, 'the recorded eligible event is inside the shown clip');
      assert.ok(frame.progress >= 0 && frame.progress <= 1);
    }
  }
  now = 2400;
  assert.equal(director.getFrame(now), null, 'playback ends before the live deadline and safety margin');
  await director.acceptLiveSnapshot(liveFor(replay, 150));
  assert.equal(requests, 1, 'one replay maximum per result window');
  assert.ok(statuses.some(status => status.active && status.label === 'REPLAY'));
  assert.equal(statuses.at(-1).active, false);
});

test('a new live intro/run aborts replay and invalidates an older in-flight clip response', async () => {
  const { createReplayDirector } = require('../../public/complete-runtime/replay-director.js');
  const replay = replayFixture();
  let resolve; let signal;
  const director = createReplayDirector({ now: () => 100, fetchReplay: incoming => { signal = incoming; return new Promise(done => { resolve = done; }); } });
  const pending = director.acceptLiveSnapshot(liveFor(replay));
  await director.acceptLiveSnapshot({ ...liveFor(replay, 0, 'active'), runIndex: 4, tick: 0,
    round: { index: 0, introRemaining: 180 } });
  assert.equal(signal.aborted, true, 'abandoned requests do not accumulate across rounds');
  resolve(replay); await pending;
  assert.equal(director.getFrame(100), null, 'a delayed response cannot cover the new live intro');
  const immediate = createReplayDirector({ now: () => 100, fetchReplay: async () => replay });
  await immediate.acceptLiveSnapshot(liveFor(replay));
  assert.ok(immediate.getFrame(100));
  await immediate.acceptLiveSnapshot({ ...liveFor(replay, 0, 'active'), round: { index: 3, introRemaining: 180 } });
  assert.equal(immediate.getFrame(100), null);
});

test('replay expiry permits observers to query the displayed frame without recursive notifications', async () => {
  const { createReplayDirector } = require('../../public/complete-runtime/replay-director.js');
  const replay = replayFixture(); let now = 1000; let depth = 0; let maximumDepth = 0;
  const notifications = [];
  const director = createReplayDirector({ now: () => now, fetchReplay: async () => replay,
    onState: status => {
      depth += 1; maximumDepth = Math.max(maximumDepth, depth); notifications.push(status);
      if (!status.active) assert.equal(director.getFrame(now), null);
      depth -= 1;
    } });
  await director.acceptLiveSnapshot(liveFor(replay));
  const firstTick = director.getFrame(now).firstTick;
  now = 4000;
  assert.equal(director.getFrame(now), null);
  assert.equal(notifications.length, 2);
  assert.equal(maximumDepth, 1);
  assert.equal(notifications.at(-1).firstTick, firstTick, 'expiry keeps real clip provenance');
});

test('replay remains live when the current display adapter cannot show recorded frames', async () => {
  const { createReplayDirector } = require('../../public/complete-runtime/replay-director.js');
  const replay = replayFixture(); let canPlay = false; let requests = 0;
  const director = createReplayDirector({ now: () => 1000, canPlay: () => canPlay,
    fetchReplay: async () => { requests += 1; return replay; } });
  await director.acceptLiveSnapshot(liveFor(replay));
  assert.equal(requests, 0); assert.equal(director.getStatus().active, false);
  canPlay = true;
  await director.acceptLiveSnapshot(liveFor(replay));
  assert.ok(director.getFrame(1000));
  canPlay = false;
  assert.equal(director.getFrame(1000), null);
  assert.equal(director.getStatus().active, false, 'context loss also clears replay audio and labels');
});

test('client skips insufficient time, absent evidence, and mixed-run or out-of-range source frames', async () => {
  const { createReplayDirector } = require('../../public/complete-runtime/replay-director.js');
  for (const change of [
    replay => { replay.highlight = null; },
    replay => { replay.highlight.tick = 9999; },
    replay => { replay.frames[7].runIndex = 2; },
  ]) {
    const replay = replayFixture(); change(replay);
    const director = createReplayDirector({ now: () => 0, fetchReplay: async () => replay });
    await director.acceptLiveSnapshot(liveFor(replay));
    assert.equal(director.getFrame(0), null);
  }
  const replay = replayFixture();
  const short = createReplayDirector({ now: () => 0, fetchReplay: async () => replay });
  await short.acceptLiveSnapshot(liveFor(replay, 15));
  assert.equal(short.getFrame(0), null);
});

function fakeAudioContext() {
  const sources = [];
  const parameter = value => ({ value, setValueAtTime(v) { this.value = v; },
    setTargetAtTime(v) { this.value = v; }, exponentialRampToValueAtTime(v) { this.value = v; },
    linearRampToValueAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
  const context = { currentTime: 0, sampleRate: 2000, state: 'running', destination: {}, sources,
    resume() { return Promise.resolve(); },
    createBuffer(channels, length) { const values = new Float32Array(length); return { getChannelData: () => values }; },
    advance(seconds) { this.currentTime += seconds; for (const source of sources) if (!source.ended && source.stopAt <= this.currentTime) source.end(); },
  };
  const node = () => ({ connect(next) { return next; }, disconnect() {}, gain: parameter(1), frequency: parameter(440),
    Q: parameter(1), pan: parameter(0), playbackRate: parameter(1), threshold: parameter(-24),
    knee: parameter(30), ratio: parameter(12), attack: parameter(0.003), release: parameter(0.25) });
  const source = kind => {
    const value = { ...node(), kind, stopAt: Infinity, ended: false,
      start(at = context.currentTime) { this.startedAt = at; },
      stop(at = context.currentTime) { this.stopAt = Math.min(this.stopAt, at); if (at <= context.currentTime) this.end(); },
      end() { if (this.ended) return; this.ended = true; this.onended?.(); },
    };
    sources.push(value); return value;
  };
  for (const name of ['createGain', 'createBiquadFilter', 'createStereoPanner', 'createDynamicsCompressor']) context[name] = node;
  context.createBufferSource = () => source('buffer');
  context.createOscillator = () => source('oscillator');
  return context;
}

function audibleSnapshot(tick = 1, runIndex = 0, events = []) {
  return { version: 1, tick, runIndex, lifecycle: 'active', season: { id: 'audio-season' },
    round: { index: 0, introRemaining: 0 }, broadcast: { tickRate: 60 },
    arena: { width: 24000 }, camera: { directive: { focusIds: [0] } }, events,
    marbles: [{ id: 0, status: 'racing', x: 4000, y: 3000, velocityX: 10, velocityY: 50, grounded: true, radius: 280 }] };
}

test('audio defaults off and movement is grounded speed-driven noise with no ambient oscillator', () => {
  const { createAudioDirector } = require('../../public/complete-runtime/audio-director.js');
  const context = fakeAudioContext(); let contexts = 0; let now = 0;
  const audio = createAudioDirector({ contextFactory: () => { contexts += 1; return context; }, now: () => now });
  audio.acceptLiveSnapshot(audibleSnapshot());
  assert.equal(audio.getStatus().enabled, false);
  assert.equal(contexts, 0, 'muted viewers do not create an audio device or voices');
  audio.setEnabled(true);
  audio.acceptLiveSnapshot(audibleSnapshot(2));
  assert.equal(audio.getStatus().rollingVoices, 1);
  assert.equal(context.sources.filter(source => source.kind === 'oscillator').length, 0, 'movement is foley, not a continuous tone');
  const airborne = audibleSnapshot(3); airborne.marbles[0].grounded = false;
  audio.acceptLiveSnapshot(airborne); context.advance(1);
  assert.equal(audio.getStatus().rollingVoices, 0, 'airborne bodies have no rolling contact sound');
  const stationary = audibleSnapshot(4); stationary.marbles[0].velocityX = 0; stationary.marbles[0].velocityY = 0;
  audio.acceptLiveSnapshot(stationary);
  assert.equal(audio.getStatus().voices, 0, 'stationary scenes are quiet');
  audio.acceptLiveSnapshot(audibleSnapshot(5));
  now = 500; audio.checkFreshness(); context.advance(1);
  assert.equal(audio.getStatus().voices, 0, 'a stale or paused snapshot cannot sustain fake motion sound');
  audio.acceptLiveSnapshot(audibleSnapshot(5));
  assert.equal(audio.getStatus().voices, 0, 'repeated polling of the paused tick cannot restart rolling sound');
});

test('audio event cursor resets across tournaments and repeats never replay old stings', () => {
  const { createAudioDirector } = require('../../public/complete-runtime/audio-director.js');
  const context = fakeAudioContext(); let now = 0;
  const audio = createAudioDirector({ contextFactory: () => context, now: () => now });
  audio.acceptLiveSnapshot(audibleSnapshot(40, 0, [{ seq: 100, tick: 39, type: 'marble-qualified', data: { marbleId: 0 } }]));
  audio.setEnabled(true);
  assert.equal(audio.getStatus().cuesPlayed, 0, 'enabling sound does not narrate historical outcomes');
  const qualification = audibleSnapshot(41, 0, [{ seq: 101, tick: 40, type: 'marble-qualified', data: { marbleId: 0 } }]);
  audio.acceptLiveSnapshot(qualification);
  const played = audio.getStatus().cuesPlayed;
  assert.ok(played > 0);
  audio.acceptLiveSnapshot(qualification);
  assert.equal(audio.getStatus().cuesPlayed, played);
  now = 1000; context.advance(1);
  audio.acceptLiveSnapshot(audibleSnapshot(1, 1, [{ seq: 0, tick: 0, type: 'round-live', data: { roundIndex: 0 } }]));
  assert.equal(audio.getStatus().cuesPlayed, played + 1, 'a lower genuine sequence in the new tournament is audible');
});

test('delayed same-run and previous-run feeds cannot repeat a finish cue or rewind rolling audio', () => {
  const { createAudioDirector } = require('../../public/complete-runtime/audio-director.js');
  const context = fakeAudioContext(); let now = 0;
  const audio = createAudioDirector({ contextFactory: () => context, now: () => now });
  audio.acceptLiveSnapshot(audibleSnapshot(1)); audio.setEnabled(true);
  const qualification = audibleSnapshot(41, 0, [{ seq: 101, tick: 40, type: 'marble-qualified', data: { marbleId: 0 } }]);
  now = 1000; audio.acceptLiveSnapshot(qualification);
  const played = audio.getStatus().cuesPlayed;
  now = 1200; audio.acceptLiveSnapshot(audibleSnapshot(60));
  now = 1250; audio.acceptLiveSnapshot(qualification);
  assert.equal(audio.getStatus().cuesPlayed, played);
  audio.acceptLiveSnapshot(audibleSnapshot(1, 1));
  audio.acceptLiveSnapshot(qualification);
  assert.equal(audio.getStatus().cuesPlayed, played);
});

test('audio caps contact storms, separates replay from live events, and cleans up on mute or device failure', () => {
  const { createAudioDirector } = require('../../public/complete-runtime/audio-director.js');
  const context = fakeAudioContext(); let now = 0;
  const audio = createAudioDirector({ contextFactory: () => context, now: () => now });
  audio.acceptLiveSnapshot(audibleSnapshot()); audio.setEnabled(true);
  for (let tick = 2; tick < 80; tick += 1) {
    now = tick * 20;
    const events = Array.from({ length: 24 }, (_, i) => ({ seq: tick * 24 + i, tick,
      type: 'physics-contact', data: { marbleId: 0, kind: i % 2 ? 'marble' : 'bumper', impulse: 400 + i } }));
    audio.acceptLiveSnapshot(audibleSnapshot(tick, 0, events));
    assert.ok(audio.getStatus().voices <= 12);
  }
  assert.ok(audio.getStatus().peakVoices <= 12);
  audio.setReplayActive(true, { firstTick: 20 });
  const before = audio.getStatus().cuesPlayed;
  audio.acceptLiveSnapshot(audibleSnapshot(100, 0, [{ seq: 9999, tick: 100, type: 'tournament-champion', data: { championId: 0 } }]));
  assert.equal(audio.getStatus().cuesPlayed, before, 'live outcomes do not sound over a different recorded scene');
  audio.acceptReplaySnapshot(audibleSnapshot(20, 0, [{ seq: 9, tick: 20, type: 'physics-contact', data: { marbleId: 0, kind: 'marble', impulse: 400 } }]));
  assert.ok(audio.getStatus().cuesPlayed > before);
  audio.setReplayActive(false);
  assert.ok(audio.getStatus().cuesPlayed < before + 2, 'return to live does not play the suppressed winner backlog');
  audio.setEnabled(false); context.advance(1);
  assert.equal(audio.getStatus().voices, 0);
  assert.equal(context.sources.filter(source => !source.ended).length, 0);
  const unavailable = createAudioDirector({ contextFactory: () => { throw new Error('device unavailable'); } });
  assert.doesNotThrow(() => unavailable.setEnabled(true));
  assert.equal(unavailable.getStatus().enabled, false);
  assert.ok(unavailable.getStatus().error);
});
