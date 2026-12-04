import type { MarbleCompetitor, MarbleEvent, MarbleState } from '../state/types';
import { courseLiveTick, rotorTransform, roundTimeLimitTicks, surfaceIsActive, surfaceSupportAt } from '../physics/course';
import { triangleWave } from '../physics/fixed';
import type {
  MarblePresentationCompetitor,
  MarblePresentationEvent,
  MarblePresentationSnapshot,
  MarblePresentationStatus
} from './types';

const PRESENTATION_EVENT_FIELDS: Record<string, readonly string[]> = {
  'round-started': ['roundIndex', 'quota', 'arena', 'mode', 'heatNumber', 'isTiebreak'],
  'round-live': ['roundIndex'],
  'checkpoint-reached': ['marbleId', 'checkpointIndex'],
  'physics-contact': ['kind', 'marbleId', 'otherMarbleId', 'colliderId', 'impulse'],
  'marble-launched': ['marbleId', 'colliderId', 'launchSpeed'],
  'marble-pit-falling': ['marbleId', 'hazardId', 'depth'],
  'shield-recovery': ['marbleId', 'hazardId', 'impulseY', 'recoveryUntilTick'],
  'marble-eliminated': ['marbleId', 'cause', 'hazardId'],
  'marble-qualified': ['marbleId', 'finishRank', 'crossingFraction', 'tieBreakRank'],
  'photo-finish-tie': ['marbleId', 'otherMarbleId', 'rule'],
  'qualification-deadheat': ['tiedIds', 'qualifierIds', 'tieBreakApplied', 'policy', 'mode', 'crossingFraction'],
  'championship-deadheat': ['tiedIds', 'heatNumber', 'nextHeatNumber', 'reason'],
  'round-resolved': ['roundIndex', 'resolution', 'heatNumber'],
  'tournament-champion': ['championId', 'tournamentTicks', 'recordCategory'],
  'tournament-no-winner': ['reason', 'roundIndex'],
  'intermission-started': ['championId']
};

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function insideHazard(state: MarbleState, marble: MarbleCompetitor): boolean {
  return state.arena.hazards.some(hazard =>
    marble.position.x >= hazard.x
    && marble.position.x <= hazard.x + hazard.width
    && marble.position.y >= hazard.y
    && marble.position.y <= hazard.y + hazard.height
  );
}

function presentationStatus(state: MarbleState, marble: MarbleCompetitor): MarblePresentationStatus {
  if (marble.status === 'champion') return 'champion';
  if (marble.status === 'eliminated' || marble.roundStatus === 'out') return 'eliminated';
  if (marble.status === 'qualified' || marble.roundStatus === 'finished') return 'qualified';
  if ((marble.recoveryUntilTick ?? -1) >= state.tick) return 'recovering';
  if (state.arena.course && !surfaceSupportAt(state.arena, marble.position, courseLiveTick(state), marble.elevation + 12)) return 'threatened';
  if (insideHazard(state, marble)) return 'threatened';
  if (state.arena.course?.mode !== 'survival' && marble.progressPermille >= 850) return 'near-finish';
  return 'racing';
}

function sanitizeEvent(event: MarbleEvent): MarblePresentationEvent | null {
  const allowedFields = PRESENTATION_EVENT_FIELDS[event.type];
  if (!allowedFields) return null;
  const data: Record<string, string | number | boolean | null | ReadonlyArray<number>> = {};
  if (event.data) {
    for (const key of allowedFields) {
      const value = event.data[key];
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || value === null) data[key] = value;
      else if (Array.isArray(value) && value.length <= 64 && value.every(item => Number.isSafeInteger(item))) data[key] = [...value];
    }
  }
  return { seq: event.seq, tick: event.tick, type: event.type, data };
}

function eventsForCurrentTournament(state: MarbleState, recentEvents: MarbleEvent[]): MarbleEvent[] {
  let startIndex = 0;
  for (let index = recentEvents.length - 1; index >= 0; index -= 1) {
    if (recentEvents[index].type === 'tournament-restarted') {
      startIndex = index + 1;
      break;
    }
  }
  return recentEvents
    .slice(startIndex)
    .filter(event => event.tick <= state.tick);
}

/** A bounded broadcast feed, not an archive of every physics contact. */
export function selectMarblePresentationEvents(state: MarbleState, recentEvents: MarbleEvent[]): MarblePresentationEvent[] {
  const publicEvents = eventsForCurrentTournament(state, recentEvents)
    .map(sanitizeEvent)
    .filter((event): event is MarblePresentationEvent => event !== null);
  // Resting contacts must not evict finishes, losses, or a championship. Keep
  // separate budgets and emit the selected real events in their original order.
  const critical = publicEvents.filter(event => event.type !== 'physics-contact' && event.type !== 'checkpoint-reached').slice(-128);
  const checkpoints = publicEvents.filter(event => event.type === 'checkpoint-reached').slice(-16);
  const contactWindow = Math.ceil(state.config.tickRate * 0.3);
  const contacts = publicEvents.filter(event => event.type === 'physics-contact'
      && state.tick - event.tick <= contactWindow && typeof event.data.impulse === 'number' && event.data.impulse > 0)
    .sort((left, right) => Number(right.data.impulse) - Number(left.data.impulse) || right.seq - left.seq)
    .slice(0, 16);
  return [...critical, ...checkpoints, ...contacts].sort((left, right) => left.seq - right.seq);
}

function leaderboardTier(status: MarblePresentationStatus): number {
  if (status === 'champion') return 0;
  if (status === 'qualified') return 1;
  if (status === 'eliminated') return 3;
  return 2;
}

function toPresentationMarble(state: MarbleState, marble: MarbleCompetitor): MarblePresentationCompetitor {
  return {
    id: marble.id,
    number: marble.number,
    name: marble.name,
    palette: marble.palette,
    pattern: marble.pattern,
    archetype: marble.archetype,
    status: presentationStatus(state, marble),
    x: marble.position.x,
    y: marble.position.y,
    velocityX: marble.velocity.x,
    velocityY: marble.velocity.y,
    elevation: marble.elevation,
    verticalVelocity: marble.verticalVelocity,
    grounded: marble.grounded,
    radius: state.config.marbleRadius,
    supportElevation: surfaceSupportAt(state.arena, marble.position, courseLiveTick(state), marble.elevation + 12)?.elevation ?? null,
    career: { ...(marble.career ?? { tournaments: 0, championships: 0, qualifications: 0 }) },
    progressPermille: marble.progressPermille,
    finishRank: marble.finishRank,
    shieldCharges: marble.shieldCharges,
    recoveryUntilTick: marble.recoveryUntilTick ?? -1
  };
}

export function createMarblePresentationSnapshot(state: MarbleState, recentEvents: MarbleEvent[] = []): MarblePresentationSnapshot {
  const marbles = state.marbles.map(marble => toPresentationMarble(state, marble));
  const byId = new Map(marbles.map(marble => [marble.id, marble]));
  const active = state.activeIds
    .map(id => byId.get(id))
    .filter((marble): marble is MarblePresentationCompetitor => marble !== undefined)
    .sort((left, right) => right.progressPermille - left.progressPermille || left.y - right.y || left.id - right.id);
  const leaderboard = marbles
    .slice()
    .sort((left, right) => {
      const tierDelta = leaderboardTier(left.status) - leaderboardTier(right.status);
      if (tierDelta !== 0) return tierDelta;
      if (left.status === 'qualified' && right.status === 'qualified') {
        const leftFinished = left.finishRank ?? Number.MAX_SAFE_INTEGER;
        const rightFinished = right.finishRank ?? Number.MAX_SAFE_INTEGER;
        if (leftFinished !== rightFinished) return leftFinished - rightFinished;
      }
      if (left.status === 'champion' && right.status === 'champion') return left.id - right.id;
      return right.progressPermille - left.progressPermille || left.y - right.y || left.id - right.id;
    })
    .slice(0, 8)
    .map(marble => ({
      id: marble.id,
      number: marble.number,
      name: marble.name,
      status: marble.status,
      progressPermille: marble.progressPermille,
      finishRank: marble.finishRank
    }));
  const dangerIds = marbles
    .filter(marble => marble.status === 'threatened' || marble.status === 'recovering')
    .map(marble => marble.id)
    .sort((left, right) => left - right);
  const championId = state.result?.kind === 'champion'
    ? state.result.championId
    : marbles.find(marble => marble.status === 'champion')?.id ?? null;
  const events = selectMarblePresentationEvents(state, recentEvents);

  const snapshot: MarblePresentationSnapshot = {
    version: 1,
    tick: state.tick,
    tickRate: state.config.tickRate,
    lifecycle: state.lifecycle,
    runIndex: state.runIndex,
    records: { fastestTournamentTicks: state.records.fastestTournamentTicks,
      closestFinishGapMilliticks: state.records.closestFinishGap, championStreak: state.records.championStreak,
      lastChampionId: state.records.lastChampionId },
    tournamentTicks: state.tournamentTick,
    tournamentFormat: { entrants: state.config.rosterSize, quotas: [...state.config.roundQuotas] },
    season: { ...state.season, recentResults: state.season.recentResults.map(result => ({ ...result })) },
    result: state.result ? { kind: state.result.kind,
      championId: state.result.kind === 'champion' ? state.result.championId : null,
      reason: state.result.kind === 'champion' ? null : state.result.reason } : null,
    round: {
      index: state.roundIndex,
      number: state.roundNumber,
      quota: state.currentQuota,
      entrantCount: state.roundIndex === 4 && state.championshipHeat === 2
        ? (state.championshipTiebreak?.entrantIds.length ?? state.roundEntrantIds.length) : state.roundEntrantIds.length,
      remaining: state.activeIds.length,
      qualified: state.qualifiedIds.length
      ,mode: state.arena.course?.mode ?? 'race',
      roundTick: state.roundTick, elapsedTicks: courseLiveTick(state),
      introRemaining: state.roundIntroRemaining, resultRemaining: state.roundResultRemaining,
      timeoutTicks: roundTimeLimitTicks(state), heatNumber: state.roundIndex === 4 ? state.championshipHeat : 1,
      isTiebreak: state.roundIndex === 4 && state.championshipHeat === 2,
      tiebreakReason: state.roundIndex === 4 ? state.championshipTiebreak?.reason ?? null : null,
    },
    arena: {
      id: state.arena.id,
      archetype: state.arena.archetype,
      width: state.arena.width,
      height: state.arena.height,
      finishY: state.arena.finishY,
      course: state.arena.course ? { ...state.arena.course, elapsedTicks: courseLiveTick(state),
        timeLimitTicks: Math.max(0, roundTimeLimitTicks(state) - state.config.roundIntroTicks) } : undefined,
      surfaces: (state.arena.surfaces ?? []).map(surface => ({ ...surface, active: surfaceIsActive(surface, courseLiveTick(state)) })),
      rotors: (state.arena.rotors ?? []).map(rotor => ({ ...rotor, ...rotorTransform(rotor, courseLiveTick(state)) })),
      hazards: state.arena.hazards.map(hazard => ({ ...hazard })),
      obstacles: state.arena.obstacles.map(obstacle => ({ id: obstacle.id, x: obstacle.x, y: obstacle.y,
        width: obstacle.width, height: obstacle.height, baseElevation: obstacle.baseElevation ?? 0,
        collisionHeight: obstacle.collisionHeight ?? 760, slopeYPermille: obstacle.slopeYPermille ?? 0 })),
      bumpers: state.arena.bumpers.map(bumper => ({ id: bumper.id, x: bumper.x, y: bumper.y,
        radius: bumper.radius, launchSpeed: bumper.launchSpeed, baseElevation: bumper.baseElevation ?? 0,
        collisionHeight: bumper.collisionHeight ?? ((bumper.launchSpeed ?? 0) > 0 ? 1050 : 780) })),
      sweepers: state.arena.sweepers.map(sweeper => ({
        id: sweeper.id,
        baseX: sweeper.baseX,
        baseY: sweeper.baseY,
        x: sweeper.baseX + (sweeper.axis === 'x' ? triangleWave(state.arena.course ? courseLiveTick(state) : state.tick,
          sweeper.periodTicks, sweeper.amplitude, sweeper.phaseTicks) : 0),
        y: sweeper.baseY + (sweeper.axis === 'y' ? triangleWave(state.arena.course ? courseLiveTick(state) : state.tick,
          sweeper.periodTicks, sweeper.amplitude, sweeper.phaseTicks) : 0),
        width: sweeper.width,
        height: sweeper.height,
        axis: sweeper.axis,
        amplitude: sweeper.amplitude,
        periodTicks: sweeper.periodTicks,
        phaseTicks: sweeper.phaseTicks,
        baseElevation: sweeper.baseElevation ?? 0, collisionHeight: sweeper.collisionHeight ?? 660,
      })),
      windZones: state.arena.windZones.map(zone => ({
        id: zone.id, x: zone.x, y: zone.y,
        width: zone.width, height: zone.height,
        forceX: zone.forceX, forceY: zone.forceY,
      })),
      ramps: state.arena.ramps.map(ramp => ({ ...ramp }))
    },
    marbles,
    leaderboard,
    camera: {
      leaderId: active[0]?.id ?? null,
      dangerIds,
      contestedQualificationIds: active.slice(0, Math.min(3, active.length)).map(marble => marble.id),
      championId
    },
    events
  };
  return deepFreeze(snapshot);
}

export function isFreshMarblePresentationSnapshot(
  snapshot: MarblePresentationSnapshot | null | undefined,
  currentTick: number,
  maxAgeTicks = 15
): boolean {
  if (!snapshot || !Number.isInteger(currentTick) || !Number.isInteger(maxAgeTicks) || maxAgeTicks < 0) return false;
  return snapshot.tick <= currentTick && currentTick - snapshot.tick <= maxAgeTicks;
}
