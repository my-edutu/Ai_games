export type GuardianMode = 'patrol' | 'investigate' | 'pursue' | 'search' | 'stunned';
export interface GuardianBrain {
  mode: GuardianMode;
  lastKnownCell: number | null;
  evidenceTick: number;
  searchUntilTick: number;
  suspicion: number;
  facing: number;
  homeCell: number;
  patrolCursor: number;
}
export interface ResonanceDial {id: string; cell: number; symbol: 'tide'|'sun'; setting: number; modulus: 3; lastTurnTick: number}
export interface ResonanceFact {kind: 'tide'|'sun-offset'; value: number; modulus: 3}
export interface ResonanceInscription {id: string; cell: number; title: string; fact: ResonanceFact}
export interface AdventureLandmark {id: string; title: string; style: 'landing'|'orrery'|'archive'|'conservatory'|'ballast'|'winch'; cells: number[]}
export interface ResonanceWorld {
  version: 1;
  variant: number;
  targetSetting: number;
  offset: number;
  solved: boolean;
  dials: ResonanceDial[];
  inscriptions: ResonanceInscription[];
  landmarks: AdventureLandmark[];
  coverCells: number[];
  bridgeId: string;
}
export interface KnownInscription {id: string; cell: number; title: string; read: boolean; fact?: ResonanceFact}
export interface AdventureKnowledge {
  version: 1;
  ballast?:import('./ballast-types').BallastKnowledge;
  readIds: string[];
  dials: Record<string,ResonanceDial>;
  inscriptions: Record<string,KnownInscription>;
  landmarks: Record<string,AdventureLandmark>;
  coverCells: number[];
  bridge: {id: string; a: number; b: number; open: boolean} | null;
  checkpointCell: number;
  recoveries: number;
  failedCoverCells: number[];
  hidden: boolean;
  lastNoise: {cell: number; tick: number; strength: number} | null;
  lastAction: {kind: 'travel'|'read'|'tune'|'hide'|'recover'|'push'|'return'; cell: number; tick: number; label: string};
  dangerMemory: Record<string,{cell: number; tick: number; mode: GuardianMode}>;
  experiments: number;
}
export interface AdventureObservation {
  version: 1;
  ballast?:import('./ballast-types').BallastObservation;
  title: string;
  dials: ResonanceDial[];
  inscriptions: KnownInscription[];
  landmarks: AdventureLandmark[];
  coverCells: number[];
  bridge: {id: string; a: number; b: number; open: boolean} | null;
  checkpointCell: number;
  recoveries: number;
  failedCoverCells: number[];
  hidden: boolean;
  activity: AdventureKnowledge['lastAction'];
  experiments: number;
  dangerMemory: Array<{id: string; cell: number; tick: number; mode: GuardianMode}>;
}
