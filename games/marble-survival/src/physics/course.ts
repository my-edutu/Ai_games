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

export function surfaceIsActive(surface: ArenaSurface, liveTick: number): boolean {
  return surface.deactivatesAtRoundTick === undefined || liveTick < surface.deactivatesAtRoundTick;
}

export function pointInRectangle(position: Vec2, rectangle: { x: number; y: number; width: number; height: number }): boolean {
  return position.x >= rectangle.x && position.x <= rectangle.x + rectangle.width
    && position.y >= rectangle.y && position.y <= rectangle.y + rectangle.height;
}

export function surfaceElevationAt(surface: ArenaSurface, position: Vec2): number {
  return surface.baseElevation
    + divideRound((position.x - surface.x) * surface.slopeXPermille, 1000)
    + divideRound((position.y - surface.y) * surface.slopeYPermille, 1000);
}

/** Shared geometric support: null is genuinely missing floor, never an invisible deck. */
export function surfaceSupportAt(arena: MarbleArena, position: Vec2, liveTick = 0, maximumElevation = Infinity): SurfaceSupport | null {
  const openPit = arena.hazards.some(hazard => hazard.kind === 'pit' && pointInRectangle(position, hazard));
  let support: SurfaceSupport | null = arena.course || openPit || maximumElevation < 0 ? null
    : { elevation: 0, slopeXPermille: 0, slopeYPermille: 0, surfaceId: 'legacy-flat-floor' };
  for (const surface of arena.surfaces ?? []) {
    if (openPit || !surfaceIsActive(surface, liveTick) || !pointInRectangle(position, surface)) continue;
    const elevation = surfaceElevationAt(surface, position);
    if (elevation > maximumElevation) continue;
    if (!support || elevation > support.elevation) support = {
      elevation, slopeXPermille: surface.slopeXPermille,
      slopeYPermille: surface.slopeYPermille, surfaceId: surface.id,
    };
  }
  for (const ramp of arena.ramps) {
    if (!pointInRectangle(position, ramp)) continue;
    const length = ramp.axis === 'x' ? ramp.width : ramp.height;
    if (length <= 0) continue;
    const offset = ramp.axis === 'x' ? position.x - ramp.x : position.y - ramp.y;
    const elevation = ramp.startElevation + divideRound((ramp.endElevation - ramp.startElevation) * offset, length);
    if (elevation > maximumElevation) continue;
    const slope = divideRound((ramp.endElevation - ramp.startElevation) * 1000, length);
    if (!support || elevation > support.elevation) support = {
      elevation, slopeXPermille: ramp.axis === 'x' ? slope : 0,
      slopeYPermille: ramp.axis === 'y' ? slope : 0, surfaceId: ramp.id,
    };
  }
  return support;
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
