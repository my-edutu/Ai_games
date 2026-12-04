import type { ArenaRotor, ArenaSurface, MarbleArena, MarbleState, RotorTransform, Vec2 } from '../state/types';
import { divideRound } from './fixed';

export interface SurfaceSupport {
  elevation: number;
  slopeXPermille: number;
  slopeYPermille: number;
  surfaceId: string;
}

export function courseLiveTick(state: MarbleState): number {
  return Math.max(0, state.roundTick - state.config.roundIntroTicks);
}

export function roundTimeLimitTicks(state: MarbleState): number {
  return state.roundIndex === 4 && state.championshipHeat === 2
    ? Math.min(state.config.roundTimeoutTicks, state.config.roundIntroTicks + state.config.tickRate * 30)
    : state.config.roundTimeoutTicks;
}

export function surfaceIsActive(surface: ArenaSurface, liveTick: number): boolean {
  return surface.deactivatesAtRoundTick === undefined || liveTick < surface.deactivatesAtRoundTick;
}

export function pointInRectangle(position: Vec2, rectangle: { x: number; y: number; width: number; height: number }): boolean {
  return position.x >= rectangle.x && position.x <= rectangle.x + rectangle.width
    && position.y >= rectangle.y && position.y <= rectangle.y + rectangle.height;
}

export function surfaceElevationAt(surface: ArenaSurface, position: Vec2): number {
  // Quantize the shared world-space plane height once. Rounding local offsets
  // independently makes an identical subdivided plane differ at half units,
  // especially while the contact foot is across a seam but the center is not.
  const constant = surface.baseElevation * 1000 - surface.x * surface.slopeXPermille - surface.y * surface.slopeYPermille;
  return divideRound(constant + position.x * surface.slopeXPermille + position.y * surface.slopeYPermille, 1000);
}

/** XY position of a sphere's contact with a plane, rather than its center. */
export function spherePlaneContactFoot(position: Vec2, slopeXPermille: number, slopeYPermille: number, radius: number): Vec2 {
  const normalLength = Math.hypot(slopeXPermille, slopeYPermille, 1000);
  return { x: position.x + radius * slopeXPermille / normalLength,
    y: position.y + radius * slopeYPermille / normalLength };
}

function querySurfaceSupport(arena: MarbleArena, position: Vec2, liveTick: number,
  maximumElevation: number, radius: number): SurfaceSupport | null {
  const inPit = (point: Vec2) => arena.hazards.some(hazard => hazard.kind === 'pit' && pointInRectangle(point, hazard));
  const openPit = inPit(position);
  let support: SurfaceSupport | null = arena.course || openPit || maximumElevation < 0 ? null
    : { elevation: 0, slopeXPermille: 0, slopeYPermille: 0, surfaceId: 'legacy-flat-floor' };
  const bottomHeight = (candidate: SurfaceSupport) => candidate.elevation
    + radius * (Math.hypot(candidate.slopeXPermille, candidate.slopeYPermille, 1000) / 1000 - 1);
  const select = (candidate: SurfaceSupport) => {
    const height = bottomHeight(candidate);
    if (height <= maximumElevation && (!support || height > bottomHeight(support))) support = candidate;
  };
  for (const surface of arena.surfaces ?? []) {
    const foot = spherePlaneContactFoot(position, surface.slopeXPermille, surface.slopeYPermille, radius);
    if (inPit(foot) || !surfaceIsActive(surface, liveTick) || !pointInRectangle(foot, surface)) continue;
    const elevation = surfaceElevationAt(surface, position);
    select({
      elevation, slopeXPermille: surface.slopeXPermille,
      slopeYPermille: surface.slopeYPermille, surfaceId: surface.id,
    });
  }
  for (const ramp of arena.ramps) {
    const length = ramp.axis === 'x' ? ramp.width : ramp.height;
    if (length <= 0) continue;
    const slope = divideRound((ramp.endElevation - ramp.startElevation) * 1000, length);
    const slopeXPermille = ramp.axis === 'x' ? slope : 0, slopeYPermille = ramp.axis === 'y' ? slope : 0;
    if (!pointInRectangle(spherePlaneContactFoot(position, slopeXPermille, slopeYPermille, radius), ramp)) continue;
    const offset = ramp.axis === 'x' ? position.x - ramp.x : position.y - ramp.y;
    const elevation = ramp.startElevation + divideRound((ramp.endElevation - ramp.startElevation) * offset, length);
    select({ elevation, slopeXPermille, slopeYPermille, surfaceId: ramp.id });
  }
  return support;
}

/** Shared point support: null is genuinely missing floor, never an invisible deck. */
export function surfaceSupportAt(arena: MarbleArena, position: Vec2, liveTick = 0, maximumElevation = Infinity): SurfaceSupport | null {
  return querySurfaceSupport(arena, position, liveTick, maximumElevation, 0);
}

/** Finite face support for a physical sphere; maximumElevation is its bottom. */
export function sphereSurfaceSupportAt(arena: MarbleArena, position: Vec2, radius: number,
  liveTick = 0, maximumElevation = Infinity): SurfaceSupport | null {
  return querySurfaceSupport(arena, position, liveTick, maximumElevation, radius);
}

function rotorEndpoints(rotor: ArenaRotor, liveTick: number) {
  const movingTick = Math.max(0, liveTick - (rotor.startsAtRoundTick ?? 0));
  const phase = ((movingTick * rotor.direction + rotor.phaseTicks) % rotor.periodTicks + rotor.periodTicks) % rotor.periodTicks;
  const angle = phase * Math.PI * 2 / rotor.periodTicks;
  const dx = Math.round(Math.cos(angle) * rotor.halfLength);
  const dy = Math.round(Math.sin(angle) * rotor.halfLength);
  return { ax: rotor.x - dx, ay: rotor.y - dy, bx: rotor.x + dx, by: rotor.y + dy };
}

/** The authority publishes these exact integer endpoints to the renderer. */
export function rotorTransform(rotor: ArenaRotor, liveTick: number): RotorTransform {
  const current = rotorEndpoints(rotor, liveTick);
  const next = rotorEndpoints(rotor, liveTick + 1);
  return { ...current, centerElevation: rotor.centerElevation,
    velocityAX: next.ax - current.ax, velocityAY: next.ay - current.ay,
    velocityBX: next.bx - current.bx, velocityBY: next.by - current.by };
}
