'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = '/workspace/scratch/772ac78fb88b/ai-battle-royale';
const output = '/workspace/scratch/772ac78fb88b/competition-campaign-r2';
const { BattleRoyaleRuntime } = require(path.join(root, 'dist/games/ai-battle-royale/src/runtime.js'));
const { CompetitionLedger } = require(path.join(root, 'dist/games/ai-battle-royale/src/competition.js'));
fs.mkdirSync(output, { recursive: true });
const sourcePaths = [
  'games/ai-battle-royale/src/runtime.ts', 'games/ai-battle-royale/src/policy.ts',
  'games/ai-battle-royale/src/world.ts', 'games/ai-battle-royale/src/competition.ts',
  'packages/replay/src/index.ts', 'packages/seeded-rng/src/index.ts',
  'dist/games/ai-battle-royale/src/runtime.js', 'dist/games/ai-battle-royale/src/policy.js',
  'dist/games/ai-battle-royale/src/world.js', 'dist/games/ai-battle-royale/src/competition.js',
  'dist/packages/replay/src/index.js', 'dist/packages/seeded-rng/src/index.js',
];
const digest = data => crypto.createHash('sha256').update(data).digest('hex');
const hashes = () => Object.fromEntries(sourcePaths.map(file => [file, digest(fs.readFileSync(path.join(root, file)))]));
const startHashes = hashes();
const manifest = {
  status: 'running', startedAt: new Date().toISOString(),
  method: 'Genuine default-rule authority, accelerated headless execution, every-tick observation; independent event-derived accounting; no browser or fabricated outcomes.',
  limitations: ['Not a real-time soak or canary.', 'Not statistical balance proof.', 'Process memory includes bounded measurement buffers and the Node runtime.'],
  gitHead: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  branch: execFileSync('git', ['branch', '--show-current'], { cwd: root, encoding: 'utf8' }).trim(),
  sourceAndCompiledHashes: startHashes,
  scriptSha256: digest(fs.readFileSync(__filename)),
  environment: { node: process.version, platform: process.platform, arch: process.arch, logicalCPUs: os.availableParallelism(), cpu: os.cpus()[0]?.model },
  cases: [], boundaryCheckpoints: [], progress: null,
};
const saveManifest = () => fs.writeFileSync(path.join(output, 'manifest.json'), JSON.stringify(manifest, null, 2));
saveManifest();
fs.writeFileSync(path.join(output, 'outcomes.ndjson'), '');
class Timing {
  constructor(capacity) { this.values = new Float64Array(capacity); this.count = 0; this.sum = 0; this.max = 0; }
  add(ns) { const ms = Number(ns) / 1e6; assert(this.count < this.values.length); this.values[this.count++] = ms; this.sum += ms; this.max = Math.max(this.max, ms); }
  summary() {
    const sorted = Array.from(this.values.subarray(0, this.count)).sort((a, b) => a - b);
    const p = fraction => sorted[Math.floor((sorted.length - 1) * fraction)] ?? 0;
    return { count: this.count, totalMs: this.sum, meanMs: this.sum / Math.max(1, this.count), p50Ms: p(.5), p95Ms: p(.95), p99Ms: p(.99), maxMs: this.max };
  }
}
const points = placement => placement === 1 ? 6 : placement === 2 ? 3 : placement === 3 ? 1 : 0;
function independentStandings(rounds, ids) {
  const rows = ids.map(id => ({ id, points: 0, placementPoints: 0, eliminations: 0, wins: 0, appearances: 0 }));
  for (const row of rows) for (const round of rounds) {
    const entry = round.entries.find(e => e.id === row.id); if (!entry) continue;
    row.appearances++; row.eliminations += entry.kills; row.placementPoints += points(entry.placement); row.wins += Number(round.winner === row.id);
  }
  for (const row of rows) row.points = row.eliminations + row.placementPoints;
  rows.sort((a, b) => b.points - a.points || a.id.localeCompare(b.id));
  for (const row of rows) row.rank = 1 + rows.filter(other => other.points > row.points).length;
  return rows;
}
function compareStanding(actual, expected) {
  assert.deepEqual(actual.map(({ name, ...rest }) => rest), expected);
}
function runCase(name, seed, agentCount, matches, captureBoundaries) {
  const runtime = new BattleRoyaleRuntime(seed, { agentCount });
  const ledger = new CompetitionLedger();
  const stepTiming = new Timing(matches * 4000 + 500), snapshotTiming = new Timing(matches * 4000 + 500), observeTiming = new Timing(matches * 4000 + 500);
  const start = process.hrtime.bigint(), cpuStart = process.cpuUsage();
  const memory = [{ step: 0, ...process.memoryUsage() }];
  const result = { name, seed, config: runtime.checkpoint().config, observationStrideTicks: 1, outcomes: [], coverageGaps: 0,
    restoreChecks: [], memorySamples: memory, maxLedgerCheckpointBytes: 0, maximumCollections: {}, independentChecks: 0 };
  let frame = runtime.snapshot(); ledger.observe(frame);
  const ids = frame.agents.map(a => a.id).sort();
  const expectedCareers = new Map(ids.map(id => [id, { appearances: 0, wins: 0, eliminations: 0, topThree: 0,
    placements: Array(12).fill(0), unplaced: 0, winStreak: 0, bestWinStreak: 0, championships: 0, seasons: 0 }]));
  let currentMatch = frame.matchId, cursor = 0, deaths = [], strategies = {}, eventKinds = {}, steps = 0, previousPhase = frame.phase, shadow = null;
  const consume = value => {
    if (value.matchId !== currentMatch) { currentMatch = value.matchId; cursor = 0; deaths = []; strategies = {}; eventKinds = {}; }
    if (value.events[0].id > cursor + 1) { result.coverageGaps++; throw new Error('Independent observer lost an event window'); }
    for (const event of value.events) if (event.id > cursor) {
      eventKinds[event.kind] = (eventKinds[event.kind] || 0) + 1;
      if (event.kind === 'elimination') deaths.push({ id: event.id, tick: event.tick, actor: event.actor, target: event.target });
    }
    cursor = value.events.at(-1).id;
    if (value.phase !== 'intermission') for (const agent of value.agents) if (agent.alive) {
      const row = strategies[agent.id] ||= { personality: agent.personality, livingTicks: 0, strategies: {}, actions: {} };
      row.livingTicks++; row.strategies[agent.strategy] = (row.strategies[agent.strategy] || 0) + 1;
      row.actions[agent.action] = (row.actions[agent.action] || 0) + 1;
    }
  };
  consume(frame);
  function verifyCareers(snapshot) {
    for (const career of snapshot.careers) {
      const { id, name, archetype, color, ...facts } = career;
      assert.deepEqual(facts, expectedCareers.get(id), `Independent career reconciliation failed for ${id}`);
    }
  }
  function savePair(label, value) {
    const pair = { storeVersion: 1, authority: runtime.checkpoint(), competition: ledger.checkpoint() };
    const file = path.join(output, `${label}.json`); const serialized = JSON.stringify(pair);
    fs.writeFileSync(file, serialized);
    fs.writeFileSync(path.join(output, `${label}-public.json`), JSON.stringify({ ...value, competition: ledger.snapshot() }));
    const meta = { label, file, bytes: Buffer.byteLength(serialized), sha256: digest(serialized), matchId: value.matchId, tick: value.tick, phase: value.phase,
      authorityChecksum: value.checksum, competitionChecksum: ledger.snapshot().checksum };
    manifest.boundaryCheckpoints.push(meta); saveManifest(); console.log(JSON.stringify({ boundary: meta }));
    return pair;
  }
  while (true) {
    const a = process.hrtime.bigint(); runtime.step(); const b = process.hrtime.bigint(); frame = runtime.snapshot();
    const c = process.hrtime.bigint(); ledger.observe(frame); const d = process.hrtime.bigint();
    stepTiming.add(b - a); snapshotTiming.add(c - b); observeTiming.add(d - c); steps++;
    consume(frame);
    if (shadow) {
      shadow.runtime.step(); const sf = shadow.runtime.snapshot(); shadow.ledger.observe(sf); shadow.steps++;
      assert.equal(sf.checksum, frame.checksum, 'Restored authority diverged from uninterrupted execution');
      if (shadow.steps % 20 === 0 || frame.phase !== previousPhase) {
        assert.deepEqual(shadow.ledger.checkpoint(), ledger.checkpoint(), 'Restored competition diverged from uninterrupted execution');
        shadow.comparisons++;
      }
      if (shadow.steps === 260) { result.restoreChecks.push({ fromMatchId: shadow.from, continuationSteps: shadow.steps, fullLedgerComparisons: shadow.comparisons, pass: true }); shadow = null; }
    }
    if (steps % 1000 === 0) memory.push({ step: steps, matchId: frame.matchId, tick: frame.tick, ...process.memoryUsage() });
    if (frame.phase === 'intermission' && previousPhase !== 'intermission') {
      const entries = frame.agents.map(agent => {
        const death = deaths.find(e => e.target === agent.id);
        const placement = agent.alive ? 1 : 1 + frame.remaining + deaths.filter(e => e.tick > death.tick).length;
        assert(agent.alive || death, 'Final death missing from independently captured events');
        assert.equal(deaths.filter(e => e.actor === agent.id).length, agent.kills, 'Authority kill count differs from captured events');
        return { id: agent.id, kills: agent.kills, placement };
      }).sort((a, b) => a.id.localeCompare(b.id));
      const league = ledger.snapshot(); assert(league.observation.complete); assert.deepEqual(league.observation.issues, []);
      assert.equal(league.recordedMatches, result.outcomes.length + 1); assert.equal(league.rankedMatches, result.outcomes.length + 1);
      assert.deepEqual(league.recentMatches.at(-1).entries, entries);
      assert.equal(league.championship.matchNumber, (result.outcomes.length % 6) + 1);
      const outcome = { case: name, matchId: frame.matchId, tick: frame.tick, seconds: frame.time, winner: frame.winner,
        authorityChecksum: frame.checksum, competitionChecksum: league.checksum, entries, eliminations: deaths,
        eventKinds, livingStrategyTicks: strategies, memory: process.memoryUsage() };
      result.outcomes.push(outcome);
      for (const entry of entries) {
        const career = expectedCareers.get(entry.id); career.appearances++; career.eliminations += entry.kills; career.placements[entry.placement - 1]++;
        career.topThree += Number(entry.placement <= 3);
        if (frame.winner === entry.id) { career.wins++; career.winStreak++; career.bestWinStreak = Math.max(career.bestWinStreak, career.winStreak); }
        else career.winStreak = 0;
      }
      if (result.outcomes.length % 6 === 0) {
        const standings = independentStandings(result.outcomes.slice(-6), ids);
        compareStanding(league.championship.standings, standings);
        const winners = standings.filter(r => r.rank === 1).map(r => r.id).sort(); assert.deepEqual(league.championship.championIds, winners);
        for (const id of winners) expectedCareers.get(id).championships++;
      }
      if (result.outcomes.length % 24 === 0) {
        const standings = independentStandings(result.outcomes.slice(-24), ids);
        compareStanding(league.season.standings, standings);
        const winners = standings.filter(r => r.rank === 1).map(r => r.id).sort(); assert.deepEqual(league.season.championIds, winners);
        for (const id of winners) expectedCareers.get(id).seasons++;
      }
      verifyCareers(league); result.independentChecks++;
      const pairedAuthority = BattleRoyaleRuntime.restore(runtime.checkpoint());
      const pairedLedger = CompetitionLedger.restore(ledger.checkpoint()); pairedLedger.observe(pairedAuthority.snapshot());
      assert.deepEqual(pairedAuthority.checkpoint(), runtime.checkpoint()); assert.deepEqual(pairedLedger.checkpoint(), ledger.checkpoint());
      pairedLedger.observe(pairedAuthority.snapshot()); assert.deepEqual(pairedLedger.checkpoint(), ledger.checkpoint());
      const cp = ledger.checkpoint(); result.maxLedgerCheckpointBytes = Math.max(result.maxLedgerCheckpointBytes, Buffer.byteLength(JSON.stringify(cp)));
      for (const [key, size] of Object.entries({ careers: league.careers.length, rivalries: league.rivalries.length, recentMatches: league.recentMatches.length,
        recentChampionships: league.recentChampionships.length, championshipRounds: cp.state.championship.rounds.length, seasonChampionships: cp.state.seasonChampionships.length })) {
        result.maximumCollections[key] = Math.max(result.maximumCollections[key] || 0, size);
      }
      assert(league.careers.length <= 12 && league.rivalries.length <= 66 && league.recentMatches.length <= 24 && league.recentChampionships.length <= 4);
      if (captureBoundaries && [6, 24].includes(frame.matchId)) {
        savePair(`match-${frame.matchId}-final`, frame);
        shadow = { runtime: pairedAuthority, ledger: pairedLedger, from: frame.matchId, steps: 0, comparisons: 1 };
      }
      fs.appendFileSync(path.join(output, 'outcomes.ndjson'), JSON.stringify(outcome) + '\n');
      manifest.progress = { case: name, finishedMatches: result.outcomes.length, step: steps, winner: frame.winner, lastMatchId: frame.matchId, lastTick: frame.tick, coverageGaps: result.coverageGaps };
      saveManifest(); console.log(JSON.stringify({ progress: manifest.progress }));
      if (!captureBoundaries && result.outcomes.length === matches) break;
    }
    if (captureBoundaries && frame.matchId === 25 && frame.tick === 0) {
      savePair('match-25-countdown', frame);
      const next = ledger.snapshot(); assert.equal(next.season.id, 2); assert.equal(next.season.matchesCompleted, 0);
      assert.equal(next.championship.id, 5); assert.equal(next.championship.matchNumber, 1); assert.equal(next.lastSeason.id, 1); verifyCareers(next);
    }
    if (captureBoundaries && frame.matchId === 25 && frame.tick >= 100) { assert.equal(shadow, null); break; }
    previousPhase = frame.phase;
    assert(steps < matches * 4000 + 500, 'Campaign exceeded a valid bounded match duration');
  }
  const elapsed = Number(process.hrtime.bigint() - start) / 1e9;
  result.steps = steps; result.elapsedWallSeconds = elapsed; result.cpuUsageMicroseconds = process.cpuUsage(cpuStart);
  result.finalMemory = process.memoryUsage(); result.finalCompetition = ledger.snapshot();
  result.timings = { step: stepTiming.summary(), immutableSnapshot: snapshotTiming.summary(), competitionObserve: observeTiming.summary() };
  result.maxRSS = Math.max(...memory.map(m => m.rss), result.finalMemory.rss);
  result.maxSampledHeapUsed = Math.max(...memory.map(m => m.heapUsed), result.finalMemory.heapUsed);
  result.recordedMatches = result.outcomes.length;
  fs.writeFileSync(path.join(output, `${name}-results.json`), JSON.stringify(result, null, 2));
  return result;
}
try {
  const primary = runCase('default-season', 'last-light-outpost-06', 12, 24, true);
  manifest.cases.push(primary); saveManifest();
  for (const population of [2, 6]) for (const suffix of ['a', 'b']) {
    const name = `population-${population}-${suffix}`;
    manifest.cases.push(runCase(name, `independent-${name}-20261204`, population, 1, false)); saveManifest();
  }
  manifest.finalSourceAndCompiledHashes = hashes(); assert.deepEqual(manifest.finalSourceAndCompiledHashes, startHashes, 'Candidate source changed during campaign');
  manifest.status = 'passed'; manifest.completedAt = new Date().toISOString(); manifest.progress = null;
  saveManifest(); console.log(JSON.stringify({ done: true, file: path.join(output, 'manifest.json'), cases: manifest.cases.map(c => ({ name: c.name, matches: c.recordedMatches, steps: c.steps, seconds: c.elapsedWallSeconds, coverageGaps: c.coverageGaps })) }));
} catch (error) {
  manifest.status = 'failed'; manifest.failure = { message: error.message, stack: error.stack }; manifest.completedAt = new Date().toISOString(); saveManifest();
  console.error(error); process.exitCode = 1;
}
