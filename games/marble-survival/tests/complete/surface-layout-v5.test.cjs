'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const geometry=require('../../public/complete-runtime/arena-geometry.js');
test('visible sloping deck contains exactly the physical support area around cut-through wells',()=>{
  const arena={width:24000,height:96000,hazards:[{id:'well',kind:'pit',x:4000,y:43000,width:4000,height:3000}],ramps:[]};
  const surface={id:'deck',x:0,y:24000,width:24000,height:24000,baseElevation:2400,slopeXPermille:0,slopeYPermille:100};
  const tiles=geometry.surfaceLayout(arena,surface);
  assert.equal(tiles.reduce((sum,t)=>sum+t.width*t.height,0),surface.width*surface.height-12000000);
  assert.ok(tiles.every(t=>!(t.x<8000&&t.x+t.width>4000&&t.y<46000&&t.y+t.height>43000)),'no visible floor crosses a well');
  for(const t of tiles){assert.equal(t.baseElevation,2400+(t.y-24000)*.1);assert.equal(t.slopeYPermille,100);assert.equal(t.id,'deck');}
});
