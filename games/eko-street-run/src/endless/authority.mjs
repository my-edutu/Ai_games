/**
 * Eko Run endless authority v1.
 * One deterministic, fixed-step rules implementation for the browser worker and
 * headless replay. This module has no DOM, clock, network or ambient randomness.
 * Coordinates: x = lateral metres, y = feet height, distance = forward metres.
 */
export const ENDLESS_VERSION = 1;
export const ENDLESS_RULE_REVISION = 3;
export const LANE_X = Object.freeze([-2.4, 0, 2.4]);
export const RULES = Object.freeze({
  tickRate: 60, dt: 1 / 60, halfWidth: .34, halfLength: .34,
  standingHeight: 1.72, slidingHeight: .76, lateralSpeed: 14,
  jumpVelocity: 10.8, gravity: 29, slideTicks: 44, jumpBufferTicks: 6,
  invulnerabilityTicks: 90, stumbleTicks: 24, maxSpeed: 25,
  observationRange: 38, renderRange: 56, renderBehindDistance: 18, generationRange: 144,
  reactionTicks: 12, decisionTicks: 6, districtLength: 350,
  minimumEncounterSpacing: 34, maxHazards: 48, maxCoins: 160,
  maxEvents: 30, maxActionsPerTick: 8,
});
export const DISTRICTS = Object.freeze([
  Object.freeze({ index: 0, id: 'yaba', name: 'Yaba Morning' }),
  Object.freeze({ index: 1, id: 'balogun', name: 'Balogun Market' }),
  Object.freeze({ index: 2, id: 'marina', name: 'Marina Drive' }),
  Object.freeze({ index: 3, id: 'oshodi', name: 'Oshodi Interchange' }),
  Object.freeze({ index: 4, id: 'victoria-island', name: 'Victoria Island' }),
  Object.freeze({ index: 5, id: 'island-link', name: 'Island Link' }),
]);
const DIFFICULTIES = Object.freeze({
  easy: { start: 10, max: 18 }, normal: { start: 12, max: 22 }, hard: { start: 14, max: 25 },
});
const PHASES = new Set(['running', 'paused', 'gameover']);
const ACTIONS = new Set(['left', 'right', 'jump', 'slide', 'pause', 'resume', 'set-mode']);
// These are authored spatial phrases, not independently random obstacle rows.
// A front offers its longer coin trail in rewardLane and, where declared, a
// shorter clear-lane alternative. Lane permutations preserve each phrase's
// geometry; every permutation is physically validated from every entry lane.
const front = (offset, lanes, rewardLane, clearLane = null) => Object.freeze({ offset, lanes: Object.freeze(lanes), rewardLane, clearLane });
const phrase = (name, fronts) => Object.freeze({ name, fronts: Object.freeze(fronts) });
const COMMON_SEQUENCES = Object.freeze([
  phrase('roadwork-jump', [front(0, ['barrier', 'barrier', 'barrier'], 1)]),
  phrase('drain-jump', [front(0, ['gap', 'gap', 'gap'], 1)]),
  phrase('market-canopy', [front(0, ['canopy', 'canopy', 'canopy'], 1)]),
  phrase('danfo-lane-choice', [front(0, ['bus', null, 'bus'], 1)]),
]);
const DISTRICT_SEQUENCES = Object.freeze([
  [
    phrase('yaba-campus-switch', [front(0, ['cones', 'barrier', null], 1, 2), front(24, [null, 'canopy', 'bus'], 1, 0)]),
    phrase('yaba-courier-crossover', [front(0, ['bus', null, 'barrier'], 2, 1), front(22, ['canopy', 'bus', null], 0, 2), front(48, [null, 'barrier', 'cones'], 1, 0)]),
    phrase('yaba-crossing-gates', [front(0, ['barrier', 'barrier', 'barrier'], 1), front(24, ['canopy', 'canopy', 'canopy'], 1), front(52, ['cones', null, 'barrier'], 2, 1)]),
  ],
  [
    phrase('balogun-stall-weave', [front(0, ['canopy', 'bus', null], 0, 2), front(24, [null, 'canopy', 'bus'], 1, 0), front(50, ['bus', null, 'canopy'], 2, 1)]),
    phrase('balogun-loading-cut', [front(0, ['bus', 'barrier', null], 1, 2), front(28, ['canopy', null, 'cones'], 0, 1)]),
    phrase('balogun-awnings', [front(0, ['canopy', 'canopy', 'canopy'], 0), front(24, [null, 'canopy', 'barrier'], 2, 0), front(50, ['canopy', 'canopy', 'canopy'], 2)]),
  ],
  [
    phrase('marina-bus-bays', [front(0, ['bus', null, 'barrier'], 2, 1), front(26, [null, 'bus', 'canopy'], 2, 0), front(52, ['cones', 'barrier', null], 1, 2)]),
    phrase('marina-waterfront-switch', [front(0, ['bus', 'bus', null], 2), front(26, [null, 'bus', 'bus'], 0), front(52, ['canopy', null, 'barrier'], 2, 1)]),
    phrase('marina-promenade', [front(0, ['barrier', null, 'gap'], 2, 1), front(24, ['canopy', 'bus', null], 0, 2)]),
  ],
  [
    phrase('oshodi-loading-zigzag', [front(0, ['bus', null, 'bus'], 1), front(24, [null, 'bus', 'canopy'], 2, 0), front(48, ['barrier', 'bus', null], 0, 2)]),
    phrase('oshodi-roadcrew', [front(0, ['cones', 'barrier', null], 1, 2), front(24, ['gap', null, 'bus'], 0, 1), front(50, ['bus', 'canopy', null], 1, 2)]),
    phrase('oshodi-platform-cut', [front(0, [null, 'bus', 'bus'], 0), front(28, ['bus', 'barrier', null], 1, 2), front(52, ['barrier', 'barrier', 'barrier'], 2)]),
  ],
  [
    phrase('vi-low-high-low', [front(0, ['barrier', 'barrier', 'barrier'], 1), front(24, ['canopy', 'canopy', 'canopy'], 1), front(48, ['barrier', null, 'canopy'], 0, 1)]),
    phrase('vi-service-court', [front(0, ['canopy', null, 'bus'], 0, 1), front(24, [null, 'barrier', 'cones'], 1, 0), front(52, ['bus', 'canopy', null], 1, 2)]),
    phrase('vi-terrace-choice', [front(0, ['barrier', 'canopy', null], 1, 2), front(26, [null, 'gap', 'canopy'], 1, 0)]),
  ],
  [
    phrase('island-expansion-joints', [front(0, ['gap', 'gap', 'gap'], 0), front(26, [null, 'bus', 'barrier'], 2, 0), front(52, ['gap', 'gap', 'gap'], 2)]),
    phrase('island-maintenance-slip', [front(0, ['gap', 'bus', null], 0, 2), front(24, [null, 'canopy', 'bus'], 1, 0), front(50, ['barrier', null, 'gap'], 2, 1)]),
    phrase('island-bridge-weave', [front(0, ['bus', null, 'barrier'], 2, 1), front(28, ['gap', 'cones', null], 0, 2), front(54, [null, 'bus', 'canopy'], 2, 0)]),
  ],
].map(sequences => Object.freeze(sequences)));
const EPSILON = .002;
const QUANTUM = 1e6;
const q = value => Math.round(value * QUANTUM) / QUANTUM;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const approach = (value, target, step) => value < target ? Math.min(target, value + step) : Math.max(target, value - step);
function hash(value) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619) >>> 0;
  return h >>> 0;
}
const pick = (seed, index, purpose, bound) => hash(`eko-endless-v${ENDLESS_VERSION}|${seed}|${index}|${purpose}`) % bound;
function checkSeed(seed) {
  if (typeof seed !== 'string' || seed.length < 1 || seed.length > 128) throw new TypeError('Seed must contain 1 to 128 characters');
}
function districtAt(startDistrict, distance) {
  return DISTRICTS[(startDistrict + Math.floor(distance / RULES.districtLength)) % DISTRICTS.length];
}
function initialPlayer(lane = 1) {
  return { x: LANE_X[lane], y: 0, vy: 0, vx: 0, lane, targetLane: lane,
    slideTicks: 0, hitTicks: 0, stumbleTicks: 0, jumpBuffer: 0, queuedSlide: 0,
    pendingJumpInput: null, pendingSlideInput: null,
    grounded: true, action: 'run' };
}
function event(state, type, detail = {}) {
  state.events.push({ id: `${state.runId}:${state.eventSequence++}`, tick: state.tick, type, ...detail });
  if (state.events.length > RULES.maxEvents) state.events.splice(0, state.events.length - RULES.maxEvents);
}
function obstacle(type, lane, distance, index, slot) {
  const dimensions = {
    bus: { width: 1.86, height: 2.75, length: 5.2, y: 0 },
    barrier: { width: 1.86, height: .82, length: .8, y: 0 },
    canopy: { width: 1.86, height: .94, length: 1.0, y: 1.1 },
    cones: { width: 1.72, height: 1.05, length: 1.0, y: 0 },
    gap: { width: 1.95, height: 1.12, length: 2.6, y: -1 },
  }[type];
  return { id: `h-${index}-${slot}`, encounterIndex: index, type, lane,
    x: LANE_X[lane], distance: q(distance), ...dimensions, resolved: false };
}

/** Authored sequences. Their names, deck, and encounter grouping remain private. */
export function generateEncounter(seed, index, distance, districtIndex = 0) {
  checkSeed(seed);
  if (!Number.isSafeInteger(index) || index < 0 || !Number.isFinite(distance) || distance < 0) throw new TypeError('Invalid encounter position');
  if (!Number.isInteger(districtIndex) || districtIndex < 0 || districtIndex >= 6) throw new TypeError('Invalid encounter district');
  const deck = [...COMMON_SEQUENCES, ...DISTRICT_SEQUENCES[districtIndex]];
  const order = deck.map((_, slot) => slot), cycle = Math.floor(index / deck.length);
  for (let slot = order.length - 1; slot > 0; slot--) {
    const other = pick(seed, cycle, `district-${districtIndex}-phrase-${slot}`, slot + 1);
    [order[slot], order[other]] = [order[other], order[slot]];
  }
  const sequence = deck[order[index % deck.length]];
  const focusLane = pick(seed, index, 'focus-lane', 3);
  const other = (focusLane + 1 + pick(seed, index, 'side', 2)) % 3;
  const lanes = [focusLane, other, [0, 1, 2].find(lane => lane !== focusLane && lane !== other)];
  const hazards = [], coins = [];
  const trail = (lane, center, type, count) => {
    for (let row = 0; row < count; row++) {
      const offset = (row - (count - 1) / 2) * 2;
      const y = type === 'canopy' ? .40 : ['barrier', 'gap'].includes(type) && Math.abs(offset) <= 2 ? 2.25 : 1.05;
      coins.push({ id: `c-${index}-${coins.length}`, lane, x: LANE_X[lane], y, distance: q(center + offset), collected: false });
    }
  };
  for (const beat of sequence.fronts) {
    const center = distance + beat.offset;
    beat.lanes.forEach((type, lane) => { if (type) hazards.push(obstacle(type, lanes[lane], center, index, hazards.length)); });
    trail(lanes[beat.rewardLane], center, beat.lanes[beat.rewardLane], beat.clearLane === null ? 7 : 9);
    if (beat.clearLane !== null) trail(lanes[beat.clearLane], center, null, 3);
  }
  const endDistance = q(Math.max(...hazards.map(h => h.distance + h.length / 2)));
  return { index, distance: q(distance), name: sequence.name, districtIndex, endDistance, frontCount: sequence.fronts.length, hazards, coins };
}

function ensureContent(state) {
  let generated = 0;
  while (state.nextEncounterDistance < state.distance + RULES.generationRange) {
    if (++generated > 8) throw new Error('Generation budget exceeded');
    const index = state.nextEncounterIndex;
    const district = districtAt(state.startDistrict, state.nextEncounterDistance);
    const content = generateEncounter(state.seed, index, state.nextEncounterDistance, district.index);
    state.hazards.push(...content.hazards);
    state.coins.push(...content.coins);
    // The rest beat every fourth encounter creates anticipation and recovery space.
    const rest = index % 4 === 3 ? 9 : 0;
    state.nextEncounterDistance = q(content.endDistance + RULES.minimumEncounterSpacing + rest + pick(state.seed, index, 'spacing', 6));
    state.nextEncounterIndex++;
  }
  if (state.hazards.length > RULES.maxHazards || state.coins.length > RULES.maxCoins) throw new Error('World entity budget exceeded');
}

export function createRun({ seed = 'eko-street-run', mode = 'player', difficulty = 'normal', startDistrict = 0 } = {}) {
  checkSeed(seed);
  if (!['player', 'ai'].includes(mode)) throw new TypeError('Invalid run mode');
  if (!Object.hasOwn(DIFFICULTIES, difficulty)) throw new TypeError('Invalid difficulty');
  if (!Number.isInteger(startDistrict) || startDistrict < 0 || startDistrict >= DISTRICTS.length) throw new TypeError('Invalid starting district');
  const state = {
    version: ENDLESS_VERSION, rulesRevision: ENDLESS_RULE_REVISION, runId: `eko-run-${hash(`${seed}|${difficulty}|${startDistrict}`).toString(16).padStart(8, '0')}`,
    seed, mode, assisted: mode === 'ai', difficulty, startDistrict, tick: 0, phase: 'running', distance: 0,
    speed: DIFFICULTIES[difficulty].start, score: 0, coinCount: 0, combo: 1, lives: 3,
    clearedCount: 0, clearStreak: 0, trickScore: 0, lastClearIndex: -1,
    district: { ...DISTRICTS[startDistrict] }, player: initialPlayer(),
    hazards: [], coins: [], events: [], eventSequence: 0, encounterOutcomes: [], inputResults: [],
    nextEncounterIndex: 0, nextEncounterDistance: 42,
  };
  ensureContent(state);
  synchronizeEncounters(state);
  event(state, 'run.started', { mode, district: state.district.name });
  return state;
}

function normalizeActions(input) {
  if (!Array.isArray(input)) throw new TypeError('Actions must be an array');
  const valid = [];
  for (const raw of input.slice(0, RULES.maxActionsPerTick)) {
    const action = typeof raw === 'string' ? { type: raw } : raw;
    if (!action || typeof action !== 'object' || !ACTIONS.has(action.type)) continue;
    if (action.type === 'set-mode' && !['player', 'ai'].includes(action.mode)) continue;
    const normalized = action.type === 'set-mode' ? { type: action.type, mode: action.mode } : { type: action.type };
    if ((Number.isSafeInteger(action.inputId) && action.inputId >= 0) || (typeof action.inputId === 'string' && action.inputId.length > 0 && action.inputId.length <= 64)) {
      normalized.inputId = action.inputId;
      normalized.actionIndex = Number.isInteger(action.actionIndex) && action.actionIndex >= 0 && action.actionIndex < RULES.maxActionsPerTick ? action.actionIndex : 0;
    }
    valid.push(normalized);
  }
  return valid;
}

/** Shared physical integrator also exercised by reachability validation. */
function inputMetadata(action) {
  return action?.inputId === undefined ? {} : { inputId: action.inputId, actionIndex: action.actionIndex ?? 0 };
}
function advancePlayer(source, actions, context = {}) {
  const p = { ...source };
  const signals = [], inputResults = [];
  const report = (action, status, reason) => {
    if (action.inputId !== undefined) inputResults.push({ ...inputMetadata(action), action: action.type, status, ...(reason ? { reason } : {}) });
  };
  const finishPending = (action, outcome) => {
    const key = action === 'jump' ? 'pendingJumpInput' : 'pendingSlideInput';
    if (p[key]) signals.push({ type: `input.${outcome}`, action, ...inputMetadata(p[key]) });
    p[key] = null;
  };
  const canStand = () => {
    const standing = { ...p, slideTicks: 0, x: approach(p.x, LANE_X[p.targetLane], RULES.lateralSpeed * RULES.dt) };
    return !(context.hazards || []).some(h => h.y >= p.y + RULES.slidingHeight - EPSILON
      && sweptContact(p, standing, context.distance ?? 0, (context.distance ?? 0) + (context.speed ?? 0) * RULES.dt, h));
  };
  const startBufferedJump = () => {
    if (!p.grounded || p.jumpBuffer <= 0 || !canStand()) return false;
    p.slideTicks = 0; p.vy = RULES.jumpVelocity; p.grounded = false; p.jumpBuffer = 0;
    p.queuedSlide = 0; finishPending('slide', 'superseded');
    signals.push({ type: 'player.jumped', ...inputMetadata(p.pendingJumpInput) });
    p.pendingJumpInput = null;
    return true;
  };
  if (p.hitTicks > 0) p.hitTicks--;
  if (p.stumbleTicks > 0) p.stumbleTicks--;
  const wasSliding = p.slideTicks > 0;
  if (p.slideTicks > 0) p.slideTicks--;
  // Retain the crouched body while physically under an opening, including at
  // the end of its nominal duration. No expansion into a canopy is permitted.
  if (wasSliding && p.slideTicks === 0 && !canStand()) p.slideTicks = 1;
  if (p.queuedSlide > 0) {
    p.queuedSlide--;
    if (p.queuedSlide === 0) finishPending('slide', 'expired');
  }
  if (p.jumpBuffer > 0) {
    p.jumpBuffer--;
    if (p.jumpBuffer === 0) {
      finishPending('jump', 'expired');
    }
  }
  for (const action of actions) {
    if (action.type === 'left' || action.type === 'right') {
      const previous = p.targetLane;
      p.targetLane = clamp(p.targetLane + (action.type === 'left' ? -1 : 1), 0, 2);
      if (p.targetLane !== previous) {
        signals.push({ type: 'player.lane-changed', lane: p.targetLane, ...inputMetadata(action) });
        report(action, 'applied');
      } else report(action, 'no-effect', 'lane-boundary');
    }
    if (action.type === 'jump') {
      finishPending('jump', 'superseded');
      p.jumpBuffer = RULES.jumpBufferTicks;
      p.pendingJumpInput = action.inputId === undefined ? null : inputMetadata(action);
      if (startBufferedJump()) report(action, 'applied');
      else report(action, 'buffered', p.grounded ? 'overhead-clearance' : 'airborne');
    }
    if (action.type === 'slide') {
      if (p.grounded && p.slideTicks === 0) {
        p.slideTicks = RULES.slideTicks; p.jumpBuffer = 0; finishPending('jump', 'superseded');
        signals.push({ type: 'player.slid', ...inputMetadata(action) });
        report(action, 'applied');
      } else if (!p.grounded) {
        finishPending('slide', 'superseded');
        const changedDescent = p.vy > -12;
        p.vy = Math.min(p.vy, -12); p.queuedSlide = 18;
        p.pendingSlideInput = action.inputId === undefined ? null : inputMetadata(action);
        report(action, changedDescent ? 'applied' : 'buffered', changedDescent ? 'fast-fall' : 'landing-slide');
      } else report(action, 'no-effect', 'already-sliding');
    }
  }
  startBufferedJump();
  const oldX = p.x;
  p.x = q(approach(p.x, LANE_X[p.targetLane], RULES.lateralSpeed * RULES.dt));
  p.vx = q((p.x - oldX) / RULES.dt);
  p.lane = clamp(Math.round(p.x / 2.4 + 1), 0, 2);
  if (!p.grounded) {
    p.vy = q(p.vy - RULES.gravity * RULES.dt);
    p.y = q(p.y + p.vy * RULES.dt);
    if (p.y <= 0) {
      p.y = 0; p.vy = 0; p.grounded = true;
      signals.push({ type: 'player.landed' });
      if (p.queuedSlide > 0) {
        p.slideTicks = RULES.slideTicks; p.queuedSlide = 0;
        signals.push({ type: 'player.slid', ...inputMetadata(p.pendingSlideInput) }); p.pendingSlideInput = null;
      }
    }
  }
  p.action = p.stumbleTicks > 0 ? 'hit' : p.slideTicks > 0 ? 'slide' : !p.grounded ? (p.vy > 0 ? 'jump' : 'fall') : Math.abs(p.vx) > .01 ? 'lane' : 'run';
  return { player: p, signals, inputResults };
}

function encounterKey(hazard) {
  return Number.isSafeInteger(hazard.encounterIndex) && hazard.encounterIndex >= 0 ? `encounter-${hazard.encounterIndex}` : `hazard-${hazard.id}`;
}
function synchronizeEncounters(state) {
  const previous = new Map((state.encounterOutcomes || []).map(outcome => [outcome.id, outcome]));
  const groups = new Map();
  for (const h of state.hazards) {
    const key = encounterKey(h);
    let row = groups.get(key);
    if (!row) {
      const existing = previous.get(key);
      row = { id: key, index: Number.isSafeInteger(h.encounterIndex) ? h.encounterIndex : null,
        endDistance: h.distance + h.length / 2, failed: false, settled: false, maneuvers: [],
        ...(existing ? { ...existing, maneuvers: [...existing.maneuvers] } : {}) };
      row.endDistance = h.distance + h.length / 2;
      if (!existing && Number.isSafeInteger(h.encounterIndex) && h.encounterIndex <= state.lastClearIndex) row.settled = true;
      groups.set(key, row);
    }
    row.endDistance = Math.max(row.endDistance, h.distance + h.length / 2);
    // Inspect every member, not merely the first hazard used to construct a row.
    // Legacy saves lack precise resolution fields and may have the contacted
    // middle/right hazard after an unresolved first member. Preserve settled
    // counters, but never infer a new clean outcome from incomplete old data.
    if (h.resolved && (!previous.has(key) || !h.resolution)) row.failed = true;
    if (h.resolution === 'contact') row.failed = true;
  }
  state.encounterOutcomes = [...groups.values()].sort((a, b) => a.endDistance - b.endDistance || a.id.localeCompare(b.id));
  return groups;
}
function crossesHazardFootprint(before, after, startDistance, endDistance, h) {
  const interval = [0, 1];
  return axisInterval(before.x, after.x, h.x - h.width / 2 - RULES.halfWidth + EPSILON, h.x + h.width / 2 + RULES.halfWidth - EPSILON, interval)
    && axisInterval(startDistance, endDistance, h.distance - h.length / 2 - RULES.halfLength + EPSILON, h.distance + h.length / 2 + RULES.halfLength - EPSILON, interval);
}
function settleEncounters(state) {
  for (const row of state.encounterOutcomes) {
    if (row.settled || state.distance - RULES.halfLength <= row.endDistance) continue;
    row.settled = true;
    if (row.failed) {
      event(state, 'obstacle.failed', { encounterId: row.id, encounterIndex: row.index });
      continue;
    }
    state.clearedCount++; state.clearStreak++;
    if (row.index !== null) state.lastClearIndex = Math.max(state.lastClearIndex, row.index);
    state.combo = Math.min(5, 1 + Math.floor(state.clearStreak / 5));
    state.trickScore += 40 * state.combo;
    const action = row.maneuvers.length === 1 ? row.maneuvers[0] : 'avoid';
    event(state, 'obstacle.cleared', { encounterId: row.id, encounterIndex: row.index, action, combo: state.combo });
  }
}

function axisInterval(start, end, min, max, interval) {
  const delta = end - start;
  if (Math.abs(delta) < 1e-12) return start >= min && start <= max;
  let entry = (min - start) / delta, exit = (max - start) / delta;
  if (entry > exit) [entry, exit] = [exit, entry];
  interval[0] = Math.max(interval[0], entry); interval[1] = Math.min(interval[1], exit);
  return interval[0] <= interval[1] && interval[1] >= 0 && interval[0] <= 1;
}
function sweptContact(before, after, startDistance, endDistance, hazard) {
  const height = after.slideTicks > 0 ? RULES.slidingHeight : RULES.standingHeight;
  const interval = [0, 1];
  return axisInterval(before.x, after.x, hazard.x - hazard.width / 2 - RULES.halfWidth + EPSILON, hazard.x + hazard.width / 2 + RULES.halfWidth - EPSILON, interval)
    && axisInterval(startDistance, endDistance, hazard.distance - hazard.length / 2 - RULES.halfLength + EPSILON, hazard.distance + hazard.length / 2 + RULES.halfLength - EPSILON, interval)
    && axisInterval(before.y, after.y, hazard.y - height + EPSILON, hazard.y + hazard.height - EPSILON, interval);
}
function sweptCoin(before, after, startDistance, endDistance, coin) {
  const height = after.slideTicks > 0 ? RULES.slidingHeight : RULES.standingHeight;
  const interval = [0, 1];
  return axisInterval(before.x, after.x, coin.x - .68, coin.x + .68, interval)
    && axisInterval(startDistance, endDistance, coin.distance - .6, coin.distance + .6, interval)
    && axisInterval(before.y, after.y, coin.y - height - .24, coin.y + .24, interval);
}

export function stepRun(source, inputActions = []) {
  if (!source || source.version !== ENDLESS_VERSION) throw new TypeError('Unsupported run state');
  const actions = normalizeActions(inputActions);
  const state = { ...source, player: { ...source.player }, district: { ...source.district },
    hazards: source.hazards.map(h => ({ ...h })), coins: source.coins.map(c => ({ ...c })), events: [...source.events],
    encounterOutcomes: (source.encounterOutcomes || []).map(row => ({ ...row, maneuvers: [...row.maneuvers] })), inputResults: [] };
  for (const action of actions) {
    if (action.type === 'set-mode' && state.mode !== action.mode) {
      for (const [type, key] of [['jump', 'pendingJumpInput'], ['slide', 'pendingSlideInput']]) {
        if (state.player[key]) event(state, 'input.cancelled', { action: type, reason: 'mode-changed', ...inputMetadata(state.player[key]) });
        state.player[key] = null;
      }
      state.player.jumpBuffer = 0; state.player.queuedSlide = 0;
      state.mode = action.mode;
      if (action.mode === 'ai') state.assisted = true;
      event(state, 'mode.changed', { mode: action.mode });
    }
    if (action.type === 'pause' && state.phase === 'running') { state.phase = 'paused'; event(state, 'run.paused'); }
    if (action.type === 'resume' && state.phase === 'paused') { state.phase = 'running'; event(state, 'run.resumed'); }
  }
  if (state.phase !== 'running' || (actions.length > 0 && actions.every(a => ['pause', 'resume', 'set-mode'].includes(a.type)))) {
    if (state.phase !== 'running') state.inputResults = actions.filter(a => a.inputId !== undefined && ['left', 'right', 'jump', 'slide'].includes(a.type))
      .map(a => ({ ...inputMetadata(a), action: a.type, appliedTick: state.tick, status: 'rejected', reason: 'run-not-active' }));
    return state;
  }
  state.tick++;
  const encounterGroups = synchronizeEncounters(state);
  const before = state.player;
  const profile = DIFFICULTIES[state.difficulty];
  const cruiseSpeed = Math.min(profile.max, profile.start + state.distance * .0015);
  const movementSpeed = cruiseSpeed * (before.stumbleTicks > 1 ? .70 : 1);
  const movement = advancePlayer(before, actions, { hazards: state.hazards, distance: state.distance, speed: movementSpeed });
  state.player = movement.player;
  state.inputResults = movement.inputResults.map(result => ({ ...result, appliedTick: state.tick }));
  for (const signal of movement.signals) { const { type, ...detail } = signal; event(state, type, detail); }
  state.speed = q(cruiseSpeed * (state.player.stumbleTicks > 0 ? .70 : 1));
  const previousDistance = state.distance;
  state.distance = q(state.distance + state.speed * RULES.dt);
  for (const h of state.hazards) {
    if (h.resolved) continue;
    const row = encounterGroups.get(encounterKey(h));
    if (sweptContact(before, state.player, previousDistance, state.distance, h)) {
      h.resolved = true; h.resolution = 'contact'; row.failed = true;
      if (state.player.hitTicks <= 0) {
        state.lives--; state.combo = 1; state.clearStreak = 0;
        state.player.hitTicks = RULES.invulnerabilityTicks;
        state.player.stumbleTicks = RULES.stumbleTicks;
        state.player.action = 'hit';
        event(state, 'player.hit', { hazardId: h.id, hazardType: h.type, lives: state.lives, invulnerabilityTicks: RULES.invulnerabilityTicks });
        if (state.lives <= 0) {
          state.phase = 'gameover'; state.player.action = 'dead'; state.speed = 0;
          state.score = Math.floor(state.distance) * 10 + state.coinCount * 25 + state.trickScore;
          event(state, 'run.over', { cause: h.type, distance: state.distance, score: state.score, coinCount: state.coinCount });
          break;
        }
      }
    } else if (state.distance - RULES.halfLength > h.distance + h.length / 2) {
      h.resolved = true; h.resolution = 'passed';
    } else if (crossesHazardFootprint(before, state.player, previousDistance, state.distance, h)) {
      const action = h.type === 'canopy' && state.player.slideTicks > 0 ? 'slide'
        : ['barrier', 'gap', 'cones'].includes(h.type) && !state.player.grounded ? 'jump' : null;
      if (action && !row.maneuvers.includes(action)) row.maneuvers.push(action);
    }
  }
  if (state.phase === 'running') settleEncounters(state);
  if (state.phase === 'running') for (const coin of state.coins) {
    if (!coin.collected && sweptCoin(before, state.player, previousDistance, state.distance, coin)) {
      coin.collected = true; state.coinCount++;
      event(state, 'coin.collected', { coinId: coin.id, coinCount: state.coinCount, x: coin.x, y: coin.y, distance: coin.distance });
    }
  }
  state.score = Math.floor(state.distance) * 10 + state.coinCount * 25 + state.trickScore;
  const district = districtAt(state.startDistrict, state.distance);
  if (district.index !== state.district.index) {
    state.district = { ...district }; event(state, 'district.entered', { district: district.name, districtIndex: district.index });
  }
  state.hazards = state.hazards.filter(h => h.distance + h.length / 2 >= state.distance - RULES.renderBehindDistance);
  state.coins = state.coins.filter(c => !c.collected && c.distance >= state.distance - 3);
  ensureContent(state);
  synchronizeEncounters(state);
  return state;
}

function publicPlayer(player) {
  return { x: player.x, y: player.y, vy: player.vy, vx: player.vx, lane: player.lane,
    targetLane: player.targetLane, slideTicks: player.slideTicks, hitTicks: player.hitTicks,
    stumbleTicks: player.stumbleTicks, grounded: player.grounded, action: player.action };
}
function publicHazards(state, range, forRenderer = false) {
  return state.hazards.filter(h => (forRenderer || !h.resolved) && h.distance + h.length / 2 >= state.distance - (forRenderer ? RULES.renderBehindDistance : 3) && h.distance - state.distance <= range)
    .map(h => ({ id: h.id, type: h.type, lane: h.lane, x: h.x, y: h.y,
      distance: h.distance, width: h.width, height: h.height, length: h.length,
      ...(forRenderer ? { resolved: h.resolved, resolution: h.resolution || null } : {}) }));
}
function publicCoins(state, range) {
  return state.coins.filter(c => !c.collected && c.distance >= state.distance - 2 && c.distance - state.distance <= range)
    .map(c => ({ id: c.id, lane: c.lane, x: c.x, y: c.y, distance: c.distance }));
}
export function observeRun(state) {
  return { version: ENDLESS_VERSION, tick: state.tick, phase: state.phase, distance: state.distance,
    speed: state.speed, lives: state.lives, player: publicPlayer(state.player), district: { ...state.district },
    hazards: publicHazards(state, RULES.observationRange), coins: publicCoins(state, RULES.observationRange) };
}
export function snapshotRun(state) {
  return { version: ENDLESS_VERSION, rulesRevision: state.rulesRevision, runId: state.runId, tick: state.tick, phase: state.phase, mode: state.mode,
    assisted: state.assisted, recordMode: state.assisted ? 'ai' : 'player',
    distance: state.distance, speed: state.speed, score: state.score, coinCount: state.coinCount,
    scoreBreakdown: { distance: Math.floor(state.distance) * 10, collectibles: state.coinCount * 25, flow: state.trickScore },
    combo: state.combo, lives: state.lives, district: { ...state.district }, districtIndex: state.district.index,
    districtName: state.district.name, player: publicPlayer(state.player),
    hazards: publicHazards(state, RULES.renderRange, true), coins: publicCoins(state, RULES.renderRange),
    events: state.events.map(e => ({ ...e })) };
}

/** Bounded reactive policy. It receives no seed, generator, answer path or private state. */
export function decidePilot(observation, previousMemory = {}) {
  if (!observation || !Array.isArray(observation.hazards) || !observation.player || !Number.isInteger(observation.tick)) throw new TypeError('Pilot needs a public observation');
  const o = observation, p = o.player;
  const memory = { seen: {}, jumpFor: previousMemory.jumpFor ?? null, slideFor: previousMemory.slideFor ?? null,
    lastActionTick: previousMemory.lastActionTick ?? -999, goalLane: p.targetLane,
    lastDistance: o.distance, noProgressTicks: 0, lastTick: o.tick };
  for (const h of o.hazards.slice(0, RULES.maxHazards)) memory.seen[h.id] = previousMemory.seen?.[h.id] ?? o.tick;
  if (o.distance <= (previousMemory.lastDistance ?? -1) + .0001)
    memory.noProgressTicks = Math.min(600, (previousMemory.noProgressTicks ?? 0) + Math.max(0, o.tick - (previousMemory.lastTick ?? o.tick)));
  if (o.phase !== 'running') return { actions: [], memory, intent: 'Waiting for the run' };
  const known = o.hazards.filter(h => o.tick - memory.seen[h.id] >= RULES.reactionTicks && h.distance + h.length / 2 >= o.distance - .3)
    .sort((a, b) => a.distance - b.distance || a.lane - b.lane);
  const nearest = known[0];
  const actions = [];
  let intent = 'Collect the visible coin trail';
  let lane = p.targetLane;
  if (nearest) {
    const row = known.filter(h => Math.abs(h.distance - nearest.distance) < 1);
    const byLane = new Map(row.map(h => [h.lane, h]));
    const coinValue = candidate => o.coins.filter(c => c.lane === candidate && Math.abs(c.distance - nearest.distance) < 9).length;
    const laneCost = candidate => {
      const h = byLane.get(candidate);
      // Caution depends only on the visible life count. A one-life runner will
      // accept a smaller clear-lane reward instead of an optional maneuver.
      const maneuverCost = o.lives <= 1 ? 3.4 : o.lives === 2 ? 2.0 : 1.4;
      const threat = !h ? 0 : h.type === 'bus' || h.type === 'cones' ? 100 : maneuverCost;
      return threat + Math.abs(candidate - p.targetLane) * .6 - coinValue(candidate) * .24;
    };
    lane = [0, 1, 2].sort((a, b) => laneCost(a) - laneCost(b) || Math.abs(a - p.targetLane) - Math.abs(b - p.targetLane) || a - b)[0];
    memory.goalLane = lane;
    const distance = nearest.distance - o.distance;
    // Commit lateral moves while the entire swept crossing is still in front of the obstacle.
    if (lane !== p.targetLane && distance > 5 && distance < Math.max(26, o.speed * 1.25)) {
      actions.push(lane < p.targetLane ? 'left' : 'right');
      const selected = byLane.get(lane);
      const richer = coinValue(lane) > Math.max(...[0, 1, 2].filter(candidate => candidate !== lane).map(coinValue));
      intent = !selected ? 'Choose the clear lane'
        : selected.type === 'canopy' ? (richer ? 'Take the richer slide line' : 'Line up the slide')
        : ['barrier', 'gap'].includes(selected.type) ? (richer ? 'Take the richer jump line' : 'Line up the jump') : 'Find the clear lane';
    }
    const h = byLane.get(p.targetLane);
    if (h && Math.abs(p.x - LANE_X[p.targetLane]) < .5) {
      const lead = h.distance - o.distance;
      if (['barrier', 'gap'].includes(h.type) && p.grounded && memory.jumpFor !== h.id && lead <= o.speed * .31 + h.length / 2 + .45 && lead > 0) {
        actions.push('jump'); memory.jumpFor = h.id; intent = h.type === 'gap' ? 'Jump the open drain' : 'Jump the roadwork barrier';
      } else if (h.type === 'canopy' && p.slideTicks === 0 && memory.slideFor !== h.id && lead <= o.speed * .25 + h.length / 2 + .45 && lead > 0) {
        actions.push('slide'); memory.slideFor = h.id; intent = 'Slide beneath the market canopy';
      } else if (!actions.length) intent = h.type === 'canopy' ? 'Prepare to slide' : ['barrier', 'gap'].includes(h.type) ? 'Prepare to jump' : 'Find the clear lane';
    }
  } else {
    const nearCoins = o.coins.filter(c => c.distance > o.distance + 3 && c.distance < o.distance + 22);
    const totals = [0, 1, 2].map(candidate => nearCoins.filter(c => c.lane === candidate).length - Math.abs(candidate - p.targetLane) * .5);
    const candidate = [0, 1, 2].sort((a, b) => totals[b] - totals[a] || Math.abs(a - p.targetLane) - Math.abs(b - p.targetLane))[0];
    if (totals[candidate] > 0 && candidate !== p.targetLane) actions.push(candidate < p.targetLane ? 'left' : 'right');
  }
  if (actions.length) memory.lastActionTick = o.tick;
  return { actions: actions.slice(0, 2), memory, intent };
}

const validationCache = new Map();
/**
 * Constructive reachability check for the complete geometry. Each witness is a
 * real 60 Hz traversal by the public-observation policy, including its 38 m view,
 * 12-tick reaction delay, six-tick decisions, collection and swept collision.
 * Failure means this bounded policy did not find a witness, not a proof that no
 * human route exists. Cache keys contain the full normalized geometry/rewards;
 * the 30k-seed corpus therefore reuses exact structural proofs where applicable.
 */
export function validateEncounter(encounter) {
  const codes = [], witnesses = [];
  if (!encounter || !Array.isArray(encounter.hazards) || !encounter.hazards.length) return { valid: false, codes: ['EMPTY_ENCOUNTER'], warningSeconds: 0, witnesses };
  const maximumLength = Math.max(...encounter.hazards.map(h => h.length));
  const warningSeconds = (RULES.observationRange - maximumLength / 2 - RULES.halfLength) / RULES.maxSpeed;
  if (warningSeconds < 1.1) codes.push('INSUFFICIENT_WARNING');
  if (!Number.isFinite(encounter.distance) || encounter.hazards.length > RULES.maxHazards || (encounter.coins || []).length > RULES.maxCoins) codes.push('INVALID_ENCOUNTER_BOUNDS');
  for (const h of encounter.hazards) {
    if (!Number.isInteger(h.lane) || h.lane < 0 || h.lane > 2 || ![h.x, h.y, h.width, h.height, h.length, h.distance].every(Number.isFinite) || h.width <= 0 || h.height <= 0 || h.length <= 0) codes.push('INVALID_COLLIDER');
  }
  for (const c of encounter.coins || []) if (!Number.isInteger(c.lane) || c.lane < 0 || c.lane > 2 || ![c.x, c.y, c.distance].every(Number.isFinite)) codes.push('INVALID_REWARD');
  if (codes.length) return { valid: false, codes, warningSeconds, witnesses };
  const hazards = encounter.hazards.map((h, index) => ({ id: `validation-h-${index}`, type: h.type, lane: h.lane,
    x: h.x, y: h.y, width: h.width, height: h.height, length: h.length,
    distance: q(h.distance - encounter.distance + RULES.observationRange), resolved: false }));
  const coins = (encounter.coins || []).map((c, index) => ({ id: `validation-c-${index}`, lane: c.lane, x: c.x, y: c.y,
    distance: q(c.distance - encounter.distance + RULES.observationRange), collected: false }));
  const endDistance = Math.max(...hazards.map(h => h.distance + h.length / 2)) + RULES.halfLength + .5;
  const tickBudget = Math.ceil(endDistance / (RULES.maxSpeed * RULES.dt)) + 2;
  if (tickBudget < 1 || tickBudget > 512) return { valid: false, codes: ['ENCOUNTER_TOO_LONG'], warningSeconds, witnesses };
  const cacheKey = JSON.stringify([hazards, coins]);
  if (validationCache.has(cacheKey)) return structuredClone(validationCache.get(cacheKey));
  for (let entryLane = 0; entryLane < 3; entryLane++) {
    let player = initialPlayer(entryLane), distance = 0, memory = {}, hit = null, tick = 0;
    const liveHazards = hazards.map(h => ({ ...h })), liveCoins = coins.map(c => ({ ...c })), commands = [];
    for (; tick < tickBudget && distance <= endDistance; tick++) {
      let actions = [];
      if (tick % RULES.decisionTicks === 0) {
        const visible = { distance, hazards: liveHazards, coins: liveCoins };
        const decision = decidePilot({ version: ENDLESS_VERSION, tick, phase: 'running', distance,
          speed: RULES.maxSpeed, lives: 3, player: publicPlayer(player), district: { ...DISTRICTS[encounter.districtIndex ?? 0] },
          hazards: publicHazards(visible, RULES.observationRange), coins: publicCoins(visible, RULES.observationRange) }, memory);
        memory = decision.memory; actions = decision.actions.map(type => ({ type }));
        if (actions.length) commands.push({ tick, actions: decision.actions });
      }
      const next = advancePlayer(player, actions, { hazards: liveHazards, distance, speed: RULES.maxSpeed }).player;
      const nextDistance = q(distance + RULES.maxSpeed * RULES.dt);
      hit = liveHazards.find(h => !h.resolved && sweptContact(player, next, distance, nextDistance, h));
      if (hit) break;
      for (const h of liveHazards) if (nextDistance - RULES.halfLength > h.distance + h.length / 2) h.resolved = true;
      for (const c of liveCoins) if (!c.collected && sweptCoin(player, next, distance, nextDistance, c)) c.collected = true;
      player = next; distance = nextDistance;
    }
    if (hit || distance <= endDistance) codes.push(`NO_POLICY_WITNESS_FROM_LANE_${entryLane}`);
    else witnesses.push({ entryLane, targetLane: player.targetLane, ticks: tick, actions: commands });
  }
  const flightSeconds = 2 * RULES.jumpVelocity / RULES.gravity;
  if (RULES.minimumEncounterSpacing / RULES.maxSpeed < flightSeconds + .35) codes.push('INSUFFICIENT_RECOVERY');
  const report = { valid: codes.length === 0, codes, warningSeconds, witnesses, method: 'visible-policy-physical-witness' };
  if (validationCache.size >= 256) validationCache.delete(validationCache.keys().next().value);
  validationCache.set(cacheKey, structuredClone(report));
  return report;
}

export function checksumRun(state) {
  return hash(JSON.stringify(state)).toString(16).padStart(8, '0');
}
export function serializeRun(state) {
  assertRun(state);
  return JSON.stringify({ version: ENDLESS_VERSION, checksum: checksumRun(state), state });
}
export function restoreRun(serialized) {
  if (typeof serialized === 'string' && serialized.length > 200000) throw new Error('Snapshot exceeds the bounded state budget');
  const envelope = typeof serialized === 'string' ? JSON.parse(serialized) : structuredClone(serialized);
  if (!envelope || envelope.version !== ENDLESS_VERSION) throw new Error('Unsupported snapshot version');
  if (checksumRun(envelope.state) !== envelope.checksum) throw new Error('Snapshot checksum integrity failure');
  const state = JSON.parse(JSON.stringify(envelope.state));
  const previousRevision = state.rulesRevision ?? 1;
  if (![1, 2, ENDLESS_RULE_REVISION].includes(previousRevision)) throw new Error('Unsupported rules revision');
  if (previousRevision === 1) {
    // Round-one saves remain usable. The checksum above verifies the original
    // envelope before this explicit migration adds outcome and input metadata.
    if (state.district?.index === 5 && state.district.id === 'third-mainland' && state.district.name === 'Third Mainland Bridge') state.district = { ...DISTRICTS[5] };
    state.encounterOutcomes ??= [];
    state.inputResults = [];
    state.player.pendingJumpInput ??= null; state.player.pendingSlideInput ??= null;
    synchronizeEncounters(state);
  }
  // Revision 3 changes only future generation and complete-sequence validation.
  // Retain every active collider, reward, outcome, counter and generation cursor
  // from verified revision 1/2 saves; new phrases begin at the existing cursor.
  state.rulesRevision = ENDLESS_RULE_REVISION;
  assertRun(state);
  return state;
}
function assertRun(state) {
  if (!state || state.version !== ENDLESS_VERSION || !PHASES.has(state.phase)) throw new Error('Invalid run state');
  if (state.rulesRevision !== ENDLESS_RULE_REVISION) throw new Error('Unsupported rules revision');
  checkSeed(state.seed);
  if (!DIFFICULTIES[state.difficulty] || !['ai', 'player'].includes(state.mode)) throw new Error('Invalid run options');
  if (!Number.isInteger(state.startDistrict) || state.startDistrict < 0 || state.startDistrict >= 6 || typeof state.assisted !== 'boolean' || (state.mode === 'ai' && !state.assisted)) throw new Error('Invalid run provenance');
  if (state.runId !== `eko-run-${hash(`${state.seed}|${state.difficulty}|${state.startDistrict}`).toString(16).padStart(8, '0')}`) throw new Error('Invalid run provenance');
  if (![state.tick, state.coinCount, state.score, state.eventSequence, state.nextEncounterIndex, state.clearedCount, state.clearStreak, state.trickScore].every(value => Number.isSafeInteger(value) && value >= 0)) throw new Error('Invalid run counters');
  if (![state.distance, state.speed, state.player.x, state.player.y, state.player.vy].every(Number.isFinite)) throw new Error('Non-finite run state');
  if (state.distance < 0 || state.speed < 0 || state.speed > RULES.maxSpeed || Math.abs(state.player.x) > 2.4 || state.player.y < 0) throw new Error('Out of bounds run state');
  if (!Number.isInteger(state.lives) || state.lives < 0 || state.lives > 3 || (state.phase === 'gameover') !== (state.lives === 0)) throw new Error('Invalid life/lifecycle state');
  const district = districtAt(state.startDistrict, state.distance);
  if (!state.district || state.district.index !== district.index || state.district.id !== district.id || state.district.name !== district.name) throw new Error('Invalid district provenance');
  if (![state.player.lane, state.player.targetLane].every(lane => Number.isInteger(lane) && lane >= 0 && lane < 3)) throw new Error('Invalid player lane');
  if (!Number.isInteger(state.player.slideTicks) || state.player.slideTicks < 0 || state.player.slideTicks > RULES.slideTicks || !Number.isInteger(state.player.hitTicks) || state.player.hitTicks < 0 || state.player.hitTicks > RULES.invulnerabilityTicks) throw new Error('Invalid player timing');
  if (state.score !== Math.floor(state.distance) * 10 + state.coinCount * 25 + state.trickScore || !Number.isInteger(state.combo) || state.combo < 1 || state.combo > 5) throw new Error('Invalid score');
  if (!Array.isArray(state.hazards) || state.hazards.length > RULES.maxHazards || !Array.isArray(state.coins) || state.coins.length > RULES.maxCoins || !Array.isArray(state.events) || state.events.length > RULES.maxEvents) throw new Error('Unbounded run resources');
  if (!Array.isArray(state.encounterOutcomes) || state.encounterOutcomes.length > RULES.maxHazards || !Array.isArray(state.inputResults) || state.inputResults.length > RULES.maxActionsPerTick) throw new Error('Unbounded encounter/input state');
  const encounterIds = new Set();
  for (const row of state.encounterOutcomes) {
    if (typeof row.id !== 'string' || encounterIds.has(row.id) || !Number.isFinite(row.endDistance) || row.endDistance < 0 || typeof row.failed !== 'boolean' || typeof row.settled !== 'boolean' || !Array.isArray(row.maneuvers) || row.maneuvers.length > 2 || row.maneuvers.some(maneuver => !['jump', 'slide'].includes(maneuver))) throw new Error('Invalid encounter outcome');
    encounterIds.add(row.id);
  }
  const ids = new Set();
  for (const h of state.hazards) {
    if (!['bus', 'barrier', 'canopy', 'cones', 'gap'].includes(h.type) || typeof h.id !== 'string' || ids.has(h.id) || !Number.isInteger(h.lane) || h.lane < 0 || h.lane > 2 || h.x !== LANE_X[h.lane] || typeof h.resolved !== 'boolean') throw new Error('Invalid hazard identity');
    if (![h.distance, h.width, h.height, h.length, h.y].every(Number.isFinite) || h.distance < 0 || h.width <= 0 || h.width > 2.4 || h.height <= 0 || h.height > 4 || h.length <= 0 || h.length > 6 || h.y < -1 || h.y > 3) throw new Error('Invalid hazard collider');
    ids.add(h.id);
  }
  for (const c of state.coins) {
    if (typeof c.id !== 'string' || ids.has(c.id) || !Number.isInteger(c.lane) || c.lane < 0 || c.lane > 2 || c.x !== LANE_X[c.lane] || ![c.distance, c.y].every(Number.isFinite) || c.distance < 0 || c.y < 0 || c.y > 4 || typeof c.collected !== 'boolean') throw new Error('Invalid coin');
    ids.add(c.id);
  }
}
