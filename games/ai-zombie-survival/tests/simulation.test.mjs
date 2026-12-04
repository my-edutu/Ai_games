import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame, applyViewerInfluence, makeRenderSnapshot } from '../dist/index.js';

test('same seed produces deterministic authoritative state', () => {
  let a = createGame({ seed: 4242 });
  let b = createGame({ seed: 4242 });
  for (let i = 0; i < 240; i++) { a = stepGame(a, 1 / 30); b = stepGame(b, 1 / 30); }
  assert.deepEqual(a, b);
});

test('survivor intent is expressed as a physical action state', () => {
  let game = createGame({ seed: 7 });
  for (let i = 0; i < 120; i++) game = stepGame(game, 1 / 30);
  const actions = new Set(game.survivors.map((s) => s.action));
  assert.ok([...actions].some((action) => ['move','scavenge','aim','attack','repair','retreat','heal','rescue'].includes(action)));
});

test('zombie spawn positions are spatially separated', () => {
  const game = createGame({ seed: 11, zombieCount: 80 });
  for (let i = 0; i < game.zombies.length; i++) {
    for (let j = i + 1; j < game.zombies.length; j++) {
      const a = game.zombies[i]; const b = game.zombies[j];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(d > 0.08, `zombies ${a.id}/${b.id} overlapped at ${d}`);
    }
  }
});

test('zombies damage barricades while survivors can repair them', () => {
  let game = createGame({ seed: 21, zombieCount: 1, survivorCount: 1 });
  for (const civilian of game.civilians) civilian.state = 'safe';
  game.survivors[0].x = 0; game.survivors[0].y = 0; game.survivors[0].ammo = 0;
  game.zombies[0].x = 7.55; game.zombies[0].y = 0; game.zombies[0].facing = Math.PI;
  const initial = game.barricades[0].hp;
  for (let i = 0; i < 60; i++) game = stepGame(game, 1 / 30);
  assert.ok(game.barricades[0].hp < initial);
  assert.ok(game.events.some(event => event.type === 'barricade-hit'));

  game.zombies[0].health = 0;
  game.barricades[0].hp = 40;
  const engineer = game.survivors[0];
  engineer.role = 'engineer'; engineer.x = 6.6; engineer.y = 0; engineer.ammo = 18; engineer.action = 'idle'; engineer.decisionTick = game.tick;
  engineer.memory.homeResources = { ...game.resources };
  const materials = game.resources.materials;
  for (let i = 0; i < 90; i++) game = stepGame(game, 1 / 30);
  assert.ok(game.barricades[0].hp > 40);
  assert.ok(game.resources.materials < materials);
  assert.ok(game.events.some(event => event.type === 'barricade-repair'));
});

test('day night cycle changes phase', () => {
  let game = createGame({ seed: 31 });
  const start = game.time.phase;
  for (let i = 0; i < 30 * 150; i++) game = stepGame(game, 1 / 30);
  assert.notEqual(game.time.phase, start);
});

test('viewer influence is bounded and never guarantees an outcome', () => {
  const game = createGame({ seed: 51 });
  const influenced = applyViewerInfluence(game, { type: 'supply-drop', magnitude: 999, id: 'evt-1' });
  assert.ok(influenced.resources.food - game.resources.food <= 12);
  assert.equal(influenced.status, 'running');
  assert.ok(influenced.audit.some((a) => a.externalId === 'evt-1'));
});

test('render snapshot is detached from authoritative state', () => {
  const game = createGame({ seed: 61 });
  const snapshot = makeRenderSnapshot(game);
  assert.notEqual(snapshot, game);
  assert.notEqual(snapshot.survivors, game.survivors);
  const original = game.survivors[0].x;
  snapshot.survivors[0].x += 10;
  assert.equal(game.survivors[0].x, original);
});

test('close zombie attacks increase infection while causing injury', () => {
  let game=createGame({seed:91,zombieCount:1,survivorCount:1});
  game.zombies[0].x=game.survivors[0].x+0.2; game.zombies[0].y=game.survivors[0].y;
  const before=game.survivors[0].infection;
  for(let i=0;i<30;i++) game=stepGame(game,1/30);
  assert.ok(game.survivors[0].infection>before);
  assert.ok(game.survivors[0].health<100);
});

test('elapsed time alone does not replenish a quiet district with infected', () => {
  let game=createGame({seed:101,zombieCount:0,survivorCount:6});
  for(let i=0;i<30*46;i++) game=stepGame(game,1/30);
  assert.equal(game.zombies.length,0);
  assert.equal(game.events.some(e=>e.type==='horde'),false);
});

test('authoritative tick ignores presentation frame delta', () => {
  let a=createGame({seed:111,zombieCount:40});
  let b=createGame({seed:111,zombieCount:40});
  for(let i=0;i<120;i++){a=stepGame(a,1/15);b=stepGame(b,1/60);}
  assert.deepEqual(a,b);
});
