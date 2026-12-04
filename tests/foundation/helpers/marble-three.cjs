'use strict';

// This harness constructs the production Three objects; it never renders WebGL.
// Browser import specifiers are relocated into a temporary ESM directory without
// changing module bodies. The canvas records authored paint commands, not pixels.
// Native appearance, occlusion, context restoration and GPU timing remain gates
// for the independent browser capture, not conclusions of these Node tests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const ts = require('typescript');

const repo = path.resolve(__dirname, '../../..');
const publicRoot = path.join(repo, 'games/marble-survival/public/complete-runtime');
const read = name => fs.readFileSync(path.join(publicRoot, name), 'utf8');
const geometry = require(path.join(publicRoot, 'arena-geometry.js'));

function classList(initial = []) {
  const values = new Set(initial);
  return { add: value => values.add(value), remove: value => values.delete(value),
    contains: value => values.has(value), toggle(value, force) {
      const next = force === undefined ? !values.has(value) : force;
      if (next) values.add(value); else values.delete(value); return next;
    } };
}

function recordingCanvas(width = 512, height = 256) {
  const paint = { hash: 2166136261, commands: 0, text: [], clears: 0, paths: [] };
  const state = {};
  let currentPath = [];
  const digest = value => {
    for (const char of JSON.stringify(value)) paint.hash = Math.imul(paint.hash ^ char.charCodeAt(0), 16777619) >>> 0;
    paint.commands++;
  };
  const context = new Proxy({
    beginPath() { currentPath = []; },
    fill() { digest(['fill', currentPath, state.fillStyle]); },
    stroke() { digest(['stroke', currentPath, state.strokeStyle, state.lineWidth]); },
    fillRect(x, y, w, h) {
      // Sub-pixel grain is not evidence of a distinct large identity motif.
      if (w > 3 || h > 3) digest(['fillRect', x, y, w, h, state.fillStyle]);
    },
    strokeRect(...args) { digest(['strokeRect', ...args, state.strokeStyle, state.lineWidth]); },
    fillText(text, x, y) { paint.text.push({ text, x, y }); },
    strokeText() {},
    clearRect() { paint.clears++; paint.text = []; },
    measureText(text) { return { width: String(text).length * 6 }; },
    createLinearGradient(...args) {
      const gradient = { args, stops: [], addColorStop(offset, color) { this.stops.push([offset, color]); } };
      return gradient;
    },
    save() {}, restore() {}, setTransform() {},
  }, {
    get(target, key) {
      if (key in target) return target[key];
      if (key in state) return state[key];
      return (...args) => { currentPath.push([key, ...args]); };
    },
    set(_target, key, value) { state[key] = value; return true; },
  });
  return { width, height, style: {}, paint, context,
    getContext: kind => kind === '2d' ? context : null,
    addEventListener() {}, removeEventListener() {}, setAttribute() {},
    getBoundingClientRect() { return { width: this.width, height: this.height }; } };
}

let modulesPromise;
async function loadThreePresentation() {
  if (modulesPromise) return modulesPromise;
  modulesPromise = (async () => {
    const shell = { dataset: {}, classList: classList() };
    const canvas = recordingCanvas(1280, 720);
    global.document = { createElement: () => recordingCanvas(),
      createElementNS: () => recordingCanvas(), querySelector: () => shell,
      getElementById: id => id === 'arena-webgl' ? canvas : { value: 'balanced' } };
    global.window = { MarbleArenaGeometry: geometry };
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'marble-three-contract-'));
    const threeUrl = pathToFileURL(path.join(repo, 'node_modules/three/build/three.module.js')).href;
    for (const name of ['coastal-art', 'coastal-environment', 'renderer3d']) {
      const source = read(`${name}.js`).replaceAll("'/vendor/three.module.js'", JSON.stringify(threeUrl))
        .replaceAll("'./coastal-art.js'", "'./coastal-art.mjs'")
        .replaceAll("'./coastal-environment.js'", "'./coastal-environment.mjs'");
      fs.writeFileSync(path.join(directory, `${name}.mjs`), source);
    }
    const initializationErrors = [];
    const originalError = console.error;
    try {
      const THREE = await import(threeUrl);
      const art = await import(pathToFileURL(path.join(directory, 'coastal-art.mjs')).href);
      const environment = await import(pathToFileURL(path.join(directory, 'coastal-environment.mjs')).href);
      // A real Three renderer fails on the intentionally absent WebGL context.
      // No mock GL or stubbed WebGLRenderer is substituted for a successful frame.
      console.error = (...args) => initializationErrors.push(args.map(String).join(' '));
      const director = await import(pathToFileURL(path.join(directory, 'renderer3d.mjs')).href);
      return { THREE, art, environment, director, bootstrap: { shell, initializationErrors } };
    } finally {
      console.error = originalError;
      fs.rmSync(directory, { recursive: true, force: true });
    }
  })();
  return modulesPromise;
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value); for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

function arenaFixture(overrides = {}) {
  return { id: 'course-0-contract', roundIndex: 0, width: 12000, height: 48000,
    finishY: 1800, course: { mode: 'race', title: 'Contract course' },
    surfaces: [{ id: 'deck', x: 0, y: 0, width: 12000, height: 48000,
      baseElevation: 1000, slopeXPermille: 0, slopeYPermille: 0, active: true }],
    hazards: [], ramps: [], obstacles: [], bumpers: [], sweepers: [], rotors: [], windZones: [], ...overrides };
}

function marbleFixture(id = 0, overrides = {}) {
  const palettes = ['aurora','coral','cyan','gold','lime','magenta','orchid','ruby','sky','violet','amber','mint'];
  return { id, number: id + 1, name: `Racer ${id + 1}`, palette: palettes[id % palettes.length],
    pattern: ['dots','chevron','ring','split'][id % 4], status: 'racing', radius: 280,
    x: 4000 + (id % 4) * 850, y: 30000 + Math.floor(id / 4) * 800,
    elevation: 1000, supportElevation: 1000, grounded: true,
    velocityX: 0, velocityY: -90, verticalVelocity: 0, career: { championships: 0 }, ...overrides };
}

function snapshotFixture(overrides = {}) {
  const marbles = overrides.marbles || Array.from({ length: 8 }, (_, id) => marbleFixture(id));
  return { version: 1, tick: 300, tickRate: 60, lifecycle: 'active', runIndex: 0,
    season: { id: 'three-contract-season' }, result: null,
    arena: arenaFixture(), round: { index: 0, number: 1, remaining: marbles.length,
      entrantCount: marbles.length, introRemaining: 0, elapsedTicks: 200, heatNumber: 1 },
    camera: { leaderId: marbles[0]?.id ?? null, championId: null,
      directive: { mode: 'pack', focusIds: [marbles[0]?.id ?? 0] } },
    events: [], marbles, leaderboard: marbles.map(m => ({ id: m.id, status: m.status })), ...overrides };
}

// Deterministic generated fixtures pass through the real public adapter. These
// are construction fixtures, not recordings or claims about race outcomes.
function publishedStages() {
  const core = require(path.join(repo, 'dist/games/marble-survival/src/index.js'));
  const runtime = core.MarbleRuntime.create({}, 'three-contract-stages');
  return [32, 16, 8, 4, 2].map((count, roundIndex) => {
    const state = structuredClone(runtime.state);
    state.arena = core.generateMarbleArena(runtime.config, roundIndex,
      core.NamedRng.fromSeed(`three-contract-stage-${roundIndex}`), count);
    state.roundIndex = roundIndex; state.roundNumber = roundIndex + 1;
    state.currentQuota = runtime.config.roundQuotas[roundIndex];
    state.activeIds = state.marbles.slice(0, count).map(m => m.id);
    state.roundEntrantIds = [...state.activeIds]; state.qualifiedIds = [];
    state.eliminatedIds = state.marbles.slice(count).map(m => m.id);
    const spawns = core.createRoundSpawnPoints(runtime.config, state.arena, count);
    state.marbles.forEach((m, index) => {
      m.status = index < count ? 'active' : 'eliminated';
      m.roundStatus = index < count ? 'racing' : 'out';
      if (index < count) {
        m.position = { ...spawns[index] };
        m.elevation = core.surfaceSupportAt(state.arena, m.position)?.elevation ?? 0;
        m.grounded = true;
      }
    });
    return core.createMarblePresentationSnapshot(state, []);
  });
}

function triangleCount(geometry) {
  return (geometry.index?.count ?? geometry.attributes.position.count) / 3;
}

function graphStats(group) {
  let meshes = 0, triangles = 0;
  const geometries = new Set(), materials = new Set(), textures = new Set();
  group.traverse(object => {
    if (!object.isMesh) return;
    meshes++;
    triangles += triangleCount(object.geometry) * (object.isInstancedMesh ? object.count : 1);
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  return { meshes, triangles, geometries, materials, textures };
}

function assertFiniteGraph(group) {
  group.updateMatrixWorld(true);
  group.traverse(object => {
    assert.ok(object.matrixWorld.elements.every(Number.isFinite), `${object.name} finite transform`);
    if (object.geometry) {
      const geometry = object.geometry;
      for (const [name, attribute] of Object.entries(geometry.attributes)) {
        assert.ok(Array.from(attribute.array).every(Number.isFinite), `${object.name} finite ${name}`);
      }
      if (geometry.index) for (const index of geometry.index.array) {
        assert.ok(index >= 0 && index < geometry.attributes.position.count, 'index addresses a real vertex');
      }
    }
  });
}

function cameraForPose(THREE, pose, aspect = 16 / 9) {
  const camera = new THREE.PerspectiveCamera(pose.fov, aspect, .08, 310);
  camera.position.copy(pose.position); camera.lookAt(pose.target); camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix(); return camera;
}

function assertSubjectsInFrame(modules, snapshot, pose, aspect = 16 / 9) {
  const { THREE, art } = modules;
  const camera = cameraForPose(THREE, pose, aspect);
  assert.ok([...pose.position, ...pose.target, pose.fov].every(Number.isFinite));
  assert.ok(pose.subjects.length > 0);
  for (const id of pose.subjects) {
    const m = snapshot.marbles.find(body => body.id === id);
    assert.ok(m && m.status !== 'eliminated', `focus ${id} exists and is visible`);
    const center = art.world(snapshot.arena, m.x, m.y, m.elevation + m.radius).project(camera);
    assert.ok(Math.abs(center.x) <= .98 && Math.abs(center.y) <= .90 && center.z > -1 && center.z < 1,
      `geometric frame guard for ${id}: ${center.toArray()}`);
  }
  return camera;
}

const astCache = new Map();
function parsed(name = 'renderer3d.js') {
  if (!astCache.has(name)) astCache.set(name, ts.createSourceFile(name, read(name), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS));
  return astCache.get(name);
}
function findNodes(predicate, name = 'renderer3d.js') {
  const result = [];
  const visit = node => { if (predicate(node)) result.push(node); ts.forEachChild(node, visit); };
  visit(parsed(name)); return result;
}
function productionFunction(name, bindings, file = 'renderer3d.js') {
  const node = findNodes(n => ts.isFunctionDeclaration(n) && n.name?.text === name, file)[0];
  assert.ok(node, `production function ${name}`);
  return vm.runInNewContext(`(${node.getText(parsed(file))})`, bindings);
}
function eventHandler(event, bindings) {
  const node = findNodes(n => ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)
    && n.expression.name.text === 'addEventListener' && n.arguments[0]?.text === event)[0];
  assert.ok(node, `production event handler ${event}`);
  return vm.runInNewContext(`(${node.arguments[1].getText(parsed())})`, bindings);
}

function identityHarness(frame, { width = 1280, height = 720, dpr = 1, favouriteId = null } = {}) {
  const canvas = recordingCanvas(width, height), shell = { dataset: {}, classList: classList(['webgl-ready']) };
  const rect = { width, height }, queue = [];
  const window = { marbleRenderFrame: frame, marbleFavouriteId: favouriteId,
    marbleLatestSnapshot: { ...frame.snapshot, tick: 999999, marbles: [] },
    devicePixelRatio: dpr, addEventListener() {} };
  vm.runInNewContext(read('identity-overlay.js'), {
    window, document: { hidden: false, querySelector: () => shell,
      getElementById: id => id === 'arena-identity-overlay' ? canvas : { getBoundingClientRect: () => rect } },
    requestAnimationFrame: callback => queue.push(callback),
    fetch() { throw new Error('identity must not independently poll authority'); },
  });
  return { canvas, shell, rect, window, draw(now = 100) { assert.ok(queue.length); queue.shift()(now); return canvas.paint.text; } };
}

function disposeMaterials(materials) {
  const textures = new Set();
  for (const material of Object.values(materials)) {
    for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
}

module.exports = { repo, publicRoot, read, geometry, classList, recordingCanvas, loadThreePresentation,
  deepFreeze, arenaFixture, marbleFixture, snapshotFixture, publishedStages, triangleCount,
  graphStats, assertFiniteGraph, cameraForPose, assertSubjectsInFrame, parsed, findNodes,
  productionFunction, eventHandler, identityHarness, disposeMaterials, ts };
