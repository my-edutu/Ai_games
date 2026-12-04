'use strict';

const crypto = require('node:crypto');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const STATIC_ROOT = path.resolve(__dirname, '../public/complete-runtime');
const THREE_BUILD_ROOT = path.dirname(require.resolve('three'));
const VENDOR_MODULES = new Set(['three.module.js', 'three.core.js']);
const COMPILED_RUNTIME = path.resolve(__dirname, '../../../dist/games/marble-survival/src/index.js');
const DEFAULT_CHECKPOINT_PATH = path.resolve(__dirname, '../.runtime/season.json');
const REPLAY_SAMPLE_TICKS = 1;
const SECURITY_HEADERS = Object.freeze({
  'content-security-policy': "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'",
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'SAMEORIGIN',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
});

const INFLUENCE_CATALOGUE = Object.freeze({
  'wind-vote': Object.freeze(['north', 'south', 'east', 'west']),
  'gate-tempo': Object.freeze(['steady', 'fast', 'slow']),
  'shield-orb': Object.freeze(['leader', 'midpack', 'underdog']),
  'cheer-pulse': Object.freeze(['left', 'centre', 'right']),
  'theme-vote': Object.freeze(['ivory', 'graphite', 'championship']),
  'next-arena': Object.freeze(['technical', 'speed', 'survival']),
});

function loadAuthorityModule() {
  try {
    return require(COMPILED_RUNTIME);
  } catch (error) {
    if (error && error.code === 'MODULE_NOT_FOUND') {
      const wrapped = new Error('Game 7 compiled authority is missing. Run `npm run build` before starting the browser source.');
      wrapped.cause = error;
      throw wrapped;
    }
    throw error;
  }
}

function json(response, status, payload, extraHeaders = {}) {
  response.writeHead(status, {
    ...SECURITY_HEADERS,
    ...extraHeaders,
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
  });
  response.end(JSON.stringify(payload));
}

const replayDeliveryCache = new WeakMap();
function deliverReplay(request, response, replay) {
  if (!replay.available) return json(response, 200, replay);
  let encoded = replayDeliveryCache.get(replay);
  if (!encoded) {
    // Retain the full source ring on the server. Deliver the real event and its
    // immediate approach, not sixteen seconds the director cannot play.
    const eventIndex = replay.frames.findIndex(frame => frame.tick > replay.highlight.tick);
    if(eventIndex<0)return json(response,200,{...replay,available:false,firstTick:null,lastTick:null,highlight:null,frames:[],reason:'missing-post-event-frame'});
    let lastIndex = eventIndex;
    while (lastIndex + 1 < replay.frames.length && replay.frames[lastIndex + 1].tick <= replay.highlight.tick + 12) lastIndex += 1;
    const clipFrameBudget = Math.ceil(replay.tickRate * 1.75 / replay.sampleEveryTicks) + 1;
    const frames = replay.frames.slice(Math.max(0, lastIndex - clipFrameBudget + 1), lastIndex + 1);
    if(replay.highlight.type==='marble-eliminated'&&replay.highlight.tick-frames[0].tick<Math.ceil(replay.tickRate*.4))
      return json(response,200,{...replay,available:false,firstTick:null,lastTick:null,highlight:null,frames:[],reason:'insufficient-elimination-preroll'});
    const payload = { ...replay, sourceFirstTick: replay.firstTick, sourceLastTick: replay.lastTick,
      recordedFrameCount: replay.frames.length, firstTick: frames[0].tick, lastTick: frames.at(-1).tick, frames };
    const plain = Buffer.from(JSON.stringify(payload));
    encoded = { plain, gzip: zlib.gzipSync(plain, { level: 1 }) };
    replayDeliveryCache.set(replay, encoded);
  }
  const gzip = /(?:^|,)\s*gzip(?:\s*;\s*q=(?!0(?:\.0*)?(?:\s|,|$))[\d.]+)?\s*(?:,|$)/i.test(String(request.headers['accept-encoding'] || ''));
  const data = gzip ? encoded.gzip : encoded.plain;
  response.writeHead(200, { ...SECURITY_HEADERS, 'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8', 'content-length': data.length,
    vary: 'Accept-Encoding', ...(gzip ? { 'content-encoding': 'gzip' } : {}) });
  response.end(data);
}

function text(response, status, payload, contentType = 'text/plain; charset=utf-8') {
  response.writeHead(status, { ...SECURITY_HEADERS, 'cache-control': 'no-store', 'content-type': contentType });
  response.end(payload);
}

async function readJson(request, limit = 16 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) {
      const error = new Error('request body too large');
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  if (chunks.length === 0) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('invalid json');
    error.status = 400;
    throw error;
  }
}

function safeStaticPath(urlPath) {
  if (urlPath.startsWith('/vendor/')) {
    const moduleName = urlPath.slice('/vendor/'.length);
    return VENDOR_MODULES.has(moduleName) ? path.join(THREE_BUILD_ROOT, moduleName) : null;
  }
  const clean = urlPath === '/' ? '/index.html' : urlPath;
  const normalized = path.posix.normalize(clean).replace(/^\.\.(\/|\\|$)/, '');
  const target = path.resolve(STATIC_ROOT, `.${normalized}`);
  return target.startsWith(STATIC_ROOT) ? target : null;
}

function constantTimeEqual(left, right) {
  const leftBuffer = Buffer.from(String(left));
  const rightBuffer = Buffer.from(String(right));
  if (leftBuffer.length !== rightBuffer.length) {
    const maximum = Math.max(leftBuffer.length, rightBuffer.length, 1);
    const paddedLeft = Buffer.alloc(maximum);
    const paddedRight = Buffer.alloc(maximum);
    leftBuffer.copy(paddedLeft);
    rightBuffer.copy(paddedRight);
    crypto.timingSafeEqual(paddedLeft, paddedRight);
    return false;
  }
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function createOperatorController(token, historyCap = 256) {
  const history = [];
  function record(entry) {
    history.push(Object.freeze({ ...entry }));
    while (history.length > historyCap) history.shift();
  }
  return {
    execute({ suppliedToken, command, actor, at }) {
      if (!constantTimeEqual(suppliedToken, token)) {
        record({ command, actor, at, ok: false, reason: 'unauthorized' });
        return { status: 401, ok: false, reason: 'unauthorized' };
      }
      if (!['pause', 'resume', 'restart', 'clean-feed'].includes(command)) {
        record({ command, actor, at, ok: false, reason: 'unsupported-command' });
        return { status: 400, ok: false, reason: 'unsupported-command' };
      }
      record({ command, actor, at, ok: true });
      return { status: 200, ok: true };
    },
    history() {
      return history.map((entry) => ({ ...entry }));
    },
  };
}

function clampInteger(value, minimum, maximum, fallback) {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(minimum, Math.min(maximum, Math.trunc(value)));
}

function checkpointError(message, cause) {
  const error = new Error(`Marble checkpoint ${message}`, cause ? { cause } : undefined);
  error.code = 'checkpoint-error';
  return error;
}

function checkpointLocation(input) {
  if (input === undefined || input === null || input === false) return null;
  if (typeof input !== 'string' || input.length === 0) throw checkpointError('path must be a non-empty private file path.');
  const location = path.resolve(input);
  if (location === STATIC_ROOT || location.startsWith(STATIC_ROOT + path.sep)
    || location === THREE_BUILD_ROOT || location.startsWith(THREE_BUILD_ROOT + path.sep)) {
    throw checkpointError('path cannot be inside a publicly served directory.');
  }
  return location;
}

function atomicCheckpoint(location, contents) {
  const directory = path.dirname(location);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const temporary = `${location}.${process.pid}.tmp`;
  const backupTemporary = `${location}.${process.pid}.bak.tmp`;
  let descriptor;
  try {
    descriptor = fs.openSync(temporary, 'w', 0o600);
    fs.writeFileSync(descriptor, contents, 'utf8');
    fs.fsyncSync(descriptor);
    fs.closeSync(descriptor); descriptor = undefined;
    if (fs.existsSync(location)) {
      fs.copyFileSync(location, backupTemporary);
      fs.chmodSync(backupTemporary, 0o600);
      descriptor = fs.openSync(backupTemporary, 'r');
      fs.fsyncSync(descriptor);
      fs.closeSync(descriptor); descriptor = undefined;
      fs.renameSync(backupTemporary, location + '.bak');
    }
    fs.renameSync(temporary, location);
    // On the supported local filesystem, the directory entry is durable too.
    descriptor = fs.openSync(directory, 'r');
    fs.fsyncSync(descriptor);
    fs.closeSync(descriptor); descriptor = undefined;
  } finally {
    if (descriptor !== undefined) fs.closeSync(descriptor);
    for (const file of [temporary, backupTemporary]) {
      try { fs.unlinkSync(file); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
  }
}

function createRuntime(options = {}) {
  const {
    MarbleRuntime,
    createMarbleSnapshot,
    restoreMarbleSnapshot,
    parseMarbleConfig,
    createMarblePresentationSnapshot,
    selectMarblePresentationEvents,
    chooseMarbleCameraDirective,
  } = loadAuthorityModule();
  const requestedSeed = options.seed ?? process.env.GAME7_SEED;
  const checkpointPath = checkpointLocation(options.checkpointPath);
  const checkpointEveryTicks = clampInteger(Number(options.checkpointEveryTicks), 1, 100000, 1800);
  let authority;
  let restored = false;
  if (checkpointPath && fs.existsSync(checkpointPath)) {
    try {
      if (fs.statSync(checkpointPath).size > 8 * 1024 * 1024) throw new Error('file exceeds the 8 MiB checkpoint budget');
      authority = restoreMarbleSnapshot(JSON.parse(fs.readFileSync(checkpointPath, 'utf8')));
      if (requestedSeed !== undefined && String(requestedSeed) !== authority.rootSeed) throw new Error('seed does not match the saved season');
      if (options.config && JSON.stringify(parseMarbleConfig({ ...authority.config, ...options.config })) !== JSON.stringify(authority.config)) {
        throw new Error('config does not match the saved season');
      }
      restored = true;
    } catch (error) {
      throw checkpointError(`could not be restored: ${error.message}. The saved file was left unchanged.`, error);
    }
  } else {
    authority = MarbleRuntime.create(options.config || {}, String(requestedSeed ?? 'broadcast-1'));
  }
  const seed = authority.rootSeed;
  const operatorToken = String(options.operatorToken || process.env.GAME7_OPERATOR_TOKEN || 'local-self-test-only');
  const pauseOnTournamentResult = options.pauseOnTournamentResult === true;
  const operator = createOperatorController(operatorToken, 256);
  const events = [];
  const replayFrameCap = clampInteger(Number(options.replayFrameCap), 2, 240, 240);
  const replayFrames = [];
  const replayHighlights = [];
  let replayKey = '';
  let sealedReplay = null;
  let cameraDirective = null;
  let stepsSinceCheckpoint = 0;
  const persistence = { enabled: Boolean(checkpointPath), restored, lastSavedTick: null, lastSavedRunIndex: null, error: null };
  const state = {
    paused: false,
    cleanFeed: false,
    authorityRunning: true,
    streamConnected: true,
    startedAt: Date.now(),
    lastStepAt: Date.now(),
  };

  function drainAuthorityEvents() {
    // The authority queue already has a fixed maximum. Drain this actual tick
    // completely so a large contact batch cannot delay a finish into a later
    // frame. Separate public budgets prevent contact traffic hiding outcomes.
    const drained = authority.drainEvents();
    const retained = selectMarblePresentationEvents(authority.state, [...events, ...drained]);
    events.splice(0, events.length, ...retained.map(event => Object.freeze({
      ...event, data: Object.freeze({ ...event.data }),
    })));
    return drained;
  }

  function roundKey() {
    return `${authority.state.season.id}:${authority.state.runIndex}:${authority.state.roundIndex}:${authority.state.championshipHeat ?? 1}`;
  }

  function resetReplay() {
    replayKey = roundKey();
    replayFrames.length = 0;
    replayHighlights.length = 0;
    sealedReplay = null;
    cameraDirective = null;
  }

  function replayWindowOpen() {
    return ['round-result', 'tournament-result', 'intermission'].includes(authority.state.lifecycle);
  }

  function recordReplayFrame(snapshot, drained) {
    if (sealedReplay) return;
    for (const event of drained) {
      const finish = event.type === 'marble-qualified' && snapshot.round.mode === 'race'
        && Number.isFinite(event.data?.crossingFraction);
      const contact = event.type === 'physics-contact' && Number(event.data?.impulse) >= 80;
      const elimination = event.type === 'marble-eliminated' && ['fell-off','pit','kill-zone'].includes(event.data?.cause)
        && replayFrames.length > 1 && replayFrames[0].tick <= event.tick - Math.ceil(authority.config.tickRate * 0.4);
      if (!finish && !contact && !elimination) continue;
      // A small allowlist keeps the replay envelope as public as its frames.
      const data = {};
      for (const key of ['marbleId', 'otherMarbleId', 'colliderId', 'kind', 'impulse', 'finishRank', 'crossingFraction', 'cause', 'hazardId']) {
        const value = event.data?.[key];
        if (typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))) data[key] = value;
      }
      replayHighlights.push(Object.freeze({ seq: event.seq, tick: event.tick, type: event.type, data: Object.freeze(data) }));
    }
    while (replayHighlights.length > 96) replayHighlights.shift();
    // Regular recording follows the authority clock, never the HTTP poll rate.
    // A result boundary may add its exact off-grid tick so a finish is retained.
    if ((snapshot.tick % REPLAY_SAMPLE_TICKS === 0 || replayWindowOpen())
      && replayFrames.at(-1)?.tick !== snapshot.tick) replayFrames.push(snapshot);
    while (replayFrames.length > replayFrameCap) replayFrames.shift();
    const firstTick = replayFrames[0]?.tick;
    while (replayHighlights.length && replayHighlights[0].tick < firstTick) replayHighlights.shift();
    if (replayWindowOpen() && replayFrames.length >= 2) {
      const eligible = replayHighlights.filter(event => event.tick >= firstTick && event.tick <= snapshot.tick
        && (event.type!=='marble-eliminated'||event.tick-firstTick>=Math.ceil(authority.config.tickRate*.4)));
      const highlight = eligible.findLast(event => event.type === 'marble-qualified' || event.type === 'marble-eliminated')
        ?? eligible.slice().sort((left, right) => right.data.impulse - left.data.impulse || right.tick - left.tick)[0];
      if (!highlight) return;
      sealedReplay = Object.freeze({
        version: 1,
        available: true,
        id: `${replayKey}:${highlight.seq}:${snapshot.tick}`,
        seasonId: authority.state.season.id,
        championId: snapshot.camera.championId,
        runIndex: authority.state.runIndex,
        roundIndex: authority.state.roundIndex,
        heatNumber: authority.state.championshipHeat ?? 1,
        tickRate: authority.config.tickRate,
        sampleEveryTicks: REPLAY_SAMPLE_TICKS,
        firstTick,
        lastTick: snapshot.tick,
        sealedAtTick: snapshot.tick,
        highlight,
        frames: Object.freeze([...replayFrames]),
      });
    }
  }

  function buildSnapshot(updateCamera = false) {
    const base = createMarblePresentationSnapshot(authority.state, events);
    const directive = chooseMarbleCameraDirective({
      tick: base.tick,
      lifecycle: base.lifecycle,
      round: {
        qualified: base.round.qualified,
        quota: base.round.quota,
        remaining: base.round.remaining,
      },
      leaderId: base.camera.leaderId,
      dangerIds: [...base.camera.dangerIds],
      contestedQualificationIds: [...base.camera.contestedQualificationIds],
      championId: base.camera.championId,
      events: base.events.map((event) => ({
        seq: event.seq,
        tick: event.tick,
        type: event.type,
        data: { ...event.data },
      })),
    }, cameraDirective);
    const recordedDirective = Object.freeze({ ...directive, focusIds: Object.freeze([...directive.focusIds]) });
    if (updateCamera) cameraDirective = recordedDirective;
    const snapshot = Object.freeze({
      ...base,
      broadcast: Object.freeze({
        tickRate: authority.config.tickRate,
        sampleEveryTicks: REPLAY_SAMPLE_TICKS,
        intermissionRemaining: authority.state.intermissionRemaining,
        playbackRemainingTicks: base.lifecycle === 'round-result' ? authority.state.roundResultRemaining
          : base.lifecycle === 'intermission' ? authority.state.intermissionRemaining
            : base.lifecycle === 'tournament-result' ? authority.config.intermissionTicks : 0,
      }),
      camera: Object.freeze({
        ...base.camera,
        directive: recordedDirective,
      }),
    });
    return snapshot;
  }

  function currentSnapshot() {
    return buildSnapshot();
  }

  function currentReplay() {
    if (sealedReplay && replayKey === roundKey() && replayWindowOpen()) return sealedReplay;
    return Object.freeze({
      version: 1,
      available: false,
      championId: null,
      seasonId: authority.state.season.id,
      runIndex: authority.state.runIndex,
      roundIndex: authority.state.roundIndex,
      heatNumber: authority.state.championshipHeat ?? 1,
      tickRate: authority.config.tickRate,
      sampleEveryTicks: REPLAY_SAMPLE_TICKS,
      firstTick: null,
      lastTick: null,
      sealedAtTick: null,
      highlight: null,
      frames: Object.freeze([]),
    });
  }

  function publicEvents() {
    return createMarblePresentationSnapshot(authority.state, events).events;
  }

  function saveCheckpoint() {
    if (!checkpointPath) return Object.freeze({ ...persistence });
    try {
      atomicCheckpoint(checkpointPath, JSON.stringify(createMarbleSnapshot(authority)) + '\n');
      persistence.lastSavedTick = authority.state.tick;
      persistence.lastSavedRunIndex = authority.state.runIndex;
      persistence.error = null;
      stepsSinceCheckpoint = 0;
    } catch (error) {
      persistence.error = String(error.code || 'checkpoint-write-failed');
      throw checkpointError(`write failed (${persistence.error}). The live season remains in memory.`, error);
    }
    return Object.freeze({ ...persistence });
  }

  function saveCheckpointDuringRun() {
    try { saveCheckpoint(); } catch (error) {
      // Persistence failure is visible to the operator, without pausing physics.
      console.error(JSON.stringify({ type: 'marble-checkpoint-failed', code: persistence.error }));
    }
  }

  function advance() {
    if (state.paused || !state.authorityRunning) return authority.state;
    const beforeTick = authority.state.tick;
    const beforeRun = authority.state.runIndex;
    const beforeLifecycle = authority.state.lifecycle;
    const next = authority.step();
    state.lastStepAt = Date.now();
    const drained = drainAuthorityEvents();
    if (replayKey !== roundKey()) resetReplay();
    recordReplayFrame(buildSnapshot(true), drained);
    stepsSinceCheckpoint += 1;
    if ((next.lifecycle === 'tournament-result' && beforeLifecycle !== 'tournament-result')
      || next.runIndex !== beforeRun || stepsSinceCheckpoint >= checkpointEveryTicks) saveCheckpointDuringRun();
    if (next.lifecycle === 'quarantined') state.authorityRunning = false;
    if (next.tick < beforeTick && next.runIndex === 0) {
      state.authorityRunning = false;
      throw new Error('authority tick regressed without a tournament restart');
    }
    if (pauseOnTournamentResult && next.lifecycle === 'tournament-result' && next.result?.kind === 'champion') {
      state.paused = true;
    }
    return next;
  }

  function restart() {
    authority.restart();
    resetReplay();
    state.authorityRunning = true;
    state.lastStepAt = Date.now();
    const drained = drainAuthorityEvents();
    recordReplayFrame(buildSnapshot(true), drained);
    saveCheckpointDuringRun();
    return authority.state;
  }

  function health() {
    const tickLag = Math.max(0, Math.floor((Date.now() - state.lastStepAt) / 100));
    let status = 'healthy';
    if (!state.authorityRunning || authority.state.lifecycle === 'quarantined') status = 'unhealthy';
    else if (!state.streamConnected || tickLag > 45 || persistence.error) status = 'degraded';
    return {
      status,
      authorityRunning: state.authorityRunning,
      streamConnected: state.streamConnected,
      tickLag,
      uptimeSeconds: Math.floor((Date.now() - state.startedAt) / 1000),
      runIndex: authority.state.runIndex,
      roundIndex: authority.state.roundIndex,
      roundNumber: authority.state.roundNumber,
      lifecycle: authority.state.lifecycle,
      tick: authority.state.tick,
      checkpoint: { ...persistence },
    };
  }

  const initialEvents = drainAuthorityEvents();
  resetReplay();
  recordReplayFrame(buildSnapshot(true), initialEvents);
  if (checkpointPath && !restored) saveCheckpoint();
  else if (restored) {
    persistence.lastSavedTick = authority.state.tick;
    persistence.lastSavedRunIndex = authority.state.runIndex;
  }
  return {
    seed,
    operatorToken,
    authority,
    operator,
    events,
    state,
    currentSnapshot,
    currentReplay,
    publicEvents,
    advance,
    restart,
    saveCheckpoint,
    health,
  };
}

function createServer(options = {}) {
  const runtime = createRuntime(options);
  const requestHandler = async (request, response) => {
    const origin = `http://${request.headers.host || 'localhost'}`;
    const url = new URL(request.url || '/', origin);
    try {
      if (request.method === 'GET' && url.pathname === '/api/snapshot') return json(response, 200, runtime.currentSnapshot());
      if (request.method === 'GET' && url.pathname === '/api/replay') return deliverReplay(request, response, runtime.currentReplay());
      if (request.method === 'GET' && url.pathname === '/api/events') return json(response, 200, { events: runtime.publicEvents() });
      if (request.method === 'GET' && url.pathname === '/api/health') return json(response, 200, runtime.health());
      if (request.method === 'GET' && url.pathname === '/api/metrics') {
        return text(response, 200, [
          '# TYPE game7_tick gauge',
          `game7_tick ${runtime.authority.state.tick}`,
          '# TYPE game7_round gauge',
          `game7_round ${runtime.authority.state.roundNumber}`,
          '# TYPE game7_survivors gauge',
          `game7_survivors ${runtime.authority.state.activeIds.length}`,
          '# TYPE game7_paused gauge',
          `game7_paused ${runtime.state.paused ? 1 : 0}`,
        ].join('\n') + '\n', 'text/plain; version=0.0.4; charset=utf-8');
      }
      if (request.method === 'GET' && url.pathname === '/api/catalogue') {
        return json(response, 200, {
          catalogue: INFLUENCE_CATALOGUE,
          authorityInfluenceEnabled: false,
          note: 'Viewer voting is disabled until votes are routed through the deterministic authority API.',
        });
      }
      if (request.method === 'POST' && url.pathname === '/api/influence') {
        await readJson(request);
        return json(response, 503, { accepted: false, applied: false, reason: 'authority-influence-unavailable' });
      }
      if (request.method === 'POST' && url.pathname === '/api/operator') {
        const body = await readJson(request);
        const suppliedToken = String(request.headers.authorization || '').replace(/^Bearer\s+/i, '');
        const result = runtime.operator.execute({
          suppliedToken,
          command: String(body.command || ''),
          actor: String(body.actor || 'unknown'),
          at: Number(body.at || Date.now()),
        });
        if (result.ok) {
          if (body.command === 'pause') runtime.state.paused = true;
          if (body.command === 'resume') runtime.state.paused = false;
          if (body.command === 'restart') runtime.restart();
          if (body.command === 'clean-feed') runtime.state.cleanFeed = Boolean(body.enabled);
        }
        return json(response, result.status, result);
      }
      if (request.method !== 'GET') return json(response, 405, { error: 'method-not-allowed' });

      const filePath = safeStaticPath(url.pathname);
      if (!filePath) return json(response, 404, { error: 'not-found' });
      let data;
      try {
        data = fs.readFileSync(filePath);
      } catch {
        return json(response, 404, { error: 'not-found' });
      }
      const extension = path.extname(filePath);
      const contentTypes = {
        '.html': 'text/html; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.js': 'text/javascript; charset=utf-8',
        '.svg': 'image/svg+xml',
        '.json': 'application/json; charset=utf-8',
        '.webm': 'video/webm',
        '.mp4': 'video/mp4',
        '.jpg': 'image/jpeg',
        '.png': 'image/png',
      };
      response.writeHead(200, {
        ...SECURITY_HEADERS,
        'cache-control': extension === '.html' ? 'no-store' : 'public, max-age=300',
        'content-type': contentTypes[extension] || 'application/octet-stream',
      });
      response.end(data);
    } catch (error) {
      json(response, error.status || 500, { error: error.status ? error.message : 'internal-error' });
    }
  };

  const server = http.createServer(requestHandler);
  const tickMilliseconds = 1000 / runtime.authority.config.tickRate;
  let nextTickAt = performance.now() + tickMilliseconds;
  const timer = setInterval(() => {
    try {
      if (options.tickIntervalMs) runtime.advance();
      else {
        const at = performance.now();
        // A monotonic accumulator avoids rounding a 60 Hz clock to 17 ms.
        // Catch-up is bounded; each update is still one real authority step.
        if (at - nextTickAt > tickMilliseconds * 8) nextTickAt = at - tickMilliseconds * 8;
        for (let count = 0; count < 8 && at >= nextTickAt; count += 1) {
          runtime.advance(); nextTickAt += tickMilliseconds;
        }
      }
    } catch {
      runtime.state.authorityRunning = false;
    }
  }, options.tickIntervalMs || Math.max(2, Math.floor(tickMilliseconds / 4)));
  timer.unref();
  server.on('close', () => {
    clearInterval(timer);
    try { runtime.saveCheckpoint(); } catch (error) {
      console.error(JSON.stringify({ type: 'marble-checkpoint-shutdown-failed', code: error.code }));
    }
  });
  return { server, runtime };
}

async function selfTest() {
  const { server } = createServer({ seed: 'self-test', operatorToken: 'test-token', tickIntervalMs: 25, replayFrameCap: 8 });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const base = `http://127.0.0.1:${address.port}`;
  try {
    const index = await fetch(`${base}/`);
    if (!index.ok || !(await index.text()).includes('Marble Survival Tournament')) throw new Error('index smoke failed');

    const snapshotResponse = await fetch(`${base}/api/snapshot`);
    const snapshotText = await snapshotResponse.text();
    if (!snapshotResponse.ok || !snapshotText.includes('"version":1') || snapshotText.includes('self-test')) throw new Error('snapshot authority/sanitization failed');
    const snapshot = JSON.parse(snapshotText);
    if (!snapshot.camera?.directive?.mode) throw new Error('camera directive missing');

    const replay = await (await fetch(`${base}/api/replay`)).json();
    if (replay.available !== false || !Array.isArray(replay.frames)) throw new Error('replay endpoint failed');

    const health = await (await fetch(`${base}/api/health`)).json();
    if (!['healthy', 'degraded'].includes(health.status)) throw new Error('health endpoint failed');

    const influence = await fetch(`${base}/api/influence`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'self-test-1', userId: 'viewer-1', family: 'wind-vote', option: 'north', at: 1000 }),
    });
    const influenceResult = await influence.json();
    if (influence.status !== 503 || influenceResult.applied !== false) throw new Error('influence honesty gate failed');

    const denied = await fetch(`${base}/api/operator`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer wrong' },
      body: JSON.stringify({ command: 'pause', actor: 'self-test', at: 1 }),
    });
    if (denied.status !== 401) throw new Error('operator denial failed');

    const accepted = await fetch(`${base}/api/operator`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer test-token' },
      body: JSON.stringify({ command: 'pause', actor: 'self-test', at: 2 }),
    });
    if (accepted.status !== 200) throw new Error('operator authentication failed');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  process.stdout.write('Game 7 authoritative browser runtime self-test passed.\n');
}

if (require.main === module) {
  if (process.argv.includes('--self-test')) {
    selfTest().catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
  } else {
    const port = Number(process.env.PORT || 4317);
    const { server } = createServer({
      checkpointPath: process.argv.includes('--fresh') ? null : (process.env.GAME7_CHECKPOINT_PATH || DEFAULT_CHECKPOINT_PATH),
    });
    server.listen(port, '0.0.0.0', () => {
      process.stdout.write(`Game 7 authoritative browser source listening on http://0.0.0.0:${port}\n`);
    });
    const shutdown = () => server.close(() => { process.exitCode = 0; });
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  }
}

module.exports = { createRuntime, createServer, selfTest, INFLUENCE_CATALOGUE };
