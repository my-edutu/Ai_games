import test from 'node:test';
import assert from 'node:assert/strict';
import { applyViewerInfluence, createGame, stepGame, validateWorld } from '../dist/index.js';

const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-8, `${message}: ${actual} !== ${expected}`);
const cache = (kind, amount) => ({ id: `staged-${kind}`, kind, amount, x: 0, y: 2.4 });
const staged = (game, kind) => game.stagedSupplies.filter(stock => stock.kind === kind).reduce((sum, stock) => sum + stock.amount, 0);
const available = (game, kind) => game.resources[kind] + staged(game, kind);

// The independent critic's exact tick-900 setup, including the two residents' consumption.
function boundary(seed, level = 1) {
  const game = createGame({ seed, survivorCount: 1, zombieCount: 0 });
  game.tick = 899; game.session.totalTicks = 899; game.time.elapsed = 899 / 30;
  game.time.day = 1; game.time.phase = 'day';
  game.safeHouse.level = level;
  game.safeHouse.storageCapacity = 80 + (level - 1) * 30;
  if (level > 1) {
    game.safeHouse.features.push('medical-cot', 'generator', 'rain-catchment');
    game.score.rescued = 2; game.session.totalRescued = 2;
    for (const civilian of game.civilians.slice(0, 2)) Object.assign(civilian, { state: 'safe', x: 1, y: 1, buildingId: 'safehouse' });
  }
  return game;
}

test('critic seed 88: usable staged food and water prevent a false shortage warning and scavenge-risk pattern', () => {
  const input = boundary(88);
  input.resources.food = 0; input.resources.water = 0;
  input.stagedSupplies = [cache('food', 20), cache('water', 20)];
  assert.deepEqual(validateWorld(input), []);
  const game = stepGame(input, 1 / 30);
  assert.equal(game.events.some(event => event.type === 'resource-low'), false);
  assert.equal(game.progression.pattern, 'fortify');
  assert.equal(available(game, 'food'), 20);
  assert.equal(available(game, 'water'), 20);
});

test('a real combined shortage reports the usable quantity, including staged supplies', () => {
  const input = boundary(88);
  input.resources.food = 0; input.resources.water = .5;
  input.stagedSupplies = [cache('food', 20), cache('water', 6)];
  const game = stepGame(input, 1 / 30);
  const warning = game.events.find(event => event.type === 'resource-low');
  assert.ok(warning);
  assert.equal(warning.value, 6.5);
  assert.equal(game.progression.pattern, 'scavenge-risk');
});

for (const [level, capacity] of [[2, 110], [3, 120]]) {
  test(`critic seed 2: rain respects the level-${level} water capacity and accounts for the staged remainder`, () => {
    const input = boundary(2, level);
    input.resources.water = capacity;
    assert.deepEqual(validateWorld(input), []);
    const game = stepGame(input, 1 / 30);
    assert.equal(game.weather.kind, 'rain');
    assert.ok(game.resources.water <= capacity);
    near(game.resources.water, capacity, 'main container fills to its effective capacity');
    near(staged(game, 'water'), 2.2, 'overflow reaches the real water cache');
    const harvest = game.events.find(event => event.type === 'harvest');
    assert.ok(harvest);
    near(harvest.value, available(game, 'water') - (available(input, 'water') - .8), 'reported harvest equals the total accepted input after resident use');
    near(harvest.value, 3, 'three units were actually caught');
    near(game.events.find(event => event.type === 'supply-staged')?.value ?? 0, 2.2, 'staging event reports its actual transfer');
    assert.deepEqual(validateWorld(game), []);
  });
}

test('rain reports only the accepted yield when both the main container and staging approach capacity', () => {
  const input = boundary(2, 2);
  input.resources.water = 110;
  input.stagedSupplies = [cache('water', 999.3)];
  const game = stepGame(input, 1 / 30);
  near(game.resources.water, 110, 'main water stays bounded');
  near(staged(game, 'water'), 1000, 'staged water stays bounded');
  const harvest = game.events.find(event => event.type === 'harvest');
  assert.ok(harvest);
  near(harvest.value, 1.5, 'only 1.5 units entered the settlement');
  near(available(game, 'water') - available(input, 'water'), harvest.value - .8, 'accepted rain minus resident consumption balances');
  assert.deepEqual(validateWorld(game), []);
});

test('rain into completely full containers does not claim a harvest or delete existing supplies', () => {
  const input = boundary(2, 2);
  input.resources.water = 110;
  input.stagedSupplies = [cache('water', 1000)];
  for (const civilian of input.civilians) civilian.state = 'hidden';
  const game = stepGame(input, 1 / 30);
  assert.equal(game.weather.kind, 'rain');
  assert.equal(available(game, 'water'), 1110);
  assert.equal(game.events.some(event => event.type === 'harvest'), false);
  assert.equal(game.events.some(event => event.type === 'supply-staged'), false);
});

test('a paid garden harvest stages its full yield and skips production when there is no room for that yield', () => {
  for (const stagedFood of [0, 999, 1000]) {
    const input = boundary(2, 3);
    input.tick = 1199; input.session.totalTicks = 1199; input.time.elapsed = 1199 / 30;
    input.safeHouse.features.push('garden');
    input.resources.food = 120; input.resources.water = 10;
    input.stagedSupplies = [cache('food', stagedFood)];
    const game = stepGame(input, 1 / 30);
    const harvest = game.events.find(event => event.type === 'harvest');
    assert.equal(game.resources.food, 120);
    if (stagedFood === 0) {
      assert.ok(harvest);
      assert.equal(harvest.value, 2);
      assert.equal(staged(game, 'food'), 2);
      assert.equal(game.resources.water, 9);
    } else {
      assert.equal(harvest, undefined);
      assert.equal(staged(game, 'food'), stagedFood);
      assert.equal(game.resources.water, 10);
    }
    assert.deepEqual(validateWorld(game), []);
  }
});

test('an explicit supply reward respects main capacity and declares only the package actually accepted', () => {
  for (const [foodStaged, waterStaged, expectedMagnitude] of [[0, 0, 12], [998, 999, 2], [1000, 1000, 0]]) {
    const input = createGame({ seed: 88, survivorCount: 1, zombieCount: 0 });
    input.resources.food = 80; input.resources.water = 80;
    input.stagedSupplies = [cache('food', foodStaged), cache('water', waterStaged)];
    const game = applyViewerInfluence(input, { id: 'capacity-reward', type: 'supply-drop', magnitude: 12 });
    const audit = game.audit.at(-1);
    assert.equal(game.resources.food, 80);
    assert.equal(game.resources.water, 80);
    assert.equal(audit.acceptedMagnitude, expectedMagnitude);
    assert.equal(available(game, 'food') - available(input, 'food'), expectedMagnitude);
    assert.equal(available(game, 'water') - available(input, 'water'), Math.floor(expectedMagnitude / 2));
    assert.equal(game.events.find(event => event.type === 'interaction')?.value, expectedMagnitude);
    if (expectedMagnitude === 0) assert.equal(audit.status, 'rejected');
    assert.deepEqual(validateWorld(game), []);
  }
});

test('validation rejects main supplies above physical or per-resource capacity', () => {
  for (const [kind, capacity] of Object.entries({ food: 80, water: 80, medicine: 40, ammo: 80, materials: 80, fuel: 80 })) {
    const game = createGame({ seed: 88, zombieCount: 0 });
    game.resources[kind] = capacity;
    assert.deepEqual(validateWorld(game), []);
    game.resources[kind] += .01;
    assert.ok(validateWorld(game).some(issue => issue.severity === 'error' && issue.code === 'resource-capacity-exceeded' && issue.message.startsWith(kind)));
  }
  for (const [level, invalidWater] of [[2, 112.2], [3, 120.8]]) {
    const game = boundary(2, level);
    game.resources.water = invalidWater;
    assert.ok(validateWorld(game).some(issue => issue.severity === 'error' && issue.code === 'resource-capacity-exceeded' && issue.message.startsWith('water')));
  }
});
