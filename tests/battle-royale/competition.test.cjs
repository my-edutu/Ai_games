const test = require('node:test');
const assert = require('node:assert/strict');
const { BattleRoyaleRuntime } = require('../../dist/games/ai-battle-royale/src/runtime.js');
const { CompetitionLedger } = require('../../dist/games/ai-battle-royale/src/competition.js');
const { checksum } = require('../../dist/packages/replay/src/index.js');

const clone = value => JSON.parse(JSON.stringify(value));
function immutable(value) {
  if (value && typeof value === 'object') { Object.values(value).forEach(immutable); Object.freeze(value); }
  return value;
}
function hashed(value) { const { checksum: ignored, ...payload } = value; return immutable({ ...payload, checksum: checksum(payload) }); }
const template = new BattleRoyaleRuntime('competition-fixture-template').snapshot();
const roster = template.agents;

// Explicit authority-shaped unit fixtures exercise chronology, ties and missing observations.
// These fixtures are never reported as gameplay, tournament outcomes or balance evidence.
function event(id, tick, kind, actor = null, target = null) {
  return { id, tick, kind, actor, target, text: 'Competition contract fixture', x: 0, z: 0, shot: null };
}
function frame(matchId, population, phase, tick, events, winner = null) {
  const eliminations = events.filter(e => e.kind === 'elimination');
  return hashed({ ...clone(template), matchId, phase, tick, time: tick / 20, countdown: phase === 'countdown' ? 3 : 0,
    winner, remaining: phase === 'intermission' ? Number(winner !== null) : population,
    agents: roster.slice(0, population).map(a => ({ ...a,
      alive: phase !== 'intermission' || a.id === winner,
      hp: phase !== 'intermission' || a.id === winner ? 100 : 0,
      action: phase === 'intermission' && a.id !== winner ? 'eliminated' : phase === 'countdown' ? 'idle' : 'aiming',
      kills: eliminations.filter(e => e.actor === a.id).length,
    })), events,
  });
}
function start(matchId, population = 2) { return frame(matchId, population, 'countdown', 0, [event(1, 0, 'deployment')]); }
function finish(matchId, population = 2, winnerIndex = 0, deathTicks) {
  const winner = winnerIndex === null ? null : roster[winnerIndex].id;
  const deaths = roster.slice(0, population).filter(a => a.id !== winner).map((a, i) => ({
    target: a.id, tick: deathTicks?.[a.id] ?? 100 + i,
  })).sort((a, b) => a.tick - b.tick || a.target.localeCompare(b.target));
  const events = [event(1, 0, 'deployment'), event(2, 60, 'start')];
  for (const death of deaths) events.push(event(events.length + 1, death.tick, 'elimination', winner, death.target));
  const tick = Math.max(...deaths.map(d => d.tick));
  events.push(event(events.length + 1, tick, 'result', winner));
  return frame(matchId, population, 'intermission', tick, events, winner);
}
function completedFixture(ledger, matchId, population = 2, winnerIndex = 0, deathTicks) {
  ledger.observe(start(matchId, population)); const final = finish(matchId, population, winnerIndex, deathTicks); ledger.observe(final); return final;
}
function corrupt(checkpoint, mutation) {
  const value = clone(checkpoint); mutation(value);
  const { checksum: ignored, ...payload } = value; value.checksum = checksum(payload); return value;
}
function realHistory(seed, population, completedMatches) {
  const runtime = new BattleRoyaleRuntime(seed, { agentCount: population, matchTicks: 200, intermissionTicks: 20 });
  const ledger = new CompetitionLedger(); ledger.observe(runtime.snapshot());
  do { runtime.step(); ledger.observe(runtime.snapshot()); } while (ledger.snapshot().recordedMatches < completedMatches);
  return { runtime, ledger };
}

test('a real completed match is recorded once through repeated intermission observations', () => {
  const runtime = new BattleRoyaleRuntime('competition-ledger-real', { agentCount: 3, matchTicks: 200, intermissionTicks: 20 });
  const ledger = new CompetitionLedger();
  ledger.observe(runtime.snapshot());
  do { runtime.step(); ledger.observe(runtime.snapshot()); } while (runtime.snapshot().phase !== 'intermission');
  const final = runtime.snapshot();
  for (let i = 0; i < 10; i++) ledger.observe(final);
  assert.equal(ledger.snapshot().recordedMatches, 1);
  assert.equal(ledger.snapshot().rankedMatches, 1);
  for (const agent of final.agents) {
    const career = ledger.snapshot().careers.find(c => c.id === agent.id);
    assert.equal(career.appearances, 1);
    assert.equal(career.eliminations, agent.kills);
    assert.equal(career.wins, Number(final.winner === agent.id));
  }
  for (let i = 0; i < 19; i++) { runtime.step(); ledger.observe(runtime.snapshot()); }
  assert.equal(ledger.snapshot().recordedMatches, 1);
});

test('public snapshots and checkpoints are detached, deeply immutable and checksummed', () => {
  const ledger = new CompetitionLedger(), initial = start(1);
  const original = JSON.stringify(initial); ledger.observe(initial); completedFixture(ledger, 1);
  const a = ledger.snapshot(), b = ledger.snapshot(), c = ledger.checkpoint();
  assert.equal(JSON.stringify(initial), original);
  assert.notEqual(a, b); assert.notEqual(a.careers, b.careers);
  for (const value of [a, a.careers, a.careers[0], a.careers[0].placements, a.championship.standings, c, c.state.current]) assert.ok(Object.isFrozen(value));
  for (const value of [a, c]) { const { checksum: expected, ...payload } = value; assert.equal(checksum(payload), expected); }
  const untrusted = clone(c); untrusted.state.careers[0].wins = 999;
  assert.notEqual(ledger.snapshot().careers[0].wins, 999);
});

test('simultaneous eliminations share finishing positions, and a draw grants no match winner', () => {
  const ledger = new CompetitionLedger();
  const ticks = { sol: 110, nyx: 110, cove: 100, rivet: 100 };
  completedFixture(ledger, 1, 4, null, ticks);
  const s = ledger.snapshot(), match = s.recentMatches[0];
  assert.equal(match.winner, null);
  assert.deepEqual(Object.fromEntries(match.entries.map(e => [e.id, e.placement])), { cove: 3, nyx: 1, rivet: 3, sol: 1 });
  assert.ok(s.careers.every(c => c.wins === 0 && c.topThree === 1));
  assert.deepEqual(s.championship.standings.map(r => [r.id, r.rank, r.points]), [['nyx', 1, 6], ['sol', 1, 6], ['cove', 3, 1], ['rivet', 3, 1]]);
  assert.deepEqual(s.championship.championIds, [], 'leaders are not crowned before all six matches');
});

test('six scored matches close a championship with every tied points leader as champion', () => {
  const ledger = new CompetitionLedger(); let final;
  for (let i = 1; i <= 6; i++) final = completedFixture(ledger, i, 2, i % 2);
  const s = ledger.snapshot();
  assert.equal(s.championship.status, 'complete'); assert.equal(s.championship.matchesCompleted, 6);
  assert.equal(s.championship.matchNumber, 6); assert.equal(s.season.championshipsCompleted, 1);
  assert.deepEqual(s.championship.championIds, ['nyx', 'sol']);
  assert.deepEqual(s.championship.standings.map(r => [r.rank, r.points]), [[1, 30], [1, 30]]);
  assert.ok(s.careers.every(c => c.championships === 1 && c.appearances === 6 && c.wins === 3));
  for (let i = 0; i < 20; i++) ledger.observe(final);
  assert.deepEqual(ledger.snapshot(), s);
  ledger.observe(start(7));
  const next = ledger.snapshot();
  assert.equal(next.championship.id, 2); assert.equal(next.championship.matchesCompleted, 0);
  assert.ok(next.championship.standings.every(r => r.rank === null && r.points === 0));
  assert.equal(next.season.matchesCompleted, 6);
  assert.equal(next.recentChampionships[0].id, 1);
});

test('four championships form a season, preserve completed results in intermission and reset on the next match', () => {
  const ledger = new CompetitionLedger();
  for (let i = 1; i <= 24; i++) completedFixture(ledger, i, 2, 0);
  const s = ledger.snapshot();
  assert.equal(s.recordedMatches, 24); assert.equal(s.rankedMatches, 24);
  assert.equal(s.championship.id, 4); assert.equal(s.season.id, 1); assert.equal(s.season.status, 'complete');
  assert.equal(s.season.matchesCompleted, 24); assert.equal(s.season.championshipsCompleted, 4);
  assert.deepEqual(s.season.championIds, ['sol']); assert.equal(s.lastSeason.id, 1);
  assert.equal(s.careers.find(c => c.id === 'sol').seasons, 1);
  assert.equal(s.careers.find(c => c.id === 'sol').championships, 4);
  assert.equal(s.careers.find(c => c.id === 'sol').winStreak, 24);
  assert.deepEqual(CompetitionLedger.restore(ledger.checkpoint()).snapshot(), s);
  ledger.observe(start(25));
  const next = ledger.snapshot();
  assert.equal(next.season.id, 2); assert.equal(next.season.matchesCompleted, 0); assert.equal(next.championship.id, 5);
  assert.equal(next.lastSeason.id, 1); assert.ok(next.season.standings.every(r => r.rank === null));
  assert.deepEqual(CompetitionLedger.restore(ledger.checkpoint()).snapshot(), next);
});

test('attaching during intermission records only known career facts, never invented placements or championship points', () => {
  const ledger = new CompetitionLedger(), final = finish(19, 4, 0);
  ledger.observe(final); ledger.observe(final);
  const s = ledger.snapshot();
  assert.equal(s.recordedMatches, 1); assert.equal(s.rankedMatches, 0);
  assert.equal(s.observation.firstObservedMatchId, 19); assert.equal(s.observation.missingMatches, 0);
  assert.equal(s.observation.complete, false); assert.deepEqual(s.observation.issues, ['joined-mid-match']);
  assert.ok(s.recentMatches[0].entries.filter(e => e.id !== 'sol').every(e => e.placement === null));
  const winner = s.careers.find(c => c.id === 'sol');
  assert.equal(winner.wins, 1); assert.equal(winner.eliminations, 3); assert.equal(winner.topThree, 1);
  assert.ok(s.careers.filter(c => c.id !== 'sol').every(c => c.unplaced === 1 && c.topThree === 0));
  assert.equal(s.championship.matchesCompleted, 0);
  completedFixture(ledger, 20, 4);
  assert.equal(ledger.snapshot().rankedMatches, 1);
  assert.equal(ledger.snapshot().observation.complete, true);
  assert.deepEqual(CompetitionLedger.restore(ledger.checkpoint()).snapshot(), ledger.snapshot());
});

test('a truncated event window excludes the partial match from scoring and remains explicit after restore', () => {
  const ledger = new CompetitionLedger(); ledger.observe(start(1));
  const missed = Array.from({ length: 80 }, (_, i) => event(20 + i, 80, 'shot', 'sol', 'nyx'));
  ledger.observe(frame(1, 2, 'running', 80, missed));
  const finalEvents = [...missed.slice(2), event(100, 100, 'elimination', 'sol', 'nyx'), event(101, 100, 'result', 'sol')];
  const final = frame(1, 2, 'intermission', 100, finalEvents, 'sol'); ledger.observe(final);
  const s = ledger.snapshot();
  assert.deepEqual(s.observation.issues, ['event-gap']); assert.equal(s.recordedMatches, 1); assert.equal(s.rankedMatches, 0);
  assert.equal(s.careers.find(c => c.id === 'sol').wins, 1);
  assert.equal(s.careers.find(c => c.id === 'nyx').unplaced, 1);
  const restored = CompetitionLedger.restore(clone(ledger.checkpoint())); restored.observe(final);
  assert.deepEqual(restored.snapshot(), s);
});

test('missed and unfinished matches are disclosed, not invented or counted as defeats', () => {
  const ledger = new CompetitionLedger(); completedFixture(ledger, 3);
  ledger.observe(start(4)); ledger.observe(start(7));
  const s = ledger.snapshot();
  assert.equal(s.recordedMatches, 1); assert.equal(s.rankedMatches, 1);
  assert.equal(s.observation.unfinishedMatches, 1); assert.equal(s.observation.missingMatches, 2);
  assert.equal(s.careers.find(c => c.id === 'sol').winStreak, 0);
  assert.ok(s.careers.every(c => c.appearances === 1));
  assert.deepEqual(s.recentMatches.map(r => r.matchId), [3]);
  assert.deepEqual(CompetitionLedger.restore(ledger.checkpoint()).snapshot(), s);
});

test('restored ledgers require exact authority binding and cannot award a final twice', () => {
  const ledger = new CompetitionLedger(), final = completedFixture(ledger, 1);
  const restored = CompetitionLedger.restore(clone(ledger.checkpoint()));
  assert.throws(() => restored.observe(start(2)), /bind to its exact authority checkpoint/);
  assert.throws(() => restored.observe(hashed({ ...clone(final), countdown: 9 })), /bind to its exact authority checkpoint/);
  restored.observe(final); restored.observe(final);
  assert.deepEqual(restored.checkpoint(), ledger.checkpoint());
  completedFixture(restored, 2);
  assert.equal(restored.snapshot().recordedMatches, 2);
});

test('authority binding checks restored event cursor facts, not only a copied source checksum', () => {
  const ledger = new CompetitionLedger(), authority = start(1); ledger.observe(authority);
  const altered = corrupt(ledger.checkpoint(), c => { c.state.current.lastEventId++; });
  const restored = CompetitionLedger.restore(altered);
  assert.throws(() => restored.observe(authority), /bind/);
});

test('monotonic observation rejects stale ticks, rewritten finals and checksums without partial mutation', () => {
  const ledger = new CompetitionLedger(); ledger.observe(start(1));
  const running = frame(1, 2, 'running', 60, [event(1, 0, 'deployment'), event(2, 60, 'start')]); ledger.observe(running);
  const before = ledger.checkpoint();
  assert.throws(() => ledger.observe(start(1)), /backwards/); assert.deepEqual(ledger.checkpoint(), before);
  assert.throws(() => ledger.observe(hashed({ ...clone(running), agents: clone(running.agents).reverse() })), /checksum/);
  assert.deepEqual(ledger.checkpoint(), before);
  const brokenHash = clone(running); brokenHash.checksum = '00000000';
  assert.throws(() => ledger.observe(brokenHash), /checksum/);
  const final = finish(1); ledger.observe(final); const closed = ledger.checkpoint();
  assert.throws(() => ledger.observe(finish(1, 2, 1)), /Conflicting|moved backwards|changed/);
  assert.deepEqual(ledger.checkpoint(), closed);
  ledger.observe(start(2)); const newer = ledger.checkpoint();
  assert.throws(() => ledger.observe(final), /backwards/); assert.deepEqual(ledger.checkpoint(), newer);
});

test('careers preserve identity across variable populations while current championship rankings include only scored appearances', () => {
  const ledger = new CompetitionLedger(); completedFixture(ledger, 1, 2);
  completedFixture(ledger, 2, 3, 2);
  assert.equal(ledger.snapshot().careers.length, 3);
  assert.equal(ledger.snapshot().careers.find(c => c.id === 'cove').appearances, 1);
  assert.deepEqual(CompetitionLedger.restore(ledger.checkpoint()).snapshot(), ledger.snapshot());
  const changed = clone(start(3, 3)); changed.agents[0].name = 'RENAMED COMPETITOR';
  const before = ledger.checkpoint();
  assert.throws(() => ledger.observe(hashed(changed)), /identity changed/); assert.deepEqual(ledger.checkpoint(), before);
});

test('retained histories and head-to-head pairs stay bounded while lifetime facts accumulate', () => {
  const ledger = new CompetitionLedger();
  for (let matchId = 1; matchId <= 72; matchId++) completedFixture(ledger, matchId, 12, (matchId - 1) % 12);
  const s = ledger.snapshot();
  assert.equal(s.recordedMatches, 72); assert.equal(s.rankedMatches, 72); assert.equal(s.recentMatches.length, 24);
  assert.equal(s.recentChampionships.length, 4); assert.equal(s.careers.length, 12); assert.equal(s.rivalries.length, 66);
  assert.deepEqual(s.recentMatches.map(r => r.matchId), Array.from({ length: 24 }, (_, i) => 49 + i));
  assert.ok(s.careers.every(c => c.appearances === 72 && c.wins === 6 && c.eliminations === 66));
  assert.ok(s.rivalries.every(r => r.aEliminatedB === 6 && r.bEliminatedA === 6));
  assert.deepEqual(CompetitionLedger.restore(ledger.checkpoint()).snapshot(), s);
  assert.ok(JSON.stringify(ledger.checkpoint()).length < 120000, 'checkpoint storage has a fixed small history budget');
});

test('rehashing corrupt checkpoints cannot bypass schema, chronology, continuity, standings or career invariants', () => {
  const ledger = new CompetitionLedger();
  for (let i = 1; i <= 6; i++) completedFixture(ledger, i);
  const saved = ledger.checkpoint();
  const mutations = [
    c => { c.version = 'invented'; },
    c => { c.extra = 1; }, c => { c.state.extra = 1; }, c => { c.observation.extra = 1; },
    c => { c.state.careers[0].extra = 1; },
    c => { c.state.careers[0].name = 'x'.repeat(1_000_000); },
    c => { c.state.careers[0].placements = Array(1000).fill(0); },
    c => { c.state.careers[0].appearances = -1; },
    c => { c.state.careers[0].topThree = 0; },
    c => { c.state.careers[0].winStreak = 99; },
    c => { c.state.careers[0].eliminations = Infinity; },
    c => { c.state.recordedMatches = 7; },
    c => { c.state.rankedMatches = 5; },
    c => { c.state.current.awarded = false; },
    c => { c.state.current.lastEventId = 1; },
    c => { c.state.current.agents[0].alive = true; },
    c => { c.state.current.agents[0].extra = true; },
    c => { c.state.recentMatches[0].entries[0].placement = 1; },
    c => { c.state.recentMatches[0].complete = false; },
    c => { c.state.recentMatches[0].entries[0].extra = true; },
    c => { c.state.recentMatches[0].eliminations[0].actor = 'unknown'; },
    c => { c.state.recentMatches[0].eliminations.push(clone(c.state.recentMatches[0].eliminations[0])); },
    c => { c.state.recentChampionships[0].standings[0].points++; },
    c => { c.state.recentChampionships[0].championIds = ['nyx']; },
    c => { c.state.seasonChampionships = []; },
    c => { c.state.rivalries[0].aEliminatedB = 500; },
    c => { c.state.rivalries[0].lastKiller = 'unknown'; },
    c => { c.observation.checksum = '00000000'; },
  ];
  for (const [index, mutate] of mutations.entries()) {
    assert.throws(() => CompetitionLedger.restore(corrupt(saved, mutate)), undefined, `mutation ${index} was accepted`);
  }
  const checksumOnly = clone(saved); checksumOnly.checksum = '00000000';
  assert.throws(() => CompetitionLedger.restore(checksumOnly), /checksum mismatch/);
  for (const invalid of [null, [], undefined, { ...saved, toJSON() { return saved; } }, Object.create(saved)]) assert.throws(() => CompetitionLedger.restore(invalid));
  const accessor = clone(saved); Object.defineProperty(accessor.state, 'recordedMatches', { get() { throw Error('getter must not run'); }, enumerable: true });
  assert.throws(() => CompetitionLedger.restore(accessor), /accessors/);
  assert.deepEqual(ledger.checkpoint(), saved);
});

test('real authority and ledger remain deterministic across mid-match and intermission recovery', () => {
  const authority = new BattleRoyaleRuntime('competition-real-recovery', { agentCount: 4, matchTicks: 200, intermissionTicks: 20 });
  const ledger = new CompetitionLedger(); ledger.observe(authority.snapshot());
  let resumedAuthority = BattleRoyaleRuntime.restore(authority.checkpoint());
  let resumedLedger = CompetitionLedger.restore(ledger.checkpoint()); resumedLedger.observe(resumedAuthority.snapshot());
  for (let i = 0; i < 1900; i++) {
    authority.step(); resumedAuthority.step(); const a = authority.snapshot(), b = resumedAuthority.snapshot();
    ledger.observe(a); resumedLedger.observe(b);
    if (i % 3 === 0) resumedLedger.observe(b);
    if (i === 91 || i === 259 || i === 788 || i === 1679) {
      resumedAuthority = BattleRoyaleRuntime.restore(clone(resumedAuthority.checkpoint()));
      resumedLedger = CompetitionLedger.restore(clone(resumedLedger.checkpoint())); resumedLedger.observe(resumedAuthority.snapshot());
    }
  }
  assert.ok(ledger.snapshot().recordedMatches >= 6);
  assert.deepEqual(resumedAuthority.checkpoint(), authority.checkpoint());
  assert.deepEqual(resumedLedger.checkpoint(), ledger.checkpoint());
  assert.equal(ledger.snapshot().observation.matchId, authority.snapshot().matchId);
  assert.equal(ledger.snapshot().observation.tick, authority.snapshot().tick);
  assert.equal(ledger.snapshot().observation.checksum, authority.snapshot().checksum);
});

test('empty ledgers round-trip without binding or fabricated statistics', () => {
  const ledger = new CompetitionLedger(), restored = CompetitionLedger.restore(clone(ledger.checkpoint()));
  assert.deepEqual(restored.snapshot(), ledger.snapshot());
  assert.equal(restored.snapshot().observation.matchId, null); assert.deepEqual(restored.snapshot().careers, []);
  restored.observe(start(31)); assert.equal(restored.snapshot().observation.firstObservedMatchId, 31);
});

test('real retained results exactly reconcile career facts instead of accepting inflated historical kills', () => {
  const { runtime, ledger } = realHistory('critic-genuine-restore', 3, 1);
  const altered = corrupt(ledger.checkpoint(), c => { c.state.careers[0].eliminations++; });
  assert.throws(() => {
    const restored = CompetitionLedger.restore(altered); restored.observe(runtime.snapshot());
  }, /Career|career/);
});

test('intermission displays the just-completed scored round and the next countdown advances it', () => {
  const { runtime, ledger } = realHistory('critic-genuine-restore', 3, 1);
  assert.equal(ledger.snapshot().championship.matchNumber, 1);
  while (runtime.snapshot().matchId === 1) { runtime.step(); ledger.observe(runtime.snapshot()); }
  assert.equal(ledger.snapshot().championship.matchNumber, 2);
});

test('completed archives reconcile to real scored rounds after a championship rolls over', () => {
  const { runtime, ledger } = realHistory('critic-archive-restore', 4, 6);
  while (runtime.snapshot().matchId === 6) { runtime.step(); ledger.observe(runtime.snapshot()); }
  const saved = ledger.checkpoint();
  for (const mutate of [
    c => {
      for (const archive of [c.state.recentChampionships[0], c.state.seasonChampionships[0]]) archive.matchIds = [1001, 1002, 1003, 1004, 1005, 1006];
    },
    c => {
      for (const archive of [c.state.recentChampionships[0], c.state.seasonChampionships[0]]) {
        archive.standings[0].eliminations++; archive.standings[0].points++;
        archive.standings.forEach((row, i) => { row.rank = i === 0 ? 1 : 2; });
        archive.championIds = [archive.standings[0].id];
      }
    },
  ]) assert.throws(() => { const restored = CompetitionLedger.restore(corrupt(saved, mutate)); restored.observe(runtime.snapshot()); });
  const restored = CompetitionLedger.restore(saved); restored.observe(runtime.snapshot());
  assert.deepEqual(restored.snapshot(), ledger.snapshot());
});

test('observed rivalry pairs and their latest encounters cannot disappear from a retained history', () => {
  const ledger = new CompetitionLedger();
  for (let i = 1; i <= 3; i++) completedFixture(ledger, i, 3, 0);
  const saved = ledger.checkpoint(); assert.equal(saved.state.rivalries.length, 2);
  for (const mutate of [
    c => { c.state.rivalries = []; },
    c => { c.state.rivalries.pop(); },
    c => { c.state.rivalries[0].lastMatchId = 1; },
  ]) assert.throws(() => CompetitionLedger.restore(corrupt(saved, mutate)));
});

test('partial recovery must retain every elimination visible in its exact real authority frame', () => {
  const { runtime } = realHistory('critic-genuine-restore', 3, 1), final = runtime.snapshot();
  assert.ok(final.events.some(e => e.kind === 'elimination'));
  const partial = new CompetitionLedger(); partial.observe(final);
  const erased = corrupt(partial.checkpoint(), c => {
    c.state.current.eliminations = []; c.state.recentMatches[0].eliminations = []; c.state.rivalries = [];
  });
  assert.throws(() => { const restored = CompetitionLedger.restore(erased); restored.observe(final); }, /bind|evidence|Rivalry|rivalry/);
});

test('historical archive validation permits a genuinely new roster member after the previous championship', () => {
  const ledger = new CompetitionLedger();
  for (let i = 1; i <= 6; i++) completedFixture(ledger, i, 2, i % 2);
  ledger.observe(start(7, 3));
  const saved = ledger.checkpoint();
  assert.equal(saved.state.recentChampionships[0].standings.length, 2);
  assert.equal(saved.state.careers.length, 3);
  const restored = CompetitionLedger.restore(saved); restored.observe(start(7, 3));
  assert.deepEqual(restored.checkpoint(), saved);
});

test('streak reconstruction respects skipped results and absence from a smaller roster', () => {
  const ledger = new CompetitionLedger();
  completedFixture(ledger, 1, 3, 2); completedFixture(ledger, 2, 2, 0); completedFixture(ledger, 3, 3, 2);
  let cove = ledger.snapshot().careers.find(c => c.id === 'cove');
  assert.equal(cove.winStreak, 2); assert.equal(cove.bestWinStreak, 2);
  ledger.observe(start(4, 3)); completedFixture(ledger, 5, 3, 2);
  cove = ledger.snapshot().careers.find(c => c.id === 'cove');
  assert.equal(cove.winStreak, 1); assert.equal(cove.bestWinStreak, 2);
  assert.deepEqual(CompetitionLedger.restore(ledger.checkpoint()).snapshot(), ledger.snapshot());
  assert.throws(() => CompetitionLedger.restore(corrupt(ledger.checkpoint(), c => {
    const career = c.state.careers.find(r => r.id === 'cove'); career.winStreak = 3; career.bestWinStreak = 3;
  })));
});
