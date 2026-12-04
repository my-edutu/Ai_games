import {
  ENDLESS_VERSION, RULES, createRun, stepRun, observeRun, decidePilot,
  snapshotRun, serializeRun, restoreRun,
} from '/eko/endless/authority.mjs';

// The worker owns authority. Rendering, input events and optional profile storage
// communicate exclusively through messages; no network request gates a control.
const STEP_MS = 1000 / RULES.tickRate;
const MAX_CATCHUP_STEPS = 8;
const MAX_QUEUED_ACTIONS = 32;
const SNAPSHOT_EVERY_TICKS = 2;
const SAVE_EVERY_TICKS = 300;
let state = null, options = {}, epoch = 0;
let actions = [], pilotMemory = {}, pilotIntent = 'Reading the street';
let timer = null, lastTime = 0, accumulator = 0;
let lastSnapshotTick = -1, lastSaveTick = -1, lastStatus = '';
let unacknowledgedSnapshots = [], snapshotPending = false, checkpointPending = false;
let bufferedInputs = new Map(), processedEventSequence = 0;
let metrics = freshMetrics();
function freshMetrics() {
  return { logicalTickRate: RULES.tickRate, snapshotRate: 30, totalSteps: 0,
    decisions: 0, pilotActions: 0, maximumTickMs: 0, maximumDebtMs: 0,
    inputOverflows: 0, catchupBatches: 0 };
}
function sendSnapshot() {
  if (!state) return;
  if (unacknowledgedSnapshots.length >= 2) { snapshotPending = true; return; }
  self.postMessage({
    type: 'snapshot',
    snapshot: { ...snapshotRun(state), epoch,
      pilot: { intent: state.mode === 'ai' ? pilotIntent : 'You are in control',
        decisionEveryTicks: RULES.decisionTicks, reactionTicks: RULES.reactionTicks } },
    metrics: { ...metrics, timingDebtMs: Math.round(accumulator), intent: state.mode === 'ai' ? pilotIntent : 'You are in control' },
  });
  unacknowledgedSnapshots.push(state.tick); snapshotPending = false;
  lastSnapshotTick = state.tick;
}
function sendCheckpoint() {
  if (!state) return;
  if (unacknowledgedSnapshots.length >= 2) { checkpointPending = true; return; }
  self.postMessage({ type: 'checkpoint', epoch, serialized: serializeRun(state), options: { ...options } });
  checkpointPending = false;
  lastSaveTick = state.tick;
}
function status(code, detail) {
  if (lastStatus === code) return;
  lastStatus = code;
  self.postMessage({ type: 'status', code, detail });
}
function inputResult(action, status, reason) {
  if (action.inputId === undefined) return;
  self.postMessage({ type: 'input-result', epoch, inputId: action.inputId,
    actionIndex: action.actionIndex ?? 0, action: action.type,
    appliedTick: state?.tick ?? 0, status, ...(reason ? { reason } : {}) });
}
function rejectQueued(reason) {
  for (const action of actions.splice(0)) inputResult(action, 'rejected', reason);
}
const inputKey = value => JSON.stringify([typeof value.inputId, value.inputId, value.actionIndex ?? 0]);
function finishBuffered(value, status, reason, appliedTick = state?.tick ?? 0) {
  const key = inputKey(value), pending = bufferedInputs.get(key);
  if (!pending) return;
  bufferedInputs.delete(key);
  self.postMessage({ type: 'input-result', epoch, inputId: pending.inputId,
    actionIndex: pending.actionIndex ?? 0, action: pending.action,
    appliedTick, status, terminal: true, reason });
}
function rejectBuffered(reason) {
  for (const pending of [...bufferedInputs.values()]) finishBuffered(pending, 'rejected', reason);
}
function forwardInputOutcomes() {
  // Register the initial handling result first, including ordered commands that
  // supersede another command in this same tick. Terminal results never replace
  // that initial latency sample. Only exact IDs accepted as buffered are tracked.
  for (const result of state.inputResults || []) {
    self.postMessage({ type: 'input-result', epoch, ...result });
    if (result.status === 'buffered') bufferedInputs.set(inputKey(result), result);
  }
  for (const signal of state.events) {
    const sequence = Number(signal.id.slice(signal.id.lastIndexOf(':') + 1));
    if (sequence < processedEventSequence || signal.inputId === undefined) continue;
    if (signal.type === 'player.jumped' || signal.type === 'player.slid') finishBuffered(signal, 'applied', 'executed', signal.tick);
    else if (signal.type === 'input.expired') finishBuffered(signal, 'no-effect', 'expired', signal.tick);
    else if (signal.type === 'input.superseded') finishBuffered(signal, 'no-effect', 'superseded', signal.tick);
    else if (signal.type === 'input.cancelled') finishBuffered(signal, 'rejected', signal.reason || 'cancelled', signal.tick);
  }
  processedEventSequence = state.eventSequence;
}
function startRun(nextOptions = {}, savedRun = null) {
  const next = savedRun ? restoreRun(savedRun) : createRun(nextOptions);
  if (savedRun && next.phase === 'gameover') throw new Error('A completed run cannot be resumed');
  rejectQueued('run-restarted');
  rejectBuffered('run-restarted');
  state = next;
  // Physical buffers survive a checkpoint, but their message correlation IDs
  // belong to the former worker epoch. Do not let a newly reused ID receive the
  // old buffer's later execution/supersession notification.
  if (savedRun) state.player = { ...state.player, pendingJumpInput: null, pendingSlideInput: null };
  options = { seed: state.seed, mode: state.mode, difficulty: state.difficulty, startDistrict: state.startDistrict };
  epoch++;
  actions = []; pilotMemory = {}; pilotIntent = 'Reading the street';
  bufferedInputs = new Map(); processedEventSequence = state.eventSequence;
  accumulator = 0; lastSnapshotTick = -1; lastSaveTick = -1;
  unacknowledgedSnapshots = []; snapshotPending = false; checkpointPending = false;
  lastTime = performance.now(); lastStatus = ''; metrics = freshMetrics();
  if (timer !== null) clearTimeout(timer);
  sendSnapshot(); sendCheckpoint();
  timer = setTimeout(pump, 8);
}
function fail(error) {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  rejectQueued('authority-stopped');
  rejectBuffered('authority-stopped');
  if (state?.phase === 'running') {
    try { state = stepRun(state, ['pause']); sendSnapshot(); } catch {}
  }
  self.postMessage({ type: 'error', code: 'AUTHORITY_STOPPED', message: String(error?.message || error) });
}
function pump() {
  timer = null;
  if (!state) return;
  try {
    const now = performance.now();
    const elapsed = Math.max(0, now - lastTime);
    lastTime = now;
    if (state.phase === 'paused') {
      // An explicit pause stops logical time and starts a new scheduling origin.
      accumulator = 0;
      timer = setTimeout(pump, 40);
      return;
    }
    if (state.phase === 'gameover') {
      // The UI owns result presentation, record settlement and the next start.
      accumulator = 0;
      return;
    }
    accumulator += elapsed;
    metrics.maximumDebtMs = Math.max(metrics.maximumDebtMs, Math.round(accumulator));
    if (accumulator > 500) status('catching-up', 'Recovering fixed simulation ticks after a delayed worker callback.');
    else if (lastStatus === 'catching-up' && accumulator < 80) status('running', 'Simulation timing recovered.');
    let steps = 0;
    while (accumulator + 1e-6 >= STEP_MS && steps < MAX_CATCHUP_STEPS && state.phase === 'running') {
      let nextActions = actions.splice(0, RULES.maxActionsPerTick);
      if (state.mode === 'ai' && state.tick % RULES.decisionTicks === 0) {
        const decision = decidePilot(observeRun(state), pilotMemory);
        pilotMemory = decision.memory; pilotIntent = decision.intent;
        nextActions.push(...decision.actions);
        metrics.decisions++; metrics.pilotActions += decision.actions.length;
      }
      const started = performance.now();
      state = stepRun(state, nextActions);
      forwardInputOutcomes();
      metrics.maximumTickMs = Math.max(metrics.maximumTickMs, performance.now() - started);
      metrics.totalSteps++; steps++; accumulator -= STEP_MS;
      if (state.tick - lastSaveTick >= SAVE_EVERY_TICKS || state.phase === 'gameover') sendCheckpoint();
    }
    if (steps === MAX_CATCHUP_STEPS) metrics.catchupBatches++;
    if (state.phase === 'gameover') { rejectQueued('run-ended'); rejectBuffered('run-ended'); }
    if (state.tick - lastSnapshotTick >= SNAPSHOT_EVERY_TICKS || state.phase === 'gameover') sendSnapshot();
    // Preserve the remaining logical debt. Never enlarge dt or silently drop ticks.
    timer = setTimeout(pump, accumulator >= STEP_MS ? 0 : 8);
  } catch (error) { fail(error); }
}

self.addEventListener('message', ({ data }) => {
  try {
    if (!data || typeof data !== 'object') return;
    if (data.type === 'ack') {
      if (data.epoch !== epoch || !Number.isSafeInteger(data.tick)) return;
      unacknowledgedSnapshots = unacknowledgedSnapshots.filter(tick => tick > data.tick);
      if (checkpointPending) sendCheckpoint();
      if (snapshotPending) sendSnapshot();
    } else if (data.type === 'start') {
      startRun(data.options || {}, data.savedRun || null);
    } else if (data.type === 'restart') {
      startRun({ ...options, ...(data.options || {}) });
    } else if (data.type === 'input') {
      const incoming = Array.isArray(data.actions) ? data.actions : typeof data.action === 'string' ? [data.action] : [];
      const validId = (Number.isSafeInteger(data.inputId) && data.inputId >= 0)
        || (typeof data.inputId === 'string' && data.inputId.length > 0 && data.inputId.length <= 64);
      for (let index = 0; index < Math.min(incoming.length, RULES.maxActionsPerTick); index++) {
        const raw = incoming[index];
        const type = typeof raw === 'string' ? raw : raw?.type;
        const action = { type, ...(validId ? { inputId: data.inputId, actionIndex: index } : {}) };
        if (incoming.length > RULES.maxActionsPerTick) { inputResult(action, 'rejected', 'request-action-limit'); continue; }
        if (!['left', 'right', 'jump', 'slide'].includes(type)) { inputResult(action, 'rejected', 'invalid-action'); continue; }
        if (!state || state.phase !== 'running' || state.mode !== 'player') { inputResult(action, 'rejected', 'player-control-unavailable'); continue; }
        if (actions.length >= MAX_QUEUED_ACTIONS) { metrics.inputOverflows++; inputResult(action, 'rejected', 'input-queue-full'); continue; }
        actions.push(action);
      }
    } else if (data.type === 'pause' && state) {
      rejectQueued('paused-before-application');
      state = stepRun(state, ['pause']); accumulator = 0;
      lastTime = performance.now(); sendSnapshot(); sendCheckpoint();
    } else if (data.type === 'resume' && state) {
      rejectQueued('resume-cleared-queue');
      state = stepRun(state, ['resume']); accumulator = 0;
      lastTime = performance.now(); sendSnapshot();
    } else if (data.type === 'settings') {
      const settings = data.settings || data;
      if (['easy', 'normal', 'hard'].includes(settings.difficulty)) options.difficulty = settings.difficulty;
      if (Number.isInteger(settings.startDistrict) && settings.startDistrict >= 0 && settings.startDistrict < 6) options.startDistrict = settings.startDistrict;
      if (state && ['ai', 'player'].includes(settings.mode)) {
        rejectQueued('mode-changed');
        state = stepRun(state, [{ type: 'set-mode', mode: settings.mode }]);
        forwardInputOutcomes();
        options.mode = settings.mode; actions = []; pilotMemory = {}; sendSnapshot();
      }
    } else if (data.type === 'save') sendCheckpoint();
    else if (data.type === 'snapshot') sendSnapshot();
  } catch (error) { fail(error); }
});
self.postMessage({ type: 'ready', version: ENDLESS_VERSION });
