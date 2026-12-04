import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame } from '../dist/index.js';

function resourceTotal(game, kind) {
  return game.resources[kind]
    + game.loot.filter(loot => loot.kind === kind).reduce((sum, loot) => sum + loot.amount, 0)
    + (game.stagedSupplies ?? []).filter(cache => cache.kind === kind).reduce((sum, cache) => sum + cache.amount, 0)
    + game.survivors.reduce((sum, survivor) => sum + (survivor.carryingKind === kind ? survivor.carrying : 0) + (survivor.rations[kind] ?? 0), 0);
}

test('critic seed 473: a full shelter stages the carried surplus, conserves it, and frees the carrier for useful work', () => {
  let game = createGame({ seed: 473, survivorCount: 1, zombieCount: 0 });
  game.resources.materials = 80;
  Object.assign(game.survivors[0], { carryingKind: 'materials', carrying: 6 });
  const before = resourceTotal(game, 'materials');
  game = stepGame(game, 1 / 30);
  assert.equal(game.survivors[0].carrying, 0);
  assert.equal(game.resources.materials, 80);
  assert.equal(game.stagedSupplies.find(cache => cache.kind === 'materials').amount, 6);
  assert.equal(resourceTotal(game, 'materials'), before);
  let lastEvent = 0, useful = 0, stationaryReturnTicks = 0, longestStationaryReturn = 0;
  for (let i = 0; i < 30 * 300; i++) {
    game = stepGame(game, 1 / 30);
    for (const event of game.events) if (event.id > lastEvent && ['loot', 'deposit', 'rescue'].includes(event.type)) useful++;
    lastEvent = game.eventSeq;
    const survivor = game.survivors[0];
    stationaryReturnTicks = survivor.plan.kind === 'return' && survivor.carrying > 0 && Math.hypot(survivor.x, survivor.y) < 3.6 ? stationaryReturnTicks + 1 : 0;
    longestStationaryReturn = Math.max(longestStationaryReturn, stationaryReturnTicks);
  }
  assert.ok(useful > 0, 'carrier must resume searching, deliveries or rescue after staging');
  assert.ok(longestStationaryReturn < 90, 'full storage must not trap the carrier in a return loop');
});

for (const available of [0, .2, .8, 1]) {
  test(`critic seed 842: ${available} stored water uses the same whole-ration rule for planning and drinking`, () => {
    let game = createGame({ seed: 842, survivorCount: 1, zombieCount: 0 });
    game.resources.water = available;
    Object.assign(game.survivors[0], { hunger: 10, thirst: 99, x: 0, y: 0 });
    Object.assign(game.civilians[0], { state: 'safe', buildingId: 'safehouse', x: 0, y: 1 });
    game = stepGame(game, 1 / 30);
    if (available < 1) assert.notEqual(game.survivors[0].action, 'drink');
    else assert.equal(game.survivors[0].action, 'drink');
    let impossibleTicks = 0, longestImpossible = 0, lastEvent = 0, drinks = 0;
    for (let i = 0; i < 30 * 60; i++) {
      game = stepGame(game, 1 / 30);
      const survivor = game.survivors[0];
      const accessible = survivor.rations.water + (survivor.carryingKind === 'water' ? survivor.carrying : 0)
        + (Math.hypot(survivor.x, survivor.y) < 5.2 ? game.resources.water + (game.stagedSupplies ?? []).filter(cache => cache.kind === 'water').reduce((sum, cache) => sum + cache.amount, 0) : 0);
      impossibleTicks = survivor.action === 'drink' && accessible < 1 ? impossibleTicks + 1 : 0;
      longestImpossible = Math.max(longestImpossible, impossibleTicks);
      for (const event of game.events) if (event.id > lastEvent && event.type === 'drink') drinks++;
      lastEvent = game.eventSeq;
    }
    assert.ok(longestImpossible < 60, 'an unavailable ration must invalidate the drink plan promptly');
    assert.ok(drinks > 0, 'the thirsty survivor must obtain and consume real available water');
  });
}

test('two concurrent claimants cannot consume the same last ration or repeat a failed drink forever', () => {
  let game = createGame({ seed: 842, survivorCount: 2, zombieCount: 0 });
  game.resources.water = 1;
  for (const survivor of game.survivors) Object.assign(survivor, { thirst: 99, x: 0, y: 0 });
  for (let i = 0; i < 120; i++) game = stepGame(game, 1 / 30);
  assert.equal(game.events.filter(event => event.type === 'drink').length, 1);
  assert.equal(game.resources.water, 0);
  const waiting = game.survivors.find(survivor => survivor.thirst > 90);
  assert.ok(waiting);
  assert.notEqual(waiting.action, 'drink');
  assert.ok(Math.hypot(waiting.x, waiting.y) > .2);
});

test('a whole drink can combine real fractional water in storage and the visible shelter cache', () => {
  let game = createGame({ seed: 843, survivorCount: 1, zombieCount: 0 });
  game.resources.water = .4;
  game.stagedSupplies.push({ id: 'staged-water', kind: 'water', amount: .6, x: 0, y: 2.4 });
  Object.assign(game.survivors[0], { thirst: 99, x: 0, y: 0 });
  const before = resourceTotal(game, 'water');
  for (let i = 0; i < 40; i++) game = stepGame(game, 1 / 30);
  assert.equal(game.events.filter(event => event.type === 'drink').length, 1);
  assert.ok(Math.abs(resourceTotal(game, 'water') - (before - 1)) < 1e-8);
  assert.equal(game.resources.water, 0);
  assert.equal(game.stagedSupplies[0].amount, 0);
});

test('staged ammunition is physically transferred to an empty magazine without duplication', () => {
  let game = createGame({ seed: 844, survivorCount: 1, zombieCount: 0 });
  game.resources.ammo = 0;
  game.stagedSupplies.push({ id: 'staged-ammo', kind: 'ammo', amount: 9, x: -1.4, y: 3.2 });
  Object.assign(game.survivors[0], { ammo: 0, x: 0, y: 0 });
  for (let i = 0; i < 90; i++) game = stepGame(game, 1 / 30);
  assert.equal(game.survivors[0].ammo, 9);
  assert.equal(game.stagedSupplies[0].amount, 0);
  assert.equal(game.resources.ammo, 0);
});

test('an engineer pays for repairs from staged materials when the cabinet is empty', () => {
  let game = createGame({ seed: 845, survivorCount: 1, zombieCount: 0 });
  game.resources.materials = 0;
  game.stagedSupplies.push({ id: 'staged-materials', kind: 'materials', amount: 6, x: 0, y: 3.2 });
  game.barricades[0].hp = 40;
  const survivor = game.survivors[0];
  Object.assign(survivor, { role: 'engineer', x: 6.6, y: 0 });
  survivor.memory.homeResources = { ...game.resources };
  survivor.memory.homeStagedResources = { food: 0, water: 0, medicine: 0, ammo: 0, materials: 6, fuel: 0 };
  for (let i = 0; i < 60; i++) game = stepGame(game, 1 / 30);
  assert.ok(game.barricades[0].hp > 40);
  assert.ok(game.stagedSupplies[0].amount < 6);
  assert.ok(Math.abs((game.barricades[0].hp - 40) * .1 - (6 - game.stagedSupplies[0].amount)) < 1e-8);
});

test('ordinary seed 177 can saturate supplies without repeating a full-pack return loop', () => {
  let game = createGame({ seed: 177, survivorCount: 6, zombieCount: 0 });
  const consecutive = new Map();
  let longest = 0, staged = 0, deliveries = 0, lastEvent = 0;
  for (let i = 0; i < 30 * 900; i++) {
    game = stepGame(game, 1 / 30);
    for (const survivor of game.survivors) {
      const stalled = survivor.alive && survivor.plan.kind === 'return' && survivor.carrying > 0 && Math.hypot(survivor.x, survivor.y) < 3.6;
      const ticks = stalled ? (consecutive.get(survivor.id) ?? 0) + 1 : 0;
      consecutive.set(survivor.id, ticks); longest = Math.max(longest, ticks);
    }
    for (const event of game.events) if (event.id > lastEvent) {
      if (event.type === 'supply-staged') staged++;
      if (event.type === 'deposit') deliveries++;
    }
    lastEvent = game.eventSeq;
  }
  assert.ok(staged > 0, 'ordinary play must exercise overflow staging');
  assert.ok(deliveries > 0);
  assert.ok(longest < 90, `full-pack return stalled for ${longest / 30}s`);
  assert.ok(game.stagedSupplies.length <= 6);
});
