export interface Vec2 { x: number; y: number }

export type MarbleArchetype = 'navigator' | 'sprinter' | 'bruiser' | 'survivor';
export type MarblePattern = 'dots' | 'chevron' | 'ring' | 'split';
export type MarbleIntent =
  | 'holding-line'
  | 'seeking-gap'
  | 'avoiding-sweeper'
  | 'recovering-momentum'
  | 'taking-risk-route'
  | 'defending-lane'
  | 'final-sprint';
export type ConfidenceBand = 'low' | 'medium' | 'high';
export type MarbleStatus = 'active' | 'qualified' | 'eliminated' | 'champion';
export type MarbleRoundStatus = 'waiting' | 'racing' | 'finished' | 'out';
export type MarbleLifecycle = 'active' | 'round-result' | 'tournament-result' | 'intermission' | 'quarantined';
export type RecordCategory = 'standard' | 'assisted';

export interface MarbleTraits {
  acceleration: number;
  topSpeed: number;
  tractionPermille: number;
  resiliencePermille: number;
  riskPermille: number;
  awareness: number;
  massPermille: number;
}

export interface MarbleCareer {
  tournaments: number;
  championships: number;
  qualifications: number;
}

export interface MarbleCompetitor {
  id: number;
  seedRank: number;
  name: string;
  number: number;
  palette: string;
  pattern: MarblePattern;
  icon: string;
  archetype: MarbleArchetype;
  traits: MarbleTraits;
  status: MarbleStatus;
  roundStatus: MarbleRoundStatus;
  position: Vec2;
  velocity: Vec2;
  elevation: number;
  verticalVelocity: number;
  grounded: boolean;
  /** Remember the most recent pit entry to announce a fall exactly once. */
  pitFallHazardId?: string | null;
  checkpointIndex: number;
  progressPermille: number;
  finishTick: number | null;
  finishRank: number | null;
  shieldCharges: number;
  recoveryUntilTick: number;
  intent: MarbleIntent;
  confidence: ConfidenceBand;
  lastDecisionTick: number;
  lastProgressTick: number;
  impactCount: number;
  recoveryCount: number;
  overtakes: number;
  career?: MarbleCareer;
  /** Independent seeded rank used only when measured physical results are exactly tied. */
  roundSeedRank?: number;
  /** Force residues preserve sub-millimetre-per-tick acceleration deterministically. */
  forceRemainderX?: number;
  forceRemainderY?: number;
  /** Actual finish crossing recorded by the integrator, never reconstructed from final velocity. */
  finishCrossing?: { tick: number; numerator: number; denominator: number } | null;
  /** Marks an actual solver step; positional correction alone cannot finish. */
  lastPhysicsTick?: number;
}

export interface MarbleConfig {
  rosterSize: number;
  tickRate: number;
  roundQuotas: number[];
  roundIntroTicks: number;
  roundResultTicks: number;
  roundTimeoutTicks: number;
  intermissionTicks: number;
  worldWidth: number;
  worldHeight: number;
  marbleRadius: number;
  maxSpeed: number;
  baseAcceleration: number;
  gravityPerTick: number;
  maxVerticalSpeed: number;
  frictionPermille: number;
  worldRestitutionPermille: number;
  marbleRestitutionPermille: number;
  penetrationTolerance: number;
  maxSubsteps: number;
  collisionIterations: number;
  maxContactsPerTick: number;
  maxColliders: number;
  maxEventHistory: number;
  noProgressTicks: number;
  decisionInterval: number;
  profile: 'standard' | 'safe' | 'chaos';
}

export interface ArenaBlock {
  id: string;
  kind: 'block';
  x: number;
  y: number;
  width: number;
  height: number;
  baseElevation?: number;
  collisionHeight?: number;
  slopeYPermille?: number;
}

export interface ArenaBumper {
  id: string;
  kind: 'bumper';
  x: number;
  y: number;
  radius: number;
  restitutionPermille: number;
  /** Optional deterministic vertical launch on an actual inbound bumper hit. */
  launchSpeed?: number;
  baseElevation?: number;
  collisionHeight?: number;
}

export interface ArenaHazard {
  id: string;
  kind: 'pit' | 'kill-zone';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ArenaWindZone {
  id: string;
  kind: 'wind';
  x: number;
  y: number;
  width: number;
  height: number;
  forceX: number;
  forceY: number;
}

export interface ArenaSweeper {
  id: string;
  kind: 'sweeper';
  baseX: number;
  baseY: number;
  width: number;
  height: number;
  axis: 'x' | 'y';
  amplitude: number;
  periodTicks: number;
  phaseTicks: number;
  restitutionPermille: number;
  baseElevation?: number;
  collisionHeight?: number;
}

export interface ArenaSurface {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Height at (x,y); slopes are rise/run in permille. */
  baseElevation: number;
  slopeXPermille: number;
  slopeYPermille: number;
  deactivatesAtRoundTick?: number;
}

export interface ArenaRotor {
  id: string;
  x: number;
  y: number;
  centerElevation: number;
  halfLength: number;
  radius: number;
  periodTicks: number;
  phaseTicks: number;
  direction: 1 | -1;
  startsAtRoundTick?: number;
}

export interface ArenaCourse {
  mode: 'race' | 'survival';
  title: string;
  killElevation: number;
}

export interface RotorTransform {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  centerElevation: number;
  velocityAX: number;
  velocityAY: number;
  velocityBX: number;
  velocityBY: number;
}

export interface ArenaRamp {
  id: string;
  kind: 'ramp';
  x: number;
  y: number;
  width: number;
  height: number;
  axis: 'x' | 'y';
  startElevation: number;
  endElevation: number;
}

export type RoundArchetype = 'seeding-sprint' | 'gate-gauntlet' | 'hazard-circuit' | 'final-four' | 'championship';

export interface ArenaFeatures {
  archetype: RoundArchetype;
  colliderCount: number;
  expectedContactLoad: number;
  bottlenecks: number;
  hazardDensityPermille: number;
  windIntensity: number;
  routeAsymmetryPermille: number;
  difficultyScore: number;
}

export interface MarbleArena {
  schemaVersion: 3;
  generatorVersion: 'marble-arena-v3';
  id: string;
  roundIndex: number;
  archetype: RoundArchetype;
  width: number;
  height: number;
  spawnY: number;
  finishY: number;
  spawnPoints: Vec2[];
  checkpoints: Vec2[];
  safeLanes: number[];
  obstacles: ArenaBlock[];
  bumpers: ArenaBumper[];
  hazards: ArenaHazard[];
  windZones: ArenaWindZone[];
  sweepers: ArenaSweeper[];
  ramps: ArenaRamp[];
  course?: ArenaCourse;
  surfaces?: ArenaSurface[];
  rotors?: ArenaRotor[];
  features: ArenaFeatures;
  repairCount: number;
  fallbackUsed: boolean;
}

export type ArenaValidationCode =
  | 'world-bounds'
  | 'spawn-count'
  | 'spawn-overlap'
  | 'spawn-out-of-bounds'
  | 'finish-order'
  | 'collider-budget'
  | 'contact-budget'
  | 'safe-lane-blocked'
  | 'geometry-out-of-bounds';

export interface ArenaValidationIssue {
  code: ArenaValidationCode;
  entityId?: string;
  detail: string;
}

export interface ArenaValidationReport {
  valid: boolean;
  issues: ArenaValidationIssue[];
  features: ArenaFeatures;
}

export interface MarbleAction {
  marbleId: number;
  steerX: number;
  steerY: number;
  boostPermille: number;
  intent: MarbleIntent;
  confidence: ConfidenceBand;
}

export type ContactKind = 'world' | 'obstacle' | 'bumper' | 'sweeper' | 'marble' | 'rotor' | 'pit-wall' | 'surface' | 'hazard';

export interface PhysicsContact {
  key: string;
  kind: ContactKind;
  marbleId: number;
  otherMarbleId?: number;
  colliderId?: string;
  /** Only populated for an actual grounded spring-bumper collision. */
  launchSpeed?: number;
  impulse: number;
  /** Chronological terminal trigger; never a cosmetic contact or result override. */
  lethal?: { numerator: number; denominator: number; cause: string; hazardId: string };
}

export interface IntegrityIssue {
  code: 'numeric-range' | 'contact-overflow' | 'duplicate-marble-id' | 'state-invariant';
  detail: string;
}

export interface PhysicsStepResult {
  state: MarbleState;
  contacts: PhysicsContact[];
  integrityIssue?: IntegrityIssue;
}

export interface MarbleRoundResult {
  roundIndex: number;
  roundNumber: number;
  qualifierIds: number[];
  eliminatedIds: number[];
  resolution: 'quota' | 'timeout' | 'last-standing' | 'no-survivors' | 'deadheat-timeout';
  durationTicks: number;
}

export type MarbleResult =
  | { kind: 'champion'; championId: number; tournamentTicks: number; recordCategory: RecordCategory }
  | { kind: 'no-winner'; reason: 'no-survivors' | 'unresolved-deadheat'; tournamentTicks: number; recordCategory: RecordCategory }
  | { kind: 'technical'; reason: string; tournamentTicks: number; recordCategory: RecordCategory };

export interface MarbleSeasonResult {
  runIndex: number;
  kind: 'champion' | 'no-winner';
  championId: number | null;
  tournamentTicks: number;
}

export interface MarbleSeason {
  id: string;
  completedTournaments: number;
  recentResults: MarbleSeasonResult[];
}

export interface MarbleRecords {
  eligible: boolean;
  category: RecordCategory;
  fastestTournamentTicks: number | null;
  /** Smallest measured adjacent finish interval, in 1/1000 tick (milliticks). */
  closestFinishGap: number | null;
  championStreak: number;
  lastChampionId: number | null;
}

export interface MarbleInfluenceState {
  recordCategory: RecordCategory;
  globalWindX: number;
  globalWindY: number;
  effectUntilTick: number;
}

export interface MarbleState {
  schemaVersion: 1;
  determinismVersion: 'marble-physics-v5';
  runId: string;
  rootSeed: string;
  tournamentSeed: string;
  runIndex: number;
  tick: number;
  tournamentTick: number;
  roundTick: number;
  lifecycle: MarbleLifecycle;
  roundIndex: number;
  championshipHeat: 1 | 2;
  championshipPriorHeatTicks: number;
  /** Durable reason and actual entrants for the single declared extra title heat. */
  championshipTiebreak: { reason: 'finish' | 'timeout'; entrantIds: number[] } | null;
  roundNumber: number;
  currentQuota: number;
  roundIntroRemaining: number;
  roundResultRemaining: number;
  intermissionRemaining: number;
  config: MarbleConfig;
  arena: MarbleArena;
  marbles: MarbleCompetitor[];
  activeIds: number[];
  roundEntrantIds: number[];
  qualifiedIds: number[];
  eliminatedIds: number[];
  roundResults: MarbleRoundResult[];
  result?: MarbleResult;
  records: MarbleRecords;
  season: MarbleSeason;
  influence: MarbleInfluenceState;
  meaningfulEventTick: number;
  droppedEvents: number;
  integrityIssue?: IntegrityIssue;
}

export interface MarbleEvent {
  seq: number;
  tick: number;
  type: string;
  data?: Record<string, unknown>;
}
