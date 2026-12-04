import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame, validateWorld } from '../dist/index.js';
import { upgradeRecoveryState, recoveryCandidates } from '../web/recovery-state.js';
import { availableShelterStock, drawSupplyPile } from '../web/supply-presentation.js';

test('pre-cache v4 recovery preserves elapsed history, people, damage and finite stock', () => {
  let game = createGame({ seed: 473, zombieCount: 0 });
  for (let i = 0; i < 60; i++) game = stepGame(game, 1 / 30);
  const older = JSON.parse(JSON.stringify(game));
  delete older.stagedSupplies;
  for (const survivor of older.survivors) {
    delete survivor.memory.homeStagedResources; delete survivor.memory.homeStorageCapacity;
  }
  const before = JSON.stringify(older), restored = upgradeRecoveryState(older);
  assert.equal(JSON.stringify(older), before, 'migration must not alter the saved copy');
  for (const field of ['seed', 'tick', 'time', 'resources', 'loot', 'safeHouse', 'events', 'session', 'migration'])
    assert.deepEqual(restored[field], older[field], field);
  assert.deepEqual(restored.stagedSupplies, []);
  assert.deepEqual(validateWorld(restored).filter(i => i.severity === 'error'), []);
  assert.equal(stepGame(restored, 1 / 30).tick, older.tick + 1);
});

test('recovery does not erase existing stock or conceal invalid fields', () => {
  const game = createGame({ seed: 88, zombieCount: 0 });
  game.stagedSupplies.push({ id: 'staged-food', kind: 'food', amount: 7.5, x: -1.4, y: 2.4 });
  assert.equal(upgradeRecoveryState(game), game);
  assert.equal(availableShelterStock(game, 'food'), game.resources.food + 7.5);
  game.stagedSupplies = null;
  assert.equal(upgradeRecoveryState(game).stagedSupplies, null);
  assert.ok(validateWorld(game).some(i => i.code === 'staging-invalid'));
});

test('recovery keeps older valid worlds and can fall back past a corrupt newer write', () => {
  const old = { schema: 2, savedAt: 1, game: createGame({ seed: 29 }) };
  const recent = { schema: 3, savedAt: 100, game: createGame({ seed: 49 }) };
  const values = recoveryCandidates(['broken', JSON.stringify(old), JSON.stringify(recent)]);
  assert.equal(values.length, 2);
  assert.deepEqual(values.map(v => v.game.seed), [49, 29]);
  assert.equal(recoveryCandidates([JSON.stringify(old)])[0].game.tick, 0);
});

test('legacy over-cap rain stays in the same world as visible, conserved stock', () => {
  const game = createGame({ seed: 2, zombieCount: 0 });
  game.safeHouse.storageCapacity = 110;
  game.resources.water = 112.2;
  const before = JSON.stringify(game), fixed = upgradeRecoveryState(game);
  assert.equal(JSON.stringify(game), before);
  assert.equal(fixed.resources.water, 110);
  assert.ok(Math.abs(fixed.stagedSupplies[0].amount - 2.2) < 1e-12);
  assert.equal(availableShelterStock(fixed, 'water'), 112.2);
  assert.deepEqual(validateWorld(fixed).filter(i => i.severity === 'error'), []);
});

test('supply presentation shows positive physical quantities and leaves stock untouched', () => {
  const cache = { id: 'staged-water', kind: 'water', amount: .8, x: 0, y: 2.4 };
  const before = JSON.stringify(cache), shapes = [];
  drawSupplyPile({ box: (...args) => shapes.push(args) }, cache);
  assert.ok(shapes.length > 0);
  assert.ok(shapes.every(s => s[1] + s[4] / 2 <= .22), 'low passable pile');
  assert.equal(JSON.stringify(cache), before);
  const empty = [];
  drawSupplyPile({ box: (...args) => empty.push(args) }, { ...cache, amount: 0 });
  assert.equal(empty.length, 0);
});
