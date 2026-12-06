import type {AdventureLandmark} from './types';

export interface BallastTrolley {id:string;cell:number;mass:1|2;lastMovedTick:number}
export interface BallastPlate {id:string;cell:number;requiredMass:1|2}
export interface BallastPush {id:string;from:number;to:number;actorFrom:number;tick:number}
export interface BallastWorld {
  version:1;
  variant:number;
  grammar:'crossing'|'long-siding'|'dogleg';
  solved:boolean;
  // Private historical evidence survives legitimate return-winch rewinds.
  // It is never a planning input or part of public observation.
  releaseProof:{tick:number;pushes:BallastPush[]}|null;
  trolleys:BallastTrolley[];
  plates:BallastPlate[];
  railCells:number[];
  winch:{id:string;cell:number};
  pushHistory:BallastPush[];
  bridgeId:string;
  landmarks:AdventureLandmark[];
  coverCells:number[];
}
export interface KnownBallastTrolley extends BallastTrolley {lastSeenTick:number}
export interface KnownBallastPlate extends BallastPlate {engaged:boolean;lastSeenTick:number}
export interface BallastKnowledge {
  version:1;
  lastCounterTick:number|null;
  trolleys:Record<string,KnownBallastTrolley>;
  plates:Record<string,KnownBallastPlate>;
  railCells:number[];
  winch:{id:string;cell:number;instructionsRead:boolean}|null;
  // Proprioceptive memory of Pip's own accepted pushes; never a solver witness.
  returnTrail:BallastPush[];
}
export interface BallastObservation {
  version:1;
  lastCounterTick:number|null;
  trolleys:KnownBallastTrolley[];
  plates:KnownBallastPlate[];
  railCells:number[];
  winch:BallastKnowledge['winch'];
  pendingReturns:number;
}
export const BALLAST_HISTORY_LIMIT=96;
export const BALLAST_SEARCH_LIMIT=1800;
