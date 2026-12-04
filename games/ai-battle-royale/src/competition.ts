import type { RoyaleSnapshot } from './runtime';
import { checksum, stableSerialize } from '../../../packages/replay/src/index';

const VERSION = 'last-light-competition-1';
const ROSTER_LIMIT = 12, MATCH_HISTORY = 24, CHAMPIONSHIP_HISTORY = 4;
const MATCHES_PER_CHAMPIONSHIP = 6, CHAMPIONSHIPS_PER_SEASON = 4;
const PLACEMENT_POINTS = [6, 3, 1] as const;
type Phase = RoyaleSnapshot['phase'];
type CoverageIssue = 'joined-mid-match' | 'event-gap';

interface Identity { id: string; name: string; archetype: string; color: string }
export interface CompetitorCareer extends Identity {
  appearances: number; wins: number; eliminations: number; topThree: number;
  /** Index 0 is first place. Same-tick eliminations share their actual finishing rank. */
  placements: number[]; unplaced: number;
  /** Consecutive observed appearances won; an unobserved result resets the chain. */
  winStreak: number; bestWinStreak: number; championships: number; seasons: number;
}
export interface CompetitionStanding {
  id: string; name: string; rank: number | null; points: number; placementPoints: number;
  eliminations: number; wins: number; appearances: number;
}
interface Elimination { id: number; tick: number; actor: string | null; target: string }
interface MatchEntry { id: string; placement: number | null; kills: number }
export interface CompetitionMatch {
  matchId: number; tick: number; winner: string | null; complete: boolean;
  issues: CoverageIssue[]; entries: MatchEntry[]; eliminations: Elimination[];
}
export interface ChampionshipResult {
  id: number; seasonId: number; matchIds: number[];
  standings: CompetitionStanding[]; championIds: string[];
}
export interface SeasonResult {
  id: number; championshipIds: number[]; standings: CompetitionStanding[]; championIds: string[];
}
export interface Rivalry {
  a: string; b: string; aEliminatedB: number; bEliminatedA: number;
  lastMatchId: number; lastTick: number; lastKiller: string;
}
export interface CompetitionObservation {
  matchId: number | null; tick: number | null; checksum: string | null; complete: boolean;
  issues: CoverageIssue[]; firstObservedMatchId: number | null;
  missingMatches: number; unfinishedMatches: number;
}
export interface CompetitionSnapshot {
  schemaVersion: 1; recordedMatches: number; rankedMatches: number;
  scoring: { elimination: 1; placements: readonly [6, 3, 1]; matchesPerChampionship: 6; championshipsPerSeason: 4 };
  observation: CompetitionObservation; careers: CompetitorCareer[];
  championship: {
    id: number; seasonId: number; matchNumber: number; matchesCompleted: number;
    status: 'active' | 'complete'; standings: CompetitionStanding[]; championIds: string[];
  };
  season: {
    id: number; championshipNumber: number; championshipsCompleted: number; matchesCompleted: number;
    status: 'active' | 'complete'; standings: CompetitionStanding[]; championIds: string[];
  };
  recentMatches: CompetitionMatch[]; recentChampionships: ChampionshipResult[];
  lastSeason: SeasonResult | null; rivalries: Rivalry[]; checksum: string;
}
interface ObservedAgent { id: string; alive: boolean; kills: number }
interface ActiveMatch {
  matchId: number; tick: number; checksum: string; phase: Phase; winner: string | null;
  complete: boolean; issues: CoverageIssue[]; agents: ObservedAgent[];
  eliminations: Elimination[]; lastEventId: number; awarded: boolean;
}
interface LedgerState {
  recordedMatches: number; rankedMatches: number; firstObservedMatchId: number | null;
  missingMatches: number; unfinishedMatches: number; careers: CompetitorCareer[];
  current: ActiveMatch | null; recentMatches: CompetitionMatch[];
  recentChampionships: ChampionshipResult[]; championship: { id: number; rounds: CompetitionMatch[] };
  seasonChampionships: ChampionshipResult[]; lastSeason: SeasonResult | null; rivalries: Rivalry[];
}
export interface CompetitionCheckpoint {
  schemaVersion: 1; version: string; observation: CompetitionObservation; state: LedgerState; checksum: string;
}
interface Frame {
  matchId: number; tick: number; checksum: string; phase: Phase; winner: string | null;
  agents: (Identity & ObservedAgent)[];
  events: { id: number; tick: number; kind: string; actor: string | null; target: string | null }[];
}

function fail(message: string): never { throw new Error(message); }
function assert(ok: unknown, message: string): asserts ok { if (!ok) fail(message); }
function integer(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): asserts value is number {
  assert(typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max, 'Invalid bounded integer');
}
function add(a: number, b: number): number { const n = a + b; integer(n); return n; }
function sum(values: number[]): number { return values.reduce(add, 0); }
function copy<T>(value: T): T { return JSON.parse(JSON.stringify(value)) as T; }
function freeze<T>(value: T): T {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
}
function same(a: unknown, b: unknown): boolean { return stableSerialize(a) === stableSerialize(b); }
function order(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0; }
function id(value: unknown): asserts value is string {
  assert(typeof value === 'string' && /^[a-z][a-z0-9_-]{0,31}$/.test(value), 'Invalid competitor identity');
}
function text(value: unknown, max: number): asserts value is string {
  assert(typeof value === 'string' && value.length > 0 && value.length <= max && !/[\u0000-\u001f]/.test(value), 'Invalid bounded text');
}
function hash(value: unknown): asserts value is string { assert(typeof value === 'string' && /^[0-9a-f]{8}$/.test(value), 'Invalid checksum'); }
function identity(value: Identity): void {
  id(value.id); text(value.name, 80); text(value.archetype, 32);
  assert(typeof value.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.color), 'Invalid competitor color');
}
function issueList(issues: CoverageIssue[], complete: boolean): void {
  assert(Array.isArray(issues) && issues.length <= 2 && new Set(issues).size === issues.length &&
    issues.every(i => i === 'joined-mid-match' || i === 'event-gap') && complete === (issues.length === 0), 'Invalid observation coverage');
}
function markPartial(current: ActiveMatch, issue: CoverageIssue): void {
  current.complete = false;
  if (!current.issues.includes(issue)) current.issues.push(issue);
}
function points(placement: number | null): number { return placement !== null && placement <= 3 ? PLACEMENT_POINTS[placement - 1] : 0; }
function seasonId(championshipId: number): number { return Math.floor((championshipId - 1) / CHAMPIONSHIPS_PER_SEASON) + 1; }
function newCareer(agent: Identity): CompetitorCareer {
  return { id: agent.id, name: agent.name, archetype: agent.archetype, color: agent.color,
    appearances: 0, wins: 0, eliminations: 0, topThree: 0, placements: Array(ROSTER_LIMIT).fill(0),
    unplaced: 0, winStreak: 0, bestWinStreak: 0, championships: 0, seasons: 0 };
}
function emptyStanding(career: Identity): CompetitionStanding {
  return { id: career.id, name: career.name, rank: null, points: 0, placementPoints: 0, eliminations: 0, wins: 0, appearances: 0 };
}
function rank(rows: CompetitionStanding[]): CompetitionStanding[] {
  rows.sort((a, b) => Number(b.appearances > 0) - Number(a.appearances > 0) || b.points - a.points || order(a.id, b.id));
  let previousPoints: number | null = null, previousRank = 0;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row.appearances) { row.rank = null; continue; }
    if (row.points !== previousPoints) previousRank = i + 1;
    row.rank = previousRank; previousPoints = row.points;
  }
  return rows;
}
function standings(careers: CompetitorCareer[], rounds: CompetitionMatch[]): CompetitionStanding[] {
  const rows = careers.map(emptyStanding), byId = new Map(rows.map(r => [r.id, r]));
  for (const round of rounds) for (const entry of round.entries) {
    const row = byId.get(entry.id)!;
    row.appearances++; row.eliminations += entry.kills; row.placementPoints += points(entry.placement);
    row.wins += Number(round.winner === entry.id); row.points = row.placementPoints + row.eliminations;
  }
  return rank(rows);
}
function mergeStandings(careers: CompetitorCareer[], groups: CompetitionStanding[][]): CompetitionStanding[] {
  const rows = careers.map(emptyStanding), byId = new Map(rows.map(r => [r.id, r]));
  for (const group of groups) for (const entry of group) {
    const row = byId.get(entry.id)!;
    for (const field of ['appearances', 'eliminations', 'placementPoints', 'wins', 'points'] as const) row[field] = add(row[field], entry[field]);
  }
  return rank(rows);
}
function champions(rows: CompetitionStanding[]): string[] { return rows.filter(r => r.rank === 1).map(r => r.id).sort(order); }
function seasonStandings(state: LedgerState): CompetitionStanding[] {
  const groups = state.seasonChampionships.map(c => c.standings);
  // The sixth round is already included in the completed championship, exactly once.
  if (state.championship.rounds.length < MATCHES_PER_CHAMPIONSHIP) groups.push(standings(state.careers, state.championship.rounds));
  return mergeStandings(state.careers, groups);
}
function observation(state: LedgerState): CompetitionObservation {
  const current = state.current;
  return { matchId: current?.matchId ?? null, tick: current?.tick ?? null, checksum: current?.checksum ?? null,
    complete: current?.complete ?? false, issues: current?.issues ?? [], firstObservedMatchId: state.firstObservedMatchId,
    missingMatches: state.missingMatches, unfinishedMatches: state.unfinishedMatches };
}
function observedAgents(frame: Frame): ObservedAgent[] { return frame.agents.map(a => ({ id: a.id, alive: a.alive, kills: a.kills })); }
function result(current: ActiveMatch): CompetitionMatch {
  const entries = current.agents.map(a => {
    const death = current.eliminations.find(e => e.target === a.id);
    // A partial attachment knows the winner, but does not guess other finishing positions.
    const placement = a.id === current.winner ? 1 : current.complete && death
      ? 1 + Number(current.winner !== null) + current.eliminations.filter(e => e.tick > death.tick).length : null;
    return { id: a.id, placement, kills: a.kills };
  });
  return { matchId: current.matchId, tick: current.tick, winner: current.winner, complete: current.complete,
    issues: [...current.issues], entries, eliminations: copy(current.eliminations) };
}

/** Validate the immutable authority frame; no presentation or audience data enters standings. */
function readFrame(input: RoyaleSnapshot): Frame {
  assert(input && typeof input === 'object' && input.schemaVersion === 1, 'Invalid authority snapshot');
  integer(input.matchId, 1); integer(input.tick); hash(input.checksum);
  assert(['countdown', 'running', 'intermission'].includes(input.phase), 'Invalid match phase');
  assert(Array.isArray(input.agents) && input.agents.length >= 2 && input.agents.length <= ROSTER_LIMIT, 'Invalid roster size');
  const agents = input.agents.map(a => {
    identity(a); integer(a.kills, 0, input.agents.length - 1); assert(typeof a.alive === 'boolean', 'Invalid life state');
    return { id: a.id, name: a.name, archetype: a.archetype, color: a.color, alive: a.alive, kills: a.kills };
  }).sort((a, b) => order(a.id, b.id));
  const ids = new Set(agents.map(a => a.id));
  assert(ids.size === agents.length, 'Duplicate competitor');
  const alive = agents.filter(a => a.alive);
  assert(input.remaining === alive.length, 'Remaining count mismatch');
  assert(sum(agents.map(a => a.kills)) <= agents.length - alive.length, 'Elimination count exceeds deaths');
  assert(input.phase === 'intermission'
    ? alive.length <= 1 && input.winner === (alive[0]?.id ?? null)
    : alive.length >= 2 && input.winner === null, 'Result contradicts surviving competitors');
  if (input.phase === 'countdown') assert(agents.every(a => a.alive && a.kills === 0), 'Invalid countdown competitors');
  assert(Array.isArray(input.events) && input.events.length > 0 && input.events.length <= 80, 'Invalid event window');
  let previousId = 0, previousTick = 0;
  const events = input.events.map((e, index) => {
    integer(e.id, 1); integer(e.tick, 0, input.tick); text(e.kind, 32);
    assert(index === 0 || e.id === previousId + 1, 'Event sequence is not contiguous');
    assert(e.tick >= previousTick, 'Event time moved backwards'); previousId = e.id; previousTick = e.tick;
    assert((e.actor === null || ids.has(e.actor)) && (e.target === null || ids.has(e.target)), 'Event references unknown competitor');
    if (e.kind === 'elimination') assert(e.target !== null && e.actor !== e.target && input.phase !== 'countdown', 'Invalid elimination event');
    return { id: e.id, tick: e.tick, kind: e.kind, actor: e.actor, target: e.target };
  });
  const finals = events.filter(e => e.kind === 'result');
  assert(input.phase === 'intermission'
    ? finals.length === 1 && finals[0].tick === input.tick && finals[0].actor === input.winner && finals[0].target === null
    : finals.length === 0, 'Missing or conflicting authoritative result');
  const { checksum: sourceHash, ...payload } = input;
  assert(checksum(payload) === sourceHash, 'Authority snapshot checksum mismatch');
  return { matchId: input.matchId, tick: input.tick, checksum: sourceHash, phase: input.phase, winner: input.winner, agents, events };
}

/**
 * Bounded, deterministic observer. This class has no authority, RNG, clock, storage or combat hooks.
 * Careers count the known facts of every observed final. Only matches observed without an event
 * gap score in six-match championships; four championships form a 24-scored-match season.
 * Missing history is labelled, never reconstructed as invented results. Draws award no match win.
 */
export class CompetitionLedger {
  private state: LedgerState = { recordedMatches: 0, rankedMatches: 0, firstObservedMatchId: null,
    missingMatches: 0, unfinishedMatches: 0, careers: [], current: null, recentMatches: [], recentChampionships: [],
    championship: { id: 1, rounds: [] }, seasonChampionships: [], lastSeason: null, rivalries: [] };
  private requiresBinding = false;

  observe(snapshot: RoyaleSnapshot): void {
    const frame = readFrame(snapshot), previous = this.state.current;
    if (this.requiresBinding) {
      assert(previous && frame.matchId === previous.matchId && frame.tick === previous.tick && frame.checksum === previous.checksum,
        'Restored competition must bind to its exact authority checkpoint before advancing');
      assert(frame.phase === previous.phase && frame.winner === previous.winner && same(observedAgents(frame), previous.agents) &&
        frame.events.at(-1)!.id === previous.lastEventId && frame.agents.every(a => {
          const career = this.state.careers.find(c => c.id === a.id);
          return career && career.name === a.name && career.archetype === a.archetype && career.color === a.color;
        }), 'Restored competition facts do not bind to the authority frame');
      for (const event of frame.events) if (event.kind === 'elimination') {
        const known = previous.eliminations.find(e => e.id === event.id);
        // Even a late attachment consumed every elimination in its visible authority window.
        assert(known && same(known, { id: event.id, tick: event.tick, actor: event.actor, target: event.target }),
          'Restored elimination history does not bind to the authority frame');
      }
      this.requiresBinding = false; return;
    }
    if (previous) {
      assert(frame.matchId >= previous.matchId, 'Match observation moved backwards');
      if (frame.matchId === previous.matchId) {
        assert(frame.tick >= previous.tick, 'Match tick moved backwards');
        assert(frame.agents.length === previous.agents.length && frame.agents.every((a, i) => a.id === previous.agents[i].id), 'Roster changed within a match');
        const phases: Phase[] = ['countdown', 'running', 'intermission'];
        assert(phases.indexOf(frame.phase) >= phases.indexOf(previous.phase), 'Match phase moved backwards');
        if (frame.tick === previous.tick) {
          assert(frame.phase === previous.phase && same(observedAgents(frame), previous.agents) && frame.winner === previous.winner &&
            frame.events.at(-1)!.id === previous.lastEventId, 'Conflicting observation at the same tick');
          assert(frame.phase === 'intermission' || frame.checksum === previous.checksum, 'Conflicting authority checksum at the same tick');
        }
        if (previous.awarded) assert(frame.phase === 'intermission' && frame.tick === previous.tick &&
          frame.winner === previous.winner && same(observedAgents(frame), previous.agents), 'Final match result changed');
        for (const a of frame.agents) {
          const before = previous.agents.find(b => b.id === a.id)!;
          assert(a.kills >= before.kills && (before.alive || !a.alive), 'Match facts moved backwards');
        }
      }
    }
    for (const a of frame.agents) {
      const existing = this.state.careers.find(c => c.id === a.id);
      if (existing) assert(existing.name === a.name && existing.archetype === a.archetype && existing.color === a.color, 'Competitor identity changed');
    }
    const boundary = !previous || previous.matchId !== frame.matchId;
    const willAward = frame.phase === 'intermission' && (boundary || !previous?.awarded);
    // The common tick copies only the bounded active match. Histories are copied at boundaries.
    const next = boundary || willAward ? copy(this.state) : { ...this.state, current: copy(previous!) };
    if (boundary) {
      if (previous) {
        const missing = frame.matchId - previous.matchId - 1;
        next.missingMatches = add(next.missingMatches, missing);
        if (!previous.awarded) next.unfinishedMatches = add(next.unfinishedMatches, 1);
        if (missing > 0 || !previous.awarded) for (const career of next.careers) career.winStreak = 0;
      } else next.firstObservedMatchId = frame.matchId;
      for (const a of frame.agents) if (!next.careers.some(c => c.id === a.id)) next.careers.push(newCareer(a));
      assert(next.careers.length <= ROSTER_LIMIT, 'Persistent roster capacity exceeded');
      next.careers.sort((a, b) => order(a.id, b.id));
      if (next.championship.rounds.length === MATCHES_PER_CHAMPIONSHIP) {
        const oldSeason = seasonId(next.championship.id);
        next.championship = { id: add(next.championship.id, 1), rounds: [] };
        if (seasonId(next.championship.id) !== oldSeason) next.seasonChampionships = [];
      }
      next.current = { matchId: frame.matchId, tick: frame.tick, checksum: frame.checksum, phase: frame.phase,
        winner: frame.winner, complete: true, issues: [], agents: [], eliminations: [], lastEventId: 0, awarded: false };
      if (frame.phase !== 'countdown') markPartial(next.current, 'joined-mid-match');
    }
    const current = next.current!;
    assert(frame.events.at(-1)!.id >= current.lastEventId, 'Event cursor moved backwards');
    if (frame.events[0].id > current.lastEventId + 1) markPartial(current, 'event-gap');
    for (const event of frame.events) {
      if (event.kind !== 'elimination') continue;
      const known = current.eliminations.find(e => e.id === event.id);
      if (event.id <= current.lastEventId) {
        if (known) assert(same(known, { id: event.id, tick: event.tick, actor: event.actor, target: event.target }), 'Consumed elimination changed');
        continue;
      }
      assert(!current.eliminations.some(e => e.target === event.target), 'Competitor eliminated twice');
      current.eliminations.push({ id: event.id, tick: event.tick, actor: event.actor, target: event.target! });
    }
    current.lastEventId = frame.events.at(-1)!.id;
    current.tick = frame.tick; current.checksum = frame.checksum; current.phase = frame.phase; current.winner = frame.winner;
    current.agents = observedAgents(frame);
    for (const agent of current.agents) {
      const eliminated = current.eliminations.some(e => e.target === agent.id);
      const credited = current.eliminations.filter(e => e.actor === agent.id).length;
      assert(!agent.alive || !eliminated, 'Elimination contradicts living competitor');
      assert(current.complete ? eliminated === !agent.alive && credited === agent.kills : credited <= agent.kills, 'Elimination evidence does not match match facts');
    }
    if (willAward) this.record(next, result(current));
    this.state = next;
  }

  private record(state: LedgerState, completed: CompetitionMatch): void {
    state.recordedMatches = add(state.recordedMatches, 1);
    for (const entry of completed.entries) {
      const career = state.careers.find(c => c.id === entry.id)!;
      career.appearances = add(career.appearances, 1); career.eliminations = add(career.eliminations, entry.kills);
      if (entry.placement === null) career.unplaced = add(career.unplaced, 1);
      else {
        career.placements[entry.placement - 1] = add(career.placements[entry.placement - 1], 1);
        if (entry.placement <= 3) career.topThree = add(career.topThree, 1);
      }
      if (completed.winner === entry.id) {
        career.wins = add(career.wins, 1); career.winStreak = add(career.winStreak, 1);
        career.bestWinStreak = Math.max(career.bestWinStreak, career.winStreak);
      } else career.winStreak = 0;
    }
    for (const event of completed.eliminations) if (event.actor !== null) {
      const [a, b] = [event.actor, event.target].sort(order);
      let pair = state.rivalries.find(r => r.a === a && r.b === b);
      if (!pair) {
        pair = { a, b, aEliminatedB: 0, bEliminatedA: 0, lastMatchId: completed.matchId, lastTick: event.tick, lastKiller: event.actor };
        state.rivalries.push(pair);
      }
      if (event.actor === a) pair.aEliminatedB = add(pair.aEliminatedB, 1); else pair.bEliminatedA = add(pair.bEliminatedA, 1);
      pair.lastMatchId = completed.matchId; pair.lastTick = event.tick; pair.lastKiller = event.actor;
    }
    state.rivalries.sort((a, b) => order(a.a, b.a) || order(a.b, b.b));
    state.recentMatches.push(completed);
    if (state.recentMatches.length > MATCH_HISTORY) state.recentMatches.shift();
    if (completed.complete) {
      state.rankedMatches = add(state.rankedMatches, 1); state.championship.rounds.push(copy(completed));
      if (state.championship.rounds.length === MATCHES_PER_CHAMPIONSHIP) {
        const rows = standings(state.careers, state.championship.rounds);
        const championship: ChampionshipResult = { id: state.championship.id, seasonId: seasonId(state.championship.id),
          matchIds: state.championship.rounds.map(r => r.matchId), standings: rows, championIds: champions(rows) };
        for (const career of state.careers) if (championship.championIds.includes(career.id)) career.championships = add(career.championships, 1);
        state.recentChampionships.push(championship);
        if (state.recentChampionships.length > CHAMPIONSHIP_HISTORY) state.recentChampionships.shift();
        state.seasonChampionships.push(copy(championship));
        if (state.seasonChampionships.length === CHAMPIONSHIPS_PER_SEASON) {
          const seasonRows = seasonStandings(state);
          state.lastSeason = { id: championship.seasonId, championshipIds: state.seasonChampionships.map(c => c.id),
            standings: seasonRows, championIds: champions(seasonRows) };
          for (const career of state.careers) if (state.lastSeason.championIds.includes(career.id)) career.seasons = add(career.seasons, 1);
        }
      }
    }
    state.current!.awarded = true;
  }

  snapshot(): CompetitionSnapshot {
    const state = this.state, current = state.championship, complete = current.rounds.length === MATCHES_PER_CHAMPIONSHIP;
    const currentSeason = seasonId(current.id), rows = standings(state.careers, current.rounds), seasonRows = seasonStandings(state);
    const seasonComplete = state.seasonChampionships.length === CHAMPIONSHIPS_PER_SEASON;
    const completedRoundOnScreen = state.current?.awarded && state.current.complete;
    const payload = { schemaVersion: 1 as const, recordedMatches: state.recordedMatches, rankedMatches: state.rankedMatches,
      scoring: { elimination: 1 as const, placements: PLACEMENT_POINTS, matchesPerChampionship: 6 as const, championshipsPerSeason: 4 as const },
      observation: observation(state), careers: state.careers,
      championship: { id: current.id, seasonId: currentSeason, matchNumber: Math.min(MATCHES_PER_CHAMPIONSHIP, current.rounds.length + Number(!completedRoundOnScreen)),
        matchesCompleted: current.rounds.length, status: complete ? 'complete' as const : 'active' as const, standings: rows, championIds: complete ? champions(rows) : [] },
      season: { id: currentSeason, championshipNumber: (current.id - 1) % CHAMPIONSHIPS_PER_SEASON + 1,
        championshipsCompleted: state.seasonChampionships.length,
        matchesCompleted: state.seasonChampionships.length * MATCHES_PER_CHAMPIONSHIP + (complete ? 0 : current.rounds.length),
        status: seasonComplete ? 'complete' as const : 'active' as const, standings: seasonRows, championIds: seasonComplete ? champions(seasonRows) : [] },
      recentMatches: state.recentMatches, recentChampionships: state.recentChampionships, lastSeason: state.lastSeason, rivalries: state.rivalries };
    return freeze(copy({ ...payload, checksum: checksum(payload) }));
  }

  checkpoint(): CompetitionCheckpoint {
    const payload = { schemaVersion: 1 as const, version: VERSION, observation: observation(this.state), state: this.state };
    return freeze(copy({ ...payload, checksum: checksum(payload) }));
  }

  /** Restore is paired: the first observe must be the same authority frame as the checkpoint. */
  static restore(input: unknown): CompetitionLedger {
    try {
      validateCheckpoint(input);
      const saved = input as CompetitionCheckpoint, ledger = new CompetitionLedger();
      ledger.state = copy(saved.state); ledger.requiresBinding = saved.state.current !== null;
      return ledger;
    } catch (error) { throw new Error(`Competition ledger restore rejected: ${error instanceof Error ? error.message : String(error)}`); }
  }
}

/** Reject oversized/non-JSON/accessor/prototype data before canonicalizing or cloning it. */
function boundedJson(input: unknown): void {
  let nodes = 0;
  const visit = (value: unknown, depth: number): void => {
    assert(++nodes <= 25000 && depth <= 10, 'Checkpoint structure exceeds budget');
    if (value === null || typeof value === 'boolean') return;
    if (typeof value === 'number') { assert(Number.isFinite(value), 'Nonfinite checkpoint number'); return; }
    if (typeof value === 'string') { assert(value.length <= 128, 'Checkpoint string exceeds budget'); return; }
    assert(value && typeof value === 'object', 'Checkpoint contains a non-JSON value');
    assert(Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === Array.prototype || Object.getPrototypeOf(value) === null, 'Invalid checkpoint prototype');
    const descriptors = Object.getOwnPropertyDescriptors(value), keys = Reflect.ownKeys(descriptors);
    if (Array.isArray(value)) {
      assert(value.length <= 66 && keys.length === value.length + 1, 'Checkpoint array exceeds budget or is sparse');
      for (let i = 0; i < value.length; i++) assert(Object.hasOwn(value, i), 'Sparse checkpoint array');
    }
    for (const key of keys) {
      assert(typeof key === 'string' && key.length <= 40, 'Invalid checkpoint key');
      const descriptor = descriptors[key];
      assert('value' in descriptor && (Array.isArray(value) && key === 'length' || descriptor.enumerable), 'Checkpoint contains accessors or hidden data');
      if (Array.isArray(value) && key === 'length') continue;
      visit(descriptor.value, depth + 1);
    }
  };
  visit(input, 0);
}
function keys(value: unknown, expected: string[], label: string): asserts value is Record<string, any> {
  assert(value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === expected.length &&
    expected.every(k => Object.hasOwn(value, k)), `Invalid ${label} schema`);
}
function list(value: unknown, min: number, max: number): asserts value is any[] {
  assert(Array.isArray(value) && value.length >= min && value.length <= max, 'Invalid bounded collection');
}
function increasing(values: number[]): void { let prev = 0; for (const value of values) { integer(value, 1); assert(value > prev, 'Identifiers are not increasing'); prev = value; } }
function validateEliminations(values: Elimination[], ids: Set<string>, tick: number): void {
  list(values, 0, ids.size); let previousId = 0, previousTick = 0; const victims = new Set<string>();
  for (const event of values) {
    keys(event, ['id', 'tick', 'actor', 'target'], 'elimination');
    integer(event.id, 1); integer(event.tick, 0, tick);
    assert(event.id > previousId && event.tick >= previousTick, 'Elimination sequence is not monotonic');
    assert(ids.has(event.target) && !victims.has(event.target) && (event.actor === null || ids.has(event.actor) && event.actor !== event.target), 'Invalid elimination participants');
    previousId = event.id; previousTick = event.tick; victims.add(event.target);
  }
}
function validateResult(round: CompetitionMatch, roster: Set<string>): void {
  keys(round, ['matchId', 'tick', 'winner', 'complete', 'issues', 'entries', 'eliminations'], 'match result');
  integer(round.matchId, 1); integer(round.tick); assert(typeof round.complete === 'boolean', 'Invalid coverage flag');
  issueList(round.issues, round.complete); list(round.entries, 2, ROSTER_LIMIT);
  const ids = new Set<string>();
  for (const entry of round.entries) {
    keys(entry, ['id', 'placement', 'kills'], 'match entry');
    assert(roster.has(entry.id) && !ids.has(entry.id), 'Invalid match roster'); ids.add(entry.id);
    integer(entry.kills, 0, round.entries.length - 1);
    if (entry.placement !== null) integer(entry.placement, 1, round.entries.length);
  }
  assert(round.winner === null || ids.has(round.winner), 'Unknown match winner');
  validateEliminations(round.eliminations, ids, round.tick);
  assert(round.eliminations.every(e => e.target !== round.winner), 'Eliminated competitor declared winner');
  assert(sum(round.entries.map(e => e.kills)) <= round.entries.length - Number(round.winner !== null), 'Kills exceed final deaths');
  if (round.complete) assert(round.eliminations.length === round.entries.length - Number(round.winner !== null), 'Incomplete death evidence');
  for (const entry of round.entries) {
    const death = round.eliminations.find(e => e.target === entry.id);
    const expected = entry.id === round.winner ? 1 : round.complete && death
      ? 1 + Number(round.winner !== null) + round.eliminations.filter(e => e.tick > death.tick).length : null;
    assert(entry.placement === expected, 'Placement contradicts elimination chronology');
    const kills = round.eliminations.filter(e => e.actor === entry.id).length;
    assert(round.complete ? kills === entry.kills : kills <= entry.kills, 'Kills contradict observed eliminations');
  }
}
function validateStandings(rows: CompetitionStanding[], careers: CompetitorCareer[], matches: number): void {
  list(rows, 2, ROSTER_LIMIT); const ids = new Set<string>();
  for (const row of rows) {
    keys(row, ['id', 'name', 'rank', 'points', 'placementPoints', 'eliminations', 'wins', 'appearances'], 'standing');
    const career = careers.find(c => c.id === row.id);
    assert(career && career.name === row.name && !ids.has(row.id), 'Invalid standing identity'); ids.add(row.id);
    integer(row.appearances, 0, matches); integer(row.wins, 0, row.appearances);
    integer(row.eliminations, 0, row.appearances * 11); integer(row.placementPoints, 0, row.appearances * 6);
    integer(row.points, 0, matches * 17); assert(row.points === row.eliminations + row.placementPoints, 'Standing points mismatch');
    assert(row.placementPoints >= row.wins * 6, 'Win placement points missing');
    if (row.rank !== null) integer(row.rank, 1, rows.length);
  }
  assert(same(rows, rank(copy(rows))), 'Incorrect rank or tie ordering');
  assert(sum(rows.map(r => r.wins)) <= matches && sum(rows.map(r => r.appearances)) >= matches * 2 &&
    sum(rows.map(r => r.appearances)) <= matches * ROSTER_LIMIT && sum(rows.map(r => r.eliminations)) <= matches * ROSTER_LIMIT, 'Standings exceed tournament totals');
}
function validateChampionship(value: ChampionshipResult, careers: CompetitorCareer[]): void {
  keys(value, ['id', 'seasonId', 'matchIds', 'standings', 'championIds'], 'championship');
  integer(value.id, 1); assert(value.seasonId === seasonId(value.id), 'Championship season mismatch');
  list(value.matchIds, MATCHES_PER_CHAMPIONSHIP, MATCHES_PER_CHAMPIONSHIP); increasing(value.matchIds);
  validateStandings(value.standings, careers, MATCHES_PER_CHAMPIONSHIP);
  assert(same(value.championIds, champions(value.standings)), 'Incorrect shared championship winners');
}
function validateSeason(value: SeasonResult, careers: CompetitorCareer[]): void {
  keys(value, ['id', 'championshipIds', 'standings', 'championIds'], 'season');
  integer(value.id, 1); list(value.championshipIds, CHAMPIONSHIPS_PER_SEASON, CHAMPIONSHIPS_PER_SEASON);
  assert(value.championshipIds.every((id, i) => id === (value.id - 1) * CHAMPIONSHIPS_PER_SEASON + i + 1), 'Season championship continuity mismatch');
  validateStandings(value.standings, careers, MATCHES_PER_CHAMPIONSHIP * CHAMPIONSHIPS_PER_SEASON);
  assert(same(value.championIds, champions(value.standings)), 'Incorrect shared season winners');
}

/** A compacted prefix permits only its possible contribution, never changes to retained facts. */
function reconcileCount(actual: number, known: number, unknownMatches: number, maximumPerMatch: number, label: string): void {
  assert(actual >= known && actual - known <= unknownMatches * maximumPerMatch, `${label} does not reconcile with retained evidence`);
}
function reconcileStandings(actual: CompetitionStanding[], known: CompetitionStanding[], unknownMatches: number, label: string): void {
  const byId = new Map(actual.map(r => [r.id, r]));
  for (const row of known) {
    const saved = byId.get(row.id);
    // A new career may not have existed when the historical table was published.
    assert(saved || row.appearances === 0, `${label} omits an observed participant`);
    if (!saved) continue;
    for (const [field, limit] of [['appearances', 1], ['wins', 1], ['eliminations', 11], ['placementPoints', 6], ['points', 17]] as const)
      reconcileCount(saved[field], row[field], unknownMatches, limit, label);
  }
  if (unknownMatches === 0) {
    const historicalRows = known.filter(r => byId.has(r.id));
    assert(same(actual, rank(copy(historicalRows))), `${label} ranks contradict retained results`);
  }
}
function rivalryEvidence(rounds: CompetitionMatch[]): Rivalry[] {
  const pairs = new Map<string, Rivalry>();
  for (const round of rounds) for (const event of round.eliminations) if (event.actor !== null) {
    const [a, b] = [event.actor, event.target].sort(order), key = `${a}/${b}`;
    const pair = pairs.get(key) ?? { a, b, aEliminatedB: 0, bEliminatedA: 0, lastMatchId: round.matchId, lastTick: event.tick, lastKiller: event.actor };
    if (event.actor === a) pair.aEliminatedB++; else pair.bEliminatedA++;
    pair.lastMatchId = round.matchId; pair.lastTick = event.tick; pair.lastKiller = event.actor; pairs.set(key, pair);
  }
  return [...pairs.values()].sort((a, b) => order(a.a, b.a) || order(a.b, b.b));
}
function streakEvidence(competitorId: string, rounds: CompetitionMatch[], currentMatchId: number | null, allResultsKnown: boolean) {
  let streak = 0, best = 0, anchored = allResultsKnown, previousMatchId: number | null = null;
  for (const round of rounds) {
    if (previousMatchId !== null && round.matchId > previousMatchId + 1) { streak = 0; anchored = true; }
    if (round.entries.some(e => e.id === competitorId)) {
      if (round.winner === competitorId) streak++;
      else { streak = 0; anchored = true; }
      best = Math.max(best, streak);
    }
    // Absence from a smaller roster preserves the streak of observed appearances.
    previousMatchId = round.matchId;
  }
  if (previousMatchId !== null && currentMatchId !== null && currentMatchId > previousMatchId + 1) { streak = 0; anchored = true; }
  return { streak, best, anchored };
}

function validateCheckpoint(input: unknown): asserts input is CompetitionCheckpoint {
  boundedJson(input);
  keys(input, ['schemaVersion', 'version', 'observation', 'state', 'checksum'], 'checkpoint');
  assert(input.schemaVersion === 1 && input.version === VERSION, 'Unsupported competition checkpoint version'); hash(input.checksum);
  const { checksum: expected, ...payload } = input;
  assert(checksum(payload) === expected, 'Checkpoint checksum mismatch');
  keys(input.observation, ['matchId', 'tick', 'checksum', 'complete', 'issues', 'firstObservedMatchId', 'missingMatches', 'unfinishedMatches'], 'observation');
  const state = input.state as LedgerState;
  keys(state, ['recordedMatches', 'rankedMatches', 'firstObservedMatchId', 'missingMatches', 'unfinishedMatches', 'careers', 'current',
    'recentMatches', 'recentChampionships', 'championship', 'seasonChampionships', 'lastSeason', 'rivalries'], 'ledger state');
  integer(state.recordedMatches); integer(state.rankedMatches, 0, state.recordedMatches); integer(state.missingMatches); integer(state.unfinishedMatches);
  list(state.careers, 0, ROSTER_LIMIT); const roster = new Set<string>();
  const completedChampionships = Math.floor(state.rankedMatches / MATCHES_PER_CHAMPIONSHIP);
  const completedSeasons = Math.floor(completedChampionships / CHAMPIONSHIPS_PER_SEASON);
  for (const career of state.careers) {
    keys(career, ['id', 'name', 'archetype', 'color', 'appearances', 'wins', 'eliminations', 'topThree', 'placements', 'unplaced',
      'winStreak', 'bestWinStreak', 'championships', 'seasons'], 'career');
    identity(career); assert(!roster.has(career.id), 'Duplicate career'); roster.add(career.id);
    integer(career.appearances, 0, state.recordedMatches); integer(career.wins, 0, career.appearances);
    integer(career.eliminations, 0, Math.min(Number.MAX_SAFE_INTEGER, career.appearances * 11));
    integer(career.unplaced, 0, career.appearances); integer(career.topThree, 0, career.appearances);
    integer(career.winStreak, 0, career.wins); integer(career.bestWinStreak, career.winStreak, career.wins);
    integer(career.championships, 0, completedChampionships); integer(career.seasons, 0, completedSeasons);
    list(career.placements, ROSTER_LIMIT, ROSTER_LIMIT); career.placements.forEach(n => integer(n, 0, career.appearances));
    assert(sum(career.placements) + career.unplaced === career.appearances && sum(career.placements.slice(0, 3)) === career.topThree &&
      career.wins <= career.placements[0], 'Career totals do not reconcile');
  }
  assert(same(state.careers.map(c => c.id), [...roster].sort(order)), 'Careers are not canonically ordered');
  assert(sum(state.careers.map(c => c.appearances)) >= state.recordedMatches * 2 &&
    sum(state.careers.map(c => c.appearances)) <= state.recordedMatches * ROSTER_LIMIT &&
    sum(state.careers.map(c => c.wins)) <= state.recordedMatches, 'Career participation totals do not reconcile');
  list(state.recentMatches, Math.min(MATCH_HISTORY, state.recordedMatches), Math.min(MATCH_HISTORY, state.recordedMatches));
  state.recentMatches.forEach(r => validateResult(r, roster)); increasing(state.recentMatches.map(r => r.matchId));
  assert(state.recentMatches.filter(r => r.complete).length <= state.rankedMatches &&
    state.recentMatches.filter(r => !r.complete).length <= state.recordedMatches - state.rankedMatches, 'Recent coverage totals do not reconcile');
  keys(state.championship, ['id', 'rounds'], 'active championship'); integer(state.championship.id, 1);
  list(state.championship.rounds, 0, MATCHES_PER_CHAMPIONSHIP);
  state.championship.rounds.forEach(r => { validateResult(r, roster); assert(r.complete, 'Unverified match scored in championship'); });
  increasing(state.championship.rounds.map(r => r.matchId));
  assert(state.rankedMatches === (state.championship.id - 1) * MATCHES_PER_CHAMPIONSHIP + state.championship.rounds.length, 'Championship match accounting mismatch');
  const complete = state.championship.rounds.length === MATCHES_PER_CHAMPIONSHIP;
  const expectedChampionshipId = completedChampionships + (complete ? 0 : 1);
  assert(state.championship.id === expectedChampionshipId, 'Championship sequence mismatch');
  list(state.recentChampionships, Math.min(CHAMPIONSHIP_HISTORY, completedChampionships), Math.min(CHAMPIONSHIP_HISTORY, completedChampionships));
  for (let i = 0; i < state.recentChampionships.length; i++) {
    const c = state.recentChampionships[i]; validateChampionship(c, state.careers);
    assert(c.id === completedChampionships - state.recentChampionships.length + i + 1, 'Recent championship sequence mismatch');
  }
  const currentSeason = seasonId(state.championship.id);
  const expectedSeasonCount = (state.championship.id - 1) % CHAMPIONSHIPS_PER_SEASON + Number(complete);
  list(state.seasonChampionships, expectedSeasonCount, expectedSeasonCount);
  state.seasonChampionships.forEach((c, i) => {
    validateChampionship(c, state.careers);
    assert(c.id === (currentSeason - 1) * CHAMPIONSHIPS_PER_SEASON + i + 1 &&
      same(c, state.recentChampionships.find(recent => recent.id === c.id)), 'Season championship archive mismatch');
  });
  if (complete) {
    const archived = state.recentChampionships.at(-1)!;
    assert(same(archived.matchIds, state.championship.rounds.map(r => r.matchId)) &&
      same(archived.standings, standings(state.careers, state.championship.rounds)), 'Completed championship does not match its rounds');
  }
  if (completedSeasons === 0) assert(state.lastSeason === null, 'Uncompleted season has a result');
  else {
    assert(state.lastSeason !== null, 'Completed season result missing'); validateSeason(state.lastSeason, state.careers);
    assert(state.lastSeason.id === completedSeasons, 'Season archive sequence mismatch');
    if (state.seasonChampionships.length === CHAMPIONSHIPS_PER_SEASON)
      assert(same(state.lastSeason.standings, seasonStandings(state)), 'Season points do not reconcile');
  }
  const lastResult = state.recentMatches.at(-1);
  if (state.current === null) {
    assert(state.firstObservedMatchId === null && state.recordedMatches === 0 && state.careers.length === 0 &&
      state.missingMatches === 0 && state.unfinishedMatches === 0, 'History without an observation');
  } else {
    const current = state.current;
    keys(current, ['matchId', 'tick', 'checksum', 'phase', 'winner', 'complete', 'issues', 'agents', 'eliminations', 'lastEventId', 'awarded'], 'active match');
    integer(current.matchId, 1); integer(current.tick); hash(current.checksum); integer(current.lastEventId, 1);
    integer(state.firstObservedMatchId, 1, current.matchId); assert(typeof current.complete === 'boolean', 'Invalid active coverage');
    issueList(current.issues, current.complete); list(current.agents, 2, ROSTER_LIMIT);
    const ids = new Set<string>();
    for (const a of current.agents) {
      keys(a, ['id', 'alive', 'kills'], 'observed agent');
      assert(roster.has(a.id) && !ids.has(a.id) && typeof a.alive === 'boolean', 'Invalid observed competitor'); ids.add(a.id);
      integer(a.kills, 0, current.agents.length - 1);
    }
    assert(same(current.agents.map(a => a.id), [...ids].sort(order)), 'Observed roster is not ordered');
    const alive = current.agents.filter(a => a.alive);
    assert(['countdown', 'running', 'intermission'].includes(current.phase) && typeof current.awarded === 'boolean' &&
      current.awarded === (current.phase === 'intermission'), 'Invalid active lifecycle');
    assert(current.awarded ? alive.length <= 1 && current.winner === (alive[0]?.id ?? null) : alive.length >= 2 && current.winner === null, 'Invalid active result');
    validateEliminations(current.eliminations, ids, current.tick);
    assert(current.eliminations.every(e => e.id <= current.lastEventId), 'Elimination is ahead of event cursor');
    assert(sum(current.agents.map(a => a.kills)) <= current.agents.length - alive.length, 'Active kills exceed deaths');
    for (const a of current.agents) {
      const dead = current.eliminations.some(e => e.target === a.id), credited = current.eliminations.filter(e => e.actor === a.id).length;
      assert(!a.alive || !dead, 'Living competitor has elimination history');
      assert(current.complete ? dead === !a.alive && credited === a.kills : credited <= a.kills, 'Active evidence mismatch');
    }
    if (current.phase === 'countdown') assert(current.agents.every(a => a.alive && a.kills === 0) && current.eliminations.length === 0, 'Invalid countdown history');
    assert(state.recordedMatches + state.missingMatches + state.unfinishedMatches + Number(!current.awarded) ===
      current.matchId - state.firstObservedMatchId + 1, 'Observed match continuity does not reconcile');
    assert(current.awarded ? lastResult && same(lastResult, result(current)) : !lastResult || lastResult.matchId < current.matchId, 'Final award cursor mismatch');
    assert(!lastResult || lastResult.matchId >= state.firstObservedMatchId, 'Result predates observation');
  }
  const knownResults = new Map(state.recentMatches.map(r => [r.matchId, r]));
  const firstRetainedMatch = state.recentMatches[0]?.matchId ?? null;
  for (const round of state.championship.rounds) {
    assert(lastResult && round.matchId >= (state.firstObservedMatchId ?? 1) && round.matchId <= lastResult.matchId, 'Scored round is outside the observed timeline');
    if (knownResults.has(round.matchId)) assert(same(round, knownResults.get(round.matchId)), 'Scored round differs from match archive');
    else {
      assert(firstRetainedMatch !== null && round.matchId < firstRetainedMatch, 'Scored round is missing from retained results');
      knownResults.set(round.matchId, round);
    }
  }
  const knownRounds = [...knownResults.values()].sort((a, b) => a.matchId - b.matchId);
  const unknownResults = state.recordedMatches - knownRounds.length;
  integer(unknownResults);
  const allResultsKnown = unknownResults === 0;
  // Recent results are a complete suffix of observed finals, including partial results.
  // Their scoring ordinals remain knowable even after older match details were compacted.
  const recentScored = state.recentMatches.filter(r => r.complete), knownOrdinals = new Map<number, number>();
  recentScored.forEach((r, index) => knownOrdinals.set(state.rankedMatches - recentScored.length + index + 1, r.matchId));
  if (allResultsKnown) {
    const allScored = knownRounds.filter(r => r.complete);
    assert(allScored.length === state.rankedMatches, 'Scored total does not match complete retained history');
    allScored.forEach((r, index) => knownOrdinals.set(index + 1, r.matchId));
  }
  state.championship.rounds.forEach((round, index) => {
    const ordinal = (state.championship.id - 1) * MATCHES_PER_CHAMPIONSHIP + index + 1;
    assert(!knownOrdinals.has(ordinal) || knownOrdinals.get(ordinal) === round.matchId, 'Active championship uses the wrong scored round');
  });
  let previousArchiveEnd = 0;
  for (const archive of state.recentChampionships) {
    assert(archive.matchIds[0] > previousArchiveEnd, 'Archived championships reuse or reorder matches');
    previousArchiveEnd = archive.matchIds.at(-1)!;
    const rounds: CompetitionMatch[] = [];
    archive.matchIds.forEach((matchId, index) => {
      assert(lastResult && matchId >= (state.firstObservedMatchId ?? 1) && matchId <= lastResult.matchId, 'Archived championship references a match outside the observed timeline');
      const ordinal = (archive.id - 1) * MATCHES_PER_CHAMPIONSHIP + index + 1;
      assert(!knownOrdinals.has(ordinal) || knownOrdinals.get(ordinal) === matchId, 'Archived championship uses the wrong scored round');
      const round = knownResults.get(matchId);
      assert(round || firstRetainedMatch !== null && matchId < firstRetainedMatch, 'Archived championship references an unrecorded match');
      if (round) { assert(round.complete, 'Archived championship scored a partial result'); rounds.push(round); }
    });
    reconcileStandings(archive.standings, standings(state.careers, rounds), MATCHES_PER_CHAMPIONSHIP - rounds.length, 'Championship standings');
  }
  if (!complete && state.championship.rounds.length > 0)
    assert(state.championship.rounds[0].matchId > previousArchiveEnd, 'Active championship reuses an archived match');
  if (state.lastSeason) {
    const archives = state.recentChampionships.filter(c => state.lastSeason!.championshipIds.includes(c.id));
    const knownSeasonRows = mergeStandings(state.careers, archives.map(c => c.standings));
    reconcileStandings(state.lastSeason.standings, knownSeasonRows,
      (CHAMPIONSHIPS_PER_SEASON - archives.length) * MATCHES_PER_CHAMPIONSHIP, 'Season standings');
  }
  for (const career of state.careers) {
    const history = knownRounds.flatMap(r => r.entries.filter(e => e.id === career.id).map(e => ({ round: r, entry: e })));
    reconcileCount(career.appearances, history.length, unknownResults, 1, 'Career appearances');
    reconcileCount(career.eliminations, sum(history.map(h => h.entry.kills)), unknownResults, 11, 'Career eliminations');
    reconcileCount(career.wins, history.filter(h => h.round.winner === career.id).length, unknownResults, 1, 'Career wins');
    reconcileCount(career.unplaced, history.filter(h => h.entry.placement === null).length, unknownResults, 1, 'Career unplaced appearances');
    reconcileCount(career.topThree, history.filter(h => h.entry.placement !== null && h.entry.placement <= 3).length, unknownResults, 1, 'Career top-three appearances');
    reconcileCount(career.championships, state.recentChampionships.filter(c => c.championIds.includes(career.id)).length,
      completedChampionships - state.recentChampionships.length, 1, 'Career championship titles');
    reconcileCount(career.seasons, Number(state.lastSeason?.championIds.includes(career.id) ?? false),
      completedSeasons - Number(state.lastSeason !== null), 1, 'Career season titles');
    for (let placement = 1; placement <= ROSTER_LIMIT; placement++)
      reconcileCount(career.placements[placement - 1], history.filter(h => h.entry.placement === placement).length, unknownResults, 1, 'Career placement history');
    const streak = streakEvidence(career.id, allResultsKnown ? knownRounds : state.recentMatches, state.current?.matchId ?? null, allResultsKnown);
    assert(streak.anchored ? career.winStreak === streak.streak : career.winStreak >= streak.streak, 'Career current streak contradicts retained outcomes or an observation gap');
    assert(allResultsKnown ? career.bestWinStreak === streak.best : career.bestWinStreak >= streak.best, 'Career best streak contradicts retained outcomes');
  }
  list(state.rivalries, 0, roster.size * (roster.size - 1) / 2);
  const pairs = new Set<string>();
  for (const pair of state.rivalries) {
    keys(pair, ['a', 'b', 'aEliminatedB', 'bEliminatedA', 'lastMatchId', 'lastTick', 'lastKiller'], 'rivalry');
    assert(roster.has(pair.a) && roster.has(pair.b) && order(pair.a, pair.b) < 0 && !pairs.has(`${pair.a}/${pair.b}`), 'Invalid rivalry pair');
    pairs.add(`${pair.a}/${pair.b}`); integer(pair.aEliminatedB, 0, state.recordedMatches); integer(pair.bEliminatedA, 0, state.recordedMatches);
    assert(pair.aEliminatedB + pair.bEliminatedA > 0 && (pair.lastKiller === pair.a && pair.aEliminatedB > 0 || pair.lastKiller === pair.b && pair.bEliminatedA > 0), 'Empty or contradictory rivalry');
    integer(pair.lastMatchId, state.firstObservedMatchId ?? 1, lastResult?.matchId ?? 0); integer(pair.lastTick);
    const retained = knownResults.get(pair.lastMatchId);
    assert(retained || firstRetainedMatch !== null && pair.lastMatchId < firstRetainedMatch, 'Rivalry references an unrecorded match');
    if (retained) assert(retained.eliminations.some(e => e.actor === pair.lastKiller && e.target === (pair.lastKiller === pair.a ? pair.b : pair.a) && e.tick === pair.lastTick), 'Rivalry last encounter is not in retained evidence');
  }
  assert(same(state.rivalries.map(r => `${r.a}/${r.b}`), [...pairs].sort(order)), 'Rivalries are not ordered');
  const knownRivalries = rivalryEvidence(knownRounds), knownPairs = new Map(knownRivalries.map(r => [`${r.a}/${r.b}`, r]));
  for (const pair of knownRivalries) assert(pairs.has(`${pair.a}/${pair.b}`), 'Rivalry pair is missing from retained elimination evidence');
  for (const pair of state.rivalries) {
    const known = knownPairs.get(`${pair.a}/${pair.b}`);
    reconcileCount(pair.aEliminatedB, known?.aEliminatedB ?? 0, unknownResults, 1, 'Rivalry eliminations');
    reconcileCount(pair.bEliminatedA, known?.bEliminatedA ?? 0, unknownResults, 1, 'Rivalry eliminations');
    const appearances = Math.min(state.careers.find(c => c.id === pair.a)!.appearances, state.careers.find(c => c.id === pair.b)!.appearances);
    assert(pair.aEliminatedB <= appearances && pair.bEliminatedA <= appearances, 'Rivalry exceeds pair appearances');
    if (known) {
      assert(pair.lastMatchId >= known.lastMatchId, 'Rivalry latest encounter is behind retained evidence');
      if (pair.lastMatchId === known.lastMatchId || firstRetainedMatch !== null && known.lastMatchId >= firstRetainedMatch)
        assert(pair.lastMatchId === known.lastMatchId && pair.lastTick === known.lastTick && pair.lastKiller === known.lastKiller, 'Rivalry latest encounter contradicts retained evidence');
    }
  }
  if (allResultsKnown) assert(same(state.rivalries, knownRivalries), 'Rivalry history does not reconcile with complete retained evidence');
  for (const career of state.careers) {
    const credited = sum(state.rivalries.map(r => r.a === career.id ? r.aEliminatedB : r.b === career.id ? r.bEliminatedA : 0));
    assert(credited <= career.eliminations, 'Rivalries exceed career eliminations');
  }
  assert(same(input.observation, observation(state)), 'Public observation does not bind checkpoint state');
}
