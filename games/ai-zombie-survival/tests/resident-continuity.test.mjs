import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, stepGame } from '../dist/index.js';

test('rescued residents leave the arrival lane on foot and retain their identities', () => {
  let game = createGame({ seed: 2026, zombieCount: 0, survivorCount: 1 });
  const identities = game.civilians.map(({ id, name, health }) => ({ id, name, health }));
  for (const [i, civilian] of game.civilians.entries()) {
    civilian.state = 'safe'; civilian.escortId = null; civilian.buildingId = 'safehouse';
    civilian.x = 2.7; civilian.y = i * .15;
  }
  for (let tick = 0; tick < 210; tick++) {
    const previous = game;
    game = stepGame(game, 1 / 30);
    for (const [i, civilian] of game.civilians.entries()) {
      assert.ok(Math.hypot(civilian.x - previous.civilians[i].x, civilian.y - previous.civilians[i].y) <= 1.05 / 30 + 1e-8, 'residents must not teleport to their places');
      assert.equal(civilian.state, 'safe');
      assert.equal(civilian.id, identities[i].id);
      assert.equal(civilian.name, identities[i].name);
    }
  }
  assert.equal(game.score.rescued, 0, 'remaining at home must not award another rescue');
  for (let i = 0; i < game.civilians.length; i++) for (let j = i + 1; j < game.civilians.length; j++) {
    assert.ok(Math.hypot(game.civilians[i].x - game.civilians[j].x, game.civilians[i].y - game.civilians[j].y) > 1, 'residents need separate physical space');
  }
  const saved = structuredClone(game);
  for (let tick = 0; tick < 60; tick++) game = stepGame(game, 1 / 30);
  for (let tick = 0; tick < 60; tick++) {
    const next = stepGame(saved, 1 / 30);
    Object.assign(saved, next);
  }
  assert.deepEqual(game, saved, 'resident continuity must survive saved-world replay');
});
