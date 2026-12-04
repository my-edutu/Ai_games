import test from 'node:test';
import assert from 'node:assert/strict';
import {buildActorMesh,ACTOR_BONES,ACTOR_BONE_COUNT,ACTOR_WEAPON_BIND} from '../web/actor-mesh.js';
import {ACTOR_POSES,actorPoseCode,createActorMotionState,advanceActorMotion,writeActorSkeleton,transformActorPoint} from '../web/actor-skeleton.js';
import {selectActorLods,createRetainedActors,actorGroundHeight,actorInView,extractActorFrustum} from '../web/retained-actors.js';

const actor=(extra={})=>({id:'s-0',x:0,y:0,facing:0,alive:true,health:100,role:'leader',action:'move',...extra});
test('indexed original actor meshes retain adult proportions, finite normals and bounded LOD cost',()=>{
  for(const infected of [false,true]){
    const meshes=['near','mid','far'].map(lod=>buildActorMesh({lod,infected}));
    assert.ok(meshes[0].triangles<2600&&meshes[1].triangles<1100&&meshes[2].triangles<280);
    assert.ok(meshes[2].triangles<meshes[0].triangles*.15);
    for(const mesh of meshes){
      assert.ok(mesh.data.every(Number.isFinite));assert.ok(mesh.indices.every(i=>i<mesh.vertexCount));
      let minY=Infinity,maxY=-Infinity,headMin=Infinity,headMax=-Infinity;
      for(let i=0;i<mesh.data.length;i+=13){
        minY=Math.min(minY,mesh.data[i+1]);maxY=Math.max(maxY,mesh.data[i+1]);
        const length=Math.hypot(mesh.data[i+3],mesh.data[i+4],mesh.data[i+5]);
        assert.ok(length>.99&&length<1.01,'nonzero unit normal');
        assert.ok(mesh.data[i+9]>=0&&mesh.data[i+9]<ACTOR_BONE_COUNT);
        assert.ok(mesh.data[i+10]>=0&&mesh.data[i+10]<ACTOR_BONE_COUNT);
        assert.ok(mesh.data[i+11]>=0&&mesh.data[i+11]<=1);
        if(mesh.data[i+9]===ACTOR_BONES.head){headMin=Math.min(headMin,mesh.data[i+1]);headMax=Math.max(headMax,mesh.data[i+1]);}
      }
      assert.ok(maxY-minY>1.80&&maxY-minY<1.90);
      assert.ok((maxY-minY)/(headMax-headMin)>6.8,'adult head-to-body ratio');
    }
  }
});

test('walking phase follows actual distance independent of display sample count and stops with the entity',()=>{
  const e=actor(),a=createActorMotionState(e),b=createActorMotionState(e);
  for(let i=1;i<=30;i++)advanceActorMotion(a,actor({x:i/30}),i/30,1/30);
  for(let i=1;i<=10;i++)advanceActorMotion(b,actor({x:i/10}),i/10,1/10);
  assert.ok(Math.abs(a.phase-b.phase)<1e-5);
  const phase=a.phase;
  for(let i=31;i<=60;i++)advanceActorMotion(a,actor({x:1}),i/30,1/30);
  assert.equal(a.phase,phase);assert.ok(a.movement<.01);
  const other=createActorMotionState(actor({id:'s-1'}));assert.notEqual(other.phase,a.identityPhase);
});

test('all survival actions map to coherent pose lanes; rollback resets stale travel state',()=>{
  const expectations={rest:'rest',eat:'eat',drink:'drink',assist:'assist',heal:'assist',repair:'work',scavenge:'work',attack:'combat',aim:'combat'};
  for(const [action,pose] of Object.entries(expectations))assert.equal(actorPoseCode(actor({action})),ACTOR_POSES[pose]);
  assert.equal(actorPoseCode(actor({alive:false})),ACTOR_POSES.dead);
  const state=createActorMotionState(actor(),10);
  advanceActorMotion(state,actor({x:20}),9,.016);
  assert.equal(state.teleports,1);assert.equal(state.phase,state.identityPhase);assert.equal(state.movement,0);
});

test('support-foot soles stay near the ground and swing feet lift under the articulated skeleton',()=>{
  const entity=actor({facing:Math.PI*.5}),state=createActorMotionState(entity);
  const heights=[];
  for(let i=1;i<=90;i++){
    const moving=actor({y:i*.035,facing:Math.PI*.5});
    advanceActorMotion(state,moving,i/60,1/60);
    const palette=new Float32Array(ACTOR_BONE_COUNT*12);
    writeActorSkeleton(palette,0,state,moving,i/60,false);
    assert.ok(palette.every(Number.isFinite));
    const sole=transformActorPoint([-.127,.025,.04],palette,ACTOR_BONES.leftFoot);
    heights.push(sole[1]);
    assert.ok(sole[1]>-.015&&sole[1]<.19,'sole avoids deep ground penetration and hovering');
    if(!state.feet[0].swinging)assert.ok(sole[1]<.052,'stance sole stays grounded');
  }
  assert.ok(Math.max(...heights)>.09,'swing foot visibly clears the ground');
});

test('LOD selection preserves close survivors and visible threats without mutating input order',()=>{
  const entries=Array.from({length:90},(_,i)=>({entity:actor({id:'z-'+i,x:Math.cos(i)*20,y:Math.sin(i)*20,health:54,archetype:'shambler'}),infected:true}));
  entries.push({entity:actor(),infected:false});
  const before=JSON.stringify(entries),result=selectActorLods(entries,{maxNear:2,maxMid:6});
  assert.equal(JSON.stringify(entries),before);assert.equal(result.length,91);
  assert.equal(result[0].entity.id,'s-0');assert.equal(result[0].lod,'near');
  assert.ok(result.filter(e=>e.lod==='near').length<=2);assert.ok(result.filter(e=>e.lod==='mid').length<=6);
});
test('foot contacts use the retained courtyard, road and sidewalk surface heights',()=>{
  const game={buildings:[{x:0,y:0,w:10,h:8,kind:'safehouse',roofVisible:true}]};
  assert.equal(actorGroundHeight(actor(),game),.087);
  assert.equal(actorGroundHeight(actor({x:20,y:-8}),game),.035);
  assert.equal(actorGroundHeight(actor({x:30,y:-12.2}),game),.145);
  assert.equal(actorGroundHeight(actor({x:30,y:15}),game),.008);
});

test('support feet retain their world anchors through travel and a stop',()=>{
  const entity=actor({facing:Math.PI*.5}),state=createActorMotionState(entity),palette=new Float32Array(192);
  let checked=0;
  for(let i=1;i<=180;i++){
    const time=i/60,z=Math.min(time,1.5)*1.8;
    advanceActorMotion(state,actor({y:z,facing:Math.PI*.5}),time,1/60);
    writeActorSkeleton(palette,0,state,actor({y:z,facing:Math.PI*.5}),time,false);
    for(const [index,sign] of [[0,-1],[1,1]]){
      const foot=state.feet[index];
      if(foot.swinging)continue;
      const p=transformActorPoint([sign*.127,.105,.006],palette,sign<0?ACTOR_BONES.leftFoot:ACTOR_BONES.rightFoot);
      assert.ok(Math.hypot(p[0]-foot.x,p[2]+z-foot.z)<.015,'support ankle stays at its exact planted world position');
      checked++;
    }
  }
  assert.ok(checked>100);
  const anchors=state.feet.map(f=>[f.x,f.z]);
  for(let i=181;i<=240;i++)advanceActorMotion(state,actor({y:2.7,facing:Math.PI*.5}),i/60,1/60);
  assert.deepEqual(state.feet.map(f=>[f.x,f.z]),anchors,'stationary feet do not scissor after settling');
});
test('coarse software-render frames do not leave a support foot behind and collapse the pelvis',()=>{
  const state=createActorMotionState(actor({facing:Math.PI*.5})),palette=new Float32Array(192);
  for(let i=1;i<=30;i++){
    const time=i*4/30,entity=actor({y:time*2.65,facing:Math.PI*.5});
    advanceActorMotion(state,entity,time,4/30);
    writeActorSkeleton(palette,0,state,entity,time);
    const pelvis=transformActorPoint([0,.91,0],palette,ACTOR_BONES.pelvis);
    assert.ok(pelvis[1]>.69,`walking pelvis cannot collapse to ${pelvis[1]}`);
    for(const foot of state.feet)assert.ok(Math.hypot(foot.x-entity.x,foot.z-entity.y)<.58,'support reach remains anatomically bounded across skipped display frames');
  }
});

test('camera culling retains intersecting silhouettes and removes actors wholly behind the view',()=>{
  const f=1/Math.tan(Math.PI/6),near=.1,far=80;
  const vp=[f,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0];
  const planes=extractActorFrustum(vp);
  assert.equal(actorInView(actor({x:0,y:-5}),planes),true);
  assert.equal(actorInView(actor({x:3.4,y:-5}),planes),true,'partially visible extended silhouette is preserved');
  assert.equal(actorInView(actor({x:9,y:-5}),planes),false);
  assert.equal(actorInView(actor({x:0,y:5}),planes),false);
});
test('turning a paused camera updates visibility while authority and hidden actor motion state remain intact',()=>{
  const gl=mockGL(),renderer=createRetainedActors(gl,{maxActors:40,software:true});
  const f=1/Math.tan(Math.PI/6),vp=[f,0,0,0,0,f,0,0,0,0,-1.0025,-1,0,0,-.2,0];
  const game={tick:0,time:{elapsed:0},survivors:[actor({id:'s-front',y:-5}),actor({id:'s-back',y:5})],civilians:[],zombies:[],buildings:[]};
  const before=JSON.stringify(game);
  renderer.update(game,{vp});
  assert.equal(renderer.snapshot().actorInstances,1);assert.equal(renderer.snapshot().actorFrustumCulled,1);
  assert.ok(renderer.attachment('s-front'));assert.equal(renderer.attachment('s-back'),null);
  const reversed=[...vp];for(const i of [0,2,3,8,10,11])reversed[i]*=-1;
  renderer.update(game,{vp:reversed});
  assert.ok(renderer.attachment('s-back'));assert.equal(renderer.attachment('s-front'),null);
  assert.equal(renderer.snapshot().actorMotionStates,2);assert.equal(JSON.stringify(game),before);
  renderer.dispose();
});

test('combat support hand reaches the fore-end and muzzle attachment uses the uploaded weapon bone',()=>{
  const gl=mockGL(),renderer=createRetainedActors(gl,{maxActors:40,software:true});
  const entity=actor({action:'attack',facing:0,x:3,y:-7});
  renderer.update({tick:0,time:{elapsed:0},survivors:[entity],civilians:[],zombies:[],buildings:[]});
  const attachment=renderer.attachment(entity.id,'muzzle');
  assert.ok(attachment&&attachment.position.every(Number.isFinite));
  const palette=gl.calls.filter(c=>c.name==='texSubImage2D').at(-1).args.at(-1);
  const weapon=transformActorPoint(ACTOR_WEAPON_BIND.muzzle,palette,ACTOR_BONES.rightHand);
  const instance=gl.calls.filter(c=>c.name==='bufferSubData'&&c.args[2].length===16).at(-1).args[2],width=instance[12];
  // facing zero maps bind +Z to world +X.
  assert.ok(Math.hypot(attachment.position[0]-(entity.x+weapon[2]),attachment.position[1]-(weapon[1]+.035-.025),attachment.position[2]-(entity.y-weapon[0]*width))<1e-5);
  assert.ok(attachment.direction[0]>.97&&Math.abs(attachment.direction[2])<.15,'barrel follows the authoritative aim direction');
  const support=transformActorPoint(ACTOR_WEAPON_BIND.support,palette,ACTOR_BONES.rightHand);
  const palm=transformActorPoint([-.293,.88,.046],palette,ACTOR_BONES.leftHand);
  assert.ok(Math.hypot(...support.map((v,i)=>v-palm[i]))<.025,'support palm is attached to the fore-end');
  assert.equal(renderer.attachment('missing','muzzle'),null);renderer.dispose();
});

function mockGL(){
  let id=0,current=null;const calls=[];
  const gl={calls,VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,CURRENT_PROGRAM:5,
    ARRAY_BUFFER:6,ELEMENT_ARRAY_BUFFER:7,STATIC_DRAW:8,DYNAMIC_DRAW:9,FLOAT:10,RGBA32F:11,RGBA:12,
    TEXTURE_2D:13,TEXTURE0:20,TEXTURE2:22,TEXTURE4:24,TEXTURE5:25,TEXTURE_MIN_FILTER:30,TEXTURE_MAG_FILTER:31,
    TEXTURE_WRAP_S:32,TEXTURE_WRAP_T:33,NEAREST:34,LINEAR:35,REPEAT:36,CLAMP_TO_EDGE:37,UNSIGNED_BYTE:38,
    UNSIGNED_SHORT:39,TRIANGLES:40,TRIANGLE_STRIP:41,BLEND:42,SRC_ALPHA:43,ONE_MINUS_SRC_ALPHA:44};
  for(const name of ['Shader','Program','Texture','VertexArray','Buffer'])gl['create'+name]=()=>({id:++id,kind:name});
  for(const name of ['shaderSource','compileShader','attachShader','linkProgram','deleteShader','deleteProgram','activeTexture','bindTexture','texStorage2D','texParameteri','texImage2D','texSubImage2D','bindVertexArray','bindBuffer','bufferData','bufferSubData','enableVertexAttribArray','vertexAttribPointer','vertexAttribDivisor','uniformMatrix4fv','uniform2fv','uniform3fv','uniform1f','uniform1i','drawElementsInstanced','drawArraysInstanced','deleteTexture','deleteBuffer','deleteVertexArray','enable','disable','blendFunc','depthMask'])gl[name]=(...args)=>calls.push({name,args});
  gl.getShaderParameter=()=>true;gl.getProgramParameter=()=>true;gl.getUniformLocation=(_,name)=>name;
  gl.useProgram=p=>{current=p;};gl.getParameter=()=>current;
  return gl;
}
test('rescued civilians persist through safe arrival and never expose a rifle attachment',()=>{
  const gl=mockGL(),renderer=createRetainedActors(gl,{maxActors:40,software:true});
  const civilian={id:'c-7',name:'Resident',x:0,y:0,facing:0,health:80,state:'following',escortId:'s-0'};
  const game={tick:0,time:{elapsed:0},survivors:[],civilians:[civilian],zombies:[],buildings:[]};
  renderer.update(game);assert.equal(renderer.snapshot().actorInstances,1);
  assert.equal(renderer.attachment(civilian.id,'muzzle'),null,'civilians have no weapon attachment');
  civilian.state='safe';civilian.x=.2;game.tick=6;game.time.elapsed=.2;
  renderer.update(game,{time:.2,frameSeconds:.2});
  assert.equal(renderer.snapshot().actorInstances,1,'arrival must not erase a living resident');
  assert.equal(renderer.snapshot().actorWeaponInstances,0);
  civilian.state='dead';game.tick=7;game.time.elapsed=7/30;renderer.update(game,{time:7/30});
  assert.equal(renderer.snapshot().actorInstances,0);renderer.dispose();
});
test('retained actor frames upload no vertex/index geometry and release bounded GPU resources',()=>{
  const gl=mockGL(),renderer=createRetainedActors(gl,{maxActors:40,software:true});
  const initialGeometry=gl.calls.filter(c=>c.name==='bufferData').length;
  const game={tick:0,time:{elapsed:0},survivors:[actor()],civilians:[],zombies:[]};
  const original=JSON.stringify(game);
  renderer.update(game);assert.equal(JSON.stringify(game),original);
  for(let i=1;i<=20;i++){game.tick=i;game.time.elapsed=i/30;game.survivors[0].x=i*.05;renderer.update(game,{time:i/30,frameSeconds:1/30});}
  assert.equal(gl.calls.filter(c=>c.name==='bufferData').length,initialGeometry);
  assert.equal(renderer.snapshot().actorVertexUploads,13);
  assert.equal(renderer.snapshot().actorInstances,1);
  assert.equal(renderer.snapshot().actorContactTriangles,6);
  renderer.render({vp:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],eye:[0,3,8]});
  assert.ok(gl.calls.some(c=>c.name==='drawArraysInstanced'&&c.args[3]===3));
  assert.equal(gl.calls.filter(c=>c.name==='depthMask').at(-1).args[0],true);
  const updateCount=renderer.snapshot().actorUpdates;renderer.update(game,{time:20/30});assert.equal(renderer.snapshot().actorUpdates,updateCount);
  assert.ok(renderer.snapshot().actorMotionStates<=80);
  renderer.dispose();const deleted=gl.calls.filter(c=>c.name==='deleteBuffer').length;assert.equal(deleted,20);
  renderer.dispose();assert.equal(gl.calls.filter(c=>c.name==='deleteBuffer').length,deleted);
});
