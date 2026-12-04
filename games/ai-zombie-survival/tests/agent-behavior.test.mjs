import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame } from '../dist/index.js';
import { observeSurvivor, observeZombie } from '../dist/perception.js';
import { chooseSurvivorAction } from '../dist/survival.js';

function proposal(game, survivor) {
  return chooseSurvivorAction(survivor, observeSurvivor(game, survivor), { tick: game.tick, home: game.safeHouse, safeHouseLevel: 1 });
}

test('discipline makes a survivor replenish ammunition earlier', () => {
  const game = createGame({ seed: 18, zombieCount: 0, survivorCount: 1 });
  const careful = game.survivors[0];
  careful.ammo = 6; careful.personality.discipline = 1;
  const impulsive = structuredClone(careful); impulsive.personality.discipline = 0;
  assert.equal(proposal(game, careful).kind, 'reload');
  assert.notEqual(proposal(game, impulsive).kind, 'reload');
});

test('bravery affects whether an outnumbered survivor fights or withdraws', () => {
  const game = createGame({ seed: 19, zombieCount: 2, survivorCount: 1 });
  const brave = game.survivors[0]; brave.x = 0; brave.y = 0; brave.personality.bravery = .95;
  for (const [i, zombie] of game.zombies.entries()) { zombie.x = 3 + i * .7; zombie.y = 0; }
  const cautious = structuredClone(brave); cautious.personality.bravery = .1;
  assert.equal(proposal(game, brave).kind, 'combat');
  assert.equal(proposal(game, cautious).kind, 'retreat');
});

test('a bonded medic physically treats a companion and the relationship changes', () => {
  let game = createGame({ seed: 20, zombieCount: 0, survivorCount: 2 });
  for (const civilian of game.civilians) civilian.state = 'safe';
  const medic = game.survivors[0], companion = game.survivors[1];
  medic.role = 'medic'; medic.x = 0; medic.y = 0; medic.rations.medicine = 2; medic.personality.empathy = 1;
  medic.relationships[0].bond = 90;
  companion.x = .4; companion.y = 0; companion.health = 25;
  for (let i = 0; i < 100; i++) game = stepGame(game, 1 / 30);
  assert.ok(game.events.some(event => event.type === 'assist' && event.actorId === medic.id && event.targetId === companion.id));
  assert.ok(game.survivors[1].health > 25);
  assert.ok(game.survivors[0].relationships[0].bond > 90);
});

test('nearby companions do not all claim the same visible civilian', () => {
  let game = createGame({ seed: 14, zombieCount: 0 });
  const civilian = game.civilians[0]; civilian.x = 4; civilian.y = 4; civilian.buildingId = null;
  for (const other of game.civilians.slice(1)) other.state = 'safe';
  for (let i = 0; i < 18; i++) game = stepGame(game, 1 / 30);
  const rescuers = game.survivors.filter(survivor => survivor.plan.kind === 'rescue' && survivor.plan.targetId === civilian.id);
  assert.equal(rescuers.length, 1);
  assert.ok(new Set(game.survivors.map(survivor => survivor.plan.kind)).size >= 2);
});

test('a solid building occludes a survivor from zombie vision', () => {
  const game = createGame({ seed: 31, zombieCount: 1, survivorCount: 1 });
  const building = game.buildings.find(candidate => candidate.kind !== 'safehouse');
  const survivor = game.survivors[0], zombie = game.zombies[0];
  survivor.x = building.x; survivor.y = building.y;
  zombie.x = building.x - building.w / 2 - 1; zombie.y = building.y; zombie.facing = 0;
  assert.equal(observeZombie(game, zombie), null);
});

test('noise produces a remembered search location rather than hidden live tracking', () => {
  let game = createGame({ seed: 32, zombieCount: 1, survivorCount: 1 });
  game.survivors[0].x = -45; game.survivors[0].y = -43;
  const zombie = game.zombies[0]; zombie.x = 20; zombie.y = 42; zombie.facing = 0;
  game.events.push({ id: ++game.eventSeq, time: 0, type: 'shot', x: 25, y: 42, actorId: game.survivors[0].id });
  game = stepGame(game, 1 / 30);
  assert.equal(game.zombies[0].memory.source, 'sound');
  assert.equal(game.zombies[0].memory.x, 25);
  assert.equal(game.zombies[0].memory.y, 42);
  assert.equal(game.zombies[0].targetId, null);
  const changed = structuredClone(game); changed.survivors[0].x = -48;
  const a = stepGame(game, 1 / 30), b = stepGame(changed, 1 / 30);
  assert.deepEqual(a.zombies[0], b.zombies[0]);
});

test('a remote unseen obstacle cannot redirect a survivor route before it is discovered', () => {
  const a = createGame({ seed: 74, zombieCount: 0, survivorCount: 1 });
  for (const civilian of a.civilians) civilian.state = 'safe';
  a.loot = [];
  const shelter = a.buildings.find(building => building.kind === 'safehouse');
  const unknown = { ...a.buildings[0], x: 20, y: 0, w: 8, h: 8 };
  a.buildings = [shelter, unknown];
  const survivor = a.survivors[0]; survivor.x = 45; survivor.y = 0; survivor.ammo = 0;
  survivor.memory.homeResources = { ...a.resources }; survivor.memory.homeObservedTick = 0;
  const b = structuredClone(a); b.buildings[1].y = 25;
  const left = stepGame(a, 1 / 30).survivors[0], right = stepGame(b, 1 / 30).survivors[0];
  assert.equal(left.x, right.x);
  assert.equal(left.y, right.y);
});

test('an unarmed scavenger searches an observed police station before fetching surplus fuel', () => {
  const game = createGame({ seed: 75, zombieCount: 0, survivorCount: 1 });
  const survivor = game.survivors[0]; survivor.role = 'scavenger'; survivor.ammo = 0;
  survivor.x = 0; survivor.y = 0;
  survivor.memory.homeResources = { food: 80, water: 80, medicine: 20, ammo: 0, materials: 80, fuel: 70 };
  survivor.memory.loot = [{ id: 'surplus-fuel', kind: 'fuel', amount: 10, x: 3, y: 0, buildingId: 'fuel-store', lastSeenTick: 0 }];
  survivor.memory.buildings = [{ id: 'observed-police', kind: 'police', x: 12, y: 0, lastSeenTick: 0, searched: false }];
  const observation = { tick: 0, enemies: [], allies: [], civilians: [], loot: [], barricades: [], home: true };
  const selected = chooseSurvivorAction(survivor, observation, { tick: 0, home: game.safeHouse, safeHouseLevel: 1 });
  assert.equal(selected.targetId, 'observed-police');
  assert.equal(selected.kind, 'explore');
});

test('a disciplined scout does not start a loud fight with an unaware distant infected', () => {
  const game = createGame({ seed: 76, zombieCount: 1, survivorCount: 1 });
  const scout = game.survivors[0]; scout.x = 0; scout.y = 0; scout.role = 'scout'; scout.personality.discipline = 1; scout.personality.bravery = .55;
  game.zombies[0].x = 6; game.zombies[0].y = 0; game.zombies[0].action = 'wander'; game.zombies[0].facing = 0;
  const quietChoice = proposal(game, scout);
  assert.notEqual(quietChoice.action, 'attack');
  assert.notEqual(quietChoice.action, 'aim');
  const reckless = structuredClone(scout); reckless.personality.discipline = .1; reckless.personality.bravery = .98;
  assert.equal(proposal(game, reckless).action, 'attack');
});
