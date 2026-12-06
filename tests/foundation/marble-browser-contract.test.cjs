'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { publicRoot, read, classList, snapshotFixture, deepFreeze, productionFunction,
  eventHandler, parsed, findNodes, ts } = require('./helpers/marble-three.cjs');

// These are DOM wiring and lifecycle contracts. Native layout, focus traversal,
// readability and a restored graphics frame still require browser acceptance.
const index = read('index.html');
function tagForId(id) {
  const tag = [...index.matchAll(/<[^/!][^>]*>/g)].map(match => match[0]).find(tag => tag.includes('id="' + id + '"'));
  assert.ok(tag, 'missing public control ' + id); return tag;
}

test('active page wires real Three modules, fallback and accessible spectator controls', () => {
  const scriptTags = [...index.matchAll(/<script\b([^>]*)src="([^"]+)"([^>]*)>/g)];
  for (const [, before, source, after] of scriptTags) {
    assert.ok(fs.existsSync(path.join(publicRoot, source)), source + ' exists');
    execFileSync(process.execPath, ['--check', path.join(publicRoot, source)], { stdio: 'pipe' });
    if (['/renderer3d.js', '/racer-portrait3d.js'].includes(source)) assert.match(before + after, /type="module"/);
  }
  for (const match of index.matchAll(/<link\b[^>]*href="([^"]+)"/g)) assert.ok(fs.existsSync(path.join(publicRoot, match[1])));
  for (const id of ['arena-webgl', 'arena-canvas', 'quality-select', 'sound-toggle', 'remaining-value',
    'qualified-value', 'qualification-value', 'influence-status', 'leaderboard', 'favourite-racer']) tagForId(id);
  assert.match(tagForId('arena-webgl'), /aria-label=/);
  assert.match(tagForId('arena-canvas'), /aria-label=/);
  assert.match(tagForId('arena-identity-overlay'), /aria-hidden="true"/);
  assert.match(tagForId('quality-select'), /aria-label=/);
  const quality = index.match(/<select[^>]*id="quality-select"[\s\S]*?<\/select>/)[0];
  assert.deepEqual([...quality.matchAll(/<option value="([^"]+)"/g)].map(match => match[1]), ['low','balanced','high','ultra']);
  assert.match(tagForId('sound-toggle'), /aria-pressed=/);
  assert.match(tagForId('racer-studio'), /aria-labelledby="studio-heading"/);
  assert.match(index, /class="skip-link" href="#arena"/);
});

test('current coastal stylesheet declares shared canvas bounds and readiness-gated fallback', () => {
  // Retired neon-biome CSS is not a commercial-quality acceptance criterion.
  assert.match(index, /href="\/coastal-broadcast\.css"/);
  const css = read('coastal-broadcast.css');
  assert.match(css, /#arena-webgl,#arena-identity-overlay,#arena-canvas\{[^}]*inset:0[^}]*width:100%;height:100%/);
  assert.match(css, /\.webgl-ready #arena-canvas\{display:none\}/);
  assert.match(css, /#arena-identity-overlay\{[^}]*pointer-events:none/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css, /@media\(max-width:/);
});

test('actual snapshot adapter shares one immutable public frame and rejects stale or invalid input', () => {
  const events = [], hud = [];
  const bindings = { snapshot: null, previousSnapshot: null, cameraState: {}, cameraArenaId: 'old',
    rotationById: new Map(), snapshotReceivedAt: 0, performance: { now: () => 125 },
    window: { dispatchEvent: event => events.push(event) },
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    renderHud: snapshot => hud.push(snapshot), playNewAudio() {} };
  bindings.updateRotation = productionFunction('updateRotation', bindings, 'app.js');
  const accept = productionFunction('acceptSnapshot', bindings, 'app.js');
  const first = deepFreeze(snapshotFixture({ tick: 100, runIndex: 0, season: { id: 'season' } }));
  accept(first);
  assert.strictEqual(bindings.window.marbleLatestSnapshot, first);
  assert.strictEqual(events[0].detail, first); assert.equal(events[0].type, 'marble-snapshot');
  assert.strictEqual(hud[0], first);
  accept(deepFreeze({ ...first, tick: 99 })); assert.equal(events.length, 1);
  const second = deepFreeze({ ...first, tick: 110, arena: { ...first.arena, id: 'next-course' } });
  bindings.rotationById.set(0, 12); accept(second);
  assert.equal(bindings.previousSnapshot, null); assert.equal(bindings.cameraState, null);
  assert.equal(bindings.rotationById.size, 0);
  assert.throws(() => accept({ ...first, version: 0 }), /invalid presentation snapshot/);
  assert.throws(() => accept({ ...first, camera: {} }), /invalid presentation snapshot/);
});

test('presentation modules have no network mutation or authority imports (static boundary check)', () => {
  const files = ['renderer3d.js','coastal-art.js','coastal-environment.js','identity-overlay.js','audio-director.js','racer-portrait3d.js','season-presentation.js'];
  for (const file of files) {
    const imports = findNodes(node => ts.isImportDeclaration(node), file);
    for (const node of imports) assert.doesNotMatch(node.moduleSpecifier.text, /physics|rules|runtime\/run|generation/);
    const calls = findNodes(node => ts.isCallExpression(node), file);
    assert.equal(calls.some(node => /^(fetch|.*\.fetch|.*\.sendBeacon)$/.test(node.expression.getText(parsed(file)))), false, file + ' does not send authority actions');
  }
  // The app's read-only polling remains the shared source for graphics and audio.
  const fetches = findNodes(node => ts.isCallExpression(node) && node.expression.getText(parsed('app.js')) === 'fetch', 'app.js');
  assert.deepEqual(fetches.map(node => node.arguments[0].text).sort(), ['/api/catalogue','/api/health','/api/snapshot']);
  for (const call of fetches) assert.doesNotMatch(call.getText(parsed('app.js')), /\b(?:POST|PUT|PATCH|DELETE)\b/);
});

test('audio adapter is optional, bounded and fails closed when a real context is unavailable', () => {
  // Signal scheduling/foley behavior has its dedicated broadcast-v5 tests; this
  // preserves the browser degradation contract without pretending to hear audio.
  const audio = require(path.join(publicRoot, 'audio-director.js'));
  let created = 0;
  const director = audio.createAudioDirector({ contextFactory() { created++; throw new Error('no audio context'); }, now: () => 0 });
  const snapshot = deepFreeze(snapshotFixture()), before = JSON.stringify(snapshot);
  director.acceptLiveSnapshot(snapshot);
  assert.equal(created, 0, 'sound requires explicit enablement');
  assert.equal(director.getStatus().maxVoices, 12);
  director.setEnabled(true);
  assert.equal(created, 1); assert.equal(director.getStatus().enabled, false);
  assert.match(director.getStatus().error, /no audio context/);
  assert.equal(director.getStatus().voices, 0);
  assert.equal(JSON.stringify(snapshot), before);
});

test('actual context handlers clear readiness and reset recovery state without fabricating a frame', async () => {
  const THREE = await import('three'), lifecycle = [];
  const scene = new THREE.Scene(), geometry = new THREE.BoxGeometry(1,1,1);
  const texture = new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);
  const material = new THREE.MeshStandardMaterial({ map: texture, roughnessMap: texture });
  const instanced = new THREE.InstancedMesh(geometry,material,2);
  scene.add(new THREE.Mesh(geometry,material),instanced);
  const light = new THREE.DirectionalLight();light.shadow.map = new THREE.WebGLRenderTarget(16,16);scene.add(light);
  const oldEnvironment = new THREE.WebGLRenderTarget(16,16), nextEnvironment = new THREE.WebGLRenderTarget(16,16);
  scene.environment = oldEnvironment.texture;
  const bindings = { contextLost: false, cameraReady: true, lastSize: '1280-720', frameTime: 123,
    scene, environment: oldEnvironment, profile: null, renderer: { dependencyIdentity: 'original-renderer' },
    venue:null,course:null,venueLighting:null,courseLighting:null,createWorldLighting:()=>{throw Error('unexpected empty-scene lighting creation');},
    window:{marbleRenderFrame:{old:true},dispatchEvent(){}},CustomEvent:class{constructor(type){this.type=type;}},
    shell: { dataset: { renderer: 'webgl2' }, classList: classList(['webgl-ready']) } };
  for (const [name,resource] of [['environment',oldEnvironment],['instances',instanced],['shadow',light.shadow.map],['geometry',geometry],['material',material],['texture',texture]]) {
    resource.addEventListener('dispose',()=>{
      assert.equal(bindings.contextLost,true,'release occurs while application rendering is guarded');
      assert.equal(bindings.shell.classList.contains('webgl-ready'),false);
      lifecycle.push('release:'+name);
    });
  }
  // Execute the actual release function over real Three resource objects. This
  // factory boundary observes regeneration order; it does not fake a GL render
  // or assert that a native PMREM target has recovered.
  bindings.releaseLostContextResources = productionFunction('releaseLostContextResources',bindings);
  bindings.makeEnvironment = renderer => {
    assert.strictEqual(renderer,bindings.renderer);assert.equal(bindings.contextLost,true);
    assert.equal(bindings.environment,null);assert.equal(scene.environment,null);
    assert.equal(lifecycle.length,6);lifecycle.push('regenerate');return nextEnvironment;
  };
  let prevented = 0;
  eventHandler('webglcontextlost', bindings)({ preventDefault() { prevented++; } });
  assert.equal(prevented, 1); assert.equal(bindings.contextLost, true);
  assert.equal(bindings.shell.classList.contains('webgl-ready'), false);
  assert.equal(bindings.shell.dataset.renderer, 'context-lost');
  assert.equal(bindings.window.marbleRenderFrame,null,'stale submission invalidated before fallback');
  assert.deepEqual(lifecycle.slice().sort(),['release:environment','release:geometry','release:instances','release:material','release:shadow','release:texture']);
  assert.equal(light.shadow.map,null);assert.equal(light.shadow.mapPass,null);
  eventHandler('webglcontextrestored', bindings)();
  assert.equal(bindings.contextLost, false); assert.equal(bindings.cameraReady, false);
  assert.equal(bindings.lastSize, ''); assert.equal(bindings.frameTime, 0);
  assert.equal(lifecycle.at(-1),'regenerate');assert.strictEqual(bindings.environment,nextEnvironment);
  assert.strictEqual(scene.environment,nextEnvironment.texture);
  assert.equal(bindings.shell.classList.contains('webgl-ready'), false, 'restoration alone is not render readiness');
  nextEnvironment.dispose();
});

test('actual frame preflight stops on document/context loss before reaching render work', () => {
  const frame = findNodes(node => ts.isFunctionDeclaration(node) && node.name?.text === 'frame')[0];
  const prefix = frame.body.statements.slice(0, 2).map(node => node.getText(parsed())).join('\n');
  for (const state of [
    { hidden: true, contextLost: false, lost: false },
    { hidden: false, contextLost: true, lost: false },
    { hidden: false, contextLost: false, lost: true },
    { hidden: false, contextLost: false, lost: false },
  ]) {
    const bindings = { frame() {}, requestAnimationFrame() {}, document: { hidden: state.hidden },
      contextLost: state.contextLost, renderer: { getContext: () => ({ isContextLost: () => state.lost }) } };
    const result = vm.runInNewContext('(function(){' + prefix + ';return "reached-frame-work";})()', bindings);
    assert.equal(result, state.hidden || state.contextLost || state.lost ? undefined : 'reached-frame-work');
  }
});

test('completed-frame publication and readiness follow the real render call (static ordering)', () => {
  const calls = findNodes(node => ts.isCallExpression(node));
  const render = calls.find(node => node.expression.getText(parsed()) === 'renderer.render');
  const ready = calls.find(node => node.expression.getText(parsed()) === 'shell.classList.add' && node.arguments[0]?.text === 'webgl-ready');
  const publication = findNodes(node => ts.isBinaryExpression(node)
    && node.left.getText(parsed()) === 'window.marbleRenderFrame')[0];
  assert.ok(render && publication && ready);
  assert.ok(render.end < publication.pos && publication.end < ready.pos);
  assert.match(publication.right.getText(parsed()), /snapshot:latest/);
  assert.match(publication.right.getText(parsed()), /viewProjection:Array\.from\(vp\.elements\)/);
  // This ordering check cannot certify actual WebGL recovery or frame timing.
});
