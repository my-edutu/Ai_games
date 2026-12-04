import type { ArenaCourse, ArenaRotor, ArenaSurface, MarbleArchetype, MarbleCareer,
  MarbleLifecycle, MarblePattern, MarbleSeason, RotorTransform, RoundArchetype } from '../state/types';

export type MarblePresentationStatus =
  | 'racing'
  | 'near-finish'
  | 'threatened'
  | 'recovering'
  | 'qualified'
  | 'eliminated'
  | 'champion';

export interface MarblePresentationCompetitor {
  readonly id: number;
  readonly number: number;
  readonly name: string;
  readonly palette: string;
  readonly pattern: MarblePattern;
  readonly archetype: MarbleArchetype;
  readonly status: MarblePresentationStatus;
  readonly x: number;
  readonly y: number;
  readonly velocityX: number;
  readonly velocityY: number;
  readonly elevation: number;
  readonly verticalVelocity: number;
  readonly grounded: boolean;
  readonly radius: number;
  readonly supportElevation: number | null;
  readonly career: Readonly<MarbleCareer>;
  readonly progressPermille: number;
  readonly finishRank: number | null;
  readonly shieldCharges: number;
  readonly recoveryUntilTick: number;
}

export interface MarblePresentationEvent {
  readonly seq: number;
  readonly tick: number;
  readonly type: string;
  readonly data: Readonly<Record<string, string | number | boolean | null | ReadonlyArray<number>>>;
}

export interface MarblePresentationArena {
  readonly id: string;
  readonly archetype: RoundArchetype;
  readonly width: number;
  readonly height: number;
  readonly finishY: number;
  readonly course?: Readonly<ArenaCourse & { elapsedTicks: number; timeLimitTicks: number }>;
  readonly surfaces: ReadonlyArray<Readonly<ArenaSurface & { active: boolean }>>;
  readonly rotors: ReadonlyArray<Readonly<ArenaRotor & RotorTransform>>;
  readonly hazards: ReadonlyArray<Readonly<{ id: string; kind: string; x: number; y: number; width: number; height: number }>>;
  readonly obstacles: ReadonlyArray<Readonly<{ id: string; x: number; y: number; width: number; height: number;
    baseElevation: number; collisionHeight: number; slopeYPermille: number }>>;
  readonly bumpers: ReadonlyArray<Readonly<{ id: string; x: number; y: number; radius: number; launchSpeed?: number;
    baseElevation: number; collisionHeight: number }>>;
  readonly sweepers: ReadonlyArray<Readonly<{ id: string; baseX: number; baseY: number; x: number; y: number;
    width: number; height: number; axis: 'x' | 'y'; amplitude: number; periodTicks: number; phaseTicks: number;
    baseElevation: number; collisionHeight: number }>>;
  /** Public force field parameters for visualizing real arena wind, never secrets. */
  readonly windZones: ReadonlyArray<Readonly<{ id: string; x: number; y: number; width: number; height: number; forceX: number; forceY: number }>>;
    readonly ramps: ReadonlyArray<Readonly<{ id: string; kind: 'ramp'; x: number; y: number; width: number; height: number; axis: 'x' | 'y'; startElevation: number; endElevation: number }>>;
}

export interface MarblePresentationSnapshot {
  readonly version: 1;
  readonly tick: number;
  readonly tickRate: number;
  readonly lifecycle: MarbleLifecycle;
  readonly runIndex: number;
  readonly records: Readonly<{ fastestTournamentTicks: number | null; closestFinishGapMilliticks: number | null;
    championStreak: number; lastChampionId: number | null }>;
  readonly tournamentTicks: number;
  readonly tournamentFormat: Readonly<{ entrants: number; quotas: ReadonlyArray<number> }>;
  readonly season: Readonly<MarbleSeason>;
  readonly result: Readonly<{ kind: 'champion' | 'no-winner' | 'technical'; championId: number | null; reason: string | null }> | null;
  readonly round: Readonly<{
    index: number;
    number: number;
    quota: number;
    entrantCount: number;
    remaining: number;
    qualified: number;
    mode: 'race' | 'survival';
    roundTick: number;
    elapsedTicks: number;
    introRemaining: number;
    resultRemaining: number;
    timeoutTicks: number;
    heatNumber: number;
    isTiebreak: boolean;
    tiebreakReason: 'finish' | 'timeout' | null;
  }>;
  readonly arena: MarblePresentationArena;
  readonly marbles: ReadonlyArray<MarblePresentationCompetitor>;
  readonly leaderboard: ReadonlyArray<Readonly<{ id: number; number: number; name: string; status: MarblePresentationStatus; progressPermille: number; finishRank: number | null }>>;
  readonly camera: Readonly<{
    leaderId: number | null;
    dangerIds: ReadonlyArray<number>;
    contestedQualificationIds: ReadonlyArray<number>;
    championId: number | null;
  }>;
  readonly events: ReadonlyArray<MarblePresentationEvent>;
}
