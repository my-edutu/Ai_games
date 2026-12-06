'use strict';

(function install(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (!root.document) return;
  const shell = root.document.querySelector('.broadcast-shell');
  const button = root.document.getElementById('sound-toggle');
  if (!shell || !button) return;
  const updateControl = status => {
    button.setAttribute('aria-pressed', String(status.enabled));
    button.textContent = status.enabled ? 'Sound on' : 'Sound off';
    shell.dataset.audio = status.error ? 'unavailable' : status.enabled ? 'physical' : 'off';
  };
  const director = api.createAudioDirector({
    contextFactory: () => new (root.AudioContext || root.webkitAudioContext)(),
    now: () => root.performance.now(),
    onStatus: updateControl,
  });
  root.MarbleAudioDirector = Object.freeze({ getStatus: director.getStatus });
  // Route audio from actual submitted scenes, not speculative replay state.
  root.addEventListener('marble-snapshot', event => {
    if(!shell.classList.contains('webgl-ready')||!root.marbleRenderFrame){
      director.setReplayActive(false);director.acceptLiveSnapshot(event.detail);
    }
  });
  root.addEventListener('marble-frame-submitted',event=>{
    const frame=event.detail;if(!frame?.snapshot)return;
    director.setReplayActive(Boolean(frame.replay),{firstTick:frame.replayFirstTick});
    if(frame.replay)director.acceptReplaySnapshot(frame.snapshot);else director.acceptLiveSnapshot(frame.snapshot);
  });
  root.addEventListener('marble-render-unavailable',()=>{
    director.setReplayActive(false);if(root.marbleLatestSnapshot)director.acceptLiveSnapshot(root.marbleLatestSnapshot);
  });
  button.addEventListener('click', event => {
    event.stopImmediatePropagation();
    director.setEnabled(!director.getStatus().enabled);
  });
  root.document.addEventListener('visibilitychange', () => director.setSuspended(root.document.hidden));
  const watchdog = root.setInterval(director.checkFreshness, 150);
  root.addEventListener('pagehide', () => { director.setEnabled(false); root.clearInterval(watchdog); }, { once: true });
  if (root.marbleLatestSnapshot) director.acceptLiveSnapshot(root.marbleLatestSnapshot);
  updateControl(director.getStatus());
})(typeof globalThis === 'object' ? globalThis : this, function audioModule() {
  const MAX_VOICES = 12;
  const MAX_ROLLING_VOICES = 3;
  const STALE_MOTION_MS = 350;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const runKey = snapshot => `${snapshot.season?.id ?? ''}:${snapshot.runIndex}`;
  const movingStatuses = new Set(['racing', 'near-finish', 'threatened', 'recovering']);

  // Original procedural foley, with no sampled commercial audio or narration.
  // Movement, impact and cue buses are separate. There is intentionally no
  // continuous music/ambience oscillator. Critical cues also exist in the HUD.
  function createAudioDirector({ contextFactory = () => new AudioContext(), now = () => performance.now(), onStatus = () => {} } = {}) {
    let enabled = false;
    let suspended = false;
    let replayActive = false;
    let replayFirstTick = 0;
    let context = null;
    let compressor = null;
    let master = null;
    let buses = null;
    let latestLive = null;
    let shown = null;
    let motionKey = '';
    let lastMotionAt = -Infinity;
    let error = null;
    let cuesPlayed = 0;
    let peakVoices = 0;
    let droppedVoices = 0;
    const voices = new Set();
    const rolling = new Map();
    const buffers = new Map();
    const cooldowns = new Map();
    const cursors = { live: { key: null, tick: -1, seq: -1 }, replay: { key: null, tick: -1, seq: -1 } };

    function getStatus() {
      return Object.freeze({ enabled, mode: replayActive ? 'replay' : 'live', voices: voices.size,
        rollingVoices: rolling.size, maxVoices: MAX_VOICES, peakVoices, droppedVoices, cuesPlayed,
        buffers: buffers.size, error });
    }

    function report() { try { onStatus(getStatus()); } catch { /* Optional control UI cannot stop the live feed. */ } }

    function cleanVoice(token) {
      if (token.done) return;
      token.done = true;
      voices.delete(token);
      if (rolling.get(token.marbleId) === token) rolling.delete(token.marbleId);
      for (const node of token.nodes) { try { node.disconnect(); } catch { /* Already disconnected. */ } }
    }

    function stopVoice(token) {
      if (token.done) return;
      try { token.source.stop(context.currentTime); } catch { /* Ended sources are already silent. */ }
      cleanVoice(token);
    }

    function stopAll(resetMotion = true) {
      for (const token of [...voices]) stopVoice(token);
      rolling.clear();
      if (resetMotion) motionKey = '';
    }

    function failClosed(failure) {
      error = String(failure?.message || 'Audio device unavailable');
      enabled = false;
      stopAll();
      report();
    }

    function ensureGraph() {
      if (!context) {
        context = contextFactory();
        // The first genuine capture peaked at -31.6 dBFS. Raise the original
        // source mix before compression, preserving room for contact clusters.
        const inputGain = context.createGain(); inputGain.gain.value = 32;
        compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -6;
        compressor.knee.value = 6;
        compressor.ratio.value = 8;
        compressor.attack.value = 0.003;
        compressor.release.value = 0.18;
        master = context.createGain(); master.gain.value = 0.75;
        inputGain.connect(compressor);
        compressor.connect(master).connect(context.destination);
        buses = {};
        for (const name of ['movement', 'impact', 'cue']) {
          buses[name] = context.createGain();
          buses[name].gain.value = name === 'movement' ? 0.7 : 1;
          buses[name].connect(inputGain);
        }
      }
      if (context.state === 'closed') throw new Error('Audio device closed');
      if (context.state === 'suspended') {
        const resumed = context.resume();
        if (resumed?.catch) resumed.catch(failClosed);
      }
    }

    function reserve(priority) {
      if (voices.size < MAX_VOICES) return true;
      const candidate = [...voices].sort((a, b) => a.priority - b.priority)[0];
      if (candidate && candidate.priority < priority) { stopVoice(candidate); return true; }
      droppedVoices += 1;
      return false;
    }

    function voice(source, filter, gain, pan, bus, priority, marbleId) {
      const panner = typeof context.createStereoPanner === 'function' ? context.createStereoPanner() : null;
      const nodes = [source];
      let tail = source;
      if (filter) { tail = tail.connect(filter); nodes.push(filter); }
      tail = tail.connect(gain); nodes.push(gain);
      if (panner) { panner.pan.value = pan; tail = tail.connect(panner); nodes.push(panner); }
      tail.connect(buses[bus]);
      const token = { source, filter, gain, panner, nodes, priority, marbleId, done: false };
      voices.add(token); peakVoices = Math.max(peakVoices, voices.size);
      source.onended = () => cleanVoice(token);
      return token;
    }

    function noiseBuffer(kind) {
      if (buffers.has(kind)) return buffers.get(kind);
      const duration = kind === 'rolling' ? 2.13 : 0.24;
      const length = Math.ceil(context.sampleRate * duration);
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      let seed = kind === 'rolling' ? 0x713ab92 : 0x2f91bd3;
      let body = 0;
      for (let index = 0; index < length; index += 1) {
        seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
        const sample = (seed >>> 0) / 0x80000000 - 1;
        body = body * 0.82 + sample * 0.18;
        data[index] = kind === 'rolling' ? body * 1.7 : sample;
      }
      if (kind === 'rolling') {
        const crossfade = Math.min(512, Math.floor(length / 8));
        for (let index = 0; index < crossfade; index += 1) {
          const blend = index / crossfade;
          data[length - crossfade + index] = data[length - crossfade + index] * (1 - blend) + data[index] * blend;
        }
      }
      buffers.set(kind, buffer);
      return buffer;
    }

    function panFor(marbleId, snapshot = shown) {
      const marble = snapshot?.marbles?.find(candidate => candidate.id === marbleId);
      return marble && snapshot.arena?.width > 0 ? clamp((marble.x / snapshot.arena.width - 0.5) * 1.6, -0.8, 0.8) : 0;
    }

    function updateRolling(snapshot) {
      const rate = snapshot.broadcast?.tickRate || 60;
      const active = snapshot.lifecycle === 'active' && !(snapshot.round?.introRemaining > 0);
      const focus = snapshot.camera?.directive?.focusIds || [];
      const candidates = active ? snapshot.marbles.filter(marble => marble.grounded === true && movingStatuses.has(marble.status)
        && Number.isFinite(marble.velocityX) && Number.isFinite(marble.velocityY))
        .map(marble => ({ marble, speed: Math.hypot(marble.velocityX, marble.velocityY) * rate / 1000 }))
        .filter(item => item.speed >= 0.15)
        .sort((a, b) => Number(focus.includes(b.marble.id)) - Number(focus.includes(a.marble.id)) || b.speed - a.speed || a.marble.id - b.marble.id)
        .slice(0, MAX_ROLLING_VOICES) : [];
      const present = new Set(candidates.map(item => item.marble.id));
      for (const [id, token] of rolling) if (!present.has(id)) stopVoice(token);
      for (const { marble, speed } of candidates) {
        let token = rolling.get(marble.id);
        if (!token) {
          if (!reserve(0)) continue;
          const source = context.createBufferSource();
          source.buffer = noiseBuffer('rolling'); source.loop = true;
          const filter = context.createBiquadFilter(); filter.type = 'bandpass'; filter.Q.value = 0.7;
          const gain = context.createGain(); gain.gain.value = 0;
          token = voice(source, filter, gain, panFor(marble.id), 'movement', 0, marble.id);
          rolling.set(marble.id, token);
          source.start(context.currentTime, ((marble.id * 137) % 1800) / 1000);
        }
        token.source.playbackRate.setTargetAtTime(clamp(0.7 + speed * 0.07, 0.7, 1.8), context.currentTime, 0.06);
        token.filter.frequency.setTargetAtTime(clamp(100 + speed * 75, 110, 1100), context.currentTime, 0.06);
        token.gain.gain.setTargetAtTime(clamp(speed * 0.0025, 0.001, 0.022), context.currentTime, 0.045);
        token.panner?.pan.setTargetAtTime(panFor(marble.id), context.currentTime, 0.06);
      }
    }

    function impact(event) {
      const impulse = Number(event.data?.impulse);
      if (!Number.isFinite(impulse) || impulse < 25) return false;
      const kind = event.data?.kind;
      const material = kind === 'marble' ? 'glass' : ['bumper', 'rotor', 'sweeper'].includes(kind) ? 'metal' : 'stone';
      const group = `contact-${material}`;
      if (now() - (cooldowns.get(group) ?? -Infinity) < 85 || !reserve(2)) return false;
      cooldowns.set(group, now());
      const source = context.createBufferSource(); source.buffer = noiseBuffer('impact');
      const filter = context.createBiquadFilter(); filter.type = 'bandpass';
      filter.frequency.value = material === 'glass' ? 1680 : material === 'metal' ? 720 : 320;
      filter.Q.value = material === 'glass' ? 9 : material === 'metal' ? 6 : 1.2;
      const gain = context.createGain();
      const duration = material === 'metal' ? 0.14 : 0.09;
      gain.gain.setValueAtTime(clamp(0.009 + Math.sqrt(impulse) / 1000, 0.009, 0.045), context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
      voice(source, filter, gain, panFor(event.data?.marbleId), 'impact', 2);
      source.start(context.currentTime); source.stop(context.currentTime + duration + 0.015);
      return true;
    }

    function note(frequency, duration, offset, pan, priority) {
      if (!reserve(priority)) return false;
      const source = context.createOscillator(); source.type = 'sine';
      const gain = context.createGain();
      const start = context.currentTime + offset;
      source.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.025, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      voice(source, null, gain, pan, 'cue', priority);
      source.start(start); source.stop(start + duration + 0.01);
      return true;
    }

    function cue(event, snapshot) {
      if (event.type === 'physics-contact') return impact(event);
      const start = event.type === 'round-live' || event.type === 'round-started' && snapshot.round?.introRemaining === 0;
      const qualify = event.type === 'marble-qualified';
      const winner = event.type === 'tournament-champion';
      const noWinner = event.type === 'tournament-no-winner';
      if (!start && !qualify && !winner && !noWinner) return false;
      const group = winner || noWinner ? 'outcome' : qualify ? 'qualification' : 'start';
      const cooldown = qualify ? 140 : 500;
      if (now() - (cooldowns.get(group) ?? -Infinity) < cooldown) return false;
      cooldowns.set(group, now());
      const notes = winner ? [523.25, 659.25, 783.99] : noWinner ? [293.66, 220] : qualify ? [783.99, 1046.5] : [392, 523.25];
      const pan = qualify ? panFor(event.data?.marbleId) : 0;
      let sounded = false;
      notes.forEach((frequency, index) => { sounded = note(frequency, winner ? 0.3 : 0.16, index * 0.075, pan, winner ? 5 : 4) || sounded; });
      buses.movement.gain.cancelScheduledValues(context.currentTime);
      buses.movement.gain.setTargetAtTime(0.32, context.currentTime, 0.025);
      buses.movement.gain.setTargetAtTime(0.7, context.currentTime + 0.42, 0.1);
      return sounded;
    }

    function consume(snapshot, source) {
      if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.marbles) || !Array.isArray(snapshot.events)
        || !Number.isSafeInteger(snapshot.tick)) return;
      const cursor = cursors[source];
      if (cursor.key === runKey(snapshot) && snapshot.tick < cursor.tick) return;
      if (source === 'live' && latestLive?.season?.id === snapshot.season?.id && snapshot.runIndex < latestLive.runIndex) return;
      if (source === 'live') latestLive = snapshot;
      const firstLiveSnapshot = source === 'live' && cursor.key === null;
      const changedRun = cursor.key !== runKey(snapshot);
      const visible = source === (replayActive ? 'replay' : 'live');
      if (changedRun) {
        cursor.key = runKey(snapshot); cursor.seq = -1;
        if (visible) { stopAll(); cooldowns.clear(); }
      }
      const previousSequence = cursor.seq;
      cursor.tick = snapshot.tick;
      for (const event of snapshot.events) if (Number.isSafeInteger(event.seq)) cursor.seq = Math.max(cursor.seq, event.seq);
      if (!enabled || suspended || !visible) return;
      try {
        ensureGraph(); shown = snapshot;
        const nextMotionKey = `${cursor.key}:${snapshot.round?.index}:${snapshot.tick}`;
        if (nextMotionKey !== motionKey) {
          motionKey = nextMotionKey; lastMotionAt = now(); updateRolling(snapshot);
        }
        if (firstLiveSnapshot) return;
        for (const event of snapshot.events) {
          if (!Number.isSafeInteger(event.seq) || event.seq <= previousSequence || !Number.isSafeInteger(event.tick)
            || event.tick > snapshot.tick || snapshot.tick - event.tick > 18
            || source === 'replay' && event.tick < replayFirstTick) continue;
          if (cue(event, snapshot)) cuesPlayed += 1;
        }
      } catch (failure) { failClosed(failure); }
    }

    function setEnabled(value) {
      enabled = Boolean(value);
      if (!enabled) { stopAll(); report(); return; }
      try { ensureGraph(); error = null; } catch (failure) { failClosed(failure); return; }
      report();
    }

    function setReplayActive(active, detail = {}) {
      if (replayActive === Boolean(active)) return;
      replayActive = Boolean(active);
      replayFirstTick = Number.isSafeInteger(detail.firstTick) ? detail.firstTick : 0;
      cursors.replay = { key: null, tick: -1, seq: -1 };
      stopAll(); cooldowns.clear();
      // Live cursors continue advancing while replay is shown, so return never
      // sounds a backlog of outcomes that belong to an unseen scene.
      if (!replayActive && latestLive) shown = latestLive;
    }

    function setSuspended(value) {
      suspended = Boolean(value);
      if (suspended) stopAll();
    }

    function checkFreshness() {
      if (enabled && now() - lastMotionAt > STALE_MOTION_MS) stopAll(false);
    }

    return Object.freeze({ setEnabled, setReplayActive, setSuspended, checkFreshness, getStatus,
      acceptLiveSnapshot: snapshot => consume(snapshot, 'live'),
      acceptReplaySnapshot: snapshot => { if (replayActive) consume(snapshot, 'replay'); } });
  }

  return Object.freeze({ createAudioDirector });
});
