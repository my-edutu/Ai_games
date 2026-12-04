import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame } from '../dist/index.js';

function advance(game, ticks) {
  for (let i = 0; i < ticks; i++) game = stepGame(game, 1 / 30);
  return game;
}
function quiet(seed = 44, count = 1) {
  const game = createGame({ seed, zombieCount: 0, survivorCount: count });
  for (const civilian of game.civilians) civilian.state = 'safe';
  return game;
}

test('an empty survivor reloads from shelter storage without creating ammunition', () => {
  let game = quiet();
  game.survivors[0].x = 0;
  game.survivors[0].y = 0;
  game.survivors[0].ammo = 0;
  game.resources.ammo = 17;
  game = advance(game, 100);
  assert.ok(game.survivors[0].ammo > 0, 'empty magazine must be physically replenished');
  assert.equal(game.survivors[0].ammo + game.resources.ammo, 17);
  assert.ok(game.events.some(event => event.type === 'reload'));
});

test('scout finds and enters nearby buildings, then physically delivers searched supplies', () => {
  let game = quiet(44);
  game.survivors[0].role = 'scout';
  const original = game.loot.reduce((sum, loot) => sum + loot.amount, 0);
  for (let i = 0; i < 30 * 43 && !game.events.some(event => event.type === 'deposit'); i++) {
    game = stepGame(game, 1 / 30);
  }
  assert.ok(game.loot.reduce((sum, loot) => sum + loot.amount, 0) < original, 'scout must search inside a building');
  assert.ok(game.events.some(event => event.type === 'deposit'), 'scout must return supplies to actual shelter');
});

test('food and water deprivation creates measurable physiological consequences', () => {
  let game = quiet(77);
  game.resources.food = game.resources.water = 0;
  for (const loot of game.loot) loot.amount = 0;
  game = advance(game, 30 * 43);
  const survivor = game.survivors[0];
  assert.ok(survivor.hunger > 30);
  assert.ok(survivor.thirst > 40);
  assert.ok(survivor.fatigue > 0);
  assert.ok(survivor.stamina < 95 || survivor.health < 100, 'scarcity must change physical capacity');
});

test('distant hidden resources and civilians cannot change a survivor decision', () => {
  const a = quiet(55);
  const b = structuredClone(a);
  const far = b.loot.find(loot => Math.hypot(loot.x, loot.y) > 35);
  far.amount = 999;
  far.kind = 'medicine';
  b.civilians[0].state = 'trapped';
  b.civilians[0].x = 51;
  b.civilians[0].y = 45;
  const afterA = advance(a, 30);
  const afterB = advance(b, 30);
  const left = afterA.survivors[0], right = afterB.survivors[0];
  assert.ok(left.memory, 'survivors need retained observation state');
  for (const key of ['x', 'y', 'goal', 'intent', 'action', 'targetX', 'targetY', 'memory', 'plan']) {
    assert.deepEqual(left[key], right[key], key);
  }
});

test('an unaware distant zombie does not pursue the hidden nearest survivor', () => {
  const a = createGame({ seed: 21, zombieCount: 1, survivorCount: 1 });
  for (const civilian of a.civilians) civilian.state = 'safe';
  a.zombies[0].x = 45;
  a.zombies[0].y = 40;
  a.survivors[0].x = -45;
  a.survivors[0].y = -40;
  const b = structuredClone(a);
  b.survivors[0].x = -40;
  b.survivors[0].y = 43;
  const za = advance(a, 30).zombies[0], zb = advance(b, 30).zombies[0];
  assert.equal(za.targetId, null);
  assert.equal(zb.targetId, null);
  assert.equal(za.action, 'wander');
  assert.equal(za.x, zb.x);
  assert.equal(za.y, zb.y);
});

test('defeat continues the same depleted damaged world after a declared intermission', () => {
  let game = quiet(66, 2);
  game.loot[0].amount = 0;
  game.barricades[0].hp = 0;
  const formerIds = game.survivors.map(survivor => survivor.id);
  for (const survivor of game.survivors) { survivor.alive = false; survivor.health = 0; survivor.action = 'dead'; }
  const geography = structuredClone(game.buildings.map(({ roofVisible, ...building }) => building));
  game = advance(game, 30 * 13);
  assert.equal(game.status, 'running');
  assert.equal(game.session.run, 2);
  assert.ok(game.tick >= 390);
  assert.ok(game.time.elapsed >= 12.9);
  assert.equal(game.loot[0].amount, 0);
  assert.equal(game.barricades[0].hp, 0);
  assert.deepEqual(game.buildings.map(({ roofVisible, ...building }) => building), geography);
  assert.ok(game.survivors.some(survivor => formerIds.includes(survivor.id) && !survivor.alive));
  assert.ok(game.survivors.some(survivor => !formerIds.includes(survivor.id) && survivor.alive));
  assert.equal(game.session.history.length, 1);
  assert.ok(game.events.some(event => event.type === 'successor-arrival'));
});

test('a horde is recorded as survived only after its living members are cleared', () => {
  let game = quiet(88);
  for (let i = 0; i < 4; i++) game.events.push({ id: ++game.eventSeq, time: 0, type: 'shot', x: 47, y: 0 });
  game = stepGame(game, 1 / 30);
  assert.ok(game.zombies.some(zombie => zombie.id.startsWith('z-wave-1-')));
  assert.equal(game.score.hordesSurvived, 0);
  for (const zombie of game.zombies) zombie.health = 0;
  game = stepGame(game, 1 / 30);
  assert.equal(game.score.hordesSurvived, 1);
});

test('ten quiet minutes never manufacture clock-triggered reinforcements', () => {
  let game = quiet(91);
  for (let i = 0; i < 30 * 600; i++) game = stepGame(game, 1 / 30);
  assert.equal(game.zombies.length, 0);
  assert.equal(game.events.some(event => event.type === 'horde'), false);
  assert.equal(game.migration.remaining, 128);
});

test('boundary gunfire attracts a finite group to the heard location and obeys a cooldown', () => {
  let game = quiet(92);
  game.survivors[0].x = -45; game.survivors[0].y = -40;
  for (let i = 0; i < 5; i++) game.events.push({ id: ++game.eventSeq, time: 0, type: 'shot', x: 47, y: 16 });
  game = stepGame(game, 1 / 30);
  const migrants = game.zombies;
  assert.ok(migrants.length > 0 && migrants.length <= 10);
  assert.equal(game.migration.remaining, 128 - migrants.length);
  assert.ok(migrants.every(zombie => zombie.targetId === null && zombie.memory?.source === 'sound' && zombie.memory.x === 47 && zombie.memory.y === 16));
  const before = game.zombies.length;
  for (let i = 0; i < 5; i++) game.events.push({ id: ++game.eventSeq, time: game.time.elapsed, type: 'shot', x: 47, y: 16 });
  game = advance(game, 180);
  assert.equal(game.zombies.length, before);
});

test('an exhausted exterior population cannot replenish itself after another loud burst', () => {
  let game = quiet(93);
  game.migration.remaining = 2; game.migration.arrivals = 126;
  for (let i = 0; i < 5; i++) game.events.push({ id: ++game.eventSeq, time: 0, type: 'shot', x: 47, y: 0 });
  game = stepGame(game, 1 / 30);
  assert.equal(game.zombies.length, 2);
  assert.equal(game.migration.remaining, 0);
  game.tick = game.migration.nextEligibleTick;
  game.time.elapsed = game.tick / 30;
  for (let i = 0; i < 5; i++) game.events.push({ id: ++game.eventSeq, time: game.time.elapsed, type: 'shot', x: 47, y: 0 });
  game = stepGame(game, 1 / 30);
  assert.equal(game.zombies.length, 2);
  assert.equal(game.migration.arrivals, 128);
});

test('the initial outbreak occupies the district rather than surrounding the shelter in a tight crowd', () => {
  const game = createGame({ seed: 2026, zombieCount: 180 });
  assert.ok(game.zombies.filter(zombie => Math.hypot(zombie.x, zombie.y) < 20).length < 20);
  assert.ok(game.zombies.some(zombie => Math.hypot(zombie.x, zombie.y) > 45));
  assert.ok(game.zombies.every(zombie => Math.abs(zombie.x) <= 58 && Math.abs(zombie.y) <= 54));
});
