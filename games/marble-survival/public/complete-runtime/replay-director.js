'use strict';

// Viewer-only playback. The only input is the public, recorded presentation feed;
// there is no authority, operator, pause, or simulation API in this module.
(function install(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (!root.document || typeof root.addEventListener !== 'function') return;
  const director = api.createReplayDirector({
    now: () => root.performance.now(),
    canPlay: () => Boolean(root.document.querySelector('.broadcast-shell.webgl-ready')),
    presentedFrame: () => root.marbleRenderFrame||null,
    fetchReplay: async signal => {
      const response = await root.fetch('/api/replay', { cache: 'no-store', signal });
      if (!response.ok) throw new Error('Replay unavailable');
      return response.json();
    },
    onState: detail => root.dispatchEvent(new CustomEvent('marble-replay-state', { detail })),
  });
  // The renderer can read a frame and the HUD can read its mandatory label.
  // Neither hook exposes writable playback state or control of live competition.
  root.MarbleReplayDirector = Object.freeze({ getFrame: director.getFrame, getStatus: director.getStatus });
  root.addEventListener('marble-snapshot', event => { void director.acceptLiveSnapshot(event.detail); });
  root.document.addEventListener('visibilitychange', () => {
    if (root.document.hidden) director.cancel('hidden');
  });
  if (root.marbleLatestSnapshot) void director.acceptLiveSnapshot(root.marbleLatestSnapshot);
})(typeof globalThis === 'object' ? globalThis : this, function replayModule() {
  const MIN_CLIP_MS = 400;
  const MAX_CLIP_MS = 1600;
  const RETURN_MARGIN_MS = 200;
  // Reserve the last part of the existing terminal window for the official result.
  const FINAL_RESULT_RESERVE_MS=2400;
  const HOLD_LIFECYCLES = new Set(['round-result', 'tournament-result', 'intermission']);

  function freezeTree(value) {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return value;
    for (const child of Object.values(value)) freezeTree(child);
    return Object.freeze(value);
  }

  function identity(snapshot) {
    return `${snapshot?.season?.id ?? ''}:${snapshot?.runIndex}:${snapshot?.round?.index}:${snapshot?.round?.heatNumber ?? 1}`;
  }

  function isFinalResult(snapshot){
    return ['tournament-result','intermission'].includes(snapshot?.lifecycle)&&['champion','no-winner'].includes(snapshot?.result?.kind);
  }
  function validSource(replay, live) {
    if (!replay || replay.version !== 1 || replay.available !== true
      || replay.runIndex !== live.runIndex || replay.roundIndex !== live.round.index
      || (replay.heatNumber ?? 1) !== (live.round.heatNumber ?? 1)
      || replay.seasonId !== live.season?.id || !Number.isInteger(replay.tickRate)
      || replay.tickRate < 20 || replay.tickRate > 120 || ![1,4].includes(replay.sampleEveryTicks)
      || !Array.isArray(replay.frames) || replay.frames.length < 2 || replay.frames.length > 240) return false;
    const event = replay.highlight;
    if (!event || !Number.isSafeInteger(event.tick) || !Number.isSafeInteger(event.seq)
      || !(event.type === 'marble-qualified' && Number.isFinite(event.data?.crossingFraction)
        || event.type === 'physics-contact' && Number(event.data?.impulse) >= 80
        || event.type === 'marble-eliminated' && ['fell-off','pit','kill-zone'].includes(event.data?.cause))) return false;
    const frames = replay.frames;
    if (replay.firstTick !== frames[0].tick || replay.lastTick !== frames.at(-1).tick
      || event.tick < replay.firstTick || event.tick >= replay.lastTick) return false;
    let previousTick = -1;
    for (const frame of frames) {
      if (!frame || frame.version !== 1 || identity(frame) !== identity(live)
        || !Number.isSafeInteger(frame.tick) || frame.tick <= previousTick
        || frame.arena?.id !== live.arena?.id || !frame.camera?.directive || !Array.isArray(frame.marbles)) return false;
      previousTick = frame.tick;
    }
    return true;
  }

  function chooseClip(replay, availableMs) {
    const durationBudget = Math.min(MAX_CLIP_MS, availableMs);
    const tickBudget = Math.floor(durationBudget * replay.tickRate / 1000) - replay.sampleEveryTicks;
    if (tickBudget <= 0) return null;
    const eventTick = replay.highlight.tick;
    // A physics/rules event stamped T is reflected in the completed state T+1.
    // A short clip must show that actual post-event state, not stop on T.
    const eventFrame = replay.frames.findIndex(frame => frame.tick > eventTick);
    if (eventFrame < 0) return null;
    let lastIndex = eventFrame;
    while (lastIndex + 1 < replay.frames.length && replay.frames[lastIndex + 1].tick <= eventTick + 12) lastIndex += 1;
    const minimumPreRollTicks=replay.highlight.type==='marble-eliminated'?Math.ceil(replay.tickRate*.4):0;
    if(minimumPreRollTicks){
      const requiredIndex=replay.frames.findLastIndex(frame=>frame.tick<=eventTick-minimumPreRollTicks);
      if(requiredIndex<0)return null;
      // The shown clip must retain the physical approach. Give up post-roll
      // before shortening that approach to fit the remaining result window.
      const latestAllowedTick=replay.frames[requiredIndex].tick+tickBudget;
      while(lastIndex>eventFrame&&replay.frames[lastIndex].tick>latestAllowedTick)lastIndex--;
      if(replay.frames[lastIndex].tick>latestAllowedTick)return null;
    }
    const lastTick = replay.frames[lastIndex].tick;
    const firstIndex = replay.frames.findIndex(frame => frame.tick >= lastTick - tickBudget);
    const frames = replay.frames.slice(firstIndex, lastIndex + 1);
    const firstTick = frames[0]?.tick;
    if (frames.length < 2 || firstTick > eventTick || eventTick-firstTick<minimumPreRollTicks) return null;
    const durationMs = (lastTick - firstTick + replay.sampleEveryTicks) * 1000 / replay.tickRate;
    if (durationMs < MIN_CLIP_MS || durationMs > durationBudget + 0.001) return null;
    freezeTree(frames);
    return { frames, firstTick, lastTick, durationMs, tickRate: replay.tickRate, highlight: freezeTree(replay.highlight),
      runIndex: replay.runIndex, roundIndex: replay.roundIndex };
  }

  function createReplayDirector({ now = () => performance.now(), fetchReplay, canPlay = () => true, presentedFrame=()=>null, onState = () => {} } = {}) {
    let live = null;
    let liveKey = null;
    let attemptedKey = null;
    let generation = 0;
    let deadline = 0;
    let pendingRequest = null;
    let clip = null;
    let status = Object.freeze({ active: false, label: null, runIndex: null, roundIndex: null,
      firstTick: null, lastTick: null, reason: 'live' });

    function finalAlreadySubmitted(){
      const shown=presentedFrame();
      return isFinalResult(live)&&!shown?.replay&&isFinalResult(shown?.snapshot)&&identity(shown.snapshot)===liveKey;
    }
    function publish(active, reason, sourceClip = clip) {
      status = Object.freeze({ active, label: active ? 'REPLAY' : null,
        runIndex: sourceClip?.runIndex ?? live?.runIndex ?? null,
        roundIndex: sourceClip?.roundIndex ?? live?.round?.index ?? null,
        firstTick: sourceClip?.firstTick ?? null, lastTick: sourceClip?.lastTick ?? null, reason });
      try { onState(status); } catch { /* A HUD listener cannot affect playback or authority. */ }
    }

    function cancel(reason = 'live') {
      generation += 1;
      pendingRequest?.abort(); pendingRequest = null;
      const endedClip = clip;
      clip = null;
      if (endedClip) publish(false, reason, endedClip);
    }

    function getFrame(at = now()) {
      if (!clip) return null;
      if (!canPlay() || !live || !HOLD_LIFECYCLES.has(live.lifecycle) || at >= clip.endsAt || at >= deadline - RETURN_MARGIN_MS) {
        cancel('returned-live');
        return null;
      }
      const elapsed = Math.max(0, at - clip.startedAt);
      const targetTick = clip.firstTick + elapsed * clip.tickRate / 1000;
      let snapshot = clip.frames[0];
      for (const frame of clip.frames) {
        if (frame.tick > targetTick) break;
        snapshot = frame;
      }
      return Object.freeze({ snapshot, label: 'REPLAY', highlight: clip.highlight, runIndex: clip.runIndex, roundIndex: clip.roundIndex,
        sourceTick: snapshot.tick, firstTick: clip.firstTick, lastTick: clip.lastTick,
        progress: Math.min(1, elapsed / clip.durationMs) });
    }

    async function acceptLiveSnapshot(snapshot) {
      if (!snapshot || snapshot.version !== 1 || !snapshot.round || !snapshot.arena
        || !Number.isSafeInteger(snapshot.runIndex)) return;
      const key = identity(snapshot);
      if (key !== liveKey) {
        cancel('new-round-or-run');
        attemptedKey = null;
        liveKey = key;
      }
      live = snapshot;
      if (!canPlay()) { cancel('renderer-unavailable'); return; }
      const remaining = Number(snapshot.broadcast?.playbackRemainingTicks);
      const tickRate = Number(snapshot.broadcast?.tickRate);
      if (!HOLD_LIFECYCLES.has(snapshot.lifecycle) || snapshot.round.introRemaining > 0
        || !Number.isFinite(remaining) || remaining <= 0 || !Number.isFinite(tickRate) || tickRate <= 0) {
        cancel('live');
        return;
      }
      deadline = now() + remaining * 1000 / tickRate - (isFinalResult(snapshot)?FINAL_RESULT_RESERVE_MS:0);
      if (clip) {
        if (clip.endsAt > deadline - RETURN_MARGIN_MS) cancel('window-shortened');
        return;
      }
      if(finalAlreadySubmitted()){attemptedKey=key;return;}
      if (attemptedKey === key || typeof fetchReplay !== 'function'
        || deadline - now() - RETURN_MARGIN_MS < MIN_CLIP_MS) return;
      attemptedKey = key;
      const requestGeneration = ++generation;
      const request = new AbortController();
      pendingRequest = request;
      try {
        const replay = await fetchReplay(request.signal);
        if (!canPlay() || requestGeneration !== generation || key !== liveKey || !HOLD_LIFECYCLES.has(live.lifecycle)
          || finalAlreadySubmitted() || !validSource(replay, live)) return;
        const startedAt = now();
        const selected = chooseClip(replay, deadline - startedAt - RETURN_MARGIN_MS);
        if (!selected) return;
        clip = { ...selected, startedAt, endsAt: startedAt + selected.durationMs };
        publish(true, 'recorded-event');
      } catch {
        // Replay is optional. The live feed and result remain visible on failure.
      } finally {
        if (pendingRequest === request) pendingRequest = null;
      }
    }

    return Object.freeze({ acceptLiveSnapshot, getFrame, getStatus: () => status, cancel });
  }

  return Object.freeze({ createReplayDirector });
});
