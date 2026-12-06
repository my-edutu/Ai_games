'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {loadThreePresentation}=require('./helpers/marble-three.cjs');
function cameraControls(f,clear,eq){
 const arena={width:10000,height:42000,obstacles:[{x:7820,y:0,width:180,height:9240,baseElevation:443,collisionHeight:900,slopeYPermille:150}],surfaces:[{x:2000,y:0,width:6000,height:9240,baseElevation:173,slopeYPermille:150,active:true}]};
 // Reconstructed from the original Indigo coordinates; this is not a full native replay.
 const center=[1.367,.630,-19.818],old=[center[0]+Math.sin(.61)*2.55,center[1]+.74,center[2]+Math.cos(.61)*2.55];
 eq(clear(arena,center,old),false);
 const next=f(arena,center,16/9,0,-1);
 eq(next.clearance,'course-clear');eq(next.rig!==0,true);eq(clear(arena,center,next.position),true);
 const again=f(arena,center,16/9,.02,next.rig);eq(again.rig,next.rig);
 eq(clear({...arena,obstacles:[]},center,old),true);
 const block={...arena,obstacles:[{x:0,y:0,width:10000,height:42000,baseElevation:-2000,collisionHeight:20000}]};
 eq(f(block,center,16/9).clearance,'unresolved');
}
test('champion result clearance avoids the reconstructed Indigo rail obstruction and retains a clear orbit',async()=>{
 const {director}=await loadThreePresentation();cameraControls(director.chooseChampionView,director.championViewClear,assert.equal);
});
