import test from 'node:test';import assert from 'node:assert/strict';
import {frustumPlanes,visibleWorldChunk,completeWorldChunks} from '../web/world-visibility.js';
test('world culling retains intersecting bounds and rejects wholly off-screen geometry',()=>{
 const p=frustumPlanes([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
 assert.equal(visibleWorldChunk({x:0,y:0,z:0,radius:.2},p),true);
 assert.equal(visibleWorldChunk({x:1.3,y:0,z:0,radius:.4},p),true);
 assert.equal(visibleWorldChunk({x:2,y:0,z:0,radius:.4},p),false);
 assert.equal(visibleWorldChunk({x:NaN,y:0,z:0,radius:1},p),true);
});
test('chunking preserves every ungrouped floor and street vertex exactly once',()=>{
 const chunks=completeWorldChunks([{start:12,count:6,bounds:{}},{start:30,count:9,bounds:{}}],45);
 assert.deepEqual(chunks.map(c=>[c.start,c.count]),[[0,12],[12,6],[18,12],[30,9],[39,6]]);
 assert.equal(chunks.reduce((n,c)=>n+c.count,0),45);
});
