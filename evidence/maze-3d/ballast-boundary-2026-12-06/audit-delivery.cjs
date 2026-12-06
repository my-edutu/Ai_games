'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {createRequire} = require('node:module');
const ROOT = path.resolve(__dirname, '../../..');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const fileHashes = {
  'scripts/serve-maze-stream.cjs': 'f1bfb547f219865344c6da0fd83dd8168b24f5ff5c5fdaea37c64fcf1406df74',
  'scripts/maze-browser-worker.cjs': 'ed08a0aa608ffe85ac3f13e5ed861f2eacc0207aff7752bedc8f07b28b641454',
  'scripts/maze-adventure-config.cjs': '5c3106a6e912f3a0700e1364c8af2c3a1daf3162fa3c202650e27e2f52ef6a61',
  'games/ai-maze-escape/src/runtime/run.ts': '72250e7a7c0abb1dd46998e5b1a793f659a4b91db36a78bc7617a0f8b3a3c8a0',
};
for (const [file, hash] of Object.entries(fileHashes)) assert.equal(sha256(fs.readFileSync(path.join(ROOT, file))), hash);
const {MazeRuntime} = require(path.join(ROOT, 'dist/games/ai-maze-escape/src/runtime/run.js'));
const {buildMazeRenderSnapshot: snapshot} = require(path.join(ROOT, 'dist/games/ai-maze-escape/src/presentation/snapshot.js'));
const {encodeMazeSnapshot: encode} = require(path.join(ROOT, 'dist/games/ai-maze-escape/src/persistence/snapshot.js'));
const {MazePresentationController} = require(path.join(ROOT, 'dist/games/ai-maze-escape/src/presentation/controller.js'));
const {BALLAST_CONFIG, adventurePresentationDelay} = require(path.join(ROOT, 'scripts/maze-adventure-config.cjs'));
const {bundleWorker} = require(path.join(ROOT, 'scripts/export-maze-preview.cjs'));
const workerBundle = bundleWorker(path.join(ROOT, 'scripts/maze-browser-worker.cjs'));
const report = {status: 'running', sourceSha256: fileHashes, packagedWorkerSha256: sha256(workerBundle.code),
  packagedModules: Object.keys(workerBundle.sources).length, boundaryCases: [], failureCases: [], steps: 0,
  method: 'Actual server CommonJS source and real compiled modules under observable HTTP/timer adapters; actual packaged Worker in VM; no browser, no source rewrite, no build.'};
function timers() {
  let now = 0, nextId = 0; const pending = new Map();
  return {get now() {return now;}, get count() {return pending.size;},
    setTimeout(fn, delay) {assert.ok(Number.isFinite(delay) && delay >= 0); const id = ++nextId;
      const handle = {id, unref() {return handle;}}; pending.set(id, {fn, delay, due: now + delay}); return handle;},
    clearTimeout(handle) {pending.delete(handle?.id ?? handle);},
    next() {assert.equal(pending.size, 1, 'one pending simulation timer'); const [id, timer] = [...pending.entries()][0];
      pending.delete(id); now = timer.due; timer.fn(); return timer.delay;},
    get nextDelay() {assert.equal(pending.size, 1); return [...pending.values()][0].delay;}};
}
function serverHarness() {
  const clock = timers(), accepted = [], controllers = []; let route;
  class ObservedController extends MazePresentationController {
    constructor(...args) {super(...args); controllers.push(this);}
    accept(snap, events) {const result = super.accept(snap, events); accepted.push({snapshot: snap, events: structuredClone(events), result}); return result;}
  }
  const hostFile = path.join(ROOT, 'scripts/serve-maze-stream.cjs'), realRequire = createRequire(hostFile), mod = {exports: {}};
  function observedRequire(request) {
    if (request === 'node:http') return {createServer(handler) {route = handler; return {listen(port, address, ready) {ready();}, close(done) {done?.();}};}};
    if (request === '../dist/games/ai-maze-escape/src/presentation/controller.js') return {MazePresentationController: ObservedController};
    return realRequire(request);
  }
  observedRequire.main = mod;
  vm.runInNewContext(fs.readFileSync(hostFile, 'utf8'), {require: observedRequire, module: mod, exports: mod.exports,
    __dirname: path.dirname(hostFile), __filename: hostFile, Buffer, URL, structuredClone,
    setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, Date: class extends Date {static now() {return clock.now;}},
    process: {argv: ['node', hostFile, '--chapter=ballast', '--port=4174'], env: {}, stdout: {write() {}}, on() {}, exit() {}},
    console}, {filename: hostFile});
  function request(url) {
    let body = '', status = 0, headers;
    route({url, method: 'GET', headers: {}}, {writeHead(code, value) {status = code; headers = value;}, end(text) {body += text ?? '';}});
    return {status, headers, value: JSON.parse(body)};
  }
  return {clock, request, accepted, controllers, exports: mod.exports};
}
function workerHarness(failPublish = null) {
  const clock = timers(), messages = []; let closed = false;
  const self = {postMessage(value) {
    if (failPublish?.(value)) throw new Error('independent publication failure');
    messages.push(structuredClone(value));
  }, close() {closed = true;}};
  vm.runInNewContext(workerBundle.code, {self, structuredClone, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout});
  return {self, clock, messages, get closed() {return closed;}};
}
function stable(value) {return JSON.parse(JSON.stringify(value));}
function inspectNoPrivate(value) {
  const keys = new Set(['world', 'config', 'seed', 'rng', 'runId', 'variant', 'grammar', 'releaseProof', 'pushHistory', 'returnTrail',
    'brain', 'facing', 'patrolCursor', 'homeCell', 'lastKnownCell', 'searchUntilTick', 'evidenceTick', 'suspicion', 'targetSetting', 'offset', 'lastNoise']);
  function visit(value) {if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {assert.ok(!keys.has(key), `private payload field ${key}`); visit(child);}}
  visit(value);
  for (const secret of ['ballast-first-light', 'ballast-v1:8f593fcb']) assert.ok(!JSON.stringify(value).includes(secret));
}
try {
  const host = serverHarness(), worker = workerHarness();
  const direct = MazeRuntime.create(BALLAST_CONFIG, 'ballast-first-light');
  const expectedController = new MazePresentationController({replayCapacity: 360, maxEntities: 2048, muted: false});
  expectedController.accept(snapshot(direct.state), direct.drainEvents());
  worker.self.onmessage({data: {type: 'start', chapter: 'ballast', width: 1280, height: 720}});
  assert.equal(host.clock.nextDelay, 1100); assert.equal(worker.clock.nextDelay, 1100);
  let before = host.request('/maze/state?w=1280&h=720').value.snapshot;
  let allEventSeq = [];
  for (let i = 0; i < 260; i++) {
    const hostStart = host.accepted.length, workerStart = worker.messages.length;
    const hostElapsed = host.clock.next(), workerElapsed = worker.clock.next();
    assert.equal(hostElapsed, workerElapsed, `step ${i}: actual host and Worker timer delays agree`);
    direct.step(); const intermediate = direct.drainPresentationFrames(); let events = direct.drainEvents();
    const completeEvents = structuredClone(events), expectedSnapshots = [];
    for (const frame of intermediate) {
      const phase = events.filter(event => event.seq <= frame.throughEventSeq); events = events.filter(event => event.seq > frame.throughEventSeq);
      assert.equal(expectedController.accept(frame.snapshot, phase).accepted, true);
      expectedSnapshots.push({snapshot: frame.snapshot, events: phase, audio: structuredClone(expectedController.frame(1280,720).audio), delay: 5400});
    }
    const final = snapshot(direct.state); assert.equal(expectedController.accept(final, events).accepted, true);
    expectedSnapshots.push({snapshot: final, events, audio: structuredClone(expectedController.frame(1280,720).audio), delay: adventurePresentationDelay(final)});
    const hostCalls = host.accepted.slice(hostStart), workerFrames = worker.messages.slice(workerStart);
    assert.equal(hostCalls.length, expectedSnapshots.length); assert.equal(workerFrames.length, expectedSnapshots.length);
    for (let n = 0; n < expectedSnapshots.length; n++) {
      const expected = expectedSnapshots[n];
      assert.deepEqual(stable(hostCalls[n].snapshot), stable(expected.snapshot));
      assert.deepEqual(stable(hostCalls[n].events), stable(expected.events), `step ${i} phase ${n}: exact host event partition`);
      assert.equal(hostCalls[n].result.accepted, true);
      assert.equal(workerFrames[n].type, 'frame');
      assert.deepEqual(stable(workerFrames[n].frame.snapshot), stable(expected.snapshot));
      assert.deepEqual(stable(workerFrames[n].frame.audio), stable(expected.audio), `step ${i} phase ${n}: packaged Worker audio consumed the matching events`);
      assert.equal(workerFrames[n].frame.stepDurationMs, expected.delay);
      assert.equal(workerFrames[n].frame.simulationStepDurationMs, 1100);
      inspectNoPrivate(workerFrames[n]);
    }
    const reconstructed = hostCalls.flatMap(call => call.events);
    assert.deepEqual(stable(reconstructed), stable(completeEvents), 'no event loss, duplication, or reordering');
    allEventSeq.push(...reconstructed.map(event => event.seq));
    const response = host.request(`/maze/state?w=1280&h=720&run=${before.runToken}&after=${before.revision}`);
    assert.equal(response.status, 200); const publicFrame = response.value;
    assert.deepEqual(publicFrame.snapshot, stable(final)); assert.equal(publicFrame.historyGap, false);
    assert.deepEqual(publicFrame.previousSnapshots, intermediate.map(frame => stable(frame.snapshot)));
    assert.equal(publicFrame.stepDurationMs, adventurePresentationDelay(final), 'HTTP metadata keeps final duration without hiding extra push time');
    const expectedDelay = expectedSnapshots.reduce((sum, frame) => sum + frame.delay, 0);
    assert.equal(host.clock.nextDelay, expectedDelay, 'actual serve() schedules the extra intermediate interval');
    assert.equal(worker.clock.nextDelay, expectedDelay);
    inspectNoPrivate(publicFrame);
    const duplicate = host.request(`/maze/state?run=${final.runToken}&after=${final.revision}`).value;
    assert.deepEqual(duplicate.previousSnapshots, []); assert.equal(duplicate.historyGap, false);
    if (intermediate.length) {
      const frame = intermediate[0];
      const replay = host.request('/maze/replay').value.frames;
      assert.deepEqual(replay.slice(-2), [stable(frame.snapshot), stable(final)]);
      report.boundaryCases.push({step: i, beforeTick: before.tick, pushTick: frame.snapshot.tick, finalTick: final.tick,
        throughEventSeq: frame.throughEventSeq, accepted: hostCalls.map(call => ({tick: call.snapshot.tick, activity: call.snapshot.adventure.activity.kind,
          eventSequences: call.events.map(event => event.seq)})), httpFinalDurationMs: publicFrame.stepDurationMs,
        hostNextTimeoutMs: host.clock.nextDelay, workerNextTimeoutMs: worker.clock.nextDelay,
        previousSnapshotTicks: publicFrame.previousSnapshots.map(value => value.tick), workerPhases: workerFrames.map(message => ({tick: message.frame.snapshot.tick, durationMs: message.frame.stepDurationMs}))});
    }
    before = publicFrame.snapshot; report.steps++;
  }
  assert.equal(new Set(allEventSeq).size, allEventSeq.length); for (let i = 1; i < allEventSeq.length; i++) assert.equal(allEventSeq[i], allEventSeq[i-1] + 1);
  assert.deepEqual(report.boundaryCases.map(item => [item.step, item.throughEventSeq]), [[210,574],[233,632]]);
  const gap = host.request('/maze/state?run=not-a-real-run&after=0').value;
  assert.equal(gap.historyGap, true); assert.deepEqual(gap.previousSnapshots, []);
  assert.equal(host.request('/maze/health').status, 200);
  worker.self.onmessage({data: {type: 'stop'}}); assert.equal(worker.closed, true); assert.equal(worker.clock.count, 0);
  report.eventsVerified = allEventSeq.length;
  // Fail after actual acceptance has mutated the controller, rather than returning a harmless rejection.
  const {createSession, advance} = host.exports;
  for (const failureTick of [36, 37]) {
    const session = createSession('ballast-v1:8f593fcb', BALLAST_CONFIG);
    while (session.runtime.state.tick < 35) advance(session);
    const saved = encode(session.runtime), priorReplay = session.controller.replayWindow(360);
    const original = session.controller.accept.bind(session.controller);
    session.controller.accept = (frame, events) => {const accepted = original(frame, events);
      if (frame.tick === failureTick) throw new Error(`independent throw after accept ${failureTick}`); return accepted;};
    assert.throws(() => advance(session), /independent throw after accept/);
    assert.deepEqual(encode(session.runtime), saved); assert.deepEqual(session.controller.replayWindow(360), priorReplay);
    assert.equal(session.presentationExtraDelayMs, 0); assert.deepEqual(session.runtime.drainPresentationFrames(), []);
    assert.equal(session.controller.frame().scene, 'recovery');
    const accepted = advance(session); assert.equal(accepted.accepted, true);
    assert.equal(session.runtime.state.tick, 37); assert.equal(session.presentationExtraDelayMs, 5400);
    assert.equal(session.controller.diagnostic().failed, false);
    report.failureCases.push({kind: 'host-throw-after-actual-accept', failureTick, rollbackAndRetry: 'pass'});
  }
  let faultInjected = false;
  const failedWorker = workerHarness(value => {
    if (!faultInjected && value.type === 'frame' && value.frame.snapshot.tick === 36 && value.frame.snapshot.adventure.activity.kind === 'push') {
      faultInjected = true; return true;
    }
    return false;
  });
  failedWorker.self.onmessage({data: {type: 'start', chapter: 'ballast', width: 1280, height: 720}});
  for (let i = 0; i < 260 && !faultInjected; i++) failedWorker.clock.next();
  assert.equal(faultInjected, true); assert.equal(failedWorker.clock.count, 0);
  assert.equal(failedWorker.messages.at(-1).type, 'fault');
  assert.equal(failedWorker.messages.at(-2).frame.scene, 'recovery');
  inspectNoPrivate(failedWorker.messages.at(-1)); inspectNoPrivate(failedWorker.messages.at(-2));
  report.failureCases.push({kind: 'worker-intermediate-publication-throws', pausedWithoutNewTimer: 'pass', publicFault: 'pass'});
  for (const [file, hash] of Object.entries(fileHashes)) assert.equal(sha256(fs.readFileSync(path.join(ROOT, file))), hash, 'freeze stable');
  report.status = 'pass';
} catch (error) {report.status = 'fail'; report.error = {message: error.message, stack: error.stack}; process.exitCode = 1;}
finally {
  fs.writeFileSync(path.join(__dirname, 'delivery-evidence.json'), JSON.stringify(report, null, 2) + '\n');
  process.stdout.write(JSON.stringify({status: report.status, steps: report.steps, eventsVerified: report.eventsVerified,
    boundaries: report.boundaryCases, failureCases: report.failureCases, error: report.error?.message}) + '\n');
}
