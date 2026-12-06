'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {loadThreePresentation,arenaFixture,graphStats}=require('./helpers/marble-three.cjs');
function indexControls(indexer,eq){
 const a={position:{size:3,values:[0,0,0,1,0,0,0,0,0,-0,0,0,0,0,0]},normal:{size:3,values:[0,1,0,0,1,0,0,1,0,0,1,0,1,0,0]},uv:{size:2,values:[0,0,1,0,0,0,0,0,0,0]}};
 const r=indexer(a);eq(r.uniqueVertices,4);eq(r.index.join(','),'0,1,0,2,3');
 for(const [name,v] of Object.entries(a)){
  const expanded=new Float32Array(r.index.flatMap(i=>Array.from(r.attributes[name].values.slice(i*v.size,(i+1)*v.size))));
  eq(new Uint32Array(expanded.buffer).join(','),new Uint32Array(new Float32Array(v.values).buffer).join(','));
 }
}
test('exact indexing preserves attribute tuples and normal/UV seams including signed zero',async()=>{
 const {environment}=await loadThreePresentation();indexControls(environment.exactVertexIndex,assert.equal);
});
test('real coastal venue retains triangle count and reduces unique vertex tuples',async()=>{
 const {environment,art}=await loadThreePresentation();const venue=environment.buildCoastalVenue(arenaFixture(),null,art);
 let before=0,after=0;venue.traverse(m=>{const e=m.geometry?.userData.indexEvidence;if(!e)return;before+=e.inputVertices;after+=e.uniqueVertices;assert.equal(m.geometry.index.count,e.inputVertices);});
 assert.ok(before>0);assert.ok(after<before);assert.ok(graphStats(venue).triangles<=80000);console.log('Venue vertex tuples:',before,'->',after);venue.userData.disposeVenue();
});
