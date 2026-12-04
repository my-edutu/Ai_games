import type { Building, NavigationRoute, Vec2 } from './types.js';

type Mover = Vec2 & { facing: number; route?: NavigationRoute };
const CLEARANCE = .2;
const MAX_EXPANSIONS = 128;

export function insideBuilding(point: Vec2, building: Building, margin = 0): boolean {
  return Math.abs(point.x - building.x) < building.w / 2 + margin && Math.abs(point.y - building.y) < building.h / 2 + margin;
}

export function buildingDoor(building: Building): Vec2 {
  // Every generated footprint has its traversable doorway on its southern face.
  return { x: building.x, y: building.y + building.h / 2 + CLEARANCE + .18 };
}

export function segmentIntersectsBuilding(a: Vec2, b: Vec2, building: Building, margin = 0): boolean {
  const minX = building.x - building.w / 2 - margin, maxX = building.x + building.w / 2 + margin;
  const minY = building.y - building.h / 2 - margin, maxY = building.y + building.h / 2 + margin;
  const dx = b.x - a.x, dy = b.y - a.y;
  let near = 0, far = 1;
  for (const [start, delta, min, max] of [[a.x, dx, minX, maxX], [a.y, dy, minY, maxY]]) {
    if (Math.abs(delta) < 1e-9) {
      if (start <= min || start >= max) return false;
    } else {
      const first = (min - start) / delta, second = (max - start) / delta;
      near = Math.max(near, Math.min(first, second));
      far = Math.min(far, Math.max(first, second));
      if (near >= far - 1e-8) return false;
    }
  }
  return far > .00001 && near < .99999;
}

function clear(a: Vec2, b: Vec2, buildings: Building[], except: string | null = null): boolean {
  return !buildings.some(building => building.kind !== 'safehouse' && building.id !== except && segmentIntersectsBuilding(a, b, building, CLEARANCE));
}

interface VisibilityGraph { nodes: Vec2[]; edges: { index: number; distance: number }[][] }
const graphs = new Map<string, VisibilityGraph>();
function graphFor(buildings: Building[]): VisibilityGraph {
  const key = buildings.map(building => `${building.id}:${building.x}:${building.y}:${building.w}:${building.h}`).join('|');
  const cached = graphs.get(key);
  if (cached) return cached;
  const nodes: Vec2[] = [];
  for (const building of buildings) {
    if (building.kind === 'safehouse') continue;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const point = { x: building.x + sx * (building.w / 2 + CLEARANCE + .025), y: building.y + sy * (building.h / 2 + CLEARANCE + .025) };
      if (!buildings.some(other => other.kind !== 'safehouse' && insideBuilding(point, other, CLEARANCE))) nodes.push(point);
    }
  }
  const edges = nodes.map(() => [] as { index: number; distance: number }[]);
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    if (!clear(nodes[i], nodes[j], buildings)) continue;
    const distance = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
    edges[i].push({ index: j, distance });
    edges[j].push({ index: i, distance });
  }
  const graph = { nodes, edges };
  if (graphs.size >= 32) graphs.delete(graphs.keys().next().value!);
  graphs.set(key, graph);
  return graph;
}

function routeTo(start: Vec2, target: Vec2, buildings: Building[]): Vec2[] {
  if (clear(start, target, buildings)) return [target];
  const graph = graphFor(buildings), count = graph.nodes.length;
  const distances = new Float64Array(count).fill(Infinity), previous = new Int16Array(count).fill(-1), visited = new Uint8Array(count);
  let best = Infinity, final = -1;
  for (let i = 0; i < count; i++) {
    if (clear(start, graph.nodes[i], buildings)) distances[i] = Math.hypot(start.x - graph.nodes[i].x, start.y - graph.nodes[i].y);
  }
  for (let expansion = 0; expansion < Math.min(MAX_EXPANSIONS, count); expansion++) {
    let current = -1, score = Infinity;
    for (let i = 0; i < count; i++) {
      if (visited[i]) continue;
      const estimate = distances[i] + Math.hypot(graph.nodes[i].x - target.x, graph.nodes[i].y - target.y);
      if (estimate < score) { current = i; score = estimate; }
    }
    if (current < 0 || score >= best) break;
    visited[current] = 1;
    if (clear(graph.nodes[current], target, buildings)) {
      best = score;
      final = current;
    }
    for (const edge of graph.edges[current]) {
      const candidate = distances[current] + edge.distance;
      if (candidate < distances[edge.index]) { distances[edge.index] = candidate; previous[edge.index] = current; }
    }
  }
  if (final < 0) return [];
  const points: Vec2[] = [target];
  for (let i = final, guard = 0; i >= 0 && guard < MAX_EXPANSIONS; i = previous[i], guard++) points.unshift({ ...graph.nodes[i] });
  return points;
}

function advance(entity: Mover, target: Vec2, step: number): void {
  const dx = target.x - entity.x, dy = target.y - entity.y, distance = Math.hypot(dx, dy);
  if (distance < 1e-7) return;
  entity.facing = Math.atan2(dy, dx);
  entity.x += dx / distance * Math.min(distance, step);
  entity.y += dy / distance * Math.min(distance, step);
}

export function navigateStep(entity: Mover, tx: number, ty: number, speed: number, dt: number, buildings: Building[], allowBuildingId: string | null = null, knownBuildingIds?: string[]): void {
  const step = Math.max(0, Math.min(.25, speed * dt));
  const origin = buildings.find(building => building.kind !== 'safehouse' && insideBuilding(entity, building));
  const destination = buildings.find(building => building.id === allowBuildingId && building.kind !== 'safehouse');
  if (origin) {
    const target = origin.id === destination?.id ? { x: tx, y: ty } : buildingDoor(origin);
    if (clear(entity, target, buildings, origin.id)) advance(entity, target, step);
    entity.route = undefined;
    return;
  }
  const adjacent = buildings.find(building => building.kind !== 'safehouse' && insideBuilding(entity, building, CLEARANCE + .01));
  if (adjacent && !(adjacent.id === destination?.id && Math.abs(entity.x - adjacent.x) < .8 && entity.y >= adjacent.y + adjacent.h / 2)) {
    const dx = entity.x - adjacent.x, dy = entity.y - adjacent.y;
    const target = Math.abs(dx) - adjacent.w / 2 > Math.abs(dy) - adjacent.h / 2
      ? { x: adjacent.x + Math.sign(dx) * (adjacent.w / 2 + CLEARANCE + .025), y: entity.y }
      : { x: entity.x, y: adjacent.y + Math.sign(dy) * (adjacent.h / 2 + CLEARANCE + .025) };
    advance(entity, target, step);
    entity.route = undefined;
    return;
  }
  let target: Vec2 = { x: tx, y: ty };
  if (destination) {
    target = buildingDoor(destination);
    if (Math.hypot(entity.x - target.x, entity.y - target.y) < .43) {
      // Crossing is permitted only at a doorway; allowing a target never disables all of its walls.
      advance(entity, { x: destination.x, y: destination.y + destination.h / 2 - .12 }, step);
      entity.route = undefined;
      return;
    }
  }
  const known = knownBuildingIds ? buildings.filter(building => knownBuildingIds.includes(building.id)) : buildings;
  if (!destination) {
    const occupied = known.find(building => building.kind !== 'safehouse' && insideBuilding(target, building, CLEARANCE));
    if (occupied) {
      // A survey coordinate can fall inside an already observed footprint. Survey its reachable edge;
      // a coordinate alone is not permission to enter through a wall or an unreachable permanent goal.
      const left = occupied.x - occupied.w / 2 - CLEARANCE - .025, right = occupied.x + occupied.w / 2 + CLEARANCE + .025;
      const top = occupied.y - occupied.h / 2 - CLEARANCE - .025, bottom = occupied.y + occupied.h / 2 + CLEARANCE + .025;
      const candidates = [{ x: left, y: target.y }, { x: right, y: target.y }, { x: target.x, y: top }, { x: target.x, y: bottom }];
      candidates.sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y));
      target = candidates[0];
    }
  }
  let route = entity.route;
  if (!route || Math.hypot(route.targetX - target.x, route.targetY - target.y) > .65 || route.excludedId !== allowBuildingId || (!route.points.length && !route.blocked)) {
    const points = routeTo(entity, target, known);
    route = entity.route = { targetX: target.x, targetY: target.y, excludedId: allowBuildingId, points, blocked: points.length === 0 };
  }
  while (route.points.length > 1 && Math.hypot(route.points[0].x - entity.x, route.points[0].y - entity.y) < .01) route.points.shift();
  const next = route.points[0];
  if (!next) return;
  const nextDistance = Math.hypot(next.x - entity.x, next.y - entity.y) || 1;
  const nextStep = { x: entity.x + (next.x - entity.x) / nextDistance * Math.min(step, nextDistance), y: entity.y + (next.y - entity.y) / nextDistance * Math.min(step, nextDistance) };
  // Authority checks the immediate swept motion against real walls. Planning sees only known geometry.
  if (!clear(entity, nextStep, buildings)) { entity.route = undefined; return; }
  advance(entity, next, step);
  entity.x = Math.max(-58, Math.min(58, entity.x));
  entity.y = Math.max(-54, Math.min(54, entity.y));
}
