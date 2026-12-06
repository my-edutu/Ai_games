'use strict';

// Native contracts only. No alternate renderer, shader, physics, or fabricated
// outcomes. Browser execution belongs to legitimate CI; --list does not start
// this server or a browser. UI holds are excluded from live timing evidence.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { test: base, expect } = require('@playwright/test');
const { createServer } = require('../../../games/marble-survival/scripts/serve-complete-runtime.cjs');

const PRODUCT_ACCEPTANCE = Object.freeze({ sustainedFps: 60, frameP95Ms: 20,
  frameP99Ms: 33.3, physicsP99Ms: 4, intendedDeviceRequired: true });

const test = base.extend({
  marbleSeed: ['marble-native-contract-v5', { option: true }],
  marbleRosterSize: [32, { option: true }],
  marbleServer: async ({ marbleSeed, marbleRosterSize }, use, testInfo) => {
    const token = crypto.randomBytes(24).toString('hex');
    const { server } = createServer({ seed: marbleSeed, checkpointPath: null,
      operatorToken: token, config: { rosterSize: marbleRosterSize } });
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const url = 'http://127.0.0.1:' + server.address().port;
    const control = async command => {
      const response = await fetch(url + '/api/operator', { method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token },
        body: JSON.stringify({ command, actor: 'native-contract-fixture', at: Date.now() }) });
      if (!response.ok) throw new Error('Fixture control failed: ' + command + ' ' + response.status);
      return response.json();
    };
    const snapshot = async () => {
      const response = await fetch(url + '/api/snapshot', { cache: 'no-store' });
      if (!response.ok) throw new Error('Public snapshot HTTP ' + response.status);
      return response.json();
    };
    try {
      await control('pause');
      const held = await snapshot();
      testInfo.annotations.push({ type: 'authority-fixture', description:
        'Production server; seed=' + marbleSeed + '; roster=' + marbleRosterSize +
        '; explicit UI hold at tick ' + held.tick + '. No competitor/outcome edits.' });
      await use({ url, snapshot, held, seed: marbleSeed, rosterSize: marbleRosterSize,
        resume: () => control('resume'), pause: () => control('pause') });
    } finally {
      await new Promise((resolve, reject) => {
        server.close(error => error ? reject(error) : resolve());
        server.closeAllConnections?.();
      });
    }
  },
});

async function attachJson(testInfo, name, value) {
  const target = testInfo.outputPath(name + '.json');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(value, null, 2) + '\n');
  await testInfo.attach(name, { path: target, contentType: 'application/json' });
}

function observePage(page) {
  const errors = [], writes = [], consoleErrors = [], consoleWarnings = [], expectedConsoleErrors = [];
  let fault = null;
  page.on('pageerror', error => errors.push('pageerror: ' + error.message));
  page.on('console', message => {
    if (message.type() === 'warning') {
      const entry = { text: message.text(), location: message.location() }; consoleWarnings.push(entry);
      if (/^WebGL:\s*(?:INVALID_OPERATION|INVALID_VALUE|INVALID_ENUM|INVALID_FRAMEBUFFER_OPERATION|OUT_OF_MEMORY):/.test(entry.text))
        errors.push('WebGL warning: ' + entry.text);
      return;
    }
    if (message.type() !== 'error') return;
    const entry = { text: message.text(), location: message.location() };
    consoleErrors.push(entry);
    const allowed = fault?.rules.find(rule => rule.remaining > 0 && rule.pattern.test(entry.text));
    if (allowed) { allowed.remaining--; expectedConsoleErrors.push({ fault: fault.kind, ...entry }); }
    else errors.push('console.error: ' + entry.text);
  });
  page.on('request', request => { if (!['GET', 'HEAD'].includes(request.method())) writes.push({ method: request.method(), url: request.url() }); });
  return { errors, writes, consoleErrors, consoleWarnings, expectedConsoleErrors,
    async withExpectedFault(kind, action) {
      if (fault) throw new Error('Nested graphics-fault allowances are forbidden');
      const patterns = kind === 'main-unavailable' ? [
        /^THREE\.WebGLRenderer: THREE\.WebGLRenderer: Error creating WebGL context\.$/,
        /^Marble 3D renderer unavailable Error: THREE\.WebGLRenderer: Error creating WebGL context\.(?:\n[\s\S]*)?$/,
      ] : kind === 'portrait-unavailable' ? [
        /^THREE\.WebGLRenderer: THREE\.WebGLRenderer: Error creating WebGL context\.$/,
      ] : kind === 'context-loss' ? [
        /^(?:WebGL:\s*)?CONTEXT_LOST_WEBGL:\s*loseContext:\s*context lost\.?$/,
      ] : null;
      if (!patterns) throw new Error('Unknown injected graphics fault: ' + kind);
      fault = { kind, rules: patterns.map(pattern => ({ pattern, remaining: 1 })) };
      try { return await action(); } finally { fault = null; }
    } };
}

// renderedAt is the production RAF timestamp published after renderer.render
// returns. It identifies a submitted-frame record, not GPU display completion.
async function submittedFrame(page, { after = -1, tick = null, arenaId = null } = {}) {
  await page.waitForFunction(({ after, tick, arenaId }) => {
    const shell = document.querySelector('.broadcast-shell'), frame = window.marbleRenderFrame;
    return shell?.classList.contains('webgl-ready') && shell.dataset.renderer === 'webgl2' && frame &&
      frame.renderedAt > after && frame.snapshot?.version === 1 && frame.arenaId === frame.snapshot.arena.id &&
      frame.viewProjection?.length === 16 && frame.viewProjection.every(Number.isFinite) &&
      shell.dataset.renderTick === String(frame.snapshot.tick) && shell.dataset.renderArena === frame.arenaId &&
      (tick === null || frame.snapshot.tick === tick) && (arenaId === null || frame.arenaId === arenaId);
  }, { after, tick, arenaId }, { timeout: 30000 });
  return page.evaluate(() => ({ renderedAt: window.marbleRenderFrame.renderedAt,
    tick: window.marbleRenderFrame.snapshot.tick, arenaId: window.marbleRenderFrame.arenaId,
    cameraMode: window.marbleRenderFrame.cameraMode, cameraFocusIds: window.marbleRenderFrame.cameraFocusIds }));
}

async function openNative(page, server, { quality = null, suffix = '' } = {}) {
  await page.goto(server.url + '/' + suffix, { waitUntil: 'domcontentloaded' });
  const first = await submittedFrame(page, { tick: server.held.tick, arenaId: server.held.arena.id });
  if (quality) {
    await page.locator('#quality-select').selectOption(quality);
    await expect(page.locator('.broadcast-shell')).toHaveAttribute('data-quality', quality);
    await submittedFrame(page, { after: first.renderedAt });
  }
  return first;
}

async function graphicsState(page, canvasId = 'arena-webgl') {
  return page.evaluate(id => {
    const canvas = document.getElementById(id), rect = canvas.getBoundingClientRect(), gl = canvas.getContext('webgl2');
    if (!gl) throw new Error('Actual WebGL2 context required for ' + id);
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor = String(gl.getParameter(debug ? debug.UNMASKED_VENDOR_WEBGL : gl.VENDOR));
    const renderer = String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    return { vendor, renderer, software: /swiftshader|llvmpipe|software/i.test(vendor + ' ' + renderer),
      lost: gl.isContextLost(), error: gl.getError(), viewportBuffer: Array.from(gl.getParameter(gl.VIEWPORT)),
      buffer: { width: gl.drawingBufferWidth, height: gl.drawingBufferHeight },
      canvas: { width: canvas.width, height: canvas.height },
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      dpr: window.devicePixelRatio, viewport: { width: innerWidth, height: innerHeight },
      telemetry: id === 'arena-webgl' ? window.marbleRenderTelemetry : null };
  }, canvasId);
}

async function captureCanvasClip(page, testInfo, name, canvasId = 'arena-webgl') {
  const png = await page.locator('#' + canvasId).screenshot({ path: testInfo.outputPath(name + '.png') });
  await testInfo.attach(name, { body: png, contentType: 'image/png' });
  return { source: 'composited page screenshot clipped to canvas bounds; overlapping HUD/labels may be included',
    canvasId, pngBytes: png.length, isolatedCanvasOutput: false, visualAcceptance: false };
}

async function armNativeReadback(page, canvasId = 'arena-webgl', characterId = null) {
  return page.evaluate(({ canvasId, characterId }) => {
    const probe = window.__marbleNativeContract;
    if (!probe?.readbackEnabled) throw Error('Native readback probe was not installed');
    const id = ++probe.readbackSequence;
    probe.readbackRequests[canvasId] = { id, characterId };
    return id;
  }, { canvasId, characterId });
}

async function readNativeCanvas(page, canvasId = 'arena-webgl', requestId = null) {
  const id = requestId ?? await armNativeReadback(page, canvasId);
  await page.waitForFunction(({ canvasId, id }) => window.__marbleNativeContract?.readbacks[canvasId]?.id === id,
    { canvasId, id }, { timeout: 30000 });
  const result = await page.evaluate(canvasId => window.__marbleNativeContract.readbacks[canvasId], canvasId);
  expect(result.failure, 'native default-framebuffer readback').toBeUndefined();
  expect(result.glError).toBe(0);
  expect(result.quantizedColors, 'actual native canvas output is not a uniform clear').toBeGreaterThan(8);
  expect(result.opaqueSamples).toBeGreaterThan(0);
  return result;
}

async function readFallbackCanvas(page) {
  return page.evaluate(() => {
    const canvas = document.getElementById('arena-canvas');
    const rgba = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    const colors = new Set(), stride = Math.max(1, Math.floor(rgba.length / 4 / 10000)) * 4;
    for (let i = 0; i < rgba.length; i += stride) colors.add((rgba[i] >> 4) + ':' + (rgba[i+1] >> 4) + ':' + (rgba[i+2] >> 4));
    return { source: 'getImageData from the real 2D fallback canvas, without page overlays',
      width: canvas.width, height: canvas.height, quantizedColors: colors.size };
  });
}

// Opt-in observation for correctness tests only. Every wrapped operation calls
// the original production/native method with its original arguments. The frame
// hold delays only the real renderer callback; authority and overlay continue.
// Never install this probe in the performance diagnostic.
async function installProbe(page, { identity = false, portrait = false, fallback = false, readback = false } = {}) {
  await page.addInitScript(({ identity, portrait, fallback, readback }) => {
    const probe = window.__marbleNativeContract = { identity: [], identityClears: 0,
      heldRendererCallbacks: 0, rendererCallbacks: 0, holdGraphics: false,
      portrait: { frames: 0, angle: null, id: null }, fallbackPaints: 0,
      readbackEnabled: readback, readbackSequence: 0, readbackRequests: {}, readbacks: {} };
    // Only requested correctness captures are read back. A microtask runs after
    // the synchronous render task, including its remaining real draws. We never
    // submit substitute drawing, call gl.finish, or use this in timing tests.
    if (readback) {
      const pending = new WeakSet();
      for (const method of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'blitFramebuffer']) {
        const original = WebGL2RenderingContext.prototype[method];
        WebGL2RenderingContext.prototype[method] = function(...args) {
          const result = Reflect.apply(original, this, args), gl = this, canvasId = gl.canvas.id;
          const request = probe.readbackRequests[canvasId];
          if (!request || pending.has(gl) || gl.isContextLost() || gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) !== null) return result;
          pending.add(gl);
          queueMicrotask(() => {
            pending.delete(gl);
            if (probe.readbackRequests[canvasId] !== request || gl.isContextLost()) return;
            if (request.characterId !== null && probe.portrait.id !== request.characterId) return;
            try {
              if (gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) !== null || gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) !== null) return;
              const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
              if (!(width > 0 && height > 0 && width * height <= 8388608)) throw Error('Readback dimensions exceed the declared correctness-capture budget');
              const rgba = new Uint8Array(width * height * 4);
              gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
              const glError = gl.getError(), colors = new Set(); let opaqueSamples = 0;
              const stride = Math.max(1, Math.floor(width * height / 10000)) * 4;
              for (let i = 0; i < rgba.length; i += stride) {
                colors.add((rgba[i] >> 4) + ':' + (rgba[i+1] >> 4) + ':' + (rgba[i+2] >> 4));
                if (rgba[i+3] === 255) opaqueSamples++;
              }
              probe.readbacks[canvasId] = { id: request.id, source: 'native WebGL2 readPixels from the default framebuffer at the end of a real render task',
                width, height, glError, quantizedColors: colors.size, opaqueSamples,
                characterId: canvasId === 'studio-canvas' ? probe.portrait.id : null,
                submittedFrameTimestamp: canvasId === 'arena-webgl' ? window.marbleRenderFrame?.renderedAt : null,
                gpuDisplayCompletionMeasured: false };
            } catch (error) { probe.readbacks[canvasId] = { id: request.id, failure: String(error) }; }
            delete probe.readbackRequests[canvasId];
          });
          return result;
        };
      }
    }
    function projectLabel(body, frame, width, height) {
      const a = frame.snapshot.arena, m = frame.viewProjection;
      const x = (body.x-a.width/2)/1000, y = (body.elevation+body.radius*2)/1000, z = (body.y-a.height/2)/1000;
      const w = m[3]*x+m[7]*y+m[11]*z+m[15];
      const nx = (m[0]*x+m[4]*y+m[8]*z+m[12])/w, ny = (m[1]*x+m[5]*y+m[9]*z+m[13])/w;
      const focused = (frame.cameraFocusIds || frame.snapshot.camera.directive.focusIds || []).includes(body.id);
      const offset = body.status === 'champion' ? 34 : focused ? 28 : 22;
      return { x: (nx*.5+.5)*width, y: (.5-ny*.5)*height-offset+.5 };
    }
    probe.projectLabel = projectLabel;
    const nativeFill = CanvasRenderingContext2D.prototype.fillText;
    const nativeClear = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function(...args) {
      const result = Reflect.apply(nativeClear, this, args);
      if (identity && this.canvas.id === 'arena-identity-overlay') { probe.identity = []; probe.identityClears++; }
      return result;
    };
    CanvasRenderingContext2D.prototype.fillText = function(...args) {
      const result = Reflect.apply(nativeFill, this, args);
      if (fallback && this.canvas.id === 'arena-canvas') probe.fallbackPaints++;
      if (identity && this.canvas.id === 'arena-identity-overlay' && /^\d+$/.test(String(args[0]))) {
        const frame = window.marbleRenderFrame;
        const body = frame?.marbles?.find(m => String(m.number) === String(args[0]));
        if (body) {
          const rect = document.getElementById('arena-webgl').getBoundingClientRect();
          probe.identity.push({ id: body.id, number: body.number, actual: { x: args[1], y: args[2] },
            expected: projectLabel(body, frame, rect.width, rect.height),
            tick: frame.snapshot.tick, arenaId: frame.arenaId, frameAt: frame.renderedAt,
            observedAt: performance.now(), cssWidth: rect.width, cssHeight: rect.height,
            transform: { a: this.getTransform().a, d: this.getTransform().d }, dpr: devicePixelRatio });
          if (probe.identity.length > 64) probe.identity.shift();
        }
      }
      return result;
    };
    if (identity) {
      const nativeRaf = window.requestAnimationFrame.bind(window), rendererCallbacks = new WeakSet();
      window.requestAnimationFrame = function(callback) {
        if ((new Error().stack || '').includes('/renderer3d.js')) rendererCallbacks.add(callback);
        if (!rendererCallbacks.has(callback)) return nativeRaf(callback);
        probe.rendererCallbacks++;
        const deliver = time => {
          if (probe.holdGraphics) { probe.heldRendererCallbacks++; nativeRaf(deliver); }
          else callback(time);
        };
        return nativeRaf(deliver);
      };
    }
    if (portrait) {
      let observedApi;
      Object.defineProperty(window, 'MarbleRacerPortrait', { configurable: true,
        get() { return observedApi; }, set(api) {
          observedApi = Object.freeze({ ...api, create(...args) {
            const actual = Reflect.apply(api.create, api, args);
            return { draw(...drawArgs) {
              const result = Reflect.apply(actual.draw, actual, drawArgs);
              probe.portrait = { frames: probe.portrait.frames + 1, id: drawArgs[0].id,
                angle: drawArgs[1], drawnAt: performance.now(), design: api.describe(drawArgs[0]) };
              return result;
            }, dispose(...disposeArgs) { return Reflect.apply(actual.dispose, actual, disposeArgs); } };
          } });
        } });
    }
  }, { identity, portrait, fallback, readback });
}

function assertIdentity(samples) {
  expect(samples.length, 'real identity fillText calls were observed').toBeGreaterThan(0);
  for (const sample of samples) {
    expect(Math.abs(sample.actual.x - sample.expected.x), 'identity x for #' + sample.number).toBeLessThan(.05);
    expect(Math.abs(sample.actual.y - sample.expected.y), 'identity y for #' + sample.number).toBeLessThan(.05);
    expect(sample.transform.a).toBe(Math.min(sample.dpr, 2));
    expect(sample.transform.d).toBe(Math.min(sample.dpr, 2));
  }
}

module.exports = { test, expect, PRODUCT_ACCEPTANCE, attachJson, observePage, submittedFrame,
  openNative, graphicsState, captureCanvasClip, armNativeReadback, readNativeCanvas, readFallbackCanvas, installProbe, assertIdentity };
