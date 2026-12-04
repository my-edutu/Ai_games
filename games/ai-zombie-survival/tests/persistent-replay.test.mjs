import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame, makeRenderSnapshot, healthSnapshot, validateWorld } from '../dist/index.js';
import { cloneGameState } from '../dist/state.js';

function advance(game, ticks, dt = 1 / 30) {
  for (let i = 0; i < ticks; i++) game = stepGame(game, dt);
  return game;
}
function loseGroup(game) {
  for (const survivor of game.survivors) {
    if (!survivor.alive) continue;
    survivor.alive = false; survivor.health = 0; survivor.action = 'dead';
  }
  return stepGame(game, 1 / 30);
}

test('JSON snapshot replay reproduces the same persistent world and successor chapter', () => {
  let uninterrupted = createGame({ seed: 420, zombieCount: 20, survivorCount: 3 });
  uninterrupted = advance(uninterrupted, 90);
  uninterrupted = loseGroup(uninterrupted);
  let restored = JSON.parse(JSON.stringify(uninterrupted));
  uninterrupted = advance(uninterrupted, 500, 1 / 12);
  restored = advance(restored, 500, 1 / 144);
  assert.equal(uninterrupted.session.run, 2);
  assert.equal(JSON.stringify(uninterrupted), JSON.stringify(restored));
  assert.deepEqual(validateWorld(restored), []);
});

test('persistent identity history and visible bodies remain bounded across successive losses', () => {
  let game = createGame({ seed: 421, zombieCount: 0, survivorCount: 2 });
  game.loot[0].amount = 0;
  const firstIds = game.survivors.map(survivor => survivor.id);
  for (let chapter = 0; chapter < 10; chapter++) {
    game = loseGroup(game);
    game = advance(game, 360);
  }
  assert.equal(game.session.run, 11);
  assert.equal(game.session.history.length, 8);
  assert.ok(game.survivors.length <= 20);
  assert.equal(game.session.retiredBodies, 2);
  assert.equal(game.loot[0].amount, 0);
  assert.ok(game.time.elapsed > 120);
  assert.ok(game.survivors.filter(survivor => survivor.alive).every(survivor => !firstIds.includes(survivor.id)));
  assert.ok(game.events.length <= 160);
  assert.deepEqual(validateWorld(game), []);
});

test('live infestation and retired infected bodies obey separate hard caps', () => {
  let game = createGame({ seed: 422, zombieCount: 999 });
  assert.equal(game.zombies.length, 384);
  game.tick = 1349; game.time.elapsed = game.tick / 30;
  game = stepGame(game, 1 / 30);
  assert.ok(game.zombies.filter(zombie => zombie.health > 0).length <= 384);
  for (const zombie of game.zombies) zombie.health = 0;
  game = stepGame(game, 1 / 30);
  assert.ok(game.zombies.length <= 64);
  assert.deepEqual(validateWorld(game), []);
});

test('render snapshots detach nested needs, memories, bonds and persistent history', () => {
  const game = createGame({ seed: 423, zombieCount: 0 });
  const snapshot = makeRenderSnapshot(game);
  snapshot.survivors[0].memory.buildings[0].x = 999;
  snapshot.survivors[0].relationships[0].bond = 0;
  snapshot.survivors[0].hunger = 100;
  snapshot.session.history.push({ run: 9 });
  assert.equal(game.survivors[0].memory.buildings[0].x, 0);
  assert.notEqual(game.survivors[0].relationships[0].bond, 0);
  assert.notEqual(game.survivors[0].hunger, 100);
  assert.equal(game.session.history.length, 0);
});

test('corrupted needs and unsupported old snapshots are rejected by the integrity boundary', () => {
  const game = createGame({ seed: 424, zombieCount: 0 });
  game.survivors[0].thirst = NaN;
  assert.equal(healthSnapshot(game).status, 'quarantine');
  game.version = 3;
  assert.throws(() => stepGame(game, 1 / 30), /Unsupported survival snapshot version/);
});

test('optimized authoritative copies preserve every v4 field and never alias mutable nested state', () => {
  let game = createGame({ seed: 425, zombieCount: 30 });
  game = advance(game, 150);
  const copy = cloneGameState(game);
  assert.deepEqual(copy, structuredClone(game));
  copy.survivors[0].memory.buildings[0].searched = !copy.survivors[0].memory.buildings[0].searched;
  copy.zombies[0].x += 10;
  copy.resources.food = 0;
  assert.notDeepEqual(copy.survivors[0].memory, game.survivors[0].memory);
  assert.notEqual(copy.zombies[0].x, game.zombies[0].x);
  assert.notEqual(copy.resources.food, game.resources.food);
});
