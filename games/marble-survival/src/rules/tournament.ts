import { NamedRng } from '../../../../packages/seeded-rng/src/index';
import { generateChampionshipTiebreakArena, generateMarbleArena } from '../generation/arena';
import { courseLiveTick, pointInRectangle, roundTimeLimitTicks, surfaceElevationAt, surfaceSupportAt } from '../physics/course';
import type { MarbleCompetitor, MarbleEvent, MarbleRoundResult, MarbleState, PhysicsContact } from '../state/types';

interface RuleOutput { state: MarbleState; events: Omit<MarbleEvent, 'seq'>[] }

function cloneState(state: MarbleState): MarbleState {
  return { ...state,
    marbles: state.marbles.map(marble => ({ ...marble, position: { ...marble.position }, velocity: { ...marble.velocity },
      traits: { ...marble.traits }, career: marble.career ? { ...marble.career } : undefined,
      finishCrossing: marble.finishCrossing ? { ...marble.finishCrossing } : null })),
    activeIds: [...state.activeIds], roundEntrantIds: [...state.roundEntrantIds],
    championshipTiebreak: state.championshipTiebreak
      ? { ...state.championshipTiebreak, entrantIds: [...state.championshipTiebreak.entrantIds] } : null,
    qualifiedIds: [...state.qualifiedIds], eliminatedIds: [...state.eliminatedIds],
    roundResults: state.roundResults.map(result => ({ ...result, qualifierIds: [...result.qualifierIds], eliminatedIds: [...result.eliminatedIds] })),
    records: { ...state.records }, influence: { ...state.influence },
    season: { ...state.season, recentResults: state.season.recentResults.map(result => ({ ...result })) },
  };
}

function compareActive(left: MarbleCompetitor, right: MarbleCompetitor, state: MarbleState): number {
    if (state.arena.course?.mode === 'survival') {
      const leftSupported = surfaceSupportAt(state.arena, left.position, courseLiveTick(state), left.elevation + 12) !== null;
      const rightSupported = surfaceSupportAt(state.arena, right.position, courseLiveTick(state), right.elevation + 12) !== null;
      if (leftSupported !== rightSupported) return leftSupported ? -1 : 1;
      const distance = (marble: MarbleCompetitor) => (marble.position.x - state.arena.width / 2) ** 2
        + (marble.position.y - state.arena.height / 2) ** 2;
      return distance(left) - distance(right) || right.elevation - left.elevation;
    }
    return right.progressPermille - left.progressPermille || left.position.y - right.position.y;
}

function rankActive(state: MarbleState): number[] {
  return state.activeIds.slice().sort((leftId, rightId) => {
    const left = state.marbles.find(marble => marble.id === leftId)!;
    const right = state.marbles.find(marble => marble.id === rightId)!;
    return compareActive(left, right, state) || (left.roundSeedRank ?? left.id) - (right.roundSeedRank ?? right.id);
  });
}

function crossingFraction(marble: MarbleCompetitor, state: MarbleState): number {
  if (marble.finishCrossing?.tick === state.tick) return marble.finishCrossing.numerator / marble.finishCrossing.denominator;
  // Direct rule fixtures and valid pre-positioned states can already be beyond
  // the plane. Never infer a historical position from a post-contact velocity.
  const previous = (marble as MarbleCompetitor & { previousPosition?: { y: number } }).previousPosition;
  const plane = state.arena.finishY + state.config.marbleRadius;
  if (previous && previous.y > plane && previous.y > marble.position.y)
    return (previous.y - plane) / (previous.y - marble.position.y);
  return 0;
}

function compareCrossings(left: MarbleCompetitor, right: MarbleCompetitor, state: MarbleState): number {
  const a = left.finishCrossing; const b = right.finishCrossing;
  if (a?.tick === state.tick && b?.tick === state.tick) {
    const difference = BigInt(a.numerator) * BigInt(b.denominator) - BigInt(b.numerator) * BigInt(a.denominator);
    return difference < 0n ? -1 : difference > 0n ? 1 : 0;
  }
  return crossingFraction(left, state) - crossingFraction(right, state);
}

function rememberTournament(state: MarbleState, championId: number | null, completedIntervals: 0 | 1): void {
  if (state.season.recentResults.some(result => result.runIndex === state.runIndex)) return;
  state.season.completedTournaments++;
  state.season.recentResults.push({ runIndex: state.runIndex,
    kind: championId === null ? 'no-winner' : 'champion', championId,
    tournamentTicks: state.tournamentTick + completedIntervals });
  state.season.recentResults = state.season.recentResults.slice(-32);
  for (const marble of state.marbles) {
    marble.career ??= { tournaments: 0, championships: 0, qualifications: 0 };
    marble.career.tournaments++;
    if (marble.id === championId) marble.career.championships++;
  }
}

function resolveRound(state: MarbleState, resolution: MarbleRoundResult['resolution'], completedIntervals: 0 | 1): RuleOutput {
  if (state.lifecycle !== 'active' || state.roundResults.some(result => result.roundIndex === state.roundIndex))
    return { state, events: [] };
  const next = cloneState(state);
  const tournamentTicks = next.tournamentTick + completedIntervals;
  const ranking = [...next.qualifiedIds, ...rankActive(next).filter(id => !next.qualifiedIds.includes(id))];
  const qualifierIds = resolution === 'deadheat-timeout' ? [] : ranking.slice(0, next.currentQuota);
  const entrants = [...new Set([...next.roundEntrantIds, ...next.activeIds, ...next.qualifiedIds])];
  const eliminatedIds = entrants.filter(id => !qualifierIds.includes(id)).sort((a, b) => a - b);
  for (const marble of next.marbles) {
    if (qualifierIds.includes(marble.id)) {
      marble.status = next.roundIndex === 4 ? 'champion' : 'qualified';
      marble.roundStatus = 'finished';
      marble.career ??= { tournaments: 0, championships: 0, qualifications: 0 };
      marble.career.qualifications++;
    } else if (entrants.includes(marble.id)) {
      marble.status = 'eliminated'; marble.roundStatus = 'out';
    }
  }
  next.roundResults.push({ roundIndex: next.roundIndex, roundNumber: next.roundNumber,
    qualifierIds, eliminatedIds, resolution, durationTicks: next.roundTick + completedIntervals
      + (next.roundIndex === 4 ? next.championshipPriorHeatTicks : 0) });
  next.qualifiedIds = qualifierIds;
  next.activeIds = [];
  next.eliminatedIds = [...new Set([...next.eliminatedIds, ...eliminatedIds])].sort((a, b) => a - b);
  next.meaningfulEventTick = next.tick;
  const events: Omit<MarbleEvent, 'seq'>[] = [{ tick: next.tick, type: 'round-resolved',
    data: { roundIndex: next.roundIndex, qualifierIds, eliminatedIds, resolution } }];
  if (resolution === 'timeout' && qualifierIds.length > 0) {
    const cutoff = next.marbles.find(marble => marble.id === qualifierIds.at(-1))!;
    const tied = state.activeIds.map(id => state.marbles.find(marble => marble.id === id)!)
      .filter(marble => compareActive(marble, cutoff, state) === 0);
    if (tied.some(marble => qualifierIds.includes(marble.id)) && tied.some(marble => !qualifierIds.includes(marble.id)))
      events.push({ tick: next.tick, type: 'qualification-deadheat', data: { tiedIds: tied.map(marble => marble.id),
        qualifierIds: tied.filter(marble => qualifierIds.includes(marble.id)).map(marble => marble.id),
        tieBreakApplied: true, policy: 'seeded-exact-tie', mode: 'timeout' } });
  }
  if (qualifierIds.length === 0) {
    next.lifecycle = 'tournament-result';
    const reason = resolution === 'deadheat-timeout' ? 'unresolved-deadheat' : 'no-survivors';
    next.result = { kind: 'no-winner', reason, tournamentTicks, recordCategory: next.records.category };
    rememberTournament(next, null, completedIntervals);
    events.push({ tick: next.tick, type: 'tournament-no-winner', data: { reason, roundIndex: next.roundIndex } });
  } else if (next.roundIndex === 4) {
    const championId = qualifierIds[0];
    next.lifecycle = 'tournament-result';
    next.result = { kind: 'champion', championId, tournamentTicks, recordCategory: next.records.category };
    next.records.championStreak = next.records.lastChampionId === championId ? next.records.championStreak + 1 : 1;
    next.records.lastChampionId = championId;
    if (next.records.eligible && (next.records.fastestTournamentTicks === null || tournamentTicks < next.records.fastestTournamentTicks))
      next.records.fastestTournamentTicks = tournamentTicks;
    rememberTournament(next, championId, completedIntervals);
    events.push({ tick: next.tick, type: 'tournament-champion', data: { championId, tournamentTicks, recordCategory: next.records.category } });
  } else {
    next.lifecycle = 'round-result';
    next.roundResultRemaining = next.config.roundResultTicks;
  }
  return { state: next, events };
}

function queueChampionshipTiebreak(state: MarbleState, tiedIds: number[], reason: 'finish' | 'timeout'): RuleOutput {
  if (state.championshipHeat !== 1 || tiedIds.length < 2) throw new RangeError('invalid-championship-deadheat');
  const next = cloneState(state);
  const eliminatedIds = next.roundEntrantIds.filter(id => !tiedIds.includes(id));
  next.championshipTiebreak = { reason, entrantIds: [...tiedIds].sort((a, b) => a - b) };
  next.activeIds = []; next.qualifiedIds = [...tiedIds];
  next.eliminatedIds = [...new Set([...next.eliminatedIds, ...eliminatedIds])].sort((a,b) => a-b);
  next.lifecycle = 'round-result'; next.roundResultRemaining = next.config.roundResultTicks;
  next.meaningfulEventTick = next.tick;
  for (const marble of next.marbles) {
    if (tiedIds.includes(marble.id)) {
      marble.status = 'qualified'; marble.roundStatus = 'finished';
      if (reason === 'finish') { marble.finishRank = 1; marble.finishTick = next.tick; }
    } else { marble.status = 'eliminated'; marble.roundStatus = 'out'; }
  }
  // No career, championship or season result is awarded for an unresolved heat.
  return { state: next, events: [
    { tick: next.tick, type: 'championship-deadheat', data: { tiedIds, heatNumber: 1, nextHeatNumber: 2, reason } },
    { tick: next.tick, type: 'round-resolved', data: { roundIndex: 4, resolution: 'deadheat', qualifierIds: tiedIds, eliminatedIds, heatNumber: 1 } },
  ] };
}

export function applyTournamentRules(state: MarbleState, contacts: PhysicsContact[], completedIntervals: 0 | 1 = 0): RuleOutput {
  if (state.lifecycle !== 'active') return { state, events: [] };
  const next = cloneState(state);
  const events: Omit<MarbleEvent, 'seq'>[] = [];
  const finishers: MarbleCompetitor[] = [];
  const survival = next.arena.course?.mode === 'survival';
  const active = next.marbles.filter(marble => marble.status === 'active' && marble.roundStatus === 'racing').sort((a, b) => a.id - b.id);
  for (const marble of active) {
    const previousProgress = marble.progressPermille;
    marble.progressPermille = survival
      ? Math.min(999, Math.round(courseLiveTick(next) * 1000 / Math.max(1, roundTimeLimitTicks(next) - next.config.roundIntroTicks)))
      : Math.max(0, Math.min(1000, Math.round((next.arena.spawnY - marble.position.y) * 1000 / (next.arena.spawnY - next.arena.finishY))));
    if (marble.progressPermille > previousProgress) marble.lastProgressTick = next.tick;
    if (!survival) while (marble.checkpointIndex < next.arena.checkpoints.length && marble.position.y <= next.arena.checkpoints[marble.checkpointIndex].y) {
      marble.checkpointIndex++; next.meaningfulEventTick = next.tick;
      events.push({ tick: next.tick, type: 'checkpoint-reached', data: { marbleId: marble.id, checkpointIndex: marble.checkpointIndex } });
    }
    const hazard = next.arena.hazards.find(candidate => pointInRectangle(marble.position, candidate));
    const lethalContact = contacts.find(contact => contact.marbleId === marble.id && contact.lethal)?.lethal;
    const earnedFinish = marble.finishCrossing?.tick === next.tick;
    const pit = hazard?.kind === 'pit';
    const deckHeight = next.arena.course ? Math.max(0, ...(next.arena.surfaces ?? [])
      .filter(surface => pointInRectangle(marble.position, surface)).map(surface => surfaceElevationAt(surface, marble.position))) : 0;
    const belowPitLip = Boolean(pit && marble.elevation < deckHeight);
    const protectedNow = marble.recoveryUntilTick >= next.tick;
    if (belowPitLip && !protectedNow && marble.pitFallHazardId !== hazard!.id) {
      marble.pitFallHazardId = hazard!.id;
      events.push({ tick: next.tick, type: 'marble-pit-falling',
        data: { marbleId: marble.id, hazardId: hazard!.id, depth: deckHeight - marble.elevation } });
    } else if (!pit) marble.pitFallHazardId = null;
    const lethalFall = next.arena.course ? marble.elevation <= next.arena.course.killElevation : Boolean(pit && marble.elevation <= -500);
    const hazardActionable = hazard && (hazard.kind === 'kill-zone' || lethalFall || (pit && marble.shieldCharges > 0 && marble.elevation <= deckHeight));
    if (!earnedFinish && !protectedNow && (lethalContact || hazardActionable || lethalFall)) {
      if (hazard && marble.shieldCharges > 0) {
        marble.shieldCharges--; marble.recoveryCount++;
        marble.velocity.y = Math.max(Math.abs(marble.velocity.y), Math.round(Math.min(next.config.maxSpeed, marble.traits.topSpeed) * 0.75));
        marble.recoveryUntilTick = next.tick + Math.max(6, Math.ceil(next.config.tickRate / 4));
        events.push({ tick: next.tick, type: 'shield-recovery', data: { marbleId: marble.id, hazardId: hazard.id,
          impulseY: marble.velocity.y, recoveryUntilTick: marble.recoveryUntilTick } });
      } else {
        marble.status = 'eliminated'; marble.roundStatus = 'out';
        next.activeIds = next.activeIds.filter(id => id !== marble.id);
        next.eliminatedIds = [...new Set([...next.eliminatedIds, marble.id])].sort((a, b) => a - b);
        next.meaningfulEventTick = next.tick;
        events.push({ tick: next.tick, type: 'marble-eliminated', data: { marbleId: marble.id,
          cause: lethalContact?.cause ?? hazard?.kind ?? 'fell-off', hazardId: lethalContact?.hazardId ?? hazard?.id ?? 'course-edge' } });
        continue;
      }
    }
    if (!survival && (marble.finishCrossing?.tick === next.tick
      || (marble.lastPhysicsTick !== next.tick && marble.position.y <= next.arena.finishY + next.config.marbleRadius)))
      finishers.push(marble);
  }
  finishers.sort((left, right) => compareCrossings(left, right, next)
    || (left.roundSeedRank ?? left.id) - (right.roundSeedRank ?? right.id));
  const titleDeadheat = next.roundIndex === 4 && !survival && finishers.length > 1
    && compareCrossings(finishers[0], finishers[1], next) === 0
    ? finishers.filter(marble => compareCrossings(marble, finishers[0], next) === 0).map(marble => marble.id) : null;
  for (let first = 0; !titleDeadheat && first < finishers.length && next.qualifiedIds.length < next.currentQuota;) {
    let end = first + 1;
    while (end < finishers.length && compareCrossings(finishers[first], finishers[end], next) === 0) end++;
    const tied = finishers.slice(first, end);
    const available = next.currentQuota - next.qualifiedIds.length;
    const selected = tied.slice(0, available);
    const placement = next.qualifiedIds.length + 1;
    if (tied.length > available) events.push({ tick: next.tick, type: 'qualification-deadheat', data: {
      tiedIds: tied.map(marble => marble.id), qualifierIds: selected.map(marble => marble.id),
      tieBreakApplied: true, policy: 'seeded-exact-tie', mode: 'finish', crossingFraction: crossingFraction(tied[0], next) } });
    for (const marble of selected) {
      marble.status = 'qualified'; marble.roundStatus = 'finished'; marble.finishTick = next.tick;
      marble.finishRank = placement; marble.progressPermille = 1000;
      next.qualifiedIds.push(marble.id); next.activeIds = next.activeIds.filter(id => id !== marble.id);
      next.meaningfulEventTick = next.tick;
      events.push({ tick: next.tick, type: 'marble-qualified', data: { marbleId: marble.id,
        finishRank: marble.finishRank, crossingFraction: crossingFraction(marble, next),
        tieBreakRank: tied.length > available ? marble.roundSeedRank : undefined } });
    }
    first = end;
  }
  if (finishers.length > 0 && next.records.eligible) {
    const completedIds = [...new Set([...next.qualifiedIds, ...finishers.map(marble => marble.id)])];
    const times = completedIds.map(id => {
      const marble = next.marbles.find(candidate => candidate.id === id)!;
      return marble.finishCrossing ?? { tick: marble.finishTick ?? next.tick, numerator: 0, denominator: 1 };
    }).sort((left, right) => left.tick - right.tick
      || Number(BigInt(left.numerator) * BigInt(right.denominator) - BigInt(right.numerator) * BigInt(left.denominator)));
    for (let index = 1; index < times.length; index++) {
      const left = times[index - 1]; const right = times[index];
      const denominator = BigInt(left.denominator) * BigInt(right.denominator);
      const numerator = BigInt(right.tick - left.tick) * denominator
        + BigInt(right.numerator) * BigInt(left.denominator) - BigInt(left.numerator) * BigInt(right.denominator);
      const gap = Number((numerator * 1000n + denominator / 2n) / denominator);
      if (next.records.closestFinishGap === null || gap < next.records.closestFinishGap) next.records.closestFinishGap = gap;
    }
  }
  for (const contact of contacts) {
    if (contact.lethal) continue;
    events.push({ tick: next.tick, type: 'physics-contact', data: { kind: contact.kind, marbleId: contact.marbleId,
      otherMarbleId: contact.otherMarbleId, colliderId: contact.colliderId, impulse: contact.impulse } });
    if (contact.kind === 'bumper' && (contact.launchSpeed ?? 0) > 0)
      events.push({ tick: next.tick, type: 'marble-launched', data: { marbleId: contact.marbleId, colliderId: contact.colliderId, launchSpeed: contact.launchSpeed } });
  }
  if (titleDeadheat) {
    const queued = queueChampionshipTiebreak(next, titleDeadheat, 'finish');
    return { state: queued.state, events: [...events, ...queued.events] };
  }
  const remaining = next.qualifiedIds.length + next.activeIds.length;
  // Physics integrates [tick, tick+1]. Runtime supplies one completed interval
  // while keeping the original tick for its crossing/contact timestamps.
  const deadlineReached = next.roundTick + completedIntervals >= roundTimeLimitTicks(next);
  if (next.roundIndex === 4 && remaining > 1 && deadlineReached) {
    const resolved = next.championshipHeat === 1
      ? queueChampionshipTiebreak(next, [...next.activeIds], 'timeout') : resolveRound(next, 'deadheat-timeout', completedIntervals);
    return { state: resolved.state, events: [...events, ...resolved.events] };
  }
  const resolution = remaining === 0 ? 'no-survivors'
    : next.qualifiedIds.length >= next.currentQuota ? 'quota'
      : remaining <= next.currentQuota ? 'last-standing'
        : deadlineReached ? 'timeout' : null;
  if (resolution) {
    const resolved = resolveRound(next, resolution, completedIntervals);
    return { state: resolved.state, events: [...events, ...resolved.events] };
  }
  return { state: next, events };
}

export function advanceMarbleRound(state: MarbleState, rng: NamedRng): RuleOutput {
  const next = cloneState(state);
  const tiebreak = next.roundIndex === 4 && next.championshipHeat === 1 && next.qualifiedIds.length > 1;
  const nextRoundIndex = tiebreak ? 4 : next.roundIndex + 1;
  const activeIds = [...next.qualifiedIds].sort((a, b) => a - b);
  if (activeIds.length === 0 || nextRoundIndex > 4) throw new RangeError('invalid-round-advancement');
  if (tiebreak && (!next.championshipTiebreak
      || activeIds.length !== next.championshipTiebreak.entrantIds.length
      || activeIds.some(id => !next.championshipTiebreak!.entrantIds.includes(id))))
    throw new RangeError('invalid-championship-tiebreak-provenance');
  const arena = tiebreak ? generateChampionshipTiebreakArena(next.config, rng, activeIds.length)
    : generateMarbleArena(next.config, nextRoundIndex, rng, activeIds.length);
  if (tiebreak) { next.championshipHeat = 2; next.championshipPriorHeatTicks = next.roundTick; }
  const gridOrder = [...activeIds];
  const tieOrder = [...activeIds];
  for (let index = gridOrder.length - 1; index > 0; index--) {
    const selected = rng.nextInt(`spawn-order-${nextRoundIndex}${tiebreak ? '-heat-2' : ''}`, index + 1);
    [gridOrder[index], gridOrder[selected]] = [gridOrder[selected], gridOrder[index]];
    if (!tiebreak) {
      const tieSelected = rng.nextInt(`tie-break-order-${nextRoundIndex}`, index + 1);
      [tieOrder[index], tieOrder[tieSelected]] = [tieOrder[tieSelected], tieOrder[index]];
    }
  }
  next.roundIndex = nextRoundIndex; next.roundNumber = nextRoundIndex + 1;
  next.currentQuota = next.config.roundQuotas[nextRoundIndex]; next.roundTick = 0;
  next.roundIntroRemaining = next.config.roundIntroTicks; next.roundResultRemaining = 0;
  next.lifecycle = 'active'; next.arena = arena; next.activeIds = activeIds;
  if (!tiebreak) next.roundEntrantIds = [...activeIds];
  next.qualifiedIds = [];
  for (const marble of next.marbles) {
    if (activeIds.includes(marble.id)) {
      marble.status = 'active'; marble.roundStatus = 'racing';
      if (!tiebreak) marble.roundSeedRank = tieOrder.indexOf(marble.id) + 1;
      marble.position = { ...arena.spawnPoints[gridOrder.indexOf(marble.id)] };
      marble.velocity = { x: 0, y: 0 };
      const support = surfaceSupportAt(arena, marble.position);
      marble.elevation = support?.elevation ?? 0; marble.verticalVelocity = 0; marble.grounded = support !== null;
      marble.checkpointIndex = 0; marble.progressPermille = 0; marble.finishTick = null; marble.finishRank = null;
      marble.finishCrossing = null; marble.lastPhysicsTick = -1; marble.forceRemainderX = 0; marble.forceRemainderY = 0;
      marble.recoveryUntilTick = -1; marble.pitFallHazardId = null;
      marble.intent = 'holding-line'; marble.confidence = 'medium'; marble.lastProgressTick = next.tick;
    } else { marble.status = 'eliminated'; marble.roundStatus = 'out'; }
  }
  next.meaningfulEventTick = next.tick;
  return { state: next, events: [{ tick: next.tick, type: 'round-started', data: {
    roundIndex: nextRoundIndex, activeIds, quota: next.currentQuota, arena: arena.archetype,
    mode: arena.course?.mode ?? 'race', heatNumber: next.championshipHeat, isTiebreak: tiebreak } }] };
}
