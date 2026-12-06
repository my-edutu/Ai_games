'use strict';
// Independent authority probes. Source-only loading avoids shared dist changes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../..');
const ts = require(path.join(root, 'node_modules/typescript'));
// Frozen after the original probe, before any builder correction. Re-running
// this audit reproduces the reviewed candidate, never a mutable repaired one.
const frozenSources = JSON.parse(fs.readFileSync(path.join(__dirname, 'source-snapshot.json'), 'utf8'));
const sourceHashes = {};
const sha = text => crypto.createHash('sha256').update(text).digest('hex');
require.extensions['.ts'] = (module, filename) => {
  const relative = path.relative(root, filename);
  if (!(relative in frozenSources)) throw new Error('Unfrozen audit dependency: ' + relative);
  const source = frozenSources[relative];
  sourceHashes[relative] = sha(source);
  module._compile(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText, filename);
};
const source = relative => require(path.join(root, relative));
const { MazeRuntime } = source('games/ai-maze-escape/src/runtime/run.ts');
const { encodeMazeSnapshot, restoreMazeRuntime } = source('games/ai-maze-escape/src/persistence/snapshot.ts');
const { checksum } = source('packages/replay/src/index.ts');
const { applyMazeAction } = source('games/ai-maze-escape/src/rules/step.ts');
const { solveBallastWorld } = source('games/ai-maze-escape/src/adventure/ballast-solver.ts');
const { validateMazeContent } = source('games/ai-maze-escape/src/generation/content.ts');
const { solveMaze } = source('games/ai-maze-escape/src/generation/solver.ts');
const { guardianSees } = source('games/ai-maze-escape/src/threats/guardian.ts');
const { stepMazeThreats } = source('games/ai-maze-escape/src/threats/step.ts');
const { refreshMazeKnowledge, createMazeObservation } = source('games/ai-maze-escape/src/ai/observation.ts');
const { updateBelief } = source('games/ai-maze-escape/src/ai/belief.ts');
const CONFIG = { width: 17, height: 11, layoutId: 'tideglass-ballast-v1', profile: 'chambers',
  level: 4, visibilityRadius: 3, memoryTtl: 2000, maxTicks: 1800, noProgressTicks: 300, intermissionTicks: 12 };
const SEED = 'ballast-authority-adversary-0';
const create = () => MazeRuntime.create(CONFIG, SEED);
function resign(e) { const { checksum: ignored, ...base } = e; e.checksum = checksum(base); return e; }
function refresh(r) { r.state = refreshMazeKnowledge(r.state).state;
  r.state.belief = updateBelief(r.state.belief, createMazeObservation(r.state), { maxCells: 187, memoryTtl: 2000 }); }
function act(r, action) { const out = applyMazeAction(r.state, action, r.rng); assert.equal(out.accepted, true, out.reason);
  r.state = out.state; refresh(r); return out; }
function attempt(label, mutate) { const r = create(), e = encodeMazeSnapshot(r); mutate(e);
  let restored, error; try { restored = restoreMazeRuntime(resign(e)); } catch (caught) { error = { code: caught.code, message: caught.message }; }
  return { label, accepted: !!restored, error, checksum: e.checksum, envelope: e, restored };
}
const report = { role: 'independent-authority-audit', status: 'provisional; rendered gate unverified',
  baselineCommit: '94f7cb3c28a7fd2de18b083cd4759cad1b8a3cf1', nodeVersion: process.version,
  typescriptVersion: ts.version, frozenSourceSha256: sha(fs.readFileSync(path.join(__dirname, 'source-snapshot.json'))),
  seed: SEED, config: CONFIG, findings: [] };
assert.deepEqual(restoreMazeRuntime(encodeMazeSnapshot(create())).state, create().state);
const forgedLatch = attempt('initial snapshot invents earned bridge latch', e => {
  e.state.world.ballast.solved = true;
  e.state.world.doors[0].open = true;
});
const latchResult = { accepted: forgedLatch.accepted, error: forgedLatch.error,
  tick: forgedLatch.envelope.state.tick, experiments: forgedLatch.envelope.state.adventure.experiments,
  retainedPushes: forgedLatch.envelope.state.world.ballast.pushHistory.length,
  doorsOpenedStat: forgedLatch.envelope.state.stats.doorsOpened,
  actualMatchingSockets: forgedLatch.envelope.state.world.ballast.plates.filter(p =>
    forgedLatch.envelope.state.world.ballast.trolleys.some(t => t.cell === p.cell && t.mass === p.requiredMass)).length,
  checksum: forgedLatch.checksum };
if (forgedLatch.restored) {
  const r = forgedLatch.restored;
  while (!r.state.result && r.state.tick < 200) r.step();
  latchResult.continuation = { result: r.state.result, pushes: r.events.filter(e => e.type === 'ballast-pushed').length,
    bridgeOpenedEvents: r.events.filter(e => e.type === 'ballast-bridge-opened').length, finalStateChecksum: checksum(r.state) };
}
report.findings.push({ id: 'BA-01', name: forgedLatch.label, ...latchResult });
fs.writeFileSync(path.join(__dirname, 'forged-latch.snapshot.json'), JSON.stringify(forgedLatch.envelope, null, 2) + '\n');

const fakeExit = attempt('initial belief cell marks start as the exit', e => {
  e.state.belief.cells[String(e.state.world.start)].exit = true;
});
report.findings.push({ id: 'BA-02a', name: fakeExit.label, accepted: fakeExit.accepted, error: fakeExit.error,
  actualExit: fakeExit.envelope.state.world.exit, falseExit: fakeExit.envelope.state.world.start, checksum: fakeExit.checksum });

const inventedDiscovery = attempt('initial save invents previously undiscovered rail geometry and objects', e => {
  const s = e.state, b = s.adventure.ballast, p = s.world.ballast;
  s.discoveredCells = [...new Set([...s.discoveredCells, ...p.railCells])].sort((a,b) => a-b);
  b.railCells = [...p.railCells];
  b.trolleys = Object.fromEntries(p.trolleys.map(t => [t.id, {...t, lastSeenTick: 0}]));
  b.plates = Object.fromEntries(p.plates.map(t => [t.id, {...t, engaged: false, lastSeenTick: 0}]));
});
report.findings.push({ id: 'BA-02b', name: inventedDiscovery.label, accepted: inventedDiscovery.accepted,
  error: inventedDiscovery.error, tick: inventedDiscovery.envelope.state.tick,
  actualInitialVisibleCells: create().state.visibleCells,
  inventedTrolleyCells: Object.values(inventedDiscovery.envelope.state.adventure.ballast.trolleys).map(t => t.cell),
  checksum: inventedDiscovery.checksum });
fs.writeFileSync(path.join(__dirname, 'invented-discovery.snapshot.json'), JSON.stringify(inventedDiscovery.envelope, null, 2) + '\n');

const blockedSocket = attempt('initial save blocks a required pressure socket permanently', e => {
  e.state.world.blockedCells.push(e.state.world.ballast.plates[0].cell);
});
report.findings.push({ id: 'BA-04', name: blockedSocket.label, accepted: blockedSocket.accepted, error: blockedSocket.error,
  blockedCells: blockedSocket.envelope.state.world.blockedCells,
  requiredSocket: blockedSocket.envelope.state.world.ballast.plates[0],
  restoredPuzzleSolvable: !!solveBallastWorld(blockedSocket.envelope.state.world),
  contentValidation: validateMazeContent(blockedSocket.envelope.state.world), checksum: blockedSocket.checksum });
fs.writeFileSync(path.join(__dirname, 'blocked-socket.snapshot.json'), JSON.stringify(blockedSocket.envelope, null, 2) + '\n');

const r = create();
const witness = solveBallastWorld(r.state.world); assert.ok(witness);
const firstPush = witness.actions.findIndex(a => a.kind === 'interact'); assert.ok(firstPush >= 0);
for (const action of witness.actions.slice(0, firstPush)) act(r, action);
const pushOut = act(r, witness.actions[firstPush]);
const pushed = pushOut.events.find(e => e.type === 'ballast-pushed'); assert.ok(pushed);
const s = structuredClone(r.state), w = s.world, g = w.threats[0], noise = s.adventure.lastNoise;
assert.equal(noise.cell, pushed.data.to);
const occupied = w.ballast.trolleys.map(t => t.cell);
const closeDoor = (a,b) => w.doors.some(d => !d.open && ((d.a === a && d.b === b) || (d.a === b && d.b === a)));
let acousticRoute;
for (let cell = 0; cell < 187; cell++) {
  if (cell === s.explorer.cell || occupied.includes(cell) || w.blockedCells.includes(cell)) continue;
  g.cell = cell; g.brain.mode = 'patrol'; g.brain.lastKnownCell = null; g.brain.evidenceTick = -1;
  g.brain.suspicion = 0; g.pausedUntilTick = 0; g.lanternParried = false;
  const pathToNoise = solveMaze(w, { start: cell, goal: noise.cell, blockedCells: w.blockedCells, isEdgeBlocked: closeDoor });
  if (pathToNoise && pathToNoise.length <= noise.strength + 1 && !guardianSees(w, g, s.explorer.cell, false)) {
    acousticRoute = pathToNoise; break;
  }
}
assert.ok(acousticRoute, 'fixture has audible nonvisual approach');
const bodyBlockedRoute = solveMaze(w, { start: g.cell, goal: noise.cell,
  blockedCells: [...w.blockedCells, ...occupied], isEdgeBlocked: closeDoor });
const out = stepMazeThreats(s);
const controlState = structuredClone(s); controlState.adventure.lastNoise.cell = controlState.explorer.cell;
const control = stepMazeThreats(controlState);
report.findings.push({ id: 'BA-03', name: 'legal trolley push noise cannot reach guardian hearing query',
  tick: s.tick, actorCell: s.explorer.cell, push: pushed.data, guardianBefore: structuredClone(g),
  noise, acousticRouteIgnoringMovableSoundSource: acousticRoute, movementPathToNoise: bodyBlockedRoute,
  guardianSeesActor: guardianSees(w, g, s.explorer.cell, false), guardianAfter: out.state.world.threats[0], events: out.events,
  controlWithNoiseAtActor: { noise: controlState.adventure.lastNoise, guardianAfter: control.state.world.threats[0], events: control.events } });
fs.writeFileSync(path.join(__dirname, 'push-noise.fixture.json'), JSON.stringify(s, null, 2) + '\n');
report.sourceHashes = Object.fromEntries(Object.entries(sourceHashes).sort(([a],[b]) => a.localeCompare(b)));
report.probeSha256 = sha(fs.readFileSync(__filename));
fs.writeFileSync(path.join(__dirname, 'probe-results.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ seed: SEED, findings: report.findings, sourceHashCount: Object.keys(sourceHashes).length }, null, 2));
