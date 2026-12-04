import { checksum } from '../../../../packages/replay/src/index';
import { NamedRng, type RngSnapshot } from '../../../../packages/seeded-rng/src/index';
import { parseMarbleConfig } from '../config/schema';
import { createMarbleRoster } from '../generation/roster';
import { MarbleRuntime, marbleStateChecksum } from '../runtime/run';
import type { MarbleConfig, MarbleEvent, MarbleState } from '../state/types';

export interface MarbleSnapshotPayload {
  config: MarbleConfig;
  rootSeed: string;
  state: MarbleState;
  rng: RngSnapshot;
  nextEventSequence: number;
  pendingEvents: MarbleEvent[];
}

export interface MarbleSnapshot {
  schemaVersion: 1;
  gameId: 'marble-survival';
  deterministicVersion: 'marble-physics-v5';
  createdAtTick: number;
  stateChecksum: string;
  payload: MarbleSnapshotPayload;
  checksum: string;
}

export class MarbleSnapshotError extends Error {
  constructor(public readonly code: 'schema' | 'version' | 'checksum' | 'state' | 'events', message: string) {
    super(message);
    this.name = 'MarbleSnapshotError';
  }
}

function stateInvariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new MarbleSnapshotError('state', message);
}

function integerInRange(value: number, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): boolean {
  return Number.isSafeInteger(value) && value >= minimum && value <= maximum;
}

function validateFiniteNumbers(value: unknown, path = 'state'): void {
  if (typeof value === 'number') stateInvariant(Number.isFinite(value), `Non-finite authoritative number at ${path}.`);
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) validateFiniteNumbers(child, `${path}.${key}`);
  }
}

function validateState(state: MarbleState, config: MarbleConfig, rootSeed: string): void {
  stateInvariant(state && typeof state === 'object', 'Missing state payload.');
  validateFiniteNumbers(state);
  if (state.schemaVersion !== 1 || state.determinismVersion !== 'marble-physics-v5') {
    throw new MarbleSnapshotError('version', `Unsupported state version ${state.determinismVersion}; expected marble-physics-v5.`);
  }
  stateInvariant(state.config && typeof state.config === 'object'
    && checksum(state.config) === checksum(config), 'State configuration does not match snapshot configuration.');
  stateInvariant(state.arena && typeof state.arena === 'object', 'Missing arena.');
  stateInvariant(state.rootSeed === rootSeed && integerInRange(state.runIndex), 'Invalid season seed or run index.');
  const tournamentSeed = state.runIndex === 0 ? rootSeed : `${rootSeed}:tournament:${state.runIndex}`;
  stateInvariant(state.tournamentSeed === tournamentSeed, 'Tournament seed does not match the run index.');
  stateInvariant(state.runId === `marble-${state.runIndex}-${checksum({ rootSeed, tournamentSeed })}`, 'Run identifier does not match the tournament.');
  stateInvariant(['active', 'round-result', 'tournament-result', 'intermission', 'quarantined'].includes(state.lifecycle), 'Invalid lifecycle.');
  for (const tick of [state.tick, state.tournamentTick, state.roundTick, state.meaningfulEventTick, state.droppedEvents]) {
    stateInvariant(integerInRange(tick), 'Invalid logical tick or event counter.');
  }
  stateInvariant(integerInRange(state.roundIntroRemaining, 0, config.roundIntroTicks)
    && integerInRange(state.roundResultRemaining, 0, config.roundResultTicks)
    && integerInRange(state.intermissionRemaining, 0, config.intermissionTicks), 'Invalid lifecycle countdown.');
  stateInvariant(Array.isArray(state.marbles) && state.marbles.length === config.rosterSize
    && state.marbles.every(marble => marble && typeof marble === 'object'), 'Invalid season roster.');
  const identifiers = new Set(state.marbles.map(marble => marble.id));
  stateInvariant(identifiers.size === state.marbles.length && state.marbles.every(marble => integerInRange(marble.id, 0, config.rosterSize - 1)), 'Invalid or duplicate marble identifiers.');
  const known = (id: number) => identifiers.has(id);
  const validIds = (ids: number[]): boolean => Array.isArray(ids) && ids.length <= config.rosterSize
    && new Set(ids).size === ids.length && ids.every(known);
  for (const ids of [state.activeIds, state.roundEntrantIds, state.qualifiedIds, state.eliminatedIds]) {
    stateInvariant(validIds(ids), 'Invalid or unknown marble identifiers in round membership.');
  }
  const memberships = [...state.activeIds, ...state.qualifiedIds, ...state.eliminatedIds];
  stateInvariant(memberships.length === config.rosterSize && new Set(memberships).size === config.rosterSize,
    'Active, qualified, and eliminated membership must form one disjoint roster.');
  stateInvariant([...state.activeIds, ...state.qualifiedIds].every(id => state.roundEntrantIds.includes(id)),
    'Current contenders must be entrants in this round.');
  stateInvariant(state.marbles.every(marble => state.activeIds.includes(marble.id)
    ? marble.status === 'active' && marble.roundStatus === 'racing'
    : state.qualifiedIds.includes(marble.id)
      ? (marble.status === 'qualified' || marble.status === 'champion') && marble.roundStatus === 'finished'
      : marble.status === 'eliminated' && marble.roundStatus === 'out'), 'Marble status contradicts round membership.');
  if (!integerInRange(state.roundIndex, 0, 4) || state.roundNumber !== state.roundIndex + 1) throw new MarbleSnapshotError('state', 'Invalid round state.');
  stateInvariant((state.championshipHeat === 1 || state.championshipHeat === 2)
    && integerInRange(state.championshipPriorHeatTicks)
    && (state.championshipHeat === 1 ? state.championshipPriorHeatTicks === 0
      : state.roundIndex === 4 && state.arena.course?.mode === 'survival'), 'Invalid bounded championship heat.');
  const tiebreak = state.championshipTiebreak;
  stateInvariant(tiebreak === null || (tiebreak && typeof tiebreak === 'object'
    && (tiebreak.reason === 'finish' || tiebreak.reason === 'timeout')
    && validIds(tiebreak.entrantIds) && tiebreak.entrantIds.length >= 2
    && state.roundIndex === 4 && tiebreak.entrantIds.every(id => state.roundEntrantIds.includes(id))),
  'Invalid championship tiebreak provenance or entrants.');
  stateInvariant(state.championshipHeat === 1 || tiebreak !== null,
    'A second championship heat requires durable tiebreak provenance.');
  if (tiebreak) stateInvariant(state.championshipHeat === 1
    ? state.lifecycle === 'round-result' && state.qualifiedIds.length === tiebreak.entrantIds.length
      && state.qualifiedIds.every(id => tiebreak.entrantIds.includes(id))
    : [...state.activeIds, ...state.qualifiedIds].every(id => tiebreak.entrantIds.includes(id)),
  'Current championship heat membership contradicts its declared entrants.');
  if (state.currentQuota !== state.config.roundQuotas[state.roundIndex]) throw new MarbleSnapshotError('state', 'Round quota does not match configuration.');
  stateInvariant(Array.isArray(state.roundResults) && state.roundResults.length <= 5, 'Invalid round history.');
  let previousRound = -1;
  for (const result of state.roundResults) {
    stateInvariant(result && integerInRange(result.roundIndex, previousRound + 1, state.roundIndex)
      && result.roundNumber === result.roundIndex + 1
      && validIds(result.qualifierIds) && validIds(result.eliminatedIds)
      && result.qualifierIds.every(id => !result.eliminatedIds.includes(id))
      && ['quota', 'timeout', 'last-standing', 'no-survivors', 'deadheat-timeout'].includes(result.resolution)
      && integerInRange(result.durationTicks), 'Invalid round result.');
    previousRound = result.roundIndex;
  }
  stateInvariant(state.season && state.season.id === `marble-season-${checksum({ rootSeed })}`
    && integerInRange(state.season.completedTournaments, 0, state.runIndex + 1)
    && Array.isArray(state.season.recentResults)
    && state.season.recentResults.length === Math.min(32, state.season.completedTournaments), 'Invalid bounded season history.');
  let previousRun = -1;
  for (const result of state.season.recentResults) {
    stateInvariant(result && integerInRange(result.runIndex, previousRun + 1, state.runIndex)
      && integerInRange(result.tournamentTicks)
      && ((result.kind === 'champion' && result.championId !== null && known(result.championId))
        || (result.kind === 'no-winner' && result.championId === null)), 'Invalid season result.');
    previousRun = result.runIndex;
  }
  stateInvariant(state.records && typeof state.records.eligible === 'boolean'
    && ['standard', 'assisted'].includes(state.records.category)
    && integerInRange(state.records.championStreak)
    && (state.records.lastChampionId === null || known(state.records.lastChampionId))
    && (state.records.fastestTournamentTicks === null || integerInRange(state.records.fastestTournamentTicks))
    && (state.records.closestFinishGap === null || (Number.isFinite(state.records.closestFinishGap) && state.records.closestFinishGap >= 0)), 'Invalid season records.');
  if (state.result) {
    stateInvariant(integerInRange(state.result.tournamentTicks) && ['standard', 'assisted'].includes(state.result.recordCategory), 'Invalid tournament result.');
    stateInvariant((state.result.kind === 'champion' && known(state.result.championId))
      || (state.result.kind === 'no-winner' && ['no-survivors', 'unresolved-deadheat'].includes(state.result.reason))
      || (state.result.kind === 'technical' && typeof state.result.reason === 'string'), 'Invalid tournament outcome.');
  }
  const recordedResult = state.season.recentResults.find(result => result.runIndex === state.runIndex);
  if (state.lifecycle === 'active' || state.lifecycle === 'round-result') {
    stateInvariant(state.result === undefined && recordedResult === undefined, 'An unfinished tournament cannot have a terminal result.');
  } else if (state.lifecycle === 'quarantined') {
    stateInvariant(state.result?.kind === 'technical' && recordedResult === undefined && !state.records.eligible,
      'A quarantined tournament must be an ineligible technical outcome outside the season results.');
  } else {
    stateInvariant(state.result && state.result.kind !== 'technical' && recordedResult
      && recordedResult.kind === state.result.kind && recordedResult.tournamentTicks === state.result.tournamentTicks
      && recordedResult.championId === (state.result.kind === 'champion' ? state.result.championId : null),
    'A completed tournament must match its single recorded season result.');
  }
  stateInvariant(state.lifecycle === 'round-result' || state.roundResultRemaining === 0, 'Round-result countdown is outside its lifecycle.');
  stateInvariant(state.lifecycle === 'intermission' || state.intermissionRemaining === 0, 'Intermission countdown is outside its lifecycle.');
  const expectedRoster = createMarbleRoster(config, NamedRng.fromSeed(`${rootSeed}:roster`));
  const ranks = state.roundEntrantIds.map(id => state.marbles.find(marble => marble.id === id)!.roundSeedRank);
  stateInvariant(ranks.every(rank => rank !== undefined && integerInRange(rank, 1, state.roundEntrantIds.length))
    && new Set(ranks).size === ranks.length, 'Invalid per-round seeded tie ranks.');
  let championshipCount = 0;
  for (const marble of state.marbles) {
    const expected = expectedRoster[marble.id];
    stateInvariant(['seedRank', 'name', 'number', 'palette', 'pattern', 'icon', 'archetype'].every(key =>
      marble[key as keyof typeof marble] === expected[key as keyof typeof expected])
      && marble.traits && typeof marble.traits === 'object' && checksum(marble.traits) === checksum(expected.traits),
    `Marble ${marble.id} identity or personality does not match the season seed.`);
    if (!marble.position || !integerInRange(marble.position.x, -10_000_000, 10_000_000) || !integerInRange(marble.position.y, -10_000_000, 10_000_000)) {
      throw new MarbleSnapshotError('state', `Marble ${marble.id} position is outside deterministic range.`);
    }
    // Open v5 platforms allow real falls beside the course as well as through
    // authored pits. The deterministic numeric envelope, not pit membership,
    // bounds elevation; the rules own the course's kill plane.
    if (!integerInRange(marble.elevation, -10_000_000, 10_000_000)) {
      throw new MarbleSnapshotError('state', `Marble ${marble.id} elevation is outside deterministic range.`);
    }
    if (marble.elevation < 0 && marble.status !== 'eliminated') {
      const openFall = state.arena.course
        ? marble.elevation > state.arena.course.killElevation
        : state.arena.hazards.some(hazard => hazard.kind === 'pit'
          && marble.position.x >= hazard.x && marble.position.x <= hazard.x + hazard.width
          && marble.position.y >= hazard.y && marble.position.y <= hazard.y + hazard.height);
      stateInvariant(!marble.grounded && openFall, `Marble ${marble.id} negative elevation is not a live physical fall.`);
    }
    if (!integerInRange(marble.verticalVelocity, -config.maxVerticalSpeed, config.maxVerticalSpeed)) {
      throw new MarbleSnapshotError('state', `Marble ${marble.id} vertical velocity is outside deterministic range.`);
    }
    if (typeof marble.grounded !== 'boolean') throw new MarbleSnapshotError('state', `Marble ${marble.id} grounded state is invalid.`);
    stateInvariant(marble.velocity && integerInRange(marble.velocity.x, -10_000_000, 10_000_000)
      && integerInRange(marble.velocity.y, -10_000_000, 10_000_000), `Marble ${marble.id} velocity is invalid.`);
    stateInvariant(marble.career && marble.career.tournaments === state.season.completedTournaments
      && integerInRange(marble.career.championships, 0, marble.career.tournaments)
      && integerInRange(marble.career.qualifications), `Marble ${marble.id} career is invalid.`);
    const recentChampionships = state.season.recentResults.filter(result => result.championId === marble.id).length;
    const currentQualifications = state.roundResults.filter(result => result.qualifierIds.includes(marble.id)).length;
    stateInvariant(marble.career.championships >= recentChampionships
      && (state.season.completedTournaments > 32 || marble.career.championships === recentChampionships)
      && marble.career.qualifications >= Math.max(currentQualifications, marble.career.championships)
      && marble.career.qualifications <= state.season.completedTournaments * 5 + (recordedResult ? 0 : state.roundResults.length),
    `Marble ${marble.id} career does not reconcile with tournament history.`);
    championshipCount += marble.career.championships;
    for (const remainder of [marble.forceRemainderX, marble.forceRemainderY]) {
      stateInvariant(remainder === undefined || integerInRange(remainder, -10_000_000, 10_000_000), `Marble ${marble.id} force remainder is invalid.`);
    }
    stateInvariant(marble.lastPhysicsTick === undefined || integerInRange(marble.lastPhysicsTick, -1, state.tick),
      `Marble ${marble.id} last physics tick is invalid.`);
    if (marble.finishCrossing) stateInvariant(integerInRange(marble.finishCrossing.tick, 0, state.tick)
      && integerInRange(marble.finishCrossing.denominator, 1)
      && integerInRange(marble.finishCrossing.numerator, 0, marble.finishCrossing.denominator), `Marble ${marble.id} finish crossing is invalid.`);
  }
  stateInvariant(championshipCount <= state.season.completedTournaments, 'Season championships exceed completed tournaments.');
  stateInvariant(state.records.lastChampionId === null
    ? state.records.championStreak === 0
    : state.records.championStreak > 0
      && state.records.championStreak <= state.marbles.find(marble => marble.id === state.records.lastChampionId)!.career!.championships,
  'Champion streak does not reconcile with the recorded career.');
  stateInvariant(state.arena && typeof state.arena === 'object', 'Missing arena.');
  if (state.arena.course) {
    stateInvariant(['race', 'survival'].includes(state.arena.course.mode)
      && typeof state.arena.course.title === 'string'
      && integerInRange(state.arena.course.killElevation, -10_000_000, 10_000_000)
      && Array.isArray(state.arena.surfaces) && state.arena.surfaces.length <= config.maxColliders
      && Array.isArray(state.arena.rotors) && state.arena.rotors.length <= config.maxColliders, 'Invalid physical course contract.');
    const geometryIds = new Set<string>();
    for (const surface of state.arena.surfaces) {
      stateInvariant(surface && typeof surface.id === 'string' && !geometryIds.has(surface.id)
        && [surface.x, surface.y, surface.baseElevation, surface.slopeXPermille, surface.slopeYPermille].every(value => integerInRange(value, -10_000_000, 10_000_000))
        && integerInRange(surface.width, 1, 10_000_000) && integerInRange(surface.height, 1, 10_000_000)
        && (surface.deactivatesAtRoundTick === undefined || integerInRange(surface.deactivatesAtRoundTick)), 'Invalid support surface.');
      geometryIds.add(surface.id);
    }
    for (const rotor of state.arena.rotors) {
      stateInvariant(rotor && typeof rotor.id === 'string' && !geometryIds.has(rotor.id)
        && [rotor.x, rotor.y, rotor.centerElevation].every(value => integerInRange(value, -10_000_000, 10_000_000))
        && integerInRange(rotor.halfLength, 1, 10_000_000) && integerInRange(rotor.radius, 1, 10_000_000)
        && integerInRange(rotor.periodTicks, 1) && integerInRange(rotor.phaseTicks)
        && (rotor.startsAtRoundTick === undefined || integerInRange(rotor.startsAtRoundTick))
        && (rotor.direction === 1 || rotor.direction === -1), 'Invalid rotor geometry.');
      geometryIds.add(rotor.id);
    }
  }
}

function validateEvents(events: MarbleEvent[], nextSequence: number): void {
  if (!Array.isArray(events) || !integerInRange(nextSequence)) throw new MarbleSnapshotError('events', 'Invalid event payload.');
  let previous = -1;
  for (const event of events) {
    if (!event || !integerInRange(event.seq) || event.seq <= previous || event.seq >= nextSequence
        || !integerInRange(event.tick) || typeof event.type !== 'string') throw new MarbleSnapshotError('events', 'Pending event sequence is invalid.');
    previous = event.seq;
  }
}

export function createMarbleSnapshot(runtime: MarbleRuntime): MarbleSnapshot {
  // Validate before JSON conversion: JSON changes NaN/Infinity to null, which
  // must never turn damaged authority into an apparently valid checkpoint.
  validateState(runtime.state, runtime.config, runtime.rootSeed);
  validateFiniteNumbers(runtime.getPendingEvents(), 'pendingEvents');
  const payload: MarbleSnapshotPayload = JSON.parse(JSON.stringify({
    config: runtime.config,
    rootSeed: runtime.rootSeed,
    state: runtime.state,
    rng: runtime.rng.snapshot(),
    nextEventSequence: runtime.getNextEventSequence(),
    pendingEvents: runtime.getPendingEvents()
  }));
  const partial = {
    schemaVersion: 1 as const,
    gameId: 'marble-survival' as const,
    deterministicVersion: 'marble-physics-v5' as const,
    createdAtTick: runtime.state.tick,
    stateChecksum: marbleStateChecksum(payload.state),
    payload
  };
  return { ...partial, checksum: checksum(partial) };
}

export function restoreMarbleSnapshot(snapshot: MarbleSnapshot): MarbleRuntime {
  if (!snapshot || snapshot.schemaVersion !== 1 || snapshot.gameId !== 'marble-survival') throw new MarbleSnapshotError('schema', 'Unsupported snapshot schema.');
  if (snapshot.deterministicVersion !== 'marble-physics-v5') {
    throw new MarbleSnapshotError('version', `Unsupported deterministic version ${snapshot.deterministicVersion}; v4 snapshots cannot resume under marble-physics-v5.`);
  }
  const { checksum: provided, ...partial } = snapshot;
  if (checksum(partial) !== provided) throw new MarbleSnapshotError('checksum', 'Snapshot checksum mismatch.');
  stateInvariant(snapshot.payload && typeof snapshot.payload.rootSeed === 'string', 'Missing snapshot payload or root seed.');
  let config: MarbleConfig;
  try { config = parseMarbleConfig(snapshot.payload.config); }
  catch { throw new MarbleSnapshotError('state', 'Invalid snapshot configuration.'); }
  validateState(snapshot.payload.state, config, snapshot.payload.rootSeed);
  stateInvariant(snapshot.createdAtTick === snapshot.payload.state.tick, 'Snapshot tick does not match its state.');
  stateInvariant(snapshot.payload.rng && snapshot.payload.rng.seed === snapshot.payload.state.tournamentSeed
    && snapshot.payload.rng.streams && typeof snapshot.payload.rng.streams === 'object'
    && !Array.isArray(snapshot.payload.rng.streams)
    && Object.values(snapshot.payload.rng.streams).every(value => integerInRange(value, 0, 0xffff_ffff)), 'Invalid tournament random streams.');
  stateInvariant(snapshot.payload.pendingEvents?.length <= config.maxEventHistory, 'Pending event history exceeds its budget.');
  validateEvents(snapshot.payload.pendingEvents, snapshot.payload.nextEventSequence);
  validateFiniteNumbers(snapshot.payload.pendingEvents, 'pendingEvents');
  if (marbleStateChecksum(snapshot.payload.state) !== snapshot.stateChecksum) throw new MarbleSnapshotError('checksum', 'State checksum mismatch.');
  const payload: MarbleSnapshotPayload = JSON.parse(JSON.stringify(snapshot.payload));
  payload.state.config = config;
  return MarbleRuntime.restore(config, payload.rootSeed, payload.state, NamedRng.restore(payload.rng), payload.nextEventSequence, payload.pendingEvents);
}
