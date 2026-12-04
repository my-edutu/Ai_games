import { checksum } from '../../../../packages/replay/src/index';
import { NamedRng } from '../../../../packages/seeded-rng/src/index';
import { parseMarbleConfig } from '../config/schema';
import { generateMarbleArena } from '../generation/arena';
import { createMarbleRoster } from '../generation/roster';
import { roundTimeLimitTicks, surfaceSupportAt } from '../physics/course';
import { stepMarblePhysics } from '../physics/solver';
import { advanceMarbleRound, applyTournamentRules } from '../rules/tournament';
import type {
  MarbleAction,
  MarbleConfig,
  MarbleCompetitor,
  MarbleEvent,
  MarbleState,
  Vec2
} from '../state/types';

function initialState(config: MarbleConfig, rootSeed: string, tournamentSeed: string, runIndex: number, rng: NamedRng, previous?: MarbleState): MarbleState {
  const arena = generateMarbleArena(config, 0, rng);
  // A season owns its identities and personalities. Course generation and
  // starting-slot draws belong to the renewable tournament, never the roster.
  const marbles = createMarbleRoster(config, NamedRng.fromSeed(`${rootSeed}:roster`));
  const spawnOrder = marbles.map(marble => marble.id);
  for (let index = spawnOrder.length - 1; index > 0; index--) {
    const other = rng.nextInt('spawn-order-0', index + 1);
    [spawnOrder[index], spawnOrder[other]] = [spawnOrder[other], spawnOrder[index]];
  }
  const tieOrder = marbles.map(marble => marble.id);
  for (let index = tieOrder.length - 1; index > 0; index--) {
    const other = rng.nextInt('tie-break-order-0', index + 1);
    [tieOrder[index], tieOrder[other]] = [tieOrder[other], tieOrder[index]];
  }
  for (let index = 0; index < marbles.length; index++) {
    const marble = marbles[index];
    marble.position = { ...arena.spawnPoints[spawnOrder.indexOf(marble.id)] };
    const support = surfaceSupportAt(arena, marble.position);
    marble.elevation = support?.elevation ?? 0;
    marble.grounded = support !== null;
    marble.roundStatus = 'racing';
    marble.lastProgressTick = 0;
    marble.roundSeedRank = tieOrder.indexOf(marble.id) + 1;
    marble.lastPhysicsTick = -1;
    const career = previous?.marbles.find(candidate => candidate.id === marble.id)?.career;
    if (career) marble.career = { ...career };
  }
  return {
    schemaVersion: 1,
    determinismVersion: 'marble-physics-v5',
    runId: `marble-${runIndex}-${checksum({ rootSeed, tournamentSeed })}`,
    rootSeed,
    tournamentSeed,
    runIndex,
    tick: 0,
    tournamentTick: 0,
    roundTick: 0,
    lifecycle: 'active',
    roundIndex: 0,
    championshipHeat: 1,
    championshipPriorHeatTicks: 0,
    championshipTiebreak: null,
    roundNumber: 1,
    currentQuota: config.roundQuotas[0],
    roundIntroRemaining: config.roundIntroTicks,
    roundResultRemaining: 0,
    intermissionRemaining: 0,
    config,
    arena,
    marbles,
    activeIds: marbles.map(marble => marble.id),
    roundEntrantIds: marbles.map(marble => marble.id),
    qualifiedIds: [],
    eliminatedIds: [],
    roundResults: [],
    records: {
      eligible: true,
      category: 'standard',
      fastestTournamentTicks: previous?.records.fastestTournamentTicks ?? null,
      closestFinishGap: previous?.records.closestFinishGap ?? null,
      championStreak: previous?.records.championStreak ?? 0,
      lastChampionId: previous?.records.lastChampionId ?? null
    },
    season: previous ? {
      ...previous.season,
      recentResults: previous.season.recentResults.map(result => ({ ...result }))
    } : {
      id: `marble-season-${checksum({ rootSeed })}`,
      completedTournaments: 0,
      recentResults: []
    },
    influence: { recordCategory: 'standard', globalWindX: 0, globalWindY: 0, effectUntilTick: -1 },
    meaningfulEventTick: 0,
    droppedEvents: 0
  };
}

function clampSteer(value: number): number {
  return Math.max(-200, Math.min(200, Math.round(value)));
}

function raceTargetX(state: MarbleState, marble: MarbleCompetitor, liveTick: number): number {
  const radius = state.config.marbleRadius;
  const lookaheadY = Math.max(state.arena.finishY, marble.position.y - Math.max(radius * 6, Math.abs(marble.velocity.y) * 90));
  const candidates = [...new Set([marble.position.x, ...state.arena.safeLanes])]
    .map(x => Math.max(radius, Math.min(state.arena.width - radius, x)))
    .sort((left, right) => left - right);
  const riskMargin = radius * (1.5 - marble.traits.riskPermille / 2_000);
  const score = (x: number): number => {
    let cost = Math.abs(x - marble.position.x);
    if (!surfaceSupportAt(state.arena, { x, y: lookaheadY }, liveTick)) cost += state.arena.width * 2;
    for (const obstacle of state.arena.obstacles) {
      if (obstacle.y <= marble.position.y && obstacle.y + obstacle.height >= lookaheadY
          && x >= obstacle.x - riskMargin && x <= obstacle.x + obstacle.width + riskMargin) cost += state.arena.width * 4;
    }
    for (const hazard of state.arena.hazards) {
      if (hazard.y <= marble.position.y && hazard.y + hazard.height >= lookaheadY
          && x >= hazard.x - radius && x <= hazard.x + hazard.width + radius) cost += state.arena.width * 4;
    }
    for (const other of state.marbles) {
      if (other.id === marble.id || other.status !== 'active' || other.position.y > marble.position.y
          || other.position.y < lookaheadY || Math.abs(other.elevation - marble.elevation) > radius * 2) continue;
      const separation = Math.abs(other.position.x - x);
      if (separation < radius * 3) cost += (radius * 3 - separation) * (1_000 - marble.traits.riskPermille) / 1_000;
    }
    return cost;
  };
  return candidates.reduce((best, candidate) => score(candidate) < score(best) ? candidate : best, candidates[0]);
}

function survivalTarget(state: MarbleState, marble: MarbleCompetitor, liveTick: number): Vec2 {
  const surfaces = (state.arena.surfaces ?? []).filter(surface =>
    surface.deactivatesAtRoundTick === undefined || surface.deactivatesAtRoundTick > liveTick);
  if (surfaces.length === 0) return marble.position;
  const warningTicks = Math.round(90 * (1 - marble.traits.riskPermille / 1_000));
  const targets = surfaces.map(surface => {
    // Stable personality spread avoids making every survivor chase one point.
    const target = {
      x: Math.round(surface.x + surface.width * (0.5 + (marble.traits.riskPermille - 500) / 4_000)),
      y: Math.round(surface.y + surface.height * (0.5 + (marble.traits.awareness - 75) / 400))
    };
    const soonGone = surface.deactivatesAtRoundTick !== undefined && surface.deactivatesAtRoundTick <= liveTick + warningTicks;
    return { target, score: Math.abs(target.x - marble.position.x) + Math.abs(target.y - marble.position.y)
      + (soonGone ? state.arena.width + state.arena.height : 0) };
  });
  return targets.reduce((best, candidate) => candidate.score < best.score ? candidate : best).target;
}

function basicAction(state: MarbleState, marbleId: number): MarbleAction {
  const marble = state.marbles.find(candidate => candidate.id === marbleId);
  if (!marble) throw new RangeError('marbleId');
  if (!marble.grounded || marble.status !== 'active') return {
    marbleId, steerX: 0, steerY: 0, boostPermille: 1_000, intent: 'holding-line', confidence: 'low'
  };
  const liveTick = Math.max(0, state.roundTick - state.config.roundIntroTicks);
  const survival = state.arena.course?.mode === 'survival';
  const target = survival ? survivalTarget(state, marble, liveTick)
    : { x: raceTargetX(state, marble, liveTick), y: marble.position.y };
  const steerX = clampSteer((target.x - marble.position.x) * 50 / state.config.marbleRadius - marble.velocity.x * 0.6);
  const steerY = survival ? clampSteer((target.y - marble.position.y) * 50 / state.config.marbleRadius - marble.velocity.y * 0.6) : 0;
  return {
    marbleId,
    steerX,
    steerY,
    boostPermille: 1_000,
    intent: survival ? 'avoiding-sweeper' : Math.abs(steerX) > 60 ? 'seeking-gap' : 'holding-line',
    confidence: Math.abs(steerX) + Math.abs(steerY) < 80 ? 'high' : 'medium'
  };
}

function copySerializable<T>(input: T): T {
  return JSON.parse(JSON.stringify(input, (_key, value: unknown) => {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new RangeError('Non-finite authoritative state cannot be checksummed.');
    return value;
  }));
}

export function marbleStateChecksum(state: MarbleState): string {
  // JSON is the durable checkpoint format. Optional undefined properties have
  // no wire representation and must not change a replay checksum after load.
  return checksum(copySerializable(state));
}

export interface MarbleSignals {
  roundIndex: number;
  survivors: number;
  quota: number;
  leaderId: number | null;
  progressPermille: number;
  dangerPermille: number;
  meaningfulEventAge: number;
  lifecycle: MarbleState['lifecycle'];
}

export class MarbleRuntime {
  public state: MarbleState;
  public rng: NamedRng;
  private events: MarbleEvent[];
  private nextEventSequence: number;

  private constructor(
    public readonly config: MarbleConfig,
    public readonly rootSeed: string,
    state: MarbleState,
    rng: NamedRng,
    nextEventSequence = 0,
    pendingEvents: MarbleEvent[] = []
  ) {
    this.state = state;
    this.rng = rng;
    this.nextEventSequence = nextEventSequence;
    this.events = copySerializable(pendingEvents);
  }

  static create(input: Partial<MarbleConfig> = {}, seed = 'marble-survival'): MarbleRuntime {
    const config = parseMarbleConfig(input);
    const rng = NamedRng.fromSeed(seed);
    const state = initialState(config, seed, seed, 0, rng);
    const runtime = new MarbleRuntime(config, seed, state, rng);
    runtime.emit('initialized', { runId: state.runId, rosterSize: config.rosterSize, arena: state.arena.archetype });
    runtime.emit('round-started', { roundIndex: 0, activeIds: [...state.activeIds], quota: state.currentQuota, arena: state.arena.archetype });
    return runtime;
  }

  static restore(config: MarbleConfig, rootSeed: string, state: MarbleState, rng: NamedRng, nextEventSequence: number, pendingEvents: MarbleEvent[]): MarbleRuntime {
    return new MarbleRuntime(config, rootSeed, state, rng, nextEventSequence, pendingEvents);
  }

  private emit(type: string, data?: Record<string, unknown>, tick = this.state.tick): void {
    const event: MarbleEvent = copySerializable({ seq: this.nextEventSequence++, tick, type, data });
    if (this.events.length >= this.config.maxEventHistory) {
      this.events.shift();
      this.state.droppedEvents++;
    }
    this.events.push(event);
  }

  private emitMany(events: Omit<MarbleEvent, 'seq'>[]): void {
    for (const event of events) this.emit(event.type, event.data, event.tick);
  }

  private quarantine(code: string, detail: string): MarbleState {
    this.state = {
      ...this.state,
      lifecycle: 'quarantined',
      integrityIssue: { code: code === 'numeric-range' ? 'numeric-range' : 'state-invariant', detail },
      records: { ...this.state.records, eligible: false },
      result: { kind: 'technical', reason: code, tournamentTicks: this.state.tournamentTick, recordCategory: this.state.records.category }
    };
    this.emit('integrity-quarantined', { code, detail });
    return this.state;
  }

  step(): MarbleState {
    if (this.state.lifecycle === 'quarantined') return this.state;
    if (this.state.lifecycle === 'tournament-result') {
      this.state = { ...this.state, lifecycle: 'intermission', intermissionRemaining: this.config.intermissionTicks };
      this.emit('intermission-started', { championId: this.state.result?.kind === 'champion' ? this.state.result.championId : null });
      return this.state;
    }
    if (this.state.lifecycle === 'intermission') {
      const remaining = this.state.intermissionRemaining - 1;
      if (remaining <= 0) return this.restart();
      this.state = { ...this.state, intermissionRemaining: remaining };
      return this.state;
    }
    if (this.state.lifecycle === 'round-result') {
      if (this.state.roundResultRemaining > 0) {
        this.state = { ...this.state, roundResultRemaining: this.state.roundResultRemaining - 1 };
        return this.state;
      }
      const advanced = advanceMarbleRound(this.state, this.rng);
      this.state = advanced.state;
      this.emitMany(advanced.events);
      return this.state;
    }
    // A restored active checkpoint can be exactly at its declared deadline.
    // Adjudicate that boundary without granting a further physical interval.
    if (this.state.roundTick >= roundTimeLimitTicks(this.state)) {
      const ruled = applyTournamentRules(this.state, []);
      this.state = ruled.state;
      this.emitMany(ruled.events);
      return this.state;
    }
    if (this.state.roundIntroRemaining > 0) {
      this.state = {
        ...this.state,
        tick: this.state.tick + 1,
        tournamentTick: this.state.tournamentTick + 1,
        roundTick: this.state.roundTick + 1,
        roundIntroRemaining: this.state.roundIntroRemaining - 1
      };
      if (this.state.roundIntroRemaining === 0) this.emit('round-live', { roundIndex: this.state.roundIndex });
      return this.state;
    }

    const actions = this.state.activeIds.map(id => basicAction(this.state, id));
    const physics = stepMarblePhysics(this.state, actions);
    if (physics.integrityIssue) {
      this.state = physics.state;
      return this.quarantine(physics.integrityIssue.code, physics.integrityIssue.detail);
    }
    const ruled = applyTournamentRules(physics.state, physics.contacts, 1);
    this.state = {
      ...ruled.state,
      tick: ruled.state.tick + 1,
      tournamentTick: ruled.state.tournamentTick + 1,
      roundTick: ruled.state.roundTick + 1
    };
    this.emitMany(ruled.events);
    return this.state;
  }

  restart(): MarbleState {
    const runIndex = this.state.runIndex + 1;
    const tournamentSeed = `${this.rootSeed}:tournament:${runIndex}`;
    this.rng = NamedRng.fromSeed(tournamentSeed);
    this.state = initialState(this.config, this.rootSeed, tournamentSeed, runIndex, this.rng, this.state);
    this.emit('tournament-restarted', { runIndex, runId: this.state.runId, rosterSize: this.config.rosterSize });
    this.emit('round-started', { roundIndex: 0, activeIds: [...this.state.activeIds], quota: this.state.currentQuota, arena: this.state.arena.archetype });
    return this.state;
  }

  drainEvents(limit = this.config.maxEventHistory): MarbleEvent[] {
    if (!Number.isInteger(limit) || limit < 0) throw new RangeError('limit');
    return this.events.splice(0, Math.min(limit, this.events.length));
  }

  getPendingEvents(): MarbleEvent[] {
    return structuredClone(this.events);
  }

  getNextEventSequence(): number {
    return this.nextEventSequence;
  }

  signals(): MarbleSignals {
    const active = this.state.marbles.filter(marble => marble.status === 'active' || marble.status === 'qualified');
    const sorted = active.slice().sort((left, right) => right.progressPermille - left.progressPermille || left.id - right.id);
    const contactRisk = active.length <= 1 ? 0 : Math.min(1_000, Math.round((active.length / Math.max(1, this.config.rosterSize)) * 700 + this.state.arena.features.difficultyScore * 3));
    return {
      roundIndex: this.state.roundIndex,
      survivors: active.length,
      quota: this.state.currentQuota,
      leaderId: sorted[0]?.id ?? null,
      progressPermille: sorted[0]?.progressPermille ?? 0,
      dangerPermille: contactRisk,
      meaningfulEventAge: this.state.tick - this.state.meaningfulEventTick,
      lifecycle: this.state.lifecycle
    };
  }
}

export function createInitialMarbleState(config: MarbleConfig, seed: string, runIndex = 0): { state: MarbleState; rng: NamedRng } {
  const tournamentSeed = runIndex === 0 ? seed : `${seed}:tournament:${runIndex}`;
  const rng = NamedRng.fromSeed(tournamentSeed);
  return { state: initialState(config, seed, tournamentSeed, runIndex, rng), rng };
}

export function targetVectorForMarble(state: MarbleState, marbleId: number): Vec2 {
  const action = basicAction(state, marbleId);
  return { x: action.steerX, y: action.steerY };
}
