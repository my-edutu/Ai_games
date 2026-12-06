'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {ROOT, diagnostics, memoryModule} = require('./source-loader.cjs');
const OUT = __dirname;
const BASELINE = '5f5dafa5de4a1184e86730bd968472dad8c49860';
const RUN = 'games/ai-maze-escape/src/runtime/run.ts';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const initialSource = fs.readFileSync(path.join(ROOT, RUN));
assert.equal(sha256(initialSource), '72250e7a7c0abb1dd46998e5b1a793f659a4b91db36a78bc7617a0f8b3a3c8a0');
const baselineSource = execFileSync('git', ['show', `${BASELINE}:${RUN}`], {cwd: ROOT, encoding: 'utf8'});
const {MazeRuntime: PreviousRuntime} = memoryModule(baselineSource, path.join(ROOT, 'games/ai-maze-escape/src/runtime/independent-baseline.ts'));
const {MazeRuntime} = require(path.join(ROOT, RUN));
const {buildMazeRenderSnapshot: snapshot} = require(path.join(ROOT, 'games/ai-maze-escape/src/presentation/snapshot.ts'));
const {encodeMazeSnapshot: encode, restoreMazeRuntime: restore} = require(path.join(ROOT, 'games/ai-maze-escape/src/persistence/snapshot.ts'));
const threats = require(path.join(ROOT, 'games/ai-maze-escape/src/threats/step.ts'));
const CONFIG = {width: 17, height: 11, profile: 'chambers', level: 4, layoutId: 'tideglass-ballast-v1', intermissionTicks: 8,
  maxTicks: 1800, visibilityRadius: 3, loopChancePermille: 170, keyCount: 0, trapCount: 0, threatCount: 1,
  memoryTtl: 2000, noProgressTicks: 300, repairAttempts: 3};
const report = {status: 'running', baseline: BASELINE, sourceSha256: sha256(initialSource), baselineRuntimeSha256: sha256(baselineSource),
  method: 'Independent source loader; actual git checkpoint runtime; same untouched dependencies; no emitted build, no browser, no profile.',
  cases: [], intermediateFrames: [], privacyChecks: 0, restoreChecks: 0, sourceDiagnostics: diagnostics};
const privateKeys = new Set(['world', 'config', 'seed', 'rng', 'runId', 'variant', 'grammar', 'releaseProof', 'pushHistory', 'returnTrail',
  'brain', 'facing', 'patrolCursor', 'homeCell', 'lastKnownCell', 'searchUntilTick', 'evidenceTick', 'suspicion', 'targetSetting', 'offset', 'lastNoise']);
let phaseCapture = null;
const originalThreatStep = threats.stepMazeThreats;
threats.stepMazeThreats = function(state, ...args) {
  if (phaseCapture) phaseCapture.push({state: structuredClone(state), refs: allObjects(state)});
  return originalThreatStep(state, ...args);
};
function allObjects(value, output = new Set()) {
  if (!value || typeof value !== 'object' || output.has(value)) return output;
  output.add(value);
  for (const child of Object.values(value)) allObjects(child, output);
  return output;
}
function publicContents(value) {
  const result = structuredClone(value);
  delete result.authorityChecksum; delete result.publicChecksum;
  return result;
}
function inspectPublic(frame, phase, authorityRefs, seed) {
  assert.deepEqual(Object.keys(frame).sort(), ['snapshot', 'throughEventSeq']);
  const before = JSON.stringify(phase);
  assert.deepEqual(frame.snapshot, snapshot(phase), 'intermediate is the checkpoint runtime actual pre-guardian public phase');
  assert.equal(JSON.stringify(phase), before, 'the public builder is pure on its actual input');
  for (const object of allObjects(frame)) {
    assert.ok(Object.isFrozen(object), 'recursive runtime immutability');
    assert.ok(!authorityRefs.has(object), 'no captured live authority object aliases');
    for (const key of Object.keys(object)) assert.ok(!privateKeys.has(key), `private key ${key}`);
  }
  const visible = new Set(phase.visibleCells), discovered = new Set(phase.discoveredCells);
  for (const cell of frame.snapshot.cells) assert.ok(discovered.has(cell.cell));
  for (const cell of [...frame.snapshot.plannedRoute, ...frame.snapshot.travelledRoute, ...frame.snapshot.adventure.ballast.railCells]) assert.ok(discovered.has(cell));
  for (const guardian of frame.snapshot.threats) assert.ok(visible.has(guardian.cell));
  for (const trolley of frame.snapshot.adventure.ballast.trolleys) {
    assert.deepEqual(trolley, phase.adventure.ballast.trolleys[trolley.id]);
    assert.ok(discovered.has(trolley.cell)); assert.ok(trolley.lastSeenTick <= frame.snapshot.tick);
  }
  if (!visible.has(phase.world.exit)) assert.equal(frame.snapshot.exitCell, null);
  assert.ok(!JSON.stringify(frame).includes(seed));
  const hidden = structuredClone(phase);
  hidden.world.ballast.variant = 987654;
  hidden.world.ballast.grammar = 'PRIVATE_GRAMMAR_SENTINEL';
  hidden.world.ballast.releaseProof = {privateSentinel: 'NEVER_EXPORT_A_WITNESS'};
  hidden.world.ballast.pushHistory = [{privateSentinel: 'NEVER_EXPORT_PUSH_HISTORY'}];
  hidden.world.privateRouteSentinel = ['SECRET_FUTURE_ROUTE'];
  for (const guardian of hidden.world.threats) {
    guardian.route = ['SECRET_PATROL_ROUTE'];
    guardian.routeIndex = 987654;
    if (guardian.brain) for (const key of ['facing', 'patrolCursor', 'homeCell', 'lastKnownCell', 'searchUntilTick', 'evidenceTick']) guardian.brain[key] = 'PRIVATE_GUARDIAN_SENTINEL';
  }
  for (const trolley of hidden.world.ballast.trolleys) if (!visible.has(trolley.cell)) trolley.cell = hidden.world.exit;
  assert.deepEqual(publicContents(snapshot(hidden)), publicContents(frame.snapshot), 'private-only mutations cannot alter disclosed payload except authority/public checksums');
  const sentinels = JSON.stringify(snapshot(hidden));
  for (const marker of ['PRIVATE_', 'SECRET_', 'NEVER_EXPORT']) assert.ok(!sentinels.includes(marker));
  report.privacyChecks++;
}
function exerciseCase(name, seed, count, config = CONFIG, options = {}) {
  const prior = PreviousRuntime.create(config, seed, options), candidate = MazeRuntime.create(config, seed, options);
  const caseInfo = {name, seed, count, combined: 0, ordinaryPushes: 0, recoveries: 0, restarts: 0, authoritativeTrace: ''};
  const hash = createHash('sha256');
  function compare(step) {
    assert.deepEqual(encode(candidate), encode(prior), `${name} step ${step}: complete authority/RNG/event/save envelope`);
    assert.deepEqual(snapshot(candidate.state), snapshot(prior.state), `${name} step ${step}: final public snapshot`);
    hash.update(JSON.stringify(encode(candidate))); hash.update('\n');
  }
  compare(-1);
  for (let i = 0; i < count; i++) {
    // Differential runs have equally drained retained queues, independently of presentation consumption.
    if (i % 17 === 0) assert.deepEqual(candidate.drainEvents(7), prior.drainEvents(7));
    const before = snapshot(candidate.state), seq = candidate.getNextEventSequence();
    phaseCapture = []; prior.step(); const priorPhases = phaseCapture; phaseCapture = [];
    candidate.step(); const newPhases = phaseCapture; phaseCapture = null;
    compare(i);
    const events = candidate.events.filter(event => event.seq >= seq);
    const push = events.find(event => event.type === 'ballast-pushed');
    const recovery = events.find(event => event.type === 'checkpoint-recovery');
    caseInfo.recoveries += Number(Boolean(recovery)); caseInfo.restarts += Number(events.some(event => event.type === 'restart'));
    const beforeDrain = encode(candidate);
    const frames = candidate.drainPresentationFrames();
    assert.equal(frames.length, Number(Boolean(push && recovery)), `${name} step ${i}: only the combined event emits`);
    assert.deepEqual(candidate.drainPresentationFrames(), []);
    assert.deepEqual(encode(candidate), beforeDrain);
    if (push && !recovery) caseInfo.ordinaryPushes++;
    if (frames.length) {
      caseInfo.combined++;
      const frame = frames[0], after = snapshot(candidate.state);
      assert.equal(priorPhases.length, 1); assert.equal(newPhases.length, 1);
      assert.deepEqual(priorPhases[0].state, newPhases[0].state, 'actual baseline and current pre-guardian inputs are equal');
      const phase = priorPhases[0].state;
      inspectPublic(frame, phase, new Set([...newPhases[0].refs, ...allObjects(candidate.state)]), candidate.seed);
      assert.equal(frame.snapshot.currentCell, push.data.actorTo);
      assert.equal(frame.snapshot.tick, push.tick); assert.equal(after.tick, recovery.tick);
      assert.equal(frame.snapshot.adventure.activity.kind, 'push'); assert.equal(after.adventure.activity.kind, 'recover');
      assert.ok(frame.snapshot.revision > before.revision && frame.snapshot.revision < after.revision);
      const firstGuardian = events.find(event => ['threat-move', 'guardian-state-changed', 'checkpoint-recovery'].includes(event.type));
      assert.equal(frame.throughEventSeq, firstGuardian.seq - 1);
      assert.ok(events.filter(event => event.seq <= frame.throughEventSeq).some(event => event.type === 'ballast-pushed'));
      assert.ok(events.filter(event => event.seq > frame.throughEventSeq).some(event => event.type === 'checkpoint-recovery'));
      report.intermediateFrames.push({name, step: i, seed: candidate.seed, beforeTick: before.tick, beforeCell: before.currentCell,
        tick: frame.snapshot.tick, cell: frame.snapshot.currentCell, finalTick: after.tick, finalCell: after.currentCell,
        throughEventSeq: frame.throughEventSeq, events: events.map(({seq, tick, type}) => ({seq, tick, type}))});
    }
  }
  caseInfo.authoritativeTrace = hash.digest('hex'); report.cases.push(caseInfo);
  process.stdout.write(JSON.stringify({case: name, combined: caseInfo.combined, status: 'pass'}) + '\n');
}
function prepare(tick = 35, config = CONFIG) {
  const runtime = MazeRuntime.create(config, 'ballast-v1:8f593fcb');
  while (runtime.state.tick < tick) runtime.step();
  assert.equal(runtime.state.tick, tick); return runtime;
}
try {
  exerciseCase('continuous-natural-stream', 'ballast-first-light', 260);
  exerciseCase('direct-third-run', 'ballast-v1:8f593fcb', 120);
  exerciseCase('additional-ballast-A', 'boundary-independent-A', 160);
  exerciseCase('additional-ballast-B', 'boundary-independent-B', 160);
  exerciseCase('resonance-control', 'resonance-adverse-24', 160, {...CONFIG, layoutId: 'tideglass-resonance-v1'});
  exerciseCase('timer-result-intermission', 'ballast-v1:8f593fcb', 55, {...CONFIG, maxTicks: 37, intermissionTicks: 1});
  const natural = report.intermediateFrames.filter(frame => frame.name === 'continuous-natural-stream');
  assert.deepEqual(natural.slice(0, 2).map(frame => [frame.step, frame.tick, frame.throughEventSeq, frame.finalTick]), [[210, 36, 574, 37], [233, 60, 632, 61]]);
  // Restore just before both real combined events, then restore again with the intermediate still pending.
  for (const startTick of [35, 59]) {
    const live = prepare(startTick), restoredBefore = restore(encode(live));
    assert.deepEqual(restoredBefore.drainPresentationFrames(), []);
    live.step(); restoredBefore.step();
    const postSave = encode(live), restoredAfter = restore(postSave);
    assert.deepEqual(encode(restoredBefore), postSave);
    assert.deepEqual(restoredAfter.drainPresentationFrames(), []);
    const liveFrames = live.drainPresentationFrames(); assert.equal(liveFrames.length, 1);
    assert.deepEqual(restoredBefore.drainPresentationFrames(), liveFrames);
    assert.deepEqual(encode(live), postSave);
    for (let n = 0; n < 16; n++) {
      live.step(); restoredAfter.step();
      assert.deepEqual(encode(restoredAfter), encode(live));
      assert.deepEqual(restoredAfter.drainPresentationFrames(), live.drainPresentationFrames());
    }
    report.restoreChecks++;
  }
  // A frame is immutable even when retained by a consumer across later steps and a restart.
  const retainedRuntime = prepare(); retainedRuntime.step(); const [retained] = retainedRuntime.drainPresentationFrames();
  const retainedBytes = JSON.stringify(retained), saveBeforeMutation = encode(retainedRuntime);
  assert.equal(Reflect.set(retained, 'throughEventSeq', -1), false);
  assert.equal(Reflect.set(retained.snapshot.adventure.activity, 'kind', 'FAKE_ACTION'), false);
  assert.equal(Reflect.set(retained.snapshot.adventure.ballast.trolleys[0], 'cell', -1), false);
  assert.deepEqual(encode(retainedRuntime), saveBeforeMutation);
  retainedRuntime.step(); retainedRuntime.restart('ballast-first-light');
  assert.deepEqual(retainedRuntime.drainPresentationFrames(), []); assert.equal(JSON.stringify(retained), retainedBytes);
  const expired = prepare(); expired.step(); expired.step(); assert.deepEqual(expired.drainPresentationFrames(), []);
  const replaced = prepare(); replaced.step(); while (replaced.state.tick < 61) replaced.step();
  const latest = replaced.drainPresentationFrames(); assert.equal(latest.length, 1); assert.equal(latest[0].snapshot.tick, 60);
  const restarted = prepare(); restarted.step(); restarted.restart(); assert.deepEqual(restarted.drainPresentationFrames(), []);
  const result = prepare(35, {...CONFIG, maxTicks: 37, intermissionTicks: 1}); result.step();
  assert.equal(result.state.lifecycle, 'result'); result.step(); assert.equal(result.state.lifecycle, 'intermission');
  assert.deepEqual(result.drainPresentationFrames(), []); result.step(); assert.equal(result.state.tick, 0);
  assert.deepEqual(result.drainPresentationFrames(), []);
  assert.equal(diagnostics.length, 0);
  assert.equal(sha256(fs.readFileSync(path.join(ROOT, RUN))), report.sourceSha256, 'source remained frozen during audit');
  report.status = 'pass'; report.lifecycleChecks = ['drain twice', 'retain consumer frame', 'next step expiry', 'second capture replaces slot', 'explicit restart', 'result to intermission', 'automatic restart'];
} catch (error) {
  report.status = 'fail'; report.error = {message: error.message, stack: error.stack}; process.exitCode = 1;
} finally {
  threats.stepMazeThreats = originalThreatStep; phaseCapture = null;
  fs.writeFileSync(path.join(OUT, 'runtime-evidence.json'), JSON.stringify(report, null, 2) + '\n');
  process.stdout.write(JSON.stringify({status: report.status, stepsCompared: report.cases.reduce((sum, item) => sum + item.count, 0),
    intermediateFrames: report.intermediateFrames.length, privacyChecks: report.privacyChecks, restoreChecks: report.restoreChecks,
    error: report.error?.message, evidence: path.join(OUT, 'runtime-evidence.json')}) + '\n');
}
