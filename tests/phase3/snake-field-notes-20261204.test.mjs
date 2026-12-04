import test from 'node:test';
import assert from 'node:assert/strict';
import {creatureFieldNote} from '../../public/snake-stream/field-notes.mjs';

const snapshot=(overrides={})=>Object.freeze({
  width:12,height:8,runToken:'seeded-run',movementStep:22,lifecycle:'running',
  snake:Object.freeze([{cell:40},{cell:39}].map(Object.freeze)),
  ai:Object.freeze({mode:'preserve-space'}),foodsCollected:3,
  hazards:Object.freeze([]),food:Object.freeze({cell:58}),dangerLevel:0,
  ...overrides,
});

test('field notes are factual, presentable and use public mode',()=>{
  const current=snapshot();
  const before=JSON.stringify(current);
  const note=creatureFieldNote(current);
  assert.deepEqual(note,{kind:'journey',title:'MAKING ROOM',
    detail:'Keeping a route through its own body.'});
  assert.equal(JSON.stringify(current),before,'no public snapshot mutation');
});

test('real close trap overrides harvest, even if a fruit is nearby',()=>{
  const current=snapshot({hazards:[{cell:41,active:true}],food:{cell:41}});
  assert.deepEqual(creatureFieldNote(current),{kind:'danger',title:'DANGER CLOSE',
    detail:'An active trap is within three steps of the serpent.'});
});

test('harvest copy requires observed same-run increase, not fabricated events',()=>{
  const previous=snapshot({movementStep:21,foodsCollected:2});
  assert.equal(creatureFieldNote(snapshot(),previous).title,'A FRESH HARVEST');
  assert.notEqual(creatureFieldNote(snapshot(),snapshot({runToken:'other',foodsCollected:2})).title,'A FRESH HARVEST');
  assert.notEqual(creatureFieldNote(snapshot(),snapshot({movementStep:23,foodsCollected:2})).title,'A FRESH HARVEST');
});

test('near-fruit, out-of-bounds and lifecycle failures fail closed',()=>{
  assert.equal(creatureFieldNote(snapshot({food:{cell:41}})).title,'HARVEST IN SIGHT');
  assert.equal(creatureFieldNote(snapshot({food:{cell:96}})).title,'MAKING ROOM');
  assert.equal(creatureFieldNote(snapshot({snake:[{cell:98}]})).title,'VIEW RECOVERING');
  assert.equal(creatureFieldNote(snapshot({lifecycle:'intermission'})).title,'BETWEEN ADVENTURES');
  assert.equal(creatureFieldNote(null).title,'AWAITING THE GARDEN');
});
