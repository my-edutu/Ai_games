import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../dist/index.js';
import {mapObservations} from '../web/tactical-map.js';
test('journal cannot reveal a remote enemy movement that its survivor has never observed',()=>{
 const game=createGame({seed:2026,zombieCount:20});const survivor=game.survivors[0];
 const a=mapObservations(game,survivor.id);game.zombies[0].x=3;game.zombies[0].y=4;
 assert.deepEqual(mapObservations(game,survivor.id),a);assert.equal(a.threats.length,0);
});
test('journal retains last seen threat coordinates, then removes stale observations',()=>{
 const game=createGame({seed:2026,zombieCount:1});const s=game.survivors[0];
 s.memory.threats.push({id:game.zombies[0].id,x:9,y:11,lastSeenTick:10});game.tick=40;game.zombies[0].x=25;
 assert.equal(mapObservations(game,s.id).threats[0].x,9);game.tick=311;assert.equal(mapObservations(game,s.id).threats.length,0);
});
